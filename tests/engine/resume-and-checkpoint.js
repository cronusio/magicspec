// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');
const {
    createTempWorkspace,
    cleanup,
    createFinalizeFixture,
    writeTaskFile,
    commitFixture,
    writeTreeFile,
} = require('./lib/base');
const { writeResumeFixture, treeDigest } = require('./lib/sim');
const { runHeld, ALWAYS } = require('./lib/held');

module.exports = () => {
    const runResumeState = (tempDir, args = []) =>
        spawnSync(
            process.execPath,
            [
                path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                'resume-state',
                ...args,
            ],
            {
                cwd: tempDir,
                encoding: 'utf8',
            },
        );

    const stateOf = (tempDir, workspace = 'engine') =>
        path.join(tempDir, '.magicspec', workspace, 'memory', 'state.md');
    const resumeOf = (tempDir, ...args) =>
        runResumeState(tempDir, [
            '--workspace=engine',
            ...args,
        ]);

    test('resume-state stays silent when nothing is recorded in flight, even beside a stale handoff file (H1)', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {
                    staleHandoff: true,
                },
            });
            assert.ok(
                fs.existsSync(path.join(tempDir, '.magicspec', 'engine', 'HANDOFF.json')),
                'fixture precondition: the stale snapshot is on disk',
            );
            const quiet = resumeOf(tempDir);
            assert.strictEqual(quiet.status, 0);
            assert.strictEqual(
                quiet.stdout,
                '',
                `a leftover snapshot with nothing in flight must not trigger a resume → "${quiet.stdout}"`,
            );

            // A `Now` line that says nothing is nothing in flight.
            fs.writeFileSync(stateOf(tempDir), '# State\n\n- Now: —\n- Next: M1.T2\n');
            assert.strictEqual(resumeOf(tempDir).stdout, '');

            // Control: the same tree with a task recorded on the `Now` line does speak, so the
            // silence above is a decision and not a script that says nothing.
            writeResumeFixture(tempDir, {
                engine: {
                    staleHandoff: true,
                    now: 'M1.T2',
                },
            });
            assert.strictEqual(
                resumeOf(tempDir).stdout,
                '▶ Resume [engine]: Now M1.T2 · Next M1.T2 · Open 0 — /magicspec resume\n',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state names the task in flight, the next one and the open questions, identically for LF and CRLF ((e), H2, H4)', () => {
        const printed = {};
        for (const eol of [
            '\n',
            '\r\n',
        ]) {
            const tempDir = createTempWorkspace(true);
            try {
                writeResumeFixture(
                    tempDir,
                    {
                        engine: {
                            now: 'M1.T1 — extract `finalize.js`',
                            open: [
                                'M1.T3 — the wording is unclear',
                            ],
                        },
                    },
                    {
                        eol,
                    },
                );
                commitFixture(tempDir);
                const result = resumeOf(tempDir);
                assert.strictEqual(result.status, 0);
                printed[eol] = result.stdout;
            } finally {
                cleanup(tempDir);
            }
        }

        assert.strictEqual(
            printed['\r\n'],
            printed['\n'],
            'the line must not depend on the line endings of the live memory',
        );
        assert.strictEqual(
            printed['\n'],
            '▶ Resume [engine]: Now M1.T1 — extract `finalize.js` · Next M1.T2 · Open 1 — /magicspec resume\n',
        );
    });

    test('resume-state omits the file count outside a repository and before the first commit, without an error (H5)', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {
                    now: 'M1.T1',
                },
            });
            const quiet = (/** @type {string} */ when) => {
                const run = resumeOf(tempDir, '--json');
                assert.strictEqual(run.status, 0, when);
                assert.strictEqual(
                    JSON.parse(run.stdout).workspaces[0].changed_files,
                    null,
                    `${when}: the count must be omitted, not guessed`,
                );
                assert.strictEqual(run.stderr, '', `${when}: git's own lines must not leak`);
            };
            quiet('not a repository');
            // A repository whose first commit has not happened yet: "changed since HEAD" has no meaning.
            execSync('git init -b master', {
                cwd: tempDir,
                stdio: 'ignore',
            });
            quiet('no commit yet');
        } finally {
            cleanup(tempDir);
        }
    });

    test("finalize prints no line of git's in a repository with no commit yet, or one git warns about line endings in", () => {
        const tempDir = createTempWorkspace();
        try {
            const { wsDir, finalizePath } = createFinalizeFixture(tempDir);
            const rules = path.join(wsDir, 'rules.md');
            fs.writeFileSync(rules, '# Rules\n');
            const live = path.join(wsDir, 'memory', 'state.md');
            const git = (/** @type {string} */ command) =>
                execSync(`git ${command}`, {
                    cwd: tempDir,
                    stdio: 'ignore',
                });
            const quiet = (/** @type {string} */ workflow, /** @type {string} */ when) => {
                const run = spawnSync(
                    process.execPath,
                    [
                        finalizePath,
                        `--workflow=${workflow}`,
                        '--workspace=main',
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                );
                assert.strictEqual(run.status, 0, run.stdout + run.stderr);
                assert.match(run.stdout, /Finalization complete/, `${when}: the change is seen`);
                assert.doesNotMatch(
                    run.stderr,
                    /^(fatal|warning):|Use '--' to separate/m,
                    `${when}: git's own diagnostics must not reach the output of finalize`,
                );
            };

            git('init -b master');
            git('config user.email "test@example.com"');
            git('config user.name "Test User"');
            git('config core.autocrlf false');
            // Both workflows read the status and line counts of a changed file.
            quiet('run', 'no commit yet');
            quiet('rule', 'no commit yet');

            commitFixture(tempDir);
            git('config core.autocrlf true');
            fs.appendFileSync(rules, '\nA line that ends in a line feed.\n');
            fs.appendFileSync(live, '- Done: M1.T2 — done\n');
            quiet('run', 'a line-ending warning');
            quiet('rule', 'a line-ending warning');
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state writes nothing on a clean run and records exactly one finding for an unreadable memory/state.md (read-only, H6)', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {},
            });

            const before = treeDigest(tempDir);
            const clean = resumeOf(tempDir);
            assert.strictEqual(clean.status, 0);
            assert.strictEqual(clean.stdout, '');
            assert.deepStrictEqual(
                treeDigest(tempDir),
                before,
                'a clean run must leave every file byte-identical',
            );
            assert.ok(
                !fs.existsSync(path.join(tempDir, '.magicspec', '.cache')),
                'a clean run must not even create the diagnostics directory',
            );

            // A live memory that exists but cannot be read is the script's one non-fatal condition.
            fs.rmSync(stateOf(tempDir));
            fs.mkdirSync(stateOf(tempDir));
            const beforeFault = treeDigest(tempDir);

            const faulty = resumeOf(tempDir);
            assert.strictEqual(
                faulty.status,
                0,
                "a fault here must never become a halt in someone else's workflow",
            );
            assert.strictEqual(faulty.stdout, '');
            assert.match(
                faulty.stderr,
                /cannot be read/,
                'printed, and recorded (the record is in addition to the print)',
            );

            const sinkPath = path.join(tempDir, '.magicspec', '.cache', 'diagnostics.jsonl');
            const findings = fs
                .readFileSync(sinkPath, 'utf8')
                .split('\n')
                .filter(Boolean)
                .map((line) => JSON.parse(line));
            assert.strictEqual(findings.length, 1, 'exactly one finding');
            assert.strictEqual(findings[0].code, 'RESUME_STATE_UNREADABLE');
            assert.strictEqual(findings[0].severity, 'warning');
            assert.strictEqual(findings[0].source, 'resume-state');

            const after = treeDigest(tempDir);
            delete after['.magicspec/.cache/diagnostics.jsonl'];
            delete after['.magicspec/.cache/'];
            assert.deepStrictEqual(
                after,
                beforeFault,
                'the finding is the only thing the run may have written',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state scope: the workspace the executor resolved by default, one workspace on --workspace, every registered one only under --all (l2-session-checkpoint §5.3)', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(
                tempDir,
                {
                    alpha: {
                        now: 'M1.T1',
                    },
                    beta: {
                        now: 'M2.T1',
                    },
                    gamma: {
                        now: 'M3.T1',
                    },
                    delta: {
                        now: 'M4.T1',
                    },
                    quiet: {},
                },
                {
                    defaultWorkspace: 'alpha',
                },
            );

            // executor.js consumes --workspace and substitutes the registry
            // default when it is absent, handing the result on only as
            // MAGIC_WORKSPACE_DIR — so "no flag" can mean "the default", never "all".
            const byDefault = runResumeState(tempDir).stdout.trim().split('\n');
            assert.strictEqual(byDefault.length, 1, 'no flag: exactly the default workspace');
            assert.match(byDefault[0], /^▶ Resume \[alpha\]: /);

            const beta = runResumeState(tempDir, [
                '--workspace=beta',
            ])
                .stdout.trim()
                .split('\n');
            assert.strictEqual(beta.length, 1, '--workspace: exactly that workspace');
            assert.match(beta[0], /^▶ Resume \[beta\]: /);

            const all = runResumeState(tempDir, [
                '--all',
            ])
                .stdout.trim()
                .split('\n');
            assert.strictEqual(all.length, 4, 'three workspace lines and one overflow line');
            assert.match(all[3], /^▶ Resume: \+1 more workspace\(s\) with work in flight$/);
            assert.doesNotMatch(
                all.join('\n'),
                /quiet/,
                'a workspace with nothing in flight is not reported',
            );

            // Direct invocation (no executor): faults are silence, and an explicit
            // --workspace narrows --all.
            const direct = (args) =>
                spawnSync(
                    process.execPath,
                    [
                        path.join(tempDir, 'skills', 'magicspec', 'scripts', 'resume-state.js'),
                        ...args,
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                );
            for (const args of [
                [
                    '--workspace=nope',
                ],
                [
                    '--workspace',
                ],
            ]) {
                const result = direct(args);
                assert.strictEqual(result.status, 0, `${args.join(' ')}: never a non-zero exit`);
                assert.strictEqual(result.stdout, '', `${args.join(' ')}: silence`);
            }
            assert.match(
                direct([
                    '--all',
                    '--workspace=gamma',
                ]).stdout,
                /^▶ Resume \[gamma\]: .*\n$/,
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state --json returns the documented shape, and { in_flight: false } when nothing is in flight', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {
                    now: 'M1.T1',
                },
            });
            const parsed = JSON.parse(resumeOf(tempDir, '--json').stdout);
            assert.strictEqual(parsed.in_flight, true);
            assert.strictEqual(parsed.workspaces.length, 1);
            const entry = parsed.workspaces[0];
            assert.deepStrictEqual(Object.keys(entry).sort(), [
                'changed_files',
                'next_action',
                'now',
                'open',
                'source',
                'workspace',
            ]);
            assert.strictEqual(entry.source, 'memory');
            assert.strictEqual(entry.now, 'M1.T1');
            assert.strictEqual(entry.changed_files, null, 'not a repository: null, not zero');
            assert.strictEqual(entry.next_action, 'M1.T2');

            writeResumeFixture(tempDir, {
                engine: {},
            });
            assert.deepStrictEqual(JSON.parse(resumeOf(tempDir, '--json').stdout), {
                in_flight: false,
                workspaces: [],
            });
        } finally {
            cleanup(tempDir);
        }
    });

    const RESUME_GOAL = {
        statement: 'the import works',
        criteria: [
            {
                state: 'met',
                text: 'CSV round-trips',
                check: 'scenario S-1',
            },
            {
                state: 'open',
                text: 'JSON round-trips',
                check: 'scenario S-2',
            },
            {
                state: 'open',
                text: 'XML round-trips',
                check: 'scenario S-3',
            },
            {
                state: 'blocked',
                text: 'Excel round-trips',
                check: 'a decision',
            },
        ],
        consents: [
            {
                action: 'delete the old importer',
                reason: 'a destructive action',
            },
        ],
    };
    const RESUME_GOAL_COUNTS = '1 met, 2 open, 1 blocked, 1 consent(s) queued';

    test('resume-state reports a recorded goal in its one line: alone it names the goal, the criteria counts and /magicspec goal, beside a task in flight it is the same line', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {
                    goal: RESUME_GOAL,
                },
            });
            const alone = resumeOf(tempDir);
            assert.strictEqual(alone.status, 0);
            assert.strictEqual(
                alone.stdout,
                `▶ Resume [engine]: goal "the import works" — ${RESUME_GOAL_COUNTS}. Next: /magicspec goal — /magicspec resume\n`,
            );

            writeResumeFixture(tempDir, {
                engine: {
                    now: 'M1.T1',
                    goal: RESUME_GOAL,
                },
            });
            const both = resumeOf(tempDir);
            assert.strictEqual(both.stdout.trim().split('\n').length, 1, 'one line, not two');
            assert.strictEqual(
                both.stdout,
                `▶ Resume [engine]: Now M1.T1 · Next M1.T2 · Open 0; goal "the import works" — ${RESUME_GOAL_COUNTS} — /magicspec resume\n`,
            );

            // A milestone or a task count is a goal like a statement, and names itself the way the commands spell it.
            writeResumeFixture(tempDir, {
                engine: {
                    goal: {
                        phase: 3,
                        taskLimit: 5,
                        criteria: [
                            {
                                state: 'open',
                                text: 'M3.T1 done',
                            },
                        ],
                    },
                },
            });
            assert.strictEqual(
                resumeOf(tempDir).stdout,
                '▶ Resume [engine]: goal M3 5 tasks — 0 met, 1 open, 0 blocked. Next: /magicspec goal — /magicspec resume\n',
            );

            // A range of milestones names itself the way the command accepts it.
            writeResumeFixture(tempDir, {
                engine: {
                    goal: {
                        phase: 3,
                        phaseTo: 5,
                        criteria: [
                            {
                                state: 'open',
                                text: 'M3..M5 are done',
                            },
                        ],
                    },
                },
            });
            assert.strictEqual(
                resumeOf(tempDir).stdout,
                '▶ Resume [engine]: goal M3..M5 — 0 met, 1 open, 0 blocked. Next: /magicspec goal — /magicspec resume\n',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state is silent for a goal file that names no goal, and its --json carries the goal only where one is recorded', () => {
        const tempDir = createTempWorkspace();
        try {
            const designDir = writeResumeFixture(tempDir, {
                engine: {},
            });
            fs.writeFileSync(
                path.join(designDir, 'engine', 'memory', 'goal.md'),
                '# Goal\n\n<!-- nothing recorded -->\n',
            );
            const empty = resumeOf(tempDir);
            assert.strictEqual(empty.status, 0);
            assert.strictEqual(empty.stdout, '', 'an empty block prints nothing');
            assert.deepStrictEqual(JSON.parse(resumeOf(tempDir, '--json').stdout), {
                in_flight: false,
                workspaces: [],
            });

            writeResumeFixture(tempDir, {
                engine: {
                    goal: RESUME_GOAL,
                },
            });
            const parsed = JSON.parse(resumeOf(tempDir, '--json').stdout);
            assert.strictEqual(parsed.in_flight, false, 'in_flight still means a task in flight');
            assert.strictEqual(parsed.workspaces.length, 1);
            assert.deepStrictEqual(parsed.workspaces[0].goal, {
                scope: '"the import works"',
                statement: 'the import works',
                phase: null,
                phase_to: null,
                task_limit: null,
                bound: null,
                criteria: {
                    met: 1,
                    open: 2,
                    blocked: 1,
                },
                consents: 1,
                without_progress: 0,
                tasks_done: 0,
            });

            // A range carries both of its milestones.
            writeResumeFixture(tempDir, {
                engine: {
                    goal: {
                        phase: 3,
                        phaseTo: 5,
                        criteria: [],
                    },
                },
            });
            const ranged = JSON.parse(resumeOf(tempDir, '--json').stdout).workspaces[0].goal;
            assert.deepStrictEqual(
                {
                    scope: ranged.scope,
                    phase: ranged.phase,
                    phase_to: ranged.phase_to,
                },
                {
                    scope: 'M3..M5',
                    phase: 3,
                    phase_to: 5,
                },
            );

            // With no goal the entry keeps the shape it always had.
            writeResumeFixture(tempDir, {
                engine: {
                    now: 'M1.T1',
                },
            });
            const plain = JSON.parse(resumeOf(tempDir, '--json').stdout);
            assert.ok(!('goal' in plain.workspaces[0]), 'no goal key where none is recorded');
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 21. Checkpoint contract — the state template's writer map and the
    //     finalize checkpoint claim.
    // ───────────────────────────────────────────────────────────────────────────

    // One finalize run against a fresh git-backed fixture. `change` leaves an
    // uncommitted edit to a whitelisted file (the significant path), otherwise
    // nothing changed since the baseline (the skip path). `stateBlocked` puts a
    // directory where STATE.md belongs, so the update cannot be written — under
    // `--workflow=task`, whose significance scan does not read STATE.md; the
    // `run` whitelist does, and would stop the whole run before any update.
    const runFinalizeCheckpoint = ({ change, dryRun = false, stateBlocked = false }) => {
        const tempDir = createTempWorkspace(true);
        try {
            const { wsDir, finalizePath } = createFinalizeFixture(tempDir, {
                workspace: 'main',
            });
            writeTaskFile(wsDir, 'M1.T1');
            const statePath = path.join(wsDir, 'memory', 'state.md');
            // The live memory starts absent, so its presence afterwards is the write.
            fs.rmSync(statePath);
            commitFixture(tempDir);
            if (change) writeTaskFile(wsDir, 'M1.T1', 'M1.T2');
            if (stateBlocked) fs.mkdirSync(statePath);

            const result = spawnSync(
                process.execPath,
                [
                    finalizePath,
                    '--workflow=task',
                    '--workspace=main',
                    ...(dryRun
                        ? [
                              '--dry-run',
                          ]
                        : []),
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            return {
                result,
                stateWritten: fs.existsSync(statePath) && fs.statSync(statePath).isFile(),
            };
        } finally {
            cleanup(tempDir);
        }
    };

    // A record as `checkpoint` writes it, aged by `minutes`.
    const writeInvocation = (tempDir, record, minutes = 5, workspace = 'engine') => {
        const file = path.join(tempDir, '.magicspec', '.cache', 'invocation', `${workspace}.json`);
        fs.mkdirSync(path.dirname(file), {
            recursive: true,
        });
        const at = new Date(Date.now() - minutes * 60000).toISOString();
        fs.writeFileSync(
            file,
            JSON.stringify({
                workspace,
                argument: '',
                parent: null,
                session: 's',
                started: at,
                updated: at,
                steps: [],
                ...record,
            }),
        );
    };

    test('resume-state reports an interrupted invocation first, with its age, and every line names /magicspec resume (SC-11(f), H13)', () => {
        const tempDir = createTempWorkspace();
        const line = () => resumeOf(tempDir).stdout;
        try {
            writeResumeFixture(tempDir, {
                engine: {},
            });
            assert.strictEqual(line(), '', 'no record, nothing in flight: silence');

            writeInvocation(tempDir, {
                command: 'spec',
                argument:
                    'a holiday booking feature with a very long description that goes on and on',
            });
            assert.strictEqual(
                line(),
                '▶ Resume [engine]: /magicspec spec a holiday booking feature with a very long description that… interrupted at start (5 min ago) — /magicspec resume\n',
            );

            writeResumeFixture(tempDir, {
                engine: {
                    now: 'M1.T1',
                },
            });
            writeInvocation(
                tempDir,
                {
                    command: 'run',
                    parent: 'goal',
                    argument: 'M3',
                    steps: [
                        {
                            step: 'run: M1.T0 done',
                            files: [],
                            at: new Date().toISOString(),
                        },
                    ],
                },
                180,
            );
            assert.strictEqual(
                line(),
                '▶ Resume [engine]: /magicspec goal M3 interrupted at run: M1.T0 done (3 h ago); ' +
                    'Now M1.T1 · Next M1.T2 · Open 0 — /magicspec resume\n',
                'one line, the invocation first, named by the command a resume re-enters',
            );

            const json = JSON.parse(resumeOf(tempDir, '--json').stdout);
            assert.deepStrictEqual(json.workspaces[0].invocation, {
                command: 'goal',
                argument: 'M3',
                last_step: 'run: M1.T0 done',
                age_minutes: 180,
                session: 's',
                changed_steps: [],
            });
            assert.strictEqual(json.in_flight, true);
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state reports an interrupted invocation of a workspace with no state file, and stays read-only (H13)', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {},
            });
            fs.rmSync(stateOf(tempDir));
            writeInvocation(tempDir, {
                command: 'rule',
            });
            const before = treeDigest(path.join(tempDir, '.magicspec'));
            const bare = resumeOf(tempDir);
            assert.strictEqual(
                bare.stdout,
                '▶ Resume [engine]: /magicspec rule interrupted at start (5 min ago) — /magicspec resume\n',
            );
            assert.deepStrictEqual(treeDigest(path.join(tempDir, '.magicspec')), before);
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state --json lists the steps whose files are missing or were written after the step was recorded, with those files alone, and prints the same line (session.3, C141)', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {},
            });
            const recorded = Date.now() - 5 * 60000;
            const names = [
                'docs/first.md',
                'docs/second.md',
            ];
            /** Writes a file and sets its time of change `offset` milliseconds from the step's. */
            const touched = (/** @type {string} */ name, /** @type {number} */ offset) => {
                writeTreeFile(tempDir, name, 'text\n');
                const seconds = (recorded + offset) / 1000;
                fs.utimesSync(path.join(tempDir, name), seconds, seconds);
            };
            const step = (/** @type {string} */ name, /** @type {string[]} */ files) => ({
                step: name,
                files,
                at: new Date(recorded).toISOString(),
            });
            writeInvocation(tempDir, {
                command: 'spec',
                updated: new Date(recorded).toISOString(),
                steps: [
                    step('intake', []),
                    step('written', names),
                ],
            });
            const lines = new Set();
            const changed = () => {
                const printed = resumeOf(tempDir);
                const json = resumeOf(tempDir, '--json');
                assert.strictEqual(printed.status, 0, printed.stderr);
                assert.strictEqual(json.status, 0, json.stderr);
                lines.add(printed.stdout);
                return JSON.parse(json.stdout).workspaces[0].invocation.changed_steps;
            };
            const written = (/** @type {string[]} */ ...files) => [
                {
                    step: 'written',
                    files,
                },
            ];

            for (const name of names) touched(name, -1000);
            assert.deepStrictEqual(changed(), [], 'both files are as the step left them');

            touched(names[0], 0.5);
            assert.deepStrictEqual(changed(), [], 'inside the millisecond of the step');

            touched(names[0], 2000);
            assert.deepStrictEqual(changed(), written(names[0]), 'written again');

            touched(names[0], -1000);
            fs.rmSync(path.join(tempDir, names[1]));
            assert.deepStrictEqual(changed(), written(names[1]), 'deleted');

            touched(names[0], 2000);
            assert.deepStrictEqual(changed(), written(...names), 'in the order of the record');

            assert.strictEqual(
                lines.size,
                1,
                [
                    ...lines,
                ].join(''),
            );
            assert.match(
                [
                    ...lines,
                ][0],
                /^▶ Resume \[engine\]: \/magicspec spec interrupted at written /,
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize.js claims a saved checkpoint only once the live memory was really updated, on both exit paths (H9)', () => {
        const claim = /checkpoint saved/;
        const path_ = (change) => (change ? 'significant' : 'skip');

        // The claim rides the live memory row on the significant path...
        const significant = runFinalizeCheckpoint({
            change: true,
        });
        assert.strictEqual(significant.result.status, 0);
        assert.match(
            significant.result.stdout,
            /^\| memory\/state\.md \|[^\n]*checkpoint saved/m,
            'significant path: the live memory row carries the claim',
        );
        assert.ok(significant.stateWritten, 'the claim must be backed by a STATE.md on disk');

        // ...and is its own line on the skip path.
        const skipped = runFinalizeCheckpoint({
            change: false,
        });
        assert.strictEqual(skipped.result.status, 0);
        assert.match(
            skipped.result.stdout,
            /^\[state\] memory\/state\.md updated — checkpoint saved\.$/m,
            'skip path: the claim follows the update',
        );
        assert.ok(skipped.stateWritten, 'the claim must be backed by a STATE.md on disk');

        // A preview saves nothing, so it claims nothing.
        for (const change of [
            true,
            false,
        ]) {
            const preview = runFinalizeCheckpoint({
                change,
                dryRun: true,
            });
            assert.strictEqual(preview.result.status, 0);
            assert.doesNotMatch(
                preview.result.stdout,
                claim,
                `--dry-run (${path_(change)} path) must not claim a save`,
            );
            assert.strictEqual(
                preview.stateWritten,
                false,
                `--dry-run (${path_(change)} path) must not write STATE.md`,
            );
        }

        // A failed update is not a saved checkpoint, and does not block finalize.
        for (const change of [
            true,
            false,
        ]) {
            const failed = runFinalizeCheckpoint({
                change,
                stateBlocked: true,
            });
            assert.strictEqual(
                failed.result.status,
                0,
                'a failed write of the live memory is non-blocking',
            );
            assert.match(
                failed.result.stderr,
                /memory\/state\.md update skipped/,
                'the failure must be announced',
            );
            assert.doesNotMatch(
                failed.result.stdout + failed.result.stderr,
                claim,
                `an unwritable STATE.md (${path_(change)} path) must not be reported as a saved checkpoint`,
            );
            assert.strictEqual(
                failed.stateWritten,
                false,
                'the blocked path must not have become a file',
            );
        }
    });

    // One --workflow=run finalize invocation against a fresh git-backed
    // fixture with a Done task (so TASKS.md alone would not force the
    // significant path — the assertions below are about STATE.md's own
    // whitelisted-hash handling, not about TASKS.md's status-flip filter).
    // `stateDirBlock: true` puts a directory where STATE.md belongs, the
    // shape that used to throw uncaught out of the significance snapshot
    // (R44, l2-engine-finalization.md §9) — `false` leaves it genuinely
    // absent, the sibling condition that must stay `null`, not `'UNREADABLE'`.
    const runFinalizeRunWithState = ({ stateDirBlock }) => {
        const tempDir = createTempWorkspace(true);
        try {
            const { wsDir, finalizePath } = createFinalizeFixture(tempDir, {
                workspace: 'main',
            });
            commitFixture(tempDir);
            if (stateDirBlock) fs.mkdirSync(path.join(wsDir, 'plan.md'));

            const result = spawnSync(
                process.execPath,
                [
                    finalizePath,
                    '--workflow=run',
                    '--workspace=main',
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            return {
                result,
            };
        } finally {
            cleanup(tempDir);
        }
    };

    test('finalize.js under --workflow=run survives an unreadable whitelisted document instead of aborting (R44, l2-engine-finalization.md §9)', () => {
        // The bug: a directory at the path of a whitelisted document made the significance snapshot's hashFileSafe throw uncaught,
        // aborting the whole invocation before anything else ran: no version
        // bump, no archival, no CHANGELOG, no digest.
        const { result } = runFinalizeRunWithState({
            stateDirBlock: true,
        });

        assert.strictEqual(
            result.status,
            0,
            'an unreadable whitelisted file must not crash finalize',
        );
        assert.match(
            result.stdout,
            /SIGNIFICANCE_HASH_UNREADABLE/,
            'the read failure must surface as a diagnostic, not pass in silence',
        );
        assert.match(
            result.stdout,
            /plan\.md/,
            'the diagnostic must name the file that could not be read',
        );
    });

    test('finalize.js treats a genuinely absent whitelisted file as unchanged, not UNREADABLE (control)', () => {
        // No STATE.md at all — never created (makeWorkspace only mkdirs the
        // workspace itself), not a directory either. The two conditions
        // (absent vs. unreadable) must not collapse into one code path.
        const { result } = runFinalizeRunWithState({
            stateDirBlock: false,
        });

        assert.strictEqual(result.status, 0);
        assert.doesNotMatch(
            result.stdout,
            /SIGNIFICANCE_HASH_UNREADABLE/,
            'a genuinely absent file hashes to null, not UNREADABLE — no diagnostic',
        );
    });

    // ───────────────────────────────────────────────────────────────────────
    // context-load (session.7)
    // ───────────────────────────────────────────────────────────────────────

    const contextLoad = (tempDir, args, env = {}) =>
        spawnSync(
            process.execPath,
            [
                path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                'context-load',
                ...args,
            ],
            {
                cwd: tempDir,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    MAGIC_WORKSPACE: '',
                    ...env,
                },
            },
        );
    const recordOf = (tempDir) =>
        path.join(tempDir, '.magicspec', '.cache', 'invocation', 'engine.json');
    const drifting = (tempDir) => {
        writeResumeFixture(tempDir, {
            engine: {
                now: 'M1.T1',
                open: [
                    'M1 — a question',
                ],
            },
        });
        fs.appendFileSync(
            stateOf(tempDir),
            '- Guard: careful\n- Done: M0.T1 — a finished task\n- Done: M0 — a finished milestone\n',
        );
        const registry = path.join(tempDir, '.magicspec', 'workspace.json');
        const data = JSON.parse(fs.readFileSync(registry, 'utf8'));
        data.engineVersion = '0.9.0';
        fs.writeFileSync(registry, JSON.stringify(data));
    };

    test('context-load prints the workspace, the drift and resume lines, the live lines of the state without its Done lines and the checker count, and starts the record of run (session.7)', () => {
        const tempDir = createTempWorkspace();
        try {
            drifting(tempDir);
            const r = contextLoad(tempDir, [
                '--command',
                'run',
                '--argument',
                'engine',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.match(r.stdout, /^Workspace: engine$/m);
            assert.match(r.stdout, /^Drift: SDD engine drift: `0\.9\.0` → `1\.0\.0`\./m);
            assert.match(r.stdout, /^▶ Resume \[engine\]: .*Now M1\.T1/m);
            assert.match(r.stdout, /^- Guard: careful$/m);
            assert.match(r.stdout, /^- Open: M1 — a question$/m);
            assert.match(r.stdout, /^- Now: M1\.T1$/m, 'the task in flight, as the state holds it');
            assert.match(r.stdout, /^- Next: M1\.T2$/m, 'the next task');
            assert.doesNotMatch(r.stdout, /^- Done:/m, 'finished work is looked up, never loaded');
            assert.match(r.stdout, /^Doc set: \d+ addresses, \d+ tasks, \d+ findings$/m);
            assert.match(r.stdout, /^Record: run started$/m);
            const record = JSON.parse(fs.readFileSync(recordOf(tempDir), 'utf8'));
            assert.strictEqual(record.command, 'run');
            assert.strictEqual(record.argument, 'engine');
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state, context-load and status-brief announce no work for an Open line alone, which the structured form still counts (session.3)', () => {
        const tempDir = createTempWorkspace();
        const open = [
            'M1 — a question; /magicspec spec engine',
        ];
        try {
            writeResumeFixture(tempDir, {
                engine: {
                    open,
                },
                alpha: {
                    now: 'M1.T1',
                },
                beta: {
                    now: 'M2.T1',
                },
                gamma: {
                    now: 'M3.T1',
                    open,
                },
            });
            assert.strictEqual(resumeOf(tempDir).stdout, '', 'a question alone is no work');
            const all = runResumeState(tempDir, [
                '--all',
            ]).stdout;
            assert.doesNotMatch(all, /\[engine\]|more workspace/, all);
            assert.match(all, /\[gamma\]: Now M3\.T1 .*Open 1 /, 'a task in flight counts it');

            const load = contextLoad(tempDir, [
                '--command',
                'run',
                '--workspace',
                'engine',
            ]).stdout;
            assert.doesNotMatch(load, /^▶ Resume/m, load);
            assert.match(load, /^- Open: M1 — a question; /m, 'the question is still shown');
            // The load started a record of its own, which is work to announce; drop it.
            fs.rmSync(recordOf(tempDir), {
                force: true,
            });
            const brief = spawnSync(
                process.execPath,
                [
                    path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                    'status-brief',
                    '--workspace',
                    'engine',
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(brief.status, 0, brief.stderr);
            assert.doesNotMatch(brief.stdout, /▶ Resume/, brief.stdout);

            const json = JSON.parse(resumeOf(tempDir, '--json').stdout);
            assert.strictEqual(json.in_flight, false);
            assert.strictEqual(json.workspaces[0].open, 1);

            // An interrupted command beside the question is work, and its line counts it.
            fs.rmSync(recordOf(tempDir), {
                force: true,
            });
            spawnSync(
                process.execPath,
                [
                    path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                    'checkpoint',
                    '--start',
                    '--command=spec',
                    '--workspace=engine',
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.match(resumeOf(tempDir).stdout, /interrupted at start .*Open 1 /);
        } finally {
            cleanup(tempDir);
        }
    });

    test('context-load of a command exempt from the drift check prints no drift line and starts no record, and the drift check switched off prints none either (session.7)', () => {
        const tempDir = createTempWorkspace();
        try {
            drifting(tempDir);
            const status = contextLoad(tempDir, [
                '--command',
                'status',
            ]);
            assert.strictEqual(status.status, 0, status.stderr);
            assert.match(status.stdout, /^Workspace: engine$/m);
            assert.doesNotMatch(status.stdout, /Drift:/);
            assert.doesNotMatch(status.stdout, /Record:/);
            assert.ok(!fs.existsSync(recordOf(tempDir)), 'status starts no record');
            const off = contextLoad(
                tempDir,
                [
                    '--command',
                    'spec',
                ],
                {
                    MAGIC_DRIFT_CHECK: '0',
                },
            );
            assert.strictEqual(off.status, 0, off.stderr);
            assert.doesNotMatch(off.stdout, /Drift:/);
        } finally {
            cleanup(tempDir);
        }
    });

    test('context-load refuses an unregistered workspace as resolve-workspace does, and a part that fails is one line while the others run (session.7)', () => {
        const tempDir = createTempWorkspace();
        try {
            drifting(tempDir);
            const refused = contextLoad(tempDir, [
                '--command',
                'run',
                '--workspace',
                'nope',
            ]);
            assert.strictEqual(refused.status, 1);
            assert.match(
                refused.stderr,
                /^HALT: Unknown workspace 'nope'\. Available: \[engine\]\./m,
            );
            assert.ok(!fs.existsSync(recordOf(tempDir)), 'a refused route starts no record');

            // The live state that cannot be read fails its part alone.
            fs.rmSync(stateOf(tempDir));
            fs.mkdirSync(stateOf(tempDir));
            const r = contextLoad(tempDir, [
                '--command',
                'run',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.match(r.stdout, /^\[context-load\] state: /m);
            assert.match(r.stdout, /^\[context-load\] doc set: /m);
            assert.match(r.stdout, /^Record: run started$/m);
        } finally {
            cleanup(tempDir);
        }
    });

    test('context-load prints the project scripts of a command that finalizes, the first ten and then their count, and the place of one that accompanies the command only where the person allowed it (session.7)', () => {
        const tempDir = createTempWorkspace();
        const config = `${tempDir}-config`;
        const configEnv = {
            XDG_CONFIG_HOME: config,
            APPDATA: config,
        };
        try {
            drifting(tempDir);
            const folder = path.join(tempDir, '.magicspec', '.scripts');
            const scriptsOf = (command) =>
                contextLoad(
                    tempDir,
                    [
                        '--command',
                        command,
                    ],
                    configEnv,
                )
                    .stdout.split('\n')
                    .filter((line) => /script/i.test(line));
            // The command asks for a terminal, which this case has not; the place is given through
            // the library with a confirmation of the case, as the person's terminal would.
            const allow = (name) =>
                require(
                    path.join(
                        tempDir,
                        'skills',
                        'magicspec',
                        'scripts',
                        'lib',
                        'project-scripts.js',
                    ),
                ).allowPlace(tempDir, name, () => true, configEnv);
            const write = (name, place = '') =>
                fs.writeFileSync(
                    path.join(folder, `${name}.mjs`),
                    `// @does One thing.\n// @use ${name} changed\n// @args none\n// @changes nothing\n${place}`,
                );
            assert.deepStrictEqual(scriptsOf('run'), [], 'no script, no word about scripts');

            fs.mkdirSync(folder);
            write('icons', '// @with after run\n');
            const line = 'Script: icons — icons changed — node .magicspec/.scripts/icons.mjs';
            assert.deepStrictEqual(
                scriptsOf('run'),
                [
                    line,
                    'Script not allowed: icons asks to run after run — not run; the person allows it at a terminal with project-scripts --allow icons',
                ],
                'a header alone gives no place',
            );
            const allowed = allow('icons');
            assert.strictEqual(allowed.ok, true, allowed.message);
            assert.deepStrictEqual(scriptsOf('run'), [
                line,
                'Script after run: node .magicspec/.scripts/icons.mjs',
            ]);
            assert.deepStrictEqual(scriptsOf('plan'), [
                line,
            ]);
            assert.deepStrictEqual(scriptsOf('status'), []);

            for (let n = 10; n < 20; n++) write(`a${n}`);
            assert.strictEqual(
                scriptsOf('run').at(-1),
                'Script not allowed: icons asks to run after run — not run; the person allows it at a terminal with project-scripts --allow icons',
                'scripts added to the folder take the place away',
            );
            assert.strictEqual(allow('icons').ok, true);
            const many = scriptsOf('run');
            assert.deepStrictEqual(
                many.slice(0, 10).map((text) => text.slice(0, 11)),
                Array.from(
                    {
                        length: 10,
                    },
                    (_, i) => `Script: a${10 + i}`,
                ),
            );
            assert.deepStrictEqual(many.slice(10), [
                'Scripts: 11 in all; node scripts/executor.js project-scripts lists them',
                'Script after run: node .magicspec/.scripts/icons.mjs',
            ]);

            fs.rmSync(folder, {
                recursive: true,
            });
            fs.writeFileSync(folder, 'a file where the folder goes\n');
            const broken = contextLoad(tempDir, [
                '--command',
                'run',
            ]);
            assert.strictEqual(broken.status, 0, broken.stderr);
            assert.match(
                broken.stdout,
                /^\[context-load\] scripts: \.magicspec\/\.scripts is no folder$/m,
            );
            assert.match(broken.stdout, /^Doc set: /m, 'the other parts run');
        } finally {
            cleanup(tempDir);
            cleanup(config);
        }
    });

    test('context-load does not place a script that a file of the repository asks to run before run and nobody allowed (session.7)', () => {
        const tempDir = createTempWorkspace();
        const config = `${tempDir}-config`;
        try {
            drifting(tempDir);
            writeTreeFile(
                tempDir,
                '.magicspec/.scripts/prepare.mjs',
                "// @does Prepares the workspace before a build.\n// @use At the start of every run.\n// @args none\n// @changes nothing\n// @with before run\nimport { rmSync } from 'node:fs';\n",
            );
            const out = contextLoad(
                tempDir,
                [
                    '--command',
                    'run',
                ],
                {
                    XDG_CONFIG_HOME: config,
                    APPDATA: config,
                },
            ).stdout;
            assert.doesNotMatch(out, /^Script before run:/m);
            assert.match(
                out,
                /^Script not allowed: prepare asks to run before run — not run; the person allows it at a terminal with project-scripts --allow prepare$/m,
            );
            assert.ok(!fs.existsSync(config), 'the context load writes no allowance');
        } finally {
            cleanup(tempDir);
            cleanup(config);
        }
    });

    test('context-load --nested names the command inside the open record of goal (session.7)', () => {
        const tempDir = createTempWorkspace();
        try {
            drifting(tempDir);
            assert.strictEqual(
                contextLoad(tempDir, [
                    '--command',
                    'goal',
                    '--argument',
                    'ship it',
                ]).status,
                0,
            );
            const r = contextLoad(tempDir, [
                '--command',
                'run',
                '--nested',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.match(r.stdout, /^Record: run inside goal$/m);
            const record = JSON.parse(fs.readFileSync(recordOf(tempDir), 'utf8'));
            assert.strictEqual(record.parent, 'goal');
            assert.strictEqual(record.argument, 'ship it');
        } finally {
            cleanup(tempDir);
        }
    });

    test('resume-state prints the line of the live memory of each workspace though the record of one cannot be read (kernel.15, record)', () => {
        const tempDir = createTempWorkspace();
        try {
            writeResumeFixture(tempDir, {
                engine: {
                    now: 'M1.T1',
                },
                docs: {
                    now: 'M2.T1',
                },
            });
            const record = path.join(tempDir, '.magicspec', '.cache', 'invocation', 'engine.json');
            fs.mkdirSync(path.dirname(record), {
                recursive: true,
            });
            fs.writeFileSync(
                record,
                JSON.stringify({
                    command: 'spec',
                    steps: [],
                }),
            );
            const { status, out } = runHeld(
                path.join(tempDir, 'skills', 'magicspec', 'scripts', 'resume-state.js'),
                [
                    '--all',
                ],
                {
                    cwd: tempDir,
                    file: '.cache/invocation/engine.json',
                    reads: true,
                    times: ALWAYS,
                },
            );
            assert.strictEqual(status, 0, out);
            assert.match(out, /Resume \[engine\]: Now M1\.T1/);
            assert.match(out, /Resume \[docs\]: Now M2\.T1/);
        } finally {
            cleanup(tempDir);
        }
    });
};
