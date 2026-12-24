// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// CHANGE MILESTONES (a change that several milestones build)
// ═══════════════════════════════════════════════════════════════════════════
//
// What `mark-built` records while a change is built in parts: the status of the change, the
// revision the map holds for each of its units, and the `Was` line of a unit still to build.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { cleanup } = require('./lib/base');
const { simExec, SIM_ENGINE_REL } = require('./lib/sim');
const { runHeld, ALWAYS } = require('./lib/held');
const {
    makeSetProject,
    rewriteSet,
    writeIn,
    docsFile,
    readDocs,
    writeTaskDone,
} = require('./lib/doc-set');

module.exports = () => {
    /**
     * The good set with a change that two milestones build: M2 builds `hello.1` and M3, whose one
     * task is still to do, builds `hello.2`; the map records both units at their first revision.
     */
    const writeTwoMilestoneChange = (/** @type {string} */ dir) => {
        writeTaskDone(dir);
        rewriteSet(
            dir,
            'spec/hello.md',
            '- Accept: the output is "hello"',
            '- Accept: the output is "hello"\n- Rev: 2 — C1\n- Was (rev 1): `greet()` printed "hi".\n\n### hello.2 — Greets twice\n\n`greet_twice()` prints "hello" twice.\n\n- Accept: the output is "hellohello"\n- Rev: 2 — C1\n- Was (rev 1): `greet_twice()` printed "hihi".',
        );
        rewriteSet(
            dir,
            'plan.md',
            '- Closes: hello',
            '- Closes: hello\n\n## M3 — Greeting twice\n\n- Priority: must\n- Works after it: the second greeting prints\n- Observed by: a unit test of hello reads both outputs\n- Needs: M2\n- Revises: hello',
        );
        writeIn(
            dir,
            '.magicspec/docs/tasks/M3.md',
            '# M3 — Greeting twice tasks\n\n## M3.T1 — Implement greet_twice\n\n- Goal: print the greeting twice\n- Priority: must\n- After: M2.T1\n- Builds: hello\n- Consumes: map:core\n- Context: hello.2, C1\n- Produces: `greet_twice()` → users\n- Creates: src/twice.rs\n- Done when: the output is "hellohello" — Observe: unit test\n',
        );
        writeIn(
            dir,
            '.magicspec/docs/memory/map.md',
            '# Map\n\n| Address | Where (path) | Provides (requirement addresses) |\n| --- | --- | --- |\n| map:core | src/core.rs | — |\n| map:hello | src | hello.1, hello.2 |\n',
        );
        writeIn(
            dir,
            '.magicspec/docs/changes.md',
            '# Changes\n\n## C1 — Greet with hello\n\n- Source: owner\n- Kind: revision\n- Status: placed\n- Affects: hello.1, hello.2\n- Changes: both greetings\n- Built by: M2, M3\n- Evidence: none found\n- Why: clarity\n',
        );
    };

    test('document set: mark-built sets a change to built only with the last milestone under its Built by (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            const first = simExec(dir, [
                'mark-built',
                'M2',
            ]);
            assert.strictEqual(first.status, 0, first.stderr);
            assert.match(first.stdout, /, 0 changes built, /);
            assert.match(readDocs(dir, 'changes.md'), /^- Status: placed$/m);
            assert.doesNotMatch(
                simExec(dir, [
                    'check-docs',
                ]).stdout,
                /C1 is built, but/,
                'the document check reports no change built early',
            );
            writeIn(
                dir,
                '.magicspec/docs/memory/state.md',
                `${readDocs(dir, 'memory/state.md').trimEnd()}\n- Done: M3.T1 — greet_twice prints\n`,
            );
            const last = simExec(dir, [
                'mark-built',
                'M3',
            ]);
            assert.strictEqual(last.status, 0, last.stderr);
            assert.match(last.stdout, /, 1 changes built, /);
            assert.match(readDocs(dir, 'changes.md'), /^- Status: built$/m);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built keeps the built revision and the Was line of a unit that a later milestone of the same change builds (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            assert.strictEqual(
                simExec(dir, [
                    'mark-built',
                    'M2',
                ]).status,
                0,
            );
            assert.match(
                readDocs(dir, 'memory/map.md'),
                /^\| map:hello \| src \| hello\.1@2, hello\.2 \|$/m,
                'the map records the revision M2 built and not the one M3 will build',
            );
            const spec = readDocs(dir, 'spec/hello.md');
            assert.ok(!spec.includes('printed "hi".'), 'the Was line of the built unit is gone');
            assert.ok(spec.includes('printed "hihi".'), 'the unit still to build keeps its line');
            writeIn(
                dir,
                '.magicspec/docs/memory/state.md',
                `${readDocs(dir, 'memory/state.md').trimEnd()}\n- Done: M3.T1 — greet_twice prints\n`,
            );
            assert.strictEqual(
                simExec(dir, [
                    'mark-built',
                    'M3',
                ]).status,
                0,
            );
            assert.match(
                readDocs(dir, 'memory/map.md'),
                /^\| map:hello \| src \| hello\.1@2, hello\.2@2 \|$/m,
            );
            assert.ok(!readDocs(dir, 'spec/hello.md').includes('- Was (rev 1)'));
        } finally {
            cleanup(dir);
        }
    });

    /** Records milestones in the order given, each with a Done line for its task first. */
    const recordInOrder = (/** @type {string} */ dir, /** @type {string[]} */ milestones) => {
        for (const m of milestones) {
            const state = readDocs(dir, 'memory/state.md');
            if (!state.includes(`- Done: ${m}.T1 `))
                writeIn(
                    dir,
                    '.magicspec/docs/memory/state.md',
                    `${state.trimEnd()}\n- Done: ${m}.T1 — built\n`,
                );
            const r = simExec(dir, [
                'mark-built',
                m,
            ]);
            assert.strictEqual(r.status, 0, r.stderr);
        }
    };

    /** Places C2, which revises `hello.1` once more and which M4 builds. */
    const placeSecondChange = (/** @type {string} */ dir) => {
        rewriteSet(dir, 'spec/hello.md', '- Rev: 2 — C1', '- Rev: 3 — C2');
        rewriteSet(
            dir,
            'plan.md',
            '## M3 — Greeting twice',
            '## M4 — Politer greeting\n\n- Priority: must\n- Works after it: the greeting is polite\n- Observed by: a unit test of hello\n- Needs: M2\n- Revises: hello\n\n## M3 — Greeting twice',
        );
        writeIn(
            dir,
            '.magicspec/docs/tasks/M4.md',
            readDocs(dir, 'tasks/M3.md')
                .replaceAll('M3', 'M4')
                .replace('hello.2, C1', 'hello.1, C2'),
        );
        writeIn(
            dir,
            '.magicspec/docs/changes.md',
            `${readDocs(dir, 'changes.md')}\n## C2 — Greet politely\n\n- Source: owner\n- Kind: revision\n- Status: placed\n- Affects: hello.1\n- Changes: the greeting\n- Built by: M4\n- Evidence: none found\n- Why: manners\n`,
        );
    };

    test('document set: mark-built records the revision of a later change on a unit that a partly built change also names (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            recordInOrder(dir, [
                'M2',
            ]);
            placeSecondChange(dir);
            rewriteSet(
                dir,
                'spec/hello.md',
                '- Rev: 3 — C2',
                '- Rev: 3 — C2\n- Was (rev 2): `greet()` printed "hey".',
            );
            recordInOrder(dir, [
                'M4',
            ]);
            assert.match(
                readDocs(dir, 'memory/map.md'),
                /^\| map:hello \| src \| hello\.1@3, hello\.2 \|$/m,
            );
            assert.ok(!readDocs(dir, 'spec/hello.md').includes('printed "hey".'));
            assert.deepStrictEqual(
                [
                    ...readDocs(dir, 'changes.md').matchAll(/^- Status: (\w+)$/gm),
                ].map((m) => m[1]),
                [
                    'placed',
                    'built',
                ],
            );
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built of a later change recorded first leaves a unit to the earlier change whose task still builds it (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            placeSecondChange(dir);
            recordInOrder(dir, [
                'M4',
            ]);
            assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@2, hello\.2(?!@)/);
            assert.ok(
                readDocs(dir, 'spec/hello.md').includes('printed "hi".'),
                'the task of the earlier change still reads the Was line',
            );
            recordInOrder(dir, [
                'M2',
            ]);
            assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@3, hello\.2(?!@)/);
            recordInOrder(dir, [
                'M3',
            ]);
            assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@3, hello\.2@2/);
            assert.ok(!readDocs(dir, 'spec/hello.md').includes('- Was (rev'));
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built leaves a unit no task lists to the later milestone whose tasks are not written yet (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            fs.rmSync(docsFile(dir, 'tasks/M3.md'));
            rewriteSet(dir, 'changes.md', '- Affects: hello.1, hello.2', '- Affects: hello');
            recordInOrder(dir, [
                'M2',
            ]);
            assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@2, hello\.2(?!@)/);
            assert.ok(readDocs(dir, 'spec/hello.md').includes('printed "hihi".'));
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built never takes back a recorded revision when a new change names the component of the unit (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            recordInOrder(dir, [
                'M2',
            ]);
            placeSecondChange(dir);
            rewriteSet(dir, 'spec/hello.md', '- Rev: 3 — C2', '- Rev: 2 — C1');
            rewriteSet(dir, 'changes.md', '- Affects: hello.1\n', '- Affects: hello\n');
            recordInOrder(dir, [
                'M3',
            ]);
            assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@2, hello\.2@2/);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built records a unit that waited for an earlier change once that change has built it (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            placeSecondChange(dir);
            rewriteSet(dir, 'changes.md', '- Built by: M4', '- Built by: M4, M5');
            rewriteSet(
                dir,
                'plan.md',
                '## M3 — Greeting twice',
                '## M5 — Greeting by name\n\n- Priority: should\n- Works after it: the greeting names the person\n- Observed by: a unit test of hello\n- Needs: M4\n- Revises: hello\n\n## M3 — Greeting twice',
            );
            recordInOrder(dir, [
                'M4',
            ]);
            assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@2, hello\.2(?!@)/);
            recordInOrder(dir, [
                'M2',
            ]);
            assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@3, hello\.2(?!@)/);
        } finally {
            cleanup(dir);
        }
    });

    for (const [how, context, affects] of [
        [
            'the recorded milestone reaches through a binding unit',
            'hello.1, hello.b1, C1',
            'hello.1, hello.2',
        ],
        [
            'tasks of both milestones name',
            'hello.1, hello.2, C1',
            'hello.1, hello.2',
        ],
        [
            'the change names by its component alone',
            'hello.1, C1',
            'hello',
        ],
    ])
        test(`document set: mark-built leaves to the later milestone of a change a unit that ${how} (doc_set.7)`, () => {
            const dir = makeSetProject('good');
            try {
                writeTwoMilestoneChange(dir);
                rewriteSet(
                    dir,
                    'tasks/M2.md',
                    '- Context: hello.1, R1, D1',
                    `- Context: ${context}`,
                );
                rewriteSet(
                    dir,
                    'changes.md',
                    '- Affects: hello.1, hello.2',
                    `- Affects: ${affects}`,
                );
                writeIn(
                    dir,
                    '.magicspec/docs/stack/rust/bind/hello.md',
                    '# hello — binding for rust\n\n## Units\n\n### hello.b1 — Both greetings\n\n- Defines: greet_all\n- Visibility: internal\n- Realizes: hello.1, hello.2\n- Accept: compiles\n',
                );
                recordInOrder(dir, [
                    'M2',
                ]);
                assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@2, hello\.2(?!@)/);
                assert.ok(readDocs(dir, 'spec/hello.md').includes('printed "hihi".'));
                recordInOrder(dir, [
                    'M3',
                ]);
                assert.match(readDocs(dir, 'memory/map.md'), /hello\.1@2, hello\.2@2/);
                assert.ok(!readDocs(dir, 'spec/hello.md').includes('- Was (rev 1)'));
            } finally {
                cleanup(dir);
            }
        });

    test('document set: mark-built records a unit that the later milestone of its change only consumes (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            rewriteSet(dir, 'tasks/M3.md', '- Consumes: map:core', '- Consumes: map:core, hello.1');
            recordInOrder(dir, [
                'M2',
            ]);
            assert.match(
                readDocs(dir, 'memory/map.md'),
                /^\| map:hello \| src \| hello\.1@2, hello\.2 \|$/m,
            );
            assert.ok(!readDocs(dir, 'spec/hello.md').includes('printed "hi".'));
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built records a unit no task names when the later milestone of its change is of another component (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            rewriteSet(dir, 'plan.md', '- Revises: hello', '- Revises: core');
            rewriteSet(dir, 'tasks/M3.md', '- Context: hello.2, C1', '- Context: C1');
            recordInOrder(dir, [
                'M2',
            ]);
            assert.match(
                readDocs(dir, 'memory/map.md'),
                /^\| map:hello \| src \| hello\.1@2, hello\.2@2 \|$/m,
            );
            assert.match(readDocs(dir, 'changes.md'), /^- Status: placed$/m);
        } finally {
            cleanup(dir);
        }
    });

    test('document set: mark-built of a milestone outside a change keeps the revision an earlier milestone of that change recorded (doc_set.7)', () => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            rewriteSet(
                dir,
                'plan.md',
                '## M3 — Greeting twice',
                '## M4 — Faster greeting\n\n- Priority: should\n- Works after it: the greeting prints faster\n- Observed by: a timing of hello\n- Needs: M2\n- Extends: hello\n\n## M3 — Greeting twice',
            );
            for (const milestone of [
                'M2',
                'M4',
            ])
                assert.strictEqual(
                    simExec(dir, [
                        'mark-built',
                        milestone,
                    ]).status,
                    0,
                );
            assert.match(
                readDocs(dir, 'memory/map.md'),
                /^\| map:hello \| src \| hello\.1@2, hello\.2 \|$/m,
            );
            assert.match(readDocs(dir, 'changes.md'), /^- Status: placed$/m);
        } finally {
            cleanup(dir);
        }
    });

    /**
     * Records M3, or M2 on a set with no map, with the first writes of one file refused, and
     * returns what the record files hold afterwards.
     */
    const recordedWithHold = (
        /** @type {{held: string, times: number, noMap?: boolean, reads?: boolean}} */ {
            held,
            times,
            noMap,
            reads,
        },
    ) => {
        const dir = makeSetProject('good');
        try {
            writeTwoMilestoneChange(dir);
            if (noMap) fs.rmSync(docsFile(dir, 'memory/map.md'));
            else
                recordInOrder(dir, [
                    'M2',
                ]);
            writeIn(
                dir,
                '.magicspec/docs/memory/state.md',
                `${readDocs(dir, 'memory/state.md').trimEnd()}\n- Done: M3.T1 — greet_twice prints\n`,
            );
            const { status, out } = runHeld(
                path.join(dir, ...SIM_ENGINE_REL.split('/'), 'scripts', 'mark-built.js'),
                [
                    noMap ? 'M2' : 'M3',
                ],
                {
                    cwd: dir,
                    file: `.magicspec/docs/${held}`,
                    times,
                    reads,
                    env: {
                        MAGIC_WORKSPACE_DIR: '.magicspec/docs',
                    },
                },
            );
            assert.strictEqual(status, 0, `${held}: ${out}`);
            assert.match(out, /built: map \d+ rows/, `${held}: ${out}`);
            return [
                'memory/state.md',
                'changes.md',
                'memory/map.md',
                'spec/hello.md',
            ].map((rel) => readDocs(dir, rel));
        } finally {
            cleanup(dir);
        }
    };

    for (const [held, noMap] of /** @type {const} */ ([
        [
            'memory/state.md',
            false,
        ],
        [
            'changes.md',
            false,
        ],
        [
            'memory/map.md',
            false,
        ],
        [
            'spec/hello.md',
            false,
        ],
        [
            'memory/map.md',
            true,
        ],
    ])) {
        test(`mark-built records the milestone whole though ${held}${noMap ? ', not yet there,' : ''} is refused for a moment (kernel.15, milestone)`, () => {
            const unheld = recordedWithHold({
                held,
                times: 0,
                noMap,
            });
            const afterHold = recordedWithHold({
                held,
                times: 3,
                noMap,
            });
            assert.deepStrictEqual(afterHold, unheld);
        });
    }

    const RECORD_FILES = [
        'memory/state.md',
        'changes.md',
        'memory/map.md',
        'spec/hello.md',
    ];

    for (const held of RECORD_FILES) {
        test(`mark-built records the milestone whole though ${held} cannot be read for a moment (doc_set.7, held)`, () => {
            const unheld = recordedWithHold({
                held,
                times: 0,
            });
            const afterHold = recordedWithHold({
                held,
                times: 3,
                reads: true,
            });
            assert.deepStrictEqual(afterHold, unheld);
        });
    }

    /** A set in which M2 is ready to be recorded and the map row of its component names a gone file. */
    const readyToRecord = () => {
        const dir = makeSetProject('good');
        writeTwoMilestoneChange(dir);
        writeIn(
            dir,
            '.magicspec/docs/memory/map.md',
            '# Map\n\n| Address | Where (path) | API (interface files and manifest) | Provides (addresses) |\n| --- | --- | --- | --- |\n| map:hello | . | src/old.rs | hello.1 |\n',
        );
        writeIn(dir, 'src/hello.rs', '\n');
        // The change is built by M2 alone, so recording M2 writes the changes too.
        rewriteSet(dir, 'changes.md', '- Built by: M2, M3', '- Built by: M2');
        return dir;
    };

    /** Runs `mark-built M2`, with one record file refused when a hold is given. */
    const recordM2 = (
        /** @type {string} */ dir,
        /** @type {{held?: string, reads?: boolean, content?: 'read' | 'write'}} */ {
            held,
            reads,
            content,
        } = {},
    ) =>
        runHeld(
            path.join(dir, ...SIM_ENGINE_REL.split('/'), 'scripts', 'mark-built.js'),
            [
                'M2',
            ],
            {
                cwd: dir,
                file: held ? `.magicspec/docs/${held}` : 'no/such/file',
                times: ALWAYS,
                reads,
                content,
                env: {
                    MAGIC_WORKSPACE_DIR: '.magicspec/docs',
                },
            },
        );

    const recordsOf = (/** @type {string} */ dir) => RECORD_FILES.map((rel) => readDocs(dir, rel));

    for (const held of RECORD_FILES) {
        test(`a milestone's record broken off at ${held} has no Done line, and the next run ends as an undisturbed one (doc_set.7, held)`, () => {
            const whole = readyToRecord();
            const broken = readyToRecord();
            try {
                assert.strictEqual(recordM2(whole).status, 0);
                const first = recordM2(broken, {
                    held,
                });
                assert.strictEqual(first.status, 1, first.out);
                assert.doesNotMatch(readDocs(broken, 'memory/state.md'), /^- Done: M2 /m);
                const second = recordM2(broken);
                assert.strictEqual(second.status, 0, second.out);
                assert.deepStrictEqual(recordsOf(broken), recordsOf(whole));
                assert.match(readDocs(broken, 'memory/map.md'), /src\/hello\.rs/);
            } finally {
                cleanup(whole);
                cleanup(broken);
            }
        });

        test(`mark-built writes nothing and names ${held} when it can never be read (doc_set.7, held)`, () => {
            const dir = readyToRecord();
            try {
                const before = recordsOf(dir);
                const { status, out } = recordM2(dir, {
                    held,
                    reads: true,
                });
                assert.strictEqual(status, 1, out);
                assert.match(out, new RegExp(`EBUSY.*${held.split('/').pop()}`));
                assert.deepStrictEqual(recordsOf(dir), before);
            } finally {
                cleanup(dir);
            }
        });
    }

    for (const held of RECORD_FILES) {
        test(`mark-built leaves ${held} whole and names it though its content can never be written, and the next run ends as an undisturbed one (kernel.15, content)`, () => {
            const whole = readyToRecord();
            const broken = readyToRecord();
            try {
                assert.strictEqual(recordM2(whole).status, 0);
                const before = readDocs(broken, held);
                const first = recordM2(broken, {
                    held,
                    content: 'write',
                });
                assert.strictEqual(first.status, 1, first.out);
                assert.match(first.out, new RegExp(`EBUSY.*${held.split('/').pop()}`));
                assert.strictEqual(readDocs(broken, held), before, first.out);
                const second = recordM2(broken);
                assert.strictEqual(second.status, 0, second.out);
                assert.deepStrictEqual(recordsOf(broken), recordsOf(whole));
            } finally {
                cleanup(whole);
                cleanup(broken);
            }
        });
    }
};
