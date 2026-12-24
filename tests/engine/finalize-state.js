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
const { runHeld, ALWAYS } = require('./lib/held');

module.exports = () => {
    test('finalize.js writes the Next line of the live memory on the skip path', () => {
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
            } finally {
                cleanup(tempDir);
            }
        }
    });

    test('finalize.js names the workflow in the printed form /magicspec <command> on both outcomes, never the retired dotted name', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { finalizePath } = createFinalizeFixture(tempDir, {
                workspace: 'main',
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

    test('a finalization reads the changed files in a fixed number of version-control processes, and the days of the done milestones in one history read (finalizer.9)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { wsDir, finalizePath } = createFinalizeFixture(tempDir);
            const put = (/** @type {string} */ rel, /** @type {string} */ body) => {
                fs.mkdirSync(path.dirname(path.join(wsDir, rel)), {
                    recursive: true,
                });
                fs.writeFileSync(path.join(wsDir, rel), body);
            };
            const units = [
                1,
                2,
                3,
                4,
                5,
                6,
                7,
                8,
            ].map((n) => `spec/u${n}.md`);
            for (const unit of units) put(unit, 'one\n');
            const milestones = [
                'M1',
                'M2',
                'M3',
            ];
            put('plan.md', `# Plan\n${milestones.map((m) => `\n## ${m} — Part\n`).join('')}`);
            put(
                'memory/state.md',
                `# State\n\n${milestones.map((m) => `- Done: ${m} — built\n`).join('')}`,
            );
            // Every scenario ran after its milestone, so the day of each of the three is looked up.
            put(
                'simulations/area.md',
                milestones
                    .map(
                        (m, i) =>
                            `## S-${i + 1}: Part\n\n**Milestone:** ${m}\n\n**Last run:** 2999-01-01\n`,
                    )
                    .join('\n'),
            );
            commitFixture(tempDir);

            const gitCommands = (/** @type {string[]} */ changed) => {
                for (const unit of changed) fs.appendFileSync(path.join(wsDir, unit), 'more\n');
                const trace = path.join(tempDir, '.git', `trace-${changed.length}.log`);
                execSync(`node "${finalizePath}" --workflow=spec --workspace=main`, {
                    cwd: tempDir,
                    env: {
                        ...process.env,
                        GIT_TRACE: trace,
                    },
                    stdio: 'ignore',
                });
                commitFixture(tempDir);
                return [
                    ...fs.readFileSync(trace, 'utf8').matchAll(/trace: built-in: git (\S+)/g),
                ]
                    .map((match) => match[1])
                    .sort();
            };
            const one = gitCommands(units.slice(0, 1));
            const eight = gitCommands(units);
            assert.ok(one.length > 0, 'the trace holds the processes of the finalization');
            assert.deepStrictEqual(eight, one, 'eight changed files start what one starts');
            assert.strictEqual(
                eight.filter((command) => command === 'log').length,
                1,
                'one history read for the days of three milestones',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('a finalization lists each changed file with the status and line counts of that file alone, also where the project is a subfolder of its repository (finalizer.9)', () => {
        for (const folder of [
            '',
            'app',
        ]) {
            const repository = createTempWorkspace(true);
            try {
                const project = path.join(repository, folder);
                if (folder) {
                    fs.cpSync(path.join(repository, 'skills'), path.join(project, 'skills'), {
                        recursive: true,
                    });
                }
                const { wsDir, finalizePath } = createFinalizeFixture(project);
                const spec = path.join(wsDir, 'spec');
                fs.mkdirSync(spec, {
                    recursive: true,
                });
                for (const name of [
                    'kept',
                    'gone',
                    'from',
                    'ключ',
                ]) {
                    fs.writeFileSync(path.join(spec, `${name}.md`), 'one\ntwo\n');
                }
                commitFixture(repository);

                fs.writeFileSync(path.join(spec, 'kept.md'), 'one\nTWO\n');
                fs.writeFileSync(path.join(spec, 'ключ.md'), 'one\ntwo\nthree\n');
                fs.rmSync(path.join(spec, 'gone.md'));
                execSync('git mv from.md to.md', {
                    cwd: spec,
                    stdio: 'ignore',
                });
                fs.mkdirSync(path.join(spec, 'new'));
                fs.writeFileSync(path.join(spec, 'new', 'file.md'), 'one\n');

                const out = execSync(`node "${finalizePath}" --workflow=spec --workspace=main`, {
                    cwd: project,
                    encoding: 'utf8',
                });
                const listed = out
                    .split('\n')
                    .filter((line) => line.includes('.magicspec/main/spec/'))
                    .map((line) => line.trim().replace('.magicspec/main/spec/', ''))
                    .sort();
                assert.deepStrictEqual(
                    listed,
                    [
                        '- `from.md` [deleted] (+0 -2)',
                        '- `gone.md` [deleted] (+0 -2)',
                        '- `kept.md` [modified] (+1 -1)',
                        '- `new/file.md` [added]',
                        '- `to.md` [added] (+2 -0)',
                        '- `ключ.md` [modified] (+1 -0)',
                    ],
                    `project in '${folder || '.'}':\n${out}`,
                );
            } finally {
                cleanup(repository);
            }
        }
    });

    /** A repository whose next `task` finalization is significant. */
    const significant = () => {
        const tempDir = createTempWorkspace(true);
        const { designDir, wsDir, finalizePath } = createFinalizeFixture(tempDir);
        const tasks = path.join(wsDir, 'stack', 'node', 'tasks', 'M1.md');
        fs.mkdirSync(path.dirname(tasks), {
            recursive: true,
        });
        fs.writeFileSync(path.join(wsDir, 'plan.md'), '# Plan\n\n## M1 — Alpha\n');
        fs.writeFileSync(tasks, '# M1\n');
        commitFixture(tempDir);
        fs.writeFileSync(tasks, '# M1\n\n## M1.T1 — Do it\n\n- Priority: must\n');
        const version = () => fs.readFileSync(path.join(designDir, '.version'), 'utf8').trim();
        const run = (
            /** @type {{file: string, code?: string, times?: number, reads?: boolean | 'only', content?: 'read' | 'write'}} */ hold,
        ) =>
            runHeld(
                finalizePath,
                [
                    '--workflow=task',
                    '--workspace=main',
                ],
                {
                    cwd: tempDir,
                    ...hold,
                },
            );
        return {
            tempDir,
            designDir,
            version,
            run,
        };
    };

    for (const code of [
        'EBUSY',
        'UNKNOWN',
    ]) {
        test(`finalize.js raises the version once though the version file and its own note are refused for a moment with ${code} (kernel.15, version)`, () => {
            for (const file of [
                '.magicspec/.version',
                '.magicspec/.cache/finalize-state.json',
            ]) {
                const { tempDir, designDir, version, run } = significant();
                try {
                    const { status, out } = run({
                        file,
                        code,
                    });
                    assert.strictEqual(status, 0, `${file}: ${out}`);
                    assert.strictEqual(version(), '0.1.1', `${file}: ${out}`);
                    const note = path.join(designDir, '.cache', 'finalize-state.json');
                    assert.strictEqual(
                        JSON.parse(fs.readFileSync(note, 'utf8')).lastVersion,
                        '0.1.1',
                        file,
                    );
                } finally {
                    cleanup(tempDir);
                }
            }
        });
    }

    test('finalize.js that can never write the version file fails, names it and the reason, and leaves the old version (kernel.15, version)', () => {
        const { tempDir, version, run } = significant();
        try {
            const { status, out } = run({
                file: '.magicspec/.version',
                times: ALWAYS,
            });
            assert.strictEqual(status, 1, out);
            assert.match(out, /Finalization failed: EBUSY.*\.version/);
            assert.strictEqual(version(), '0.1.0');
        } finally {
            cleanup(tempDir);
        }
    });

    for (const code of [
        'EBUSY',
        'UNKNOWN',
    ]) {
        test(`finalize.js raises the version once though the version file cannot be read for a moment with ${code} (kernel.15, read version)`, () => {
            const { tempDir, version, run } = significant();
            try {
                const { status, out } = run({
                    file: '.magicspec/.version',
                    code,
                    reads: true,
                });
                assert.strictEqual(status, 0, out);
                assert.strictEqual(version(), '0.1.1', out);
            } finally {
                cleanup(tempDir);
            }
        });
    }

    test('finalize.js that can never read the version file fails, names it and the reason, and leaves every byte of it (kernel.15, read version)', () => {
        const { tempDir, designDir, run } = significant();
        try {
            const file = path.join(designDir, '.version');
            const before = fs.readFileSync(file);
            const { status, out } = run({
                file: '.magicspec/.version',
                times: ALWAYS,
                reads: 'only',
            });
            assert.strictEqual(status, 1, out);
            assert.match(out, /Finalization failed: EBUSY.*\.version/);
            assert.deepStrictEqual(fs.readFileSync(file), before);
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize.js starts a version file that is not there, without waiting for it (kernel.15, read version)', () => {
        const { tempDir, designDir, version, run } = significant();
        try {
            fs.rmSync(path.join(designDir, '.version'));
            const { status, out } = run({
                file: 'no/such/file',
            });
            assert.strictEqual(status, 0, out);
            assert.strictEqual(version(), '0.1.1', out);
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize.js leaves the version whole and names it though its content can never be written, and the next run raises it (kernel.15, content)', () => {
        const { tempDir, designDir, version, run } = significant();
        try {
            const file = path.join(designDir, '.version');
            const before = fs.readFileSync(file);
            const { status, out } = run({
                file: '.magicspec/.version',
                times: ALWAYS,
                content: 'write',
            });
            assert.strictEqual(status, 1, out);
            assert.match(out, /Finalization failed: EBUSY.*\.version/);
            assert.deepStrictEqual(fs.readFileSync(file), before);
            const next = run({
                file: 'no/such/file',
            });
            assert.strictEqual(next.status, 0, next.out);
            assert.strictEqual(version(), '0.1.1', next.out);
        } finally {
            cleanup(tempDir);
        }
    });
};
