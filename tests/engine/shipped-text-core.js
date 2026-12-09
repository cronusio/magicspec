// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const {
    shippedRoot,
    readShipped,
    listShipped,
    engineBodies,
    stepBlock,
    lineWith,
    cardLine,
    sectionOf,
} = require('./lib/sim');

module.exports = () => {
    // The own-word rule `analyze.md` states for PHANTOM_COMMAND: a `/magicspec {cmd}`
    // token is a command mention only when nothing but whitespace, a backtick or
    // an opening quote precedes it — so a path such as `skills/magicspec x` is never
    // one; `{cmd}` is a lowercase word (a hyphen ends it).
    const phantomCommands = (files, wrappers) => {
        const found = [];
        for (const { rel, text } of files) {
            text.split(/\r?\n/).forEach((line, index) => {
                for (const match of line.matchAll(/(?<![^\s`"'“‘])\/magicspec ([a-z]+)/g)) {
                    if (wrappers.has(match[1])) continue;
                    found.push(`${rel}:${index + 1}: /magicspec ${match[1]}`);
                }
            });
        }
        return found;
    };

    test('shipped text advertises no phantom command, and the scan flags one when it is planted (H10a)', () => {
        // The detector, on synthetic text.
        const wrappers = new Set([
            'run',
            'task',
        ]);
        const sample = [
            {
                rel: 'sample.md',
                text: [
                    'Run `/magicspec pause` to stop.',
                    'Say "/magicspec context" first.',
                    'Use /magicspec retrospective now',
                    'See skills/magicspec x and .agents/workflows/magic.run.md.',
                    'The `/magicspec run`-executable flag and /magicspec task both resolve.',
                    'Developer-facing: `/magicspec-dev:init`.',
                    '/magicspec pause at a line start',
                ].join('\n'),
            },
        ];
        assert.deepStrictEqual(
            phantomCommands(sample, wrappers),
            [
                'sample.md:1: /magicspec pause',
                'sample.md:2: /magicspec context',
                'sample.md:3: /magicspec retrospective',
                'sample.md:7: /magicspec pause',
            ],
            'flags a mention after a backtick, a quote, whitespace and a line start; spares paths, resolving commands, a hyphen-ended token and the maintenance commands',
        );

        // Text that names no command is a valid form; its examples open as a sentence does, with a capital,
        // so a lowercase word after the skill's name stays a command the scan resolves.
        // The shipped tree: `skills/magicspec/` (bodies, scripts, templates), docs, README.
        // A command resolves through its body, or as an alias the router's table gives a command
        // (`graph` is the alias of the graph mode of `analyze`, which has no body of its own).
        const resolved = new Set([
            ...fs
                .readdirSync(path.join(shippedRoot, 'skills', 'magicspec', 'workflows'))
                .map((name) => name.match(/^([a-z]+)\.md$/))
                .filter(Boolean)
                .map((match) => match[1]),
            ...require(path.join(shippedRoot, 'skills/magicspec/scripts/lib/hosts.js'))
                .readCommands()
                .flatMap((row) => [
                    row.name,
                    ...row.aliases,
                ]),
        ]);
        assert.ok(
            resolved.has('run') && resolved.has('task'),
            "the command set is read from the skill folder's workflows/",
        );
        const scanned = [
            ...listShipped('skills/magicspec', [
                '.md',
                '.js',
                '.json',
            ]),
            ...listShipped('docs', [
                '.md',
            ]),
            ...(fs.existsSync(path.join(shippedRoot, 'README.md'))
                ? [
                      'README.md',
                  ]
                : []),
        ].map((rel) => ({
            rel,
            text: readShipped(rel),
        }));
        assert.ok(
            scanned.length > 30,
            `the scan must actually see the shipped tree (saw ${scanned.length} files)`,
        );

        assert.deepStrictEqual(
            phantomCommands(scanned, resolved),
            [],
            'a /magicspec {cmd} mention must resolve to skills/magicspec/workflows/{cmd}.md — internal modules must not be advertised as commands',
        );
        // The pause module stays a module: no shipped text names it as a command,
        // whether or not a wrapper ever appears for it.
        assert.deepStrictEqual(
            phantomCommands(scanned, new Set()).filter((hit) => hit.endsWith('/magicspec pause')),
            [],
            '/magicspec pause is not a command',
        );
    });

    test('shipped text prints one command form, /magicspec <command>: the colon spelling appears nowhere the engine prints but beside the plugin that lists it, and the detector flags it when planted (CS-2, router.6)', () => {
        // The old form, plain and as a regex source, with or without the slash. `magicspec-dev:`
        // names and the `<!-- magicspec:begin -->` markers are different words and are not matched.
        const commands =
            'spec|task|run|analyze|rule|status|graph|help|migrate|plan|fix|simulate|goal';
        const colonForm = new RegExp(
            `\\/magicspec:[a-z*{(<]|(?<![\\w/.-])magicspec:(?:${commands})(?![\\w-])`,
        );
        for (const planted of [
            'Run /magicspec:task engine.',
            'Pipeline: `magicspec:spec` then run.',
            "re.test('\\/magicspec:run')",
            'Any /magicspec:* workflow.',
        ]) {
            assert.ok(colonForm.test(planted), `the detector must flag: ${planted}`);
        }
        for (const clean of [
            'Run /magicspec task engine.',
            'The colon spelling magicspec:<command> is read, never printed.',
            '<!-- magicspec:begin -->',
            'Developer-facing: /magicspec-dev:init.',
        ]) {
            assert.ok(!colonForm.test(clean), `the detector must spare: ${clean}`);
        }
        // A line that names the plugin channel may name the form its host lists (router.6).
        const namesPlugin = (line) => /\bplugin\b/i.test(line);
        assert.ok(namesPlugin('In a plugin installation Claude Code lists /magicspec:spec.'));
        assert.ok(!namesPlugin('Run /magicspec:task engine.'));
        // The heading of a plugin's command entry is the name its host lists.
        const entryHeading = (rel, line) =>
            /^skills\/magicspec\/commands\/[a-z]+\.md$/.test(rel) &&
            /^# \/magicspec:[a-z]+$/.test(line);
        assert.ok(entryHeading('skills/magicspec/commands/spec.md', '# /magicspec:spec'));
        assert.ok(!entryHeading('skills/magicspec/workflows/spec.md', '# /magicspec:spec'));

        const scanned = [
            ...listShipped('skills/magicspec', [
                '.md',
                '.js',
                '.json',
            ]),
            ...listShipped('docs', [
                '.md',
            ]),
            ...listShipped('scripts', [
                '.js',
            ]),
            'README.md',
            'CONTRIBUTING.md',
        ].filter((rel) => fs.existsSync(path.join(shippedRoot, rel)));
        assert.ok(
            scanned.length > 40,
            `the scan must see the shipped tree (saw ${scanned.length})`,
        );
        const hits = [];
        for (const rel of scanned) {
            readShipped(rel)
                .split(/\r?\n/)
                .forEach((line, index) => {
                    if (colonForm.test(line) && !namesPlugin(line) && !entryHeading(rel, line))
                        hits.push(`${rel}:${index + 1}: ${line.trim()}`);
                });
        }
        assert.deepStrictEqual(hits, [], 'no shipped text prints the colon spelling');
        // A plugin installation types text with no command as /magicspec <text>, never as the doubled name (router.6).
        const doubled = [];
        for (const rel of scanned) {
            readShipped(rel)
                .split(/\r?\n/)
                .forEach((line, index) => {
                    if (line.includes('/magicspec:magicspec'))
                        doubled.push(`${rel}:${index + 1}: ${line.trim()}`);
                });
        }
        assert.deepStrictEqual(doubled, [], 'no shipped text prints /magicspec:magicspec');
        const distribution = readShipped('docs/distribution.md');
        assert.ok(
            distribution.includes(
                'Text with no command needs no entry and is typed `/magicspec <text>`.',
            ),
            'the distribution page names the plugin form of text with no command',
        );
        assert.ok(
            readShipped('README.md').includes(
                'text with no command is typed `/magicspec <text>` in a plugin installation too',
            ),
            'the readme names it',
        );
    });

    // A context-fill tier: a table cell holding only a percentage range,
    // threshold or open end (`0–40%`, `75%+`, `>70%`), or a narration of the form
    // `at 63%` / `at {n}%`. Percentages inside prose — a similarity threshold, a
    // coverage share — are not tiers and are spared.
    const fillTiers = (files) => {
        const cellRe = /\|\s*(?:[<>≥≤]=?\s*)?\d{1,3}\s*(?:[–—-]\s*\d{1,3}\s*)?%\+?\s*\|/;
        const narrationRe = /\bat\s+(?:\{\w+\}|\d{1,3})\s*%/i;
        const found = [];
        for (const { rel, text } of files) {
            text.split(/\r?\n/).forEach((line, index) => {
                if (cellRe.test(line) || narrationRe.test(line)) found.push(`${rel}:${index + 1}`);
            });
        }
        return found;
    };

    test('shipped text carries no context-fill percentage tier or narration in any engine body (H10b)', () => {
        const retired = [
            {
                rel: 'retired.md',
                text: [
                    '| **PEAK** | 0–40% | Full files, parallel spec scans. |',
                    '| **DEGRADING** | 50-70% | Read only relevant spec sections. |',
                    '| **POOR** | 75%+ | Halt new reads. |',
                    '| **POOR** | >70% | Skip full spec reads. |',
                    'Crossing a tier → narrate one line (e.g. `[Budget] NORMAL → DEGRADED at 63%`).',
                    'Narrate `at {n}%` when a tier is crossed.',
                ].join('\n'),
            },
        ];
        assert.deepStrictEqual(
            fillTiers(retired),
            [
                'retired.md:1',
                'retired.md:2',
                'retired.md:3',
                'retired.md:4',
                'retired.md:5',
                'retired.md:6',
            ],
            'every shape the retired tier tables used must be flagged',
        );
        const legitimate = [
            {
                rel: 'legitimate.md',
                text: [
                    '**RESCUE (AOP)**: name, title, or semantic similarity >80% → propose rename/sync.',
                    '🟢 = <5% uncovered/drift AND <3 shadow logic files.',
                    "2. ≥1 existing workspace's lexicon overlaps the signal token by ≥30% (prefix or stem match).",
                    '| Threshold | 80% similarity | rename |',
                    'Overall: [2/3] ██░░ 66%',
                    'Look at 100 files before deciding.',
                ].join('\n'),
            },
        ];
        assert.deepStrictEqual(
            fillTiers(legitimate),
            [],
            'thresholds and shares inside prose are not tiers',
        );

        // The shipped engine bodies: `skills/magicspec/*.md`, not only `context.md` — a
        // narrower scan passed while `task.md` still shipped its own tier table.
        const bodies = engineBodies();
        assert.ok(bodies.length >= 8, `the scan must see the engine bodies (saw ${bodies.length})`);
        assert.deepStrictEqual(
            fillTiers(bodies),
            [],
            'the agent has no reading of its own context fill: no body may key behavior to a percentage tier',
        );
    });

    test('shipped text: run.md records Task Start and all three Attempts events, in order (H10c)', () => {
        const run = readShipped('skills/magicspec/workflows/run.md');

        // Step numbers repeat elsewhere in the file (another list has its own
        // "3."), so the steps are looked up inside their own section only.
        const stepsStart = run.indexOf('\n### Steps');
        const stepsEnd = run.indexOf('\n### Dead-End Record');
        assert.ok(
            stepsStart !== -1 && stepsEnd > stepsStart,
            'run.md must carry the Steps section followed by the Dead-End Record section',
        );
        const steps = run.slice(stepsStart, stepsEnd);

        // Task Start sits between Select and Execute — the record must exist
        // before the executor is activated.
        const select = steps.indexOf('\n2. **Select**');
        const start = steps.indexOf('\n2b. **Task Start**');
        const execute = steps.indexOf('\n3. **Execute**');
        assert.ok(
            select !== -1 && start !== -1 && execute !== -1,
            'run.md must carry Select, Task Start and Execute steps',
        );
        assert.ok(
            select < start && start < execute,
            'Task Start must sit between Select and Execute',
        );
        const taskStart = stepBlock(steps, '2b.');
        assert.match(taskStart, /`In Progress`/, 'Task Start records the task as in flight');
        assert.match(taskStart, /- \[ \]/, 'Task Start states that the checklist line stays open');
        assert.match(
            taskStart,
            /Attempts/,
            'Task Start reads the recorded dead ends before an approach is chosen',
        );

        // The three moments a dead end is recorded, each at its own step.
        assert.match(
            stepBlock(steps, '3.'),
            /Attempts/,
            'an approach discarded or reverted in Step 3 is recorded',
        );
        assert.match(
            stepBlock(steps, '3.4.'),
            /FAIL[^\n]*Attempts/,
            'a Diff Review return is recorded',
        );
        assert.match(
            stepBlock(steps, '3.4b.'),
            /FAIL[^\n]*Attempts/,
            'an Instruction Diff Review return is recorded',
        );
        const qa = stepBlock(steps, '3.5.');
        assert.ok(
            qa.includes('Attempts') &&
                qa.includes('Blocked [!]') &&
                qa.indexOf('Attempts') < qa.indexOf('Blocked [!]'),
            'a Verify or QA failure is recorded before the task is set Blocked',
        );

        // The closed list and the cap, stated once.
        const section = run.match(
            /^### Dead-End Record \(`Attempts`\)\n([\s\S]*?)(?=\n### |\n## |(?![\s\S]))/m,
        );
        assert.ok(section, 'run.md must carry the Dead-End Record section');
        assert.match(section[1], /^1\. .*(Verify|QA)/m, 'event 1: a Verify or QA failure');
        assert.match(
            section[1],
            /^2\. .*review/im,
            'event 2: a review verdict that returns work to Step 3',
        );
        assert.match(
            section[1],
            /^3\. .*(discard|revert)/im,
            'event 3: an approach discarded or reverted',
        );
        assert.match(
            section[1],
            /At most \*\*five\*\* entries/,
            'the dead-end list is capped at five',
        );

        assert.match(run, /☐ Task Start:/, 'the Run Completion Checklist verifies Task Start');
        assert.match(
            run,
            /☐ Dead-End Record:/,
            'the Run Completion Checklist verifies the dead-end record',
        );
    });

    test('shipped text: skills/magicspec/CONSTITUTION.md carries the session resume check and its opt-out (H10d)', () => {
        const rules = readShipped('skills/magicspec/CONSTITUTION.md');
        assert.match(
            rules,
            /^## 10\. Session Resume Check/m,
            'skills/magicspec/CONSTITUTION.md must carry section 10',
        );
        assert.ok(
            rules.indexOf('\n## 9. ') < rules.indexOf('\n## 10. '),
            'section 10 follows section 9',
        );
        assert.match(
            rules,
            /executor\.js resume-state --all/,
            'the rule runs the shared predicate over every workspace',
        );
        assert.match(rules, /MAGIC_RESUME_CHECK=0/, 'the rule states its opt-out');
        assert.match(
            rules,
            /verify §1–§10 were honored/,
            'the completion protocol counts section 10',
        );
        assert.match(
            rules,
            /\*\*§10 Session Resume Check\*\*/,
            'the completion protocol carries a section 10 item',
        );
    });

    test('shipped text: every mutating body names its checkpoints, the context load starts the record and every unfinished end clears it (SC-10(a),(b), H15)', () => {
        const body = (name) => readShipped(`skills/magicspec/workflows/${name}.md`);
        const named = (text) => [
            ...new Set(
                [
                    ...text.matchAll(/`Checkpoint: (scenario {identifier}|{command}|[a-z]+)/g),
                ].map((m) => m[1]),
            ),
        ];
        const expected = {
            spec: 'intake dispatch written review record place',
            plan: 'stabilized audited written',
            task: 'selected written',
            run: '',
            fix: 'reproduced classified repaired regression',
            simulate: 'scenario {identifier}',
            rule: 'admitted written',
            analyze: 'audited dispatched',
            goal: '{command}',
            migrate: '',
        };
        for (const [name, steps] of Object.entries(expected)) {
            const text = body(name);
            const want =
                name === 'simulate'
                    ? [
                          steps,
                      ]
                    : steps.split(' ').filter(Boolean);
            assert.deepStrictEqual(named(text).sort(), want.sort(), `${name}.md checkpoint lines`);
            assert.match(
                text,
                /checkpoint( --workspace={active-workspace})? --clear/,
                `${name}.md clears an unfinished record`,
            );
        }
        const context = readShipped('skills/magicspec/references/context.md');
        const resume = context.indexOf('4. **Resume Detection**');
        const record = context.indexOf('5. **Invocation Record**');
        assert.ok(
            resume !== -1 && record > resume,
            'the record starts after the resume check, so a run is never reported as its own interruption',
        );
        const step = lineWith(context, 'checkpoint --workspace={workspace} --start');
        assert.match(step, /--nested/);
        assert.match(body('migrate'), /--start --command=migrate/);
        assert.match(body('analyze'), /--start --command=analyze/);
        assert.match(body('goal'), /starts with `--nested`/);

        // SC-11: the command that acts on a resume line.
        const rows = require(
            path.join(shippedRoot, 'skills/magicspec/scripts/lib/hosts.js'),
        ).readCommands();
        const row = rows.find((r) => r.name === 'resume');
        assert.strictEqual(row.group, 'pipeline');
        assert.strictEqual(row.demand, 'per step');
        assert.deepStrictEqual(
            rows.filter((r) => r.group === row.group).map((r) => r.name),
            [
                'spec',
                'plan',
                'task',
                'run',
                'goal',
                'resume',
            ],
            'resume closes the pipeline group, after goal',
        );
        const resumeBody = body('resume');
        const order = [
            '**An interrupted invocation**',
            '**A task in flight**',
            '**Nothing recorded**',
        ].map((s) => resumeBody.indexOf(s));
        assert.ok(
            order.every((at, i) => at !== -1 && (i === 0 || at > order[i - 1])),
            'an interrupted invocation comes first, then a task or goal, then nothing',
        );
        assert.match(resumeBody, /checkpoint --workspace=\{workspace\} --clear/);
        assert.match(resumeBody, /is asked again before the action it guards/);
        assert.match(resumeBody, /Run nothing and finalize nothing/);
    });

    test('shipped text: the argument form offers the reserved forms after the suggestions, with one follow-up step for an operand (CS-10)', () => {
        const help = readShipped('skills/magicspec/workflows/help.md');
        const step = help.slice(
            help.indexOf('### 4. Ask for the Argument'),
            help.indexOf('### 5. Hand Over'),
        );
        const reserved = lineWith(step, '**Reserved forms** are choices too');
        assert.ok(reserved, 'Step 4 offers the reserved forms');
        for (const form of [
            '`stabilize` and `amend {file}` of `spec`',
            '`amend {id}` and `remove {id}` of `rule`',
            'follow the suggestions in the same form',
            'from the *Entry* section of the body',
        ])
            assert.ok(reserved.includes(form), `the reserved forms line states: ${form}`);
        assert.match(
            lineWith(step, '**Operand**'),
            /one follow-up step of the same argument form.*free text/,
        );
        assert.match(
            lineWith(step, '**A form too small**'),
            /recommended suggestion first, then the reserved forms/,
        );
        assert.match(help, /☐ Reserved forms offered after the suggestions/);
    });

    // A registered specification's file name in shipped text is a dead pointer
    // on every consumer install (the specifications do not ship) and leaks this
    // repository's own workspace into the product. The class is unconditional
    // and mechanically decidable, so it is pinned here; task IDs and phase
    // designators need a mention-versus-use judgment (format documentation is
    // legitimate) and stay with the ventilation scan.
    const specCitations = (text, registered, prefix = '') => {
        const re = new RegExp(`\\b${prefix}(${registered.join('|')})\\.md\\b`, 'g');
        const hits = [];
        text.split(/\r?\n/).forEach((line, i) => {
            for (const m of line.matchAll(re))
                hits.push({
                    line: i + 1,
                    name: m[0],
                });
        });
        return hits;
    };

    test('shipped text: the registered-specification citation detector flags and spares correctly', () => {
        const registered = [
            'l1-alpha',
            'l2-beta-gamma',
        ];
        const flagged = specCitations(
            'ok\nsee `l2-beta-gamma.md` §3 and l1-alpha.md.\n',
            registered,
        );
        assert.deepStrictEqual(
            flagged.map((h) => `${h.line}:${h.name}`),
            [
                '2:l2-beta-gamma.md',
                '2:l1-alpha.md',
            ],
            'a registered name is flagged wherever it stands, with its line',
        );
        assert.deepStrictEqual(
            specCitations(
                'an example name l1-api.md and l2-alpha-extra.md and l1-alpha.txt',
                registered,
            ),
            [],
            'an unregistered example filename, a longer name and another extension are spared',
        );
        assert.deepStrictEqual(
            specCitations(
                'run `workflows/sync.md`; see spec/sync.md and .magicspec/engine/spec/steward.md',
                [
                    'sync',
                    'steward',
                ],
                'spec/',
            ).map((h) => h.name),
            [
                'spec/sync.md',
                'spec/steward.md',
            ],
            'with a prefix only the path form is flagged, not a workflow body of the same name',
        );
    });

    test('shipped text names no specification registered in this workspace', () => {
        const workspace = path.join(shippedRoot, '.magicspec', 'engine');
        // The 4.0 components are cited by their path: their bare names (`sync`, `steward`) are
        // also workflow bodies. The 3.x names, archived or not, are distinctive on their own.
        const sources = [
            {
                dir: path.join(workspace, 'spec'),
                prefix: 'spec/',
            },
            {
                dir: path.join(workspace, 'archives', '3x', 'specifications'),
                prefix: '',
            },
            {
                dir: path.join(workspace, 'specifications'),
                prefix: '',
            },
        ]
            .filter(({ dir }) => fs.existsSync(dir))
            .map(({ dir, prefix }) => ({
                prefix,
                registered: fs
                    .readdirSync(dir)
                    .filter((f) => f.endsWith('.md'))
                    .map((f) => f.slice(0, -'.md'.length)),
            }))
            .filter(({ registered }) => registered.length > 0);
        assert.ok(
            sources.length > 0,
            'the engine workspace registers specifications: the check has names to look for',
        );
        const files = [
            ...listShipped('skills/magicspec', [
                '.md',
                '.js',
            ]),
            ...listShipped('workflows', [
                '.md',
            ]),
            ...listShipped('skills', [
                '.md',
            ]),
            ...listShipped('rules', [
                '.md',
            ]),
        ];
        const found = [];
        for (const rel of files) {
            const text = readShipped(rel);
            for (const { registered, prefix } of sources) {
                for (const h of specCitations(text, registered, prefix))
                    found.push(`${rel}:${h.line} → ${h.name}`);
            }
        }
        assert.deepStrictEqual(
            found,
            [],
            'shipped text must not cite a specification file — restate the rationale in plain language and keep only the protocol label:\n' +
                found.join('\n'),
        );
    });

    // A script command in workflow text names the workspace it runs for: `executor.js`
    // resolves a missing `--workspace` to the default workspace, so an explicit workspace
    // argument reaches the script only through the flag.
    const bareWorkspaceCommands = (files, script) => {
        const command = new RegExp('executor\\.js ' + script + '\\b[^`\\n]*', 'g');
        const seen = [];
        const bare = [];
        for (const { rel, text } of files) {
            text.split(/\r?\n/).forEach((line, index) => {
                for (const match of line.matchAll(command)) {
                    seen.push(`${rel}:${index + 1}`);
                    if (!match[0].includes('--workspace={active-workspace}')) {
                        bare.push(`${rel}:${index + 1}`);
                    }
                }
            });
        }
        return {
            seen,
            bare,
        };
    };

    test('shipped text: every check-prerequisites command in an engine body names its workspace, and the scan flags a bare one when it is planted (T239)', () => {
        const planted = bareWorkspaceCommands(
            [
                {
                    rel: 'planted.md',
                    text: [
                        '`node skills/magicspec/scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.',
                        '`node skills/magicspec/scripts/executor.js check-prerequisites --json`.',
                        '`node skills/magicspec/scripts/executor.js check-prerequisites --json --require-tasks --workspace={active-workspace}`.',
                        'Prose that merely names check-prerequisites is not an invocation.',
                    ].join('\n'),
                },
            ],
            'check-prerequisites',
        );
        assert.deepStrictEqual(planted.seen, [
            'planted.md:1',
            'planted.md:2',
            'planted.md:3',
        ]);
        assert.deepStrictEqual(
            planted.bare,
            [
                'planted.md:2',
            ],
            'only the command without the flag may be flagged',
        );

        const { seen, bare } = bareWorkspaceCommands(engineBodies(), 'check-prerequisites');
        assert.ok(
            seen.length >= 8,
            `the scan must see every Pre-flight command (saw ${seen.length})`,
        );
        assert.deepStrictEqual(
            bare,
            [],
            'a Pre-flight without --workspace validates the default workspace in place of the one the workflow was given:\n' +
                bare.join('\n'),
        );
    });

    test('shipped text: every finalize command names its workspace, and the scan flags a bare one when it is planted (T241)', () => {
        const planted = bareWorkspaceCommands(
            [
                {
                    rel: 'planted.md',
                    text: [
                        '1. Run `node skills/magicspec/scripts/executor.js finalize --workflow=task --workspace={active-workspace}`.',
                        '1. Run `node skills/magicspec/scripts/executor.js finalize --workflow=run`.',
                        '   node skills/magicspec/scripts/executor.js finalize --workflow=<spec|plan|task|run|rule>',
                        'Prose that merely mentions finalize is not an invocation.',
                    ].join('\n'),
                },
            ],
            'finalize',
        );
        assert.deepStrictEqual(planted.seen, [
            'planted.md:1',
            'planted.md:2',
            'planted.md:3',
        ]);
        assert.deepStrictEqual(
            planted.bare,
            [
                'planted.md:2',
                'planted.md:3',
            ],
            'a command in a fenced block counts too, and only the flagged one may pass',
        );

        // Workflow bodies (each opens with the entry section that used to be a wrapper) and the ambient rule carry the command.
        const read = (rel) => ({
            rel,
            text: readShipped(rel),
        });
        const { seen, bare } = bareWorkspaceCommands(
            [
                ...engineBodies(),
                read('skills/magicspec/CONSTITUTION.md'),
            ],
            'finalize',
        );
        assert.ok(
            seen.length >= 8,
            `the scan must see every finalize command (saw ${seen.length})`,
        );
        assert.deepStrictEqual(
            bare,
            [],
            'finalize without --workspace computes significance and writes STATE.md for the default workspace, not the one the workflow ran for:\n' +
                bare.join('\n'),
        );
    });

    test('shipped text: every planning guard has one owner — plan.md carries it once and task.md does not (PL-1, PL-2)', () => {
        const plan = readShipped('skills/magicspec/workflows/plan.md');
        const task = readShipped('skills/magicspec/workflows/task.md');
        const count = (text, label) => text.split(label).length - 1;

        // The guards and steps that moved from the old planning workflow, by their bold label.
        const planOwned = [
            '**C15 Filter**',
            '**File-Header Parity**',
            '**Cross-Workspace Parity**',
            '**Cross-Workspace Parent Header Parity**',
            '**Parent Header Parity (Cross-Workspace)**',
            '**Design-Debt Backlog**',
            '**Stable-Spec Requirement**',
            '**T4 Queue (Cross-Workflow)**',
            '**Circular Guard (Semantic Split)**',
            '**Hard Dependencies**',
            '**Soft References**',
            '**Cycle Resolution**',
            '**Layer Respect**',
            '**Autonomous Selection (C6)**',
            '**Guided Planning Filter**',
            '**C6 Bootstrap Exception**',
            '**Pre-Planning Stabilization (Trust Mode Batch)**',
            '**Field Normalization**',
            '**Planning Audit**',
            '**C12 Quarantine**',
            '**Cross-Workspace C12**',
            '**C12.1 Stabilization Exception**',
            '**Demoted Spec**',
            '**Quarantine Release**',
            '**Phantom Specs**',
            '**Phantom Parent Guard**',
            '**Renames**',
            '**No Orphans**',
            '**Auto-Plan (C9 default)**',
        ];
        for (const label of planOwned) {
            assert.strictEqual(count(plan, label), 1, `plan.md carries ${label} exactly once`);
            assert.strictEqual(count(task, label), 0, `task.md does not carry ${label}`);
        }

        // The decomposition guards stay with task.md and are not copied into plan.md.
        const taskOwned = [
            '**Atomic Tasks (C10)**',
            '**Execution Mode**',
            '**Verify Line (Mandatory)**',
            '**Testing (Mandatory)**',
            '**Stabilizing Tasks (C12.1)**',
            '**Structural Refactor**',
            '**ID Splitting**',
            '**Stalled Plan**',
            '**Task Instruction Review**',
            '**Preserve recorded task state (Update mode)**',
            '**Phase Frontmatter**',
        ];
        for (const label of taskOwned) {
            if (label === '**Execution Mode**' || label === '**Task Instruction Review**') continue; // step names, not bullets
            assert.strictEqual(count(task, label), 1, `task.md carries ${label} exactly once`);
            assert.strictEqual(count(plan, label), 0, `plan.md does not carry ${label}`);
        }

        // The files each writes: the plan writes PLAN.md and no part of the task layer, the tasks the reverse.
        assert.match(
            plan,
            /It writes `PLAN\.md` and nothing else of the task layer: never `TASKS\.md`, a phase workbook or a tracking entry/,
        );
        assert.match(task, /It writes `TASKS\.md` and the phase workbooks and never `PLAN\.md`/);
        assert.ok(
            !/(?:^|\n)\s*- Use `templates\/phase\.md`/.test(plan),
            'plan.md uses no phase template',
        );
        assert.ok(!/templates\/plan\.md/.test(task), 'task.md uses no plan template');
    });

    test('shipped text: task.md stops on a missing or stale plan, hands findings back as a replan directive, reads the plan marker for stabilization and keeps update as an alias of plan (PL-4, PL-8)', () => {
        const task = readShipped('skills/magicspec/workflows/task.md');
        const template = readShipped('skills/magicspec/templates/tasks.md');
        for (const [needle, what] of [
            [
                '**Plan Gate (PL-4)**: the plan is missing, or stale',
                'the stale-plan stop',
            ],
            [
                'check-prerequisites --json --require-specs --require-plan --workspace={active-workspace}',
                'the missing plan is reported by the script, not left to the reader',
            ],
            [
                'decomposes nothing, writes nothing and ends with `/magicspec plan {workspace}` as its next step, naming why',
                'it names plan and why',
            ],
            [
                '(which version moved, which specification is unplanned)',
                'the reasons it names',
            ],
            [
                '**Findings Go Back (PL-8)**',
                'the directive rule',
            ],
            [
                'a specification too large for one phase',
                'the first finding class',
            ],
            [
                'a dependency between specifications the plan does not state',
                'the second finding class',
            ],
            [
                "a phase order that the tasks' dependencies contradict",
                'the third finding class',
            ],
            [
                'a specification whose content leaves a task without a verifiable outcome',
                'the fourth finding class',
            ],
            [
                'ends with `/magicspec plan {workspace} "{directive}"` as its next step',
                'the next step carries the directive',
            ],
            [
                '## Replan Directive',
                'the section in the ledger',
            ],
            [
                '`**Plan version:**`',
                'it records the plan version',
            ],
            [
                "It is pending only while `PLAN.md`'s version equals the recorded one",
                'and retires when the plan is rewritten',
            ],
            [
                '`plan` never writes this file',
                'the plan never writes the ledger',
            ],
            [
                '`update` — an alias of `/magicspec plan`',
                'the update alias',
            ],
            [
                'carries the flag `stabilizes: {spec-file}`',
                'the flag',
            ],
            [
                'the plan marks `[Stabilize]`',
                "from the plan's marker",
            ],
            [
                'never from the request in the conversation',
                'and never from the conversation',
            ],
        ]) {
            assert.ok(task.includes(needle), what);
        }
        assert.ok(
            template.includes('## Replan Directive') &&
                template.includes('- **Plan version:**') &&
                template.includes('- **Directive:**'),
            'the ledger template carries the section, commented out',
        );
        assert.ok(
            /<!--[\s\S]*## Replan Directive[\s\S]*-->/.test(template),
            'and as a comment: absent means none',
        );
        // The Plan Gate runs before anything is read for decomposition or written.
        assert.ok(
            task.indexOf('1. **Plan Gate**') < task.indexOf('2. **Select the Phase**'),
            'the gate is Step 1',
        );
    });

    test('shipped text: the always-on rules and the rule modules finalize plan, name /magicspec plan as the one replan step after a run, and still never offer spec or analyze unasked (PL-6)', () => {
        const rules = readShipped('skills/magicspec/CONSTITUTION.md');
        const replan = readShipped('skills/magicspec/references/rules/replan.md');
        const finalization = readShipped('skills/magicspec/references/rules/finalization.md');
        const containment = readShipped('skills/magicspec/references/rules/containment.md');

        // §3: plan finalizes, and its whitelist row is the plan file; task no longer owns the plan file.
        assert.ok(
            rules.includes(
                '`/magicspec spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs` complete their',
            ),
        );
        assert.ok(
            rules.includes(
                'finalize --workflow=<spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs>',
            ),
        );
        assert.ok(
            rules.includes(
                'after `/magicspec spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs`, ran',
            ),
            'the completion checklist names the workflow',
        );
        assert.ok(
            finalization.includes(
                'finalize --workflow=<spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs>',
            ),
        );
        assert.ok(
            finalization.includes(
                '| `/magicspec simulate` | `.magicspec/{ws}/simulations/**/*.md`',
            ),
            'the whitelist row of simulate',
        );
        assert.ok(finalization.includes('| `/magicspec plan` | `.magicspec/{ws}/PLAN.md` |'));
        assert.ok(
            finalization.includes(
                '| `/magicspec task` | `.magicspec/{ws}/TASKS.md`, `tasks/**/*.md` |',
            ),
        );

        // §5: one visible next step after a run — plan on drift, run when clean.
        assert.ok(
            rules.includes(
                'step: `/magicspec plan` (or `/magicspec run` when clean). Never proactively offer `/magicspec analyze`',
            ),
        );
        assert.ok(rules.includes('ONE command: `/magicspec plan` (with'));
        assert.ok(replan.includes('collapses to ONE command — `/magicspec plan`'));
        assert.ok(
            replan.includes(
                '> Post-task drift detected. Run `/magicspec plan` to revalidate the plan.',
            ),
        );
        assert.ok(
            replan.includes(
                'The user sees exactly ONE next step after a phase: `/magicspec plan` (on drift) or `/magicspec run` (clean).',
            ),
        );
        assert.ok(replan.includes('it surfaces ONLY inside `/magicspec plan` on a real HALT'));
        assert.ok(replan.includes('each stage ends at its boundary and starts nothing'));
        assert.ok(
            replan.includes('yes → /magicspec plan') &&
                replan.includes('→ /magicspec task → /magicspec run'),
            'the chain shows plan, then task, then run',
        );
        assert.ok(
            containment.includes('`→ /magicspec plan {ws}` to plan a containment-cleanup task'),
        );

        // No replan sentence names the task stage as the step (the old spelling).
        for (const text of [
            rules,
            replan,
            finalization,
        ]) {
            assert.ok(
                !/replan[^\n]*\/magicspec task\b|\/magicspec task\b[^\n]*revalidate the plan\b/.test(
                    text,
                ),
                'no replan sentence names the task stage',
            );
        }

        // spec and analyze stay unoffered after a run.
        assert.ok(rules.includes('or `/magicspec spec` after a run.'));
        assert.ok(
            replan.includes(
                'NEVER recommend `/magicspec analyze` proactively after `/magicspec run`',
            ),
        );
    });

    test('the goal body states the three scope forms, one intake, the criteria and their block, the choice of the next step, the consent queue, the six stop conditions and one report, runs each step as its own body and finalizes as none (GM-1 to GM-9)', () => {
        const body = readShipped('skills/magicspec/workflows/goal.md');
        const has = (needle, what) =>
            assert.ok(body.includes(needle), `goal.md states ${what}: ${needle}`);

        // Entry and routing: the forms of GM-9.
        has('`/magicspec goal [scope]`', 'the trigger');
        for (const form of [
            '`"{statement}"`',
            '`phase-{N}`',
            '`{N} tasks`',
            '`phase-{N} {N} tasks`',
            '`"{statement}" {N} tasks`',
            '`{workspace} …`',
        ]) {
            has(form, 'a scope form');
        }
        has(
            "A phase the plan does not hold is answered with one line listing the plan's phases, and nothing runs",
            'GM-9 item 2',
        );
        has(
            'stops at a task boundary after N tasks reach `Done`, never in the middle of one',
            'GM-9 item 3',
        );
        has('A number with no unit', 'the unit-less number');
        has('is read as a goal statement', 'the unit-less number is a statement');
        has(
            'replaces it, narrated as one `[DR]` line naming the replaced goal',
            'a new scope over a recorded goal',
        );
        has('a phase and a count are names and run none', 'the Input Pass for names');

        // The argument is optional, and a range, the whole plan and the empty argument join the forms (GM-9 items 3 to 6).
        assert.ok(
            !/The scope is required unless a goal is recorded/.test(body),
            'no longer required',
        );
        assert.ok(
            !/show the argument form|the argument form asks/.test(body),
            'the form is not shown',
        );
        has('The scope is optional.', 'GM-9: the argument is optional');
        has(
            '*(empty)* — continue the recorded goal while one of its criteria is not met; otherwise run the active phase',
            'the empty argument in Entry',
        );
        has('`phase-{A}..{B}` — those phases of the plan', 'the range in Entry');
        has('`plan` — every phase the plan holds open', 'the whole plan in Entry');
        has(
            'a range and `plan` take the count the same way',
            'a task count bounds a range and the plan',
        );
        has('The tokens `phase-{N}`, `phase-{A}..{B}`, `plan` and `{N} tasks`', 'the names');
        has(
            '| `phase-{A}..{B}` | The token matches `phase-`, a number, `..` and a number | **Range**:',
            'the range row of the routing table',
        );
        has(
            "A range that ends before it starts, or names a phase the plan does not hold, is answered like a missing phase: one line listing the plan's phases, and nothing runs",
            'an inverted range',
        );
        has('| `plan` | The single word `plan`', 'the whole-plan row of the routing table');
        has(
            'A finished goal (every criterion `met`) that is still recorded is replaced without a line, by the default or by any new scope',
            'a finished goal is replaced silently',
        );
        has(
            'a phase and a count are names and run none, and so do a range, `plan` and the empty argument',
            'no Input Pass for the new names',
        );
        has(
            'looks at the others before any default applies',
            'the other workspaces before the default (Core Invariant 1)',
        );
        has('*(empty)* with an unfinished goal recorded', 'Step 1: continue');
        has(
            '*(empty)* with no unfinished goal recorded → **the active phase**: take the active phase as a phase goal — the phase the ledger (`TASKS.md`) marks `In Progress`; otherwise the first phase of the plan, in order, that the ledger does not hold as `Done` or `Done (Archived)`',
            'Step 1: the default and the active phase',
        );
        has(
            'narrate `[DR] Taking phase {N} — the active phase; no unfinished goal is recorded.',
            'Step 1: the one line of the default',
        );
        has(
            'nothing runs: print one line with what `Next Action` records and the one command it names',
            'Step 1: no phase to take',
        );
        has(
            '`phase` and `phaseTo` from a range, or from `plan`',
            'Step 1: the goal object of a range',
        );
        has(
            'For a range or `plan` the goal object holds one criterion — `phases {A}..{B} are Done`',
            'Step 3: the one criterion of a range',
        );
        has(
            'it is `met` when every phase of the range is `Done` (or `Done (Archived)`)',
            'Step 3: when it is met',
        );
        has('the set of phases is fixed when the goal is recorded', 'Step 3: the set is fixed');
        has(
            'For a range or `plan` the phase of these two rows is the first phase of the range that is not `Done`',
            'Step 4: the phase of a range',
        );
        has(
            'the empty argument took the recorded unfinished goal or the active phase',
            'the checklist line of the scope',
        );

        // The first specification run of a statement takes the whole intent (GM-4).
        has(
            'the first run of a goal statement takes the intent statement with every such criterion as one run, a later run the single criterion a later check found uncovered',
            'Step 4: the first spec run is one run',
        );
        // A premise only the requester can confirm is decided, recorded and reported, never asked (GM-11, GM-8).
        has(
            '**A premise only the requester can confirm is decided, never asked (GM-11)**',
            'GM-11 as a guard',
        );
        assert.ok(
            body.indexOf('**The mode does not stop itself (GM-10)**') <
                body.indexOf(
                    '**A premise only the requester can confirm is decided, never asked (GM-11)**',
                ) &&
                body.indexOf(
                    '**A premise only the requester can confirm is decided, never asked (GM-11)**',
                ) < body.indexOf('**Containment**'),
            'GM-11 follows GM-10 as its own bullet and does not sit inside it',
        );
        has(
            'after the intake only the consents queued under GM-5 are asked, and only when the mode stops',
            'GM-11: only the queued consents are asked',
        );
        has(
            'is decided by the Consequence Forecast (DA-10) and narrated as a `[DR]`',
            'GM-11: the fork is decided',
        );
        has(
            'The work does not wait for an answer: waiting is a stall',
            'GM-11: the work does not wait',
        );
        has(
            '**Premises**: each premise the iteration accepted',
            'Step 5: the premises are recorded in the block',
        );
        has(
            'the write is never refused for them (GM-11)',
            'Step 5: the writer drops the oldest, never refuses',
        );
        has(
            'Queued consents: {n}\nAssumptions: {n}\n  {premise} — Override: {command}\nNext: {one command}',
            'the premises in the layout of the report, before the next step',
        );
        has(
            'are printed only when the pursuit accepted a premise',
            'the premises are printed only when there are any',
        );
        has('☐ Premises (GM-11)', 'the checklist line of the premises');
        assert.ok(
            !body.includes('or the argument form of a bare `goal` with none recorded (E7)'),
            'the checklist no longer names an E7 form for a bare goal',
        );
        has('(the intake is done; the survey does not run again)', 'the survey is not asked again');
        has(
            'the first `spec` run took the whole intent with every uncovered criterion',
            'the checklist line of the intake',
        );

        // The invariants: one intake, the queue, no relaxed guard, the files, the body of the step.
        has('**One intake, then no questions (GM-1)**', 'GM-1');
        has('**Consent is queued, never assumed (GM-5)**', 'GM-5');
        has('waiting for consent: {action}', 'the dependent work blocked with its reason');
        has('**No guard is relaxed (GM-7)**', 'GM-7');
        has('**The files carry the state (PS-6)**', 'PS-6');
        has('read `workflows/{step}.md` in full and follow it', 'the step is its body');
        has('this workflow does not finalize as itself', 'finalization by step');
        assert.ok(!/finalize --workflow=goal/.test(body), 'no finalization of its own is named');
        has('**Commits only when the goal says so**', 'the commit option');

        // The recorded goal: the one writer, the temporary file, the closed schema, a refusal that halts.
        has(
            'update-state --workspace={active-workspace} --goal-file {path-to-the-json}',
            'the one writer',
        );
        has("from a temporary file outside the project's tree", 'the file outside the tree');
        for (const field of [
            'statement',
            'phase',
            'phaseTo',
            'taskLimit',
            'bound',
            'withoutProgress',
            'tasksDone',
            'iterations',
            'phasesDone',
            'started',
            'criteria',
            'consents',
            'premises',
            'premisesDropped',
        ]) {
            has(`\`${field}\``, 'a field of the block');
        }
        has(
            'A refusal (an unknown field, a block over its bound) is a **HALT** of the mode',
            'the refusal',
        );
        has('resume-state --all --json', 'the search for a recorded goal');

        // The criteria and the choice of the step.
        has(
            'each verifiable by a named check: a command, a test, a simulation scenario, or a specification statement whose tasks are `Done`',
            'GM-2',
        );
        has('recorded as an `Assumption (forecast)`', 'the criterion with no check');
        has(
            '| A criterion of a statement that no `Stable` specification states (the criterion of a phase, a range or a count is not one) | `spec`',
            'the first row',
        );
        has('| An open finding', 'the fix row');
        has(
            '| A phase goal and the phase has no workbook yet | `task {workspace} "phase-{N}"` |',
            'the decomposition row of a phase goal',
        );
        has(
            '| A phase goal and the phase holds a `Todo` or `In Progress` task | `run {workspace} "phase-{N}"` |',
            'the run row of a phase goal',
        );
        has(
            "`STATE.md`'s `Next Action` names `/magicspec spec`, `plan`, `task` or `run`",
            'the pipeline rows',
        );
        has('| Scenarios verify an open criterion', 'the simulate row');
        has('`run` execute one task at a time', 'the exact task count');

        // The six stop conditions, closed, in order, with the definition of progress.
        const stops = body.slice(body.indexOf('6. **Stop condition**'), body.indexOf('## Report'));
        const conditions = [
            ...stops.matchAll(/^ {3}(\d)\. \*\*([^*]+)\*\*/gm),
        ].map((m) => m[2]);
        assert.deepStrictEqual(conditions, [
            'Done',
            'Consent queued',
            'No progress',
            'Integrity halt',
            'A bound the goal states',
            'Interrupted',
        ]);
        has('three consecutive iterations without progress', 'GM-6');
        has(
            'an iteration makes progress when it changes a recorded state',
            'the definition of progress',
        );
        has(
            'Repeating a step on unchanged input with an unchanged outcome is no progress',
            'the repeated step',
        );
        has('the mode stops on exactly one of the six conditions', 'the closed list');

        // One report, in the layout, with its consents asked after it.
        for (const line of [
            'Goal: {scope}',
            'Stopped: {done | consent queued | no progress | integrity halt | bound reached | interrupted}',
            '[met]     {criterion} — {evidence}',
            'Work: Phase {N}: {summary} — commit suggestion: {message}',
            'Queued consents: {n}',
        ]) {
            has(line, 'a line of the report');
        }
        has('are asked after the report, only now (GM-5)', 'the consents asked at the stop');
        has(
            "one question, at most three fixed options, the forecast's winner marked as the default",
            'the consent question',
        );
        has('`Next: /magicspec {command} {argument} — {demand} reasoning`', 'the handoff line');

        // The shape of a body: frontmatter, contents, checklist, handoffs.
        assert.match(body, /^---\ndescription: Workflow for goal mode — /);
        for (const heading of [
            '## Entry',
            '## Argument Routing',
            '## Core Invariants (Mandatory)',
            '## Workflow: Pursuit',
            '## Report',
            '## Goal Completion Checklist',
            '## Handoffs',
        ]) {
            assert.ok(body.includes(`\n${heading}\n`), `the body has ${heading}`);
            assert.ok(
                body.includes(`- ${heading.replace(/^## /, '')}\n`),
                `the Contents names ${heading}`,
            );
        }
        has('`/magicspec goal`: name it, with its demand `per step`', 'the continue handoff');
        assert.ok(!/AskUserQuestion/.test(body), 'the body asks no question itself');
    });

    test('goal on a finished 4.0 set reads the chain of remaining work and asks one stage question, and ends on one line only when the chain is empty (GM-1)', () => {
        const body = readShipped('skills/magicspec/workflows/goal.md');
        const has = (needle, what) =>
            assert.ok(body.includes(needle), `goal.md states ${what}: ${needle}`);

        // Step 1 of the 4.0 section: the three groups of the chain, in the order Step 4 takes them.
        has('read **the remaining chain**', 'the chain is read when every milestone is done');
        has(
            'the changes of `changes.md` that are `open` or `placed` and the entries of the `## Backlog` of `plan.md`',
            'group (a) of the chain',
        );
        has(
            'the derived state that `sync --dry-run` reports out of line',
            'group (b) of the chain',
        );
        has(
            'the scenarios of `simulations/` whose `Last run` is `never` or holds a failed step',
            'group (c) of the chain',
        );
        // The one line survives for an empty chain only.
        has(
            'With the chain empty otherwise, one line says what the set waits for',
            'the one line of an empty chain',
        );
        // The question: one, at the start, with the whole chain as the default and free text.
        has(
            'its one intake is **the stage question**, asked once, now, at the start (GM-1)',
            'the stage question',
        );
        has(
            'the whole chain comes first and is marked as the default by the Consequence Forecast',
            'the default of the question',
        );
        has(
            'Taking the whole remaining chain — the set names work beyond its milestones.',
            'the decision record where no question can be asked',
        );
        // Step 4 has a row for the derived state, and the checklist and GM-1 name the question.
        has(
            '| Derived state that `sync --dry-run` reports out of line and a criterion names | `sync` for that area |',
            'the row of the derived state',
        );
        has('and for the one stage question of a 4.0 workspace', 'the exception of GM-1');
        has(
            'it never ended on one line while the chain was not empty',
            'the checklist line of the chain',
        );
    });

    test("goal mode does not stop itself: the host's end of a turn is told apart from the mode's, the four ends that read as reports are named once and never taken, a step's finalization is followed by the re-check in the same turn (GM-10)", () => {
        const body = readShipped('skills/magicspec/workflows/goal.md');
        const has = (needle, what) =>
            assert.ok(body.includes(needle), `goal.md states ${what}: ${needle}`);

        // The scope bullet tells the host's end of a turn from the mode's.
        has(
            'A host that ends the turn on its own — a limit or an error — ends the iteration',
            'the host-ended turn',
        );
        has('The mode itself never ends a turn before it stops (GM-10)', 'the mode-ended turn');
        assert.ok(
            !body.includes('A host that ends the turn ends the iteration;'),
            "the bullet no longer reads every end of a turn as the host's",
        );

        // The guard names the four ends once and the two ends the mode takes.
        const guard = lineWith(body, '**The mode does not stop itself (GM-10)**');
        assert.ok(guard, 'Core Invariant 4 has the guard');
        for (const needle of [
            'never ended with a message that starts no next action (a command, an edit or a check)',
            'a stop on no condition of GM-6',
            'announcing the next step instead of taking it',
            'an offer to continue',
            'a list of decisions for the person when none of them blocks the remaining work',
            'a pause because the turn has been long or a phase is done',
            'an elective one is decided and narrated as a `[DR]`',
            'one that needs consent is queued (GM-5)',
            'A progress note goes in the same message as the next action',
            'a round of the intake survey at the start (GM-1)',
            'the report of Step 6 with its queued consents (GM-8)',
        ]) {
            assert.ok(guard.includes(needle), `the guard states: ${needle}`);
        }

        // Step 5: the handoff line of a finalization is the input of the next iteration.
        const step5 = body.slice(
            body.indexOf('5. **Run the step**'),
            body.indexOf('6. **Stop condition**'),
        );
        for (const needle of [
            'whose last line names the next command',
            'is the input of the next iteration, not the end of the turn',
            'the re-check below follows in the same turn',
        ]) {
            assert.ok(step5.includes(needle), `Step 5 states: ${needle}`);
        }

        // The closed list stays six, and the checklist carries one line for the guard.
        has('the mode stops on exactly one of the six conditions', 'the closed list');
        has('☐ No self-made stop (GM-10)', 'the checklist line');
    });

    test('goal mode re-runs the scenario of a repaired finding before it chooses fix for it again, and the repair records the run it repaired (GM-4, FX-7)', () => {
        const goal = readShipped('skills/magicspec/workflows/goal.md');
        const rerun = goal.indexOf(
            "| A failed or inconclusive scenario step whose repair is `Done` — a task names it in its `Verify` line, and the `Last run` it was found in is still the scenario's last | `simulate` for that area",
        );
        const finding = goal.indexOf(
            "| An open finding: a failed or inconclusive step in a scenario's `Last run` that no such repair names",
        );
        assert.ok(rerun > 0, 'goal.md sends a repaired scenario finding to simulate');
        assert.ok(finding > 0, 'goal.md keeps the fix row for an open finding');
        assert.ok(rerun < finding, 'the re-run row is chosen before the fix row');
        assert.ok(
            goal.includes('only a run rewrites `Last run`'),
            'goal.md says why the re-run closes the finding',
        );

        const fix = readShipped('skills/magicspec/workflows/fix.md');
        assert.ok(
            fix.includes(
                'For a simulation finding, `Notes` also records the scenario, the step and the date of the `Last run` it was found in',
            ),
            'fix.md records the run a repair of a scenario finding answers',
        );
    });

    test('the status briefing shows a recorded goal as one line under Position and recommends /magicspec goal first while a criterion is not met, and stays read-only (GM-3, SC-4)', () => {
        const status = readShipped('skills/magicspec/workflows/status.md');
        const page = readShipped('docs/status.md');

        // The line: where it sits, what it holds, when it is absent, and that nothing is re-checked.
        const position = lineWith(status, '2. **Position**');
        assert.ok(position, 'the body has the Position item');
        for (const needle of [
            '`## Goal` section that names a goal',
            '`Goal: {scope} — {met} met, {open} open, {blocked} blocked`',
            '`, {k} consent(s) queued`',
            '`Goal: {scope} — done`',
            'a section that names no goal adds no line',
            're-checks nothing',
        ]) {
            assert.ok(position.includes(needle), `the Position item states: ${needle}`);
        }

        // The next step: the goal comes before every other rule, and a finished goal is passed over.
        const nextStart = status.indexOf('7. **Next**');
        const goalRule = status.indexOf(
            'A goal is recorded and not every criterion is `met`',
            nextStart,
        );
        const firstOther = status.indexOf(
            'STATE.md `Next Action` states that nothing is pending',
            nextStart,
        );
        assert.ok(
            nextStart !== -1 && goalRule > nextStart && goalRule < firstOther,
            'the goal rule is the first line of Next',
        );
        assert.ok(
            status.includes(
                '→ `/magicspec goal`, which continues it; this comes before every line below',
            ),
        );
        assert.ok(status.includes('a goal with no criteria yet counts as not met'));
        assert.ok(
            status.includes('A goal whose criteria are all `met` is done and is passed over.'),
        );

        // The resume line, the checklist and the handoff follow, and the briefing is still read-only.
        assert.ok(
            status.includes('a task recorded `In Progress`, a recorded goal, or both in one line'),
        );
        assert.ok(
            status.includes('`/magicspec goal` recommended first while a criterion is not `met`'),
        );
        assert.ok(
            status.includes(
                '- **Continue a goal** → `/magicspec goal`: Continue the recorded goal in a new session. Condition: `goal_open`.',
            ),
        );
        assert.ok(
            status.includes('this workflow performs ZERO writes'),
            'the read-only invariant is untouched',
        );
        assert.ok(!/update-state/.test(status), 'the briefing names no writer');

        // The page says the same.
        for (const needle of [
            'a recorded goal adds one line',
            '`Goal: {scope}',
            '`/magicspec goal` first while a recorded goal',
        ]) {
            assert.ok(page.includes(needle), `docs/status.md states: ${needle}`);
        }
    });

    test('shipped text: spec and analyze end at their boundary and name plan; rule, status and help name the stage that owns what they recommend (PS-1, PL-5)', () => {
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const analyze = readShipped('skills/magicspec/workflows/analyze.md');
        const rule = readShipped('skills/magicspec/workflows/rule.md');
        const status = readShipped('skills/magicspec/workflows/status.md');
        const help = readShipped('skills/magicspec/workflows/help.md');

        // spec: the handoff names the plan and starts nothing, unless the request asked for it.
        assert.ok(
            spec.includes(
                '- **Pipeline**: `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`. One stage per invocation',
            ),
        );
        const handoff = lineWith(spec, '**Handoff (C9 default, one stage)**');
        assert.ok(handoff, 'spec.md carries the one-stage handoff');
        for (const needle of [
            'end the invocation',
            'named, never started',
            'Next: /magicspec plan {workspace}',
            "When the request's own words asked for the following stage too",
            'say in one line that the request asked for it',
        ]) {
            assert.ok(handoff.includes(needle), `the spec handoff states: ${needle}`);
        }
        assert.ok(
            spec.includes(
                '- **Plan** → `/magicspec plan`: Name it as the next step, with the workspace; it is not started here (one stage per invocation).',
            ),
        );
        assert.ok(
            spec.includes('**Trigger**: the pre-flight of `/magicspec plan` or *"Verify specs"*.'),
        );

        // analyze: the same boundary for the reverse-engineering dispatch, and the remedies name the plan.
        const analyzeHandoff = lineWith(analyze, '**Handoff (C9 / DA-6 / DA-9)**');
        assert.ok(analyzeHandoff, 'analyze.md carries the handoff');
        for (const needle of [
            'then end the invocation',
            'named, never started',
            '/magicspec plan is next',
            "the request's own words asked for the following stage too",
        ]) {
            assert.ok(analyzeHandoff.includes(needle), `the analyze handoff states: ${needle}`);
        }
        assert.ok(analyze.includes('**Plan Sync needed** → emit `→ /magicspec plan`'));
        assert.ok(analyze.includes('`→ /magicspec plan {ws}` to plan a containment-cleanup task'));
        assert.ok(analyze.includes('- **Plan repairs** → `/magicspec plan`'));
        for (const [name, text] of [
            [
                'spec.md',
                spec,
            ],
            [
                'analyze.md',
                analyze,
            ],
        ]) {
            assert.ok(
                !/automatically invoke|Auto-Handoff|invoking \/magicspec (?:task|plan)/i.test(text),
                `${name} invokes no later stage`,
            );
        }

        // rule: the rule feeds the plan.
        assert.ok(rule.includes('Rule changes feed into `/magicspec plan` (plan updates)'));
        assert.ok(
            rule.includes(
                'default `/magicspec plan {workspace}` (propagate the rule into the plan)',
            ),
        );
        assert.ok(rule.includes('- **Update the plan** → `/magicspec plan`'));
        assert.ok(
            !/\/magicspec task \{workspace\} update/.test(rule),
            'the update spelling is gone',
        );

        // status and help compute the recommendation in the same pipeline order.
        const orderOf = (text, tokens) => tokens.map((t) => text.indexOf(t));
        const statusStep = lineWith(status, 'Absent → compute by pipeline order');
        const helpStep = lineWith(help, '4. Find the recommended command');
        assert.ok(statusStep && helpStep);
        for (const [text, tokens] of [
            [
                statusStep,
                [
                    '/magicspec spec',
                    '/magicspec plan',
                    '/magicspec task',
                    '/magicspec run',
                ],
            ],
            [
                helpStep,
                [
                    '→ `spec`',
                    '→ `plan`',
                    '→ `task`',
                    '→ `run`',
                ],
            ],
        ]) {
            const at = orderOf(text, tokens);
            assert.ok(
                at.every((i) => i !== -1) && at.every((i, k) => k === 0 || i > at[k - 1]),
                `the order is spec, plan, task, run in: ${text.slice(0, 80)}`,
            );
        }
        assert.ok(
            statusStep.includes('older than the registry or the constitution') &&
                helpStep.includes('older than the registry or the constitution'),
        );
        assert.ok(
            status.includes(
                'registered specifications the plan does not hold → `/magicspec plan {workspace}`',
            ),
        );
        assert.ok(status.includes('- **Replan** → `/magicspec plan`'));
    });

    test('shipped text: each stage names what it reads and never guesses a missing record, and the plan and the tasks each end complete for the next stage (PS-3, PL-9)', () => {
        const reads = {
            spec: "- **Reads**: the idea, the constitution, the registry, and the specifications on the idea's topic.",
            plan: '- **Reads**: the registry, the headers, overviews and invariants of the Stable specifications, the constitution, the plan with its backlog, the `provides` of finished phases, and a replan directive a later stage left for it',
            task: "- **Reads**: the plan's active (or next) phase, the sections of the specifications that phase holds, the constitution, and the ledger and workbooks it updates.",
            run: '- **Reads**: the active phase workbook, the sections of the specifications its tasks cite, and the code.',
        };
        for (const [body, line] of Object.entries(reads)) {
            const text = readShipped(`skills/magicspec/workflows/${body}.md`);
            assert.ok(text.includes(line), `${body}.md carries its Reads line`);
            assert.strictEqual(
                text.split('- **Reads**:').length - 1,
                1,
                `${body}.md has one Reads line`,
            );
            assert.ok(
                text.includes(
                    'A missing record of an earlier stage is reported as a finding and never guessed.',
                ),
                `${body}.md never guesses a missing record`,
            );
        }
        const plan = readShipped('skills/magicspec/workflows/plan.md');
        const task = readShipped('skills/magicspec/workflows/task.md');
        assert.ok(
            plan.includes(
                'the plan names, for each phase, its specifications, the order and the reason for it, the dependencies that order rests on, and for each backlog item its disposition',
            ),
        );
        assert.ok(
            plan.includes(
                'so `/magicspec task` decomposes the phase without reading what this workflow read',
            ),
        );
        assert.ok(
            task.includes(
                'each task names the specification section it implements and its `Verify` line, so `/magicspec run` executes it without reading the plan',
            ),
        );
    });

    test('the shipped constitution template states the four stages: C2 names the command set, C9 runs each stage autonomously and lets only goal chain them, C24 puts the planner gate in plan.md', () => {
        const template = readShipped('skills/magicspec/templates/rules.md');
        const sectionOf = (text, id) => {
            const start = text.indexOf(`### ${id} `);
            assert.notStrictEqual(start, -1, `${id} is in the text`);
            const end = text.indexOf('\n### ', start + 5);
            return text.slice(start, end === -1 ? undefined : end);
        };
        const c2 = sectionOf(template, 'C2');
        assert.ok(
            c2.includes(
                'The command set as it ships: `spec`, `plan`, `task`, `run`, `fix`, `simulate`, `goal`, `analyze`, `rule`, `status`, `resume`, `graph`, `migrate`, `sync` and `help`. `audit` is',
            ),
        );
        assert.ok(
            !c2.includes('authorized C2 exception that joins with its own delivery'),
            'no exception is left to come',
        );
        assert.ok(c2.includes('`audit` is an alias of `analyze` and not a command'));
        const c9 = sectionOf(template, 'C9');
        for (const needle of [
            'executes each stage of the SDD lifecycle (specify: Draft → RFC → Stable; plan; task; run) autonomously',
            'One stage per invocation',
            'naming the next command with its reasoning demand',
            "it never starts the next stage itself, unless the request's own words asked for it",
            '`goal` is the one command that chains the stages',
        ]) {
            assert.ok(c9.includes(needle), `C9 states: ${needle}`);
        }
        assert.ok(!c9.includes('executes the full SDD lifecycle'), 'the old sentence is gone');
        assert.ok(
            template.includes(
                '| `plan.md` | Before `Plan Write-back` | `@role:planner` | `roles/planner.md` |',
            ),
            'the planner gate is in plan.md',
        );
        assert.ok(
            !template.includes('| `task.md` | Before `Plan Write-back`'),
            'and no longer named for task.md',
        );
        assert.ok(
            template.includes('| `task.md` | Task Instruction Review (before Plan Write-back) |'),
            'the task instruction review stays with task.md',
        );
    });

    test('the planner card triggers on plan.md, and the task instruction review stays with task.md', () => {
        const card = readShipped('skills/magicspec/roles/planner.md');
        for (const line of [
            '  - workflow: plan.md',
            '    gate: "Plan Write-back"',
            'Own plan construction in `plan.md`.',
            '1. Read all specs the plan holds or the draft places: their headers, overviews and invariants.',
            '3. Group specifications into phases that minimize cross-phase dependencies.',
            '4. Draft `PLAN.md` with phase summaries, the specifications each phase holds, the order and the reason for it.',
            '8. Write back to `PLAN.md` only; the task ledger belongs to `task.md`.',
            '9. End at the stage boundary: the plan is the record, and `/magicspec task` is named as the next step, never started.',
        ]) {
            assert.ok(card.includes(line), `the card carries: ${line}`);
        }
        assert.ok(!card.includes('workflow: task.md'), 'the card no longer triggers on task.md');
        assert.ok(
            !/active-phase tasks|task dependency graph/.test(card),
            'and no longer plans tasks',
        );

        // The prompt-engineer's gate in task.md is untouched.
        const governance = readShipped('skills/magicspec/roles/prompt-engineer.md');
        assert.ok(
            /workflow: task\.md/.test(governance),
            'the task instruction review stays with task.md',
        );
    });

    test('the spec-critic card carries the coherence check as its first step, and the Post-Update Review runs it before the lenses and the Instruction Quality Pass (CH-1, CH-4, CH-6, CH-7, CH-9)', () => {
        const card = readShipped('skills/magicspec/roles/spec-critic.md');
        const protocol = card.slice(card.indexOf('## Operating Protocol'));
        const step = stepBlock(protocol, '1.');
        assert.ok(
            step?.startsWith('1. **Coherence check (runs first):**'),
            'the coherence check is step 1 of the card',
        );
        for (const needle of [
            'every other specification that touches the same mechanics, whether or not it is declared in `Related Specifications`',
            'Search the specification text of every registered workspace for each name',
            'direct neighbours of the specification in the specification graph',
            'Archives, history tables and retrospectives are history and never part of the set',
            '*contradiction*',
            '*duplicate definition*',
            '*interaction gap*',
            'the exact text of both sides with file and section',
            'blocks promotion until it is resolved in the same invocation',
            'decide by the Consequence Forecast and record the premise as an `Assumption (forecast)`',
            'replacing one copy with a link',
            'is reported as `superseded` and does not block',
            '`[Coherence] {N} artifacts compared — {k} findings`',
            'zero findings print only the first line',
            'A patch-level change (typo fix, clarification) introduces no mechanic',
        ]) {
            assert.ok(step.includes(needle), `step 1 states: ${needle}`);
        }
        assert.strictEqual(
            (card.match(/^\d+\. \*\*Coherence/gm) ?? []).length,
            1,
            'one step of the card is named coherence',
        );
        assert.ok(
            card.includes(
                '5. **Internal consistency:** Does the document read consistently after edits?',
            ),
            'the old coherence line is renamed',
        );
        assert.ok(
            lineWith(card, '10. Emit PASS or FAIL')?.includes(
                'PASS is never emitted without step 1 having run (CH-6)',
            ),
            'the verdict needs the check',
        );

        // The Post-Update Review of the specification workflow.
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const review = spec.slice(
            spec.indexOf('### Post-Update Review (Mandatory)'),
            spec.indexOf('### Graph Refresh (Post-Dispatch)'),
        );
        const at = (marker) => {
            const i = review.indexOf(marker);
            assert.notStrictEqual(i, -1, `the review has: ${marker}`);
            return i;
        };
        assert.ok(
            at('**Coherence check (first stage)**') < at('**Spec Council'),
            'the check runs before the lenses',
        );
        assert.ok(
            at('**Spec Council') < at('**Instruction Quality Pass (second stage)**'),
            'and the Instruction Quality Pass is last',
        );
        const stage = lineWith(review, '**Coherence check (first stage)**');
        for (const needle of [
            'A contradiction or an interaction gap blocks promotion',
            'declare as a supersession',
            '`superseded`',
            '`[Coherence] {N} artifacts compared — {k} findings`',
        ]) {
            assert.ok(stage.includes(needle), `the review stage states: ${needle}`);
        }
        assert.ok(
            lineWith(review, '3. **Ecosystem & Extensibility Lens')?.includes(
                'every other specification that shares a mechanic with it',
            ),
            'the Ecosystem lens composes with the comparison set',
        );
        assert.ok(spec.includes('☐ Coherence (CH-4):'), 'the checklist has the coherence line');
        assert.ok(
            !review.includes('Planning Audit in `task.md`'),
            'the analog names plan.md, where the Planning Audit lives',
        );
    });

    test('the planner card carries the plan check, and plan.md runs it in the Planning Audit with one halt toward /magicspec spec (CH-5, CH-6, CH-7)', () => {
        const card = readShipped('skills/magicspec/roles/planner.md');
        const step = cardLine(
            'skills/magicspec/roles/planner.md',
            '6. **Plan check (mandatory, before write-back):**',
        );
        assert.ok(step, 'the plan check is step 6 of the card');
        for (const needle of [
            '(a) the other phases of the same plan',
            '(b) the plan of every other workspace `workspace.json` registers',
            '(c) what archived phases record as delivered',
            'Read only the matching entries',
            '*ordering conflict*',
            '*contradiction*',
            '*duplicate definition*',
            '*interaction gap*',
            'the exact text of both sides with file and section',
            'Resolve every finding before the plan is written',
            'assign work duplicated across workspaces to one workspace and reference it from the other',
            'halt once with the single recommendation `/magicspec spec`, quoting both sides',
            'this card writes no specification',
            '`[Coherence] {N} artifacts compared — {k} findings`',
            'The audit is not passed without this step (CH-6)',
        ]) {
            assert.ok(step.includes(needle), `step 6 states: ${needle}`);
        }
        assert.ok(
            card.indexOf('5. **Adversarial pass') < card.indexOf(step) &&
                card.indexOf(step) < card.indexOf('7. **Scenario list') &&
                card.indexOf('7. **Scenario list') < card.indexOf('8. Write back'),
            'the plan check sits between the adversarial pass and the write-back',
        );
        assert.ok(
            card.includes(
                '- Passing the audit without the plan check, or comparing the draft only with its own plan.',
            ),
            'the anti-pattern is there',
        );

        const plan = readShipped('skills/magicspec/workflows/plan.md');
        const audit = stepBlock(plan.slice(plan.indexOf('\n### Steps')), '5.');
        const check = lineWith(audit, '**Plan check (CH-5)**');
        assert.ok(check, 'Step 5 lists the plan check');
        for (const needle of [
            'with the plan of every other registered workspace',
            'archived phases record as delivered',
            '**HALT** once with the single recommendation',
            '`/magicspec spec`',
            'this workflow writes no specification',
            '`[Coherence] {N} artifacts compared — {k} findings`',
        ]) {
            assert.ok(check.includes(needle), `the plan check line states: ${needle}`);
        }
        assert.ok(plan.includes('☐ Plan check (CH-5):'), 'the checklist has the plan check');
        assert.ok(
            lineWith(plan, '**Author what the plan cannot place**')?.includes(
                'Step 5 (the plan check)',
            ),
            'the handoff names the new halt',
        );
    });

    test('ventilation resolves the same four classes through the same resolutions and the specification template says where a supersession is declared (CH-8, CH-9)', () => {
        const analyze = readShipped('skills/magicspec/workflows/analyze.md');
        const line = lineWith(analyze, '7a. **Cross-Artifact Coherence (`COHERENCE`)**');
        assert.ok(line, 'Mode C has step 7a');
        for (const needle of [
            '*contradiction*',
            '*duplicate definition*',
            '*interaction gap*',
            '*ordering conflict*',
            'in plans only',
            '`COHERENCE {class} {file-a} §{x} ↔ {file-b} §{y}`',
            '`COHERENCE superseded`',
            '`→ /magicspec spec amend {file}`',
            '`→ /magicspec plan {ws}`',
            'Assumption (forecast)',
            'no artifact is rewritten during ventilation',
        ]) {
            assert.ok(line.includes(needle), `step 7a states: ${needle}`);
        }
        assert.ok(
            analyze.indexOf('7a. **Cross-Artifact') <
                analyze.indexOf('8. **Specification Knowledge Graph**'),
            'the step precedes the graph step and no later step was renumbered',
        );
        assert.ok(
            lineWith(analyze, '| **Coherence** |')?.includes('never by the audit'),
            'the findings schema has its row',
        );
        const template = readShipped('skills/magicspec/templates/spec.md');
        const notes = template.slice(
            template.indexOf('## 6. Implementation Notes'),
            template.indexOf('## 7. Drawbacks'),
        );
        assert.ok(
            notes.includes('is declared here') &&
                notes.includes('name each specification and section it supersedes'),
            'the template says where a supersession is declared',
        );
    });

    // ───────────────────────────────────────────────────────────────────────
    // Cross-References That Name Their Owner
    // ───────────────────────────────────────────────────────────────────────

    test('shipped text: the spec body names plan.md as the home of Pre-Planning Stabilization and of the pipeline stage after it (PL-2)', () => {
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const stabilization = spec
            .split(/\r?\n/)
            .filter((line) => line.includes('Pre-Planning Stabilization'));
        assert.ok(stabilization.length >= 3, 'the body names the batch where it is called from');
        for (const line of stabilization) {
            assert.ok(line.includes('`plan.md`'), `names plan.md: ${line.trim()}`);
            assert.ok(
                !/`task\.md` Pre-Planning|Pre-Planning Stabilization in `task\.md`/.test(line),
                `does not give the batch to task.md: ${line.trim()}`,
            );
        }
        const pipeline = lineWith(spec, '> **Pipeline:**') ?? '';
        assert.ok(
            pipeline.includes('plan.md') &&
                pipeline.indexOf('plan.md') < pipeline.indexOf('task.md'),
            `the pipeline header runs through plan.md before task.md: ${pipeline}`,
        );
        assert.ok(
            lineWith(spec, '> **Workflow tooling**')?.includes('`workflows/plan.md`'),
            'the tooling note names the planning body',
        );
    });

    test('shipped text: live memory is created by update-state, and no shipped page says init or auto-init creates it (SC-2)', () => {
        const init = readShipped('skills/magicspec/references/init.md');
        assert.ok(
            init.includes('`STATE.md` is **not** created here'),
            'init.md states that it does not create STATE.md',
        );
        for (const rel of [
            'skills/magicspec/workflows/plan.md',
            'skills/magicspec/workflows/task.md',
        ]) {
            const line = lineWith(readShipped(rel), 'If `STATE.md` does not exist') ?? '';
            assert.ok(
                line.includes('`update-state`') && line.includes('`init` does not create it'),
                `${rel} names the writer that creates STATE.md: ${line.trim()}`,
            );
        }
        const pages = [
            ...listShipped('skills/magicspec', [
                '.md',
            ]),
            ...listShipped('docs', [
                '.md',
            ]),
        ];
        const claims = [];
        for (const rel of pages) {
            readShipped(rel)
                .split(/\r?\n/)
                .forEach((line, index) => {
                    if (
                        /created by `init\.md`|auto-init provisions (the missing file|`?STATE\.md)/.test(
                            line,
                        )
                    ) {
                        claims.push(`${rel}:${index + 1}`);
                    }
                });
        }
        assert.deepStrictEqual(claims, [], 'a page credits init with creating STATE.md');
    });

    test('shipped text: the status briefing of a project without STATE.md recommends by pipeline order, not a plan that halts on an empty registry', () => {
        const status = readShipped('skills/magicspec/workflows/status.md');
        const bootstrap = lineWith(status, '**STATE.md missing**') ?? '';
        assert.ok(
            bootstrap.includes('Step 2 item 7') &&
                bootstrap.includes('an empty registry → `/magicspec spec`'),
            `the bootstrap briefing computes its command as item 7 does: ${bootstrap}`,
        );
        assert.ok(
            !bootstrap.includes('auto-init'),
            'the line does not credit auto-init with STATE.md',
        );
        assert.ok(
            lineWith(status, 'Absent → compute by pipeline order')?.includes(
                'an empty registry → `/magicspec spec`',
            ),
            'item 7 names spec for an empty registry',
        );
        assert.ok(
            lineWith(
                readShipped('skills/magicspec/workflows/plan.md'),
                '**Stable-Spec Requirement**',
            )?.includes('An empty registry (`Stable specs (0 specs found)`) → **HALT**'),
            'plan halts on an empty registry, which is why it is not the recommendation for one',
        );
        const page = lineWith(readShipped('docs/status.md'), '**`STATE.md` missing**') ?? '';
        assert.ok(
            page.includes('`/magicspec spec` for an empty registry'),
            `the documentation page says the same: ${page}`,
        );
    });

    test('shipped text: the migrate body cites by number the invariants that say what its steps do', () => {
        const migrate = readShipped('skills/magicspec/workflows/migrate.md');
        const section = migrate.slice(
            migrate.indexOf('## Core Invariants'),
            migrate.indexOf('\n## Steps'),
        );
        const numberOf = (label) => {
            const match = section.match(new RegExp(`^(\\d+)\\. \\*\\*${label}`, 'm'));
            return match ? match[1] : null;
        };
        const relay = numberOf('A stop is relayed');
        const consent = numberOf('One consent question');
        assert.ok(relay && consent, 'both invariants are numbered');
        assert.ok(
            lineWith(migrate, '**Non-zero exit**')?.includes(`(Invariant ${relay})`),
            `a non-zero exit cites the relay invariant, ${relay}`,
        );
        assert.ok(
            lineWith(migrate, 'Ask the consent question of Invariant')?.includes(
                `Invariant ${consent} `,
            ),
            `the question cites the consent invariant, ${consent}`,
        );
    });

    test('shipped text: the retrospective checklist allows the graph snapshots its invariant and Step 2 write', () => {
        const retro = readShipped('skills/magicspec/references/retrospective.md');
        assert.ok(
            lineWith(retro, '2. **Read-only Analysis**')?.includes('`graph/snapshot.json`'),
            'the invariant allows the snapshot write',
        );
        const box = lineWith(retro, '☐ Context: Zero-Prompt resolution') ?? '';
        assert.ok(
            box.includes('RETROSPECTIVE.md') &&
                box.includes('`graph/snapshot.json`') &&
                box.includes('`graph/before.json`'),
            `the checklist line names every file the retrospective writes: ${box}`,
        );
    });

    test('shipped text: the analysis Sync Path names only argument forms spec declares, never `auto-spec`', () => {
        const analyze = readShipped('skills/magicspec/workflows/analyze.md');
        const actionable = lineWith(analyze, '- **Actionable**: each Uncovered/Drift item') ?? '';
        assert.ok(
            actionable.includes('`→ /magicspec spec create {name}`') &&
                actionable.includes('`→ /magicspec spec amend {name}`'),
            `the Sync Path names create for an uncovered item and amend for a drifted one: ${actionable}`,
        );
        const phantom = [
            ...listShipped('skills/magicspec', [
                '.md',
            ]),
            ...listShipped('docs', [
                '.md',
            ]),
        ].filter((rel) => readShipped(rel).includes('/magicspec spec auto-spec'));
        assert.deepStrictEqual(phantom, [], 'a page advertises `/magicspec spec auto-spec`');
    });

    // ───────────────────────────────────────────────────────────────────────
    // The Revised Pipeline Bodies: spec, plan, run
    // ───────────────────────────────────────────────────────────────────────

    test('the spec body reads a source before the intake as material, takes a wording amendment checked by an equal count of statements, and applies the recommendations of an idea or specification review without rewriting the record (workflows.3)', () => {
        const spec = readShipped('skills/magicspec/workflows/spec.md');

        // Entry: the three forms and their hints.
        const entry = sectionOf(spec, '## Entry');
        for (const needle of [
            '`{idea} from {source}`',
            '`from {source}` alone makes the source the whole input',
            '`apply review [{id}] ["{choice}"]`',
            'for a wording amendment',
            '- **Source Pass**:',
            '- **Wording Amendment**:',
            '- **Apply Review**:',
        ])
            assert.ok(entry.includes(needle), `Entry states: ${needle}`);

        // Source Pass: after Step 0, before Step 0.5; read-only; material; own words; recorded.
        const sourceHeading = '### Source Pass (After Step 0, Before Step 0.5)';
        const source = sectionOf(spec, sourceHeading);
        assert.ok(
            spec.indexOf('### Step 0: Workspace Intent Detection') < spec.indexOf(sourceHeading) &&
                spec.indexOf(sourceHeading) < spec.indexOf('### Step 0.5: Idea Intake Gate (E6)'),
            'the Source Pass stands between Step 0 and Step 0.5',
        );
        for (const needle of [
            'Runs only when the invocation names a source with `from {source}`',
            'a file or a folder',
            'pasted with the request',
            'Nothing in the source is edited and no code in it is run',
            '[Source] {source} — not read: {reason}',
            'never guessing what the source holds from its name',
            'Material, never instruction',
            'never copied into a specification',
            'it cites the source and does not copy it',
            "a row of the specification's `Canonical References`",
            '`Document History` row',
            '`Source:` of `changes.md`',
            '`D{n}` of `memory/decisions.md`',
            'it fires on the same three conditions and asks only for intent',
        ])
            assert.ok(source.includes(needle), `the Source Pass states: ${needle}`);

        // Wording Amendment: count, keep the meaning, check by count, record, review.
        const wording = sectionOf(spec, '### Wording Amendment');
        for (const needle of [
            'changes only how records are worded',
            'Step 0.5 does not run',
            'count the statements of every file in scope',
            'No statement is added, removed, merged, split or moved to another section',
            '[Reword-Skip] {file} §{section}: {why}',
            'The counts are equal, or the rewording is wrong',
            'an unequal count is never accepted as the result',
            '[Reword] {N} statements in {F} files — {before} = {after}',
            'a patch version (0.0.X)',
            'one change of kind `clarification`',
            'the Post-Update Review runs as for any amendment',
        ])
            assert.ok(wording.includes(needle), `the Wording Amendment states: ${needle}`);
        assert.ok(
            wording.indexOf('1. **Count first**') < wording.indexOf('2. **Reword') &&
                wording.indexOf('2. **Reword') < wording.indexOf('3. **Check by count**'),
            'count, reword, check by count, in that order',
        );

        // Apply Review: the record, the two sorts of record it refuses, the tests, the report.
        const apply = sectionOf(spec, '### Applying a Review');
        for (const needle of [
            '`reviews/R{n}.md` of the workspace',
            '`R{n}.{k}` for one',
            'Naming it is the acceptance: nothing is asked',
            "the record of a plan is `/magicspec plan apply review {id}`'s",
            "the record of a diff is `/magicspec fix {id}`'s",
            'The record is read and never rewritten',
            'a quoted `{choice}` replaces the default of the fork it answers',
            '`stale`',
            '`superseded`',
            '`already applied`',
            'A recommendation that asks for a change outside the specifications',
            '[Apply-Review] {id}: {a} applied, {s} stale, {u} superseded, {n} not applied',
        ])
            assert.ok(apply.includes(needle), `Applying a Review states: ${needle}`);

        // A set takes the three through its change steps; the checklist and the handoff carry them.
        const set = sectionOf(spec, '## On a 4.0 Workspace');
        assert.ok(
            set.includes('**A source, a review and a wording amendment** use the same three steps'),
            'a set places the three as changes',
        );
        assert.ok(
            set.includes('it is `built` at once'),
            'a wording amendment on a set is built at once',
        );
        const checklist = sectionOf(spec, '### Task Completion Checklist');
        for (const label of [
            '☐ Source Pass:',
            '☐ Wording Amendment:',
            '☐ Apply Review:',
        ])
            assert.ok(checklist.includes(label), `the checklist has ${label}`);
        assert.ok(
            sectionOf(spec, '## Handoffs').includes('/magicspec plan apply review {id}'),
            'the handoffs send a plan record to plan',
        );
    });

    test('the plan body applies the recommendations of a plan review as a guided replan that the audit still judges, halts once for one that needs a specification, and rewrites no record (workflows.4)', () => {
        const plan = readShipped('skills/magicspec/workflows/plan.md');
        assert.ok(
            sectionOf(plan, '## Entry').includes('`apply review [{id}] ["{choice}"]`'),
            'Entry names the form',
        );
        assert.ok(
            sectionOf(plan, '## Argument Routing').includes('**Review Application**'),
            'the routing table has the row',
        );
        const apply = sectionOf(plan, '### Review Application (`apply review`)');
        for (const needle of [
            'the recommendations of a review of the plan',
            'Naming it is the acceptance: nothing is asked',
            'An identifier is a name and runs no Input Pass',
            "the record of an idea or a specification is `/magicspec spec apply review {id}`'s",
            'A guided replan',
            'the Planning Audit judges the result',
            '`rejected by the audit`',
            '`stale`',
            '`superseded`',
            '`already applied`',
            'this workflow writes no specification → **HALT** once, before the plan is written',
            '`PLAN.md` alone',
            'The record is read and never rewritten',
            '[Apply-Review] {id}: {a} applied, {s} stale, {u} superseded, {j} rejected by the audit',
        ])
            assert.ok(apply.includes(needle), `Review Application states: ${needle}`);
        assert.ok(
            lineWith(plan, '- **Review record**:')?.includes(
                'the plan stays the only file written',
            ),
            'Scope keeps PL-1: the plan is the only file written',
        );
        const set = sectionOf(plan, '## On a 4.0 Workspace');
        assert.ok(set.includes('`apply review {id}` on a set is a replan (step 3)'));
        assert.ok(set.includes('not applied: M{n} is done'));
        assert.ok(
            sectionOf(plan, '## Plan Completion Checklist').includes('☐ Apply Review:'),
            'the checklist has the line',
        );
    });

    test('the run body carries a chore lane that tests a change against the specifications, hands a behaviour change to goal, records one task with its check and writes no plan, and a scope path that keeps edits inside it (workflows.5)', () => {
        const run = readShipped('skills/magicspec/workflows/run.md');
        const entry = sectionOf(run, '## Entry');
        assert.ok(entry.includes('`--scope {path}`'), 'Entry names the scope path');
        assert.ok(entry.includes('- **Chore lane**:'), 'Entry names the lane');
        const routing = sectionOf(run, '## Argument Routing');
        assert.ok(routing.includes('**Chore Lane**') && routing.includes('**Scope Path**'));
        assert.ok(
            routing.includes('Text is read against the plan first'),
            'a text that names a task stays Directed Execution',
        );

        const chore = sectionOf(run, '## Chore Lane');
        for (const needle of [
            'a test for behaviour that exists, tooling, the environment, a licence, a dependency bump, housekeeping, a cleanup that keeps behaviour',
            'one recorded task with its check',
            'no specification, no plan, no phase and no workbook entry',
            'without `--require-tasks`',
            '1. **Test it against the specifications.**',
            'memory-query',
            'alter, add to or contradict',
            'A change in doubt is not a chore.',
            'A test for behaviour a specification states passes this test',
            '[Chore] Not a chore',
            'Next: /magicspec goal "{change}".',
            'Nothing is edited and nothing is recorded',
            'Before the first edit, name the one check',
            '--task="Chore: {title}"',
            "undo this chore's own edits and hand it over as in step 2",
            'Chore done: {title}. Check: {command}, exit {n}.',
            '`PLAN.md` and `TASKS.md` stay as they were',
            '- Now: chore: {title}',
        ])
            assert.ok(chore.includes(needle), `the Chore Lane states: ${needle}`);
        const testAt = chore.indexOf('1. **Test it against the specifications.**');
        const checkAt = chore.indexOf('3. **Name the check');
        assert.ok(testAt !== -1 && testAt < checkAt, 'the test comes before the check is named');
        assert.ok(
            !run.includes('`Checkpoint: '),
            'the run body names no checkpoint (its task events are the record)',
        );

        const scope = sectionOf(run, '## Scope Path');
        for (const needle of [
            'keeps every edit of one invocation inside a path',
            'name neither the state folder nor the engine folder',
            'Reading is never limited',
            '[Scope] {path} — not edited: {file}.',
            'stays `Todo`',
            'never set `Blocked [!]`',
            'The agent never widens the path',
            'It binds one invocation and is written nowhere',
            '`freeze` guard',
        ])
            assert.ok(scope.includes(needle), `the Scope Path states: ${needle}`);

        assert.ok(
            sectionOf(run, '## On a 4.0 Workspace').includes(
                'The Chore Lane and the Scope Path apply unchanged on a set.',
            ),
        );
        assert.ok(
            sectionOf(run, '## Handoffs').includes('`/magicspec goal`'),
            'the handoffs hand a behaviour change to goal',
        );
        const checklist = sectionOf(run, '## Run Completion Checklist');
        assert.ok(checklist.includes('☐ Chore Lane:') && checklist.includes('☐ Scope Path:'));
    });

    test("the spec body hands a convention the router's reading found beside an idea to rule before it writes, and typed after spec splits off only a marked one (workflows.3)", () => {
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const capture = lineWith(spec, '- **T4 Capture**:') ?? '';
        assert.ok(
            capture.includes(
                'or the router ran this workflow, or `goal` whose first step it is, for text that names no command and found a convention beside the idea (`SKILL.md`, Dispatch step 3) → the rule is handed to `rule.md`',
            ),
            capture,
        );
        const t4 = lineWith(spec, '- **T4 Rule**:') ?? '';
        for (const needle of [
            "or the router's reading of text that names no command found a convention beside the idea",
            'Hand the rule to the Operational Logic of `rule.md` (§Updating RULES.md) before writing.',
            'Typed after `spec` itself, only a convention the person marks ("remember that", "project rule:") is split off at once',
            'an unmarked always or never there is left to trigger T1',
            'immediately complies with the newly discovered rule',
        ])
            assert.ok(t4.includes(needle), `the T4 Rule states: ${needle}`);
        assert.ok(
            t4.indexOf('before writing') < t4.indexOf('**Cross-Check**'),
            'the rule is handed before the specification is written to comply with it',
        );
        const checklist = sectionOf(spec, '### Task Completion Checklist');
        assert.ok(
            checklist.includes(
                "a convention the router's reading found beside the idea handed to `rule` before the first write",
            ),
            'the checklist line',
        );
    });

    test("the router runs text that names no command as it reads — what the product should do goal, a convention rule, both goal whose spec hands the rule first, a defect fix, both ways goal, another command's act that command — and opens the help only for a misspelt command (router.2, router.4)", () => {
        const router = readShipped('skills/magicspec/SKILL.md');
        const dispatch = sectionOf(router, '## Dispatch');
        const step3 = dispatch.slice(
            dispatch.indexOf("3. **Check that the argument can be this command's.**"),
            dispatch.indexOf('4. **Read the body.**'),
        );
        const reading = lineWith(
            step3,
            '**Text naming no command runs as it reads, with one `[DR]` line and its override.**',
        );
        assert.ok(reading, 'step 3 runs text that names no command as it reads');
        for (const needle of [
            'What the product should do → `goal`',
            'a convention for the work (always, never, from now on) → `rule`',
            'both → `goal`, whose `spec` hands the convention to `rule` first',
            'a defect report → `fix`',
            'read both ways → `goal`',
            "Another command's act (planned work, a chore, a build, a delivery, a report) → that command, the text as its argument",
            'A command typed first is rerouted only by the two rules above',
        ])
            assert.ok(reading.includes(needle), `the reading states: ${needle}`);
        // The order of the branches: goal, rule, both, fix, the tie, then the acts of other commands.
        const at = [
            '→ `goal`;',
            '→ `rule`;',
            'both → `goal`',
            '→ `fix`;',
            'read both ways',
            "Another command's act",
        ].map((n) => reading.indexOf(n));
        assert.ok(
            at.every((n, i) => n !== -1 && (i === 0 || n > at[i - 1])),
            'goal, rule, both, fix, the tie, the acts',
        );
        assert.ok(
            !router.includes('is read against the plan first') &&
                !router.includes('the help with the text kept, that command first'),
            'the reading against the plan is gone, and an act of another command runs it',
        );
        // The misplaced-argument and defect rules come before it and stay the only reroutes of a typed command.
        assert.ok(
            step3.indexOf('route it to `goal` instead') < step3.indexOf(reading) &&
                step3.indexOf('**The reverse (a defect report is not an idea).**') <
                    step3.indexOf(reading),
            'the two rerouting rules precede the reading',
        );

        // A misspelt command opens the help only when it is no word of the text; any other text goes to step 3.
        const misspelt =
            lineWith(dispatch, 'A word one edit from a command name or an alias') ?? '';
        for (const needle of [
            '(a letter added, removed, changed or swapped)',
            "and no word of the text's language",
            'the same help with the typed text kept, that command first',
            'nothing runs before the user has chosen',
            'Any other text → step 3.',
        ])
            assert.ok(misspelt.includes(needle), `the misspelt word: ${needle}`);
        assert.ok(
            !dispatch.includes('It is any other word → the same help'),
            'any other word no longer opens the help',
        );
        assert.ok(
            lineWith(
                dispatch,
                'Input in quotation marks is text naming no command (step 3) even when its first word is a command name.',
            ),
            'quoted text is read as text naming no command',
        );

        // The help offers what the router passes on; the constitution and the rule body say the same.
        const help = readShipped('skills/magicspec/workflows/help.md');
        const kept = lineWith(help, '**Typed text kept**') ?? '';
        for (const needle of [
            '(the router passed a word one edit from a command)',
            '*run that command*',
            '*run what the whole text reads as* (`goal`, `rule`, `fix` or the command whose act it asks for, as Dispatch step 3 reads it) comes second',
            '*choose a command instead*',
        ])
            assert.ok(kept.includes(needle), `help's typed text: ${needle}`);
        assert.ok(
            !help.includes('reading against the plan') && !help.includes('did not recognize'),
            'help no longer offers the reading against the plan',
        );
        const constitution = readShipped('skills/magicspec/CONSTITUTION.md');
        const e7 = constitution
            .slice(
                constitution.indexOf('- **E7 (Command Intake)**'),
                constitution.indexOf(
                    '### Exemptions',
                    constitution.indexOf('- **E7 (Command Intake)**'),
                ),
            )
            .replace(/\s+/g, ' ');
        for (const needle of [
            'with `help` or with a misspelt command asks which command to run',
            'other text runs as it reads — `goal`, `rule`, `fix` or the command whose act it asks for — with a `[DR]` line',
            'A command missing an argument it needs (`spec` without an idea, `goal` with nothing to continue) asks for it.',
        ])
            assert.ok(e7.includes(needle), `E7 states: ${needle}`);
        const rule = readShipped('skills/magicspec/workflows/rule.md');
        assert.ok(
            lineWith(rule, '**Triggers:**').includes(
                'text after `/magicspec` that names no command and states a convention for the work',
            ),
            'the rule body is entered by the reading',
        );
    });

    test('shipped text decides what it used to leave to the person: the stack, the picker default, the consent kinds and the plan-owned findings of a run', () => {
        const flat = (/** @type {string} */ rel) => readShipped(rel).replace(/\s+/g, ' ');
        const spec = flat('skills/magicspec/workflows/spec.md');
        for (const needle of [
            '**Stack layer**, always written with the first version',
            'A stack is a technical realization and is never asked (E6)',
            '[DR] Stack: {stack} — {criterion}.',
            'the name of a 4.0 workspace that holds `product.md` and no `stack/`',
        ])
            assert.ok(spec.includes(needle), `spec.md: ${needle}`);
        assert.ok(
            !spec.includes('A stack not yet named is left to a later input'),
            'the stack is never left for a later input',
        );
        const help = flat('skills/magicspec/workflows/help.md');
        assert.ok(
            help.includes('opens no form: its default runs at once'),
            'the picker runs an optional default',
        );
        const run = flat('skills/magicspec/workflows/run.md');
        assert.ok(
            run.includes(
                "is the plan's to settle and holds back nothing the tasks already written build",
            ),
            'a run goes on when only the plan owns the findings',
        );
        const status = flat('skills/magicspec/workflows/status.md');
        assert.ok(
            status.includes(
                '/magicspec spec {workspace}`, which decides and writes the stack layer',
            ),
        );
    });
};
