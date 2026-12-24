// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const {
    cleanup,
    commitFixture,
    createTempWorkspace,
    requireFromFixture,
    writeTreeFile,
} = require('./lib/base');
const { runEngine } = require('./lib/sim');

// ═══════════════════════════════════════════════════════════════════════════
// WHAT A REVIEW OF A DIFF HAS JUDGED (session.12)
// ═══════════════════════════════════════════════════════════════════════════

module.exports = () => {
    const KEPT = '.magicspec/.cache/reviews/main.json';
    const REGISTRY = JSON.stringify({
        default: 'main',
        workspaces: {
            main: {
                description: 'The workspace',
                format: '4',
            },
        },
    });

    /** A committed project with one workspace, `src/a.js` and `src/b.js`. */
    const project = () => {
        const dir = createTempWorkspace(true);
        writeTreeFile(dir, '.magicspec/workspace.json', REGISTRY);
        writeTreeFile(dir, '.gitignore', '.magicspec/.cache/\n');
        writeTreeFile(dir, 'src/a.js', 'a\n');
        writeTreeFile(dir, 'src/b.js', 'b\n');
        commitFixture(dir);
        return dir;
    };
    const git = (/** @type {string} */ dir, /** @type {string[]} */ ...args) =>
        execFileSync('git', args, {
            cwd: dir,
            encoding: 'utf8',
        }).trim();
    /** Runs `review-scope` and returns its lines. */
    const scope = (/** @type {string} */ dir, /** @type {string[]} */ ...args) => {
        const { status, stdout, stderr } = runEngine(
            engineOf.get(dir) ?? dir,
            'review-scope',
            '--workspace=main',
            `--root=${dir}`,
            ...args,
        );
        assert.strictEqual(status, 0, stderr);
        return stdout.trim().split('\n');
    };
    /** By a project that lies below the fixture, the fixture that holds the engine. */
    const engineOf = new Map();
    const named = (/** @type {string[]} */ lines) =>
        lines.filter((line) => line.startsWith('  ')).map((line) => line.trim());
    /** Writes the record of a review of a diff and keeps what it judged. */
    const record = (
        /** @type {string} */ dir,
        /** @type {string} */ id,
        /** @type {string} */ verdict = '`pass`',
    ) => {
        writeTreeFile(
            dir,
            `.magicspec/main/reviews/${id}.md`,
            `# ${id} — the work\n\n**Date:** 2026-12-24 · **Target:** diff — the work\n\n## Verdict\n\n${verdict} — why\n`,
        );
        return scope(dir, `--record=${id}`);
    };
    /** @param {(dir: string) => void} body */
    const inProject = (body) => {
        const dir = project();
        try {
            body(dir);
        } finally {
            cleanup(dir);
        }
    };
    const change = (/** @type {string} */ dir) => {
        writeTreeFile(dir, 'src/a.js', 'a changed\n');
        writeTreeFile(dir, 'src/b.js', 'b changed\n');
    };

    test('review-scope names what no review judged as it is: all of it, nothing once a record holds it, the one file that changed after it (session.12)', () => {
        inProject((dir) => {
            change(dir);
            const first = scope(dir);
            assert.match(first[0], /^Base: [0-9a-f]+ \(master\) against the working tree$/);
            assert.strictEqual(first[1], 'Judge: 2 file(s)');
            assert.deepStrictEqual(named(first), [
                'src/a.js',
                'src/b.js',
            ]);
            // Opening a review again before its record is written judges nothing.
            assert.deepStrictEqual(scope(dir), first);

            assert.deepStrictEqual(record(dir, 'R1', '`fail`'), [
                'review-scope: 2 file(s) kept as judged by R1',
            ]);
            assert.deepStrictEqual(scope(dir).slice(1), [
                'Judge: nothing — every changed file stands as R1 judged it',
                'Newest: R1 — fail',
            ]);

            writeTreeFile(dir, 'src/b.js', 'b changed again\n');
            assert.deepStrictEqual(scope(dir).slice(1), [
                'Judge: 1 file(s)',
                '  src/b.js',
                'Standing: 1 file(s) as R1 judged them',
                'Newest: R1 — fail',
            ]);
            record(dir, 'R2');
            assert.deepStrictEqual(scope(dir).slice(1), [
                'Judge: nothing — every changed file stands as R1, R2 judged it',
                'Newest: R2 — pass',
            ]);
            assert.deepStrictEqual(named(scope(dir, '--whole')), [
                'src/a.js',
                'src/b.js',
            ]);
            record(dir, 'R3');
            assert.strictEqual(
                scope(dir)[1],
                'Judge: nothing — every changed file stands as R3 judged it',
            );
        });
    });

    test('review-scope takes a commit of what was judged for nothing new, against a base and in a range (session.12)', () => {
        inProject((dir) => {
            const base = git(dir, 'rev-parse', 'HEAD');
            change(dir);
            scope(dir);
            record(dir, 'R1');
            commitFixture(dir);
            for (const against of [
                base,
                `${base}..HEAD`,
            ])
                assert.strictEqual(
                    scope(dir, `--base=${against}`)[1],
                    'Judge: nothing — every changed file stands as R1 judged it',
                );
            assert.strictEqual(scope(dir)[1], 'Judge: nothing — the diff is empty');
            // A branch is judged from where it left the default one, not from what came there since.
            git(dir, 'checkout', '-q', '-b', 'work');
            writeTreeFile(dir, 'src/c.js', 'c\n');
            commitFixture(dir);
            git(dir, 'checkout', '-q', 'master');
            writeTreeFile(dir, 'src/d.js', 'd\n');
            commitFixture(dir);
            git(dir, 'checkout', '-q', 'work');
            assert.deepStrictEqual(named(scope(dir)), [
                'src/c.js',
            ]);
        });
    });

    test('review-scope judges a file from what it was at the base: one read against a near base alone is named against a wider one (session.12)', () => {
        inProject((dir) => {
            git(dir, 'checkout', '-q', '-b', 'work');
            writeTreeFile(dir, 'src/a.js', 'a\nunread\n');
            commitFixture(dir);
            writeTreeFile(dir, 'src/a.js', 'a\nunread\nread\n');
            const nothing = /^Judge: nothing — every changed file stands as R\d judged it$/;
            scope(dir, '--base=HEAD');
            record(dir, 'R1');
            assert.match(scope(dir, '--base=HEAD')[1], nothing);
            assert.deepStrictEqual(named(scope(dir)), [
                'src/a.js',
            ]);
            record(dir, 'R2');
            assert.match(scope(dir)[1], nothing);
            // A commit of it, and a default branch that moved elsewhere, change neither content.
            commitFixture(dir);
            assert.match(scope(dir)[1], nothing);
            assert.match(scope(dir, '--base=master..HEAD')[1], nothing);
            git(dir, 'checkout', '-q', 'master');
            writeTreeFile(dir, 'src/b.js', 'b moved\n');
            commitFixture(dir);
            git(dir, 'checkout', '-q', 'work');
            git(dir, 'merge', '-q', '--no-edit', 'master');
            assert.match(scope(dir)[1], nothing);
        });
    });

    test('review-scope keeps what was judged in a project that lies in a subfolder, and takes no file above it for one of its own (session.12)', () => {
        inProject((dir) => {
            const app = path.join(dir, 'my app');
            engineOf.set(app, dir);
            writeTreeFile(app, '.magicspec/workspace.json', REGISTRY);
            for (const rel of [
                'src/a.js',
                'only.js',
            ])
                writeTreeFile(app, rel, 'below\n');
            commitFixture(dir);
            writeTreeFile(app, 'src/a.js', 'below, changed\n');
            assert.deepStrictEqual(named(scope(app)), [
                'src/a.js',
            ]);
            record(app, 'R1');
            assert.deepStrictEqual(named(scope(app)), []);
            writeTreeFile(app, 'src/a.js', 'below, changed after the review\n');
            writeTreeFile(app, 'only.js', 'below, changed\n');
            assert.deepStrictEqual(named(scope(app)), [
                'only.js',
                'src/a.js',
            ]);
            record(app, 'R2');
            assert.deepStrictEqual(named(scope(app)), []);
            commitFixture(dir);
            assert.match(
                scope(app, '--base=HEAD~1')[1],
                /^Judge: nothing — every changed file stands as R2 judged it$/,
            );
        });
    });

    test('review-scope names a folder that became a file with what the folder held, and stands by both (session.12)', () => {
        inProject((dir) => {
            fs.rmSync(path.join(dir, 'src'), {
                recursive: true,
            });
            writeTreeFile(dir, 'src', 'a file now\n');
            assert.deepStrictEqual(named(scope(dir)), [
                'src',
                'src/a.js',
                'src/b.js',
            ]);
            record(dir, 'R1');
            assert.deepStrictEqual(named(scope(dir)), []);
        });
    });

    test('review-scope takes a path that leads through a file for a removed one, and no other refusal of the system (session.12)', (t) => {
        inProject((dir) => {
            const { openReview } = requireFromFixture(dir, 'lib', 'review-scope.js');
            let code = 'ENOTDIR';
            const real = fs.lstatSync;
            t.mock.method(
                fs,
                'lstatSync',
                (/** @type {string} */ file, /** @type {any} */ options) => {
                    if (path.basename(String(file)) !== 'x.js') return real(file, options);
                    throw Object.assign(new Error(`${code}: refused`), {
                        code,
                    });
                },
            );
            const judged = () =>
                openReview({
                    projectRoot: dir,
                    wsDir: path.join(dir, '.magicspec', 'main'),
                    files: [
                        'src/a.js/x.js',
                    ],
                    base: null,
                    head: null,
                    whole: false,
                }).judge;
            // The system answers so on Linux and macOS; Windows says that nothing is there.
            assert.deepStrictEqual(judged(), [
                'src/a.js/x.js',
            ]);
            code = 'EACCES';
            assert.throws(judged, /EACCES/);
        });
    });

    test('review-scope counts a file that was removed and one that is not tracked, and stands by them too (session.12)', () => {
        inProject((dir) => {
            fs.rmSync(path.join(dir, 'src/a.js'));
            writeTreeFile(dir, 'src/new file.js', 'new\n');
            assert.deepStrictEqual(named(scope(dir)), [
                'src/a.js',
                'src/new file.js',
            ]);
            record(dir, 'R1');
            assert.match(scope(dir)[1], /^Judge: nothing — every changed file stands/);
            writeTreeFile(dir, 'src/a.js', 'a is back\n');
            assert.deepStrictEqual(named(scope(dir)), [
                'src/a.js',
            ]);
        });
    });

    test('review-scope never takes a file whose content could not be read for one that was judged (session.12)', () => {
        inProject((dir) => {
            const { closeReview, holdsUnjudged, openReview } = requireFromFixture(
                dir,
                'lib',
                'review-scope.js',
            );
            const wsDir = path.join(dir, '.magicspec', 'main');
            change(dir);
            // A folder in the place of a file, as a submodule stands: git gives its content no id.
            writeTreeFile(dir, 'sub/inner.js', 'x\n');
            const files = [
                'src/a.js',
                'sub',
            ];
            const judged = () =>
                openReview({
                    projectRoot: dir,
                    wsDir,
                    files,
                    base: 'HEAD',
                    head: null,
                    whole: false,
                }).judge;
            assert.deepStrictEqual(judged(), files);
            closeReview(wsDir, 'R1');
            assert.deepStrictEqual(judged(), [
                'sub',
            ]);
            assert.ok(holdsUnjudged(dir, wsDir, files));
            assert.ok(
                !holdsUnjudged(dir, wsDir, [
                    'src/a.js',
                ]),
            );
        });
    });

    test('review-scope leaves the state folder and the version of the finalization out and tells them from an empty diff (session.12)', () => {
        inProject((dir) => {
            assert.strictEqual(scope(dir)[1], 'Judge: nothing — the diff is empty');
            // The version a finalization raises may stand outside the state folder.
            writeTreeFile(
                dir,
                '.magicspec/settings.json',
                JSON.stringify({
                    finalization: {
                        versionPath: 'VERSION',
                    },
                }),
            );
            writeTreeFile(dir, 'VERSION', '0.1.1\n');
            writeTreeFile(dir, '.magicspec/main/plan.md', '# Plan\n');
            assert.strictEqual(
                scope(dir)[1],
                'Judge: nothing — the diff holds the records of the engine alone',
            );
            change(dir);
            assert.deepStrictEqual(named(scope(dir)), [
                'src/a.js',
                'src/b.js',
            ]);
        });
    });

    test('review-scope judges everything when what was kept is gone or damaged (session.12)', () => {
        inProject((dir) => {
            change(dir);
            for (const damage of [
                '{"judged": {',
                'null',
                '{"pending": null, "judged": null}',
                null,
            ]) {
                scope(dir);
                record(dir, 'R1');
                assert.deepStrictEqual(named(scope(dir)), [], 'kept before the damage');
                if (damage === null) fs.rmSync(path.join(dir, KEPT));
                else writeTreeFile(dir, KEPT, damage);
                assert.deepStrictEqual(
                    named(scope(dir)),
                    [
                        'src/a.js',
                        'src/b.js',
                    ],
                    String(damage),
                );
            }
        });
    });

    test('review-scope refuses what it cannot answer with one line, writes nothing and leaves the version control as it was (session.12)', () => {
        inProject((dir) => {
            change(dir);
            const before = git(dir, 'status', '--porcelain');
            const objects = git(dir, 'count-objects');
            const refuses = (/** @type {string[]} */ args, /** @type {RegExp} */ reason) => {
                const { status, stdout, stderr } = runEngine(
                    dir,
                    'review-scope',
                    '--workspace=main',
                    ...args,
                );
                assert.strictEqual(status, 1, stdout);
                assert.match(stderr.trim(), reason);
                assert.strictEqual(stderr.trim().split('\n').length, 1, stderr);
                assert.ok(!fs.existsSync(path.join(dir, KEPT)), 'nothing is kept');
            };
            for (const base of [
                'no-such',
                '..HEAD',
                'HEAD..',
                'HEAD..no-such',
                '--output=x',
            ])
                refuses(
                    [
                        `--base=${base}`,
                    ],
                    / names no commit$/,
                );
            refuses(
                [
                    '--record=R7',
                ],
                /^HALT: no review record R7$/,
            );
            writeTreeFile(dir, '.magicspec/main/reviews/R1.md', '# R1\n');
            refuses(
                [
                    '--record=R1',
                ],
                /^HALT: no review was opened/,
            );
            fs.rmSync(path.join(dir, '.magicspec', 'main'), {
                recursive: true,
            });
            scope(dir);
            assert.strictEqual(git(dir, 'status', '--porcelain'), before);
            assert.strictEqual(git(dir, 'count-objects'), objects, 'no object is stored');

            fs.rmSync(path.join(dir, KEPT));
            fs.rmSync(path.join(dir, '.git'), {
                recursive: true,
                force: true,
            });
            refuses([], /no git repository$/);
        });
    });
};
