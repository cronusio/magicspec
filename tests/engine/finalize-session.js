// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// FINALIZATION: THE SESSION STATE AND THE NEXT STEP
// ═══════════════════════════════════════════════════════════════════════════
//
// What finalization patches, reports and guards after the next step is in finalize-state.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execSync, execFile } = require('child_process');
const {
    commitFixture,
    createFinalizeFixture,
    createTempWorkspace,
    requireFromFixture,
    cleanup,
    writeTreeFile,
    hostRecord,
} = require('./lib/base');
const { readShipped } = require('./lib/sim');

/**
 * A git-backed document-set workspace `main` with finalization on, its files
 * written and committed, so that what a case changes afterwards is the only change.
 *
 * @param {string} tempDir - The temporary project.
 * @param {Record<string, string>} files - Content by path relative to the project root.
 * @returns {{
 *   put: (rel: string, body: string) => void,
 *   run: (workflow: string) => string,
 *   version: () => string,
 * }} Writes a file, finalizes a workflow and reads the project version.
 */
const createSetFinalizeFixture = (tempDir, files) => {
    const { versionPath, finalizePath } = createFinalizeFixture(tempDir, {
        workspace: 'main',
    });
    fs.writeFileSync(
        path.join(tempDir, '.magicspec', 'workspace.json'),
        JSON.stringify({
            default: 'main',
            workspaces: {
                main: {
                    format: '4',
                },
            },
        }),
    );
    const put = (rel, body) => {
        fs.mkdirSync(path.dirname(path.join(tempDir, rel)), {
            recursive: true,
        });
        fs.writeFileSync(path.join(tempDir, rel), body);
    };
    for (const [rel, body] of Object.entries(files)) put(rel, body);
    commitFixture(tempDir);
    return {
        put,
        run: (workflow) =>
            execSync(`node "${finalizePath}" --workflow=${workflow} --workspace=main`, {
                cwd: tempDir,
                encoding: 'utf8',
            }),
        version: () => fs.readFileSync(versionPath, 'utf8').trim(),
    };
};

