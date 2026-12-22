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
                // A row at the root holds its files and their folders, not the whole project.
                [
                    'map:root',
                    '.',
                    'Cargo.toml',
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

    // ───────────────────────────────────────────────────────────────────────────
    // ventilate — the checks of the audit that need no judgement (audit.6)
    // ───────────────────────────────────────────────────────────────────────────

    const SKILL_TABLE = (/** @type {string[]} */ commands) =>
        [
            '# magicspec',
            '',
            '| Command | Group | What it does | Argument | When it is missing | Demand |',
            '| --- | --- | --- | --- | --- | --- |',
            ...commands.map((c) => `| \`${c}\` | pipeline | does it | text | optional | light |`),
            '',
        ].join('\n');
    const ventilate = (/** @type {string} */ dir, /** @type {string[]} */ args = []) =>
        spawnSync(
            process.execPath,
            [
                path.join(dir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                'ventilate',
                ...args,
            ],
            {
                cwd: dir,
                encoding: 'utf8',
            },
        );
    /** A project with one finding of each code of the engine surface and the set. */
    const writeVentilationFixture = (/** @type {string} */ dir) => {
        const mk = (/** @type {string} */ rel, /** @type {string} */ body) =>
            writeTreeFile(dir, rel, body);
        mk(
            'skills/magicspec/SKILL.md',
            SKILL_TABLE([
                'spec',
                'ghost',
            ]),
        );
        mk('skills/magicspec/workflows/spec.md', '# Spec\n');
        mk('skills/magicspec/workflows/stray.md', '# Stray\n');
        mk(
            'skills/magicspec/templates/settings.json',
            JSON.stringify({
                checks: {
                    drift: true,
                    phantom: true,
                },
            }),
        );
        mk('README.md', '# Product\n\nRun `/magicspec spec` or `/magicspec nosuch`.\n');
        mk(
            '.magicspec/workspace.json',
            JSON.stringify({
                default: 'docs',
                workspaces: {
                    docs: {
                        description: 'docs',
                        scope: [
                            'src',
                            'gone',
                        ],
                        format: '4',
                    },
                    web: {
                        description: 'web',
                        scope: [
                            'web',
                            'skills',
                            'scripts',
                        ],
                        format: '4',
                    },
                },
            }),
        );
        mk('src/index.js', 'module.exports = 1;\n');
        mk('web/index.js', 'module.exports = 3;\n');
        mk('lib/extra.js', 'module.exports = 2;\n');
        mk(
            '.magicspec/docs/product.md',
            '# Product\n\nSee [the plan](plan.md) and [a missing page](missing.md).\n',
        );
        mk('.magicspec/docs/plan.md', '# Plan\n');
        mk(
            '.magicspec/docs/rules.md',
            `# Rules\n\n## R1 — A long rule\n\n${Array.from(
                {
                    length: 12,
                },
                (_, i) => `Line ${i + 1}.`,
            ).join('\n')}\n\n## R2 — A short rule\n\nOne line.\n`,
        );
    };

    test('ventilate reports one finding of each code of the engine surface and the set, with its place, and exits 0 (audit.6)', () => {
        const dir = createTempWorkspace();
        try {
            writeVentilationFixture(dir);
            const r = ventilate(dir);
            assert.strictEqual(r.status, 0, r.stderr);
            for (const line of [
                'ROUTER_DRIFT skills/magicspec/SKILL.md:6 → ghost: missing workflows/ghost.md',
                'ROUTER_DRIFT skills/magicspec/workflows/stray.md:1 → stray.md: not in the command table',
                'PHANTOM_COMMAND README.md:3 → /magicspec nosuch is not in the command table',
                'PHANTOM_SETTING skills/magicspec/templates/settings.json:1 → checks.phantom has no reader',
                'BROKEN_LINK .magicspec/docs/product.md:3 → missing.md does not exist',
                "STRUCTURE .magicspec/workspace.json:1 → the scope path 'gone' of workspace 'docs' does not exist",
                "STRUCTURE .magicspec/workspace.json:1 → the folder of workspace 'web' does not exist",
                'WIKI_STALE .magicspec/.graph/wiki/index.md:1 → missing; node scripts/executor.js export-wiki',
                'UNSCOPED lib:1 → no workspace scope covers it',
                'RULE_BLOAT .magicspec/docs/rules.md:3 → R1 holds 12 non-empty lines; /magicspec rule amend R1',
            ])
                assert.ok(r.stdout.split('\n').includes(line), `reports: ${line}\n${r.stdout}`);
            assert.doesNotMatch(
                r.stdout,
                /checks\.drift has no reader/,
                'a setting a script reads is not reported',
            );
            assert.doesNotMatch(r.stdout, /R2/, 'a rule of one line is not bloated');
            assert.match(
                r.stdout,
                /^ventilate: 10 findings(, \d+ files for the self-containment test)?$/m,
            );
            const json = JSON.parse(
                ventilate(dir, [
                    '--json',
                ]).stdout,
            );
            assert.strictEqual(
                json.filter((/** @type {{ code: string }} */ f) => f.code !== 'SDD_REFERENCE_JUDGE')
                    .length,
                10,
            );
            assert.deepStrictEqual(Object.keys(json[0]).sort(), [
                'code',
                'detail',
                'file',
                'line',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('ventilate names a folder no scope covers wherever it lies, folds many into one line and reads a scope entry as every other script does (audit.6)', () => {
        const dir = createTempWorkspace();
        const register = (/** @type {Record<string, string[]>} */ scopes) =>
            writeTreeFile(
                dir,
                '.magicspec/workspace.json',
                JSON.stringify({
                    default: 'api',
                    workspaces: Object.fromEntries(
                        Object.entries(scopes).map(([name, scope]) => [
                            name,
                            {
                                description: name,
                                scope,
                                format: '4',
                            },
                        ]),
                    ),
                }),
            );
        const linesOf = (/** @type {RegExp} */ wanted) =>
            ventilate(dir)
                .stdout.split('\n')
                .filter((line) => wanted.test(line))
                .sort();
        try {
            for (const file of [
                '.magicspec/api/product.md',
                '.magicspec/web/product.md',
                'packages/api/src/a.js',
                'packages/web/src/b.js',
                'packages/shared/src/c.js',
                'packages/node_modules/dep/index.js',
                'packages/.hidden/x.js',
                'lib/d.js',
                'infra/deep/e.js',
                'libs/core/api/h.js',
                'libs/core/ui/i.js',
                'tools/one/f.js',
                'apps/main.js',
                ...'abcde'.split('').map((letter) => `apps/${letter}/g.js`),
            ])
                writeTreeFile(dir, file, 'x\n');
            const own = [
                'skills',
                'scripts',
                './lib',
                'tools/*',
                'apps/main.js',
            ];
            register({
                api: [
                    'packages/api/',
                    ...own,
                ],
                web: [
                    'packages/w*',
                    'libs/core/api',
                    '',
                ],
            });
            assert.deepStrictEqual(
                linesOf(/^UNSCOPED /),
                [
                    'UNSCOPED apps:1 → no workspace scope covers 5 of its folders: a, b, c and 2 more',
                    'UNSCOPED infra:1 → no workspace scope covers it',
                    'UNSCOPED libs/core/ui:1 → no workspace scope covers it',
                    'UNSCOPED packages/shared:1 → no workspace scope covers it',
                ],
                'an uncovered folder is named once, a covered, hidden or dependency folder never',
            );
            assert.deepStrictEqual(
                linesOf(/^STRUCTURE /),
                [],
                'a pattern whose folder stands is no missing path',
            );

            register({
                api: [
                    'packages/api/src',
                    'nowhere/*',
                    '**/deep',
                    ...own,
                ],
                web: [
                    'packages/web',
                    'packages/shared',
                    'apps',
                    'libs',
                ],
            });
            assert.deepStrictEqual(
                linesOf(/^UNSCOPED /),
                [],
                'a folder whose every part is covered is covered',
            );
            assert.deepStrictEqual(linesOf(/^STRUCTURE /), [
                "STRUCTURE .magicspec/workspace.json:1 → the scope path 'nowhere/*' of workspace 'api' does not exist",
            ]);

            register({
                api: [
                    'packages/api',
                ],
            });
            assert.deepStrictEqual(
                linesOf(/^UNSCOPED /),
                [],
                'one workspace alone has no blind spot',
            );
        } finally {
            cleanup(dir);
        }
    });

    /** A project that installed the engine, with no maintenance folder beside it, and one empty workspace. */
    const writeInstalledProject = (/** @type {string} */ dir) => {
        fs.rmSync(path.join(dir, 'scripts'), {
            recursive: true,
        });
        writeOneWorkspace(dir);
    };

    /** The router of one command and one empty workspace whose scope is the whole project. */
    const writeOneWorkspace = (/** @type {string} */ dir) => {
        writeTreeFile(
            dir,
            'skills/magicspec/SKILL.md',
            SKILL_TABLE([
                'spec',
            ]),
        );
        writeTreeFile(dir, 'skills/magicspec/workflows/spec.md', '# Spec\n');
        writeTreeFile(
            dir,
            '.magicspec/workspace.json',
            JSON.stringify({
                default: 'docs',
                workspaces: {
                    docs: {
                        description: 'docs',
                        scope: [
                            '.',
                        ],
                        format: '4',
                    },
                },
            }),
        );
        fs.mkdirSync(path.join(dir, '.magicspec', 'docs'));
    };

    test('ventilate on a clean project prints only its count line and writes nothing (audit.6)', () => {
        const dir = createTempWorkspace();
        try {
            writeInstalledProject(dir);
            const before = fs.readdirSync(dir, {
                recursive: true,
            }).length;
            const r = ventilate(dir);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.strictEqual(r.stdout, 'ventilate: 0 findings\n');
            assert.strictEqual(
                fs.readdirSync(dir, {
                    recursive: true,
                }).length,
                before,
                'nothing written',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('ventilate in a project that installed the engine reports a product file naming the state folder and a build script running the engine once each, and sets a quoted token apart for judgement (audit.6)', () => {
        const dir = createTempWorkspace();
        try {
            writeInstalledProject(dir);
            writeTreeFile(
                dir,
                'src/app.js',
                '// The order follows .magicspec/docs/plan.md\nconst fixture = "M3.T1";\nmodule.exports = fixture;\n',
            );
            writeTreeFile(
                dir,
                'package.json',
                `${JSON.stringify(
                    {
                        name: 'product',
                        scripts: {
                            build: 'tsc',
                            check: 'node skills/magicspec/scripts/executor.js check-docs',
                        },
                    },
                    null,
                    2,
                )}\n`,
            );
            const r = ventilate(dir);
            assert.strictEqual(r.status, 0, r.stderr);
            const lines = r.stdout.split('\n');
            assert.deepStrictEqual(
                lines.filter((l) => l.startsWith('SDD_REFERENCE_LEAK ')),
                [
                    'SDD_REFERENCE_LEAK src/app.js:1 → ".magicspec/docs/plan.md"',
                ],
            );
            assert.deepStrictEqual(
                lines.filter((l) => l.startsWith('SDD_SCAFFOLD_COUPLING ')),
                [
                    'SDD_SCAFFOLD_COUPLING package.json:5 → ""check": "node skills/magicspec/scripts/executor.js check-docs"" names executor.js',
                ],
            );
            const apart = lines.indexOf('For the self-containment test:');
            assert.ok(apart > 0, r.stdout);
            assert.match(
                lines[apart + 1],
                /^SDD_REFERENCE_JUDGE src\/app\.js:2 → 1 for the self-containment test: "M3\.T1"$/,
            );
            assert.match(
                r.stdout,
                /^ventilate: 2 findings, 1 files for the self-containment test$/m,
            );
        } finally {
            cleanup(dir);
        }
    });

    test("ventilate in the engine's own repository leaves its harness folder out and reports the same path in a file of the product (audit.6)", () => {
        const dir = createTempWorkspace();
        try {
            writeOneWorkspace(dir);
            const line = '// Builds .magicspec/docs/plan.md\nmodule.exports = 1;\n';
            writeTreeFile(dir, 'tests/case.js', line);
            writeTreeFile(dir, 'src/app.js', line);
            const r = ventilate(dir, [
                '--json',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            /** @type {{ code: string, file: string, line: number, detail: string }[]} */
            const found = JSON.parse(r.stdout);
            assert.deepStrictEqual(
                found.filter((f) => f.file.startsWith('tests/')),
                [],
                'no file of the harness folder is scanned',
            );
            assert.deepStrictEqual(
                found
                    .filter((f) => f.file === 'src/app.js')
                    .map((f) => `${f.code} ${f.line} ${f.detail}`),
                [
                    'SDD_REFERENCE_LEAK 1 ".magicspec/docs/plan.md"',
                ],
            );
        } finally {
            cleanup(dir);
        }
    });
};
