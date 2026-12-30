// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// DOCUMENT SET (the 4.0 workspace: checker, pack and templates)
// ═══════════════════════════════════════════════════════════════════════════
//
// Every case runs the real scripts through the executor in a disposable consumer project that
// holds one fixture set as the workspace `docs`. The fixtures are the documentation lab's four
// sets: `good` reports nothing, and `bad`, `bad3` and `bad4` report the findings of
// `golden.json`, which are the lab checker's own output on them.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { TESTS_DIR, cleanup } = require('./lib/base');
const {
    SIM_SCRIPTS,
    SIM_ENGINE_REL,
    makeSimConsumer,
    simExec,
    treeHashes,
    sameTree,
} = require('./lib/sim');
const {
    FIXTURES,
    PACK_FILE,
    linesOf,
    makeSetProject,
    rewriteSet,
    writeIn,
    docsFile,
    readDocs,
    runGood,
    statusBrief,
    writeTaskDone,
} = require('./lib/doc-set');

const GOLDEN = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'golden.json'), 'utf8'));
/**
 * @param {...string} rows - Rows of `memory/map.md`.
 * @returns {string} The map that holds them.
 */
const mapOf = (...rows) =>
    [
        '# Map',
        '',
        '| Address | Where (path) | API (interface files and manifest) | Provides (addresses) |',
        '| --- | --- | --- | --- |',
        ...rows,
        '',
    ].join('\n');

/**
 * Gives a project a third milestone whose one task builds `hello`, is done and is not recorded.
 *
 * @param {string} dir
 * @param {string} creates - The files the task creates, as its field names them.
 * @param {string[]} files - The files that are there.
 */
function writeMore(dir, creates, files) {
    writeTaskDone(dir);
    rewriteSet(
        dir,
        'plan.md',
        '- Closes: hello',
        '- Closes: hello\n\n## M3 — More greeting\n\n- Priority: must\n- Works after it: more prints\n- Observed by: a unit test of hello\n- Needs: M2\n- Extends: hello — more',
    );
    writeIn(
        dir,
        '.magicspec/docs/tasks/M3.md',
        `# M3 — More greeting tasks\n\n## M3.T1 — More\n\n- Goal: more\n- Priority: must\n- After: —\n- Builds: hello\n- Consumes: —\n- Context: hello.1\n- Produces: —\n- Creates: ${creates}\n- Done when: it prints — Observe: unit test\n`,
    );
    writeIn(
        dir,
        '.magicspec/docs/memory/state.md',
        '# State\n\n- Done: M2 — greets\n- Done: M3.T1 — more\n- Next: none\n',
    );
    for (const rel of files) writeIn(dir, rel, '\n');
}

// The argument every script of one workspace is given.
const HERE = '--workspace={active-workspace}';

// What each body runs and names, and the role it hands the work to.
/** @type {{ body: string, calls: string[], names?: string[], role?: string }[]} */
const BODY_SECTIONS = [
    {
        body: 'spec',
        calls: [
            `check-docs ${HERE}`,
        ],
        role: 'spec-critic',
    },
    {
        body: 'plan',
        calls: [
            `check-docs ${HERE}`,
        ],
        role: 'planner',
    },
    {
        body: 'task',
        calls: [
            `check-docs ${HERE}`,
            `pack {task} ${HERE}`,
        ],
        role: 'planner',
    },
    {
        body: 'run',
        calls: [
            `check-docs ${HERE}`,
            `pack {task} ${HERE}`,
            `mark-built M{n} ${HERE}`,
            `check-log ${HERE}`,
        ],
        role: 'coder',
    },
    {
        body: 'goal',
        calls: [
            `check-prerequisites --json ${HERE}`,
            `update-state ${HERE} --goal-file {path-to-the-json}`,
        ],
        names: [
            '`M{n}..M{m}`',
            '`{N} tasks`',
            '`memory/goal.md`',
            '`--goal-clear`',
            'the command the last finalization named',
        ],
    },
    {
        body: 'fix',
        calls: [
            `check-docs ${HERE}`,
        ],
        names: [
            'a change of kind `fix` in `changes.md`',
            'is `satisfied`',
            'the `Observe` of the task that builds the change',
        ],
        role: 'spec-critic',
    },
    {
        body: 'simulate',
        calls: [
            `check-prerequisites --json ${HERE}`,
        ],
        names: [
            '`simulations/{area}.md`',
            'the scope items of `product.md` and the `Accept` lines',
            '`**Milestone:** M{n}`',
            'handed to `fix`',
        ],
        role: 'simulator-tester',
    },
    {
        body: 'status',
        calls: [
            `status-brief ${HERE}`,
        ],
        names: [
            '`memory/state.md`',
            '`memory/goal.md`',
            'read-only',
        ],
    },
    {
        body: 'rule',
        calls: [
            `check-docs ${HERE}`,
            'export-wiki',
        ],
        names: [
            '**A rule of the set** is the unit `R{n}` of `rules.md`',
            'the unit `R{n}` of `rules.md`',
            '`templates/set/rules.md`',
            'no `From` line: the plan stage writes it',
        ],
        role: 'constitutional-reviewer',
    },
    {
        body: 'sync',
        calls: [
            'sync [{area} | {workspace}] [--dry-run]',
        ],
        names: [
            'the `Next` line of its `memory/state.md`',
        ],
    },
    {
        body: 'help',
        calls: [],
        names: [
            '`help goal`',
            '`M{n}..M{m}`',
        ],
    },
    {
        body: 'analyze',
        calls: [
            `check-docs ${HERE}`,
            `analyze-coverage ${HERE}`,
            `pack {task} ${HERE}`,
            `mark-built M{n} ${HERE}`,
        ],
        names: [
            'The audit writes no document of the set',
            '`map:{key}: {path} is missing`',
            '`references/rules/containment.md` §Reference Rule',
            '`/magicspec analyze first-time` on a workspace with code and no `product.md`',
            'run every `Observe` of its `Done when` against the existing code',
            'never a change of the code',
        ],
        role: 'project-auditor',
    },
];

/** A file of this repository as text. */
const repoText = (/** @type {string[]} */ ...parts) =>
    fs.readFileSync(path.join(TESTS_DIR, '..', ...parts), 'utf8');

