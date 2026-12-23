// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');
const { createTempWorkspace, cleanup, generateChecksums, copyTemplates } = require('./lib/base');
const { simPutter, makeSimConsumer, simExec, readShipped, treeHashes } = require('./lib/sim');

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // 2. init.js
    // ───────────────────────────────────────────────────────────────────────────
    test('init.js creates the registry of workspaces and a first workspace that holds only its live state, and a second run changes nothing (bootstrap.1, C4)', () => {
        const tempDir = createTempWorkspace();
        try {
            copyTemplates(
                tempDir,
                'workspace.json',
                'settings.json',
                path.join('set', 'state.md'),
                'readme.md',
            );
            const scriptPath = path.join(tempDir, 'skills', 'magicspec', 'scripts', 'init.js');
            const state = path.join(tempDir, '.magicspec');
            const run = (designDir) =>
                execFileSync(
                    process.execPath,
                    [
                        scriptPath,
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                        env: {
                            ...process.env,
                            MAGIC_WORKSPACE_DIR: designDir,
                        },
                    },
                );
            /** Every file under a folder, relative, with its bytes. */
            const snapshot = (dir, base = dir) =>
                fs
                    .readdirSync(dir, {
                        withFileTypes: true,
                    })
                    .flatMap((e) =>
                        e.isDirectory()
                            ? snapshot(path.join(dir, e.name), base)
                            : [
                                  `${path.relative(base, path.join(dir, e.name)).split(path.sep).join('/')}\n${fs.readFileSync(path.join(dir, e.name), 'utf8')}`,
                              ],
                    )
                    .sort();

            // 1. Standard init: the readme, the registry and the first workspace's live state, nothing else
            const first = run('.magicspec');
            assert.deepStrictEqual(
                snapshot(state).map((s) => s.split('\n')[0]),
                [
                    'README.md',
                    'main/memory/state.md',
                    'settings.json',
                    'workspace.json',
                ],
                'the state folder holds only the readme, the settings, the registry and the live state of main',
            );
            const registry = JSON.parse(
                fs.readFileSync(path.join(state, 'workspace.json'), 'utf8'),
            );
            assert.strictEqual(registry.default, 'main');
            assert.deepStrictEqual(Object.keys(registry.workspaces), [
                'main',
            ]);
            assert.strictEqual(
                fs.readFileSync(path.join(state, 'main', 'memory', 'state.md'), 'utf8'),
                '# State\n\n- Next: none\n',
            );
            assert.match(first, /Created \.magicspec\/workspace\.json/);
            assert.match(first, /Created \.magicspec\/settings\.json/);
            assert.match(first, /Created \.magicspec\/main\/memory\/state\.md/);
            assert.match(first, /Created \.magicspec\/README\.md/);
            for (const retired of [
                'INDEX.md',
                'RULES.md',
                'CONTEXT.md',
            ]) {
                assert.ok(!fs.existsSync(path.join(state, retired)), `no ${retired} is written`);
            }

            // 2. A second run reports nothing created and changes no byte
            const before = snapshot(state);
            const second = run('.magicspec');
            assert.ok(!second.includes('Created'), second);
            assert.deepStrictEqual(snapshot(state), before, 'a second run changes no byte');

            // 3. Workspace init via MAGIC_WORKSPACE_DIR (as executor.js would do) gives the live state
            const wsPath = path.join('.magicspec', 'test-ws');
            run(wsPath);
            assert.ok(fs.existsSync(path.join(tempDir, wsPath, 'memory', 'state.md')));
            assert.ok(!fs.existsSync(path.join(tempDir, wsPath, 'INDEX.md')));
            assert.ok(!fs.existsSync(path.join(tempDir, wsPath, 'specifications')));
        } finally {
            cleanup(tempDir);
        }
    });

    test('init.md draws exactly what init writes into the state folder, and says when a changed engine file stops it (bootstrap.1, integrity.5)', () => {
        const module_ = readShipped('skills/magicspec/references/init.md');
        const drawn = module_.slice(
            module_.indexOf('```plaintext'),
            module_.indexOf('```', module_.indexOf('```plaintext') + 3),
        );
        const named = [
            ...drawn.matchAll(/^[├└]── (\S+)/gm),
        ].map((m) => m[1].replace('{workspace}/', 'main'));
        const tempDir = createTempWorkspace();
        try {
            copyTemplates(
                tempDir,
                'workspace.json',
                'settings.json',
                path.join('set', 'state.md'),
                'readme.md',
            );
            execFileSync(
                process.execPath,
                [
                    path.join(tempDir, 'skills', 'magicspec', 'scripts', 'init.js'),
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.deepStrictEqual(
                named.sort(),
                fs.readdirSync(path.join(tempDir, '.magicspec')).sort(),
                'the drawing of init.md and the folder init leaves',
            );
        } finally {
            cleanup(tempDir);
        }
        for (const needle of [
            'the settings file, `.magicspec/settings.json`, from `templates/settings.json`',
            'one block of `.gitignore`',
            'an integrity warning of `check-prerequisites --json` goes through the Scope Filter (Step 1), and a mismatch in scope is a **HALT**',
            'With no registry yet, or no `scope` in the entry of the workspace, every file is in scope.',
            'D -->|Mismatch in scope| E[HALT: Tampered Engine]',
        ])
            assert.ok(module_.includes(needle), `init.md states: ${needle}`);
        assert.ok(
            !/HALT if `check-prerequisites/.test(module_ + readShipped('docs/init.md')),
            'no line stops on every integrity warning',
        );
    });

    test("init.js gives the state folder the engine's readme with the repository address of the engine folder, leaves a readme of the project's own, rewrites a stale marked one but not one whose line endings alone differ, and writes none with a finding when the engine folder states no address (bootstrap.8, bootstrap.b5, C10)", () => {
        const tempDir = createTempWorkspace();
        try {
            copyTemplates(
                tempDir,
                'workspace.json',
                'settings.json',
                path.join('set', 'state.md'),
                'readme.md',
            );
            const engine = path.join(tempDir, 'skills', 'magicspec');
            const readme = path.join(tempDir, '.magicspec', 'README.md');
            const run = () =>
                execFileSync(
                    process.execPath,
                    [
                        path.join(engine, 'scripts', 'init.js'),
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                        env: {
                            ...process.env,
                            MAGIC_WORKSPACE_DIR: '.magicspec',
                        },
                    },
                );
            const marker = '<!-- magicspec-readme -->';
            const metaPath = path.join(engine, 'scripts', 'package.json');
            const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            const expected = fs
                .readFileSync(path.join(engine, 'templates', 'readme.md'), 'utf8')
                .split('{{REPOSITORY}}')
                .join(meta.repository);

            // 1. Written from the form with the copy's address and the marker once
            run();
            const written = fs.readFileSync(readme, 'utf8');
            assert.strictEqual(written, expected, 'the readme is the filled form');
            assert.ok(written.includes(meta.repository), 'it links the address of the copy');
            assert.strictEqual(written.split(marker).length - 1, 1, 'the marker occurs once');

            // 2. A readme of the project's own (no marker) is byte-identical and named
            const own = '# Our records\r\n\r\nWritten by us.\r\n';
            fs.writeFileSync(readme, own);
            const foreign = run();
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), own, 'the own readme is kept');
            assert.match(
                foreign,
                /Left alone \(not written by this engine\): \.magicspec\/README\.md/,
            );

            // 3. A marked readme with another text is rewritten to the form's
            fs.writeFileSync(readme, `# About this folder ${marker}\n\nAn older text.\n`);
            const stale = run();
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), expected, 'rewritten');
            assert.match(stale, /Updated \.magicspec\/README\.md/);
            assert.ok(!stale.includes('Created'), stale);

            // 4. A marked readme that differs only by CRLF endings is byte-identical
            const checkedOut = expected.split('\n').join('\r\n');
            fs.writeFileSync(readme, checkedOut);
            const quiet = run();
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), checkedOut, 'not rewritten');
            assert.ok(!/README/.test(quiet), quiet);

            // 5. No repository address: no readme and one finding
            fs.rmSync(readme);
            delete meta.repository;
            fs.writeFileSync(metaPath, JSON.stringify(meta));
            const missing = run();
            assert.ok(!fs.existsSync(readme), 'no readme is written');
            assert.match(missing, /Not written: \.magicspec\/README\.md/);
            const sink = path.join(tempDir, '.magicspec', '.cache', 'diagnostics.jsonl');
            const findings = fs
                .readFileSync(sink, 'utf8')
                .split('\n')
                .filter((line) => line.includes('README_NOT_WRITTEN'));
            assert.strictEqual(findings.length, 1, 'one README_NOT_WRITTEN finding');
        } finally {
            cleanup(tempDir);
        }
    });

    test('the pre-flight of a project fresh from init requires no global registry or constitution and passes (bootstrap.1, C4)', () => {
        const dir = makeSimConsumer();
        try {
            assert.strictEqual(
                simExec(dir, [
                    'init',
                    '--host=claude',
                ]).status,
                0,
            );
            const json = simExec(dir, [
                'check-prerequisites',
                '--json',
                '--workspace=main',
            ]);
            assert.strictEqual(json.status, 0, json.stderr);
            const out = JSON.parse(json.stdout);
            assert.deepStrictEqual(
                out.missing_required,
                [],
                'nothing of the 3.x layout is required',
            );
            assert.strictEqual(out.ok, true);
            assert.deepStrictEqual(
                out.warnings.map(
                    (/** @type {{type: string, message: string}} */ w) => `${w.type} ${w.message}`,
                ),
                [
                    'DOC_SET product.md: missing',
                ],
                'the only warning is the first document the set still lacks',
            );
            const text = simExec(dir, [
                'check-prerequisites',
                '--workspace=main',
            ]);
            assert.strictEqual(text.status, 0, `${text.stdout}${text.stderr}`);
            assert.match(text.stdout, /^Pre-flight: ok/);
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 3. sync.js
    // ───────────────────────────────────────────────────────────────────────────
    test('sync.js should propagate version and generate docs', () => {
        const tempDir = createTempWorkspace(true); // Need git for executor.js
        try {
            // Setup the seed of a guide that does not exist yet (a maintenance artifact beside the script)
            const templatesDir = path.join(tempDir, 'scripts', 'templates');
            fs.mkdirSync(templatesDir, {
                recursive: true,
            });
            fs.writeFileSync(
                path.join(templatesDir, 'contributing.md'),
                '# Contributing <!-- generated:version --><!-- /generated:version -->\n\n## Registry\n\n<!-- generated:workspaces -->\n<!-- /generated:workspaces -->\n',
            );

            // Setup .magicspec content
            fs.mkdirSync(path.join(tempDir, '.magicspec'));
            fs.writeFileSync(
                path.join(tempDir, '.magicspec', 'RULES.md'),
                '## 1. Concept\nRule 1\n## 7. Misc\n',
            );
            fs.writeFileSync(
                path.join(tempDir, '.magicspec', 'workspace.json'),
                `${JSON.stringify({
                    default: 'test',
                    workspaces: {
                        test: {
                            description: 'desc',
                        },
                    },
                })}\n`,
            );

            // Setup docs and workflows for trigger sync test
            const docsDir = path.join(tempDir, 'docs');
            fs.mkdirSync(docsDir);
            fs.writeFileSync(
                path.join(docsDir, 'test-wf.md'),
                '# Test Workflow\n\n**Triggers:** `old-trigger`\n\n**Slash command:** `/old-command`\n\n## Sync Note\n\nSynchronized with engine workflows on 2026-01-01 (v0.0.1).\n',
            );

            const workflowsDir = path.join(tempDir, 'skills', 'magicspec', 'workflows');
            fs.mkdirSync(workflowsDir, {
                recursive: true,
            });
            fs.writeFileSync(
                path.join(workflowsDir, 'test-wf.md'),
                '# Test Workflow\n\n**Triggers:** `new-trigger`, `another-trigger`',
            );

            // Second doc/workflow pair: pins the "[arg]" slash-command suffix
            // preservation branch (sync-docs.js syncSlashCommandLine), the
            // shape every multi-arg command doc actually uses.
            fs.writeFileSync(
                path.join(docsDir, 'arg-wf.md'),
                '# Arg Workflow\n\n**Slash command:** `/old-arg-command [old]`\n',
            );
            fs.writeFileSync(path.join(workflowsDir, 'arg-wf.md'), '# Arg Workflow\n');

            // A doc with no matching skills/magicspec/workflows/{name}.md — pins the
            // "no source → leave doc alone" skip branch (sync-docs.js
            // syncDocsFolder's early `continue`).
            const orphanContent = '# Orphan\n\nNo matching workflow exists for this doc.\n';
            fs.writeFileSync(path.join(docsDir, 'orphan.md'), orphanContent);

            const scriptPath = path.join(tempDir, 'scripts', 'sync.js');
            execSync(`node "${scriptPath}"`, {
                cwd: tempDir,
                stdio: 'pipe',
            });

            // Verify README.md (Active Development line)
            const readme = fs.readFileSync(path.join(tempDir, 'README.md'), 'utf8');
            assert.ok(readme.includes('**Active Development** (v1.0.0)'));

            // Verify documentation (CONTRIBUTING.md)
            const contributing = fs.readFileSync(path.join(tempDir, 'CONTRIBUTING.md'), 'utf8');
            assert.ok(
                contributing.includes(
                    '<!-- generated:version -->v1.0.0<!-- /generated:version -->',
                ),
            );
            assert.ok(
                !contributing.includes('Rule 1'),
                'the constitution is no longer embedded in the guide',
            );
            assert.ok(contributing.includes('| test | desc |'));

            // Verify docs sync (version and triggers)
            const docContent = fs.readFileSync(path.join(docsDir, 'test-wf.md'), 'utf8');
            assert.ok(docContent.includes('v1.0.0'), 'Doc version should be updated');
            assert.ok(docContent.includes('`new-trigger`'), 'Doc triggers should be updated');
            assert.ok(docContent.includes('`another-trigger`'), 'Doc triggers should be updated');
            assert.ok(
                docContent.includes('**Slash command:** `/magicspec test-wf`'),
                'Doc slash command should be updated',
            );
            // Sync Note refreshes on a first-ever sync (state starts empty,
            // so wfChanged is unconditionally true).
            assert.match(
                docContent,
                /Synchronized with engine workflows on \d{4}-\d{2}-\d{2} \(v1\.0\.0\)\./,
                'Sync Note should refresh on first sync',
            );

            // The "[arg]" suffix must survive, only the command name changes.
            const argDocContent = fs.readFileSync(path.join(docsDir, 'arg-wf.md'), 'utf8');
            assert.ok(
                argDocContent.includes('**Slash command:** `/magicspec arg-wf [old]`'),
                'the [arg] suffix must be preserved, only the command name replaced',
            );

            // The orphan doc has no matching workflow source and must be
            // byte-for-byte untouched.
            assert.strictEqual(
                fs.readFileSync(path.join(docsDir, 'orphan.md'), 'utf8'),
                orphanContent,
                'a doc with no matching workflow source must be left alone',
            );

            // Idempotent second run: nothing under workflows/, .magicspec/, or
            // skills/magicspec/ changed, so every doc must come out byte-identical —
            // including the Sync Note, which must NOT re-stamp today's date
            // on every invocation regardless of whether anything changed.
            const beforeSecondRun = {
                'test-wf.md': docContent,
                'arg-wf.md': argDocContent,
                'CONTRIBUTING.md': contributing,
            };
            execSync(`node "${scriptPath}"`, {
                cwd: tempDir,
                stdio: 'pipe',
            });
            assert.strictEqual(
                fs.readFileSync(path.join(docsDir, 'test-wf.md'), 'utf8'),
                beforeSecondRun['test-wf.md'],
                'an unchanged workflow source must not re-stamp the Sync Note on a second run',
            );
            assert.strictEqual(
                fs.readFileSync(path.join(docsDir, 'arg-wf.md'), 'utf8'),
                beforeSecondRun['arg-wf.md'],
                'an unchanged workflow source must leave the doc byte-identical on a second run',
            );
            assert.strictEqual(
                fs.readFileSync(path.join(tempDir, 'CONTRIBUTING.md'), 'utf8'),
                beforeSecondRun['CONTRIBUTING.md'],
                'CONTRIBUTING.md must be byte-identical when none of its sources changed',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('the maintenance pipeline runs the shipped sync pass as its project-meta stage: it recomputes a stale Next line once, and its dry run lists the report and writes nothing', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const put = simPutter(tempDir);
            put(
                '.magicspec/workspace.json',
                JSON.stringify({
                    default: 'ws',
                    workspaces: {
                        ws: {
                            description: 'W',
                            format: '4',
                        },
                    },
                }),
            );
            fs.cpSync(
                path.join(__dirname, 'fixtures', 'document-set', 'sets', 'good'),
                path.join(tempDir, '.magicspec', 'ws'),
                {
                    recursive: true,
                },
            );
            const statePath = '.magicspec/ws/memory/state.md';
            const stale =
                '# State\n\n- Done: M1 — shared types compile\n- Next: M9.T9\n- Open: —\n';
            put(statePath, stale);
            const pipeline = (...flags) =>
                execFileSync(
                    process.execPath,
                    [
                        path.join(tempDir, 'scripts', 'sync.js'),
                        '--skip-meta',
                        '--skip-links',
                        '--skip-docs',
                        ...flags,
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                        env: {
                            ...process.env,
                            MAGIC_ROOT: '',
                        },
                    },
                );
            const read = () => fs.readFileSync(path.join(tempDir, statePath), 'utf8');

            const preview = pipeline('--dry-run');
            assert.ok(
                preview.includes('[Sync] (dry run)') &&
                    preview.includes(`would write state: ${statePath}`),
                preview,
            );
            assert.strictEqual(read(), stale, 'a dry run of the pipeline writes nothing');

            const first = pipeline();
            assert.ok(first.includes(`state: ${statePath}`), first);
            assert.ok(!read().includes('M9.T9'), 'the stale line was recomputed');
            const written = read();
            pipeline();
            assert.strictEqual(read(), written, 'a second pipeline run leaves the state as it is');
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 4. generate-context.js
    // ───────────────────────────────────────────────────────────────────────────
    test('generate-context.js should create comprehensive CONTEXT.md', () => {
        const tempDir = createTempWorkspace();
        try {
            fs.mkdirSync(path.join(tempDir, '.magicspec'));
            fs.writeFileSync(
                path.join(tempDir, 'package.json'),
                '{"name":"fixture","version":"1.0.0"}\n',
            );
            const scriptPath = path.join(
                tempDir,
                'skills',
                'magicspec',
                'scripts',
                'generate-context.js',
            );
            execSync(`node "${scriptPath}"`, {
                cwd: tempDir,
            });

            const contextContent = fs.readFileSync(
                path.join(tempDir, '.magicspec', 'CONTEXT.md'),
                'utf8',
            );
            assert.ok(fs.existsSync(path.join(tempDir, '.magicspec', 'CONTEXT.md')));
            assert.ok(contextContent.includes('Node.js'), 'Should detect Node.js technology');
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5. executor.js
    // ───────────────────────────────────────────────────────────────────────────
    test('executor.js should bump version on engine change', () => {
        const tempDir = createTempWorkspace(true);
        try {
            // update-engine-meta bails early when .checksums is missing (initializes and returns).
            // Seed checksums so the bump branch is exercised. The manifest builder lives in
            // scripts/ (developer-only); tempDir has scripts/ wired up by createTempWorkspace.
            generateChecksums(tempDir);

            // Trigger drift: modify a file so update-engine-meta detects change and bumps version
            fs.appendFileSync(
                path.join(tempDir, 'skills', 'magicspec', 'scripts', 'init.js'),
                '\n// drift\n',
            );

            const executorPath = path.join(
                tempDir,
                'skills',
                'magicspec',
                'scripts',
                'executor.js',
            );
            execSync(`node "${executorPath}" update-engine-meta`, {
                cwd: tempDir,
            });

            const versionFile = path.join(tempDir, 'skills', 'magicspec', '.version');
            const newVersion = fs.readFileSync(versionFile, 'utf8').trim();
            assert.strictEqual(newVersion, '1.0.1');
        } finally {
            cleanup(tempDir);
        }
    });

    test('init run as a person runs it in a project that is set up writes a missing readme of the state folder and rewrites a stale one, leaves one of the project, and changes no byte when run again (bootstrap.8, C161)', () => {
        const dir = makeSimConsumer();
        try {
            const readme = path.join(dir, '.magicspec', 'README.md');
            const init = () => {
                const { status, stdout, stderr } = simExec(dir, [
                    'init',
                ]);
                assert.strictEqual(status, 0, stderr);
                return stdout;
            };
            init();
            const text = fs.readFileSync(readme, 'utf8');

            fs.rmSync(readme);
            assert.match(init(), /Created \.magicspec\/README\.md/);
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), text, 'written when missing');

            fs.writeFileSync(readme, `${text}\nA line of an earlier engine.\n`);
            assert.match(init(), /Updated \.magicspec\/README\.md/);
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), text, 'rewritten when stale');

            const before = treeHashes(dir);
            init();
            assert.deepStrictEqual(treeHashes(dir), before, 'a second run changes no byte');

            const own = '# Our records\n';
            fs.writeFileSync(readme, own);
            assert.match(init(), /Left alone .*\.magicspec\/README\.md/);
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), own);
        } finally {
            cleanup(dir);
        }
    });
};