module.exports = () => {
    test('finalize --workflow=plan is accepted, judges only the plan file as significant, and the task stage does not write the plan', () => {
        const tempDir = createTempWorkspace();
        try {
            const significance = requireFromFixture(tempDir, 'lib', 'significance.js');
            const { patterns } = significance.resolveWhitelist('magic.plan', 'engine');
            assert.deepStrictEqual(patterns, [
                '.magicspec/engine/plan.md',
                '.magicspec/engine/changes.md',
            ]);
            const taskPatterns = significance.resolveWhitelist('magic.task', 'engine').patterns;
            assert.ok(
                !taskPatterns.some((pattern) => pattern.endsWith('plan.md')),
                'the task stage no longer writes the plan',
            );
            assert.ok(taskPatterns.includes('.magicspec/engine/stack/*/tasks/*.md'));
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize on a document set counts the documents of the set a workflow writes: a spec run that changed only changes.md raises the version, one that changed a file outside the patterns reports the skip naming them (C6)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { put, run, version } = createSetFinalizeFixture(tempDir, {
                '.magicspec/main/changes.md': '# Changes\n',
                '.magicspec/main/notes.txt': 'outside\n',
            });

            // A file outside the patterns of a set is no change that counts, and the skip names the patterns.
            put('.magicspec/main/notes.txt', 'outside, edited\n');
            const skipped = run('spec');
            assert.match(skipped, /No significant changes detected for \/magicspec spec/);
            assert.match(skipped, /Whitelist checked: .*\.magicspec\/main\/changes\.md/);
            assert.doesNotMatch(
                skipped,
                /Whitelist checked:[^\n]*(INDEX\.md|STATE\.md|TASKS\.md|specifications)/,
                'the line names the documents of the format of the workspace, not those of the earlier layout',
            );
            assert.strictEqual(version(), '0.1.0', 'a skipped run leaves the version');

            // The record of a change is the whole change of a spec run on a set.
            put('.magicspec/main/changes.md', '# Changes\n\n## C1 — A change\n');
            const counted = run('spec');
            assert.match(counted, /Finalization complete/);
            assert.match(counted, /changes\.md/, 'the changed document is listed');
            assert.strictEqual(version(), '0.1.1', 'the project version is raised');
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize after a simulation on a document set names the repair of its findings, and the next stage once none is left (workflows.6)', () => {
        const dir = createTempWorkspace(true);
        try {
            const { put, run } = createSetFinalizeFixture(dir, {
                '.magicspec/main/changes.md': '# Changes\n',
            });
            put(
                '.magicspec/main/simulations/sum.md',
                '# Sum\n\n## S-1: A negative argument\n\n**Last run:** 2026-12-09 · v1\n\n- Step 1: pass · live\n- Step 2: fail · live — observed: printed 7\n',
            );
            const first = run('simulate');
            assert.match(first, /Run \/magicspec fix main to repair 1 simulation finding/, first);
            put(
                '.magicspec/main/simulations/sum.md',
                '# Sum\n\n## S-1: A negative argument\n\n**Last run:** 2026-12-09 · v1\n\n- Step 1: pass · live\n- Step 2: pass · live\n',
            );
            assert.doesNotMatch(run('simulate'), /\/magicspec fix main/);
        } finally {
            cleanup(dir);
        }
    });

    test('finalize waits for the lock on the project version file and raises the version only after it is released (kernel.8, finalizer.2)', async () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { put, version } = createSetFinalizeFixture(tempDir, {
                '.magicspec/main/changes.md': '# Changes\n',
            });
            put('.magicspec/main/changes.md', '# Changes\n\n## C1 — A change\n');
            const lock = path.join(tempDir, '.magicspec', '.version.lock');
            fs.writeFileSync(lock, 'held by another run\n');
            const held = 3000;
            const started = Date.now();
            setTimeout(
                () =>
                    fs.rmSync(lock, {
                        force: true,
                    }),
                held,
            );
            const result = await new Promise((resolve) =>
                execFile(
                    process.execPath,
                    [
                        path.join(tempDir, 'skills', 'magicspec', 'scripts', 'finalize.js'),
                        '--workflow=spec',
                        '--workspace=main',
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                    (error, stdout) =>
                        resolve({
                            error,
                            stdout,
                            elapsed: Date.now() - started,
                        }),
                ),
            );
            const { error, stdout, elapsed } =
                /** @type {{error: unknown, stdout: string, elapsed: number}} */ (result);
            assert.strictEqual(error, null, stdout);
            assert.ok(elapsed >= held, `the run waited for the lock (${elapsed} ms)`);
            assert.strictEqual(version(), '0.1.1', 'and raised the version once it held it');
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize: runs started together each raise the project version from the value they read when they take the step, so three runs give three versions (kernel.8, finalizer.2)', async () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { put, version } = createSetFinalizeFixture(tempDir, {
                '.magicspec/main/changes.md': '# Changes\n',
            });
            put('.magicspec/main/changes.md', '# Changes\n\n## C1 — A change\n');
            const finalizePath = path.join(
                tempDir,
                'skills',
                'magicspec',
                'scripts',
                'finalize.js',
            );
            const runs = [
                0,
                1,
                2,
            ].map(
                () =>
                    new Promise((resolve) =>
                        execFile(
                            process.execPath,
                            [
                                finalizePath,
                                '--workflow=spec',
                                '--workspace=main',
                            ],
                            {
                                cwd: tempDir,
                                encoding: 'utf8',
                            },
                            (error, stdout) =>
                                resolve({
                                    error,
                                    stdout,
                                }),
                        ),
                    ),
            );
            const results = /** @type {{error: unknown, stdout: string}[]} */ (
                await Promise.all(runs)
            );
            for (const r of results) assert.strictEqual(r.error, null, r.stdout);
            const raised = results
                .map((r) => /\| Project version \| (\S+) → (\S+) \|/.exec(r.stdout))
                .map((m) => m?.[2])
                .sort();
            assert.deepStrictEqual(
                raised,
                [
                    '0.1.1',
                    '0.1.2',
                    '0.1.3',
                ],
                'each run reports a version of its own',
            );
            assert.strictEqual(version(), '0.1.3', 'and the file holds the last');
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize on a document set follows its Open lines: a line ending with a command is the step ahead of the observation, holds its task from being ready, a line naming none leaves the step, and the finalized command moves its line to the next stage (C7)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const state = '.magicspec/main/memory/state.md';
            const { put, run } = createSetFinalizeFixture(tempDir, {
                '.magicspec/main/plan.md':
                    '# Plan\n\n## M1 — Core\n\n- Priority: must\n- Works after it: it runs\n- Observed by: a run of it\n- Needs: —\n- Closes: core\n',
                '.magicspec/main/tasks/M1.md': [
                    '# M1 — Core tasks\n',
                    ...[
                        'T1',
                        'T2',
                    ].map(
                        (t) =>
                            `## M1.${t} — Part ${t}\n\n- Goal: build it\n- Priority: must\n- After: —\n- Builds: core\n- Consumes: —\n- Context: core.1\n- Produces: —\n- Creates: src/${t}.js\n- Done when: it runs — Observe: test\n`,
                    ),
                ].join('\n'),
                [state]: '# State\n\n- Next: none\n',
                // The router, so the handoff line reads the demand of the command the step names.
                'skills/magicspec/SKILL.md': readShipped('skills/magicspec/SKILL.md'),
            });
            const finalize = (/** @type {string} */ workflow, /** @type {string} */ body) => {
                put(state, `# State\n\n${body}`);
                const out = run(workflow);
                return {
                    step: out.match(/### Next step\n\n(.*)\n/)?.[1],
                    handoff: out.match(/^Next: .*$/m)?.[0],
                    state: fs.readFileSync(path.join(tempDir, state), 'utf8'),
                };
            };

            // Every task done and the observation recorded as not holding: the line's command is the step.
            const blocked = finalize(
                'run',
                '- Done: M1.T1 — ok\n- Done: M1.T2 — ok\n- Open: M1 — the derived state is stale; /magicspec sync main\n',
            );
            assert.strictEqual(
                blocked.step,
                'Resolve the Open line of M1 with /magicspec sync main',
            );
            assert.strictEqual(blocked.handoff, 'Next: /magicspec sync main — light reasoning');

            // A task with such a line is not ready: the other task is, and then the line's command.
            const held = '- Open: M1.T2 — the unit is unclear; /magicspec spec main\n';
            const first = finalize('run', held);
            assert.strictEqual(first.step, 'Execute M1.T1 via /magicspec run main');
            assert.match(first.state, /^- Next: M1\.T1$/m);
            const second = finalize('run', `- Done: M1.T1 — ok\n${held}`);
            assert.strictEqual(
                second.step,
                'Resolve the Open line of M1.T2 with /magicspec spec main',
            );
            assert.match(second.state, /^- Next: none$/m, 'the held task is not the next one');

            // A dead end sends its task back to the run, until a line of the task names another
            // command; a task that only holds a dead end is built before another's question.
            const tried = '- Open: M1.T1 — tried A → failed; /magicspec run main\n';
            const returned = '- Open: M1.T1 — returned three times: x; /magicspec plan main\n';
            assert.strictEqual(
                finalize('run', `- Done: M1.T2 — ok\n${tried}${returned}`).step,
                'Resolve the Open line of M1.T1 with /magicspec plan main',
            );
            assert.strictEqual(
                finalize('run', `${held}${tried}`).step,
                'Resolve the Open line of M1.T1 with /magicspec run main',
            );

            // A line that names no command, such as a wait for consent, leaves the step as it was.
            const waiting = finalize(
                'run',
                '- Done: M1.T1 — ok\n- Done: M1.T2 — ok\n- Open: M1 — waits for the consent to publish\n',
            );
            assert.strictEqual(
                waiting.step,
                'Run /magicspec run main to observe M1 and record it built',
            );

            // The finalized command answers its line: plan moves it on to task, the text before it kept.
            const answered = finalize(
                'plan',
                '- Done: M1.T1 — ok\n- Done: M1.T2 — ok\n- Open: M1 — the plan lacks a milestone; /magicspec plan main\n',
            );
            assert.match(
                answered.state,
                /^- Open: M1 — the plan lacks a milestone; \/magicspec task main$/m,
            );
            assert.strictEqual(
                answered.step,
                'Resolve the Open line of M1 with /magicspec task main',
            );
            // A line naming another command is not answered by this one.
            const other = finalize(
                'spec',
                '- Done: M1.T1 — ok\n- Done: M1.T2 — ok\n- Open: M1 — the plan lacks a milestone; /magicspec plan main\n',
            );
            assert.match(other.state, /; \/magicspec plan main$/m);
        } finally {
            cleanup(tempDir);
        }
    });

    test('every mutating workflow lists the documents of a set it writes, and no document it does not write (C6)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const significance = requireFromFixture(tempDir, 'lib', 'significance.js');
            const counts = (workflow, rel) =>
                significance
                    .resolveWhitelist(`magic.${workflow}`, 'ws')
                    .compiled.some((re) => re.test(`.magicspec/ws/${rel}`));
            const writes = {
                spec: [
                    'product.md',
                    'rules.md',
                    'spec/kernel.md',
                    'stack/node/bind/kernel.md',
                    'changes.md',
                ],
                plan: [
                    'plan.md',
                    'changes.md',
                ],
                task: [
                    'stack/node/tasks/M1.md',
                ],
                run: [
                    'memory/state.md',
                    'memory/decisions.md',
                    'plan.md',
                    'changes.md',
                ],
                fix: [
                    'memory/state.md',
                    'spec/kernel.md',
                    'stack/node/bind/kernel.md',
                    'changes.md',
                ],
                simulate: [
                    'simulations/a.md',
                ],
                rule: [
                    'rules.md',
                    'stack/node/rules.md',
                ],
                review: [
                    'reviews/R1.md',
                    'reviews/R12.md',
                ],
                measure: [
                    'measures/health.md',
                    'measures/security.md',
                    'measures/debt.md',
                ],
            };
            for (const [workflow, documents] of Object.entries(writes)) {
                for (const rel of documents) {
                    assert.ok(counts(workflow, rel), `${workflow} counts ${rel}`);
                }
            }
            // Controls: a stage does not count the documents of the stages that follow it.
            for (const [workflow, rel] of [
                [
                    'plan',
                    'spec/kernel.md',
                ],
                [
                    'task',
                    'changes.md',
                ],
                [
                    'task',
                    'plan.md',
                ],
                [
                    'rule',
                    'changes.md',
                ],
                [
                    'spec',
                    'memory/state.md',
                ],
                [
                    'spec',
                    'reviews/R1.md',
                ],
                [
                    'simulate',
                    'measures/health.md',
                ],
                [
                    'review',
                    'measures/health.md',
                ],
                [
                    'review',
                    'changes.md',
                ],
                [
                    'review',
                    'spec/kernel.md',
                ],
                [
                    'measure',
                    'reviews/R1.md',
                ],
                [
                    'measure',
                    'memory/state.md',
                ],
            ]) {
                assert.ok(!counts(workflow, rel), `${workflow} does not count ${rel}`);
            }
            // The records of a review and of a measurement sit at the same place in both layouts of a workspace.
            assert.deepStrictEqual(significance.resolveWhitelist('magic.review', 'ws').patterns, [
                '.magicspec/ws/reviews/**/*.md',
            ]);
            assert.deepStrictEqual(significance.resolveWhitelist('magic.measure', 'ws').patterns, [
                '.magicspec/ws/measures/**/*.md',
            ]);
            // A delivery stage and a documentation run write no record under the workspace folder, so
            // no path of either counts, the pages of the product and the files of the set included.
            for (const workflow of [
                'ship',
                'docs',
            ]) {
                const { patterns, compiled } = significance.resolveWhitelist(
                    `magic.${workflow}`,
                    'ws',
                );
                assert.deepStrictEqual(patterns, [], `${workflow} lists no path`);
                for (const rel of [
                    'docs/guide.md',
                    'README.md',
                    'CHANGELOG.md',
                    '.magicspec/ws/reviews/R1.md',
                    '.magicspec/ws/memory/state.md',
                    '.magicspec/ws/changes.md',
                ]) {
                    assert.ok(
                        !compiled.some((re) => re.test(rel)),
                        `${workflow} does not count ${rel}`,
                    );
                }
            }
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize accepts review, measure, ship and docs: the records of a review and of a measurement count, a stage does not count the records of another, a delivery or a page is no change that counts, and no next step names a reserved command (C5, C6)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { put, run, version } = createSetFinalizeFixture(tempDir, {
                '.magicspec/main/changes.md': '# Changes\n',
                'README.md': '# Product\n',
            });
            const outputs = [];
            const finalize = (workflow) => {
                const out = run(workflow);
                outputs.push(out);
                return out;
            };

            // A review record is written and a page is changed: only a review counts the record.
            put('.magicspec/main/reviews/R1.md', '# R1 — A target\n');
            put('README.md', '# Product\n\nA page, edited.\n');
            for (const workflow of [
                'measure',
                'spec',
                'simulate',
            ]) {
                assert.match(
                    finalize(workflow),
                    new RegExp(`No significant changes detected for /magicspec ${workflow}`),
                    `${workflow} does not count the record of a review`,
                );
            }
            for (const workflow of [
                'ship',
                'docs',
            ]) {
                const skipped = finalize(workflow);
                assert.match(
                    skipped,
                    new RegExp(`No significant changes detected for /magicspec ${workflow}`),
                    `${workflow} is finalized and counts no change`,
                );
                assert.match(skipped, /Whitelist checked: \(none\)/, `${workflow} lists no path`);
            }
            assert.strictEqual(version(), '0.1.0', 'every skip leaves the version');
            const counted = finalize('review');
            assert.match(counted, /Finalization complete/);
            assert.match(counted, /reviews\/R1\.md/, 'the record is listed');
            assert.strictEqual(
                version(),
                '0.1.1',
                'a review that wrote a record raises the version',
            );

            // The reports of a measurement count for a measurement and for no other stage.
            commitFixture(tempDir);
            put('.magicspec/main/measures/health.md', '# health — measurements\n');
            put('.magicspec/main/measures/debt.md', '# debt\n');
            assert.match(
                finalize('review'),
                /No significant changes detected for \/magicspec review/,
                'a review does not count the reports of a measurement',
            );
            const measured = finalize('measure');
            assert.match(measured, /Finalization complete/);
            assert.match(measured, /measures\/health\.md/);
            assert.strictEqual(
                version(),
                '0.1.2',
                'a measurement that wrote a report raises the version',
            );
            assert.ok(
                !fs.existsSync(path.join(tempDir, 'CHANGELOG.md')),
                'no finalization creates a changelog',
            );

            // A file outside the patterns of the stage is no change that counts, and the skip names them.
            commitFixture(tempDir);
            put('.magicspec/main/notes.txt', 'outside\n');
            assert.match(
                finalize('review'),
                /No significant changes detected for \/magicspec review[\s\S]*Whitelist checked: .*reviews\/\*\*\/\*\.md/,
            );
            assert.strictEqual(version(), '0.1.2');

            // No step of the four names a command the constitution reserves.
            for (const out of outputs) {
                assert.ok(!/Next: \/magicspec (spec|analyze)\b/.test(out), 'no reserved next step');
            }
        } finally {
            cleanup(tempDir);
        }
    });

    test('a finalization writes nothing into the changelog of the project: its significant files are the records of the engine, so the file keeps its bytes, or stays absent, and the setting and the flag that once switched the line stay accepted (finalizer.2)', () => {
        const tempDir = createTempWorkspace(true);
        try {
            const { put, run, version } = createSetFinalizeFixture(tempDir, {
                '.magicspec/main/changes.md': '# Changes\n',
            });
            // The settings file of an earlier installation, which switched the line on.
            put(
                '.magicspec/settings.json',
                JSON.stringify({
                    finalization: {
                        enabled: true,
                        autoChangelog: true,
                    },
                }),
            );
            commitFixture(tempDir);
            const changelog = path.join(tempDir, 'CHANGELOG.md');
            const writes = {
                spec: '.magicspec/main/product.md',
                plan: '.magicspec/main/plan.md',
                task: '.magicspec/main/stack/node/tasks/M1.md',
                run: '.magicspec/main/changes.md',
                fix: '.magicspec/main/spec/unit.md',
                rule: '.magicspec/main/rules.md',
                review: '.magicspec/main/reviews/R1.md',
                measure: '.magicspec/main/measures/health.md',
                simulate: '.magicspec/main/simulations/area.md',
            };
            let patch = 0;
            for (const [workflow, rel] of Object.entries(writes)) {
                put(rel, `# ${workflow}\n`);
                const out = run(workflow);
                patch += 1;
                assert.match(out, /Finalization complete/, `${workflow} is significant`);
                assert.strictEqual(version(), `0.1.${patch}`, `${workflow} raises the version`);
                assert.doesNotMatch(out, /CHANGELOG/, `${workflow} reports no changelog`);
                assert.ok(!fs.existsSync(changelog), `${workflow} creates no changelog`);
            }

            // A changelog the project keeps is left as it is, with or without the old flag.
            const kept = '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- Export to a file.\n';
            fs.writeFileSync(changelog, kept);
            commitFixture(tempDir);
            put('.magicspec/main/rules.md', '# Rules\n\n- One more.\n');
            const out = execSync(
                `node "${path.join(tempDir, 'skills', 'magicspec', 'scripts', 'finalize.js')}" --workflow=rule --workspace=main --no-changelog`,
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.match(out, /Finalization complete/);
            assert.strictEqual(fs.readFileSync(changelog, 'utf8'), kept);

            const settings = requireFromFixture(tempDir, 'lib', 'settings.js').readSettings(
                tempDir,
            );
            assert.deepStrictEqual(settings.unknown, [], 'the old setting is no unknown key');
        } finally {
            cleanup(tempDir);
        }
    });

    test('finalize ends with one handoff line naming the next command, its argument and its reasoning demand, read from the router through the one parser', () => {
        const tempDir = createTempWorkspace();
        try {
            // A router in the fixture: six columns, an alias, a demand per command.
            fs.writeFileSync(
                path.join(tempDir, 'skills', 'magicspec', 'SKILL.md'),
                [
                    '| Command | Group | What it does | Argument | When it is missing | Demand |',
                    '| --- | --- | --- | --- | --- | --- |',
                    '| `spec` | pipeline | s | an idea | **required** | deep |',
                    '| `plan` | pipeline | p | a directive | optional | deep |',
                    '| `task` | pipeline | t | a workspace | optional | standard |',
                    '| `run` | pipeline | r | a workspace | optional | standard |',
                    '| `analyze` (alias `audit`) | health | a | a mode | optional | deep |',
                    '| `status` | health | s | a workspace | optional | light |',
                    '',
                ].join('\n'),
            );
            const finalize = requireFromFixture(tempDir, 'finalize.js');
            const line = (nextAction, workspace = 'engine') =>
                finalize.handoffLine(nextAction, workspace);

            // The four boundaries: the demand is the NEXT command's.
            assert.strictEqual(
                line('Run /magicspec plan engine to update the plan'),
                'Next: /magicspec plan engine — deep reasoning',
                'after spec',
            );
            assert.strictEqual(
                line('Run /magicspec task engine to decompose Phase 2'),
                'Next: /magicspec task engine — standard reasoning',
                'after plan',
            );
            assert.strictEqual(
                line('Execute T-1A01 Do the thing via /magicspec run engine'),
                'Next: /magicspec run engine — standard reasoning',
                'after task',
            );
            assert.strictEqual(
                line(
                    'Run /magicspec plan engine "Split Phase 1: the auth specification is too large"',
                ),
                'Next: /magicspec plan engine "Split Phase 1: the auth specification is too large" — deep reasoning',
                'a directive after a run travels with its command',
            );

            // The argument is the workspace the Next Action names — prose after the command is not an argument.
            assert.strictEqual(
                line('Run /magicspec plan to plan'),
                'Next: /magicspec plan — deep reasoning',
            );
            assert.strictEqual(
                line('Run /magicspec plan other to plan'),
                'Next: /magicspec plan — deep reasoning',
                'another word is not the workspace',
            );
            // An alias reads as its command and prints the command's own name.
            assert.strictEqual(
                line('Run /magicspec audit engine'),
                'Next: /magicspec analyze engine — deep reasoning',
            );

            // No line: no command, a command the router does not list, or a statement.
            assert.strictEqual(line('Plan complete — nothing pending'), null);
            assert.strictEqual(line('Run /magicspec goal engine'), null);
            assert.strictEqual(line(''), null);
            assert.strictEqual(line(undefined), null);

            // Printed once, after the step it summarizes, with the Next Action text untouched and carrying no demand.
            const printed = [];
            const original = process.stdout.write;
            process.stdout.write = (chunk) => {
                printed.push(String(chunk));
                return true;
            };
            try {
                finalize.emitTail({
                    nextAction: 'Run /magicspec task engine to decompose Phase 2',
                    workspace: 'engine',
                    findings: [],
                });
                finalize.emitTail({
                    nextAction: 'Plan complete — nothing pending',
                    workspace: 'engine',
                    findings: [],
                });
            } finally {
                process.stdout.write = original;
            }
            const text = printed.join('');
            assert.strictEqual(
                text.split('Next: /magicspec').length - 1,
                1,
                'one handoff line, and none for a statement',
            );
            assert.ok(
                text.includes(
                    '### Next step\n\nRun /magicspec task engine to decompose Phase 2\n\nNext: /magicspec task engine — standard reasoning',
                ),
                'the line follows the step',
            );
            assert.ok(
                !/Run \/magicspec task engine to decompose Phase 2[^\n]*reasoning/.test(text),
                'the Next Action itself carries no demand',
            );

            // An unreadable router costs the line, never the finalization.
            fs.rmSync(path.join(tempDir, 'skills', 'magicspec', 'SKILL.md'));
            assert.strictEqual(line('Run /magicspec plan engine'), null);
        } finally {
            cleanup(tempDir);
        }
    });

    test('shipped text: every pipeline body says the finalization output ends with the handoff line, printed once before the checklist', () => {
        for (const body of [
            'spec',
            'plan',
            'task',
            'run',
            'rule',
        ]) {
            const text = readShipped(`skills/magicspec/workflows/${body}.md`);
            const section = text.slice(text.indexOf('## Finalization Protocol'));
            assert.ok(
                section.includes('It ends with the handoff line'),
                `${body}.md: the finalization step names the handoff line`,
            );
            assert.ok(
                /handoff line[^\n]*(?:once|before the (?:Completion )?Checklist)/i.test(section),
                `${body}.md: printed once, before the checklist`,
            );
            assert.ok(
                /never refuses|advice|not a warning/i.test(section),
                `${body}.md: the demand is advice`,
            );
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The commands beside the next step (finalizer.8)
    // ───────────────────────────────────────────────────────────────────────────
    const besideFixture = (plan) => {
        const tempDir = createTempWorkspace(true);
        createFinalizeFixture(tempDir, {
            workspace: 'engine',
        });
        // The handoff line reads the commands of the router.
        writeTreeFile(
            tempDir,
            'skills/magicspec/SKILL.md',
            readShipped('skills/magicspec/SKILL.md'),
        );
        writeTreeFile(tempDir, '.magicspec/engine/plan.md', plan);
        commitFixture(tempDir);
        return tempDir;
    };

    const finalizeOutput = (tempDir, workflow) =>
        execSync(
            `node skills/magicspec/scripts/finalize.js --workflow=${workflow} --workspace=engine --force`,
            {
                cwd: tempDir,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    MAGIC_FINALIZE: '',
                },
            },
        );

    test('the commands beside the next step: a run that records a milestone done in uncommitted work lists ship commit and measure health before the handoff line (finalizer.8)', () => {
        const tempDir = besideFixture('# Plan\n\n## M1 — First\n\n## M2 — Second\n');
        try {
            writeTreeFile(
                tempDir,
                '.magicspec/engine/memory/state.md',
                '# State\n\n- Done: M1 — built\n',
            );
            writeTreeFile(tempDir, 'src/app.js', 'module.exports = 1;\n');
            const out = finalizeOutput(tempDir, 'run');
            const heading = out.indexOf('Also useful now:');
            const handoff = out.indexOf('\nNext: /magicspec');
            assert.ok(heading !== -1 && heading < handoff, out);
            const list = out.slice(heading, out.indexOf('### Next step'));
            assert.match(list, /\/magicspec ship commit — built work is not committed/);
            assert.match(list, /\/magicspec measure health — M1 was recorded done/);
            assert.strictEqual(list.match(/\/magicspec /g).length, 3, list);
            assert.match(out.trimEnd().split('\n').pop(), /^Next: \/magicspec /);

            writeTreeFile(
                tempDir,
                '.magicspec/settings.json',
                JSON.stringify({
                    nextSteps: {
                        beside: false,
                    },
                }),
            );
            assert.doesNotMatch(finalizeOutput(tempDir, 'run'), /Also useful now:/);
        } finally {
            cleanup(tempDir);
        }
    });

    test('the commands beside the next step: after spec on a fresh set no heading is printed (finalizer.8)', () => {
        const tempDir = besideFixture('# Plan\n');
        try {
            writeTreeFile(tempDir, '.magicspec/engine/spec/a.md', '# A\n');
            assert.doesNotMatch(finalizeOutput(tempDir, 'spec'), /Also useful now:/);
        } finally {
            cleanup(tempDir);
        }
    });

    test('the record of the host gives the size and the model of the main conversation, and nothing where it cannot be read (kernel.12)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { recordedSession } = requireFromFixture(tempDir, 'lib', 'host-session.js');
            const { env, write } = hostRecord(tempDir);
            assert.strictEqual(recordedSession(env), null, 'no record');
            assert.strictEqual(recordedSession({}), null, 'outside a session');
            write(90000, 200000, {
                tokens: 5000,
                side: true,
            });
            assert.deepStrictEqual(recordedSession(env), {
                tokens: 200000,
                model: 'claude-opus-9',
            });
            writeTreeFile(
                tempDir,
                `host/projects/any/${env.CLAUDE_CODE_SESSION_ID}.jsonl`,
                '{"usage" cut\nno line of a log\n',
            );
            assert.strictEqual(recordedSession(env), null, 'an unreadable record');
            assert.strictEqual(
                recordedSession({
                    ...env,
                    CLAUDE_CODE_SESSION_ID: '../recorded',
                }),
                null,
                'a name that leaves the folder',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('the advice on the session and the model follows the recorded size, the demand and the settings (finalizer.10)', () => {
        const tempDir = besideFixture('# Plan\n\n## M1 — First\n');
        try {
            const { sessionAdvice } = requireFromFixture(tempDir, 'lib', 'session-advice.js');
            const id = 'a1b2c3d4-0000';
            const config = path.join(tempDir, 'host');
            const answer = (tokens, extra = {}) =>
                JSON.stringify({
                    type: 'assistant',
                    message: {
                        model: 'claude-opus-9',
                        usage: {
                            input_tokens: 0,
                            cache_read_input_tokens: tokens,
                        },
                    },
                    ...extra,
                });
            const log = (...lines) =>
                writeTreeFile(tempDir, `host/projects/any/${id}.jsonl`, `${lines.join('\n')}\n`);
            /** @type {NodeJS.ProcessEnv} */
            const env = {
                CLAUDECODE: '1',
                CLAUDE_CODE_SESSION_ID: id,
                CLAUDE_CONFIG_DIR: config,
                CLAUDE_EFFORT: 'xhigh',
            };
            const designAbs = path.join(tempDir, '.magicspec');
            const advise = (demand, over = env) =>
                sessionAdvice({
                    projectRoot: tempDir,
                    designAbs,
                    workspace: 'engine',
                    demand,
                    env: over,
                });
            const settings = (nextSteps) =>
                writeTreeFile(
                    tempDir,
                    '.magicspec/settings.json',
                    JSON.stringify({
                        nextSteps,
                    }),
                );

            // The last answer of the main conversation counts, not one of a subagent.
            log(
                answer(200000),
                answer(5000, {
                    isSidechain: true,
                }),
            );
            const large = advise('standard');
            assert.match(large, /200k tokens of context.*`\/clear`/);
            assert.match(large, /`\/model sonnet` with `\/effort medium`.*right after `\/clear`/);

            log(answer(40000));
            assert.match(advise('standard'), /40k tokens of context: going on here is fine/);
            assert.match(
                advise('deep', {
                    ...env,
                    CLAUDE_EFFORT: 'high',
                }),
                /deep reasoning: keep claude-opus-9, effort high/,
            );
            assert.strictEqual(advise(null), null, 'a small session with no next command');

            log(answer(200000));
            settings({
                freshAbove: 0,
            });
            assert.match(advise('light'), /going on here is fine/);
            settings({
                session: false,
            });
            assert.strictEqual(advise('light'), null);
            settings({});

            // Every other host is advised by the demand alone, with its own commands.
            for (const [variable, fresh] of [
                [
                    'CODEX_HOME',
                    '/new',
                ],
                [
                    'GEMINI_CLI',
                    '/clear',
                ],
                [
                    'QWEN_CODE',
                    '/clear',
                ],
            ]) {
                const other = sessionAdvice({
                    projectRoot: tempDir,
                    demand: 'deep',
                    finished: 'standard',
                    env: {
                        [variable]: '1',
                    },
                });
                assert.ok(other.includes(`a new session (\`${fresh}\`)`), other);
                assert.match(other, /`\/model`: the strongest model/);
                assert.doesNotMatch(other, /\dk tokens|opus|sonnet|haiku/);
            }
            const unknown = sessionAdvice({
                projectRoot: tempDir,
                demand: 'standard',
                finished: 'standard',
                env: {},
            });
            assert.doesNotMatch(unknown, /\dk tokens|\/clear|\/new|\/model/);
            assert.match(unknown, /as for the command just finished, keep the model/);
            settings({
                models: {
                    deep: 'gemini-pro-9',
                },
            });
            assert.match(
                advise('deep', {
                    GEMINI_CLI: '1',
                }),
                /`\/model`: gemini-pro-9/,
            );
            settings({});

            // The block stands before the handoff line of the report.
            const printed = execSync(
                'node skills/magicspec/scripts/finalize.js --workflow=run --workspace=engine --force',
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        ...env,
                        MAGIC_FINALIZE: '',
                    },
                },
            );
            const block = printed.indexOf('Session and model for the next step:');
            assert.ok(block !== -1 && block < printed.indexOf('### Next step'), printed);
            assert.match(printed.trimEnd().split('\n').pop(), /^Next: \/magicspec /);

            execSync(
                'node skills/magicspec/scripts/executor.js checkpoint --workspace=engine --start --command=goal',
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(advise('standard'), null, 'nothing is advised inside a goal');
        } finally {
            cleanup(tempDir);
        }
    });

    test('the commands beside the next step: each condition names its command, in order, without the finalized workflow or the handoff step (finalizer.8)', () => {
        const tempDir = besideFixture('# Plan\n\n## M1 — First\n');
        try {
            const wsDir = path.join(tempDir, '.magicspec', 'engine');
            const { besideCommands } = requireFromFixture(tempDir, 'lib', 'next-commands.js');
            const list = (workflow, handoff) =>
                besideCommands({
                    projectRoot: tempDir,
                    wsDir,
                    workflow,
                    handoff,
                    written: [
                        'CHANGELOG.md',
                    ],
                }).map((s) => s.command);

            assert.deepStrictEqual(list('run', 'run'), [
                'goal M1',
            ]);
            writeTreeFile(tempDir, '.magicspec/engine/stack/node/tasks/M1.md', '# Tasks\n');
            writeTreeFile(tempDir, 'CHANGELOG.md', '# Changelog\n');
            assert.deepStrictEqual(list('run', 'run'), [], 'the changelog is no built work');

            // The scenario is the shipped form filled in: what a task writes the reader finds.
            const form = readShipped('skills/magicspec/templates/simulation.md');
            writeTreeFile(
                tempDir,
                '.magicspec/engine/simulations/shop.md',
                form
                    .replace('S-{n}: {title}', 'S-1: Buy')
                    .replaceAll('M{n}', 'M1')
                    .replace(/^\*\*Last run:\*\*[\s\S]*/m, '**Last run:** never\n'),
            );
            writeTreeFile(
                tempDir,
                '.magicspec/engine/memory/state.md',
                '# State\n\n- Done: M1 — built\n',
            );
            writeTreeFile(
                tempDir,
                '.magicspec/engine/changes.md',
                '# Changes\n\n## C1 — x\n\n- Status: built\n',
            );
            writeTreeFile(tempDir, 'package.json', '{"dependencies":{"a":"1.0.0"}}\n');
            fs.mkdirSync(path.join(tempDir, 'docs'));
            // The readme of the state folder is not the project's documentation.
            writeTreeFile(tempDir, '.magicspec/README.md', '# State folder\n');
            assert.deepStrictEqual(list('run', 'plan'), [
                'ship commit',
                'review diff',
                'simulate shop',
            ]);
            assert.deepStrictEqual(list('ship', 'review'), [
                'simulate shop',
                'measure health',
                'docs sync',
            ]);
            assert.deepStrictEqual(list('review', 'ship'), [
                'simulate shop',
                'measure health',
                'docs sync',
            ]);
            assert.deepStrictEqual(list('measure', 'docs'), [
                'ship commit',
                'review diff',
                'simulate shop',
            ]);
            // A project that keeps no documentation is not told to sync it.
            fs.rmdirSync(path.join(tempDir, 'docs'));
            fs.rmSync(path.join(tempDir, 'README.md'), {
                force: true,
            });
            assert.ok(!list('ship', 'review').includes('docs sync'));
            writeTreeFile(tempDir, 'README.md', '# Shop\n');
            commitFixture(tempDir);
            assert.deepStrictEqual(list('run', 'run'), [
                'simulate shop',
            ]);
        } finally {
            cleanup(tempDir);
        }
    });
    test('the commands beside the next step: a review is offered only while a file of the work is not as a review judged it (finalizer.8)', () => {
        const tempDir = besideFixture('# Plan\n');
        try {
            const wsDir = path.join(tempDir, '.magicspec', 'engine');
            const { besideCommands } = requireFromFixture(tempDir, 'lib', 'next-commands.js');
            const { openReview, closeReview } = requireFromFixture(
                tempDir,
                'lib',
                'review-scope.js',
            );
            const offered = () =>
                besideCommands({
                    projectRoot: tempDir,
                    wsDir,
                    workflow: 'run',
                    handoff: null,
                    written: [
                        'CHANGELOG.md',
                    ],
                }).map((s) => s.command);
            const review = [
                'ship commit',
                'review diff',
            ];
            writeTreeFile(tempDir, 'src/a.js', 'a\n');
            assert.deepStrictEqual(offered(), review);
            const open = (/** @type {string} */ base) =>
                openReview({
                    projectRoot: tempDir,
                    wsDir,
                    files: [
                        'src/a.js',
                    ],
                    base,
                    head: null,
                    whole: false,
                });
            open('HEAD');
            assert.deepStrictEqual(offered(), review, 'opened and not recorded');
            closeReview(wsDir, 'R1');
            // The changelog is written by the delivery and is no built work.
            writeTreeFile(tempDir, 'CHANGELOG.md', '# Changelog\n');
            assert.deepStrictEqual(offered(), [
                'ship commit',
            ]);
            writeTreeFile(tempDir, 'src/a.js', 'a changed\n');
            assert.deepStrictEqual(offered(), review);

            // On a branch, what a commit holds is read against the default branch alone.
            commitFixture(tempDir);
            execSync('git checkout -q -b work', {
                cwd: tempDir,
            });
            writeTreeFile(tempDir, 'src/a.js', 'a changed on the branch\n');
            commitFixture(tempDir);
            writeTreeFile(tempDir, 'src/a.js', 'a changed again\n');
            open('HEAD');
            closeReview(wsDir, 'R2');
            assert.deepStrictEqual(offered(), review, 'read against the last commit alone');
            open('master');
            closeReview(wsDir, 'R3');
            assert.deepStrictEqual(offered(), [
                'ship commit',
            ]);
        } finally {
            cleanup(tempDir);
        }
    });
    test('the commands beside the next step: while the newest review of a diff failed its repair or a new review stands in the place of the commit (finalizer.8)', () => {
        const tempDir = besideFixture('# Plan\n');
        try {
            const wsDir = path.join(tempDir, '.magicspec', 'engine');
            const { besideCommands } = requireFromFixture(tempDir, 'lib', 'next-commands.js');
            const { openReview, closeReview } = requireFromFixture(
                tempDir,
                'lib',
                'review-scope.js',
            );
            const offered = (/** @type {string | null} */ handoff = null, workflow = 'review') =>
                besideCommands({
                    projectRoot: tempDir,
                    wsDir,
                    workflow,
                    handoff,
                    written: [],
                }).map((s) => s.command);
            const reviewed = (/** @type {string} */ id, /** @type {string} */ verdict) => {
                openReview({
                    projectRoot: tempDir,
                    wsDir,
                    files: [
                        'src/a.js',
                    ],
                    base: 'HEAD',
                    head: null,
                    whole: false,
                });
                writeTreeFile(
                    tempDir,
                    `.magicspec/engine/reviews/${id}.md`,
                    `# ${id}\n\n**Target:** diff — the work\n\n## Verdict\n\n${verdict}\n`,
                );
                closeReview(wsDir, id);
            };
            writeTreeFile(tempDir, 'src/a.js', 'a\n');
            reviewed('R1', '`fail` — F1 blocks');
            assert.deepStrictEqual(offered(), [
                'fix R1',
            ]);
            // The handoff may name the same command for a feedback note.
            assert.deepStrictEqual(offered('fix'), [
                'fix R1',
            ]);
            assert.deepStrictEqual(offered(null, 'fix'), [], 'the command just finalized');

            const changes = '.magicspec/engine/changes.md';
            writeTreeFile(tempDir, changes, '# Changes\n\n- Source: `reviews/R11.md`\n');
            assert.deepStrictEqual(offered(), [
                'fix R1',
            ]);
            writeTreeFile(tempDir, changes, '# Changes\n\n- Source: F1 of `reviews/R1.md`\n');
            assert.deepStrictEqual(offered(), [], 'the repair is recorded and not built');

            writeTreeFile(tempDir, 'src/a.js', 'a repaired\n');
            assert.deepStrictEqual(offered(null, 'run'), [
                'review diff',
            ]);
            reviewed('R2', '`pass` — nothing blocks');
            assert.deepStrictEqual(offered(), [
                'ship commit',
            ]);
            reviewed('R3', 'none stated');
            assert.deepStrictEqual(offered(), [
                'ship commit',
            ]);
            // With the work committed a failed review has nothing to hold back.
            reviewed('R4', '`fail`');
            commitFixture(tempDir);
            assert.deepStrictEqual(offered(), []);
        } finally {
            cleanup(tempDir);
        }
    });
    test('the commands beside the next step: an uncommitted milestone is dated by the local day, so a scenario run that day is not behind (finalizer.8)', (t) => {
        const zone = process.env.TZ;
        const tempDir = besideFixture('# Plan\n');
        try {
            const { besideCommands } = requireFromFixture(tempDir, 'lib', 'next-commands.js');
            writeTreeFile(
                tempDir,
                '.magicspec/engine/memory/state.md',
                '# State\n\n- Done: M1 — built\n',
            );
            writeTreeFile(
                tempDir,
                '.magicspec/engine/simulations/shop.md',
                '# Shop\n\n## S-1: Buy\n\n**Milestone:** M1\n\n**Last run:** 2026-12-09\n',
            );
            // 03:00 UTC on the tenth is still the ninth in New York.
            process.env.TZ = 'America/New_York';
            t.mock.timers.enable({
                apis: [
                    'Date',
                ],
                now: Date.UTC(2026, 11, 10, 3),
            });
            const commands = besideCommands({
                projectRoot: tempDir,
                wsDir: path.join(tempDir, '.magicspec', 'engine'),
                workflow: 'run',
                handoff: null,
                written: [],
            }).map((s) => s.command);
            assert.ok(!commands.includes('simulate shop'), commands.join());
        } finally {
            if (zone === undefined) delete process.env.TZ;
            else process.env.TZ = zone;
            cleanup(tempDir);
        }
    });

    test('the commands beside the next step: a committed file over a megabyte is still read, so its records do not count as new (finalizer.8)', () => {
        const tempDir = besideFixture('# Plan\n');
        try {
            const { headText } = requireFromFixture(tempDir, 'lib', 'git-utils.js');
            const big = `# State\n${'- Done: M1 — built\n'.repeat(80000)}`;
            writeTreeFile(tempDir, '.magicspec/engine/memory/state.md', big);
            commitFixture(tempDir);
            assert.strictEqual(
                headText(tempDir, '.magicspec/engine/memory/state.md')?.length,
                big.length,
            );
        } finally {
            cleanup(tempDir);
        }
    });
};
