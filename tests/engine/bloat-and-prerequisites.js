// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    createTempWorkspace,
    requireFromFixture,
    cleanup,
    generateChecksums,
    runCheckPrerequisites,
} = require('./lib/base');

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // 5m. check-bloat.js — the thresholds are advisory defaults a project may
    //     change in workspace.json; component files are scanned in every subdirectory of spec/,
    //     task files in every stack/{stack}/tasks/.
    // ───────────────────────────────────────────────────────────────────────────
    const makeBloatProject = (config, files) => {
        const tempDir = createTempWorkspace();
        const wsDir = path.join(tempDir, '.magicspec', 'ws');
        for (const folder of [
            'spec/sub',
            'stack/node/tasks',
            'memory',
        ]) {
            fs.mkdirSync(path.join(wsDir, folder), {
                recursive: true,
            });
        }
        if (config !== null) {
            fs.writeFileSync(
                path.join(tempDir, '.magicspec', 'settings.json'),
                typeof config === 'string' ? config : JSON.stringify(config),
            );
        }
        for (const [rel, lines] of Object.entries(files)) {
            fs.writeFileSync(path.join(wsDir, rel), `${'line\n'.repeat(lines - 1)}line`);
        }
        return tempDir;
    };

    const bloatSignals = (tempDir) => {
        const result = spawnSync(
            'node',
            [
                path.join(tempDir, 'skills', 'magicspec', 'scripts', 'check-bloat.js'),
                '--json',
            ],
            {
                cwd: tempDir,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    MAGIC_WORKSPACE_DIR: '.magicspec/ws',
                },
            },
        );
        assert.strictEqual(result.status, 0, result.stdout + result.stderr);
        return JSON.parse(result.stdout).issues.map(
            (i) => `${i.type} ${i.file} ${i.lines}/${i.limit}`,
        );
    };

    test('check-bloat: the bloat override is honored for component and task files, an omitted key keeps its default, and a threshold of 0 turns off only its own tier', () => {
        const files = {
            'spec/a.md': 25,
            'spec/b.md': 45,
            'stack/node/tasks/M1.md': 260,
            'stack/node/tasks/M2.md': 60,
            'stack/node/tasks/M3.md': 120,
        };
        const dirs = [];
        const signalsFor = (config) => {
            const dir = makeBloatProject(config, files);
            dirs.push(dir);
            return bloatSignals(dir);
        };
        try {
            assert.deepStrictEqual(
                signalsFor({
                    bloat: {
                        spec: {
                            soft: 20,
                            hard: 40,
                        },
                    },
                }),
                [
                    'SPEC_BLOAT spec/a.md 25/20',
                    'SPEC_DECOMPOSE spec/b.md 45/40',
                    'TASK_BLOAT stack/node/tasks/M1.md 260/250',
                ],
                'the spec override applies; the task thresholds keep 250/400 because their keys are omitted',
            );
            assert.deepStrictEqual(
                signalsFor({
                    bloat: {
                        task: {
                            soft: 50,
                            hard: 100,
                        },
                    },
                }),
                [
                    'TASK_DECOMPOSE stack/node/tasks/M1.md 260/100',
                    'TASK_BLOAT stack/node/tasks/M2.md 60/50',
                    'TASK_DECOMPOSE stack/node/tasks/M3.md 120/100',
                ],
                'the task override applies to task files',
            );
            assert.deepStrictEqual(
                signalsFor({
                    bloat: {
                        spec: {
                            soft: 0,
                            hard: 40,
                        },
                    },
                }),
                [
                    'SPEC_DECOMPOSE spec/b.md 45/40',
                    'TASK_BLOAT stack/node/tasks/M1.md 260/250',
                ],
                'a soft threshold of 0 turns off the soft signal and leaves the hard one',
            );
            assert.deepStrictEqual(
                signalsFor({
                    bloat: {
                        spec: {
                            soft: 20,
                            hard: 0,
                        },
                    },
                }),
                [
                    'SPEC_BLOAT spec/a.md 25/20',
                    'SPEC_BLOAT spec/b.md 45/20',
                    'TASK_BLOAT stack/node/tasks/M1.md 260/250',
                ],
                'a hard threshold of 0 turns off the hard signal and leaves the soft one',
            );

            // Control: with no override the defaults decide, so the override is read and not merely tolerated.
            assert.deepStrictEqual(
                signalsFor({
                    finalization: {
                        enabled: true,
                    },
                }),
                [
                    'TASK_BLOAT stack/node/tasks/M1.md 260/250',
                ],
                'no bloat section: the defaults 300/500 and 250/400 apply',
            );
        } finally {
            dirs.forEach(cleanup);
        }
    });

    test('check-bloat: a component file in a subdirectory of spec/ is scanned, and a missing, unparsable or non-numeric configuration leaves the default thresholds', () => {
        const files = {
            'spec/exactly-300.md': 300,
            'spec/over.md': 301,
            'spec/sub/deep.md': 501,
            'stack/node/tasks/M1.md': 250,
            'stack/node/tasks/M2.md': 251,
        };
        const expected = [
            'SPEC_BLOAT spec/over.md 301/300',
            'SPEC_DECOMPOSE spec/sub/deep.md 501/500',
            'TASK_BLOAT stack/node/tasks/M2.md 251/250',
        ];
        const dirs = [];
        try {
            for (const config of [
                null,
                '{ not json',
                {
                    bloat: {
                        spec: {
                            soft: 'ten',
                            hard: -5,
                        },
                        task: null,
                    },
                },
            ]) {
                const dir = makeBloatProject(config, files);
                dirs.push(dir);
                assert.deepStrictEqual(
                    bloatSignals(dir),
                    expected,
                    `defaults stand for ${typeof config === 'string' ? 'an unparsable file' : config === null ? 'no file' : 'non-numeric values'}; a file at the threshold is not flagged, a nested component file is`,
                );
            }
        } finally {
            dirs.forEach(cleanup);
        }
    });

    test('check-bloat: a working document is flagged by size in kilobytes, with the doc override honored and a threshold of 0 turning off its own tier', () => {
        // 'line\n' is 5 bytes: 7000 lines is 34 KB (soft), 14000 lines is 68 KB (hard).
        /** @type {Record<string, number>} */
        const sizes = {
            'plan.md': 7000,
            'product.md': 14000,
            'rules.md': 10,
        };
        const docIssues = (config, files = sizes) => {
            const dir = makeBloatProject(config, files);
            try {
                const result = spawnSync(
                    'node',
                    [
                        path.join(dir, 'skills', 'magicspec', 'scripts', 'check-bloat.js'),
                        '--json',
                    ],
                    {
                        cwd: dir,
                        encoding: 'utf8',
                        env: {
                            ...process.env,
                            MAGIC_WORKSPACE_DIR: '.magicspec/ws',
                        },
                    },
                );
                assert.strictEqual(result.status, 0, result.stdout + result.stderr);
                return JSON.parse(result.stdout).issues.filter((i) => i.type.startsWith('DOC_'));
            } finally {
                cleanup(dir);
            }
        };
        const docSignals = (config, files) =>
            docIssues(config, files).map((i) => `${i.type} ${i.file} ${i.limit}`);

        assert.deepStrictEqual(
            docSignals(null),
            [
                'DOC_DECOMPOSE .magicspec/ws/product.md 60',
                'DOC_BLOAT .magicspec/ws/plan.md 30',
            ],
            'defaults 30/60 KB: the product is over the hard tier, the plan over the soft one, the small rules are not flagged',
        );
        assert.deepStrictEqual(
            docSignals({
                bloat: {
                    doc: {
                        soft: 20,
                        hard: 0,
                    },
                },
            }),
            [
                'DOC_BLOAT .magicspec/ws/product.md 20',
                'DOC_BLOAT .magicspec/ws/plan.md 20',
            ],
            'an override replaces the soft tier and a hard threshold of 0 turns only the hard tier off',
        );
        assert.deepStrictEqual(
            docSignals({
                bloat: {
                    doc: {
                        soft: 0,
                        hard: 0,
                    },
                },
            }),
            [],
            'both thresholds at 0 turn the document signal off',
        );

        // The live state is a working document too, and no remedy breaks the set (audit.4): the
        // tasks and units cite each change, and a Done line is the only record of finished work.
        const records = {
            'changes.md': 14000,
            'memory/state.md': 7000,
        };
        assert.deepStrictEqual(docSignals(null, records), [
            'DOC_DECOMPOSE .magicspec/ws/changes.md 60',
            'DOC_BLOAT .magicspec/ws/memory/state.md 30',
        ]);
        const [changes, state] = docIssues(null, records).map((i) => i.remedy);
        assert.match(changes, /every entry stays/);
        assert.doesNotMatch(changes, /archive|move/);
        assert.match(
            state,
            /update-state --done \{address\} --outcome "\{shorter text\}" --correct/,
        );
        assert.match(state, /every Done line stays/);
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 6. check-prerequisites.js
    // ───────────────────────────────────────────────────────────────────────────
    // A git fixture holding a fresh document set as the default workspace `docs`.
    const makeSetFixture = () => {
        const tempDir = createTempWorkspace(true);
        const state = path.join(tempDir, '.magicspec');
        const docs = path.join(state, 'docs');
        fs.mkdirSync(path.join(docs, 'memory'), {
            recursive: true,
        });
        fs.writeFileSync(
            path.join(state, 'workspace.json'),
            JSON.stringify({
                default: 'docs',
                workspaces: {
                    docs: {
                        format: '4',
                    },
                },
            }),
        );
        for (const name of [
            'product.md',
            'rules.md',
            'memory/state.md',
        ])
            fs.writeFileSync(path.join(docs, name), `# ${name}\n`);
        return tempDir;
    };

    // The runner hands the resolved workspace to the script in MAGIC_WORKSPACE_DIR.
    const runForDocs = (tempDir, ...flags) =>
        JSON.parse(
            spawnSync(
                'node',
                [
                    path.join(tempDir, 'skills', 'magicspec', 'scripts', 'check-prerequisites.js'),
                    '--json',
                    ...flags,
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        MAGIC_WORKSPACE_DIR: '.magicspec/docs',
                    },
                },
            ).stdout,
        );

    test('check-prerequisites.js reads the set of a workspace, requires what a flag names, and needs the registry (integrity.4)', () => {
        const tempDir = makeSetFixture();
        try {
            // The integrity pass needs the manifest (developer-only builder in scripts/).
            generateChecksums(tempDir);

            const fresh = runForDocs(tempDir);
            assert.strictEqual(fresh.ok, true, JSON.stringify(fresh));
            assert.strictEqual(fresh.artifacts['product.md'].exists, true);
            assert.strictEqual(fresh.artifacts['plan.md'].exists, false);
            assert.doesNotMatch(JSON.stringify(fresh), /INDEX\.md|PLAN\.md|TASKS\.md/);

            const required = runForDocs(tempDir, '--require-plan', '--require-specs');
            assert.strictEqual(required.ok, false);
            assert.deepStrictEqual(required.missing_required, [
                'plan.md',
                'component files',
            ]);

            // Before the registry exists the project is not initialized.
            fs.rmSync(path.join(tempDir, '.magicspec', 'workspace.json'));
            const bare = runCheckPrerequisites(tempDir);
            assert.strictEqual(bare.ok, false);
            assert.deepStrictEqual(bare.missing_required, [
                '.magicspec/workspace.json',
            ]);
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 6. check-prerequisites.js — the names of the registered workspaces
    // ───────────────────────────────────────────────────────────────────────────
    test('check-prerequisites.js gives one finding with its remedy for a workspace registered under a device name (integrity.4)', () => {
        const tempDir = makeSetFixture();
        try {
            const state = path.join(tempDir, '.magicspec');
            fs.writeFileSync(
                path.join(state, 'workspace.json'),
                JSON.stringify({
                    workspaces: {
                        con: {
                            format: '4',
                        },
                        ok: {
                            format: '4',
                        },
                    },
                }),
            );
            const report = runCheckPrerequisites(tempDir);
            const reserved = report.warnings.filter((w) => w.type === 'WORKSPACE_NAME_RESERVED');
            assert.strictEqual(reserved.length, 1, JSON.stringify(report.warnings));
            assert.match(reserved[0].message, /'con'/);
            assert.ok(reserved[0].fix, 'the finding carries its remedy');
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 6. check-prerequisites.js — the fragments and the checks of a card kept in a folder
    // ───────────────────────────────────────────────────────────────────────────
    test('check-prerequisites.js reports a fragment a card names but lacks and a file of its folder no row names, a program among them, a check in the same way, and fails on none (roles.8, integrity.4)', () => {
        const tempDir = makeSetFixture();
        try {
            const roles = path.join(tempDir, 'skills', 'magicspec', 'roles');
            const card = (id, fragments, checks = []) =>
                [
                    '---',
                    `id: ${id}`,
                    'name: Lens card',
                    'layer: reviewer',
                    'deprecated: false',
                    '---',
                    '',
                    '# Lens card',
                    '',
                    '## Mission',
                    '',
                    'Judge a product through one lens per kind.',
                    '',
                    '## Fragments',
                    '',
                    '| Fragment | Read for |',
                    '| --- | --- |',
                    // The second cell's code span names no fragment: only spans under the card's folder are rows.
                    ...fragments.map((f) => `| \`${f}\` | a kind of product, at \`simulate.md\` |`),
                    '',
                    '## Checks',
                    '',
                    '| Check | Given |',
                    '| --- | --- |',
                    ...checks.map((f) => `| \`${f}\` | two numbers |`),
                    '',
                    '## Anti-patterns',
                    '',
                    '- `lens-card/ghost.md` named outside the table is no row.',
                    '',
                ].join('\n');
            const write = (rel, text) => {
                fs.mkdirSync(path.dirname(path.join(roles, rel)), {
                    recursive: true,
                });
                fs.writeFileSync(path.join(roles, rel), text);
            };
            write(
                'lens-card.md',
                card(
                    'lens-card',
                    [
                        'lens-card/app.md',
                        'lens-card/player.md',
                    ],
                    [
                        'lens-card/checks/kept.cjs',
                        'lens-card/checks/absent.cjs',
                        'lens-card/checks/other.js',
                    ],
                ),
            );
            write('lens-card/app.md', '# The application lens\n');
            write('lens-card/notes.md', '# Not named\n');
            write('lens-card/tool.js', 'module.exports = 1;\n');
            // The third file is named, but nothing starts a check of its extension.
            for (const file of [
                'kept.cjs',
                'spare.cjs',
                'other.js',
            ])
                write(`lens-card/checks/${file}`, 'module.exports = 1;\n');
            write(
                'kept-card.md',
                card('kept-card', [
                    'kept-card/app.md',
                ]),
            );
            write('kept-card/app.md', '# The application lens\n');
            generateChecksums(tempDir);

            const result = runCheckPrerequisites(tempDir);
            assert.strictEqual(result.ok, true, 'none of the codes fails the check');
            const of = (type) =>
                result.warnings.filter((w) => w.type === type).map((w) => w.message);
            const missingChecks = of('ROLE_CHECK_MISSING');
            assert.strictEqual(missingChecks.length, 2, missingChecks.join('\n'));
            assert.match(missingChecks[0], /lens-card\/checks\/absent\.cjs.* does not exist/);
            assert.match(missingChecks[1], /lens-card\/checks\/other\.js.* nothing starts it/);
            const unlistedChecks = of('ROLE_CHECK_UNLISTED');
            assert.strictEqual(unlistedChecks.length, 1, unlistedChecks.join('\n'));
            assert.match(unlistedChecks[0], /lens-card\/checks\/spare\.cjs/);
            const missing = of('ROLE_FRAGMENT_MISSING');
            assert.strictEqual(missing.length, 1, missing.join('\n'));
            assert.ok(missing[0].includes('lens-card/player.md'), 'the absent fragment is named');
            const unlisted = of('ROLE_FRAGMENT_UNLISTED');
            assert.strictEqual(unlisted.length, 2, unlisted.join('\n'));
            assert.ok(
                unlisted.some((m) => m.includes('lens-card/notes.md')) &&
                    unlisted.some((m) => m.includes('lens-card/tool.js')),
                'each unnamed file is named, the program among them',
            );
            assert.ok(
                ![
                    ...missing,
                    ...unlisted,
                ].some((m) => m.includes('kept-card')),
                'a folder whose table and files agree yields neither',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 6c. scan-hygiene.js — shared strip-before-match helper
    // ───────────────────────────────────────────────────────────────────────────
    test('scan-hygiene.js stripQuoted removes fenced and inline-quoted content, preserving line count', () => {
        const tempDir = createTempWorkspace();
        try {
            const { stripQuoted } = requireFromFixture(tempDir, 'lib', 'scan-hygiene.js');

            const input = [
                'a',
                '```',
                '- [ ] quoted in a fence',
                '```',
                'b `- [ ] quoted in a span` c',
                '> a blockquoted - [ ] item survives',
                '<!-- an HTML comment - [ ] also survives -->',
            ].join('\n');

            const out = stripQuoted(input);
            const outLines = out.split('\n');

            assert.strictEqual(
                outLines.length,
                input.split('\n').length,
                'line count must be preserved',
            );
            assert.doesNotMatch(outLines[2], /- \[ \]/, 'fenced content must not survive');
            assert.doesNotMatch(outLines[4], /- \[ \]/, 'inline-span content must not survive');
            assert.match(
                outLines[5],
                /blockquoted - \[ \] item survives/,
                'blockquotes are out of scope (§2) and must be untouched',
            );
            assert.match(
                outLines[6],
                /HTML comment - \[ \] also survives/,
                'HTML comments are out of scope (§2) and must be untouched',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('scan-hygiene.js stripQuoted removes fences before spans (a stray backtick inside a fence must not swallow trailing text)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { stripQuoted } = requireFromFixture(tempDir, 'lib', 'scan-hygiene.js');

            // A fence containing a single backtick would, if spans were stripped
            // first, be read as an unterminated span delimiter and swallow every-
            // thing up to the next real backtick — including the sentinel below.
            const input = [
                '```',
                'a single ` backtick inside a fence',
                '```',
                'SENTINEL should survive `this real span`',
            ].join('\n');

            const out = stripQuoted(input);
            assert.match(
                out,
                /SENTINEL should survive/,
                'fence-first ordering must not let a stray backtick swallow trailing content',
            );
        } finally {
            cleanup(tempDir);
        }
    });
};
