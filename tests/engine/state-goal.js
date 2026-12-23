// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { createTempWorkspace, requireFromFixture, cleanup } = require('./lib/base');
const { simExec } = require('./lib/sim');
const { makeSetProject, readDocs, runGood, statusBrief, writeIn } = require('./lib/doc-set');

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // 7g. update-state.js — the goal block of live memory
    // ───────────────────────────────────────────────────────────────────────────
    const GOAL_FIXTURE = {
        statement: 'the import works end to end for all three formats',
        phase: 3,
        phaseTo: 5,
        taskLimit: 5,
        bound: 'give up after 5 rounds without progress',
        withoutProgress: 1,
        tasksDone: 2,
        iterations: 4,
        phasesDone: 1,
        started: '2026-11-12 09:00',
        criteria: [
            {
                state: 'met',
                text: 'CSV import round-trips',
                check: 'scenario S-1 passes',
            },
            {
                state: 'open',
                text: 'JSON import round-trips',
                check: 'scenario S-2 passes',
            },
            {
                state: 'blocked',
                text: 'XML import - namespaces',
                check: 'a decision on the parser',
            },
        ],
        consents: [
            {
                action: 'delete the old importer',
                reason: 'a destructive action',
            },
        ],
        premises: [
            {
                premise: 'JSON numbers are read as decimals',
                override: '/magicspec spec amend l1-import.md "read as floats"',
            },
        ],
    };

    test('the goal block renders and parses to the same object, a separator inside a text cannot split a line wrongly, and a file with no named goal reads as none', () => {
        const tempDir = createTempWorkspace();
        try {
            const { normalizeGoal, renderGoalSection, parseGoalSection } = requireFromFixture(
                tempDir,
                'lib',
                'goal-block.js',
            );
            const goal = normalizeGoal({
                ...GOAL_FIXTURE,
                criteria: [
                    {
                        state: 'open',
                        text: 'one — two',
                        check: 'a — b',
                    },
                ],
            });
            assert.strictEqual(
                goal.criteria[0].text,
                'one - two',
                'the separator inside a text is replaced',
            );
            assert.deepStrictEqual(
                parseGoalSection(`# State\n\n${renderGoalSection(goal)}\n## Progress\n`),
                goal,
            );
            // Phase and count forms record without a statement.
            const phaseOnly = normalizeGoal({
                phase: 4,
            });
            assert.deepStrictEqual(parseGoalSection(renderGoalSection(phaseOnly)), phaseOnly);
            assert.strictEqual(parseGoalSection('# Goal\n\n<!-- nothing recorded -->\n'), null);
            assert.strictEqual(parseGoalSection('# State\n'), null);
        } finally {
            cleanup(tempDir);
        }
    });

    test('a goal names a range of phases, records the premises the pursuit accepted, gives way to the criteria and never to a refusal when the block is full, and reads a block that predates both', () => {
        const tempDir = createTempWorkspace();
        try {
            const { normalizeGoal, renderGoalSection, parseGoalSection, describeScope, GoalError } =
                requireFromFixture(tempDir, 'lib', 'goal-block.js');
            const refusedFor = (goal, label) =>
                assert.throws(
                    () => normalizeGoal(goal),
                    (error) =>
                        error instanceof GoalError &&
                        /phaseTo/.test(/** @type {Error} */ (error).message),
                    label,
                );

            // A range names itself the way the commands spell it, and reads back to the same goal.
            const range = normalizeGoal({
                phase: 3,
                phaseTo: 5,
                taskLimit: 5,
            });
            assert.ok(renderGoalSection(range).includes('- **Target phase:** 3..5\n'));
            assert.deepStrictEqual(parseGoalSection(renderGoalSection(range)), range);
            assert.strictEqual(describeScope(range), 'M3..M5 5 tasks');
            assert.strictEqual(
                describeScope(
                    normalizeGoal({
                        phase: 3,
                        phaseTo: 5,
                    }),
                ),
                'M3..M5',
            );
            refusedFor(
                {
                    statement: 'g',
                    phaseTo: 5,
                },
                'a range with no first phase',
            );
            refusedFor(
                {
                    phase: 5,
                    phaseTo: 3,
                },
                'a range that ends before it starts',
            );
            refusedFor(
                {
                    phase: 3,
                    phaseTo: 4.5,
                },
                'a last phase that is not whole',
            );
            refusedFor(
                {
                    phase: 3,
                    phaseTo: 0,
                },
                'a last phase below one',
            );
            const single = normalizeGoal({
                phase: 3,
                phaseTo: 3,
            });
            assert.strictEqual(single.phaseTo, null, 'a range of one phase is no range');
            assert.ok(renderGoalSection(single).includes('- **Target phase:** 3\n'));

            // A premise is two texts, rendered after the consents, oldest first, with the same separator rule.
            const premised = normalizeGoal({
                statement: 'g',
                consents: [
                    {
                        action: 'a',
                        reason: 'r',
                    },
                ],
                premises: [
                    {
                        premise: 'one — two',
                        override: 'a — b',
                    },
                    {
                        premise: 'second',
                        override: 'c',
                    },
                ],
            });
            assert.deepStrictEqual(premised.premises[0], {
                premise: 'one - two',
                override: 'a - b',
            });
            const text = renderGoalSection(premised);
            assert.ok(text.includes('- [premise] one - two — a - b\n'));
            assert.ok(
                text.indexOf('- [consent]') < text.indexOf('- [premise] one - two') &&
                    text.indexOf('- [premise] one - two') < text.indexOf('- [premise] second'),
                'the premises follow the consents, the oldest first',
            );
            assert.deepStrictEqual(parseGoalSection(text), premised);
            assert.throws(
                () =>
                    normalizeGoal({
                        statement: 'g',
                        premises: [
                            {
                                premise: 'only one text',
                            },
                        ],
                    }),
                GoalError,
            );

            // A full block drops the oldest premises and counts them; it is refused only for what is not a premise.
            const open = (count) =>
                Array.from(
                    {
                        length: count,
                    },
                    (_, i) => ({
                        state: 'open',
                        text: `criterion ${i}`,
                        check: 'c',
                    }),
                );
            const ten = Array.from(
                {
                    length: 10,
                },
                (_, i) => ({
                    premise: `premise ${i}`,
                    override: `o${i}`,
                }),
            );
            const linesOf = (goal) => renderGoalSection(normalizeGoal(goal)).trimEnd().split('\n');
            const crowded = linesOf({
                statement: 'g',
                criteria: open(12),
                premises: ten,
                premisesDropped: 3,
            });
            assert.strictEqual(crowded.length, 28, 'the block fills its bound and no more');
            assert.deepStrictEqual(
                crowded.filter((line) => line.startsWith('- [premise]')),
                [
                    4,
                    5,
                    6,
                    7,
                    8,
                    9,
                ].map((i) => `- [premise] premise ${i} — o${i}`),
                'the oldest four gave way, the newest six stay',
            );
            assert.ok(
                crowded.includes('- **Premises dropped:** 7'),
                'the count adds to the one already recorded',
            );
            const oneLeft = linesOf({
                statement: 'g',
                criteria: open(18),
                premises: [
                    ten[0],
                    ten[1],
                ],
            });
            assert.deepStrictEqual(
                oneLeft.slice(-1),
                [
                    '- **Premises dropped:** 2',
                ],
                'with one line left the count takes it and no premise is kept',
            );
            const none = linesOf({
                statement: 'g',
                criteria: open(19),
                premises: ten,
            });
            assert.strictEqual(none.length, 28);
            assert.ok(
                !none.some((line) => /premise/i.test(line)),
                'with no line left no premise and no count is written, and the write is not refused',
            );
            assert.throws(
                () =>
                    renderGoalSection(
                        normalizeGoal({
                            statement: 'g',
                            criteria: open(30),
                        }),
                    ),
                GoalError,
                'criteria over the bound are still refused',
            );

            // A block with no premises reads with those fields empty.
            const old = parseGoalSection(
                '# Goal\n\n- **Goal:** g\n- **Target phase:** 3\n- **Without progress:** 1\n- [open] a — b\n',
            );
            assert.strictEqual(old.phase, 3);
            assert.strictEqual(old.withoutProgress, 1);
            assert.deepStrictEqual(old.criteria, [
                {
                    state: 'open',
                    text: 'a',
                    check: 'b',
                },
            ]);
            assert.strictEqual(old.phaseTo, null);
            assert.deepStrictEqual(old.premises, []);
            assert.strictEqual(old.premisesDropped, 0);
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // update-state.js — the state lines of live memory (session.8)
    // ───────────────────────────────────────────────────────────────────────────

    /** A project with one registered workspace, `docs`, and its live state. */
    const stateProject = (/** @type {string} */ state = '# State\n\n- Next: M1.T1\n') => {
        const dir = createTempWorkspace();
        fs.mkdirSync(path.join(dir, '.magicspec', 'docs', 'memory'), {
            recursive: true,
        });
        fs.writeFileSync(
            path.join(dir, '.magicspec', 'workspace.json'),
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
        fs.writeFileSync(path.join(dir, '.magicspec', 'docs', 'memory', 'state.md'), state);
        return dir;
    };
    const argvOf = (/** @type {string} */ dir, /** @type {string[]} */ args) => [
        path.join(dir, 'skills', 'magicspec', 'scripts', 'executor.js'),
        'update-state',
        '--workspace',
        'docs',
        ...args,
    ];
    const write = (/** @type {string} */ dir, /** @type {string[]} */ args) =>
        spawnSync(process.execPath, argvOf(dir, args), {
            cwd: dir,
            encoding: 'utf8',
        });
    const stateText = (/** @type {string} */ dir) =>
        fs.readFileSync(path.join(dir, '.magicspec', 'docs', 'memory', 'state.md'), 'utf8');

    test('state lines: --now then --done leaves one Done line, no Now line and no Open line of the task, and an Open line ends with its command (session.8)', () => {
        const dir = stateProject();
        try {
            for (const args of [
                [
                    '--now',
                    'M1.T1',
                ],
                [
                    '--now',
                    'M1.T1',
                ],
                [
                    '--open',
                    'M1.T1',
                    '--text',
                    'which format',
                    '--command',
                    'spec docs',
                ],
                [
                    '--open',
                    'M2',
                    '--text',
                    'a consent',
                ],
            ])
                assert.strictEqual(write(dir, args).status, 0);
            const during = stateText(dir);
            assert.strictEqual(during.match(/^- Now: M1\.T1$/gm)?.length, 1, 'one Now line');
            assert.match(during, /^- Open: M1\.T1 — which format; \/magicspec spec docs$/m);
            const done = write(dir, [
                '--done',
                'M1.T1',
                '--outcome',
                'ran and passed',
            ]);
            assert.strictEqual(done.status, 0, done.stderr);
            const after = stateText(dir);
            assert.match(after, /^- Done: M1\.T1 — ran and passed$/m);
            assert.doesNotMatch(after, /^- Now:/m);
            assert.doesNotMatch(after, /^- Open: M1\.T1 /m);
            assert.match(
                after,
                /^- Open: M2 — a consent$/m,
                'the Open line of another address stays',
            );
            assert.match(after, /^- Next: M1\.T1$/m, 'a line the writer does not own stays');
        } finally {
            cleanup(dir);
        }
    });

    test('state lines: six dead ends of a task leave the newest five, and the guard is set, replaced and cleared after the last Open line (session.8)', () => {
        const dir = stateProject();
        try {
            for (let i = 1; i <= 6; i++)
                assert.strictEqual(
                    write(dir, [
                        '--dead-end',
                        'M1.T1',
                        '--text',
                        `approach ${i} → failed`,
                    ]).status,
                    0,
                );
            const ends = stateText(dir).match(
                /^- Open: M1\.T1 — tried approach \d → failed; \/magicspec run docs$/gm,
            );
            assert.deepStrictEqual(
                ends?.map((l) => l.match(/approach (\d)/)?.[1]),
                [
                    '2',
                    '3',
                    '4',
                    '5',
                    '6',
                ],
            );
            for (const args of [
                [
                    '--guard',
                    'freeze',
                    '--path',
                    'src',
                ],
                [
                    '--guard',
                    'freeze',
                    '--path',
                    'lib',
                ],
                [
                    '--guard',
                    'careful',
                ],
            ])
                assert.strictEqual(write(dir, args).status, 0);
            const lines = stateText(dir).trimEnd().split('\n');
            assert.deepStrictEqual(lines.slice(-2), [
                '- Guard: freeze lib',
                '- Guard: careful',
            ]);
            assert.strictEqual(
                write(dir, [
                    '--guard',
                    'off',
                ]).status,
                0,
            );
            assert.doesNotMatch(stateText(dir), /^- Guard:/m);
        } finally {
            cleanup(dir);
        }
    });

    test('state lines: a refused argument writes nothing and exits non-zero with one line, and two writers started together both leave their line (session.8)', async () => {
        const dir = stateProject();
        try {
            const before = stateText(dir);
            for (const args of [
                [
                    '--done',
                    'M1.T1',
                ],
                [
                    '--guard',
                    'freeze',
                ],
                [
                    '--guard',
                    'loose',
                ],
                [
                    '--now',
                    ' ',
                ],
            ]) {
                const r = write(dir, args);
                assert.notStrictEqual(r.status, 0, args.join(' '));
                assert.strictEqual(r.stderr.trim().split('\n').length, 1, r.stderr);
                assert.strictEqual(stateText(dir), before, `${args.join(' ')} writes nothing`);
            }
            const started = [
                'M1.T1',
                'M1.T2',
            ].map(
                (task) =>
                    new Promise((resolve) => {
                        const child = spawn(
                            process.execPath,
                            argvOf(dir, [
                                '--now',
                                task,
                            ]),
                            {
                                cwd: dir,
                            },
                        );
                        child.on('close', resolve);
                    }),
            );
            assert.deepStrictEqual(
                await Promise.all(started),
                [
                    0,
                    0,
                ],
            );
            const after = stateText(dir);
            assert.match(after, /^- Now: M1\.T1$/m);
            assert.match(after, /^- Now: M1\.T2$/m);
        } finally {
            cleanup(dir);
        }
    });

    /** Records an outcome of an address, with any further options. */
    const done = (
        /** @type {string} */ dir,
        /** @type {string} */ address,
        /** @type {string} */ outcome,
        /** @type {string[]} */ ...more
    ) =>
        write(dir, [
            '--done',
            address,
            '--outcome',
            outcome,
            ...more,
        ]);

    test('state lines: --done --correct replaces the one Done line of an address where it stands and leaves every other byte, and --done alone still adds a line (session.8)', () => {
        const state = [
            '# State',
            '',
            '- Done: M1.T1 — ran 8/8',
            '- Done: M1.T10 — ran',
            '- Done: chore: bump the linter — ran',
            '- Done: chore: bump — ran 8/8',
            '- Open: M1.T1 — a question',
            '- Next: none',
            '',
        ].join('\r\n');
        const dir = stateProject(state);
        try {
            const task = done(dir, 'M1.T1', 'ran 7/7', '--correct');
            assert.strictEqual(task.status, 0, task.stderr);
            const chore = done(dir, 'chore: bump', 'ran 7/7', '--correct');
            assert.strictEqual(chore.status, 0, chore.stderr);
            assert.strictEqual(
                stateText(dir),
                state
                    .replace('M1.T1 — ran 8/8', 'M1.T1 — ran 7/7')
                    .replace('bump — ran 8/8', 'bump — ran 7/7'),
            );
            assert.strictEqual(done(dir, 'M1.T1', 'ran again').status, 0);
            assert.deepStrictEqual(stateText(dir).match(/^- Done: M1\.T1 — [^\r\n]*/gm), [
                '- Done: M1.T1 — ran 7/7',
                '- Done: M1.T1 — ran again',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('state lines: --correct is refused with one line and writes nothing for an address in flight, with no Done line or with several, and without --done (session.8)', () => {
        const state = [
            '# State',
            '',
            '- Now: M1.T1',
            '- Done: M1.T1 — ran',
            '- Done: M1.T2 — ran',
            '- Done: M1.T2 — ran again',
            '- Done: M1.T30 — ran',
            '',
        ].join('\n');
        const dir = stateProject(state);
        try {
            for (const [r, why] of /** @type {const} */ ([
                [
                    done(dir, 'M1.T1', 'x', '--correct'),
                    /M1\.T1 has a Now line/,
                ],
                [
                    done(dir, 'M1.T2', 'x', '--correct'),
                    /M1\.T2 has 2 Done lines/,
                ],
                [
                    done(dir, 'M1.T3', 'x', '--correct'),
                    /M1\.T3 has no Done line/,
                ],
                [
                    done(dir, 'M1.T30', ' ', '--correct'),
                    /the outcome is empty/,
                ],
                [
                    write(dir, [
                        '--correct',
                    ]),
                    /--correct needs --done/,
                ],
                [
                    write(dir, [
                        '--now',
                        'M1.T4',
                        '--correct',
                    ]),
                    /--correct needs --done/,
                ],
            ])) {
                assert.strictEqual(r.status, 1, r.stdout);
                assert.match(r.stderr, why);
                assert.strictEqual(r.stderr.trim().split('\n').length, 1, r.stderr);
                assert.strictEqual(stateText(dir), state);
            }
            const after = done(dir, 'M1.T30', 'ran 7/7', '--correct');
            assert.strictEqual(after.status, 0, 'a refusal leaves no lock behind');
        } finally {
            cleanup(dir);
        }
    });

    test('state lines: --done of an address leaves the Now and Open lines of another that begins with it, a chore beside a longer chore and M1.T1 beside M1.T10 (session.8)', () => {
        for (const [address, other] of [
            [
                'chore: bump',
                'chore: bump the linter',
            ],
            [
                'M1.T1',
                'M1.T10',
            ],
        ]) {
            const dir = stateProject(
                [
                    '# State',
                    '',
                    `- Now: ${other}`,
                    `- Now: ${address}`,
                    `- Open: ${other} — waits for a release`,
                    `- Open: ${address} — which version`,
                    '- Next: none',
                    '',
                ].join('\n'),
            );
            try {
                const r = done(dir, address, 'ran');
                assert.strictEqual(r.status, 0, r.stderr);
                assert.strictEqual(
                    stateText(dir),
                    [
                        '# State',
                        '',
                        `- Now: ${other}`,
                        `- Done: ${address} — ran`,
                        `- Open: ${other} — waits for a release`,
                        '- Next: none',
                        '',
                    ].join('\n'),
                );
            } finally {
                cleanup(dir);
            }
        }
    });

    test('state lines: the dead ends of a chore are counted apart from those of another whose title goes on from its own (session.8)', () => {
        const dir = stateProject();
        try {
            for (const [address, count] of /** @type {const} */ ([
                [
                    'chore: bump the linter',
                    3,
                ],
                [
                    'chore: bump',
                    6,
                ],
            ]))
                for (let i = 1; i <= count; i++)
                    assert.strictEqual(
                        write(dir, [
                            '--dead-end',
                            address,
                            '--text',
                            `approach ${i} → failed`,
                        ]).status,
                        0,
                    );
            const kept = [
                ...stateText(dir).matchAll(/^- Open: (chore: .+?) — tried approach (\d) /gm),
            ].map((m) => `${m[1]} ${m[2]}`);
            assert.deepStrictEqual(kept, [
                'chore: bump the linter 1',
                'chore: bump the linter 2',
                'chore: bump the linter 3',
                'chore: bump 2',
                'chore: bump 3',
                'chore: bump 4',
                'chore: bump 5',
                'chore: bump 6',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    /** The `good` set with the live state given as its lines after that of M1. */
    const setWithState = (/** @type {string[]} */ ...lines) => {
        const dir = makeSetProject('good');
        writeState(dir, lines);
        return dir;
    };
    const writeState = (/** @type {string} */ dir, /** @type {string[]} */ lines) =>
        writeIn(
            dir,
            '.magicspec/docs/memory/state.md',
            `# State\n\n- Done: M1 — shared types compile\n${lines.join('\n')}\n`,
        );
    const labelled = (/** @type {string} */ dir) =>
        readDocs(dir, 'memory/state.md')
            .split('\n')
            .filter((l) => l.startsWith('- '));

    test('state lines: a Done line edited by hand counts whatever mark follows its address, in the briefing and in the checker, and one of another address does not (session.8)', () => {
        const dir = setWithState();
        try {
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — Greet with hello\n\n- Source: owner\n- Kind: revision\n- Status: built\n- Affects: hello.1\n- Changes: the greeting\n- Built by: M2\n- Evidence: none found\n- Why: clarity\n',
            );
            for (const [line, counted] of /** @type {const} */ ([
                [
                    'M2: greets',
                    true,
                ],
                [
                    'M2, greets',
                    true,
                ],
                [
                    'M2; greets',
                    true,
                ],
                [
                    'M2. Greets',
                    true,
                ],
                [
                    'M2—greets',
                    true,
                ],
                [
                    'M2.T1 — ran',
                    false,
                ],
                [
                    'M2-M4 — ran',
                    false,
                ],
                [
                    'M20: greets',
                    false,
                ],
                [
                    'M2a — greets',
                    false,
                ],
            ])) {
                writeState(dir, [
                    `- Done: ${line}`,
                ]);
                assert.match(
                    statusBrief(dir),
                    new RegExp(`^Progress: ${counted ? 2 : 1} of 2 milestones done$`, 'm'),
                    line,
                );
                const findings = simExec(dir, [
                    'check-docs',
                ]).stdout;
                assert.match(findings, /C1 lists hello\.1/, 'the checker read the change');
                assert.strictEqual(/M2 is not done/.test(findings), !counted, line);
            }
        } finally {
            cleanup(dir);
        }
    });

    test('state lines: an Open line edited by hand holds its task back, and --done and --correct take a line edited by hand for the address it names and for no other (session.8)', () => {
        const waits = '- Open: M2.T1: waits; /magicspec spec docs';
        const dir = setWithState(waits);
        try {
            assert.match(
                runGood(dir, 'finalize', '--workflow=run', '--workspace=docs'),
                /^Next: \/magicspec spec docs /m,
                'the task waits for its answer',
            );
            writeState(dir, [
                '- Now: M2.T1: greet',
                '- Now: M2.T10: greet twice',
                waits,
                '- Open: M2.T10: waits too',
                '- Open: M2: a consent',
            ]);
            const before = readDocs(dir, 'memory/state.md');
            runGood(dir, 'update-state', '--now', 'M2.T1');
            assert.strictEqual(readDocs(dir, 'memory/state.md'), before, 'it is in flight');
            runGood(dir, 'update-state', '--done', 'M2.T1', '--outcome', 'ran');
            assert.deepStrictEqual(labelled(dir).slice(1), [
                '- Done: M2.T1 — ran',
                '- Now: M2.T10: greet twice',
                '- Open: M2.T10: waits too',
                '- Open: M2: a consent',
            ]);
            writeState(dir, [
                '- Done: M2.T10: old',
                '- Done: M2.T1: old',
            ]);
            runGood(dir, 'update-state', '--done', 'M2.T1', '--outcome', 'new', '--correct');
            assert.deepStrictEqual(labelled(dir).slice(1), [
                '- Done: M2.T10: old',
                '- Done: M2.T1 — new',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('state lines: the day of a milestone is that of its Done line edited by hand, so a scenario run after it is not suggested and one run before it is (session.8)', () => {
        const dir = setWithState('- Done: M2.T1 — ran', '- Done: M2: greets');
        try {
            const env = {
                ...process.env,
                GIT_AUTHOR_DATE: '2020-01-10T12:00:00+0000',
                GIT_COMMITTER_DATE: '2020-01-10T12:00:00+0000',
            };
            for (const args of [
                [
                    'add',
                    '.magicspec',
                ],
                [
                    'commit',
                    '-q',
                    '-m',
                    'fixture',
                ],
            ])
                assert.strictEqual(
                    spawnSync('git', args, {
                        cwd: dir,
                        env,
                    }).status,
                    0,
                );
            const suggested = (/** @type {string} */ lastRun) => {
                writeIn(
                    dir,
                    '.magicspec/docs/simulations/area.md',
                    `## S-1: A greeting\n\n**Milestone:** M2\n\n**Last run:** ${lastRun}\n`,
                );
                return runGood(dir, 'finalize', '--workflow=run', '--workspace=docs').includes(
                    '/magicspec simulate area',
                );
            };
            assert.strictEqual(suggested('2020-01-09'), true, 'run before the milestone');
            assert.strictEqual(suggested('2020-01-11'), false, 'run after the milestone');
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // goal-tick.js — the progress of a goal, counted (session.10)
    // ───────────────────────────────────────────────────────────────────────────

    /** A project whose workspace `docs` records the goal given as its lines. */
    const goalProject = (/** @type {string[]} */ lines) => {
        const dir = stateProject('# State\n\n- Now: M1.T1\n');
        fs.writeFileSync(
            path.join(dir, '.magicspec', 'docs', 'memory', 'goal.md'),
            [
                '# Goal',
                '',
                ...lines,
                '',
            ].join('\n'),
        );
        return dir;
    };
    const tick = (/** @type {string} */ dir, /** @type {string[]} */ ...args) => {
        const r = spawnSync(
            process.execPath,
            [
                path.join(dir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                'goal-tick',
                '--workspace',
                'docs',
                ...args,
            ],
            {
                cwd: dir,
                encoding: 'utf8',
            },
        );
        assert.strictEqual(r.status, 0, r.stdout + r.stderr);
        return r.stdout;
    };
    const goalText = (/** @type {string} */ dir) =>
        fs.readFileSync(path.join(dir, '.magicspec', 'docs', 'memory', 'goal.md'), 'utf8');
    const snapshotOf = (/** @type {string} */ dir) =>
        path.join(dir, '.magicspec', '.cache', 'goal', 'docs.json');

    test('goal-tick: three iterations that change no recorded state stop the goal for no progress (session.10)', () => {
        const dir = goalProject([
            '- **Goal:** ship it',
            '- [open] it ships — the release exists',
        ]);
        try {
            const ends = [];
            for (let i = 0; i < 3; i++) {
                tick(dir, '--before');
                assert.ok(fs.existsSync(snapshotOf(dir)), 'the states are kept before the step');
                const out = tick(dir);
                assert.ok(!fs.existsSync(snapshotOf(dir)), 'the kept states go with the tick');
                ends.push(out.trim().split('\n').pop());
            }
            assert.deepStrictEqual(ends, [
                'continue',
                'continue',
                'stop: no progress',
            ]);
            assert.match(goalText(dir), /^- \*\*Without progress:\*\* 3$/m);
            assert.match(goalText(dir), /^- \*\*Iterations:\*\* 3$/m);
            assert.match(goalText(dir), /^- \[open\] it ships — the release exists$/m);
        } finally {
            cleanup(dir);
        }
    });

    test('goal-tick: a task that gains its Done line counts as progress and a done task, and a task limit stops the goal at it (session.10)', () => {
        for (const [limit, end] of [
            [
                null,
                'continue',
            ],
            [
                1,
                'stop: bound reached',
            ],
        ]) {
            const dir = goalProject([
                '- **Goal:** ship it',
                ...(limit === null
                    ? []
                    : [
                          `- **Task limit:** ${limit}`,
                      ]),
                '- **Without progress:** 2',
                '- [open] it ships — the release exists',
            ]);
            try {
                tick(dir, '--before');
                assert.strictEqual(
                    write(dir, [
                        '--done',
                        'M1.T1',
                        '--outcome',
                        'built',
                    ]).status,
                    0,
                );
                const out = tick(dir);
                assert.match(out, /iteration 1, progress; tasks done 1, milestones done 0/);
                assert.strictEqual(out.trim().split('\n').pop(), end);
                assert.match(goalText(dir), /^- \*\*Without progress:\*\* 0$/m);
                assert.match(goalText(dir), /^- \*\*Tasks done:\*\* 1$/m);
            } finally {
                cleanup(dir);
            }
        }
    });

    test('goal-tick: a chore finished after another one counts as progress, and a corrected outcome does not (session.10)', () => {
        for (const [address, correct, said, without] of /** @type {const} */ ([
            [
                'chore: bump',
                [],
                'progress',
                0,
            ],
            [
                'chore: tidy',
                [
                    '--correct',
                ],
                'no progress (2 in a row)',
                2,
            ],
        ])) {
            const dir = goalProject([
                '- **Goal:** ship it',
                '- **Without progress:** 1',
                '- [open] it ships — the release exists',
            ]);
            try {
                assert.strictEqual(done(dir, 'chore: tidy', 'ok').status, 0);
                tick(dir, '--before');
                const r = done(dir, address, 'ran', ...correct);
                assert.strictEqual(r.status, 0, r.stderr);
                assert.ok(
                    tick(dir).includes(`iteration 1, ${said}; tasks done 0, milestones done 0`),
                    `${address}: ${goalText(dir)}`,
                );
                assert.ok(goalText(dir).includes(`- **Without progress:** ${without}\n`));
            } finally {
                cleanup(dir);
            }
        }
    });

    test('goal-tick: without kept states it counts the iteration, compares nothing and says so (session.10)', () => {
        const dir = goalProject([
            '- **Goal:** ship it',
            '- **Without progress:** 1',
        ]);
        try {
            const out = tick(dir);
            assert.match(out, /iteration 1, no states were kept before the step: nothing compared/);
            assert.match(goalText(dir), /^- \*\*Without progress:\*\* 1$/m);
            assert.match(goalText(dir), /^- \*\*Iterations:\*\* 1$/m);
        } finally {
            cleanup(dir);
        }
    });
};
