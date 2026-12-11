// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// FINALIZATION: STATE PATCHING, BLOCKED WORK, SIGNIFICANCE AND THE REPORT
// ═══════════════════════════════════════════════════════════════════════════
//
// The state update and the computation of the next step are in finalize-session.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');
const {
    TESTS_DIR,
    createTempWorkspace,
    requireFromFixture,
    cleanup,
    makeWorkspace,
    createFinalizeFixture,
    commitFixture,
} = require('./lib/base');

module.exports = () => {
    test('finalize.js writes the Next line of the live memory on the skip path (SC-2)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { designDir, wsDir, finalizePath } = createFinalizeFixture(tempDir);
            fs.writeFileSync(path.join(wsDir, 'plan.md'), '# Plan\n\n## M1 — Alpha\n');
            fs.writeFileSync(path.join(wsDir, 'memory', 'state.md'), '# State\n\n- Done: M1\n');
            // No whitelisted file changes after this baseline → skip path.
            commitFixture(tempDir);

            const out = execSync(`node "${finalizePath}" --workflow=task --workspace=main`, {
                cwd: tempDir,
                encoding: 'utf8',
            });

            assert.match(
                out,
                /No significant changes|Finalization complete/,
                'finalize should run on the skip path',
            );
            const state = fs.readFileSync(path.join(wsDir, 'memory', 'state.md'), 'utf8');
            assert.match(state, /^- Next: none$/m, 'the Next line is written on the skip path');
            assert.match(out, /All milestones are done — nothing pending/);
            // SC-3 retirement regression pins: the state write dirties the
            // tree (previously the SC-3 fallback's trigger condition), but no
            // commit-related output is ever emitted any more.
            assert.doesNotMatch(
                out,
                /Suggested commit message/i,
                'SC-3 retired: no commit suggestion is emitted',
            );
            assert.doesNotMatch(
                out,
                /Auto-commit/i,
                'SC-3 retired: no auto-commit notice is emitted',
            );
            assert.match(
                fs.readFileSync(path.join(designDir, '.version'), 'utf8'),
                /^0\.1\.0$/,
                'skip path does not bump the version',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize.js without git reports a run that changed nothing since the last one as not significant', () => {
        const tempDir = createTempWorkspace();
        try {
            const { wsDir, finalizePath } = createFinalizeFixture(tempDir);
            fs.writeFileSync(path.join(wsDir, 'plan.md'), '# Plan\n\n## M1 — Alpha\n');
            const run = () =>
                execSync(`node "${finalizePath}" --workflow=run --workspace=main`, {
                    cwd: tempDir,
                    encoding: 'utf8',
                });

            assert.match(run(), /Finalization complete/, 'the first run sees new documents');
            run();
            assert.match(
                run(),
                /No significant changes/,
                'the documents a wildcard names are compared with the last snapshot',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize.js resolveWorkspaceDir: an explicit --workspace or MAGIC_WORKSPACE always outranks MAGIC_WORKSPACE_DIR (workspace-scoping defect)', () => {
        const tempDir = createTempWorkspace();
        try {
            const finalize = requireFromFixture(tempDir, 'finalize.js');
            const designAbs = path.join(tempDir, '.magicspec');
            const savedDesignDir = process.env.MAGIC_WORKSPACE_DIR;
            const savedWorkspaceEnv = process.env.MAGIC_WORKSPACE;
            try {
                // A stale MAGIC_WORKSPACE_DIR naming a different workspace must never
                // win over an explicit --workspace flag.
                process.env.MAGIC_WORKSPACE_DIR = '.magicspec/other';
                delete process.env.MAGIC_WORKSPACE;
                assert.strictEqual(
                    finalize.resolveWorkspaceDir('engine', 'engine', designAbs),
                    path.join(designAbs, 'engine'),
                    'an explicit --workspace must win over a disagreeing MAGIC_WORKSPACE_DIR',
                );

                // Same precedence for MAGIC_WORKSPACE (no CLI flag, but the env
                // var that named `workspace` still outranks MAGIC_WORKSPACE_DIR).
                process.env.MAGIC_WORKSPACE = 'engine';
                assert.strictEqual(
                    finalize.resolveWorkspaceDir(null, 'engine', designAbs),
                    path.join(designAbs, 'engine'),
                    'MAGIC_WORKSPACE must win over a disagreeing MAGIC_WORKSPACE_DIR',
                );

                // Legitimate case: neither a flag nor MAGIC_WORKSPACE was given,
                // so MAGIC_WORKSPACE_DIR was itself the signal resolveWorkspace()
                // used to name `workspace` — it is trusted as the literal directory.
                delete process.env.MAGIC_WORKSPACE;
                process.env.MAGIC_WORKSPACE_DIR = '.magicspec/engine';
                assert.strictEqual(
                    finalize.resolveWorkspaceDir(null, 'engine', designAbs),
                    path.resolve(tempDir, '.magicspec/engine'),
                    'MAGIC_WORKSPACE_DIR is authoritative only when it is the sole naming signal',
                );
            } finally {
                if (savedDesignDir === undefined) delete process.env.MAGIC_WORKSPACE_DIR;
                else process.env.MAGIC_WORKSPACE_DIR = savedDesignDir;
                if (savedWorkspaceEnv === undefined) delete process.env.MAGIC_WORKSPACE;
                else process.env.MAGIC_WORKSPACE = savedWorkspaceEnv;
            }
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize.js does not let a stale MAGIC_WORKSPACE_DIR redirect the live memory away from an explicit --workspace (workspace-scoping defect)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { wsDir, finalizePath } = createFinalizeFixture(tempDir, {
                workspace: 'main',
            });
            const tasksDir = path.join(wsDir, 'stack', 'node', 'tasks');
            fs.mkdirSync(tasksDir, {
                recursive: true,
            });
            fs.writeFileSync(path.join(wsDir, 'plan.md'), '# Plan\n\n## M1 — Alpha\n');
            fs.writeFileSync(path.join(tasksDir, 'M1.md'), '# M1\n');

            // A second, unrelated workspace with its own STATE.md — never named
            // by this invocation's --workspace, only by a stale MAGIC_WORKSPACE_DIR
            // left in the environment (e.g. from an earlier command in the same
            // shell/session targeting a different workspace).
            const otherWsDir = makeWorkspace(tempDir, 'other');
            const otherStatePath = path.join(otherWsDir, 'memory', 'state.md');
            fs.mkdirSync(path.dirname(otherStatePath), {
                recursive: true,
            });
            const sentinel = '# State\n\n- Next: SENTINEL-UNTOUCHED\n';
            fs.writeFileSync(otherStatePath, sentinel);
            commitFixture(tempDir);

            // An uncommitted, whitelisted change → the success path, matching
            // the shape of the real-world repro (a workflow that just landed
            // new task file, then invoked finalize).
            fs.writeFileSync(
                path.join(tasksDir, 'M1.md'),
                '# M1\n\n## M1.T1 — Do it\n\n- Priority: must\n',
            );

            const out = execSync(`node "${finalizePath}" --workflow=task --workspace=main`, {
                cwd: tempDir,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    MAGIC_WORKSPACE_DIR: '.magicspec/other',
                },
            });

            assert.match(
                out,
                /Finalization complete/,
                'the whitelisted task file change must still be significant',
            );
            assert.match(
                out,
                /\| Workspace \| main \|/,
                'finalize reports the explicitly-requested workspace',
            );
            const mainState = fs.readFileSync(path.join(wsDir, 'memory', 'state.md'), 'utf8');
            assert.match(
                mainState,
                /^- Next: M1\.T1$/m,
                'the main live memory received the real next task, in the workspace named by the flag',
            );
            assert.doesNotMatch(mainState, /SENTINEL/);

            assert.strictEqual(
                fs.readFileSync(otherStatePath, 'utf8'),
                sentinel,
                'the unrelated workspace named only by a stale MAGIC_WORKSPACE_DIR must be left byte-for-byte untouched',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('token-audit.js sums the context each turn re-reads, counts a repeated message once, and its hook speaks only past the threshold (token audit)', () => {
        const script = path.join(TESTS_DIR, '..', 'scripts', 'token-audit.js');
        const tempDir = createTempWorkspace();
        try {
            const turn = (id, usage) =>
                JSON.stringify({
                    type: 'assistant',
                    message: {
                        id,
                        model: 'm',
                        usage,
                    },
                });
            const transcript = path.join(tempDir, 'session.jsonl');
            fs.writeFileSync(
                transcript,
                [
                    turn('a', {
                        input_tokens: 10,
                        cache_creation_input_tokens: 90,
                        output_tokens: 5,
                    }),
                    turn('a', {
                        input_tokens: 10,
                        cache_creation_input_tokens: 90,
                        output_tokens: 5,
                    }),
                    turn('b', {
                        input_tokens: 2,
                        cache_read_input_tokens: 150,
                        output_tokens: 7,
                    }),
                    'not json at all',
                ].join('\n'),
            );

            const report = spawnSync(
                'node',
                [
                    script,
                    '--session',
                    transcript,
                ],
                {
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(report.status, 0, report.stdout + report.stderr);
            assert.match(report.stdout, /turns=2 firstCtx=100 maxCtx=152 cacheRead=150/);

            const hook = (limit) =>
                spawnSync(
                    'node',
                    [
                        script,
                        '--hook',
                    ],
                    {
                        encoding: 'utf8',
                        input: JSON.stringify({
                            transcript_path: transcript,
                        }),
                        env: {
                            ...process.env,
                            TOKEN_AUDIT_WARN: String(limit),
                        },
                    },
                ).stdout;
            assert.strictEqual(hook(153), '', 'below the threshold the hook prints nothing');
            const advice = JSON.parse(hook(152));
            assert.strictEqual(advice.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
            assert.match(advice.hookSpecificOutput.additionalContext, /152 tokens/);
        } finally {
            cleanup(tempDir);
        }
    });

    test('mutation-check.js reports CAUGHT, SURVIVED and REFUSED correctly and always restores the mutated file (mutation-control driver)', () => {
        const crypto = require('crypto');
        const digest = (file) =>
            crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        const driverPath = path.join(TESTS_DIR, '..', 'scripts', 'mutation-check.js');
        const driver = require(driverPath);

        const tempDir = createTempWorkspace();
        const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-outside-'));
        try {
            // Files a mutation must never touch, present so that only the guard refuses them.
            const outsideFile = path.join(outsideDir, 'elsewhere.js');
            fs.writeFileSync(outsideFile, 'a');
            const specFile = path.join(
                tempDir,
                '.magicspec',
                'engine',
                'specifications',
                'l1-x.md',
            );
            fs.mkdirSync(path.dirname(specFile), {
                recursive: true,
            });
            fs.writeFileSync(specFile, 'a');

            // A throwaway project: one source file and one tiny node:test file
            // that guards its value and nothing else.
            fs.mkdirSync(path.join(tempDir, 'src'), {
                recursive: true,
            });
            const source = path.join(tempDir, 'src', 'target.js');
            fs.writeFileSync(
                source,
                [
                    "'use strict';",
                    'const unguarded = 1; // no case reads this',
                    "const twin = 'x';",
                    "const twin2 = 'x';",
                    "module.exports = () => 'good';",
                    '',
                ].join('\n'),
            );
            const fixtureHarness = path.join(tempDir, 'fixture.test.js');
            fs.writeFileSync(
                fixtureHarness,
                [
                    "const { test } = require('node:test');",
                    "const assert = require('node:assert');",
                    "test('guards the value', () => {",
                    "    assert.strictEqual(require('./src/target.js')(), 'good');",
                    '});',
                    "test('an unrelated case', () => {",
                    '    assert.ok(true);',
                    '});',
                    "test('fails without any change', () => {",
                    '    assert.fail();',
                    '});',
                    '',
                ].join('\n'),
            );
            const original = digest(source);

            const list = [
                {
                    name: 'caught',
                    file: 'src/target.js',
                    needle: "'good'",
                    replacement: "'bad'",
                    test: 'guards the value',
                },
                {
                    name: 'survived',
                    file: 'src/target.js',
                    needle: 'const unguarded = 1;',
                    replacement: 'const unguarded = 2;',
                    test: 'guards the value',
                },
                {
                    name: 'needle twice',
                    file: 'src/target.js',
                    needle: "= 'x';",
                    replacement: "= 'y';",
                    test: 'guards the value',
                },
                {
                    name: 'needle absent',
                    file: 'src/target.js',
                    needle: 'not in the file',
                    replacement: 'x',
                    test: 'guards the value',
                },
                {
                    name: 'no such case',
                    file: 'src/target.js',
                    needle: "'good'",
                    replacement: "'bad'",
                    test: 'a case that does not exist',
                },
                {
                    name: 'already failing',
                    file: 'src/target.js',
                    needle: "'good'",
                    replacement: "'bad'",
                    test: 'fails without any change',
                },
                {
                    name: 'outside the root',
                    file: path.relative(tempDir, outsideFile),
                    needle: 'a',
                    replacement: 'b',
                    test: 'guards the value',
                },
                {
                    name: 'a specification',
                    file: '.magicspec/engine/specifications/l1-x.md',
                    needle: 'a',
                    replacement: 'b',
                    test: 'guards the value',
                },
                {
                    name: 'malformed',
                    file: 'src/target.js',
                },
            ];
            const specPath = path.join(tempDir, 'mutations.json');
            fs.writeFileSync(specPath, JSON.stringify(list));

            // Through the command line, exactly as a task would use it.
            const cli = spawnSync(
                process.execPath,
                [
                    driverPath,
                    specPath,
                    `--root=${tempDir}`,
                    `--harness=${fixtureHarness}`,
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            const verdictOf = (name) =>
                (cli.stdout.split('\n').find((line) => line.includes(` ${name}`)) || '').split(
                    /\s{2,}| — /,
                )[0];
            assert.strictEqual(cli.status, 1, 'a survivor or a refusal fails the run');
            assert.strictEqual(verdictOf('caught'), 'CAUGHT');
            assert.strictEqual(verdictOf('survived'), 'SURVIVED');
            for (const name of [
                'needle twice',
                'needle absent',
                'no such case',
                'already failing',
                'outside the root',
                'a specification',
                'malformed',
            ]) {
                assert.strictEqual(verdictOf(name), 'REFUSED', name);
            }
            assert.match(
                cli.stdout,
                /9 mutation\(s\): 1 CAUGHT, 1 SURVIVED, 7 REFUSED, 0 RESTORE FAILED/,
            );
            assert.strictEqual(
                digest(source),
                original,
                'the file is byte-identical after the run',
            );
            assert.strictEqual(
                fs.readFileSync(outsideFile, 'utf8'),
                'a',
                'a file outside the root is untouched',
            );
            assert.strictEqual(
                fs.readFileSync(specFile, 'utf8'),
                'a',
                'a specification is untouched',
            );

            // A list in which every entry is caught exits 0.
            fs.writeFileSync(
                specPath,
                JSON.stringify([
                    list[0],
                ]),
            );
            const clean = spawnSync(
                process.execPath,
                [
                    driverPath,
                    specPath,
                    `--root=${tempDir}`,
                    `--harness=${fixtureHarness}`,
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(clean.status, 0, clean.stdout);

            // A run that throws mid-mutation still leaves the file as it was, and
            // the replacement reached the file literally ("$&" is not a pattern).
            let seen = '';
            const lines = [];
            const results = driver.checkMutations(
                [
                    {
                        name: 'boom',
                        file: 'src/target.js',
                        needle: "'good'",
                        replacement: "'$&'",
                        test: 'x',
                    },
                ],
                {
                    root: tempDir,
                    harness: fixtureHarness,
                    log: (line) => lines.push(line),
                    run: () => {
                        seen = fs.readFileSync(source, 'utf8');
                        throw new Error('boom');
                    },
                },
            );
            assert.match(
                seen,
                /module\.exports = \(\) => '\$&';/,
                'the replacement was applied verbatim',
            );
            assert.strictEqual(results[0].verdict, 'REFUSED');
            assert.match(results[0].detail, /boom/);
            assert.strictEqual(
                digest(source),
                original,
                'a throwing run is restored byte for byte',
            );
        } finally {
            cleanup(tempDir);
            fs.rmSync(outsideDir, {
                recursive: true,
                force: true,
            });
        }
    });

    test('finalize.js counts a rules.md-only change as significant under magic.spec and not under magic.task (spec-side rule capture)', () => {
        // A T1–T4 capture during /magicspec spec writes the constitution and nothing
        // else, so the spec workflow's whitelist has to see rules.md itself.
        for (const rulesRel of [
            '.magicspec/main/rules.md',
            '.magicspec/main/stack/node/rules.md',
        ]) {
            const tempDir = createTempWorkspace(true);
            try {
                const { versionPath, finalizePath } = createFinalizeFixture(tempDir, {
                    workspace: 'main',
                    autoChangelog: true,
                });
                commitFixture(tempDir);
                fs.mkdirSync(path.dirname(path.join(tempDir, rulesRel)), {
                    recursive: true,
                });
                fs.writeFileSync(
                    path.join(tempDir, rulesRel),
                    '# Rules\n\n- A rule captured during a spec session.\n',
                );
                const run = (workflow) =>
                    execSync(`node "${finalizePath}" --workflow=${workflow} --workspace=main`, {
                        cwd: tempDir,
                        encoding: 'utf8',
                    });

                // Control: the same change is not a plan change, so it counts for no one but the rule and spec workflows.
                const asTask = run('task');
                assert.match(asTask, /No significant changes/, `${rulesRel}: task workflow`);
                assert.strictEqual(fs.readFileSync(versionPath, 'utf8').trim(), '0.1.0');

                const asSpec = run('spec');
                assert.match(asSpec, /Finalization complete/, `${rulesRel}: spec workflow`);
                assert.match(asSpec, /rules\.md/, `${rulesRel}: the changed file is listed`);
                assert.strictEqual(
                    fs.readFileSync(versionPath, 'utf8').trim(),
                    '0.1.1',
                    `${rulesRel}: the project version is bumped`,
                );
                assert.match(
                    fs.readFileSync(path.join(tempDir, 'CHANGELOG.md'), 'utf8'),
                    /Updated workspace rules \(main\)/,
                    `${rulesRel}: a changelog entry describing the rules is written`,
                );
            } finally {
                cleanup(tempDir);
            }
        }
    });

    test('finalize.js names the workflow in the printed form /magicspec <command> on both outcomes, never the retired dotted name (CS-2)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { finalizePath } = createFinalizeFixture(tempDir, {
                workspace: 'main',
                autoChangelog: true,
            });
            commitFixture(tempDir);
            const run = (workflow) =>
                execSync(`node "${finalizePath}" --workflow=${workflow} --workspace=main`, {
                    cwd: tempDir,
                    encoding: 'utf8',
                });

            // Skip outcome: nothing changed, so the plan workflow finds nothing significant.
            const skipped = run('plan');
            assert.match(
                skipped,
                /No significant changes detected for \/magicspec plan on workspace 'main'/,
            );
            assert.doesNotMatch(skipped, /\bmagic\.plan\b/, 'the skip line names no dotted form');

            // Success outcome: a constitution change is significant for the rule workflow.
            fs.writeFileSync(
                path.join(tempDir, '.magicspec', 'main', 'rules.md'),
                '# Rules\n\n- A rule that makes the change significant.\n',
            );
            const finished = run('rule');
            assert.match(finished, /Finalization complete/);
            assert.match(finished, /\| Workflow \| \/magicspec rule \|/);
            assert.doesNotMatch(finished, /\bmagic\.rule\b/, 'the table names no dotted form');
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize.js reports every changed file, not just whitelisted ones (stdout listing completeness)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { wsDir, versionPath, finalizePath } = createFinalizeFixture(tempDir);
            fs.writeFileSync(
                path.join(wsDir, 'memory', 'state.md'),
                '# State\n\n- Done: M1.T1 — done\n',
            );
            fs.mkdirSync(path.join(tempDir, 'dev'), {
                recursive: true,
            });
            fs.writeFileSync(path.join(tempDir, 'dev', 'deliverable.js'), '// baseline\n');
            commitFixture(tempDir);

            // One whitelisted change (a line of the live memory) and one outside the
            // whitelist — the shape of every magic.run whose task produced real
            // source changes, since product code is never inside the whitelist.
            fs.writeFileSync(
                path.join(wsDir, 'memory', 'state.md'),
                '# State\n\n- Done: M1.T1 — done\n- Done: M1.T2 — also done\n',
            );
            fs.writeFileSync(
                path.join(tempDir, 'dev', 'deliverable.js'),
                "// the task's actual output\n",
            );

            const out = execSync(`node "${finalizePath}" --workflow=run --workspace=main`, {
                cwd: tempDir,
                encoding: 'utf8',
            });

            // (a) Significance is unchanged: the whitelisted file still drives the bump.
            assert.match(
                out,
                /Finalization complete/,
                'whitelisted change must still be significant',
            );
            assert.strictEqual(
                fs.readFileSync(versionPath, 'utf8').trim(),
                '0.1.1',
                'the whitelist subset alone must still decide the version bump',
            );

            // (b) The stdout listing names the non-whitelisted file alongside the whitelisted one.
            const artifacts = out.slice(
                out.indexOf('### Changed artifacts'),
                out.indexOf('### Next step'),
            );
            assert.match(
                artifacts,
                /dev\/deliverable\.js/,
                'stdout listing must name the non-whitelisted change',
            );
            assert.match(
                artifacts,
                /memory\/state\.md/,
                'stdout listing must still name the whitelisted change',
            );

            // SC-3 retirement regression pin: no commit-message output at all.
            assert.doesNotMatch(
                out,
                /Suggested commit message/i,
                'SC-3 retired: no commit suggestion is emitted',
            );
            assert.doesNotMatch(
                out,
                /Auto-commit/i,
                'SC-3 retired: no auto-commit notice is emitted',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('buildChangelogBullet keeps spec identifiers out of the product CHANGELOG (RC-11)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { buildChangelogBullet } = requireFromFixture(
                tempDir,
                'lib',
                'changelog-bullets.js',
            );

            // Asserted against the function's return value, not a written
            // CHANGELOG.md — only a real invocation touches that file, and this
            // generator is the only surface where the containment gates cannot
            // reach: nothing here is authored by a role or reviewed as a diff.
            const single = buildChangelogBullet('spec', 'main', [
                {
                    path: '.magicspec/main/specifications/l1-model-runtime.md',
                    status: 'modified',
                },
            ]);
            assert.doesNotMatch(
                single,
                /model-runtime/,
                'single-spec branch must not embed the artifact ID',
            );
            assert.match(single, /specification/, 'the bullet must still describe what changed');
            assert.match(
                single,
                /\(main\)/,
                'the workspace stays in the bullet — it is not an SDD identifier',
            );

            // The branch that was already correct must stay correct.
            const multi = buildChangelogBullet('spec', 'main', [
                {
                    path: '.magicspec/main/specifications/l1-model-runtime.md',
                    status: 'modified',
                },
                {
                    path: '.magicspec/main/specifications/l2-model-runtime.md',
                    status: 'modified',
                },
            ]);
            assert.doesNotMatch(multi, /model-runtime/, 'multi-spec branch must stay generic');

            // No other branch may regress into interpolating an identifier.
            const runBullet = buildChangelogBullet('run', 'main', [
                {
                    path: '.magicspec/main/tasks/phase-7.md',
                    status: 'modified',
                },
            ]);
            assert.doesNotMatch(
                runBullet,
                /phase-7/,
                'run branch must not embed a task-file identifier',
            );
        } finally {
            cleanup(tempDir);
        }
    });
};
