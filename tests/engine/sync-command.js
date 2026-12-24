// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { runHeld, ALWAYS } = require('./lib/held');
const { TESTS_DIR, createTempWorkspace, requireFromFixture, cleanup } = require('./lib/base');
const {
    readShipped,
    shippedRoot,
    SIM_SCRIPTS,
    SIM_ENGINE_REL,
    makeSimConsumer,
    simExec,
    treeHashes,
    simPutter,
    sameTree,
    ruleFor,
} = require('./lib/sim');

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // sync — the registration of version anchors and documentation blocks
    // ───────────────────────────────────────────────────────────────────────────
    const withSyncSection = (tempDir, section) => {
        const file = path.join(tempDir, '.magicspec', 'workspace.json');
        fs.mkdirSync(path.dirname(file), {
            recursive: true,
        });
        fs.writeFileSync(
            file,
            JSON.stringify(
                section === undefined
                    ? {
                          default: 'main',
                      }
                    : {
                          default: 'main',
                          sync: section,
                      },
            ),
        );
    };

    test('sync-config: an absent file or section declares nothing, and a valid anchor and block come back with their resolved paths', () => {
        const tempDir = createTempWorkspace();
        try {
            const { readSyncConfig } = requireFromFixture(tempDir, 'lib', 'sync-config.js');
            assert.deepStrictEqual(
                readSyncConfig(tempDir),
                {
                    versions: [],
                    docs: [],
                    problems: [],
                },
                'no workspace.json declares nothing',
            );
            withSyncSection(tempDir, undefined);
            assert.deepStrictEqual(
                readSyncConfig(tempDir),
                {
                    versions: [],
                    docs: [],
                    problems: [],
                },
                'no section declares nothing',
            );
            withSyncSection(tempDir, {
                versions: [
                    {
                        file: 'package.json',
                        json: 'version',
                    },
                    {
                        file: 'README.md',
                        marker: 'version',
                        format: 'v{version}',
                    },
                ],
                docs: [
                    {
                        file: 'docs/guide.md',
                        marker: 'overview',
                        from: 'docs/overview.md',
                        fromMarker: 'overview',
                    },
                ],
            });
            const config = readSyncConfig(tempDir);
            assert.deepStrictEqual(config.problems, []);
            assert.deepStrictEqual(
                config.versions.map((v) => [
                    v.file,
                    v.json ?? null,
                    v.marker ?? null,
                    v.format,
                ]),
                [
                    [
                        'package.json',
                        'version',
                        null,
                        '{version}',
                    ],
                    [
                        'README.md',
                        null,
                        'version',
                        'v{version}',
                    ],
                ],
            );
            assert.strictEqual(config.versions[0].abs, path.join(tempDir, 'package.json'));
            assert.deepStrictEqual(
                config.docs.map((d) => [
                    d.file,
                    d.marker,
                    d.from,
                    d.fromMarker,
                ]),
                [
                    [
                        'docs/guide.md',
                        'overview',
                        'docs/overview.md',
                        'overview',
                    ],
                ],
            );
            assert.strictEqual(config.docs[0].fromAbs, path.join(tempDir, 'docs', 'overview.md'));
        } finally {
            cleanup(tempDir);
        }
    });

    test('sync-config: a malformed, unknown or escaping entry is one problem record naming its place and the fix, never an exception, and the valid entries still come back', () => {
        const tempDir = createTempWorkspace();
        try {
            const { readSyncConfig } = requireFromFixture(tempDir, 'lib', 'sync-config.js');
            withSyncSection(tempDir, {
                versions: [
                    {
                        file: 'package.json',
                        json: 'version',
                    },
                    {
                        file: 'README.md',
                    },
                    {
                        file: 'README.md',
                        json: 'a',
                        marker: 'b',
                    },
                    {
                        file: '../outside.json',
                        json: 'version',
                    },
                    {
                        file: 'a.md',
                        marker: 'Bad Key',
                    },
                    {
                        file: 'a.md',
                        marker: 'version',
                        format: 'no placeholder',
                    },
                    {
                        file: 'a.md',
                        marker: 'version',
                        colour: 'red',
                    },
                    'text',
                ],
                docs: [
                    {
                        file: 'docs/guide.md',
                        marker: 'x',
                    },
                    {
                        from: 'docs/a.md',
                        marker: 'x',
                        file: 'docs/b.md',
                        extra: 1,
                    },
                ],
                other: [],
            });
            const config = readSyncConfig(tempDir);
            assert.strictEqual(config.versions.length, 1, 'only the valid anchor survives');
            assert.strictEqual(config.docs.length, 0);
            const places = config.problems.map((p) =>
                p.location.replace('.magicspec/workspace.json ', ''),
            );
            assert.deepStrictEqual(places, [
                'sync',
                'sync.versions[1]',
                'sync.versions[2]',
                'sync.versions[3]',
                'sync.versions[4]',
                'sync.versions[5]',
                'sync.versions[6]',
                'sync.versions[7]',
                'sync.docs[0]',
                'sync.docs[1]',
            ]);
            assert.ok(
                config.problems.every((p) => p.difference && p.command.includes('workspace.json')),
                'each problem says what is wrong and how to resolve it',
            );
            assert.ok(
                config.problems
                    .find((p) => p.location.endsWith('versions[3]'))
                    .difference.includes('inside the project'),
                'a path leaving the project is refused',
            );
            withSyncSection(tempDir, 'text');
            assert.strictEqual(
                readSyncConfig(tempDir).problems.length,
                1,
                'a section that is not an object is one problem',
            );
            fs.writeFileSync(path.join(tempDir, '.magicspec', 'workspace.json'), '{ not json');
            const broken = readSyncConfig(tempDir);
            assert.deepStrictEqual(
                [
                    broken.versions,
                    broken.docs,
                    broken.problems.length,
                ],
                [
                    [],
                    [],
                    1,
                ],
                'an unreadable file is one problem',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // sync — the subcommand, its report, and the state area
    // ───────────────────────────────────────────────────────────────────────────
    /** A consumer with one document set whose state `Next` line is stale. */
    const makeSyncFixture = () => {
        const dir = makeSimConsumer();
        const put = simPutter(dir);
        put(
            '.magicspec/workspace.json',
            JSON.stringify({
                default: 'ws',
                workspaces: {
                    ws: {
                        description: 'The workspace',
                        format: '4',
                    },
                },
            }),
        );
        fs.cpSync(
            path.join(TESTS_DIR, 'engine', 'fixtures', 'document-set', 'sets', 'good'),
            path.join(dir, '.magicspec', 'ws'),
            {
                recursive: true,
            },
        );
        put(
            '.magicspec/ws/memory/state.md',
            '# State\n\n- Done: M1 — shared types compile\n- Next: M9.T9\n- Open: —\n\nKeep this note exactly as written.\n',
        );
        // The readme of the state folder as the installed engine writes it, so a case about
        // another area counts no readme write.
        put('.magicspec/README.md', stateReadme().readmeText() ?? '');
        return dir;
    };
    const stateReadme = () => require(path.join(SIM_SCRIPTS, 'lib', 'state-readme.js'));
    /** The writer and reader of a sync fixture's files, relative to its root. */
    const syncIO = (dir) => ({
        put: simPutter(dir),
        read: (rel) => fs.readFileSync(path.join(dir, rel), 'utf8'),
    });
    const syncRun = (dir, args = []) =>
        simExec(dir, [
            'sync',
            ...args,
        ]);

    test('sync: it rewrites the stale Next line, never the engine snapshot, and a second run writes nothing and says so in one line', () => {
        const dir = makeSyncFixture();
        try {
            const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
            const stateBefore = read('.magicspec/ws/memory/state.md');
            const first = syncRun(dir);
            assert.strictEqual(first.status, 0, first.stderr);
            const lines = first.stdout.trimEnd().split('\n');
            assert.match(
                lines[0],
                /^\[Sync\] 2 written · \d+ in sync · 0 disagreements · 0 stale$/,
                first.stdout,
            );
            assert.ok(
                lines.some((l) => /^ {2}written {5}graph: \.magicspec\/\.graph\/wiki\//.test(l)),
                first.stdout,
            );
            assert.ok(
                lines.some((l) =>
                    /^ {2}written {5}state: \.magicspec\/ws\/memory\/state\.md — Next line recomputed \(M2\.T1\)$/.test(
                        l,
                    ),
                ),
                first.stdout,
            );
            assert.match(
                lines[lines.length - 1],
                /^Next: \/magicspec run ws — standard reasoning$/,
            );

            assert.strictEqual(
                read('.magicspec/ws/memory/state.md'),
                stateBefore.replace('- Next: M9.T9', '- Next: M2.T1'),
                'only the Next line changed',
            );

            const before = treeHashes(dir);
            const second = syncRun(dir);
            assert.strictEqual(
                second.stdout.trim(),
                '[Sync] in sync — nothing to write, nothing to report.',
                'one line',
            );
            assert.ok(sameTree(before, treeHashes(dir)), 'a second run writes nothing');
        } finally {
            cleanup(dir);
        }
    });

    test('sync --dry-run: it lists every write it would make and changes no byte of the project', () => {
        const dir = makeSyncFixture();
        try {
            const before = treeHashes(dir);
            const result = syncRun(dir, [
                '--dry-run',
            ]);
            assert.strictEqual(result.status, 0, result.stderr);
            const lines = result.stdout.trimEnd().split('\n');
            assert.match(lines[0], /^\[Sync\] \(dry run\) 2 to write · /);
            assert.ok(
                lines.some(
                    (l) =>
                        l.startsWith('  would write ') &&
                        l.includes('graph: .magicspec/.graph/wiki/'),
                ),
                result.stdout,
            );
            assert.ok(
                lines.some(
                    (l) =>
                        l.startsWith('  would write ') &&
                        l.includes('state: .magicspec/ws/memory/state.md'),
                ),
                result.stdout,
            );
            assert.ok(sameTree(before, treeHashes(dir)), 'no file changed');
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // sync — the projections and graph areas
    // ───────────────────────────────────────────────────────────────────────────
    const syncHosts = () => require(path.join(SIM_SCRIPTS, 'lib', 'hosts.js'));

    test('sync projections: a stale rule projection is rewritten and a second run writes nothing', () => {
        const dir = makeSyncFixture();
        try {
            const hosts = syncHosts();
            const put = simPutter(dir);
            const rulePath = hosts.HOSTS.claude.rule.path;
            put(rulePath, `${hosts.RULE_MARKER}\nan older release's rules\n`);
            const result = syncRun(dir, [
                'projections',
            ]);
            assert.strictEqual(result.status, 0, result.stderr);
            assert.ok(
                result.stdout.includes(
                    `written     projections: ${rulePath} — rule projection regenerated`,
                ),
                result.stdout,
            );
            assert.strictEqual(
                fs.readFileSync(path.join(dir, rulePath), 'utf8'),
                hosts.ruleText('claude', dir),
                'the projection is the rule of its host',
            );
            const before = treeHashes(dir);
            const second = syncRun(dir, [
                'projections',
            ]);
            assert.ok(sameTree(before, treeHashes(dir)), 'a second run writes nothing');
            assert.match(second.stdout, /^\[Sync\] in sync — nothing to write/, second.stdout);
        } finally {
            cleanup(dir);
        }
    });

    test('sync projections: a rule that holds the plain source is rewritten with the path of its host (bootstrap.2, C140)', () => {
        const dir = makeSyncFixture();
        try {
            const hosts = syncHosts();
            const rulePath = hosts.HOSTS.claude.rule.path;
            simPutter(dir)(rulePath, readShipped('skills/magicspec/CONSTITUTION.md'));
            const result = syncRun(dir, [
                'projections',
            ]);
            assert.strictEqual(result.status, 0, result.stderr);
            const written = fs.readFileSync(path.join(dir, rulePath), 'utf8');
            assert.ok(
                written.includes('node .claude/skills/magicspec/scripts/executor.js'),
                'the runner is named by its path',
            );
            assert.ok(!written.includes('node scripts/executor.js'), 'no bare path is left');
        } finally {
            cleanup(dir);
        }
    });

    test('sync projections: the managed ignore block is brought to the lines the engine writes, and a project without the block gets none', () => {
        const dir = makeSyncFixture();
        try {
            const { read, put } = syncIO(dir);
            syncRun(dir, [
                'projections',
            ]);
            assert.ok(!fs.existsSync(path.join(dir, '.gitignore')), 'sync adds no block');

            const begin = '# >>> magicspec (managed by init; rewritten on every run) >>>';
            const end = '# <<< magicspec <<<';
            // The host copies are ignored, so this checkout has the block and no copy.
            const hostLines = '/.claude/skills/magicspec\n/.claude/rules/magicspec.md';
            put(
                '.gitignore',
                `node_modules/\n${begin}\n${hostLines}\n/.magicspec/*cache*/\n${end}\n`,
            );
            const result = syncRun(dir, [
                'projections',
            ]);
            assert.ok(
                result.stdout.includes(
                    'written     projections: .gitignore — managed ignore block regenerated',
                ),
                result.stdout,
            );
            const text = read('.gitignore');
            assert.ok(text.startsWith(`node_modules/\n${begin}\n`), text);
            assert.ok(text.includes('/.magicspec/.cache/\n') && !text.includes('*cache*'), text);
            assert.ok(text.includes(`${hostLines}\n`), text);
            syncRun(dir, [
                'projections',
            ]);
            assert.strictEqual(read('.gitignore'), text, 'a second run writes nothing');
        } finally {
            cleanup(dir);
        }
    });

    test('sync projections: a failed engine integrity check writes no projection, names the restore, and the other areas still run (§5.4, sync.2, C151)', () => {
        const dir = makeSyncFixture();
        try {
            const hosts = syncHosts();
            const put = simPutter(dir);
            const rulePath = hosts.HOSTS.claude.rule.path;
            const stale = `${hosts.RULE_MARKER}\nan older release's rules\n`;
            put(rulePath, stale);
            fs.appendFileSync(
                path.join(dir, ...SIM_ENGINE_REL.split('/'), 'templates', 'state.md'),
                '\n<!-- tampered -->\n',
            );
            const result = syncRun(dir);
            assert.strictEqual(result.status, 0, result.stderr);
            assert.ok(result.stdout.includes('the engine integrity check failed'), result.stdout);
            assert.ok(
                /disagree .*templates\/state\.md \(added\).* → Restore .* with \/magicspec update, .*release archive/.test(
                    result.stdout,
                ),
                result.stdout,
            );
            assert.ok(
                result.stdout.trimEnd().endsWith('Next: /magicspec update — light reasoning'),
                `the command that repairs it takes no workspace: ${result.stdout}`,
            );
            assert.strictEqual(
                fs.readFileSync(path.join(dir, rulePath), 'utf8'),
                stale,
                'no projection was written',
            );
            assert.ok(
                result.stdout.includes('state: .magicspec/ws/memory/state.md'),
                'the state area still ran',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('sync projections: a missing readme of the state folder is listed by the preview, written by the run and left by a second run; a readme without the marker is byte-identical and unlisted; with a failed integrity check none is written (sync.6, sync.b3, C10)', () => {
        const dir = makeSyncFixture();
        try {
            const readme = path.join(dir, '.magicspec', 'README.md');
            const expected = fs.readFileSync(readme, 'utf8');
            assert.ok(expected.includes('<!-- magicspec-readme -->'), 'the fixture holds the text');
            fs.rmSync(readme);

            // 1. The preview lists it and changes no byte
            const before = treeHashes(dir);
            const dry = syncRun(dir, [
                'projections',
                '--dry-run',
            ]);
            assert.strictEqual(dry.status, 0, dry.stderr);
            assert.match(dry.stdout, /projections: \.magicspec\/README\.md/, dry.stdout);
            assert.ok(sameTree(before, treeHashes(dir)), 'the preview changes no byte');

            // 2. The run writes it, a second run writes nothing
            const first = syncRun(dir, [
                'projections',
            ]);
            assert.strictEqual(first.status, 0, first.stderr);
            assert.match(first.stdout, /written +projections: \.magicspec\/README\.md/);
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), expected, 'the filled form');
            const written = treeHashes(dir);
            const second = syncRun(dir, [
                'projections',
            ]);
            assert.match(second.stdout, /^\[Sync\] (0 written · |in sync — nothing to write)/);
            assert.ok(sameTree(written, treeHashes(dir)), 'a second run writes nothing');

            // 3. A readme of the project's own: byte-identical and absent from the report
            const own = '# Our records\n\nWritten by us.\n';
            fs.writeFileSync(readme, own);
            const foreign = syncRun(dir, [
                'projections',
            ]);
            assert.strictEqual(fs.readFileSync(readme, 'utf8'), own, 'the own readme is kept');
            assert.ok(!foreign.stdout.includes('README'), foreign.stdout);

            // 4. A failed integrity check writes no readme
            fs.rmSync(readme);
            fs.appendFileSync(
                path.join(dir, ...SIM_ENGINE_REL.split('/'), 'templates', 'state.md'),
                '\n<!-- tampered -->\n',
            );
            const tampered = syncRun(dir, [
                'projections',
            ]);
            assert.ok(
                tampered.stdout.includes('the engine integrity check failed'),
                tampered.stdout,
            );
            assert.ok(!fs.existsSync(readme), 'no readme is written');
        } finally {
            cleanup(dir);
        }
    });

    test('sync graph: a temporary folder that cannot be removed is a line of the report and never its end (sync.5, C145)', () => {
        const dir = makeSyncFixture();
        const held = path.join(dir, 'held.cjs');
        fs.writeFileSync(
            held,
            `const fs = require('node:fs');
const remove = fs.rmSync;
fs.rmSync = (dir, ...rest) => {
    if (String(dir).includes('magicspec-sync-wiki-'))
        throw Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' });
    return remove(dir, ...rest);
};
`,
        );
        try {
            const { status, stdout, stderr } = simExec(
                dir,
                [
                    'sync',
                    'graph',
                ],
                {
                    env: {
                        NODE_OPTIONS: `--require "${held.replaceAll('\\', '/')}"`,
                    },
                },
            );
            const left = /stale\s+(\S.*magicspec-sync-wiki-\w+) — .*EBUSY/.exec(stdout)?.[1];
            if (left) cleanup(path.resolve(dir, left));
            assert.strictEqual(status, 0, stdout + stderr);
            assert.match(stdout, /written +graph: \.magicspec\/\.graph\/wiki\//);
            assert.ok(left, stdout);
        } finally {
            cleanup(dir);
        }
    });

    test('sync graph: an unchanged graph writes no page and does not refresh the index, a stored page no specification produces is reported and kept, and --dry-run writes neither pages nor index', () => {
        const dir = makeSyncFixture();
        try {
            const dry = treeHashes(dir);
            const preview = syncRun(dir, [
                'graph',
                '--dry-run',
            ]);
            assert.strictEqual(preview.status, 0, preview.stderr);
            assert.ok(
                /would write graph: \.magicspec\/\.graph\/wiki\/ — \d+ pages? \(.*\), then the artifact index/.test(
                    preview.stdout,
                ),
                preview.stdout,
            );
            assert.ok(
                sameTree(dry, treeHashes(dir)),
                'a dry run writes neither pages nor the index',
            );
            assert.ok(
                !fs.existsSync(path.join(dir, '.magicspec/.graph')),
                'no graph folder was created',
            );

            const first = syncRun(dir, [
                'graph',
            ]);
            assert.ok(
                /written +graph: \.magicspec\/\.graph\/wiki\//.test(first.stdout),
                first.stdout,
            );
            assert.ok(fs.existsSync(path.join(dir, '.magicspec/.graph/wiki/index.md')));
            assert.ok(
                fs.existsSync(path.join(dir, '.magicspec/.cache')),
                'the index was refreshed after a page was written',
            );
            const indexFiles = () =>
                fs
                    .readdirSync(path.join(dir, '.magicspec/.cache'))
                    .filter((n) => n.startsWith('memory.'))
                    .map(
                        (n) =>
                            `${n} ${fs.statSync(path.join(dir, '.magicspec/.cache', n)).mtimeMs}`,
                    );
            const indexBefore = indexFiles();
            const before = treeHashes(dir);
            const second = syncRun(dir, [
                'graph',
            ]);
            assert.strictEqual(
                second.stdout.trim(),
                '[Sync] in sync — nothing to write, nothing to report.',
            );
            assert.ok(sameTree(before, treeHashes(dir)), 'an unchanged graph writes no page');
            assert.deepStrictEqual(indexFiles(), indexBefore, 'and does not touch the index');

            simPutter(dir)('.magicspec/.graph/wiki/spec__ws__gone.md', '# Gone\n');
            const stale = syncRun(dir, [
                'graph',
            ]);
            assert.ok(
                /stale {7}\.magicspec\/\.graph\/wiki\/spec__ws__gone\.md — no source → node .*executor\.js export-wiki/.test(
                    stale.stdout,
                ),
                stale.stdout,
            );
            assert.ok(
                fs.existsSync(path.join(dir, '.magicspec/.graph/wiki/spec__ws__gone.md')),
                'the page is kept',
            );
        } finally {
            cleanup(dir);
        }
    });

    test("the rule kernel exempts sync from the drift line and from finalization, says that regenerating the host copies through the generator is the engine's own act, and keeps the read-only prohibition word for word (C28 item 5)", () => {
        const kernel = readShipped('skills/magicspec/CONSTITUTION.md');
        const exemptions = kernel.slice(kernel.indexOf('### Exemptions'), kernel.indexOf('## 2. '));
        assert.ok(
            exemptions.includes(
                '- `/magicspec sync` — its report already lists a stale projection or a failed integrity check.',
            ),
            'the drift line is skipped before sync',
        );
        assert.ok(
            kernel.includes(
                '`/magicspec graph`, `/magicspec help`, `/magicspec sync`, `/magicspec update` and `/magicspec-dev:*`. A non-zero exit is a',
            ),
            'finalization is skipped for sync',
        );
        for (const word of [
            '> **The engine folder is READ-ONLY for all standard workflows.**',
            '> Never write to the `magicspec` skill folder, or to the host copies generated from it,',
            '> unless the task explicitly states **"Engine Improvement"**. That folder is the distributed',
            '> SDD engine — unauthorized changes corrupt it for every user of this project.',
            '> If you are about to edit any file in it: **STOP** and ask the user',
            "> to confirm the task is an engine improvement.\n> Regenerating those host copies through the shipped generator (`init`, `sync`, `update`) is the engine's own act, not a write by hand.",
        ]) {
            assert.ok(kernel.includes(word), `the caution keeps: ${word}`);
        }
        assert.ok(Buffer.byteLength(kernel) < 16384, 'the kernel stays under the budget');
        // Generated and ignored by version control: absent on a fresh clone, identical where present.
        if (fs.existsSync(path.join(shippedRoot, '.agents', 'rules', 'magicspec.md'))) {
            assert.strictEqual(
                readShipped('.agents/rules/magicspec.md'),
                ruleFor(kernel, '.claude/skills'),
                'the always-on rule copy of this repository is the kernel with the path of its host',
            );
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // sync — the versions and docs areas
    // ───────────────────────────────────────────────────────────────────────────
    const registerSync = (dir, section) => {
        const file = path.join(dir, '.magicspec/workspace.json');
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        fs.writeFileSync(
            file,
            JSON.stringify({
                ...data,
                sync: section,
            }),
        );
    };

    test('sync versions: the version reaches the declared anchors and nowhere else, a JSON file keeps its formatting, and a second run writes nothing', () => {
        const dir = makeSyncFixture();
        try {
            const { put, read } = syncIO(dir);
            put('.magicspec/.version', '2.5.0\n');
            put(
                'package.json',
                '{\n    "name": "x",\n    "version": "0.0.1",\n    "peer": "0.0.1",\n    "list": [1,   2]\n}\n',
            );
            const readme =
                'Release <!-- sync:version -->v0.0.1<!-- /sync:version -->.\nOld release 0.0.1 stays. Also v0.0.1 here.\n';
            put('README.md', readme);
            registerSync(dir, {
                versions: [
                    {
                        file: 'package.json',
                        json: 'version',
                    },
                    {
                        file: 'README.md',
                        marker: 'version',
                        format: 'v{version}',
                    },
                ],
            });
            const result = syncRun(dir, [
                'versions',
            ]);
            assert.strictEqual(result.status, 0, result.stderr);
            assert.ok(
                result.stdout.includes('versions: package.json — version 2.5.0'),
                result.stdout,
            );
            assert.ok(result.stdout.includes('versions: README.md — version 2.5.0'), result.stdout);
            assert.strictEqual(
                read('package.json'),
                '{\n    "name": "x",\n    "version": "2.5.0",\n    "peer": "0.0.1",\n    "list": [1,   2]\n}\n',
                'only the declared key changed; the formatting is as written',
            );
            assert.strictEqual(
                read('README.md'),
                'Release <!-- sync:version -->v2.5.0<!-- /sync:version -->.\nOld release 0.0.1 stays. Also v0.0.1 here.\n',
                'a version-like string outside the anchor is untouched',
            );
            const before = treeHashes(dir);
            const second = syncRun(dir, [
                'versions',
            ]);
            assert.strictEqual(
                second.stdout.trim(),
                '[Sync] in sync — nothing to write, nothing to report.',
            );
            assert.ok(sameTree(before, treeHashes(dir)));
        } finally {
            cleanup(dir);
        }
    });

    test('sync versions: a missing file, key, marker or version file is reported with its place and the entry is left as it is; a bad registration is reported once', () => {
        const dir = makeSyncFixture();
        try {
            const put = simPutter(dir);
            put('package.json', '{ "name": "x", "version": "0.0.1", "also": "0.0.1" }');
            put('a.json', '{ "version": "1.0.0", "x": { "version": "1.0.0" } }');
            put('README.md', 'No marker here.\n');
            registerSync(dir, {
                versions: [
                    {
                        file: 'package.json',
                        json: 'missing',
                    },
                    {
                        file: 'README.md',
                        marker: 'version',
                    },
                    {
                        file: 'gone.json',
                        json: 'version',
                    },
                    {
                        file: 'a.json',
                        json: 'x.version',
                    },
                    {
                        file: 'package.json',
                    },
                ],
            });
            const noVersion = syncRun(dir, [
                'versions',
            ]);
            assert.ok(
                noVersion.stdout.includes(
                    '.magicspec/.version — the version file does not exist yet →',
                ),
                noVersion.stdout,
            );
            put('.magicspec/.version', '3.0.0\n');
            const result = syncRun(dir, [
                'versions',
            ]);
            const out = result.stdout;
            assert.ok(
                out.includes('package.json — the key `missing` is not a string in the file'),
                out,
            );
            assert.ok(
                out.includes('README.md — the marker <!-- sync:version --> is not in the file'),
                out,
            );
            assert.ok(out.includes('gone.json — the anchor file does not exist'), out);
            assert.ok(
                out.includes(
                    'a.json — the pair `"version": "1.0.0"` occurs 2 times, so it cannot be told apart',
                ),
                out,
            );
            assert.strictEqual(
                out.split('workspace.json sync.versions[4]').length - 1,
                1,
                'the bad registration is listed once',
            );
            assert.strictEqual(
                fs.readFileSync(path.join(dir, 'a.json'), 'utf8'),
                '{ "version": "1.0.0", "x": { "version": "1.0.0" } }',
                'an ambiguous pair is not rewritten',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('sync docs: a registered block is rewritten between its markers only and the bytes outside them are identical; a source carrying an SDD reference, a missing source and missing markers are reported and nothing is written', () => {
        const dir = makeSyncFixture();
        try {
            const { put, read } = syncIO(dir);
            put(
                'docs/overview.md',
                'Intro.\n<!-- sync:overview -->\nFirst line.\nSecond line.\n<!-- /sync:overview -->\nOutro.\n',
            );
            const page =
                'Top text\r\n<!-- sync:overview -->\r\nstale\r\n<!-- /sync:overview -->\r\nBottom text\r\n';
            put('docs/guide.md', page);
            registerSync(dir, {
                docs: [
                    {
                        file: 'docs/guide.md',
                        marker: 'overview',
                        from: 'docs/overview.md',
                        fromMarker: 'overview',
                    },
                ],
            });
            const result = syncRun(dir, [
                'docs',
            ]);
            assert.strictEqual(result.status, 0, result.stderr);
            assert.ok(
                result.stdout.includes(
                    "docs: docs/guide.md — block 'overview' from docs/overview.md",
                ),
                result.stdout,
            );
            assert.strictEqual(
                read('docs/guide.md'),
                'Top text\r\n<!-- sync:overview -->\r\nFirst line.\r\nSecond line.\r\n<!-- /sync:overview -->\r\nBottom text\r\n',
                "only the content between the markers changed, and the line endings are the file's",
            );
            const before = treeHashes(dir);
            assert.strictEqual(
                syncRun(dir, [
                    'docs',
                ]).stdout.trim(),
                '[Sync] in sync — nothing to write, nothing to report.',
            );
            assert.ok(sameTree(before, treeHashes(dir)), 'a second run writes nothing');

            for (const [leak, text] of [
                [
                    'a task identifier',
                    'Done in M2.T3.',
                ],
                [
                    'a binding unit',
                    'Kept as hello.b2.',
                ],
                [
                    'a map, term or asset reference',
                    'See map:hello for the file.',
                ],
                [
                    'a state-folder path',
                    'Kept in .magicspec/engine.',
                ],
            ]) {
                put(
                    'docs/overview.md',
                    `<!-- sync:overview -->\n${text}\n<!-- /sync:overview -->\n`,
                );
                put('docs/guide.md', page);
                const refused = syncRun(dir, [
                    'docs',
                ]);
                assert.ok(
                    refused.stdout.includes(
                        `docs/guide.md — the content of \`docs/overview.md\` carries ${leak}, which may not enter a product file; nothing was written`,
                    ),
                    `${leak}: ${refused.stdout}`,
                );
                assert.strictEqual(read('docs/guide.md'), page, `${leak}: the page is as it was`);
            }
            fs.rmSync(path.join(dir, 'docs/overview.md'));
            assert.ok(
                syncRun(dir, [
                    'docs',
                ]).stdout.includes('docs/guide.md — the source `docs/overview.md` does not exist'),
            );
            put('docs/overview.md', '<!-- sync:overview -->\nText.\n<!-- /sync:overview -->\n');
            put('docs/guide.md', 'No markers.\n');
            assert.ok(
                syncRun(dir, [
                    'docs',
                ]).stdout.includes(
                    'docs/guide.md — the marker <!-- sync:overview --> is not in the file',
                ),
            );
            assert.strictEqual(read('docs/guide.md'), 'No markers.\n');
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // sync — a file another program holds
    // ───────────────────────────────────────────────────────────────────────────
    const OWN_README = '# Ours\n\nWritten by a person.\n';
    /** The files the areas read or write, each by the end of its path. */
    const HELD_STATE = '.magicspec/ws/memory/state.md';
    const HELD_README = '.magicspec/README.md';
    const HELD_FILES = [
        HELD_STATE,
        HELD_README,
        'VERSION.md',
        'package.json',
        'docs/guide.md',
        'docs/overview.md',
    ];

    /**
     * A project whose `Next` line, version anchor and documentation block are behind.
     * @param {string} readme - The readme of its state folder.
     */
    const makeHeldFixture = (readme) => {
        const dir = makeSyncFixture();
        const put = simPutter(dir);
        put(
            '.magicspec/workspace.json',
            JSON.stringify({
                default: 'ws',
                workspaces: {
                    ws: {
                        description: 'The workspace',
                        format: '4',
                    },
                },
                sync: {
                    versions: [
                        {
                            file: 'VERSION.md',
                            marker: 'version',
                            format: 'v{version}',
                        },
                        {
                            file: 'package.json',
                            json: 'version',
                        },
                    ],
                    docs: [
                        {
                            file: 'docs/guide.md',
                            marker: 'overview',
                            from: 'docs/overview.md',
                        },
                    ],
                },
            }),
        );
        put('.magicspec/.version', '0.2.0\n');
        // A version longer than the new one: the file becomes shorter.
        put('package.json', '{\n  "name": "fixture",\n  "version": "0.1.0-beta.1"\n}\n');
        put('VERSION.md', '<!-- sync:version -->v0.1.0<!-- /sync:version -->\n');
        put('docs/overview.md', 'New text.\n');
        put('docs/guide.md', '<!-- sync:overview -->\nOld.\n<!-- /sync:overview -->\n');
        put(HELD_README, readme);
        // The manifest is built from the engine as it is in this project: an altered engine skips the
        // projections area, and a case run against a changed script would pass for that reason.
        const built = spawnSync(process.execPath, [
            path.join(TESTS_DIR, '..', 'scripts', 'generate-checksums.js'),
            '--dir',
            path.join(dir, ...SIM_ENGINE_REL.split('/')),
        ]);
        assert.strictEqual(built.status, 0, String(built.stderr));
        return dir;
    };
    const heldTexts = (dir) =>
        Object.fromEntries(
            HELD_FILES.map((rel) => [
                rel,
                fs.readFileSync(path.join(dir, rel), 'utf8'),
            ]),
        );
    /** A run with one file held; `hold` is what `runHeld` takes beside the folder. */
    const heldSync = (dir, hold) =>
        runHeld(path.join(dir, ...SIM_ENGINE_REL.split('/'), 'scripts', 'sync.js'), [], {
            cwd: dir,
            ...hold,
        });
    /** What a run that nothing disturbs leaves of those files. */
    const undisturbed = (readme) => {
        const dir = makeHeldFixture(readme);
        try {
            const result = syncRun(dir);
            assert.strictEqual(result.status, 0, result.stderr);
            const texts = heldTexts(dir);
            assert.match(texts['VERSION.md'], /v0\.2\.0/, result.stdout);
            assert.match(texts['docs/guide.md'], /New text\./, result.stdout);
            assert.match(texts[HELD_STATE], /- Next: M2\.T1/, result.stdout);
            return texts;
        } finally {
            cleanup(dir);
        }
    };
    const staleReadme = () => `${stateReadme().README_MARKER}\nan older text\n`;

    test('sync ends as without the hold though a file it reads is refused for a moment (sync.5, held)', () => {
        const expected = undisturbed(OWN_README);
        assert.strictEqual(expected[HELD_README], OWN_README, 'a readme of one\x27s own stays');
        for (const file of HELD_FILES) {
            const dir = makeHeldFixture(OWN_README);
            try {
                const { status, out } = heldSync(dir, {
                    file,
                    reads: 'only',
                });
                assert.strictEqual(status, 0, `${file}: ${out}`);
                assert.deepStrictEqual(heldTexts(dir), expected, `${file}: ${out}`);
            } finally {
                cleanup(dir);
            }
        }
    });

    test('sync writes what it writes though the write is refused for a moment (sync.5, held)', () => {
        const expected = undisturbed(staleReadme());
        assert.strictEqual(expected[HELD_README], stateReadme().readmeText());
        for (const file of HELD_FILES.filter((rel) => rel !== 'docs/overview.md')) {
            const dir = makeHeldFixture(staleReadme());
            try {
                const { status, out } = heldSync(dir, {
                    file,
                });
                assert.strictEqual(status, 0, `${file}: ${out}`);
                assert.deepStrictEqual(heldTexts(dir), expected, `${file}: ${out}`);
                const before = treeHashes(dir);
                assert.strictEqual(syncRun(dir).status, 0);
                assert.ok(sameTree(before, treeHashes(dir)), `${file}: a second run wrote`);
            } finally {
                cleanup(dir);
            }
        }
    });

    /** Runs `sync` over each file while it is held to the last, and once more without the hold. */
    const endsOnEach = (files, readme, hold) => {
        const expected = undisturbed(readme);
        for (const file of files) {
            const dir = makeHeldFixture(readme);
            try {
                const before = fs.readFileSync(path.join(dir, file));
                const { status, out } = heldSync(dir, {
                    file,
                    times: ALWAYS,
                    ...hold,
                });
                assert.strictEqual(status, 1, `${file}: ${out}`);
                const named = out
                    .split('\n')
                    .filter((line) => line.includes(`sync failed: ${hold.code ?? 'EBUSY'}`));
                assert.strictEqual(named.length, 1, `${file}: ${out}`);
                assert.ok(named[0].replaceAll('\\', '/').includes(file), out);
                assert.doesNotMatch(out, /^\s+at /m, file);
                assert.deepStrictEqual(fs.readFileSync(path.join(dir, file)), before, file);
                const next = syncRun(dir);
                assert.strictEqual(next.status, 0, next.stderr);
                assert.deepStrictEqual(heldTexts(dir), expected, file);
            } finally {
                cleanup(dir);
            }
        }
    };

    test('sync ends on a file it can never read with its name and the reason, leaves it, and the next run does the rest (sync.5, held)', () => {
        endsOnEach(HELD_FILES, OWN_README, {
            reads: 'only',
        });
    });

    test('sync ends on a file whose content it can never read with its name and the reason, and leaves it (kernel.15, content)', () => {
        endsOnEach(
            [
                HELD_STATE,
                'VERSION.md',
            ],
            OWN_README,
            {
                content: 'read',
            },
        );
    });

    test('sync leaves each file whole and names it though its content can never be written, and the next run does the rest (kernel.15, content)', () => {
        endsOnEach(
            [
                HELD_STATE,
                HELD_README,
                'package.json',
            ],
            staleReadme(),
            {
                content: 'write',
            },
        );
    });

    test('sync leaves a file that carries the version whole and names it though it can never be made shorter, and the next run does the rest (kernel.15, shorter)', () => {
        endsOnEach(
            [
                'package.json',
            ],
            OWN_README,
            {
                content: 'cut',
                code: 'UNKNOWN',
            },
        );
    });

    test('sync names each registered path that is no file and brings the other entries in line (sync.3, entries)', () => {
        const wrong = {
            versions: [
                {
                    file: 'docs',
                    json: 'version',
                },
                {
                    file: 'docs/guide.md/x',
                    json: 'version',
                },
            ],
            docs: [
                {
                    file: 'docs',
                    marker: 'overview',
                    from: 'docs/overview.md',
                },
                {
                    file: 'docs/guide.md',
                    marker: 'overview',
                    from: 'docs',
                },
                {
                    file: 'docs/guide.md/x',
                    marker: 'overview',
                    from: 'docs/overview.md',
                },
                {
                    file: 'docs/guide.md',
                    marker: 'overview',
                    from: 'docs/overview.md/x',
                },
            ],
        };
        const expected = undisturbed(OWN_README);
        const dir = makeHeldFixture(OWN_README);
        try {
            const registry = path.join(dir, '.magicspec', 'workspace.json');
            const data = JSON.parse(fs.readFileSync(registry, 'utf8'));
            for (const key of [
                'versions',
                'docs',
            ])
                data.sync[key].unshift(...wrong[key]);
            fs.writeFileSync(registry, JSON.stringify(data));
            const { status, stdout, stderr } = syncRun(dir);
            assert.strictEqual(status, 0, stdout + stderr);
            assert.deepStrictEqual(heldTexts(dir), expected, stdout);
            const lines = stdout.split('\n');
            for (const place of [
                'sync.versions[0]',
                'sync.docs[0]',
                'sync.docs[1]',
            ])
                assert.ok(
                    lines.some(
                        (line) =>
                            line.includes(`workspace.json ${place}`) &&
                            /`docs` is a folder/.test(line),
                    ),
                    `${place}: ${stdout}`,
                );
            // A path through a file leads to nothing: it is reported as a missing file is.
            for (const missing of [
                /docs\/guide\.md\/x — the anchor file does not exist/,
                /docs\/guide\.md\/x — the documentation file does not exist/,
                /the source `docs\/overview\.md\/x` does not exist/,
            ])
                assert.match(stdout, missing);
            assert.match(stdout, /edit the sync section of \.magicspec\/workspace\.json/);
        } finally {
            cleanup(dir);
        }
    });
};
