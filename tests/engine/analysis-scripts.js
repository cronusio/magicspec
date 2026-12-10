// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const {
    TESTS_DIR,
    createTempWorkspace,
    cleanup,
    removeLink,
    writeMapSet,
    writeTreeFile,
} = require('./lib/base');

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // Field report (engine 2.1.144) — the analysis scripts read one table, one way
    // ───────────────────────────────────────────────────────────────────────────

    // A project with one workspace `main` that declares no scope, one spec whose Canonical
    // References use the template's `| Alias | Path | Purpose |` table, and a cell holding two paths.
    const writeAliasPathFixture = (tempDir) => {
        const mk = (rel, body) => writeTreeFile(tempDir, rel, body);
        mk(
            '.magicspec/workspace.json',
            JSON.stringify({
                default: 'main',
                workspaces: {
                    main: {
                        description: 'm',
                    },
                },
            }),
        );
        mk('.magicspec/INDEX.md', '# Index\n');
        mk('.magicspec/RULES.md', '# Rules\n');
        mk('.magicspec/.version', '1.0.0\n');
        mk(
            '.magicspec/main/INDEX.md',
            [
                '# Index',
                '',
                '## Domain Specifications',
                '',
                '| File | Description | Status | Layer | Version |',
                '| --- | --- | --- | --- | --- |',
                '| [l2-game.md](specifications/l2-game.md) | Game | Stable | 2 | 1.0.0 |',
                '',
            ].join('\n'),
        );
        mk('.magicspec/main/tasks/phase-10.md', '# Phase 10\n');
        mk(
            '.magicspec/main/specifications/l2-game.md',
            [
                '# Game',
                '',
                '## Canonical References',
                '',
                '| Alias | Path | Purpose |',
                '| --- | --- | --- |',
                '| `[ENGINE]` | `src/cli_runner.rs` | Runner |',
                '| `[GAME]` | `src/tools/game.rs`, `src/tools/game/` | Game tools |',
                '',
            ].join('\n'),
        );
        mk('src/cli_runner.rs', '// SAFETY: the runner owns the handle\nfn main() {}\n');
        mk('src/tools/game.rs', 'fn g() {}\n');
        mk('src/tools/game/mod.rs', 'fn m() {}\n');
        mk('src/lonely.rs', 'fn l() {}\n');
    };

    const runFixtureScript = (tempDir, script, args = []) =>
        execFileSync(
            process.execPath,
            [
                path.join(tempDir, 'skills', 'magicspec', 'scripts', script),
                ...args,
            ],
            {
                cwd: tempDir,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    MAGIC_WORKSPACE_DIR: '.magicspec/main',
                    MAGIC_WORKSPACE: 'main',
                },
            },
        );

    test('extract-rationale.js counts a marker as covered when a map row holds its file, and reports the rest', () => {
        const tempDir = createTempWorkspace();
        try {
            writeAliasPathFixture(tempDir);
            writeMapSet(tempDir, 'doc', [
                [
                    'map:runner',
                    'src/cli_runner.rs',
                ],
            ]);
            writeTreeFile(
                tempDir,
                '.magicspec/workspace.json',
                JSON.stringify({
                    default: 'doc',
                    workspaces: {
                        doc: {
                            format: '4',
                        },
                    },
                }),
            );
            writeTreeFile(tempDir, 'src/loose.rs', '// WHY: nothing holds this\n');
            const out = JSON.parse(
                runFixtureScript(tempDir, 'extract-rationale.js', [
                    '--json',
                ]),
            );
            const held = out.rationale.find((r) => r.file === 'src/cli_runner.rs');
            assert.deepStrictEqual(
                [
                    held?.covered,
                    held?.unit,
                ],
                [
                    true,
                    'map:runner',
                ],
            );
            assert.deepStrictEqual(
                out.shadow_logic.map((s) => s.file),
                [
                    'src/loose.rs',
                ],
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('analyze-coverage.js reports no file of the state folder and does not follow links', () => {
        const tempDir = createTempWorkspace();
        try {
            writeAliasPathFixture(tempDir);
            writeMapSet(tempDir, 'main');
            writeTreeFile(
                tempDir,
                '.magicspec/workspace.json',
                JSON.stringify({
                    default: 'main',
                    workspaces: {
                        main: {
                            format: '4',
                        },
                    },
                }),
            );
            const linkTarget = path.join(tempDir, 'src', 'tools');
            const link = path.join(tempDir, 'linked-tools');
            let linked = true;
            try {
                fs.symlinkSync(linkTarget, link, 'junction');
            } catch {
                linked = false; // no permission to create a link on this host
            }
            const { map } = JSON.parse(
                runFixtureScript(tempDir, 'analyze-coverage.js', [
                    '--json',
                ]),
            );
            assert.ok(map.unmapped.includes('src/lonely.rs'), 'a source file is reported');
            assert.deepStrictEqual(
                map.unmapped.filter((f) => f.startsWith('.magicspec/')),
                [],
                'the state folder is no file of the product',
            );
            if (linked) {
                assert.ok(
                    !map.unmapped.some(
                        (f) => f === 'linked-tools' || f.startsWith('linked-tools/'),
                    ),
                    'a link is neither a file nor followed',
                );
            }
        } finally {
            cleanup(tempDir);
        }
    });

    test('a workspace without scope is measured against the whole project by detect-communities.js', () => {
        const tempDir = createTempWorkspace();
        try {
            writeAliasPathFixture(tempDir);

            const detect = runFixtureScript(tempDir, 'detect-communities.js', [
                '--include-md',
                '--threshold',
                '10',
            ]);
            assert.doesNotMatch(detect, /LOW ALIGNMENT/);
            assert.doesNotMatch(detect, /Best workspace: unassigned/);
            assert.match(detect, /main: no scope/);
            const labelled = (detect.match(/⚠ OVERSIZED/g) || []).length;
            assert.ok(
                labelled > 0,
                'the fixture must hold an oversized community, or the check below proves nothing',
            );
            assert.match(
                detect,
                new RegExp(`Oversized \\(>10%\\): ${labelled}\\b`),
                'the header counts what the labels mark',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // validate-hardlinks.js — the link inventory: the AGENTS family (hardlinks) and
    // the directory links of the host skills folder (l2-skill-layout.md §5.6).
    // ───────────────────────────────────────────────────────────────────────────
    test('validate-hardlinks.js checks the directory link of the skill folder and detects a copy, a link elsewhere and a missing link', () => {
        const tempDir = createTempWorkspace();
        const other = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-otherskill-'));
        try {
            // Anchor required or the AGENTS group exits fatally before the link table runs.
            fs.writeFileSync(path.join(tempDir, 'AGENTS.md'), '# Agents\n');
            const link = path.join(tempDir, '.agents', 'skills', 'magicspec');
            const target = path.join(tempDir, 'skills', 'magicspec');
            const devLink = path.join(tempDir, '.agents', 'skills', 'magicspec-dev');
            const devTarget = path.join(tempDir, 'skills', 'magicspec-dev');
            fs.mkdirSync(path.dirname(link), {
                recursive: true,
            });
            fs.mkdirSync(devTarget, {
                recursive: true,
            });
            fs.symlinkSync(devTarget, devLink, 'junction');

            const validatorScript = path.join(tempDir, 'scripts', 'validate-hardlinks.js');
            const run = (...flags) => {
                const r = spawnSync(
                    process.execPath,
                    [
                        validatorScript,
                        ...flags,
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                );
                return {
                    failed: r.status !== 0,
                    output: String(r.stdout || '') + String(r.stderr || ''),
                };
            };

            // Control — an intact link passes and the table actually runs.
            fs.symlinkSync(target, link, 'junction');
            const intact = run();
            assert.strictEqual(intact.failed, false, intact.output);
            assert.match(
                intact.output,
                /Validating directory links/,
                'the link table must run, not be silently absent',
            );
            assert.match(intact.output, /2\/2 linked/);

            // A host with neither its instruction file nor its folder is not set up: skipped, not missing.
            assert.match(intact.output, /GEMINI\.md: host not set up/);
            assert.doesNotMatch(intact.output, /Missing: GEMINI\.md/);
            // A host folder without its instruction file is a missing sibling.
            fs.mkdirSync(path.join(tempDir, '.gemini'));
            const unlinked = run();
            assert.strictEqual(unlinked.failed, false, 'a missing sibling is a warning');
            assert.match(unlinked.output, /Missing: GEMINI\.md/);
            fs.rmSync(path.join(tempDir, '.gemini'), {
                recursive: true,
                force: true,
            });

            // A link that leads elsewhere is drift.
            removeLink(link);
            fs.symlinkSync(other, link, 'junction');
            const elsewhere = run();
            assert.strictEqual(elsewhere.failed, true, 'a link to another folder must fail');
            assert.match(elsewhere.output, /Drift:.*magicspec does not lead to/);

            // A copy where the link belongs is drift: editing the host's folder would not edit the engine.
            removeLink(link);
            fs.mkdirSync(link, {
                recursive: true,
            });
            fs.writeFileSync(path.join(link, 'SKILL.md'), 'copy\n');
            const copy = run();
            assert.strictEqual(copy.failed, true, 'a copy must fail');
            assert.match(copy.output, /Drift:.*is a copy, not a link/);

            // A missing link is a warning, and an error under --strict.
            fs.rmSync(link, {
                recursive: true,
                force: true,
            });
            const missing = run();
            assert.strictEqual(missing.failed, false, 'a missing link is a warning');
            assert.match(missing.output, /Missing:.*magicspec/);
            const strict = run('--strict');
            assert.strictEqual(strict.failed, true, 'a missing link fails under --strict');
        } finally {
            for (const name of [
                'magicspec',
                'magicspec-dev',
            ]) {
                removeLink(path.join(tempDir, '.agents', 'skills', name));
            }
            cleanup(tempDir);
            cleanup(other);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 17. skills/magicspec/CONSTITUTION.md §1 — Fresh-Project Snapshot Ambiguity (structural)
    //     Engine Upgrade Detection is a cognitive procedure the agent follows
    //     by reading this file — no executor subcommand implements the
    //     compare/narrate logic — so coverage is structural/textual, the same
    //     precedent as T-29T01's skills/magicspec/analyze.md cognitive-instruction case.
    // ───────────────────────────────────────────────────────────────────────────
    test('skills/magicspec/CONSTITUTION.md §1 proceeds silently on a project with no snapshot', () => {
        const repoRoot = path.resolve(TESTS_DIR, '..');
        const content = fs.readFileSync(
            path.join(repoRoot, 'skills', 'magicspec', 'CONSTITUTION.md'),
            'utf8',
        );

        const start = content.indexOf('## 1. Engine Upgrade Detection');
        const end = content.indexOf('### Exemptions');
        assert.ok(
            start !== -1 && end !== -1 && end > start,
            'fixture precondition: §1 section must be found',
        );
        const section = content.slice(start, end);

        // Step 2: a project with no recorded snapshot is fresh, never a drift.
        assert.match(
            section,
            /With no such key → treat as `fresh`/,
            'step 2 must name `fresh` for a project with no snapshot',
        );

        // Step 3: `fresh` joins the silent-proceed branch, not just an exact version match.
        assert.match(
            section,
            /local_engine == snapshot_engine`, or the result is `fresh`[\s\S]*?proceed silently/,
            'step 3 must proceed silently on `fresh` too',
        );

        // Step 4: narration fires on a real mismatch only.
        assert.match(section, /On mismatch, narrate/, 'step 4 must narrate on mismatch');
        assert.doesNotMatch(section, /`unknown`/, 'there is no third outcome');
    });
};
