// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// DOCUMENT SET PIPELINE (the scripts that move a 4.0 workspace forward)
// ═══════════════════════════════════════════════════════════════════════════
//
// Every case runs the real scripts through the executor in a disposable consumer project that
// holds one fixture set as the workspace `docs`, as the cases of `document-set.js` do.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { TESTS_DIR, cleanup } = require('./lib/base');
const { simExec, treeHashes, sameTree } = require('./lib/sim');
const {
    linesOf,
    makeSetProject,
    rewriteSet,
    writeIn,
    docsFile,
    readDocs,
    runGood,
    statusBrief,
    writeTaskDone,
    mapOf,
    GOLDEN,
} = require('./lib/doc-set');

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

module.exports = () => {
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
};
