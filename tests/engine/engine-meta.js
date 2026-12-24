'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');
const {
    createTempWorkspace,
    requireFromFixture,
    cleanup,
    generateChecksums,
    runEngineMetaCheck,
    runCheckPrerequisites,
    removeLink,
} = require('./lib/base');
const { sha256Hex, treeDigest, writeTreeFiles } = require('./lib/sim');

// A registry of workspaces that already holds a snapshot, with keys the writer must leave alone.
const SNAPSHOT_REGISTRY = `${JSON.stringify(
    {
        default: 'main',
        workspaces: {
            main: {
                description: 'Primary project workspace',
                format: '4',
            },
        },
        engineVersion: '0.0.0',
    },
    null,
    2,
)}\n`;

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // 5a. update-engine-meta.js — a manifest entry whose file is gone is drift
    //     The disk→manifest walk only visits files that exist, so a deleted or
    //     never-shipped engine file was structurally invisible to --check.
    // ───────────────────────────────────────────────────────────────────────────
    test('update-engine-meta --check fails when a manifest entry has no file on disk', () => {
        const tempDir = createTempWorkspace();
        try {
            generateChecksums(tempDir);

            // Control — pristine tree must pass (guards against false positives).
            assert.strictEqual(
                runEngineMetaCheck(tempDir).failed,
                false,
                'an intact engine must pass --check',
            );

            // `init.js` is tracked in the manifest and not required by update-engine-meta.
            const victim = path.join(tempDir, 'skills', 'magicspec', 'scripts', 'init.js');
            assert.ok(fs.existsSync(victim), 'fixture precondition: init.js is present');
            fs.unlinkSync(victim);

            const missing = runEngineMetaCheck(tempDir);
            assert.ok(missing.failed, 'a manifest entry with no file on disk must fail --check');
            assert.match(missing.output, /scripts\/init\.js/, '--check must name the missing file');

            // Write mode treats the absence as an engine change: bump + regenerate.
            const metaScript = path.join(
                tempDir,
                'skills',
                'magicspec',
                'scripts',
                'update-engine-meta.js',
            );
            execSync(`node "${metaScript}"`, {
                cwd: tempDir,
                stdio: 'pipe',
            });
            assert.strictEqual(
                fs
                    .readFileSync(path.join(tempDir, 'skills', 'magicspec', '.version'), 'utf8')
                    .trim(),
                '1.0.1',
                'a removed engine file is a change and must bump the version',
            );
            const regenerated = JSON.parse(
                fs.readFileSync(path.join(tempDir, 'skills', 'magicspec', '.checksums'), 'utf8'),
            );
            assert.ok(
                !regenerated['scripts/init.js'],
                'the regenerated manifest must drop the removed file',
            );
            assert.strictEqual(
                runEngineMetaCheck(tempDir).failed,
                false,
                'after regeneration the engine is consistent again',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5b. update-engine-meta.js — dev-repo Engine-Version snapshot sync
    //     in the `engineVersion` key of the registry of workspaces. Reuses createTempWorkspace's existing scripts/
    //     mirroring: the dev-repo branch is the fixture default, so the
    //     consumer branch is the one that must explicitly delete the guard
    //     script — mirroring how the fixture already withholds
    //     generate-checksums.js from skills/magicspec/scripts/ for the same reason.
    // ───────────────────────────────────────────────────────────────────────────
    test('update-engine-meta.js writes the engineVersion key of the registry of workspaces in a dev-repo, leaves it alone in a consumer install', () => {
        const devRepoDir = createTempWorkspace();
        const consumerDir = createTempWorkspace();
        try {
            for (const [tempDir, label] of [
                [
                    devRepoDir,
                    'dev-repo',
                ],
                [
                    consumerDir,
                    'consumer',
                ],
            ]) {
                generateChecksums(tempDir);
                fs.mkdirSync(path.join(tempDir, '.magicspec'), {
                    recursive: true,
                });
                fs.writeFileSync(
                    path.join(tempDir, '.magicspec', 'workspace.json'),
                    SNAPSHOT_REGISTRY,
                );
                // Trigger drift so the write branch runs (same technique as
                // the "should bump version on engine change" case above).
                fs.appendFileSync(
                    path.join(tempDir, 'skills', 'magicspec', 'scripts', 'init.js'),
                    `\n// drift ${label}\n`,
                );
            }

            // Consumer-style fixture: remove the snapshot guard script only. The
            // manifest builder stays, so the write branch still runs and the
            // per-script guard is what is under test. A true user installation
            // lacks the manifest builder and is refused before any of this
            // (see 5b-bis below).
            fs.unlinkSync(path.join(consumerDir, 'scripts', 'sync-engine-snapshot.js'));

            // `2>&1`: the consumer-branch message is `console.warn` (stderr),
            // and `execSync`'s return value is stdout only — without merging,
            // the very warning this case exists to pin is silently dropped.
            const runWrite = (tempDir) =>
                execSync(
                    `node "${path.join(tempDir, 'skills', 'magicspec', 'scripts', 'update-engine-meta.js')}" 2>&1`,
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                );

            const devOut = runWrite(devRepoDir);
            const devRegistry = JSON.parse(
                fs.readFileSync(path.join(devRepoDir, '.magicspec', 'workspace.json'), 'utf8'),
            );
            const devVersion = fs
                .readFileSync(path.join(devRepoDir, 'skills', 'magicspec', '.version'), 'utf8')
                .trim();
            assert.strictEqual(
                devRegistry.engineVersion,
                devVersion,
                'dev-repo: the engineVersion key must match the freshly-bumped skills/magicspec/.version',
            );
            assert.deepStrictEqual(
                {
                    ...devRegistry,
                    engineVersion: '0.0.0',
                },
                JSON.parse(SNAPSHOT_REGISTRY),
                'dev-repo: no other key of the registry of workspaces changes',
            );
            assert.match(
                devOut,
                /Engine Version snapshot synced/,
                'dev-repo: sync must run and log',
            );

            const consumerOut = runWrite(consumerDir);
            assert.strictEqual(
                fs.readFileSync(path.join(consumerDir, '.magicspec', 'workspace.json'), 'utf8'),
                SNAPSHOT_REGISTRY,
                'consumer install: the registry of workspaces must be untouched',
            );
            assert.match(
                consumerOut,
                /sync-engine-snapshot\.js not found/,
                'consumer install: the skip must be logged, not silent',
            );
            assert.match(
                consumerOut,
                /Engine metadata and version updated/,
                'the rest of the write branch must still complete when only the snapshot script is absent',
            );
        } finally {
            cleanup(devRepoDir);
            cleanup(consumerDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5b-ter. scripts/sync-engine-snapshot.js — the snapshot lives in the registry of
    //         workspaces alone: the key is added when missing, no other key and no
    //         global registry is touched, and an absent registry is a warning, not a file.
    // ───────────────────────────────────────────────────────────────────────────
    test('sync-engine-snapshot.js adds the engineVersion key, leaves the rest and the global registry alone, and creates nothing when there is no registry of workspaces', () => {
        const tempDir = createTempWorkspace();
        try {
            const version = fs
                .readFileSync(path.join(tempDir, 'skills', 'magicspec', '.version'), 'utf8')
                .trim();
            const script = path.join(tempDir, 'scripts', 'sync-engine-snapshot.js');
            const run = () =>
                spawnSync(
                    process.execPath,
                    [
                        script,
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                );
            const registryPath = path.join(tempDir, '.magicspec', 'workspace.json');
            const indexPath = path.join(tempDir, '.magicspec', 'INDEX.md');

            // No registry of workspaces: a warning and no file.
            const absent = run();
            assert.strictEqual(absent.status, 0, 'an absent registry must not fail the run');
            assert.match(absent.stderr, /workspace\.json not found/, 'the skip is logged');
            assert.ok(!fs.existsSync(registryPath), 'no registry of workspaces is created');

            // A registry without the key, beside a global registry holding an old snapshot.
            fs.mkdirSync(path.dirname(registryPath), {
                recursive: true,
            });
            const original = JSON.parse(SNAPSHOT_REGISTRY);
            delete original.engineVersion;
            fs.writeFileSync(registryPath, `${JSON.stringify(original, null, 2)}\n`);
            const index = '# Index\n\n**Engine Version:** 0.0.0\n';
            fs.writeFileSync(indexPath, index);

            const written = run();
            assert.strictEqual(written.status, 0, 'the writer exits 0');
            assert.deepStrictEqual(
                JSON.parse(fs.readFileSync(registryPath, 'utf8')),
                {
                    ...original,
                    engineVersion: version,
                },
                'the key is added with the engine version and nothing else changes',
            );
            assert.strictEqual(
                fs.readFileSync(indexPath, 'utf8'),
                index,
                'the global registry is no place of the snapshot and is not written',
            );

            // A second run changes nothing.
            const before = fs.readFileSync(registryPath, 'utf8');
            assert.strictEqual(run().status, 0);
            assert.strictEqual(fs.readFileSync(registryPath, 'utf8'), before, 'idempotent');
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5b-bis. update-engine-meta.js / check-prerequisites.js — a user
    //         installation cannot resolve engine drift, and must say so.
    //
    //     A release ships `skills/magicspec/` only, so a user installation has no manifest
    //     builder. The write branch used to bump `skills/magicspec/.version` anyway, print
    //     "Engine metadata and version updated", and leave the manifest — and
    //     therefore the warning that sent the operator there — exactly as it
    //     was. Every retry moved the version again. The version is the signal
    //     Engine Upgrade Detection reads as "the engine was replaced under this
    //     project", so a local bump reads as a phantom upgrade.
    // ───────────────────────────────────────────────────────────────────────────

    // createTempWorkspace mirrors scripts by default (the dev-repo shape), so
    // the user-installation shape is that fixture with dev/ removed AFTER the
    // manifest is built — the order a release ships in. `spec.md` and `task.md`
    // are the two files the field report named: one edited, one with its line
    // endings converted (the check cannot tell the two apart, and must not have to).
    // Two engine files drift after the manifest is built: spec.md gets a content edit and task.md
    // either a content edit too (the default) or only a conversion to CRLF (`taskEndingsOnly`).
    // A conversion alone is not drift: a checkout that converts line endings does it to every file.
    const makeDriftedEngine = (tempDir, { userInstallation, taskEndingsOnly = false }) => {
        fs.writeFileSync(path.join(tempDir, 'skills', 'magicspec', 'spec.md'), '# spec\n');
        fs.writeFileSync(path.join(tempDir, 'skills', 'magicspec', 'task.md'), '# task\n');
        generateChecksums(tempDir);
        if (userInstallation)
            fs.rmSync(path.join(tempDir, 'scripts'), {
                recursive: true,
                force: true,
            });
        fs.appendFileSync(
            path.join(tempDir, 'skills', 'magicspec', 'spec.md'),
            '<!-- local note -->\n',
        );
        fs.writeFileSync(
            path.join(tempDir, 'skills', 'magicspec', 'task.md'),
            taskEndingsOnly ? '# task\r\n' : '# task\n<!-- local note -->\n',
        );
    };

    // stdout and stderr merged, and a non-zero exit returned instead of thrown:
    // these cases assert on the refusal's message and status, not just success.
    const runMeta = (tempDir, script, ...args) => {
        const res = spawnSync(
            process.execPath,
            [
                path.join(tempDir, 'skills', 'magicspec', 'scripts', script),
                ...args,
            ],
            {
                cwd: tempDir,
                encoding: 'utf8',
            },
        );
        return {
            status: res.status,
            out: `${res.stdout || ''}${res.stderr || ''}`,
        };
    };

    test('update-engine-meta write mode is refused in a user installation: no version bump, no manifest rewrite, non-zero exit', () => {
        const tempDir = createTempWorkspace();
        try {
            makeDriftedEngine(tempDir, {
                userInstallation: true,
            });
            const versionPath = path.join(tempDir, 'skills', 'magicspec', '.version');
            const checksumsPath = path.join(tempDir, 'skills', 'magicspec', '.checksums');
            const manifestBefore = fs.readFileSync(checksumsPath, 'utf8');

            // Twice on purpose: the hazard was a ratchet — each retry of the
            // suggested fix moved the version again while the drift stayed.
            for (const attempt of [
                1,
                2,
            ]) {
                // Through the executor, as the warning's own hint invokes it.
                const run = runMeta(tempDir, 'executor.js', 'update-engine-meta');
                assert.notStrictEqual(
                    run.status,
                    0,
                    `attempt ${attempt}: drift that cannot be resolved must not exit 0`,
                );
                assert.match(
                    run.out,
                    /spec\.md/,
                    `attempt ${attempt}: the drifted files must be named`,
                );
                assert.match(
                    run.out,
                    /task\.md/,
                    `attempt ${attempt}: the drifted files must be named`,
                );
                assert.match(
                    run.out,
                    /release archive/,
                    `attempt ${attempt}: the only real remedy must be stated`,
                );
                assert.doesNotMatch(
                    run.out,
                    /Engine metadata and version updated/,
                    `attempt ${attempt}: must not claim a success that changed nothing`,
                );
            }

            assert.strictEqual(
                fs.readFileSync(versionPath, 'utf8').trim(),
                '1.0.0',
                'the engine version must not move',
            );
            assert.strictEqual(
                fs.readFileSync(checksumsPath, 'utf8'),
                manifestBefore,
                'the manifest must be left untouched',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('update-engine-meta --check tells a user installation to restore from the release archive, and a dev repo to run update-engine-meta', () => {
        const userDir = createTempWorkspace();
        const devDir = createTempWorkspace();
        try {
            makeDriftedEngine(userDir, {
                userInstallation: true,
            });
            makeDriftedEngine(devDir, {
                userInstallation: false,
            });

            const user = runMeta(userDir, 'update-engine-meta.js', '--check');
            assert.strictEqual(
                user.status,
                1,
                'drift must fail --check (the pre-commit hook relies on it)',
            );
            assert.match(user.out, /release archive/, 'user installation: the remedy is a restore');
            assert.doesNotMatch(
                user.out,
                /update-engine-meta/,
                'user installation: must not point at a command it cannot use — regenerating the manifest would mask the change',
            );

            const dev = runMeta(devDir, 'update-engine-meta.js', '--check');
            assert.strictEqual(dev.status, 1, 'dev repo: drift must fail --check');
            assert.match(
                dev.out,
                /update-engine-meta/,
                'dev repo: update-engine-meta is the remedy and must stay named',
            );
        } finally {
            cleanup(userDir);
            cleanup(devDir);
        }
    });

    test('check-prerequisites ENGINE_INTEGRITY names the release archive in a user installation, and update-engine-meta in a dev repo', () => {
        const userDir = createTempWorkspace();
        const devDir = createTempWorkspace();
        try {
            makeDriftedEngine(userDir, {
                userInstallation: true,
            });
            makeDriftedEngine(devDir, {
                userInstallation: false,
            });
            const integrity = (tempDir) =>
                runCheckPrerequisites(tempDir).warnings.filter(
                    (w) => w.type === 'ENGINE_INTEGRITY',
                );

            const user = integrity(userDir);
            assert.deepStrictEqual(
                user.map((w) => w.message.match(/'skills\/magicspec\/([^']+)'/)[1]).sort(),
                [
                    'spec.md',
                    'task.md',
                ],
                'user installation: exactly the two drifted files are reported',
            );
            for (const w of user) {
                assert.match(w.message, /release archive/, `user installation: ${w.message}`);
                assert.strictEqual(
                    w.fix,
                    null,
                    'user installation: there is no automated fix to suggest',
                );
            }

            const dev = integrity(devDir);
            assert.strictEqual(dev.length, 2, 'dev repo: the same two files are reported');
            for (const w of dev) {
                assert.match(
                    w.fix,
                    /update-engine-meta/,
                    'dev repo: update-engine-meta stays the suggested fix',
                );
            }
        } finally {
            cleanup(userDir);
            cleanup(devDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5b-bis. A manifested engine file that is gone is drift, reported by the
    //         pre-flight as the update check already reports it.
    //
    //     The two checks read the same manifest and disagreed: the pre-flight
    //     hashed only the files that exist, so a deleted one produced no finding
    //     while `--check` failed on it.
    // ───────────────────────────────────────────────────────────────────────────
    const INTEGRITY_STATES = [
        'untouched',
        'modified',
        'deleted',
    ];

    // A layout whose manifest matches the engine, then put in one of three
    // states. `.magicspec/` is present so that `ok` reflects the integrity story
    // alone: true for the untouched layout.
    const makeIntegrityLayout = (tempDir, { userInstallation, state }) => {
        fs.writeFileSync(path.join(tempDir, 'skills', 'magicspec', 'spec.md'), '# spec\n');
        fs.writeFileSync(path.join(tempDir, 'skills', 'magicspec', 'task.md'), '# task\n');
        fs.mkdirSync(path.join(tempDir, '.magicspec'), {
            recursive: true,
        });
        fs.writeFileSync(
            path.join(tempDir, '.magicspec', 'workspace.json'),
            JSON.stringify({
                workspaces: {},
            }),
        );
        generateChecksums(tempDir);
        if (userInstallation)
            fs.rmSync(path.join(tempDir, 'scripts'), {
                recursive: true,
                force: true,
            });
        if (state === 'modified')
            fs.appendFileSync(
                path.join(tempDir, 'skills', 'magicspec', 'spec.md'),
                '<!-- local note -->\n',
            );
        if (state === 'deleted') fs.rmSync(path.join(tempDir, 'skills', 'magicspec', 'task.md'));
        if (state === 'added' || state === 'ignored')
            writeTreeFiles(tempDir, {
                'skills/magicspec/references/mine.md': '# mine\n',
            });
        if (state === 'ignored')
            fs.writeFileSync(path.join(tempDir, '.gitignore'), '/skills/magicspec/\n');
    };

    const integrityVerdicts = (tempDir) => {
        const pre = runCheckPrerequisites(tempDir);
        return {
            ok: pre.ok,
            findings: pre.warnings.filter((w) => w.type === 'ENGINE_INTEGRITY'),
            checkStatus: runMeta(tempDir, 'update-engine-meta.js', '--check').status,
        };
    };

    test('pre-flight and update-engine-meta --check agree on an untouched, a modified and a deleted layout, in a developer repository and in a user installation', () => {
        for (const userInstallation of [
            false,
            true,
        ]) {
            for (const state of INTEGRITY_STATES) {
                const tempDir = createTempWorkspace();
                try {
                    makeIntegrityLayout(tempDir, {
                        userInstallation,
                        state,
                    });
                    const verdict = integrityVerdicts(tempDir);
                    const label = `${userInstallation ? 'user installation' : 'developer repository'}, ${state}`;
                    if (state === 'untouched') {
                        assert.deepStrictEqual(
                            verdict.findings,
                            [],
                            `${label}: no integrity finding`,
                        );
                        assert.strictEqual(verdict.ok, true, `${label}: the pre-flight is clean`);
                        assert.strictEqual(verdict.checkStatus, 0, `${label}: --check is clean`);
                    } else {
                        assert.strictEqual(
                            verdict.findings.length,
                            1,
                            `${label}: exactly one finding`,
                        );
                        assert.strictEqual(
                            verdict.ok,
                            false,
                            `${label}: the pre-flight reports drift`,
                        );
                        assert.notStrictEqual(
                            verdict.checkStatus,
                            0,
                            `${label}: --check reports drift`,
                        );
                    }
                } finally {
                    cleanup(tempDir);
                }
            }
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5b-quater. The workflows that read a set start from check-docs, not from
    //            check-prerequisites, so an altered engine built a project with
    //            no word said about it.
    // ───────────────────────────────────────────────────────────────────────────

    // The words of an installation's remedy: the command that restores the engine, then the archive.
    const assertRemedy = (/** @type {string} */ text, /** @type {string} */ label) => {
        const command = text.indexOf('/magicspec update');
        assert.ok(command >= 0, `${label}: the command is named: ${text}`);
        assert.ok(text.indexOf('/magicspec update edge') > command, `${label}: and edge`);
        assert.ok(text.indexOf('release archive') > command, `${label}: the archive after it`);
    };

    // A registered workspace whose set holds one fault, so the checker has a finding and exit 1
    // that the warning must leave as they are.
    const runCheckDocs = (tempDir, { faulty = true } = {}) => {
        writeTreeFiles(tempDir, {
            '.magicspec/workspace.json': JSON.stringify({
                default: 'main',
                workspaces: {
                    main: {
                        format: '4',
                    },
                },
            }),
            ...(faulty && {
                '.magicspec/main/spec/x.md': '# x\n',
            }),
        });
        const res = spawnSync(
            process.execPath,
            [
                path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                'check-docs',
                '--workspace=main',
            ],
            {
                cwd: tempDir,
                encoding: 'utf8',
            },
        );
        const lines = res.stderr.split('\n');
        return {
            status: res.status,
            stdout: res.stdout,
            warnings: lines.filter((line) => line.startsWith('[ENGINE_INTEGRITY]')),
        };
    };

    test('a file added to the engine folder is drift for both pre-flights and the integrity check, and one the project ignores is not (integrity.4, C147)', () => {
        for (const userInstallation of [
            false,
            true,
        ]) {
            for (const state of [
                'added',
                'ignored',
            ]) {
                const tempDir = createTempWorkspace();
                try {
                    makeIntegrityLayout(tempDir, {
                        userInstallation,
                        state,
                    });
                    const label = `${userInstallation ? 'user installation' : 'developer repository'}, ${state}`;
                    const { ok, findings, checkStatus } = integrityVerdicts(tempDir);
                    const { status, warnings } = runCheckDocs(tempDir);
                    assert.strictEqual(status, 1, `${label}: the finding of the set decides`);
                    if (state === 'ignored') {
                        assert.deepStrictEqual(findings, [], label);
                        assert.deepStrictEqual(warnings, [], label);
                        assert.strictEqual(checkStatus, 0, label);
                        continue;
                    }
                    assert.strictEqual(ok, false, `${label}: the pre-flight fails`);
                    assert.deepStrictEqual(
                        findings.map((w) => w.message.split('.md')[0]),
                        [
                            "'skills/magicspec/references/mine",
                        ],
                        label,
                    );
                    assert.match(findings[0].message, /mine\.md' was added locally/, label);
                    assert.match(warnings[0], /: references\/mine\.md \(added\)\./, label);
                    assert.strictEqual(checkStatus, 1, label);
                } finally {
                    cleanup(tempDir);
                }
            }
        }
    });

    /** The short name Windows gives a folder, such as `MAGIC-~1`, or null where it gives none. */
    const shortNameOf = (/** @type {string} */ dir) => {
        if (process.platform !== 'win32') return null;
        const res = spawnSync(
            process.env.ComSpec || 'cmd.exe',
            [
                '/d',
                '/c',
                `for %I in ("${dir}") do @echo %~sI`,
            ],
            {
                encoding: 'utf8',
                windowsVerbatimArguments: true,
            },
        );
        const short = res.stdout.trim();
        return res.status === 0 && short && short.toLowerCase() !== dir.toLowerCase()
            ? short
            : null;
    };

    test('an ignored file stays ignored when the path to the project holds a short Windows name, and one that is not ignored is still named (integrity.1, C166)', (t) => {
        const tempDir = createTempWorkspace();
        try {
            const short = shortNameOf(tempDir);
            if (short === null) {
                t.skip('this system gives the folder no short name');
                return;
            }
            makeIntegrityLayout(short, {
                userInstallation: true,
                state: 'untouched',
            });
            writeTreeFiles(short, {
                '.gitignore': '.foreign-cache/\n',
                'skills/magicspec/.foreign-cache/data.bin': 'volatile',
            });
            const quiet = runMeta(short, 'update-engine-meta.js', '--check');
            assert.strictEqual(quiet.status, 0, quiet.out);
            assert.deepStrictEqual(runCheckDocs(short).warnings, []);

            writeTreeFiles(short, {
                'skills/magicspec/references/mine.md': '# mine\n',
            });
            const named = runMeta(short, 'update-engine-meta.js', '--check');
            assert.strictEqual(named.status, 1, named.out);
            assert.match(named.out, /references\/mine\.md/);
            assert.doesNotMatch(named.out, /foreign-cache/);
            assert.match(runCheckDocs(short).warnings[0], /: references\/mine\.md \(added\)\./);
        } finally {
            cleanup(tempDir);
        }
    });

    test('a file that the system leaves in every folder it shows is no change of the engine, in any letter case (integrity.1, C153)', () => {
        const tempDir = createTempWorkspace();
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: true,
                state: 'untouched',
            });
            writeTreeFiles(tempDir, {
                'skills/magicspec/.DS_Store': '',
                'skills/magicspec/references/thumbs.db': '',
                'skills/magicspec/scripts/Desktop.ini': '',
            });
            const { findings, checkStatus } = integrityVerdicts(tempDir);
            assert.deepStrictEqual(findings, []);
            assert.deepStrictEqual(runCheckDocs(tempDir).warnings, []);
            assert.strictEqual(checkStatus, 0);
            // A name that only holds one of them is a file like any other.
            writeTreeFiles(tempDir, {
                'skills/magicspec/my.DS_Store': '',
            });
            assert.match(integrityVerdicts(tempDir).findings[0].message, /my\.DS_Store/);
        } finally {
            cleanup(tempDir);
        }
    });

    test('a link in the engine folder is an added file that is named and not followed, and hides no changed file beside it (integrity.1, C155)', () => {
        const tempDir = createTempWorkspace();
        const engine = path.join(tempDir, 'skills', 'magicspec');
        const links = [
            'gone',
            'templates-again',
        ].map((name) => path.join(engine, name));
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: true,
                state: 'modified',
            });
            fs.symlinkSync(path.join(tempDir, 'nowhere'), links[0], 'junction');
            fs.symlinkSync(path.join(engine, 'scripts'), links[1], 'junction');
            assert.deepStrictEqual(
                integrityVerdicts(tempDir).findings.map((w) =>
                    /magicspec\/(\S+)' (?:has been|was) (\w+)/.exec(w.message)?.slice(1),
                ),
                [
                    [
                        'spec.md',
                        'modified',
                    ],
                    [
                        'gone',
                        'added',
                    ],
                    [
                        'templates-again',
                        'added',
                    ],
                ],
            );
            assert.match(
                runCheckDocs(tempDir).warnings[0],
                /spec\.md \(modified\), gone \(added\), templates-again \(added\)\./,
            );
            const check = runMeta(tempDir, 'update-engine-meta.js', '--check');
            assert.strictEqual(check.status, 1);
            for (const name of [
                'spec.md',
                'gone',
                'templates-again',
            ])
                assert.ok(check.out.includes(`Detected change in: ${name}`), check.out);
        } finally {
            for (const link of links) removeLink(link);
            cleanup(tempDir);
        }
    });

    /**
     * Runs a step whose programs meet files that cannot be read, as when another program holds one.
     *
     * @template T
     * @param {string} dir - The fixture; what is preloaded is written into it.
     * @param {Record<string, number>} refused - How many reads of a file fail, by the end of its path.
     * @param {() => T} step
     * @returns {T}
     */
    const withRefusedReads = (dir, refused, step) => {
        const preload = path.join(dir, 'refused-reads.cjs');
        fs.writeFileSync(
            preload,
            `const fs = require('node:fs');
const left = ${JSON.stringify(refused)};
const read = fs.readFileSync;
fs.readFileSync = (file, ...rest) => {
    const name = Object.keys(left).find((end) => String(file).replaceAll('\\\\', '/').endsWith(end));
    if (name && left[name]-- > 0)
        throw Object.assign(new Error('EBUSY: resource busy or locked, open'), { code: 'EBUSY' });
    return read(file, ...rest);
};
`,
        );
        const before = process.env.NODE_OPTIONS;
        process.env.NODE_OPTIONS = `--require "${preload.replaceAll('\\', '/')}"`;
        try {
            return step();
        } finally {
            if (before === undefined) delete process.env.NODE_OPTIONS;
            else process.env.NODE_OPTIONS = before;
            fs.rmSync(preload);
        }
    };
    const ALWAYS = 1_000_000;

    test('an engine file that another program holds for a moment is no change, and one that stays unreadable is named as such and hides no other (integrity.1, C159)', () => {
        const tempDir = createTempWorkspace();
        const engine = path.join(tempDir, 'skills', 'magicspec');
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: true,
                state: 'untouched',
            });
            const check = () => runMeta(tempDir, 'update-engine-meta.js', '--check');
            const held = withRefusedReads(
                tempDir,
                {
                    'magicspec/task.md': 3,
                },
                check,
            );
            assert.strictEqual(held.status, 0, held.out);

            fs.appendFileSync(path.join(engine, 'spec.md'), 'changed\n');
            /** @param {string} label @param {<T>(step: () => T) => T} within */
            const namesBoth = (label, within) => {
                const { status, out } = within(check);
                assert.strictEqual(status, 1, label);
                assert.match(out, /Detected change in: spec\.md$/m, label);
                assert.match(out, /Detected change in: task\.md \(cannot be read: E\w+\)$/m, label);
                assert.match(
                    within(() => runCheckDocs(tempDir)).warnings[0] ?? '',
                    /spec\.md \(modified\), task\.md \(cannot be read\)\./,
                    label,
                );
                assert.deepStrictEqual(
                    within(() => runCheckPrerequisites(tempDir))
                        .warnings.filter((w) => w.type === 'ENGINE_INTEGRITY')
                        .map((w) =>
                            /magicspec\/(\S+)' (has been modified|cannot be read)/
                                .exec(w.message)
                                ?.slice(1),
                        ),
                    [
                        [
                            'spec.md',
                            'has been modified',
                        ],
                        [
                            'task.md',
                            'cannot be read',
                        ],
                    ],
                    label,
                );
            };
            namesBoth('a file that stays held', (step) =>
                withRefusedReads(
                    tempDir,
                    {
                        'magicspec/task.md': ALWAYS,
                    },
                    step,
                ),
            );
            fs.rmSync(path.join(engine, 'task.md'));
            fs.mkdirSync(path.join(engine, 'task.md'));
            namesBoth('a folder in its place', (step) => step());
        } finally {
            cleanup(tempDir);
        }
    });

    test('many engine files that stay unreadable are waited for no longer than one (integrity.1, C159)', () => {
        const tempDir = createTempWorkspace();
        try {
            const names = Array.from(
                {
                    length: 20,
                },
                (_, i) => `many/f${i}.md`,
            );
            writeTreeFiles(
                tempDir,
                Object.fromEntries(
                    names.map((name) => [
                        `skills/magicspec/${name}`,
                        name,
                    ]),
                ),
            );
            makeIntegrityLayout(tempDir, {
                userInstallation: true,
                state: 'untouched',
            });
            const timed = (/** @type {Record<string, number>} */ refused) =>
                withRefusedReads(tempDir, refused, () => {
                    const start = performance.now();
                    const { status, out } = runMeta(tempDir, 'update-engine-meta.js', '--check');
                    return {
                        status,
                        out,
                        time: performance.now() - start,
                    };
                });
            const none = timed({});
            assert.strictEqual(none.status, 0, none.out);
            const all = timed(
                Object.fromEntries(
                    names.map((name) => [
                        name,
                        ALWAYS,
                    ]),
                ),
            );
            assert.strictEqual(all.status, 1);
            for (const name of names) assert.ok(all.out.includes(`${name} (cannot be read`), name);
            assert.ok(all.time - none.time < 2000, `${all.time} against ${none.time} ms`);
        } finally {
            cleanup(tempDir);
        }
    });

    /**
     * Puts a link in the place of an engine file.
     *
     * @param {string} tempDir
     * @param {string} name - The file, relative to the engine folder; it moves out of the folder.
     * @returns {string|null} Where the content is now, or null when the system refuses the link.
     */
    const linkInPlace = (tempDir, name) => {
        const file = path.join(tempDir, 'skills', 'magicspec', name);
        const moved = path.join(tempDir, `moved-${name}`);
        fs.copyFileSync(file, moved);
        fs.rmSync(file);
        try {
            fs.symlinkSync(moved, file, 'file');
        } catch {
            return null;
        }
        return moved;
    };

    test('a link in the place of a listed file is judged by the content it leads to (integrity.1, C158)', (t) => {
        const tempDir = createTempWorkspace();
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: true,
                state: 'untouched',
            });
            const moved = linkInPlace(tempDir, 'task.md');
            if (moved === null) {
                t.skip('this system refuses a link to a file');
                return;
            }
            const same = runMeta(tempDir, 'update-engine-meta.js', '--check');
            assert.strictEqual(same.status, 0, same.out);
            fs.appendFileSync(moved, 'changed\n');
            const other = runMeta(tempDir, 'update-engine-meta.js', '--check');
            assert.strictEqual(other.status, 1);
            assert.match(other.out, /Detected change in: task\.md$/m);
        } finally {
            cleanup(tempDir);
        }
    });

    /** Runs the version event in a developer repository and expects it to refuse, with nothing written. */
    const assertRefused = (/** @type {string} */ tempDir, /** @type {RegExp} */ named) => {
        const engine = path.join(tempDir, 'skills', 'magicspec');
        const kept = () =>
            [
                '.version',
                '.checksums',
            ].map((name) => fs.readFileSync(path.join(engine, name), 'utf8'));
        const before = kept();
        const { status, out } = runMeta(tempDir, 'update-engine-meta.js');
        assert.strictEqual(status, 1, out);
        assert.match(out, named);
        assert.match(out, /Nothing was changed/);
        assert.deepStrictEqual(kept(), before, 'the version and the manifest are as they were');
    };

    test('the version event names a link in the engine folder and changes nothing, and raises the version once when the link is gone or the project ignores it (integrity.2, C163)', () => {
        const tempDir = createTempWorkspace();
        const engine = path.join(tempDir, 'skills', 'magicspec');
        const link = path.join(engine, 'gone');
        const version = () => fs.readFileSync(path.join(engine, '.version'), 'utf8');
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: false,
                state: 'untouched',
            });
            fs.symlinkSync(path.join(tempDir, 'nowhere'), link, 'junction');
            assertRefused(tempDir, /gone is a link/);

            fs.writeFileSync(path.join(tempDir, '.gitignore'), '/skills/magicspec/gone\n');
            fs.appendFileSync(path.join(engine, 'spec.md'), 'changed\n');
            const ignored = runMeta(tempDir, 'update-engine-meta.js');
            assert.strictEqual(ignored.status, 0, ignored.out);
            assert.strictEqual(version(), '1.0.1');

            fs.rmSync(path.join(tempDir, '.gitignore'));
            fs.appendFileSync(path.join(engine, 'spec.md'), 'again\n');
            assertRefused(tempDir, /gone is a link/);
            removeLink(link);
            const run = runMeta(tempDir, 'update-engine-meta.js');
            assert.strictEqual(run.status, 0, run.out);
            assert.strictEqual(version(), '1.0.2');
            assert.strictEqual(runMeta(tempDir, 'update-engine-meta.js', '--check').status, 0);
        } finally {
            removeLink(link);
            cleanup(tempDir);
        }
    });

    test('the version event names a link in the place of a listed file, though its content is the listed one, and changes nothing (integrity.2, C163)', (t) => {
        const tempDir = createTempWorkspace();
        try {
            writeTreeFiles(tempDir, {
                'skills/magicspec/SKILL.md': '# skill\n',
            });
            makeIntegrityLayout(tempDir, {
                userInstallation: false,
                state: 'modified',
            });
            if (linkInPlace(tempDir, 'SKILL.md') === null) {
                t.skip('this system refuses a link to a file');
                return;
            }
            assertRefused(tempDir, /SKILL\.md is a link/);
        } finally {
            cleanup(tempDir);
        }
    });

    test('the version event names a file that cannot be read and changes nothing (integrity.2, C159)', () => {
        const tempDir = createTempWorkspace();
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: false,
                state: 'modified',
            });
            withRefusedReads(
                tempDir,
                {
                    'magicspec/spec.md': ALWAYS,
                },
                () => assertRefused(tempDir, /spec\.md cannot be read \(EBUSY\)/),
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('the manifest lists neither a file of the system nor a link of the engine folder, and every other file as before (maintenance.1, C153, C155)', () => {
        const tempDir = createTempWorkspace();
        const engine = path.join(tempDir, 'skills', 'magicspec');
        const link = path.join(engine, 'gone');
        try {
            writeTreeFiles(tempDir, {
                'skills/magicspec/spec.md': '# spec\n',
            });
            generateChecksums(tempDir);
            const manifest = path.join(engine, '.checksums');
            const before = fs.readFileSync(manifest, 'utf8');
            assert.ok(before.includes('"spec.md"'));
            writeTreeFiles(tempDir, {
                'skills/magicspec/.DS_Store': '',
            });
            fs.symlinkSync(path.join(tempDir, 'nowhere'), link, 'junction');
            generateChecksums(tempDir);
            assert.strictEqual(fs.readFileSync(manifest, 'utf8'), before);
        } finally {
            removeLink(link);
            cleanup(tempDir);
        }
    });

    test('update-engine-meta names each changed, added and missing file with the one remedy of an installation, with --check and without, and writes nothing (integrity.2, C151)', () => {
        const tempDir = createTempWorkspace();
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: true,
                state: 'modified',
            });
            const engine = path.join(tempDir, 'skills', 'magicspec');
            fs.writeFileSync(path.join(engine, 'mine.md'), '# mine\n');
            const engineFiles = () => treeDigest(engine);
            const drifted = engineFiles();
            const missing = path.join(engine, 'task.md');
            for (const without of [
                false,
                true,
            ]) {
                if (without) fs.rmSync(missing);
                const before = engineFiles();
                for (const args of [
                    [
                        '--check',
                    ],
                    [],
                ]) {
                    const run = runMeta(tempDir, 'update-engine-meta.js', ...args);
                    const label = `${without ? 'with' : 'without'} a missing file, ${args[0] ?? 'write'}`;
                    assert.strictEqual(run.status, 1, label);
                    assert.match(run.out, /Detected change in: spec\.md/, label);
                    assert.match(run.out, /Detected change in: mine\.md/, label);
                    if (without) assert.match(run.out, /Missing engine file: task\.md/, label);
                    assertRemedy(run.out, label);
                    assert.deepStrictEqual(engineFiles(), before, `${label}: nothing written`);
                }
            }
            assert.notDeepStrictEqual(engineFiles(), drifted);
            fs.rmSync(path.join(engine, '.checksums'));
            assertRemedy(runMeta(tempDir, 'update-engine-meta.js', '--check').out, 'no manifest');
        } finally {
            cleanup(tempDir);
        }
    });

    test('both pre-flights name the update command before the archive in an installation, and the version event in the repository of the engine (integrity.7, C151)', () => {
        for (const state of [
            'modified',
            'deleted',
            'added',
            'unlisted',
        ]) {
            for (const userInstallation of [
                false,
                true,
            ]) {
                const tempDir = createTempWorkspace();
                try {
                    alteredLayout(tempDir, userInstallation, state);
                    const [finding] = integrityVerdicts(tempDir).findings;
                    const [warning] = runCheckDocs(tempDir).warnings;
                    if (userInstallation) {
                        assertRemedy(finding.message, `check-prerequisites, ${state}`);
                        assertRemedy(warning, `check-docs, ${state}`);
                        continue;
                    }
                    assert.match(finding.fix, /update-engine-meta/, state);
                    assert.match(warning, /executor\.js update-engine-meta/, state);
                    assert.doesNotMatch(finding.message + warning, /release archive/, state);
                } finally {
                    cleanup(tempDir);
                }
            }
        }
    });

    test('the five reports of an altered engine in an installation name the update command before the archive: both pre-flights, the integrity check, the synchronization and the hook (integrity.7, C151)', () => {
        const tempDir = createTempWorkspace();
        const git = (...args) =>
            spawnSync(
                'git',
                [
                    '-c',
                    'user.name=t',
                    '-c',
                    'user.email=t@example.com',
                    ...args,
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
        try {
            makeIntegrityLayout(tempDir, {
                userInstallation: true,
                state: 'untouched',
            });
            assert.strictEqual(git('init', '-q').status, 0);
            assert.strictEqual(runMeta(tempDir, 'executor.js', 'install-hooks').status, 0);
            fs.appendFileSync(path.join(tempDir, 'skills', 'magicspec', 'spec.md'), 'mine\n');
            assertRemedy(runCheckDocs(tempDir).warnings.join('\n'), 'check-docs');
            assertRemedy(
                runMeta(tempDir, 'executor.js', 'check-prerequisites').out,
                'check-prerequisites',
            );
            assertRemedy(
                runMeta(tempDir, 'executor.js', 'update-engine-meta', '--check').out,
                'update-engine-meta --check',
            );
            assertRemedy(runMeta(tempDir, 'executor.js', 'sync', '--dry-run').out, 'sync');
            const commit = git('commit', '--allow-empty', '-m', 'x');
            assert.notStrictEqual(commit.status, 0, 'the hook stops the commit');
            const own = commit.stderr
                .split('\n')
                .concat(commit.stdout.split('\n'))
                .filter((line) => line.startsWith('[Magic Sync]'))
                .join('\n');
            assertRemedy(own, 'the hook in its own words');
        } finally {
            cleanup(tempDir);
        }
    });

    const alteredLayout = (tempDir, userInstallation, state) => {
        makeIntegrityLayout(tempDir, {
            userInstallation,
            state,
        });
        const engine = path.join(tempDir, 'skills', 'magicspec');
        if (state === 'endings') fs.writeFileSync(path.join(engine, 'task.md'), '# task\r\n');
        if (state === 'unlisted') fs.rmSync(path.join(engine, '.checksums'));
    };

    test('altered engine: check-docs names it in one warning, changing neither its findings nor its exit code', () => {
        const NAMED = {
            untouched: null,
            endings: null,
            modified:
                /1 file\(s\) of skills\/magicspec\/ differ from its manifest: spec\.md \(modified\)\./,
            deleted:
                /1 file\(s\) of skills\/magicspec\/ differ from its manifest: task\.md \(missing\)\./,
            unlisted: /'skills\/magicspec\/\.checksums' is missing\./,
        };
        for (const userInstallation of [
            false,
            true,
        ]) {
            let clean;
            for (const [state, named] of Object.entries(NAMED)) {
                const tempDir = createTempWorkspace();
                try {
                    alteredLayout(tempDir, userInstallation, state);
                    const run = runCheckDocs(tempDir);
                    const label = `${userInstallation ? 'user installation' : 'developer repository'}, ${state}`;
                    clean ??= run;
                    assert.strictEqual(run.status, 1, `${label}: the finding of the set decides`);
                    assert.strictEqual(run.stdout, clean.stdout, `${label}: same findings`);
                    if (!named) {
                        assert.deepStrictEqual(run.warnings, [], `${label}: no warning`);
                        continue;
                    }
                    assert.strictEqual(run.warnings.length, 1, `${label}: one warning`);
                    assert.match(run.warnings[0], named, label);
                    assert.match(
                        run.warnings[0],
                        userInstallation ? /release archive/ : /executor\.js update-engine-meta/,
                        `${label}: the remedy of the installation`,
                    );
                    if (userInstallation)
                        assert.doesNotMatch(run.warnings[0], /update-engine-meta/, label);
                } finally {
                    cleanup(tempDir);
                }
            }
        }
    });

    test('altered engine: past three files the warning gives the count of the rest, and the context load says what a workflow does with it', () => {
        const tempDir = createTempWorkspace();
        try {
            const cards = Object.fromEntries(
                [
                    'a',
                    'b',
                    'c',
                    'd',
                    'e',
                ].map((name) => [
                    `skills/magicspec/${name}.md`,
                    `# ${name}\n`,
                ]),
            );
            writeTreeFiles(tempDir, cards);
            generateChecksums(tempDir);
            for (const rel of Object.keys(cards))
                fs.appendFileSync(path.join(tempDir, rel), 'edited\n');

            fs.cpSync(
                path.join(__dirname, 'fixtures', 'document-set', 'sets', 'good'),
                path.join(tempDir, '.magicspec', 'main'),
                {
                    recursive: true,
                },
            );
            const { status, warnings } = runCheckDocs(tempDir, {
                faulty: false,
            });
            assert.strictEqual(status, 0, 'a set with no finding stays clean');
            assert.match(
                warnings[0],
                /5 file\(s\) .*: a\.md \(modified\), b\.md \(modified\), c\.md \(modified\) and 2 more\./,
            );
        } finally {
            cleanup(tempDir);
        }
        assert.match(
            fs.readFileSync(
                path.join(__dirname, '..', '..', 'skills', 'magicspec', 'references', 'context.md'),
                'utf8',
            ),
            /\[ENGINE_INTEGRITY\][^\n]*is no finding of the set and stops nothing: say it to the user in one line, once per invocation, and go on/,
        );
    });

    test('pre-flight names a deleted engine file as missing, with the remedy of the installation kind, and keeps the modified-file wording', () => {
        const devDir = createTempWorkspace();
        const userDir = createTempWorkspace();
        const editedDir = createTempWorkspace();
        try {
            makeIntegrityLayout(devDir, {
                userInstallation: false,
                state: 'deleted',
            });
            makeIntegrityLayout(userDir, {
                userInstallation: true,
                state: 'deleted',
            });
            makeIntegrityLayout(editedDir, {
                userInstallation: false,
                state: 'modified',
            });

            const [dev] = integrityVerdicts(devDir).findings;
            assert.match(
                dev.message,
                /^'skills\/magicspec\/task\.md' is missing locally\./,
                'the file is named as missing',
            );
            assert.match(
                dev.fix,
                /update-engine-meta/,
                'developer repository: update-engine-meta is the remedy',
            );
            assert.doesNotMatch(
                dev.message,
                /release archive/,
                'developer repository: no restore instruction',
            );

            const [user] = integrityVerdicts(userDir).findings;
            assert.match(
                user.message,
                /^'skills\/magicspec\/task\.md' is missing locally\./,
                'the file is named as missing',
            );
            assert.match(
                user.message,
                /release archive/,
                'user installation: the remedy is a restore',
            );
            assert.strictEqual(
                user.fix,
                null,
                'user installation: there is no automated fix to suggest',
            );

            const [edited] = integrityVerdicts(editedDir).findings;
            assert.match(
                edited.message,
                /^'skills\/magicspec\/spec\.md' has been modified locally/,
                'a modified file keeps its own wording',
            );
        } finally {
            cleanup(devDir);
            cleanup(userDir);
            cleanup(editedDir);
        }
    });

    test('describeManifestDelta tells a line-endings-only difference from a content difference, in both directions', () => {
        const tempDir = createTempWorkspace();
        try {
            const { describeManifestDelta } = requireFromFixture(tempDir, 'utils.js');
            const file = path.join(tempDir, 'probe.md');

            // [on disk, what the manifest recorded, expected verdict]
            const cases = [
                [
                    'a\r\nb\r\n',
                    'a\nb\n',
                    {
                        lineEndingsOnly: true,
                        found: 'CRLF',
                        expectedEol: 'LF',
                    },
                ],
                [
                    'a\nb\n',
                    'a\r\nb\r\n',
                    {
                        lineEndingsOnly: true,
                        found: 'LF',
                        expectedEol: 'CRLF',
                    },
                ],
                [
                    'a\r\nb\n',
                    'a\nb\n',
                    {
                        lineEndingsOnly: true,
                        found: 'mixed',
                        expectedEol: 'LF',
                    },
                ],
                [
                    'a\nc\n',
                    'a\nb\n',
                    {
                        lineEndingsOnly: false,
                        found: 'LF',
                        expectedEol: null,
                    },
                ],
                // Both differ: the content difference is the finding, the endings are incidental.
                [
                    'a\r\nc\r\n',
                    'a\nb\n',
                    {
                        lineEndingsOnly: false,
                        found: 'CRLF',
                        expectedEol: null,
                    },
                ],
            ];
            for (const [onDisk, recorded, want] of cases) {
                fs.writeFileSync(file, onDisk);
                const got = describeManifestDelta(file, sha256Hex(recorded));
                const label = JSON.stringify({
                    onDisk,
                    recorded,
                });
                assert.strictEqual(got.actual, sha256Hex(onDisk), `actual hash for ${label}`);
                assert.strictEqual(got.expected, sha256Hex(recorded), `expected hash for ${label}`);
                assert.strictEqual(
                    got.lineEndingsOnly,
                    want.lineEndingsOnly,
                    `lineEndingsOnly for ${label}`,
                );
                assert.strictEqual(got.found, want.found, `found for ${label}`);
                assert.strictEqual(got.expectedEol, want.expectedEol, `expectedEol for ${label}`);
            }

            // The verdict must not depend on multi-byte text surviving a round trip.
            fs.writeFileSync(file, 'summary — §1\r\n');
            assert.strictEqual(
                describeManifestDelta(file, sha256Hex('summary — §1\n')).lineEndingsOnly,
                true,
                'non-ASCII bytes must round-trip exactly',
            );

            // A vanished file is reported, never thrown: a diagnostic must not become a second failure.
            assert.strictEqual(
                describeManifestDelta(path.join(tempDir, 'absent.md'), sha256Hex('x')),
                null,
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('check-prerequisites ENGINE_INTEGRITY carries both hashes for a content edit, and a line-endings-only difference is one advisory finding, not drift', () => {
        const devDir = createTempWorkspace();
        const userDir = createTempWorkspace();
        try {
            makeDriftedEngine(devDir, {
                userInstallation: false,
                taskEndingsOnly: true,
            });
            makeDriftedEngine(userDir, {
                userInstallation: true,
                taskEndingsOnly: true,
            });
            const short = (text) => sha256Hex(text).slice(0, 12);

            for (const [label, tempDir] of [
                [
                    'dev repo',
                    devDir,
                ],
                [
                    'user installation',
                    userDir,
                ],
            ]) {
                const report = runCheckPrerequisites(tempDir);
                const byFile = Object.fromEntries(
                    report.warnings
                        .filter((w) => w.type === 'ENGINE_INTEGRITY')
                        .map((w) => [
                            w.message.match(/'skills\/magicspec\/([^']+)'/)[1],
                            w.message,
                        ]),
                );

                // task.md: converted to CRLF, otherwise identical to what the manifest recorded.
                assert.deepStrictEqual(
                    Object.keys(byFile),
                    [
                        'spec.md',
                    ],
                    `${label}: only the content edit is drift`,
                );
                const advisory = report.warnings.filter((w) => w.type === 'ENGINE_LINE_ENDINGS');
                assert.strictEqual(advisory.length, 1, `${label}: one advisory finding`);
                assert.match(
                    advisory[0].message,
                    /1 file\(s\) of .+ differ from the release only in line endings \(found CRLF\); they are treated as unchanged/,
                    `${label}: the advisory names the cause`,
                );

                // spec.md: edited. Content difference, plain wording, still both hashes.
                assert.doesNotMatch(
                    byFile['spec.md'],
                    /line endings/,
                    `${label}: a content edit must not be blamed on line endings`,
                );
                assert.ok(
                    byFile['spec.md'].includes(
                        `sha256 expected ${short('# spec\n')}, found ${short('# spec\n<!-- local note -->\n')}`,
                    ),
                    `${label}: both hashes must be recorded — ${byFile['spec.md']}`,
                );
            }
        } finally {
            cleanup(devDir);
            cleanup(userDir);
        }
    });

    test('update-engine-meta --check reports a content edit as drift and a line-endings-only difference as one information line', () => {
        const tempDir = createTempWorkspace();
        try {
            makeDriftedEngine(tempDir, {
                userInstallation: true,
                taskEndingsOnly: true,
            });
            const run = runMeta(tempDir, 'update-engine-meta.js', '--check');
            const lineFor = (name) =>
                run.out.split(/\r?\n/).find((l) => l.includes(`Detected change in: ${name}`));

            assert.ok(lineFor('spec.md'), 'the content edit is drift');
            assert.doesNotMatch(
                lineFor('spec.md'),
                /line endings/,
                'and is not blamed on line endings',
            );
            assert.strictEqual(lineFor('task.md'), undefined, 'a conversion alone is not drift');
            assert.match(
                run.out,
                /1 engine file\(s\) differ from the release only in line endings; they are treated as unchanged/,
            );
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // 5d. update-engine-meta.js --check stays strictly read-only even when
    //     workflows/ (outside its scope) has an uncommitted change. This is
    //     the boundary the write-path fix (5c) must not cross: --check is
    //     hardcoded into the user's pre-commit hook, so it must never gain a
    //     write side effect — that would turn every commit into a mutation.
    // ───────────────────────────────────────────────────────────────────────────
    test('update-engine-meta.js --check performs no write and never regenerates skills, even with a pending workflows/ change', () => {
        const tempDir = createTempWorkspace();
        try {
            generateChecksums(tempDir);

            const workflowsDir = path.join(tempDir, 'workflows');
            fs.mkdirSync(workflowsDir, {
                recursive: true,
            });
            fs.writeFileSync(
                path.join(workflowsDir, 'magic.example.md'),
                '---\nname: magic.example\ndescription: Does the original thing to the plan. Use when the user asks for the original thing.\n---\n\n# Example\n\nOriginal body.\n',
            );

            const metaScript = path.join(
                tempDir,
                'skills',
                'magicspec',
                'scripts',
                'update-engine-meta.js',
            );
            const versionPath = path.join(tempDir, 'skills', 'magicspec', '.version');
            const checksumsPath = path.join(tempDir, 'skills', 'magicspec', '.checksums');
            const skillPath = path.join(tempDir, 'skills', 'magic-example', 'SKILL.md');

            const versionBefore = fs.readFileSync(versionPath, 'utf8');
            const checksumsBefore = fs.readFileSync(checksumsPath, 'utf8');

            const checkOut = execSync(`node "${metaScript}" --check`, {
                cwd: tempDir,
                encoding: 'utf8',
            });

            assert.strictEqual(
                fs.readFileSync(versionPath, 'utf8'),
                versionBefore,
                '--check must never write skills/magicspec/.version',
            );
            assert.strictEqual(
                fs.readFileSync(checksumsPath, 'utf8'),
                checksumsBefore,
                '--check must never write skills/magicspec/.checksums',
            );
            assert.ok(
                !fs.existsSync(skillPath),
                '--check must never trigger skill regeneration — a write side effect on a read-only surface',
            );
            assert.match(checkOut, /No changes detected in skills\/magicspec\//);
        } finally {
            cleanup(tempDir);
        }
    });
};