module.exports = () => {
    for (const { body, calls, names = [], role } of BODY_SECTIONS) {
        test(`document set: the ${body} body names the scripts of the set${role ? ' and its role' : ''}`, () => {
            const section = repoText('skills', 'magicspec', 'workflows', `${body}.md`);
            for (const call of calls)
                assert.ok(section.includes(`node scripts/executor.js ${call}`), `runs ${call}`);
            for (const name of names) assert.ok(section.includes(name), `names ${name}`);
            if (role) assert.ok(section.includes(`@role:${role}`), `hands the work to ${role}`);
        });
    }

    test('document set: the role cards that read a set end their protocol with their line', () => {
        const cards = {
            planner: [
                "The plan is milestones and the decomposition is tasks: Needs justified, the first milestone observed by running the product, every task's pack within its budget.",
            ],
            coder: [
                "The builder reads its task's pack and the files of the workspace, and nothing of the documents beyond the pack and `memory/map.md`.",
            ],
            'project-auditor': [
                'The audit reads units, the map and the code: the check-docs report, the map compared with the code by analyze-coverage, and the product scanned for the addresses and paths of the set.',
            ],
        };
        for (const [id, [line]] of Object.entries(cards)) {
            const card = repoText('skills', 'magicspec', 'roles', `${id}.md`);
            assert.ok(
                card.includes(`\n\n${line}\n\n## Anti-patterns\n`),
                `the ${id} card ends its protocol with the line`,
            );
        }
    });

    test('document set: the containment rule names the classes of a set, the unconditional and the ones judged by self-containment', () => {
        const rule = repoText('skills', 'magicspec', 'references', 'rules', 'containment.md');
        const section = rule.split('\n### Reference Rule\n')[1]?.split('\nIf design rationale')[0];
        assert.ok(section, 'the section stands in the reference rule');
        const flat = section.replace(/\s+/g, ' ');
        for (const name of [
            'any `.magicspec/…` path',
            '**Always**: a task `M{n}.T{k}`; a binding unit `{key}.b{n}`',
            '`map:{key}`, `term:{word}` and `asset:{path}`',
            '**After the self-containment test**',
            '`R{n}`, `S{n}`, `P{n}`, `X{n}`, `D{n}`, `C{n}` and `M{n}`, a requirement `{key}.{n}`',
            '(`product.md`, `plan.md`, `changes.md`, `rules.md`, `spec/`, `stack/`, `memory/`)',
            '**Never a finding**: a component key written where the bindings use it as a name',
        ])
            assert.ok(flat.includes(name), `names ${name}`);
    });

    test('document set: the builder of the run body is given the pack file and the workspace, nothing else of the documents', () => {
        const run = repoText('skills', 'magicspec', 'workflows', 'run.md');
        assert.ok(
            run.includes(
                'receives the pack file the command names, the workspace and the `- Open:` lines of `memory/state.md` that name the task (the dead ends an earlier attempt recorded) or its milestone, and reads nothing else of the documents;',
            ),
        );
    });

    test('document set: the good fixture has no finding and check-docs exits 0', () => {
        const dir = makeSetProject('good');
        try {
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.deepStrictEqual(linesOf(r.stdout), []);
            assert.match(r.stderr, /13 addresses, 1 tasks, largest pack \d+ tokens, 0 findings/);
        } finally {
            cleanup(dir);
        }
    });

    for (const fixture of [
        'bad',
        'bad3',
        'bad4',
    ]) {
        test(`document set: the ${fixture} fixture gives its recorded findings, verbatim, and exits 1`, () => {
            const dir = makeSetProject(fixture);
            try {
                const r = simExec(dir, [
                    'check-docs',
                ]);
                assert.strictEqual(r.status, 1, r.stderr);
                assert.deepStrictEqual(linesOf(r.stdout), GOLDEN[fixture]);
                assert.match(r.stderr, new RegExp(`${GOLDEN[fixture].length} findings`));
            } finally {
                cleanup(dir);
            }
        });
    }

    test('document set: a scope item observed by a milestone of a higher priority is no finding, one named in a lower is, a requirement no binding unit realizes and a task that extends a file without being after its creator are findings', () => {
        const dir = makeSetProject('bad3');
        try {
            const findings = () =>
                linesOf(
                    simExec(dir, [
                        'check-docs',
                    ]).stdout,
                );
            const p5 = '- P5 In (should): a second greeting → extra';
            rewriteSet(
                dir,
                'product.md',
                p5,
                '- P5 In (should): the greeting in a browser → hello',
            );
            assert.ok(
                !findings().some((l) => l.startsWith('product.md: P5')),
                'a should item that a must milestone closes is observed',
            );
            rewriteSet(
                dir,
                'product.md',
                '- P5 In (should): the greeting in a browser → hello',
                '- P5 In (should): the greeting in a browser → hello; observed in M2',
            );
            assert.ok(
                !findings().some((l) => l.startsWith('product.md: P5')),
                'a should item named under a must milestone is observed',
            );
            rewriteSet(dir, 'product.md', 'hello; observed in M2', 'hello; observed in M3');
            assert.ok(
                findings().includes(
                    'product.md: P5 (should) is observed in M3 (could), a lower priority',
                ),
            );

            const bind = path.join(dir, '.magicspec', 'docs', 'stack', 'rust', 'bind', 'hello.md');
            fs.writeFileSync(
                bind,
                fs.readFileSync(bind, 'utf8').replaceAll('Realizes: hello.1', 'Realizes: —'),
            );
            assert.ok(findings().includes('spec/hello.md: hello.1 is realized by no binding unit'));

            const tasks = path.join(dir, '.magicspec', 'docs', 'stack', 'rust', 'tasks', 'M2.md');
            fs.writeFileSync(
                tasks,
                fs
                    .readFileSync(tasks, 'utf8')
                    .replace('- After: M2.T1', '- After: —')
                    .replace(
                        '- Creates: `greet_twice` in src/hello.rs',
                        '- Creates: `src/hello.rs` (extends M2.T1) and its test',
                    ),
            );
            assert.ok(findings().includes('M2.T2 extends a file of M2.T1 but is not After it'));
        } finally {
            cleanup(dir);
        }
    });

    // A rule names the milestone it applies from only once there is a plan.
    const NO_FROM = (/** @type {string} */ rule) =>
        `rules.md: ${rule} has no From, while plan.md defines milestones`;

    test('document set: an address of a component that ends a sentence is a reference, a version or a file name beside it is none', () => {
        const dir = makeSetProject('good');
        try {
            rewriteSet(
                dir,
                'spec/hello.md',
                '- Accept: the output is "hello"',
                '- Accept: the output is "hello"\n\nAs hello.8 says, and see hello.9.\nNeither hello.7.1 nor hello.6.js is a reference.',
            );
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(r.status, 1, r.stdout + r.stderr);
            assert.deepStrictEqual(linesOf(r.stdout), [
                'spec/hello.md: hello.1 mentions hello.8, which is not defined',
                'spec/hello.md: hello.1 mentions hello.9, which is not defined',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a rule without From is no finding while the plan defines no milestone', () => {
        const dir = makeSetProject('good');
        try {
            rewriteSet(dir, 'rules.md', '- From: M1\n', '');
            fs.writeFileSync(path.join(dir, '.magicspec', 'docs', 'plan.md'), '# Plan\n');
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.ok(
                !r.stdout.includes('From'),
                `no From finding before there is a milestone:\n${r.stdout}`,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a rule without From beside a milestone is one finding per rule', () => {
        const dir = makeSetProject('good');
        try {
            rewriteSet(dir, 'rules.md', '- From: M1\n', '');
            fs.appendFileSync(
                path.join(dir, '.magicspec', 'docs', 'rules.md'),
                '\n## R2 — Write tests\n\nEvery behaviour has a test.\n\n- Applies to: all\n- Checked by: review\n- Why: proof\n',
            );
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(r.status, 1, r.stderr);
            assert.deepStrictEqual(linesOf(r.stdout), [
                NO_FROM('R1'),
                NO_FROM('R2'),
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: an empty library list and a profile with no stack component write "- none"', () => {
        const dir = makeSetProject('good');
        try {
            const stack = path.join(dir, '.magicspec', 'docs', 'stack', 'generic');
            fs.mkdirSync(stack, {
                recursive: true,
            });
            fs.writeFileSync(
                path.join(stack, 'profile.md'),
                '# Stack: generic\n\n## Components\n\n- none\n\n## Vocabulary\n\nzzqword\n',
            );
            const deps = path.join(stack, 'deps.md');
            fs.writeFileSync(deps, '# Libraries: generic\n\n- none\n');
            const empty = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(empty.status, 0, empty.stdout);
            assert.deepStrictEqual(linesOf(empty.stdout), []);
            // A library line in the same file is read: it names a product item that is not there.
            fs.writeFileSync(
                deps,
                '# Libraries: generic\n\n- X1 libfoo 1.0 — realizes P99 — for hello\n',
            );
            const named = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(named.status, 1, named.stderr);
            assert.match(named.stdout, /X1 realizes names P99, which is not defined/);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a stack rule with "Realizes: —" needs no neutral rule', () => {
        const dir = makeSetProject('good');
        try {
            const rules = path.join(dir, '.magicspec', 'docs', 'stack', 'generic', 'rules.md');
            fs.mkdirSync(path.dirname(rules), {
                recursive: true,
            });
            const stackRule = (/** @type {string} */ realizes) =>
                `# Stack rules: generic\n\n## S1 — Header line\n\nEvery source file starts with the header line.\n\n- Applies to: all\n- Checked by: review\n- Realizes: ${realizes}\n- Why: one form everywhere\n`;
            fs.writeFileSync(rules, stackRule('—'));
            const own = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(own.status, 0, own.stdout);
            assert.deepStrictEqual(linesOf(own.stdout), []);
            // The same rule naming a rule that is not there is reported, so the file is read.
            fs.writeFileSync(rules, stackRule('R9'));
            const missing = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(missing.status, 1, missing.stderr);
            assert.match(missing.stdout, /S1 Realizes names R9, which is not defined/);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: --budget sets the budget of the computed units of a pack', () => {
        const dir = makeSetProject('good');
        try {
            const r = simExec(dir, [
                'check-docs',
                '--budget',
                '50',
            ]);
            assert.strictEqual(r.status, 1, r.stderr);
            const lines = linesOf(r.stdout);
            assert.strictEqual(lines.length, 1);
            assert.match(lines[0], /^M\d+\.T\d+: computed pack is \d+ tokens, budget 50$/);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: check-docs reads the workspace the executor resolved', () => {
        const dir = makeSetProject('good');
        try {
            const registry = {
                default: 'docs',
                workspaces: {
                    docs: {},
                    api: {},
                },
            };
            fs.writeFileSync(
                path.join(dir, '.magicspec', 'workspace.json'),
                `${JSON.stringify(registry, null, 2)}\n`,
            );
            fs.mkdirSync(path.join(dir, '.magicspec', 'api'), {
                recursive: true,
            });
            const api = simExec(dir, [
                'check-docs',
                '--workspace',
                'api',
            ]);
            assert.match(api.stderr, /^0 addresses, 0 tasks/, 'the other workspace holds no set');
            const docs = simExec(dir, [
                'check-docs',
                '--workspace=docs',
            ]);
            assert.strictEqual(docs.status, 0, docs.stderr);
            assert.match(docs.stderr, /0 findings/);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: the scripts require nothing outside the skill folder (layer boundary)', () => {
        for (const script of [
            'check-docs.js',
            'pack.js',
            path.join('lib', 'count-tokens.js'),
        ]) {
            const source = fs.readFileSync(path.join(SIM_SCRIPTS, script), 'utf8');
            const specifiers = [
                ...source.matchAll(/require\('([^']+)'\)/g),
            ].map((m) => m[1]);
            for (const specifier of specifiers) {
                assert.ok(
                    specifier.startsWith('node:') || /^\.\.?\/(lib\/)?[\w-]+$/.test(specifier),
                    `${script} requires ${specifier}`,
                );
            }
        }
    });

    test('document set: a stack word matches whole and in any letter case, and a component key never', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(
                dir,
                '.magicspec/docs/stack/rust/profile.md',
                '# Stack: rust\n\n## Vocabulary\n\ncrate, hello\n',
            );
            writeIn(
                dir,
                '.magicspec/docs/spec/hello.md',
                '\nA CRATE holds it; a crates, a supercrate and a crate-like name do not.\n',
                true,
            );
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(r.status, 1, r.stderr);
            assert.deepStrictEqual(
                linesOf(r.stdout).filter((line) => line.includes('stack vocabulary')),
                [
                    'spec/hello.md: stack vocabulary in the neutral layer — crate ×1',
                ],
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: the lines on people and the questions of a product document are read without a finding, and their addresses count (roles.32)', () => {
        const dir = makeSetProject('good');
        try {
            const run = () =>
                simExec(dir, [
                    'check-docs',
                ]);
            const file = path.join(dir, '.magicspec', 'docs', 'product.md');
            const people = [
                '## People',
                '',
                '- P90 Need: a clerk at the end of a day needs the total — assumed: the word of the requester; now: a sheet; smaller: a printed list; better: no typing; not better: for one sale a day',
                '- Assumption: clerks close the day on the same machine — if wrong: the total has to travel; tried by: P1; test: ask three clerks to close a day by hand; stop: none does, then the export goes',
                '- P91 Measure: a day closed without the sheet — today: `unknown`; worked: four of five days; observed by: the clerk, a tally for two weeks; not worse: the time of one sale',
                '',
                '## Questions for people',
                '',
                '- How did you close the last day? — tests: clerks close the day on the same machine; changes the plan: it was done at home',
                '',
            ].join('\n');
            const text = fs.readFileSync(file, 'utf8');
            assert.ok(text.includes('## Components'), 'the fixture has its component table');
            fs.writeFileSync(file, text.replace('## Components', `${people}\n## Components`));
            const r = run();
            assert.strictEqual(r.status, 0, r.stdout);
            fs.writeFileSync(
                file,
                text.replace('## Components', `${people.replace('P91', 'P90')}\n## Components`),
            );
            assert.match(run().stdout, /P90/, 'an address used twice is said');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a component key no address could name is a finding of its row, and a row that declares nothing is none (doc_set.2)', () => {
        const dir = makeSetProject('good');
        try {
            const product = path.join(dir, '.magicspec', 'docs', 'product.md');
            const before = fs.readFileSync(product, 'utf8');
            const row = before.split('\n').find((line) => /^\| hello \|/.test(line));
            assert.ok(row, 'the fixture declares hello');
            fs.writeFileSync(
                product,
                before.replace(
                    row,
                    [
                        row,
                        row.replace('hello', 'say-hello'),
                        row.replace('hello', '`Hello`'),
                        row.replace('hello', '—'),
                    ].join('\n'),
                ),
            );
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(r.status, 1, r.stderr);
            assert.deepStrictEqual(
                linesOf(r.stdout).filter((line) => line.includes('component key')),
                [
                    'product.md: component key "say-hello" cannot be part of an address — small letters, digits and _, a letter first',
                    'product.md: component key "Hello" cannot be part of an address — small letters, digits and _, a letter first',
                ],
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a mark kept in the vocabulary section of a profile is a sentence and adds no stack word', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(
                dir,
                '.magicspec/docs/stack/rust/profile.md',
                '# Stack: rust\n\n## Vocabulary\n\ncrate\n- Assumption: stack rust; printed\n- Assumption (forecast): stack rust; echoed\n',
            );
            writeIn(
                dir,
                '.magicspec/docs/spec/hello.md',
                '\nA hello is printed and echoed by it.\n',
                true,
            );
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.deepStrictEqual(
                linesOf(r.stdout).filter((line) => line.includes('stack vocabulary')),
                [],
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a comment left in a neutral file is one finding for that file, and none in a stack file', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(dir, '.magicspec/docs/spec/hello.md', '\n<!-- one -->\n\n<!-- two -->\n', true);
            // A comment opener written as data is no comment, and a stack file may keep its notes.
            writeIn(dir, '.magicspec/docs/plan.md', '\nThe opener `<!--` is data here.\n', true);
            writeIn(
                dir,
                '.magicspec/docs/stack/rust/profile.md',
                '# Stack: rust\n\n<!-- guidance -->\n',
            );
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(r.status, 1, r.stderr);
            assert.deepStrictEqual(linesOf(r.stdout), [
                'spec/hello.md: a template comment left in a neutral document',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a value shaped like an address is a literal in a code span and a reference when bare', () => {
        const dir = makeSetProject('good');
        try {
            const spec = '.magicspec/docs/spec/hello.md';
            const check = () =>
                simExec(dir, [
                    'check-docs',
                ]);
            writeIn(dir, spec, '\nThe byte `C3`, the road `M1` and ``a `C9` b`` are data.\n', true);
            const literal = check();
            assert.strictEqual(literal.status, 0, literal.stdout);
            assert.deepStrictEqual(linesOf(literal.stdout), []);
            writeIn(dir, spec, '\nThe byte C3 is bare.\n', true);
            const bare = check();
            assert.strictEqual(bare.status, 1, bare.stderr);
            assert.deepStrictEqual(linesOf(bare.stdout), [
                'spec/hello.md: hello.1 mentions C3, which is not defined',
            ]);
            // A component key an Observed by names in backticks is still read.
            rewriteSet(
                dir,
                'plan.md',
                'Observed by: `cargo check` of core',
                'Observed by: `cargo check` of core and `hello`',
            );
            assert.ok(
                linesOf(check().stdout).some((line) =>
                    line.startsWith('plan.md: M1 is observed through hello, closed by M2'),
                ),
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: pack names a task that is not in the set and takes no task as a usage error', () => {
        const dir = makeSetProject('good');
        try {
            const unknown = simExec(dir, [
                'pack',
                'M9.T9',
            ]);
            assert.strictEqual(unknown.status, 1);
            assert.match(unknown.stderr, /\[pack\] Task M9\.T9 not found in docs\./);
            const none = simExec(dir, [
                'pack',
            ]);
            assert.strictEqual(none.status, 1);
            assert.match(none.stderr, /Usage: pack <task>/);
            assert.ok(!fs.existsSync(path.join(dir, PACK_FILE)), 'a failed run writes no pack');
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────
    // the scripts of the pipeline: mark-built, check-log, and the 4.0 branches
    // ───────────────────────────────────────────────────────────────────────

    test('document set: mark-built refuses a milestone with a must or should task that has no Done line, names it, and writes nothing (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            const before = treeHashes(dir);
            const refused = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(refused.status, 1, refused.stdout + refused.stderr);
            assert.match(refused.stderr, /M2 is not built: M2\.T1 has no Done line/);
            assert.ok(
                sameTree(before, treeHashes(dir)),
                'the state, the map and the changes are untouched',
            );
            writeTaskDone(dir);
            const done = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(done.status, 0, done.stderr);
            assert.match(readDocs(dir, 'memory/state.md'), /^- Done: M2 — /m);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built takes a Done line of the milestone edited by hand for its record, as the checker does, and a line of another address for none (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTaskDone(dir);
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — Greet with hello\n\n- Source: owner\n- Kind: revision\n- Status: built\n- Affects: hello.1\n- Changes: the greeting\n- Built by: M2\n- Evidence: none found\n- Why: clarity\n',
            );
            const state = readDocs(dir, 'memory/state.md');
            const recorded = (/** @type {string} */ line) => {
                writeIn(
                    dir,
                    '.magicspec/docs/memory/state.md',
                    state.replace('- Next:', () => `${line}\n- Next:`),
                );
                runGood(dir, 'mark-built', 'M2');
                assert.doesNotMatch(
                    simExec(dir, [
                        'check-docs',
                    ]).stdout,
                    /M2 is not done/,
                    line,
                );
                const before = treeHashes(dir);
                runGood(dir, 'mark-built', 'M2');
                assert.ok(sameTree(before, treeHashes(dir)), 'a second run changes no byte');
                return readDocs(dir, 'memory/state.md').match(/^- Done: M2(?!\.T).*$/gm);
            };
            assert.deepStrictEqual(recorded('- Done: M2: greets'), [
                '- Done: M2: greets',
            ]);
            assert.deepStrictEqual(recorded('- Done: M2-M4 — ran'), [
                '- Done: M2-M4 — ran',
                '- Done: M2 — the greeting prints',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built records a milestone, revisions and changes, and a second run writes nothing', () => {
        const dir = makeSetProject('good');
        try {
            writeTaskDone(dir);
            rewriteSet(
                dir,
                'spec/hello.md',
                '- Accept: the output is "hello"',
                '- Accept: the output is "hello"\n- Rev: 2 — C1\n- Was (rev 1): `greet()` printed "hi".',
            );
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — Greet with hello\n\n- Source: owner\n- Kind: revision\n- Status: placed\n- Affects: hello.1\n- Changes: the greeting\n- Built by: M2\n- Evidence: none found\n- Why: clarity\n',
            );
            const r = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.strictEqual(
                r.stdout.trim(),
                'M2 built: map 1 rows, 1 changes built, 1 Was lines removed',
            );
            assert.match(readDocs(dir, 'memory/state.md'), /^- Done: M2 — the greeting prints$/m);
            assert.match(readDocs(dir, 'memory/map.md'), /^\| map:hello \| src \| hello\.1@2 \|$/m);
            assert.match(readDocs(dir, 'changes.md'), /^- Status: built$/m);
            assert.ok(!readDocs(dir, 'spec/hello.md').includes('- Was (rev 1)'));
            const before = treeHashes(dir);
            assert.strictEqual(
                simExec(dir, [
                    'mark-built',
                    'M2',
                ]).status,
                0,
            );
            assert.ok(sameTree(before, treeHashes(dir)), 'a second run changed the set');
            const unknown = simExec(dir, [
                'mark-built',
                'M9',
            ]);
            assert.strictEqual(unknown.status, 1);
            assert.match(unknown.stderr, /M9 is not a milestone of plan\.md/);
            assert.ok(sameTree(before, treeHashes(dir)), 'an unknown milestone wrote');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built records the revision a placed change leaves unbuilt as the one before it and keeps its Was line, and a Was line holding a dollar sequence is removed without damaging the file (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTaskDone(dir);
            rewriteSet(
                dir,
                'spec/hello.md',
                '- Accept: the output is "hello"',
                '- Accept: the output is "hello"\n- Rev: 2 — C1\n- Was (rev 1): `greet()` printed `^[0-9]$` and then "hi".',
            );
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — Greet with hello\n\n- Source: owner\n- Kind: revision\n- Status: placed\n- Affects: hello.1\n- Changes: the greeting\n- Built by: —\n- Evidence: none found\n- Why: clarity\n',
            );
            const before = readDocs(dir, 'spec/hello.md');
            const r = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.match(readDocs(dir, 'memory/map.md'), /^\| map:hello \| src \| hello\.1 \|$/m);
            assert.strictEqual(
                readDocs(dir, 'spec/hello.md'),
                before,
                'the unit of a change no milestone built keeps its text and its Was line',
            );
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                readDocs(dir, 'changes.md').replace('- Built by: —', '- Built by: M2'),
            );
            const built = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(built.status, 0, built.stderr);
            const after = readDocs(dir, 'spec/hello.md');
            assert.ok(
                !after.includes('- Was (rev 1)'),
                'the Was line of the built revision is gone',
            );
            assert.strictEqual(
                after.split('### hello.1').length,
                before.split('### hello.1').length,
                'nothing of the unit was pasted into itself',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built removes the Open lines of the milestone and of its tasks, keeps those of another, and a second run writes nothing (C7)', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(
                dir,
                '.magicspec/docs/memory/state.md',
                '# State\n\n- Done: M1 — shared types compile\n- Done: M2.T1 — greet prints\n- Open: M2 — the move is not applied; /magicspec migrate --to 4 docs\n- Open: M2.T1 — the wording is unclear\n- Open: M3 — waits for consent\n- Next: none\n',
            );
            const r = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            const state = readDocs(dir, 'memory/state.md');
            assert.match(state, /^- Done: M2 — the greeting prints$/m);
            assert.doesNotMatch(state, /^- Open: M2\b/m, 'the Open lines of M2 and M2.T1 are gone');
            assert.match(
                state,
                /^- Open: M3 — waits for consent$/m,
                'another milestone keeps its line',
            );
            const before = treeHashes(dir);
            simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.ok(sameTree(before, treeHashes(dir)), 'a second run changed the set');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: the map row of mark-built names files once, never the task an extends marker names', () => {
        const dir = makeSetProject('good');
        try {
            writeTaskDone(dir);
            // A second task of the milestone creates the same file: the row lists it once.
            writeIn(
                dir,
                '.magicspec/docs/tasks/M2.md',
                '\n## M2.T2 — Describe greet\n\n- Goal: describe the greeting\n- Priority: could\n- After: M2.T1\n- Builds: hello\n- Consumes: map:core\n- Context: hello.1\n- Produces: —\n- Creates: `src/hello.rs` (extends M2.T1)\n- Done when: the text exists — Observe: unit test\n',
                true,
            );
            rewriteSet(
                dir,
                'tasks/M2.md',
                '- Creates: src/hello.rs',
                '- Creates: `src/hello.rs` (extends M2.T1)',
            );
            writeIn(
                dir,
                '.magicspec/docs/memory/map.md',
                '# Map\n\n| Address | Where (path) | API (interface files and manifest) | Provides (addresses) |\n| --- | --- | --- | --- |\n',
            );
            const r = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.match(
                readDocs(dir, 'memory/map.md'),
                /^\| map:hello \| src \| hello\.rs \| hello\.1 \|$/m,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built names in a new row only files that are there, each found from the path of the row (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTaskDone(dir);
            writeIn(dir, 'src/sum/sum.js', '\n');
            writeIn(dir, 'src/sum/main.js', '\n');
            rewriteSet(
                dir,
                'tasks/M2.md',
                '- Creates: src/hello.rs',
                '- Creates: the format 1.2 reader `src/sum/sum.js`, `main.js`',
            );
            writeIn(dir, '.magicspec/docs/memory/map.md', mapOf());
            runGood(dir, 'mark-built', 'M2');
            assert.strictEqual(
                readDocs(dir, 'memory/map.md'),
                mapOf('| map:hello | src/sum | sum.js, main.js | hello.1 |'),
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built brings the files of a standing row up to date once, with the milestone that builds the component (doc_set.7)', () => {
        /** The row of `hello` after M3, which creates `lib/extra.js`, is recorded over `before`. */
        const rowAfter = (/** @type {string} */ before) => {
            const dir = makeSetProject('good');
            try {
                writeMore(dir, '`lib/extra.js`; `tests/extra.test.js`', [
                    'lib/extra.js',
                    'lib/more.js',
                    'src/extra.js',
                    'tests/extra.test.js',
                    'src/sum/sum.js',
                    'src/sum/main.js',
                ]);
                writeIn(dir, '.magicspec/docs/memory/map.md', mapOf(before));
                runGood(dir, 'mark-built', 'M3');
                const row = readDocs(dir, 'memory/map.md').trimEnd().split('\n').pop();
                fs.rmSync(path.join(dir, 'src/sum/sum.js'));
                const recorded = treeHashes(dir);
                runGood(dir, 'mark-built', 'M3');
                assert.ok(sameTree(recorded, treeHashes(dir)), 'a second run changed the set');
                return row;
            } finally {
                cleanup(dir);
            }
        };
        assert.strictEqual(
            rowAfter(
                '| map:hello | src | `sum/sum.js`, main.js, gone.js, the command line | hello.1 |',
            ),
            '| map:hello | src | `sum/sum.js`, main.js, the command line | hello.1 |',
            'the name of a file that is gone leaves; one without its folder and a word stay',
        );
        assert.strictEqual(
            rowAfter('| map:hello | . | src/sum/sum.js, src/gone.js | hello.1 |'),
            '| map:hello | . | src/sum/sum.js, lib/extra.js | hello.1 |',
            'a row at the root gains the source files the milestone creates',
        );
        const beside = '| map:hello | . | lib/more.js, extra.js | hello.1 |';
        assert.strictEqual(
            rowAfter(beside),
            beside,
            'a name without its folder is the file beside the one before it, so it is not added again',
        );
    });

    test('document set: mark-built gives a row at the root no file that another row names (doc_set.7, rows)', () => {
        const dir = makeSetProject('good');
        try {
            writeMore(dir, '`lib/extra.js`; `CHANGELOG.md`; `docs/guide.md`', [
                'lib/extra.js',
                'CHANGELOG.md',
                'docs/guide.md',
                'src/sum/sum.js',
            ]);
            writeIn(
                dir,
                '.magicspec/docs/memory/map.md',
                mapOf(
                    '| map:hello | . | src/sum/sum.js | hello.1 |',
                    '| map:community | . | CHANGELOG.md | — |',
                    '| map:guides | docs | guide.md | — |',
                ),
            );
            runGood(dir, 'mark-built', 'M3');
            const map = readDocs(dir, 'memory/map.md');
            assert.match(
                map,
                /^\| map:hello \| \. \| src\/sum\/sum\.js, lib\/extra\.js \| hello\.1 \|$/m,
                map,
            );
            const recorded = treeHashes(dir);
            runGood(dir, 'mark-built', 'M3');
            assert.ok(sameTree(recorded, treeHashes(dir)), 'a second run changed the set');
        } finally {
            cleanup(dir);
        }
    });

    /**
     * The row of `hello` once a milestone whose task creates `creates` is recorded; recording it
     * again changes no byte, and over the map as it was before gives the same row.
     *
     * @param {string[]} creates
     * @param {string[]} before - The rows of the map.
     * @returns {string | undefined}
     */
    const helloAfter = (creates, ...before) => {
        const dir = makeSetProject('good');
        try {
            writeMore(dir, creates.map((f) => `\`${f}\``).join('; '), [
                'CHANGELOG.md',
                'src/sum/sum.js',
                ...creates,
            ]);
            writeIn(dir, '.magicspec/docs/memory/map.md', mapOf(...before));
            runGood(dir, 'mark-built', 'M3');
            const recorded = treeHashes(dir);
            runGood(dir, 'mark-built', 'M3');
            assert.ok(sameTree(recorded, treeHashes(dir)), 'a second run changed the set');
            const rowNow = () =>
                readDocs(dir, 'memory/map.md')
                    .split('\n')
                    .find((l) => l.startsWith('| map:hello '));
            const row = rowNow();
            writeIn(dir, '.magicspec/docs/memory/map.md', mapOf(...before));
            runGood(dir, 'mark-built', 'M3');
            assert.strictEqual(rowNow(), row, 'a row lost and written again is another one');
            return row;
        } finally {
            cleanup(dir);
        }
    };

    test('document set: mark-built leaves out of a new row the files another row names, and of its path (doc_set.7, new row)', () => {
        const other = '| map:community | . | CHANGELOG.md | — |';
        assert.strictEqual(
            helloAfter(
                [
                    'src/hello.rs',
                    'CHANGELOG.md',
                ],
                other,
            ),
            '| map:hello | src | hello.rs | hello.1 |',
        );
        assert.strictEqual(
            helloAfter(
                [
                    'src/hello.rs',
                    'tests/hello.test.js',
                    'CHANGELOG.md',
                ],
                other,
            ),
            '| map:hello | src | hello.rs | hello.1 |',
        );
        assert.strictEqual(
            helloAfter(
                [
                    'CHANGELOG.md',
                ],
                other,
            ),
            '| map:hello | . | CHANGELOG.md | hello.1 |',
            'a row that would name nothing names what the task created',
        );
    });

    test('document set: mark-built adds no test to a standing row at the root (doc_set.7, tests)', () => {
        const tests = [
            'tests/hello.test.js',
        ];
        const standing = '| map:hello | . | src/sum/sum.js | hello.1 |';
        assert.strictEqual(helloAfter(tests, standing), standing);
        assert.strictEqual(
            helloAfter(tests),
            '| map:hello | tests | hello.test.js | hello.1 |',
            'a component without a row gets one that names the tests',
        );
    });

    test('document set: check-log passes a change history in order and reports one that goes back', () => {
        const dir = makeSetProject('good');
        const git = (/** @type {string[]} */ ...args) =>
            require('child_process').execFileSync('git', args, {
                cwd: dir,
                stdio: [
                    'ignore',
                    'pipe',
                    'ignore',
                ],
            });
        try {
            const none = simExec(dir, [
                'check-log',
            ]);
            assert.strictEqual(none.status, 0, none.stderr);
            assert.match(none.stdout, /no committed history/);
            git('init', '-q');
            git('config', 'user.email', 'harness@example.invalid');
            git('config', 'user.name', 'harness');
            const commit = (/** @type {string} */ status) => {
                writeIn(
                    dir,
                    '.magicspec/docs/changes.md',
                    `# Changes\n\n## C1 — A change\n\n- Kind: addition\n- Status: ${status}\n- Built by: M2\n`,
                );
                git('add', '-A');
                git('commit', '-q', '-m', status);
            };
            for (const status of [
                'open',
                'placed',
                'built',
            ])
                commit(status);
            const ordered = simExec(dir, [
                'check-log',
            ]);
            assert.strictEqual(ordered.status, 0, ordered.stdout);
            assert.strictEqual(
                ordered.stdout.trim(),
                'check-log: 1 changes, no status out of order',
            );
            commit('placed');
            const back = simExec(dir, [
                'check-log',
            ]);
            assert.strictEqual(back.status, 1, back.stdout);
            assert.strictEqual(back.stdout.trim(), 'changes.md: C1 was built before placed');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: check-prerequisites reports the checker in place of the registry on a 4.0 workspace', () => {
        for (const fixture of [
            'bad',
            'good',
        ]) {
            const dir = makeSetProject(fixture);
            try {
                // No global constitution is written: a set is not required to have one (C4).
                // A registry left beside the set is not read: its Draft row would be a SPEC_STATUS finding.
                writeIn(
                    dir,
                    '.magicspec/docs/INDEX.md',
                    '# Registry\n\n| File | Description | Status | Layer | Version |\n| --- | --- | --- | --- | --- |\n| [a.md](specifications/a.md) | a | Draft | 1 | 0.1.0 |\n',
                );
                const r = simExec(dir, [
                    'check-prerequisites',
                    '--json',
                    '--require-plan',
                    '--require-tasks',
                ]);
                const out = JSON.parse(r.stdout);
                assert.deepStrictEqual(out.missing_required, [], fixture);
                const types = new Set(
                    out.warnings.map((/** @type {{type: string}} */ w) => w.type),
                );
                for (const registry of [
                    'SYNC_GAP',
                    'ORPHANED_SPEC',
                    'SPEC_STATUS',
                ])
                    assert.ok(!types.has(registry), `${fixture}: ${registry}`);
                const docSet = out.warnings.filter(
                    (/** @type {{type: string}} */ w) => w.type === 'DOC_SET',
                );
                assert.deepStrictEqual(
                    docSet.map((/** @type {{message: string}} */ w) => w.message),
                    GOLDEN[fixture] ?? [],
                );
            } finally {
                cleanup(dir);
            }
        }
    });

    test('document set: a DOC_SET warning of the pre-flight names the stage that owns its finding', () => {
        const dir = makeSetProject('good');
        try {
            writeTaskDone(dir);
            rewriteSet(
                dir,
                'spec/hello.md',
                '- Accept: the output is "hello"',
                '- Accept: the output is "hello"\n- Rev: 2 — C1\n- Was (rev 1): `greet()` printed "hi".',
            );
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — Greet with hello\n\n- Source: owner\n- Kind: revision\n- Status: placed\n- Affects: hello.1\n- Changes: the greeting\n- Built by: —\n- Evidence: none found\n- Why: clarity\n',
            );
            const r = simExec(dir, [
                'check-prerequisites',
                '--json',
            ]);
            const docSet = JSON.parse(r.stdout).warnings.filter(
                (/** @type {{type: string}} */ w) => w.type === 'DOC_SET',
            );
            const placed = docSet.filter((/** @type {{message: string}} */ w) =>
                /C1 is placed but names no milestone/.test(w.message),
            );
            assert.strictEqual(placed.length, 1, JSON.stringify(docSet));
            assert.strictEqual(placed[0].fix, '/magicspec plan docs');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: resume-state reads memory/state.md on a 4.0 workspace, and is silent with nothing in flight', () => {
        const dir = makeSetProject('good');
        try {
            const resume = () =>
                simExec(dir, [
                    'resume-state',
                    '--all',
                ]).stdout.trim();
            assert.strictEqual(
                resume(),
                '▶ Resume [docs]: Now M2.T1 · Next M2.T1 · Open 0 — /magicspec resume',
            );
            writeIn(
                dir,
                '.magicspec/docs/memory/state.md',
                '# State\n\n- Done: M1 — shared types compile\n- Next: M2.T1\n- Open: —\n',
            );
            assert.strictEqual(resume(), '');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: finalize writes the next ready task into memory/state.md on a 4.0 workspace', () => {
        const dir = makeSetProject('good');
        try {
            const state = '.magicspec/docs/memory/state.md';
            writeIn(
                dir,
                state,
                '# State\n\n- Now: —\n- Done: M1 — shared types compile\n- Open: —\n',
            );
            const first = simExec(dir, [
                'finalize',
                '--workflow=run',
            ]);
            assert.strictEqual(first.status, 0, first.stderr);
            assert.match(readDocs(dir, 'memory/state.md'), /^- Next: M2\.T1$/m);
            assert.match(first.stdout, /^Next: \/magicspec run docs — /m);
            assert.match(first.stdout, /^\| memory\/state\.md \| updated/m);
            assert.ok(
                !fs.existsSync(docsFile(dir, 'STATE.md')),
                'a 4.0 workspace gets no STATE.md',
            );
            writeIn(dir, state, '- Done: M2.T1 — greet prints\n', true);
            simExec(dir, [
                'finalize',
                '--workflow=run',
            ]);
            assert.match(readDocs(dir, 'memory/state.md'), /^- Next: none$/m);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: finalize names the stage of observation on the milestone whose tasks are written', () => {
        const { nextStep } = require(
            path.join(TESTS_DIR, '..', 'skills', 'magicspec', 'scripts', 'lib', 'doc-set-state.js'),
        );
        // M1 waits for M2, which stands later in the plan with its tasks done: M2 is observed, not M1.
        const set = {
            milestones: [
                {
                    address: 'M1',
                    priority: 'must',
                    needs: [
                        'M2',
                    ],
                },
                {
                    address: 'M2',
                    priority: 'must',
                    needs: [],
                },
            ],
            tasks: [
                {
                    address: 'M2.T1',
                },
            ],
            changes: [],
        };
        assert.strictEqual(
            nextStep(
                set,
                new Set([
                    'M2.T1',
                ]),
                {
                    next: null,
                    hasStack: true,
                    workspace: 'docs',
                },
            ),
            'Run /magicspec run docs to observe M2 and record it built',
        );
    });

    test('document set: finalize names the stage a 4.0 workspace waits for, never the spec command', () => {
        const dir = makeSetProject('good');
        try {
            const step = () => {
                const r = simExec(dir, [
                    'finalize',
                    '--workflow=spec',
                    '--dry-run',
                ]);
                assert.strictEqual(r.status, 0, r.stderr);
                return r.stdout.match(/### Next step\n\n(.*)\n/)?.[1];
            };
            const state = '.magicspec/docs/memory/state.md';
            writeIn(dir, state, '# State\n\n- Done: M1 — shared types compile\n');
            assert.strictEqual(step(), 'Execute M2.T1 via /magicspec run docs');
            // A placed change waits for its milestone before any task runs.
            const change = (/** @type {string} */ builtBy) =>
                writeIn(
                    dir,
                    '.magicspec/docs/changes.md',
                    `# Changes\n\n## C1 — A change\n\n- Kind: revision\n- Status: placed\n- Affects: hello.1\n- Built by: ${builtBy}\n`,
                );
            change('—');
            assert.strictEqual(
                step(),
                'Run /magicspec plan docs to add the milestones of the placed changes',
            );
            // Its milestone, once written, waits for tasks.
            writeIn(
                dir,
                '.magicspec/docs/plan.md',
                '\n## M3 — The change\n\n- Priority: must\n- Needs: M2\n- Revises: hello — the greeting\n',
                true,
            );
            change('M3');
            assert.strictEqual(step(), 'Run /magicspec task docs to write the tasks of M3');
            fs.rmSync(docsFile(dir, 'changes.md'));
            writeIn(dir, state, '- Done: M2.T1 — greet prints\n', true);
            // M3 needs M2, which is not observed: the task stage selects nothing, M2 is observed first.
            assert.strictEqual(step(), 'Run /magicspec run docs to observe M2 and record it built');
            // Of two milestones without tasks whose Needs are done, the one of higher priority, though later in the plan.
            writeIn(
                dir,
                '.magicspec/docs/plan.md',
                '\n## M4 — An extra\n\n- Priority: could\n- Needs: M1\n\n## M5 — A must\n\n- Priority: must\n- Needs: M1\n',
                true,
            );
            assert.strictEqual(step(), 'Run /magicspec task docs to write the tasks of M5');
            writeIn(dir, state, '- Done: M4 — extra\n- Done: M5 — must\n', true);
            writeIn(dir, state, '- Done: M3 — changed\n', true);
            assert.strictEqual(step(), 'Run /magicspec run docs to observe M2 and record it built');
            writeIn(dir, state, '- Done: M2 — the greeting prints\n', true);
            assert.strictEqual(step(), 'All milestones are done — nothing pending');
            // A scenario step that still reads failed while the change that repairs it is built: the scenarios run again.
            writeIn(
                dir,
                '.magicspec/docs/simulations/greet.md',
                '# Greet\n\n## S-1: Greet\n\n**Steps:**\n\n1. Greet → expect: hello\n\n**Last run:** 2026-12-09 · v1.0.0\n\n- Step 1: fail · live — observed: bye\n',
            );
            assert.strictEqual(step(), 'All milestones are done — nothing pending');
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — The greeting\n\n- Source: scenario S-1, step 1\n- Kind: fix\n- Status: built\n- Affects: hello.1\n- Built by: M2\n',
            );
            assert.strictEqual(
                step(),
                'Run /magicspec simulate docs to run the scenarios of the repairs again',
            );
            fs.rmSync(docsFile(dir, 'changes.md'));
            fs.rmSync(docsFile(dir, 'simulations/greet.md'));
            // No milestone: the plan is next once the stack layer exists.
            writeIn(dir, '.magicspec/docs/plan.md', '# Plan\n');
            assert.strictEqual(step(), 'Run /magicspec spec docs to write the stack layer');
            writeIn(dir, '.magicspec/docs/stack/rust/profile.md', '# Profile\n');
            assert.strictEqual(step(), 'Run /magicspec plan docs to write the milestones');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: status-brief names the step finalization names for the same state, and writes nothing', () => {
        const dir = makeSetProject('good');
        try {
            const finalized = () => {
                const r = simExec(dir, [
                    'finalize',
                    '--workflow=run',
                    '--workspace=docs',
                    '--dry-run',
                ]);
                assert.strictEqual(r.status, 0, r.stderr);
                return r.stdout.match(/### Next step\n\n(.*)\n/)?.[1];
            };
            const same = () => {
                const before = treeHashes(dir);
                const out = statusBrief(dir);
                assert.ok(sameTree(before, treeHashes(dir)), 'the briefing wrote');
                assert.ok(out.includes(`\nNext: ${finalized()}\n`), out);
                return out;
            };
            const state = '.magicspec/docs/memory/state.md';
            const out = same();
            assert.deepStrictEqual(
                linesOf(out)
                    .map(
                        (l) =>
                            /^(Workspace|Now|Progress|Blockers|Decisions|Engine|Next):/.exec(
                                l,
                            )?.[1],
                    )
                    .filter(Boolean),
                [
                    'Workspace',
                    'Now',
                    'Next',
                    'Progress',
                    'Blockers',
                    'Decisions',
                    'Engine',
                    'Next',
                ],
                'the sections print in their fixed order',
            );
            assert.match(out, /^Progress: 1 of 2 milestones done$/m);
            assert.match(out, /^- D1 — Use standard output$/m);
            assert.match(out, /\nNext: Execute M2\.T1 via \/magicspec run docs\n/);
            writeIn(
                dir,
                state,
                '# State\n\n- Done: M1 — shared types compile\n- Done: M2.T1 — greet prints\n',
            );
            assert.match(
                same(),
                /\nNext: Run \/magicspec run docs to observe M2 and record it built\n/,
            );
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — A change\n\n- Kind: revision\n- Status: placed\n- Affects: hello.1\n- Built by: —\n',
            );
            assert.match(same(), /\nNext: Run \/magicspec plan docs to add the milestones/);
            fs.rmSync(path.join(dir, '.magicspec', 'docs', 'changes.md'));
            // A note in the owner's words is the next step, verbatim; a goal still open outranks it.
            writeIn(dir, state, '- Next: wait for the vendor key\n', true);
            assert.match(statusBrief(dir), /\nNext: wait for the vendor key\n/);
            writeIn(
                dir,
                '.magicspec/docs/memory/goal.md',
                '# Goal\n\n- **Goal:** ship it\n- [open] it ships — the release exists\n',
            );
            const goal = statusBrief(dir);
            assert.match(goal, /^Goal: "ship it" — 0 met, 1 open, 0 blocked$/m);
            assert.match(goal, /\nNext: Run \/magicspec goal docs to continue the goal\n/);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: status-brief prints Now: none or Next: none for a line the live state does not hold, the Now line first (session.9, C139)', () => {
        const dir = makeSetProject('good');
        try {
            const state = '.magicspec/docs/memory/state.md';
            /** The lines of the position that the live state gives, and the last line. */
            const read = () => {
                const lines = linesOf(statusBrief(dir).trimEnd());
                const position = lines.slice(
                    1,
                    lines.findIndex((l) => l.startsWith('Progress:')),
                );
                return {
                    position: position.filter((l) => /^(Now|Next):/.test(l)),
                    last: lines.at(-1),
                };
            };
            const computed = () => {
                const r = simExec(dir, [
                    'finalize',
                    '--workflow=run',
                    '--workspace=docs',
                    '--dry-run',
                ]);
                assert.strictEqual(r.status, 0, r.stderr);
                return `Next: ${r.stdout.match(/### Next step\n\n(.*)\n/)?.[1]}`;
            };

            writeIn(dir, state, '# State\n\n- Next: waiting for the design review\n');
            assert.deepStrictEqual(read(), {
                position: [
                    'Now: none',
                    'Next: waiting for the design review',
                ],
                last: 'Next: waiting for the design review',
            });

            for (const absent of [
                () => writeIn(dir, state, '# State\n\n- Done: M1 — shared types compile\n'),
                () => fs.rmSync(path.join(dir, state)),
            ]) {
                absent();
                assert.deepStrictEqual(read(), {
                    position: [
                        'Now: none',
                        'Next: none',
                    ],
                    last: computed(),
                });
            }

            writeIn(dir, state, '# State\n\n- Next: M2.T1\n- Now: M2.T1\n');
            assert.deepStrictEqual(read().position, [
                'Now: M2.T1',
                'Next: M2.T1',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: status-brief prints the sections whose source it cannot read as unavailable and the others in full', () => {
        const dir = makeSetProject('good');
        try {
            // The decisions file is read by its own section and by the document set the progress,
            // the blockers and the next step are computed from.
            const decisions = path.join(dir, '.magicspec', 'docs', 'memory', 'decisions.md');
            fs.rmSync(decisions);
            fs.mkdirSync(decisions);
            const out = statusBrief(dir);
            for (const section of [
                'Progress',
                'Blockers',
                'Decisions',
                'Next',
            ])
                assert.match(out, new RegExp(`^${section}: unavailable \\(.+\\)$`, 'm'));
            for (const line of [
                'Workspace: docs',
                'Now: M2.T1',
                'Engine: ',
            ])
                assert.ok(out.includes(line), `${line} is missing:\n${out}`);
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────
    // the remaining subcommands on a 4.0 workspace
    // ───────────────────────────────────────────────────────────────────────

    test('document set: build-spec-graph makes a node of every unit and an edge of every reference', () => {
        const dir = makeSetProject('good');
        try {
            // An address written in a text, and in no field, is a reference too.
            writeIn(dir, '.magicspec/docs/spec/hello.md', 'It greets as R1 says.\n', true);
            const graph = JSON.parse(runGood(dir, 'build-spec-graph', '--json'));
            const unit = graph.nodes.find((n) => n.id === 'unit:docs:hello.1');
            assert.deepStrictEqual(
                [
                    unit?.type,
                    unit?.label,
                    unit?.form,
                    unit?.layer,
                ],
                [
                    'unit',
                    'hello.1',
                    'requirement',
                    'neutral',
                ],
            );
            const edge = (
                /** @type {string} */ relation,
                /** @type {string} */ from,
                /** @type {string} */ to,
            ) => graph.edges.some((e) => e.relation === relation && e.from === from && e.to === to);
            assert.ok(edge('contains', 'ws:docs', 'unit:docs:hello.1'));
            assert.ok(edge('references', 'unit:docs:M2.T1', 'unit:docs:hello.1'), 'a field');
            assert.ok(edge('references', 'unit:docs:hello.1', 'unit:docs:R1'), 'a mention');
            assert.strictEqual(graph.analysis.summary.units, 13);
            assert.match(runGood(dir, 'build-spec-graph'), /^ {2}Units +13$/m);

            // The coverage of a set is the share of its scope's files that a map row holds.
            writeIn(dir, 'stray.js', 'module.exports = 1;\n');
            const covered = JSON.parse(runGood(dir, 'build-spec-graph', '--json')).analysis.coverage
                .docs;
            assert.ok(covered.unmapped.includes('stray.js'), JSON.stringify(covered));
            assert.strictEqual(
                covered.total_scope - covered.files_covered,
                covered.unmapped.length,
            );
            assert.match(
                runGood(dir, 'build-spec-graph'),
                /^ {2}docs: [\d.]+% \(\d+ of \d+ files\)$/m,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: export-wiki writes an article for every document of the set', () => {
        const dir = makeSetProject('good');
        try {
            const out = runGood(dir, 'export-wiki');
            assert.match(out, /1 workspaces · 7 documents · 13 units · 1 index/);
            const page = (/** @type {string} */ name) =>
                fs.readFileSync(path.join(dir, '.magicspec', '.graph', 'wiki', name), 'utf8');
            assert.match(page('index.md'), /\[\[workspace__docs\|docs\]\] — 7 documents/);
            assert.match(
                page('workspace__docs.md'),
                /\[\[doc__docs__spec-hello\|spec\/hello\.md\]\] — 1 unit$/m,
            );
            const hello = page('doc__docs__spec-hello.md');
            assert.match(hello, /^## hello\.1$/m);
            assert.match(hello, /^- Referenced by: .*\[\[doc__docs__tasks-M2\|M2\.T1\]\]/m);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: memory-query cites a unit of the set by its address, with its kind', () => {
        const dir = makeSetProject('good');
        try {
            const spec = runGood(dir, 'memory-query', 'hello', '--kind', 'spec');
            assert.match(spec, /spec\/hello\.md:\d+-\d+ › ## Requirements › ### hello\.1 — Greets/);
            const plan = runGood(dir, 'memory-query', 'greeting', '--kind', 'plan');
            assert.match(plan, /plan\.md:\d+-\d+ › ## M2 — Greeting {3}\(plan,/);
            const state = runGood(dir, 'memory-query', 'shared types', '--kind', 'state');
            assert.match(state, /memory\/state\.md/);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: analyze-coverage counts the requirements a task observes', () => {
        const dir = makeSetProject('good');
        try {
            // The map of the fixture names one file; with it present the map holds the scope.
            writeIn(dir, 'src/core.rs', '// core\n');
            const held = ', 0 map path(s) missing, 0 file(s) with no map row';
            assert.strictEqual(
                runGood(dir, 'analyze-coverage').trim(),
                `1 of 1 requirements covered${held}`,
            );
            writeIn(
                dir,
                '.magicspec/docs/spec/hello.md',
                '\n### hello.2 — Silent\n\nNo other line is printed.\n\n- Accept: one line\n\n### hello.3 — Loose\n\nIt is fast.\n',
                true,
            );
            assert.strictEqual(
                runGood(dir, 'analyze-coverage').trim(),
                `hello.2: unobserved\nhello.3: unchecked\n1 of 3 requirements covered${held}`,
            );
            const { summary } = JSON.parse(runGood(dir, 'analyze-coverage', '--json'));
            assert.deepStrictEqual(summary, {
                total: 3,
                covered: 1,
                unobserved: 1,
                unchecked: 1,
            });
        } finally {
            cleanup(dir);
        }
    });

    test('document set: analyze-coverage reports a removed file that a row names and a new file beside a row at the root (audit.2)', () => {
        const dir = makeSetProject('good');
        try {
            for (const rel of [
                'package.json',
                'src/sum/sum.js',
                'src/sum/main.js',
                'src/usage/usage.js',
            ])
                writeIn(dir, rel, '\n');
            const setMap = (/** @type {string[]} */ ...rows) =>
                writeIn(dir, '.magicspec/docs/memory/map.md', mapOf(...rows));
            const compared = () => JSON.parse(runGood(dir, 'analyze-coverage', '--json')).map;
            const root = '| map:core | . | src/sum/sum.js, src/sum/main.js, package.json | — |';
            const usage = '| map:hello | src | usage/usage.js, main.js, the help text | hello.1 |';
            setMap(root, usage);
            writeIn(dir, 'src/sum/more.js', '\n');
            writeIn(dir, 'biome.json', '\n');
            assert.deepStrictEqual(
                compared(),
                {
                    total: 6,
                    missing: [],
                    unmapped: [],
                },
                'a name without its folder is found, and the root row holds the folders of its files',
            );

            fs.rmSync(path.join(dir, 'src/usage/usage.js'));
            writeIn(dir, 'lib/round.js', '\n');
            assert.strictEqual(
                runGood(dir, 'analyze-coverage').trim(),
                [
                    'map:hello: src/usage/usage.js is missing',
                    'lib/round.js: no map row',
                    '1 of 1 requirements covered, 1 map path(s) missing, 1 file(s) with no map row',
                ].join('\n'),
            );
            assert.deepStrictEqual(
                JSON.parse(runGood(dir, 'build-spec-graph', '--json')).analysis.coverage.docs
                    .unmapped,
                [
                    'lib/round.js',
                ],
                'the graph counts by the same rows',
            );

            // A bare name is the file beside the one before it, and one that fits several holds none.
            writeIn(dir, 'docs/main.js', '\n');
            writeIn(dir, 'docs/sum.js', '\n');
            setMap('| map:core | . | src/sum/sum.js, main.js | — |');
            assert.deepStrictEqual(compared().unmapped, [
                'biome.json',
                'docs/main.js',
                'docs/sum.js',
                'lib/round.js',
                'package.json',
            ]);
            setMap('| map:core | . | sum.js | — |');
            const several = compared();
            assert.deepStrictEqual(several.missing, []);
            assert.strictEqual(several.unmapped.length, several.total);

            // A row whose path is gone is one finding, and a root row that names nothing holds none.
            setMap('| map:core | . | — | — |', '| map:hello | gone | a.js, b.js | hello.1 |');
            const bare = compared();
            assert.deepStrictEqual(bare.missing, [
                {
                    address: 'map:hello',
                    path: 'gone',
                },
            ]);
            assert.strictEqual(bare.unmapped.length, bare.total);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: analyze-coverage compares the map with the files of the scope', () => {
        const dir = makeSetProject('good');
        try {
            const report = () => runGood(dir, 'analyze-coverage').trim();
            const summary = (/** @type {number} */ missing, /** @type {number} */ unmapped) =>
                `1 of 1 requirements covered, ${missing} map path(s) missing, ${unmapped} file(s) with no map row`;
            const drop = (/** @type {string} */ rel) => fs.rmSync(path.join(dir, rel));
            assert.strictEqual(report(), `map:core: src/core.rs is missing\n${summary(1, 0)}`);
            writeIn(dir, 'src/core.rs', '// core\n');
            assert.strictEqual(report(), summary(0, 0));
            drop('src/core.rs');
            writeIn(dir, 'src/extra.rs', '// extra\n');
            assert.strictEqual(
                report(),
                `map:core: src/core.rs is missing\nsrc/extra.rs: no map row\n${summary(1, 1)}`,
            );
            const json = JSON.parse(runGood(dir, 'analyze-coverage', '--json'));
            assert.deepStrictEqual(json.map, {
                total: 1,
                missing: [
                    {
                        address: 'map:core',
                        path: 'src/core.rs',
                    },
                ],
                unmapped: [
                    'src/extra.rs',
                ],
            });
            drop('src/extra.rs');
            writeIn(dir, 'src/core.rs', '// core\n');

            // What the engine, a host or .gitignore holds is no file of the product.
            writeIn(dir, '.gitignore', 'ignored/\n');
            writeIn(dir, 'ignored/a.rs', '\n');
            writeIn(dir, '.claude/settings.json', '{}\n');
            writeIn(dir, '.qwen/x.md', '\n');
            assert.strictEqual(report(), `.gitignore: no map row\n${summary(0, 1)}`);
            drop('.gitignore');
            drop('ignored/a.rs');

            // A row's folder holds every file under it; a row with no path names none.
            writeIn(
                dir,
                '.magicspec/docs/memory/map.md',
                '# Map\n\n| Address | Where (path) | API | Provides |\n| --- | --- | --- | --- |\n| map:core | `src/` | core.rs | — |\n| map:hello | — | — | — |\n',
            );
            writeIn(dir, 'src/deep/more.rs', '\n');
            writeIn(dir, 'other/y.rs', '\n');
            assert.strictEqual(report(), `other/y.rs: no map row\n${summary(0, 1)}`);
            // A test file and the project's changelog need no row of their own.
            writeIn(dir, 'test/y.test.js', '\n');
            writeIn(dir, 'CHANGELOG.md', '\n');
            assert.strictEqual(report(), `other/y.rs: no map row\n${summary(0, 1)}`);

            // A scope narrows the files, and a set with no map is not compared.
            const registry = path.join(dir, '.magicspec', 'workspace.json');
            fs.writeFileSync(
                registry,
                JSON.stringify({
                    default: 'docs',
                    workspaces: {
                        docs: {
                            format: '4',
                            scope: [
                                'src',
                            ],
                        },
                    },
                }),
            );
            assert.strictEqual(report(), summary(0, 0));
            fs.rmSync(docsFile(dir, 'memory/map.md'));
            assert.strictEqual(report(), '1 of 1 requirements covered');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: sync recomputes the Next line and names the stage of every finding', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(
                dir,
                '.magicspec/docs/memory/state.md',
                '# State\n\n- Done: M1 — shared types compile\n- Next: none\n',
            );
            rewriteSet(dir, 'tasks/M2.md', ' and its unit test', '');
            rewriteSet(
                dir,
                'plan.md',
                '- Priority: must\n- Works after it: the greeting',
                '- Priority: urgent\n- Works after it: the greeting',
            );
            writeIn(dir, '.magicspec/docs/spec/hello.md', '- Open: how loud?\n', true);
            const preview = runGood(dir, 'sync', 'state', '--dry-run');
            assert.match(
                preview,
                /would write state: .*state\.md — Next line recomputed \(M2\.T1\)/,
            );
            assert.match(preview, /M2\.T1: Creates names no tests → \/magicspec task$/m);
            assert.match(preview, /plan\.md: M2 Priority is urgent → \/magicspec plan$/m);
            assert.match(preview, /which has an open question → \/magicspec spec$/m);
            assert.match(readDocs(dir, 'memory/state.md'), /^- Next: none$/m);
            runGood(dir, 'sync', 'state');
            assert.match(readDocs(dir, 'memory/state.md'), /^- Next: M2\.T1$/m);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: sync names the step finalization names when an Open line holds the only task left', () => {
        const dir = makeSetProject('good');
        try {
            const open = '- Open: M2.T1 — the vendor key; /magicspec ship commit docs';
            writeIn(
                dir,
                '.magicspec/docs/memory/state.md',
                `# State\n\n- Done: M1 — shared types compile\n- Next: M2.T1\n${open}\n`,
            );
            const out = runGood(dir, 'sync', 'state');
            const state = readDocs(dir, 'memory/state.md');
            assert.match(state, /^- Next: none$/m, 'a held task is not the next one');
            assert.ok(state.includes(open), 'sync answers no Open line');

            const run = simExec(dir, [
                'finalize',
                '--workflow=run',
                '--workspace=docs',
                '--dry-run',
            ]).stdout;
            const finalized = run.match(/### Next step\n\n(.*)\n/)?.[1];
            assert.ok(finalized?.includes('/magicspec ship commit docs'), finalized);
            const handoff = /^Next: .*$/m.exec(run)?.[0];
            assert.ok(handoff && out.includes(`\n${handoff}\n`), `${handoff} not in ${out}`);
            assert.ok(statusBrief(dir).includes(`\nNext: ${finalized}\n`), 'the briefing agrees');

            const before = treeHashes(dir);
            runGood(dir, 'sync', 'state');
            assert.ok(sameTree(before, treeHashes(dir)), 'a second run wrote');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: sync, the finalization and the briefing send a workspace with no product document to its first version', () => {
        const dir = makeSetProject('good');
        try {
            for (const name of fs.readdirSync(docsFile(dir, '.'))) {
                fs.rmSync(docsFile(dir, name), {
                    recursive: true,
                });
            }
            writeIn(dir, '.magicspec/docs/memory/state.md', '# State\n\n- Next: none\n');
            const run = () =>
                simExec(dir, [
                    'finalize',
                    '--workflow=run',
                    '--workspace=docs',
                    '--dry-run',
                ]).stdout;
            const first = run();
            const step = first.match(/### Next step\n\n(.*)\n/)?.[1];
            assert.strictEqual(step, 'Run /magicspec spec docs to write the first version');
            assert.ok(statusBrief(dir).includes(`\nNext: ${step}\n`), 'the briefing agrees');
            const handoff = /^Next: .*$/m.exec(first)?.[0];
            const out = runGood(dir, 'sync', 'state');
            assert.ok(handoff && out.includes(`\n${handoff}\n`), `${handoff} not in ${out}`);

            writeIn(dir, '.magicspec/docs/product.md', '# Product\n');
            assert.strictEqual(
                run().match(/### Next step\n\n(.*)\n/)?.[1],
                'Run /magicspec spec docs to write the stack layer',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: generate-context summarizes the components and milestones of a set', () => {
        const dir = makeSetProject('good');
        try {
            runGood(dir, 'generate-context');
            const context = readDocs(dir, 'CONTEXT.md');
            const planned = [
                ...readDocs(dir, 'plan.md').matchAll(/^## (M\d+) — /gm),
            ].map((m) => m[1]);
            assert.ok(planned.length > 0, 'fixture precondition: the plan has milestones');
            for (const milestone of planned) {
                assert.match(
                    context,
                    new RegExp(`^- ${milestone} — .+ \\((done|not done)\\)$`, 'm'),
                );
            }
            const components = fs.readdirSync(docsFile(dir, 'spec')).sort();
            assert.ok(components.length > 0, 'fixture precondition: the set has components');
            for (const file of components) {
                const title = /^# (.+)$/m.exec(readDocs(dir, `spec/${file}`))?.[1];
                assert.ok(context.includes(`\n- ${title}\n`), `the component of ${file} is listed`);
            }
        } finally {
            cleanup(dir);
        }
    });

    test('document set: update-state records the goal of a workspace in memory/goal.md, resume-state reads it, and a refused goal writes nothing', () => {
        const dir = makeSetProject('good');
        try {
            const goal = {
                phase: 2,
                phaseTo: 3,
                criteria: [
                    {
                        state: 'open',
                        text: 'M2..M3 are done',
                        check: 'the Done lines',
                    },
                ],
            };
            writeIn(dir, 'goal.json', JSON.stringify(goal));
            writeIn(dir, 'refused.json', '{"phase": 2, "unknown": true}');
            const state = () => readDocs(dir, 'memory/state.md');
            const recorded = state();
            const write = (/** @type {string[]} */ ...args) =>
                runGood(dir, 'update-state', ...args)
                    .trim()
                    .split('\n');
            const resume = () => runGood(dir, 'resume-state', '--all').trim();

            const refused = simExec(dir, [
                'update-state',
                '--goal-file=refused.json',
            ]);
            assert.strictEqual(refused.status, 1, refused.stdout);
            assert.match(refused.stderr, /the goal was refused — Unknown goal field 'unknown'/);
            assert.strictEqual(refused.stdout.trim(), '');
            assert.ok(!fs.existsSync(docsFile(dir, 'memory/goal.md')));
            assert.deepStrictEqual(write('--goal-clear'), [
                '[update-state] memory/goal.md absent; nothing removed',
            ]);

            assert.deepStrictEqual(write('--goal-file=goal.json'), [
                '[update-state] memory/goal.md written',
            ]);
            const file = readDocs(dir, 'memory/goal.md');
            // A file of its own opens with a top-level heading, as the other memory files do.
            assert.match(file, /^# Goal\n\n<!-- Written by update-state only;/);
            assert.match(file, /^- \*\*Target phase:\*\* 2\.\.3$/m);
            assert.ok(file.endsWith('- [open] M2..M3 are done — the Done lines\n'));
            const named = 'goal M2..M3 — 0 met, 1 open, 0 blocked';
            const resumed = `▶ Resume [docs]: Now M2.T1 · Next M2.T1 · Open 0; ${named} — /magicspec resume`;
            assert.strictEqual(resume(), resumed);
            const json = JSON.parse(runGood(dir, 'resume-state', '--all', '--json'));
            assert.strictEqual(json.workspaces[0].goal.scope, 'M2..M3');

            // With no task being built the goal's command is the step, state file or not.
            writeIn(dir, '.magicspec/docs/memory/state.md', '# State\n\n- Next: M2.T1\n');
            assert.strictEqual(
                resume(),
                `▶ Resume [docs]: ${named}. Next: /magicspec goal — /magicspec resume`,
            );
            writeIn(dir, '.magicspec/docs/memory/state.md', '- Open: a question\n', true);
            assert.strictEqual(
                resume(),
                `▶ Resume [docs]: Open 1; ${named}. Next: /magicspec goal — /magicspec resume`,
            );
            fs.rmSync(docsFile(dir, 'memory/state.md'));
            assert.strictEqual(
                resume(),
                `▶ Resume [docs]: ${named}. Next: /magicspec goal — /magicspec resume`,
            );
            writeIn(dir, '.magicspec/docs/memory/state.md', recorded);

            // A goal whose criteria are all met is finished: a session start does not announce it.
            const metGoal = {
                ...goal,
                criteria: [
                    {
                        state: 'met',
                        text: 'M2..M3 are done',
                        check: 'the Done lines',
                    },
                ],
            };
            writeIn(dir, 'met.json', JSON.stringify(metGoal));
            write('--goal-file=met.json');
            assert.ok(!resume().includes('goal M2..M3'), resume());
            write('--goal-file=goal.json');

            // A field of live memory is no option: nothing is written.
            const field = simExec(dir, [
                'update-state',
                '--next-action=x',
            ]);
            assert.strictEqual(field.status, 1, field.stdout);
            assert.match(field.stderr, /Unknown option '--next-action'/);
            assert.deepStrictEqual(write('--goal-clear'), [
                '[update-state] memory/goal.md removed',
            ]);
            assert.ok(!fs.existsSync(docsFile(dir, 'memory/goal.md')));
            assert.strictEqual(state(), recorded);
            assert.ok(!fs.existsSync(docsFile(dir, 'STATE.md')));
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────
    // templates: the thirteen files a writer starts from, and the neutral writing table
    // ───────────────────────────────────────────────────────────────────────

    // The one file of the folder that is guidance for a writer and not a template of a document.
    const NEUTRAL_TABLE = 'neutral-writing.md';

    // Where each template goes in a workspace, and the field lines the checker reads from it.
    /** @type {Record<string, [string, string[]]>} */
    const TEMPLATE_PLACES = {
        'product.md': [
            'product.md',
            [],
        ],
        'rules.md': [
            'rules.md',
            [
                'Applies to',
                'From',
                'Checked by',
                'Why',
            ],
        ],
        'plan.md': [
            'plan.md',
            [
                'Priority',
                'Works after it',
                'Observed by',
                'Needs',
                'Observed after',
                'Integrates',
                'Extends',
                'Revises',
                'Closes',
            ],
        ],
        'spec.md': [
            'spec/demo.md',
            [
                'Accept',
            ],
        ],
        'profile.md': [
            'stack/generic/profile.md',
            [],
        ],
        'stack-rules.md': [
            'stack/generic/rules.md',
            [
                'Applies to',
                'Checked by',
                'Realizes',
                'Why',
            ],
        ],
        'deps.md': [
            'stack/generic/deps.md',
            [],
        ],
        'bind.md': [
            'stack/generic/bind/demo.md',
            [
                'Defines',
                'Visibility',
                'Realizes',
                'Accept',
            ],
        ],
        'tasks.md': [
            'stack/generic/tasks/M1.md',
            [
                'Goal',
                'Priority',
                'After',
                'Builds',
                'Consumes',
                'Context',
                'Produces',
                'Creates',
                'Done when',
            ],
        ],
        'state.md': [
            'memory/state.md',
            [
                'Now',
                'Done',
                'Next',
                'Open',
            ],
        ],
        'decisions.md': [
            'memory/decisions.md',
            [
                'Layer',
                'Why',
                'Rejected',
                'Affects',
                'Moves to',
            ],
        ],
        'map.md': [
            'memory/map.md',
            [],
        ],
        'changes.md': [
            'changes.md',
            [
                'Source',
                'Kind',
                'Status',
                'Affects',
                'Changes',
                'Built by',
                'Evidence',
                'Why',
            ],
        ],
    };

    test('document set: the templates hold every field line the checker reads and parse once their placeholders are filled', () => {
        const dir = makeSimConsumer();
        try {
            const templates = path.join(dir, ...SIM_ENGINE_REL.split('/'), 'templates', 'set');
            assert.deepStrictEqual(
                fs.readdirSync(templates).sort(),
                [
                    ...Object.keys(TEMPLATE_PLACES),
                    NEUTRAL_TABLE,
                ].sort(),
                'the thirteen templates of the set and the neutral writing table, and no other file',
            );
            writeIn(
                dir,
                '.magicspec/workspace.json',
                '{"default":"docs","workspaces":{"docs":{"format":"4"}}}\n',
            );
            for (const [name, [place, fields]] of Object.entries(TEMPLATE_PLACES)) {
                const text = fs.readFileSync(path.join(templates, name), 'utf8');
                for (const field of fields) {
                    assert.match(
                        text,
                        new RegExp(`^(- )?${field}: `, 'm'),
                        `${name} has a ${field} line`,
                    );
                }
                const filled = text
                    .replace(/\{n\}/g, '1')
                    .replace(/\{k\}/g, '1')
                    .replace(/\{key\}/g, 'demo')
                    .replace(/\{stack\}/g, 'generic')
                    .replace(/\{word\}/g, 'thing')
                    .replace(/\{name\}/g, 'Demo');
                writeIn(dir, path.join('.magicspec', 'docs', place), filled);
            }
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.ok(r.status === 0 || r.status === 1, r.stderr);
            const summary = /(\d+) addresses, (\d+) tasks/.exec(r.stderr);
            assert.ok(summary, `the checker ran to its summary line: ${r.stderr}`);
            assert.ok(
                Number(summary[1]) >= 12,
                `the units of the templates were read: ${summary[0]}`,
            );
            assert.strictEqual(summary[2], '1', 'the task template gave one task');
            assert.ok(
                !/does not belong here|: missing/.test(r.stdout),
                `the templates and the parser agree on the files and headings:\n${r.stdout}`,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: the shipped neutral writing table has a header, a separator, nineteen rows and the review paragraphs', () => {
        const shipped = fs.readFileSync(
            path.join(SIM_SCRIPTS, '..', 'templates', 'set', NEUTRAL_TABLE),
            'utf8',
        );
        const lines = shipped.split('\n').map((line) => line.trimEnd());
        assert.strictEqual(
            lines.filter((line) => line.startsWith('|')).length,
            21,
            'a header, a separator and nineteen rows',
        );
        assert.ok(
            lines.some((line) => line && !line.startsWith('#') && !line.startsWith('|')),
            'the paragraphs that introduce the table and describe the review',
        );
    });

    test('document set: clean-cache lists the task packs among the rebuildable caches and removes them', () => {
        const dir = makeSetProject('good');
        try {
            assert.strictEqual(
                simExec(dir, [
                    'pack',
                    'M2.T1',
                ]).status,
                0,
            );
            const listed = simExec(dir, [
                'clean-cache',
                '--dry-run',
            ]);
            assert.strictEqual(listed.status, 0, listed.stderr);
            assert.match(listed.stdout, /\.magicspec\/\.cache\/packs\/ {2}\(1 file, /);
            assert.ok(
                fs.existsSync(path.join(dir, PACK_FILE, 'M2.T1.md')),
                'a dry run removes nothing',
            );
            const removed = simExec(dir, [
                'clean-cache',
            ]);
            assert.strictEqual(removed.status, 0, removed.stderr);
            assert.match(removed.stdout, /Removed:\n {2}\.magicspec\/\.cache\/packs\//);
            assert.ok(!fs.existsSync(path.join(dir, '.magicspec', '.cache', 'packs')));
        } finally {
            cleanup(dir);
        }
    });

    /**
     * Writes into the set `good` a change and a milestone line that name a review.
     *
     * @param {string} dir - The project.
     * @param {string} source - The words of the Source line of the change.
     * @param {string} why - The Why line of the change.
     * @param {string} milestone - What the milestone says of its reason.
     */
    const nameReview = (dir, source, why, milestone) => {
        writeIn(
            dir,
            path.join('.magicspec', 'docs', 'changes.md'),
            [
                '# Changes',
                '',
                '## C1 — Greet on request',
                '',
                `- Source: ${source}`,
                '- Kind: revision',
                '- Status: satisfied',
                '- Affects: hello.1',
                '- Changes: —',
                '- Built by: —',
                '- Evidence: none found',
                `- Why: ${why}`,
                '',
            ].join('\n'),
        );
        const plan = path.join(dir, '.magicspec', 'docs', 'plan.md');
        const held = fs.readFileSync(plan, 'utf8').replace(/\n- Why: .*/, '');
        fs.writeFileSync(plan, held);
        rewriteSet(dir, 'plan.md', '- Closes: core', `- Closes: core\n- Why: ${milestone}`);
    };

    test('the identifier of a review record is read as no rule on the Source line of a change and in a milestone (doc_set.2, review)', () => {
        for (const id of [
            'R3',
            'R3.2',
            'R3.F1',
        ]) {
            const dir = makeSetProject('good');
            try {
                nameReview(dir, `finding F1 of review ${id}`, 'asked', `the review ${id} asked`);
                const without = simExec(dir, [
                    'check-docs',
                ]);
                assert.deepStrictEqual(
                    linesOf(without.stdout).sort(),
                    [
                        'changes.md: C1 mentions R3, which is not defined',
                        'plan.md: M1 mentions R3, which is not defined',
                    ],
                    id,
                );
                writeIn(dir, path.join('.magicspec', 'docs', 'reviews', 'R3.md'), '# R3\n');
                const held = simExec(dir, [
                    'check-docs',
                ]);
                assert.strictEqual(held.status, 0, `${id}: ${held.stdout}${held.stderr}`);
            } finally {
                cleanup(dir);
            }
        }
    });

    test('a bare number in another line of a change is still a rule, and the two longer forms never are where the record is (doc_set.2, review)', () => {
        const dir = makeSetProject('good');
        try {
            nameReview(dir, 'a request', 'as R3 says, see R3.2', 'asked');
            writeIn(dir, path.join('.magicspec', 'docs', 'reviews', 'R3.md'), '# R3\n');
            const r = simExec(dir, [
                'check-docs',
            ]);
            assert.deepStrictEqual(linesOf(r.stdout), [
                'changes.md: C1 mentions R3, which is not defined',
            ]);
            writeIn(dir, path.join('.magicspec', 'docs', 'reviews', 'R1.md'), '# R1\n');
            const { loadDocSet } = require(
                path.join(dir, ...SIM_ENGINE_REL.split('/'), 'scripts', 'check-docs.js'),
            );
            const set = loadDocSet(path.join(dir, '.magicspec', 'docs'));
            const refs = (/** @type {string} */ text, /** @type {string} */ address) =>
                set.inlineRefs(text, address);
            assert.deepStrictEqual(refs('- Source: review R1.F1 and R1', 'C1'), []);
            assert.deepStrictEqual(refs('see R1.2 and R1.F1.', 'hello.1'), []);
            assert.deepStrictEqual(refs('- Why: the rule R1', 'C1'), [
                'R1',
            ]);
            assert.deepStrictEqual(refs('- Why: the rule R1', 'M1'), [
                'R1',
            ]);
        } finally {
            cleanup(dir);
        }
    });

    test('the graph holds no reference from a change to a rule that only shares its number with a review (graph.2, review)', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(dir, path.join('.magicspec', 'docs', 'reviews', 'R1.md'), '# R1\n');
            const toRule = () =>
                JSON.parse(runGood(dir, 'build-spec-graph', '--json')).edges.some(
                    (/** @type {{relation: string, from: string, to: string}} */ e) =>
                        e.relation === 'references' &&
                        e.from === 'unit:docs:C1' &&
                        e.to === 'unit:docs:R1',
                );
            nameReview(dir, 'finding R1.F1 of review R1', 'asked', 'asked');
            assert.strictEqual(toRule(), false);
            nameReview(dir, 'a request', 'as the rule R1 says', 'asked');
            assert.strictEqual(toRule(), true, 'a rule named in another line stays a reference');
        } finally {
            cleanup(dir);
        }
    });
};
