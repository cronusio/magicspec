// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// TASK PACK (the computed context of one task and who builds it)
// ═══════════════════════════════════════════════════════════════════════════
//
// Every case runs `pack` through the executor in a disposable consumer project that holds the
// fixture set `good` as the workspace `docs`.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { cleanup, hostRecord } = require('./lib/base');
const { simExec } = require('./lib/sim');
const {
    PACK_FILE,
    linesOf,
    makeSetProject,
    rewriteSet,
    writeIn,
    docsFile,
    writeTaskDone,
} = require('./lib/doc-set');

// The first line of every pack: the documents stay out of what the task creates.
const CONTAINMENT =
    'No address or path of these documents is written into anything this task creates outside `.magicspec/`; a component key is written only where the bindings use it as a name.';

module.exports = () => {
    test('document set: pack writes the units of a task in the order of the concept and prints its size against the budget', () => {
        const dir = makeSetProject('good');
        try {
            const r = simExec(dir, [
                'pack',
                'M2.T1',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.match(
                r.stdout,
                /^M2\.T1: pack \d+ \/ 10000 tokens \(5 units, 0 by reference\); done before 0 tokens; file \d+ tokens$/m,
            );
            assert.match(r.stdout, /written to \.magicspec\/\.cache\/packs\/docs\/M2\.T1\.md/);
            const body = fs.readFileSync(path.join(dir, PACK_FILE, 'M2.T1.md'), 'utf8');
            assert.ok(body.startsWith(`${CONTAINMENT}\n\n# Task M2.T1\n`));
            const units = [
                ...body.matchAll(/<!-- unit (\S+)/g),
            ].map((m) => m[1]);
            assert.deepStrictEqual(units, [
                'hello',
                'map:core',
                'hello.1',
                'R1',
                'D1',
            ]);
            assert.ok(body.indexOf('# Context') < body.indexOf('<!-- unit hello -->'));
            assert.ok(!body.includes('# Done before this task'));
        } finally {
            cleanup(dir);
        }
    });

    /**
     * @param {string} dir - The project.
     * @returns {string} The size of the largest computed pack, as the checker reports it.
     */
    const largestPack = (dir) => {
        const checked = simExec(dir, [
            'check-docs',
        ]);
        const largest = /1 tasks, largest pack (\d+) tokens/.exec(checked.stderr);
        assert.ok(largest, checked.stderr);
        return largest[1];
    };

    /**
     * Packs the one task of the `good` set and reads what was written.
     *
     * @param {string} dir - The project.
     * @returns {{ units: string, file: number, body: string }} The printed sizes and the pack.
     */
    const packTask = (dir) => {
        const r = simExec(dir, [
            'pack',
            'M2.T1',
        ]);
        assert.strictEqual(r.status, 0, r.stderr);
        const printed = /pack (\d+) \/ 10000 tokens .* file (\d+) tokens/.exec(r.stdout);
        assert.ok(printed, r.stdout);
        return {
            units: printed[1],
            file: Number(printed[2]),
            body: fs.readFileSync(path.join(dir, PACK_FILE, 'M2.T1.md'), 'utf8'),
        };
    };

    test('document set: every pack opens with the line that keeps the documents out of the product, outside its computed units', () => {
        const dir = makeSetProject('good');
        try {
            const largest = largestPack(dir);
            const { units, file, body } = packTask(dir);
            // The checker measures the computed units alone: the line adds to the file, not to them.
            assert.strictEqual(units, largest);
            assert.ok(file > Number(units));
            assert.deepStrictEqual(body.split('\n').slice(0, 3), [
                CONTAINMENT,
                '',
                '# Task M2.T1',
            ]);
            assert.strictEqual(body.split(CONTAINMENT).length, 2, 'the line is written once');
        } finally {
            cleanup(dir);
        }
    });

    /**
     * Moves the task file of the `good` set under a stack, where a set with a stack layer keeps it.
     *
     * @param {string} dir - The project.
     * @param {string} stack
     */
    const putTasksUnder = (dir, stack) => {
        const ws = path.join(dir, '.magicspec', 'docs');
        const tasks = path.join(ws, 'stack', stack, 'tasks');
        fs.mkdirSync(tasks, {
            recursive: true,
        });
        fs.renameSync(path.join(ws, 'tasks', 'M2.md'), path.join(tasks, 'M2.md'));
    };

    test('document set: a pack ends with the check of its task, once more, outside its computed units', () => {
        const dir = makeSetProject('good');
        try {
            const { body } = packTask(dir);
            const check = /^- Done when:.*$/m.exec(body)?.[0];
            assert.ok(check, 'the task states its check');
            assert.ok(
                body.endsWith(`# The check to pass\n\n${check}\n`),
                'the pack ends with the check',
            );
            assert.strictEqual(
                body.split(check).length,
                3,
                'the line stands in the task and at the end',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a pack carries the tools of its stack after the first line, outside its computed units', () => {
        const dir = makeSetProject('good');
        try {
            putTasksUnder(dir, 'rust');
            const profile = '.magicspec/docs/stack/rust/profile.md';
            const rest = '## Notions\n\n- the rest of the profile\n';
            writeIn(
                dir,
                profile,
                `# Stack: rust\n\n## Tools\n\nRust 1.80 with its test runner.\n\n- a second line\n\n${rest}`,
            );
            const largest = largestPack(dir);
            const withTools = packTask(dir);
            assert.deepStrictEqual(withTools.body.split('\n').slice(0, 9), [
                CONTAINMENT,
                '',
                '# Tools of the stack',
                '',
                'Rust 1.80 with its test runner.',
                '',
                '- a second line',
                '',
                '# Task M2.T1',
            ]);
            assert.ok(!withTools.body.includes('the rest of the profile'));
            assert.strictEqual(withTools.units, largest, 'the tools are no computed unit');
            // A profile without the section gives no section and no line about it.
            writeIn(dir, profile, `# Stack: rust\n\n${rest}`);
            const without = packTask(dir);
            assert.ok(without.body.startsWith(`${CONTAINMENT}\n\n# Task M2.T1\n`));
            assert.ok(!without.body.includes('# Tools of the stack'));
            assert.strictEqual(without.units, withTools.units);
            assert.ok(without.file < withTools.file);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a pack holds the interface of the binding of the component it builds', () => {
        const dir = makeSetProject('good');
        try {
            putTasksUnder(dir, 'rust');
            writeIn(
                dir,
                '.magicspec/docs/stack/rust/bind/hello.md',
                '# hello — binding for rust\n\n## Interface\n\nThe module `hello`, exported at the root of the library.\n\n## Units\n\n### hello.b1 — a unit nothing names\n\n- Defines: unnamed_helper\n- Visibility: internal\n- Realizes: —\n- Accept: compiles\n',
            );
            const { body } = packTask(dir);
            // The preamble of the built component: its behaviour text, then its binding's.
            const preamble = body.split('<!-- unit hello -->')[1].split('<!-- unit ')[0];
            const behaviour = preamble.indexOf('## Contract');
            const binding = preamble.indexOf('exported at the root of the library');
            assert.ok(behaviour >= 0 && binding > behaviour, preamble);
            assert.ok(preamble.includes('## Interface'));
            assert.ok(!body.includes('a unit nothing names'), 'only the preamble comes with it');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a pack holds the neutral rule a listed stack rule realizes, once and after the listed units (doc_set.6)', () => {
        const dir = makeSetProject('good');
        try {
            putTasksUnder(dir, 'rust');
            writeIn(
                dir,
                '.magicspec/docs/rules.md',
                '\n## R2 — One sentence\n\nA note of a release is one sentence.\n\n- Applies to: all\n- From: M1\n- Checked by: review\n- Why: it is read in passing\n\n## R3 — Not asked for\n\nA rule no stack rule of the task realizes.\n\n- Applies to: all\n- From: M1\n- Checked by: review\n- Why: a control\n',
                true,
            );
            writeIn(
                dir,
                '.magicspec/docs/stack/rust/rules.md',
                '# Stack rules: rust\n\n## S1 — Notes\n\nA note goes under Unreleased.\n\n- Applies to: all\n- Checked by: review\n- Realizes: R1, R2\n- Why: one place\n',
            );
            rewriteSet(dir, 'stack/rust/tasks/M2.md', 'R1,', 'R1, S1,');
            const { body } = packTask(dir);
            const units = [
                ...body.matchAll(/<!-- unit (\S+)/g),
            ].map((m) => m[1]);
            assert.ok(units.includes('S1'), units.join(' '));
            assert.strictEqual(
                units.filter((u) => u === 'R1').length,
                1,
                'a listed rule is there once',
            );
            assert.ok(units.indexOf('R2') > units.indexOf('S1'), units.join(' '));
            assert.ok(body.includes('A note of a release is one sentence.'));
            assert.ok(!units.includes('R3'), 'no other neutral rule comes with it');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a pack over the budget is written and says so, and the checker reports the same task', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(
                dir,
                '.magicspec/docs/memory/decisions.md',
                `\n${'filler '.repeat(6000)}\n`,
                true,
            );
            const r = simExec(dir, [
                'pack',
                'M2.T1',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            assert.match(r.stdout, /over the budget by \d+/);
            assert.ok(fs.existsSync(path.join(dir, PACK_FILE, 'M2.T1.md')));
            const check = simExec(dir, [
                'check-docs',
            ]);
            assert.strictEqual(check.status, 1);
            assert.match(check.stdout, /^M2\.T1: computed pack is \d+ tokens, budget 10000$/m);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: --include adds a file as built under Done before this task, and refuses a file outside the project', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(dir, 'src/hello.rs', 'fn main() {}\n');
            const r = simExec(dir, [
                'pack',
                'M2.T1',
                '--include',
                'src/hello.rs',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            const body = fs.readFileSync(path.join(dir, PACK_FILE, 'M2.T1.md'), 'utf8');
            assert.match(
                body,
                /# Done before this task\n\n## As built: `src\/hello\.rs`\n\n```rs\nfn main\(\) \{\}\n```/,
            );
            for (const bad of [
                'nope.rs',
                '../outside.rs',
            ]) {
                const refused = simExec(dir, [
                    'pack',
                    'M2.T1',
                    '--include',
                    bad,
                ]);
                assert.strictEqual(refused.status, 1, bad);
                assert.match(refused.stderr, /--include .*: not a file inside the project/);
            }
        } finally {
            cleanup(dir);
        }
    });

    test('document set: pack names who builds the task, by the setting and by the size the host recorded (doc_set.9)', () => {
        const dir = makeSetProject('good');
        try {
            const { env, write } = hostRecord(dir);
            const builder = (settings = {}, recorded = env) => {
                writeIn(dir, '.magicspec/settings.json', JSON.stringify(settings));
                const r = simExec(
                    dir,
                    [
                        'pack',
                        'M2.T1',
                    ],
                    {
                        env: recorded,
                    },
                );
                assert.strictEqual(r.status, 0, r.stderr);
                const lines = linesOf(r.stdout).filter((l) => l.startsWith('Builder: '));
                assert.strictEqual(lines.length, 1, r.stdout);
                return lines[0];
            };
            const asked = (/** @type {string} */ value) => ({
                run: {
                    builder: value,
                },
            });
            assert.match(builder(), /^Builder: this session — the host records no size/);
            write(200000);
            assert.match(builder(), /^Builder: a subagent — this session holds 200k tokens/);
            assert.match(
                builder(asked('session')),
                /^Builder: this session — the setting run\.builder/,
            );
            assert.match(
                builder({
                    nextSteps: {
                        freshAbove: 0,
                    },
                }),
                /^Builder: this session — the limit nextSteps\.freshAbove is off/,
            );
            write(150000);
            assert.match(
                builder(),
                /^Builder: this session — it holds 150k tokens, within the limit of 150k/,
                'at the limit, not past it',
            );
            assert.match(
                builder(asked('subagent')),
                /^Builder: a subagent — the setting run\.builder/,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: files built before a task take a budget of their own, its own files first, and the rest are named with their size (doc_set.10)', () => {
        const dir = makeSetProject('good');
        try {
            const tokens = (/** @type {number} */ n, /** @type {string} */ mark) =>
                `${mark}\n${'x'.repeat(n * 4 - mark.length - 2)}\n`;
            /** @param {string} id @param {string} after @param {string} creates */
            const task = (id, after, creates) =>
                [
                    '',
                    `## M2.${id} — Step ${id}`,
                    '',
                    '- Goal: one more step',
                    '- Priority: must',
                    `- After: ${after}`,
                    '- Builds: hello',
                    '- Consumes: map:core',
                    '- Context: hello.1',
                    '- Produces: —',
                    `- Creates: ${creates}`,
                    '- Done when: it stands — Observe: unit test',
                    '',
                ].join('\n');
            writeIn(
                dir,
                '.magicspec/docs/tasks/M2.md',
                [
                    task('T2', 'M2.T1', '`src/far.rs`, `src/own.rs`'),
                    task('T3', 'M2.T2', '`src/large.rs`, `src/near.rs`'),
                    task('T4', 'M2.T3', '`src/own.rs` (extends M2.T2)'),
                ].join('\n'),
                true,
            );
            const packed = (/** @type {string[]} */ ...extra) => {
                const r = simExec(dir, [
                    'pack',
                    'M2.T4',
                    ...extra,
                ]);
                assert.strictEqual(r.status, 0, r.stderr);
                return {
                    line: linesOf(r.stdout)[0],
                    body: fs.readFileSync(path.join(dir, PACK_FILE, 'M2.T4.md'), 'utf8'),
                };
            };
            const shown = (/** @type {string} */ body) =>
                [
                    ...body.matchAll(/^## As built: `src\/(\w+)\.rs`$/gm),
                ].map((m) => m[1]);

            for (const [name, size] of /** @type {[string, number][]} */ ([
                [
                    'far',
                    3000,
                ],
                [
                    'own',
                    3000,
                ],
                [
                    'near',
                    3000,
                ],
            ]))
                writeIn(dir, `src/${name}.rs`, tokens(size, name));
            const small = packed();
            assert.deepStrictEqual(
                shown(small.body),
                [
                    'far',
                    'own',
                    'near',
                ],
                'all fit: whole, in the order of the tasks',
            );
            assert.doesNotMatch(small.body, /Built and not shown/);
            assert.doesNotMatch(small.line, /named/);

            writeIn(dir, 'src/large.rs', tokens(30000, 'large'));
            writeIn(dir, 'src/own.rs', tokens(5000, 'own'));
            const grown = packed();
            assert.deepStrictEqual(
                shown(grown.body),
                [
                    'own',
                    'near',
                ],
                'its own file, then the one of the task before it; the far one no longer fits',
            );
            assert.match(
                grown.body,
                /## Built and not shown: read in the project what the task needs\n\n- `src\/far\.rs` \(30\d\d tokens\)\n- `src\/large\.rs` \(300\d\d tokens\)\n/,
            );
            assert.match(grown.line, /\(2 files shown, 2 named\); file \d+ tokens$/);
            assert.ok(Number(/file (\d+) tokens/.exec(grown.line)?.[1]) < 20000, grown.line);

            const added = packed('--include', 'src/large.rs');
            assert.ok(shown(added.body).includes('large'), 'a file the caller adds is shown whole');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a file as built that holds fenced blocks of its own is shown whole, in a fence longer than any run of backticks in it (doc_set.6)', () => {
        const dir = makeSetProject('good');
        try {
            const text =
                '# Guide\n\n```bash\nrun it\n```\n\n````md\nnested\n````\n\n## After the blocks\n';
            writeIn(dir, 'docs/guide.md', text);
            const r = simExec(dir, [
                'pack',
                'M2.T1',
                '--include',
                'docs/guide.md',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            const body = fs.readFileSync(path.join(dir, PACK_FILE, 'M2.T1.md'), 'utf8');
            const shown = `## As built: \`docs/guide.md\`\n\n\`\`\`\`\`md\n${text.trimEnd()}\n\`\`\`\`\`\n`;
            assert.ok(body.includes(shown), body.slice(body.indexOf('## As built')));
        } finally {
            cleanup(dir);
        }
    });

    test('document set: Done before this task holds the files the earlier tasks create, as built', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(
                dir,
                '.magicspec/docs/tasks/M2.md',
                [
                    '',
                    '## M2.T2 — Describe greet',
                    '',
                    '- Goal: describe the greeting',
                    '- Priority: must',
                    '- After: M2.T1',
                    '- Builds: hello',
                    '- Consumes: map:core',
                    '- Context: hello.1',
                    '- Produces: —',
                    '- Creates: docs and its test',
                    '- Done when: the text exists — Observe: unit test',
                    '',
                ].join('\n'),
                true,
            );
            const before = simExec(dir, [
                'pack',
                'M2.T2',
            ]);
            assert.strictEqual(before.status, 0, before.stderr);
            assert.match(before.stdout, /done before 0 tokens/, 'nothing is built yet');
            writeIn(dir, 'src/hello.rs', 'fn main() { println!("hello"); }\n');
            const after = simExec(dir, [
                'pack',
                'M2.T2',
            ]);
            assert.strictEqual(after.status, 0, after.stderr);
            const body = fs.readFileSync(path.join(dir, PACK_FILE, 'M2.T2.md'), 'utf8');
            assert.match(body, /## As built: `src\/hello\.rs`/);
            assert.match(body, /println!\("hello"\)/);
            const first = simExec(dir, [
                'pack',
                'M2.T1',
            ]);
            assert.match(
                first.stdout,
                /done before 0 tokens/,
                'a task sees no file of a later one',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a task of a milestone that revises its component also gets the component as built before it', () => {
        const dir = makeSetProject('good');
        try {
            writeIn(dir, 'src/hello.rs', 'fn main() {}\n');
            writeIn(
                dir,
                '.magicspec/docs/memory/map.md',
                '| map:hello | src/hello.rs | hello.1 |\n',
                true,
            );
            writeIn(
                dir,
                '.magicspec/docs/plan.md',
                [
                    '',
                    '## M3 — Louder greeting',
                    '',
                    '- Priority: should',
                    '- Works after it: the greeting is louder',
                    '- Observed by: a unit test of hello',
                    '- Needs: M2',
                    '- Revises: hello — the greeting is louder',
                    '',
                ].join('\n'),
                true,
            );
            writeIn(
                dir,
                '.magicspec/docs/tasks/M3.md',
                [
                    '# M3 — Louder greeting tasks',
                    '',
                    '## M3.T1 — Make greet louder',
                    '',
                    '- Goal: print the greeting louder',
                    '- Priority: should',
                    '- After: —',
                    '- Builds: hello',
                    '- Consumes: map:core',
                    '- Context: hello.1',
                    '- Produces: —',
                    '- Creates: src/hello.rs and its unit test',
                    '- Done when: the output is loud — Observe: unit test',
                    '',
                ].join('\n'),
            );
            const r = simExec(dir, [
                'pack',
                'M3.T1',
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
            const body = fs.readFileSync(path.join(dir, PACK_FILE, 'M3.T1.md'), 'utf8');
            assert.match(body, /# Done before this task\n\n## As built: `src\/hello\.rs`/);
            const other = simExec(dir, [
                'pack',
                'M2.T1',
            ]);
            assert.match(
                other.stdout,
                /done before 0 tokens/,
                'a milestone that does not revise gets none',
            );
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────
    // A Finished Task Is Not Judged by What Its Units Say Later
    // ───────────────────────────────────────────────────────────────────────

    /** The findings of the document check, its exit code and its summary agreeing with them. */
    const findingsOf = (/** @type {string} */ dir) => {
        const r = simExec(dir, [
            'check-docs',
        ]);
        const lines = linesOf(r.stdout);
        assert.strictEqual(r.status, lines.length ? 1 : 0, r.stdout + r.stderr);
        assert.match(r.stderr, new RegExp(`, ${lines.length} findings$`, 'm'));
        return lines;
    };

    /** Replaces the live state by one that records M1 and the addresses given as done. */
    const recordDone = (/** @type {string} */ dir, /** @type {string[]} */ ...addresses) =>
        writeIn(
            dir,
            '.magicspec/docs/memory/state.md',
            `# State\n\n${[
                'M1',
                ...addresses,
            ]
                .map((address) => `- Done: ${address} — it holds\n`)
                .join('')}`,
        );

    /**
     * The good set with a stack layer: core defines `Greeting`, hello defines `greet` and
     * `greet_twice`, and M2 has one task for each of the two, neither coming after the other.
     */
    const makeTwoTaskSet = () => {
        const dir = makeSetProject('good');
        fs.rmSync(docsFile(dir, 'tasks'), {
            recursive: true,
        });
        const unit = (
            /** @type {string} */ address,
            /** @type {string} */ name,
            /** @type {string} */ realizes,
        ) =>
            `### ${address} — The item\n\n\`${name}\` is public.\n\n- Defines: ${name}\n- Realizes: ${realizes}\n- Accept: compiles\n`;
        const task = (/** @type {number} */ n, /** @type {string} */ context) =>
            `## M2.T${n} — Part ${n}\n\n- Goal: build part ${n}\n- Priority: must\n- After: —\n- Builds: hello\n- Consumes: map:core\n- Context: ${context}\n- Produces: hello.b${n} → users\n- Creates: src/part${n}.rs and its unit test\n- Done when: the output is "hello" — Observe: unit test\n`;
        const files = {
            'bind/core.md': `# core — binding\n\n## Units\n\n${unit('core.b1', 'Greeting', '—')}`,
            'bind/hello.md': `# hello — binding\n\n## Units\n\n${unit('hello.b1', 'greet', 'hello.1')}\n${unit('hello.b2', 'greet_twice', 'hello.1')}`,
            'tasks/M2.md': `# M2 — Greeting tasks\n\n${task(1, 'hello.1, hello.b1, D1')}\n${task(2, 'hello.b2, R1')}`,
        };
        for (const [rel, text] of Object.entries(files))
            writeIn(dir, `.magicspec/docs/stack/rust/${rel}`, text);
        recordDone(dir);
        assert.deepStrictEqual(findingsOf(dir), [], 'the set is clean before a unit changes');
        return dir;
    };

    /** Adds words to the text of a binding unit of hello, as a later revision of it does. */
    const reviseBinding = (
        /** @type {string} */ dir,
        /** @type {string} */ name,
        /** @type {string} */ words,
    ) =>
        rewriteSet(
            dir,
            'stack/rust/bind/hello.md',
            `\`${name}\` is public.`,
            `\`${name}\` is public. ${words}`,
        );

    const LATER_NAME =
        'M2.T1 produces hello.b1, which uses greet_twice of hello.b2, produced only by M2.T2 after it';
    const FOREIGN_NAME =
        'M2.T1 produces hello.b1, which uses Greeting of core.b1, but does not consume it';

    for (const [what, words, expected] of /** @type {[string, string, RegExp][]} */ ([
        [
            'whose pack outgrew the budget',
            'filler '.repeat(6000),
            /^M2\.T1: computed pack is \d+ tokens, budget 10000$/,
        ],
        [
            'whose unit takes a later name',
            'It calls `greet_twice`.',
            new RegExp(`^${LATER_NAME}$`),
        ],
        [
            'whose unit takes a name of another component',
            'It returns `Greeting`.',
            new RegExp(`^${FOREIGN_NAME}$`),
        ],
    ])) {
        test(`document set: a task ${what} is a finding only while it is still to do (doc_set.3)`, () => {
            const dir = makeTwoTaskSet();
            try {
                reviseBinding(dir, 'greet', words);
                const found = findingsOf(dir);
                assert.strictEqual(found.length, 1, found.join('\n'));
                assert.match(found[0], expected);
                recordDone(dir, 'M2.T1');
                assert.deepStrictEqual(findingsOf(dir), [], 'the task is finished');
                recordDone(dir, 'M2');
                assert.deepStrictEqual(findingsOf(dir), [], 'its milestone alone is recorded');
            } finally {
                cleanup(dir);
            }
        });
    }

    test('document set: a finished task beside one still to do takes nothing from the findings of that one (doc_set.3)', () => {
        const dir = makeTwoTaskSet();
        try {
            reviseBinding(
                dir,
                'greet_twice',
                `It calls \`greet\` and returns \`Greeting\`. ${'filler '.repeat(6000)}`,
            );
            recordDone(dir, 'M2.T1');
            const found = findingsOf(dir);
            assert.strictEqual(found.length, 3, found.join('\n'));
            assert.match(found[0], /^M2\.T2: computed pack is \d+ tokens, budget 10000$/);
            // The one producer of the name is finished, and still counts as its producer.
            assert.strictEqual(
                found[1],
                'M2.T2 produces hello.b2, which uses greet of hello.b1, produced only by M2.T1 after it',
            );
            assert.strictEqual(
                found[2],
                'M2.T2 produces hello.b2, which uses Greeting of core.b1, but does not consume it',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: an open question holds back a task still to do and no finished one (doc_set.5)', () => {
        const dir = makeTwoTaskSet();
        try {
            rewriteSet(
                dir,
                'spec/hello.md',
                '- Accept: the output is "hello"',
                '- Accept: the output is "hello"\n- Open: in which language?',
            );
            const question = 'M2.T1: its pack holds hello.1, which has an open question';
            const asked = findingsOf(dir);
            assert.ok(asked.includes(question), asked.join('\n'));
            recordDone(dir, 'M2.T2');
            assert.deepStrictEqual(findingsOf(dir), [
                question,
            ]);
            recordDone(dir, 'M2.T1', 'M2.T2');
            assert.deepStrictEqual(findingsOf(dir), [], 'both tasks are finished');
            recordDone(dir, 'M2');
            assert.deepStrictEqual(findingsOf(dir), [], 'their milestone alone is recorded');
        } finally {
            cleanup(dir);
        }
    });

    test('document set: a finished task builds its revised unit until its milestone is recorded (doc_set.5)', () => {
        const dir = makeSetProject('good');
        try {
            writeTaskDone(dir);
            rewriteSet(
                dir,
                'spec/hello.md',
                '- Accept: the output is "hello"',
                '- Accept: the output is "hello"\n- Rev: 2 — C1\n- Was (rev 1): `greet()` printed "hi".',
            );
            rewriteSet(dir, 'tasks/M2.md', 'hello.1, R1, D1', 'hello.1, C1, R1, D1');
            writeIn(dir, '.magicspec/docs/memory/map.md', '| map:hello | src | hello.1 |\n', true);
            writeIn(
                dir,
                '.magicspec/docs/changes.md',
                '# Changes\n\n## C1 — Greet with hello\n\n- Source: owner\n- Kind: revision\n- Status: placed\n- Affects: hello.1\n- Changes: the greeting\n- Built by: M2\n- Evidence: none found\n- Why: clarity\n',
            );
            assert.deepStrictEqual(findingsOf(dir), []);
            // With the milestone recorded and the map not brought up to date, nobody is left to build it.
            writeIn(dir, '.magicspec/docs/memory/state.md', '- Done: M2 — greets\n', true);
            assert.ok(
                findingsOf(dir).includes(
                    'hello.1 is stale (rev 2; the map has rev 1) and no task still to do builds it',
                ),
            );
        } finally {
            cleanup(dir);
        }
    });
};
