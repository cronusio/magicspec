// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const {
    TESTS_DIR,
    scriptsDir,
    requireFromFixture,
    createTempWorkspace,
    writeTreeFile,
    cleanup,
} = require('./lib/base');
const {
    makeFinalizeProject,
    runEngine,
    shippedRoot,
    readShipped,
    listShipped,
    engineBodies,
    lineWith,
    cardLine,
} = require('./lib/sim');

module.exports = () => {
    test('a defect report given to spec is routed to fix with one [DR] line and its override, a mixed request goes to fix for the defect, an idea stays an idea, and no shipped text names the maintenance command', () => {
        const router = readShipped('skills/magicspec/SKILL.md');
        const step = router.slice(
            router.indexOf("3. **Check that the argument can be this command's.**"),
            router.indexOf('4. **Read the body.**'),
        );
        assert.ok(
            step.length > 0 && router.indexOf('3. **Check that the argument') !== -1,
            'the router has the step',
        );
        const reverse = lineWith(step, '**The reverse (a defect report is not an idea).**');
        assert.ok(reverse, 'step 3 has the reverse route');
        for (const needle of [
            'Input given to `spec` that is a defect report',
            'an error message or stack trace',
            'a pasted bug report',
            'a statement that existing behaviour is wrong ("X does not work", "Y fails when Z") with nothing new to build',
            'runs `fix` instead',
            '`[DR] Routed to fix — a defect report, not an idea. (Override: /magicspec spec "{text}")`',
            'both reports a defect and asks for new behaviour goes to `fix` for the defect',
            'the new behaviour is a specification gap it records or the next step it names',
            'A feature request or a plain idea is never a defect report',
            'is not routed twice',
        ]) {
            assert.ok(reverse.includes(needle), `step 3 states: ${needle}`);
        }

        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const testAt = spec.indexOf('### Defect Report Test (After the Input Pass, Before Step 0)');
        assert.notStrictEqual(testAt, -1, 'the specification workflow has the test');
        assert.ok(
            spec.indexOf('### Input Pass (First Step, Before Step 0)') < testAt,
            'it follows the Input Pass',
        );
        assert.ok(
            testAt < spec.indexOf('### Step 0: Workspace Intent Detection'),
            'and precedes Step 0',
        );
        const section = spec.slice(testAt, spec.indexOf('### Step 0: Workspace Intent Detection'));
        for (const needle of [
            'typed, entered in the argument form, chosen in the picker',
            "the defect-report test of the router's Dispatch step 3",
            'nothing is written here — no workspace is created, no intake survey is opened',
            'goes to `fix` for the defect',
            'stays an idea',
        ]) {
            assert.ok(section.includes(needle), `the section states: ${needle}`);
        }
        assert.ok(
            spec.includes('- **Defect reports**:') && spec.includes('☐ Defect Report Test:'),
            'the hints and the checklist carry it',
        );

        // The maintenance command is named by the repository's own text, never by a shipped body or router.
        for (const rel of [
            'skills/magicspec/SKILL.md',
            'skills/magicspec/workflows/spec.md',
            'skills/magicspec/workflows/fix.md',
        ]) {
            assert.ok(
                !readShipped(rel).includes('magicspec-dev'),
                `${rel} names no maintenance command`,
            );
        }
    });

    // A function that sets `feedback.channel` in an existing registry and keeps the rest of it.
    const channelPatcher = (registry) => (value) => {
        fs.writeFileSync(
            path.join(path.dirname(registry), 'settings.json'),
            JSON.stringify({
                feedback: {
                    channel: value,
                },
            }),
        );
    };

    test('finalize lists the pending notes between the digest and the next step: each draft offered once, off prints nothing, a preview offers nothing, a fault in the store costs the block and nothing else', () => {
        const project = makeFinalizeProject();
        try {
            const library = requireFromFixture(project.dir, 'lib', 'feedback.js');
            const note = (summary) =>
                library.addNote(
                    {
                        kind: 'bug',
                        summary,
                        tried: 't',
                        happened: 'h',
                    },
                    {},
                    project.dir,
                );
            note('first problem');
            note('second problem');
            const setChannel = channelPatcher(
                path.join(project.dir, '.magicspec', 'workspace.json'),
            );
            const finalize = (...extra) =>
                runEngine(project.dir, 'finalize', '--workflow=run', '--workspace=ws', ...extra);
            const offered = () =>
                library.loadStore(project.dir).notes.map((n) => Boolean(n.offeredAt));

            // A preview lists and records no offer.
            const preview = finalize('--dry-run');
            assert.strictEqual(preview.status, 0, preview.stdout + preview.stderr);
            assert.match(
                preview.stdout,
                /### Feedback notes\n\n2 notes pending\. Offer each draft once: run `.*feedback draft`, show the person the complete report it prints and ask: submit, keep as text, or discard\./,
            );
            assert.deepStrictEqual(
                offered(),
                [
                    false,
                    false,
                ],
                'a preview records no offer',
            );
            assert.ok(
                !/\[dry-run\][^\n]*feedback\.json/.test(preview.stdout),
                'and does not even try to write the store',
            );

            // The first real listing offers each note once, between the digest and the next step.
            const first = finalize();
            assert.strictEqual(first.status, 0, first.stdout + first.stderr);
            assert.match(
                first.stdout,
                /- n1 {2}bug {2}first problem\n- n2 {2}bug {2}second problem/,
            );
            assert.ok(
                first.stdout.indexOf('### Feedback notes') < first.stdout.indexOf('### Next step'),
                'the block precedes the next step',
            );
            assert.match(
                first.stdout,
                /\nNext: \/magicspec /,
                'the handoff line is still printed, once',
            );
            assert.ok(
                !first.stdout.includes('Run /magicspec fix'),
                'outside the engine repository the notes are not a work queue: the next step is the plan state',
            );
            assert.deepStrictEqual(offered(), [
                true,
                true,
            ]);

            // A later listing names them as offered and does not ask again.
            const second = finalize();
            assert.strictEqual(second.status, 0);
            assert.match(
                second.stdout,
                /Offered before and not answered \(listed again, not asked again\):\n- n1 {2}bug {2}first problem/,
            );
            assert.ok(!second.stdout.includes('Offer each draft once'), 'it is not asked again');

            // The channel draft removes submission from the answers; off prints nothing.
            library.addNote(
                {
                    kind: 'docs',
                    summary: 'third problem',
                    tried: 't',
                    happened: 'h',
                },
                {},
                project.dir,
            );
            setChannel('draft');
            assert.match(
                finalize().stdout,
                /ask: keep as text, or discard \(the channel is draft: the agent cannot publish\)\./,
            );
            setChannel('off');
            const off = finalize();
            assert.strictEqual(off.status, 0);
            assert.ok(!off.stdout.includes('### Feedback notes'), 'off prints nothing');

            // A fault in the store costs the block and nothing else.
            setChannel('full');
            fs.writeFileSync(library.storePath(project.dir), '{ not json');
            const broken = finalize();
            assert.strictEqual(broken.status, 0, 'a broken store never fails a workflow');
            assert.ok(!broken.stdout.includes('### Feedback notes'));
            assert.match(broken.stdout, /### Next step/);
        } finally {
            cleanup(project.dir);
        }
    });

    test("in the engine's repository the notes are a work queue: listed as fix candidates, nothing offered, the next step is the fix command unless the replan funnel comes first", () => {
        const project = makeFinalizeProject();
        try {
            fs.mkdirSync(path.join(project.dir, 'scripts'), {
                recursive: true,
            });
            fs.writeFileSync(
                path.join(project.dir, 'scripts', 'generate-checksums.js'),
                '// the developer predicate: the maintenance tooling is present\n',
            );
            const library = requireFromFixture(project.dir, 'lib', 'feedback.js');
            library.addNote(
                {
                    kind: 'bug',
                    summary: 'a guard fires twice',
                    tried: 't',
                    happened: 'h',
                },
                {},
                project.dir,
            );
            library.addNote(
                {
                    kind: 'improvement',
                    summary: 'a message is vague',
                    tried: 't',
                    happened: 'h',
                },
                {},
                project.dir,
            );
            const result = runEngine(project.dir, 'finalize', '--workflow=run', '--workspace=ws');
            assert.strictEqual(result.status, 0, result.stdout + result.stderr);
            assert.match(
                result.stdout,
                /### Feedback notes — fix candidates\n\n2 notes recorded about the engine are work items in this repository, not reports: nothing is drafted or offered for submission\.\n- n1 {2}bug {2}a guard fires twice/,
            );
            assert.ok(!result.stdout.includes('Offer each draft once'), 'nothing is offered');
            assert.deepStrictEqual(
                library.loadStore(project.dir).notes.map((n) => Boolean(n.offeredAt)),
                [
                    false,
                    false,
                ],
                'nothing is marked offered',
            );
            assert.match(
                result.stdout,
                /### Next step\n\nRun \/magicspec fix ws to work through 2 pending feedback notes\n\nNext: \/magicspec fix ws — deep reasoning/,
            );

            // The choice itself: the queue outranks continuing the work, not the replan funnel, and an empty or switched-off queue changes nothing.
            const nextActionLib = require(path.join(scriptsDir, 'lib', 'next-action.js'));
            const state = path.join(project.dir, '.magicspec');
            const wsDir = path.join(state, 'ws');
            assert.strictEqual(
                nextActionLib.workQueueFirst(
                    'ws',
                    wsDir,
                    'Execute T-1A01 Do it via /magicspec run ws',
                ),
                'Run /magicspec fix ws to work through 2 pending feedback notes',
            );
            assert.strictEqual(
                nextActionLib.workQueueFirst(
                    'ws',
                    wsDir,
                    'Run /magicspec plan ws to revalidate the plan against amended rules',
                ),
                'Run /magicspec plan ws to revalidate the plan against amended rules',
                'the replan funnel keeps its place',
            );
            const setChannel = channelPatcher(path.join(state, 'workspace.json'));
            setChannel('off');
            assert.strictEqual(
                nextActionLib.workQueueFirst(
                    'ws',
                    wsDir,
                    'Execute T-1A01 Do it via /magicspec run ws',
                ),
                'Execute T-1A01 Do it via /magicspec run ws',
                'a switched-off channel changes nothing',
            );
            setChannel('full');
            for (const id of [
                'n1',
                'n2',
            ])
                library.discardNote(id, project.dir);
            assert.strictEqual(
                nextActionLib.workQueueFirst(
                    'ws',
                    wsDir,
                    'Execute T-1A01 Do it via /magicspec run ws',
                ),
                'Execute T-1A01 Do it via /magicspec run ws',
                'an empty queue changes nothing',
            );
        } finally {
            cleanup(project.dir);
        }
    });

    test("what the maintenance router's removed repair and synchronization bodies alone said stands in the development guide: the siblings over the whole shipped folder, a harness case shown to fail, the main line alone, a scenario step in a disposable copy, the stages of the repository's program (dev_skill.1)", () => {
        const guide = readShipped('docs/development.md');
        const part = (/** @type {string} */ heading, /** @type {string} */ next) =>
            guide.slice(guide.indexOf(heading), guide.indexOf(next));
        const repair = part('## Repairing the engine', '## Synchronizing the repository');
        for (const needle of [
            'all of `skills/magicspec/` — workflow bodies, role cards, references, templates and scripts',
            '**Write the harness case first and run it red.**',
            'must report an entry that reverts it as `CAUGHT`',
            '**Run `update-engine-meta` at once**',
            'The earlier release lines `v3.0` and `v2.1` are not updated: nothing is ported to them',
            'with the checkout under `/home`, not `/tmp`',
            "never in this repository's own state folder",
            'the repair does not write the `Last run` record',
            '`node scripts/validate-hardlinks.js`',
        ])
            assert.ok(repair.includes(needle), `the repair section states: ${needle}`);
        const sync = part('## Synchronizing the repository', '## Releasing');
        for (const needle of [
            '`/magicspec sync` with no area and no workspace runs `node scripts/sync.js` here',
            'A second run with no change of the sources writes nothing',
            '**Engine metadata**',
            '**Version anchor**',
            '**Links**',
            '**Project state**',
            '**Documentation**',
            '`/magicspec sync {area}` runs the pass of stage 4 alone',
        ])
            assert.ok(sync.includes(needle), `the synchronization section states: ${needle}`);
        // The flags the guide names are the ones the program reads.
        const program = fs.readFileSync(path.join(TESTS_DIR, '..', 'scripts', 'sync.js'), 'utf8');
        for (const flag of sync.match(/--[a-z-]+/g) ?? [])
            assert.ok(program.includes(`'${flag}'`), `scripts/sync.js reads ${flag}`);
        assert.ok(
            !readShipped('skills/magicspec/workflows/fix.md').includes('magicspec-dev'),
            'the shipped triage names no maintenance step',
        );
    });

    test('the maintenance projection takes its own link for current when the link or the repository path spells the drive letter in another case', {
        skip: process.platform !== 'win32' && 'drive letters exist on Windows alone',
    }, () => {
        const projection = require(
            path.join(TESTS_DIR, '..', 'scripts', 'init', 'project-dev-skill.js'),
        );
        const dir = createTempWorkspace();
        try {
            writeTreeFile(
                dir,
                'skills/magicspec-dev/SKILL.md',
                '| `test` | Checks | `workflows/test.md` |\n',
            );
            const drive =
                dir[0] === dir[0].toUpperCase() ? dir[0].toLowerCase() : dir[0].toUpperCase();
            const respelled = drive + dir.slice(1);
            // A link a setup script made from a shell that typed the drive the other way.
            fs.mkdirSync(path.join(dir, '.agents', 'skills'), {
                recursive: true,
            });
            fs.symlinkSync(
                path.join(respelled, 'skills', 'magicspec-dev'),
                path.join(dir, '.agents', 'skills', 'magicspec-dev'),
                'junction',
            );
            for (const root of [
                dir,
                respelled,
            ])
                assert.deepStrictEqual(
                    projection.project(root).filter((line) => line.startsWith('conflict')),
                    [],
                    `no conflict from ${root}`,
                );
        } finally {
            cleanup(dir);
        }
    });

    test('the entry of a command the maintenance skill no longer has is removed, and an unmarked file, the entry of a command it has and the entry of another tool stay (maintenance.6, maintenance.b1)', () => {
        const projection = require(
            path.join(TESTS_DIR, '..', 'scripts', 'init', 'project-dev-skill.js'),
        );
        const dir = createTempWorkspace();
        const folder = '.agents/workflows/magicspec-dev';
        const at = (name) => path.join(dir, folder, name);
        try {
            writeTreeFile(
                dir,
                'skills/magicspec-dev/SKILL.md',
                '| `test` | Checks | `workflows/test.md` |\n',
            );
            writeTreeFile(dir, `${folder}/test.md`, '<!-- magicspec-dev-command test -->\n');
            writeTreeFile(dir, `${folder}/fix.md`, '<!-- magicspec-dev-command fix -->\n');
            writeTreeFile(dir, `${folder}/mine.md`, 'A command of my own.\n');
            writeTreeFile(dir, `${folder}/sync.md`, '<!-- magicspec-command sync -->\n');
            const report = projection.project(dir);
            assert.deepStrictEqual(
                fs.readdirSync(path.join(dir, folder)).sort(),
                [
                    'mine.md',
                    'sync.md',
                    'test.md',
                ],
                'the removed command alone lost its entry',
            );
            assert.deepStrictEqual(
                report.filter((line) => line.startsWith('removed')),
                [
                    `removed ${folder}/fix.md`,
                ],
                'one line for it',
            );
            assert.strictEqual(fs.readFileSync(at('mine.md'), 'utf8'), 'A command of my own.\n');
            assert.strictEqual(
                fs.readFileSync(at('sync.md'), 'utf8'),
                '<!-- magicspec-command sync -->\n',
            );
            assert.deepStrictEqual(projection.project(dir), [], 'a second run reports nothing');
        } finally {
            cleanup(dir);
        }
    });

    test('the maintenance router has the space grammar, reads the colon spelling as text, lists five commands in the three-column shape the projection reads, with a body for each and none beside them, and names no printed colon form itself', () => {
        const router = readShipped('skills/magicspec-dev/SKILL.md');
        const projection = require(
            path.join(TESTS_DIR, '..', 'scripts', 'init', 'project-dev-skill.js'),
        );
        assert.deepStrictEqual(
            projection.readCommands(path.resolve(TESTS_DIR, '..')).map((c) => c.name),
            [
                'init',
                'test',
                'release',
                'reverse',
                'steward',
            ],
            'the projection reads the five rows in table order',
        );
        assert.ok(router.includes('One skill, five commands, for the developer repository only.'));
        assert.ok(
            router.includes(
                'The grammar is `/magicspec-dev <command> [argument]`. The colon spelling `/magicspec-dev:<command>`, typed as text, is read as that command too and is never printed by this router.',
            ),
            'the space grammar, the colon spelling read as text',
        );
        assert.ok(
            router.includes(
                'Take the command from the first word after `magicspec-dev` (or `/magicspec-dev`)',
            ),
            'the dispatch reads both spellings',
        );
        const description = /^description: (.*)$/m.exec(router)[1];
        for (const command of [
            'init',
            'test',
            'release',
            'reverse',
            'steward',
        ])
            assert.ok(description.includes(`\`${command}\``), `the description names ${command}`);
        const rows = router.split('\n').filter((line) => /^\| `[a-z]+` \|/.test(line));
        assert.ok(
            !/`(?:fix|sync)`/.test(description),
            "the description names no command of the user's skill",
        );
        assert.strictEqual(rows.length, 5, 'five rows');
        assert.deepStrictEqual(
            fs.readdirSync(path.join(shippedRoot, 'skills', 'magicspec-dev', 'workflows')).sort(),
            [
                'init.md',
                'release.md',
                'reverse.md',
                'steward.md',
                'test.md',
            ],
            'the bodies are those of the five commands',
        );
        for (const row of rows) {
            const name = /^\| `([a-z]+)`/.exec(row)[1];
            assert.ok(
                row.endsWith(`| \`workflows/${name}.md\` |`),
                `${name}: the body path ends the row`,
            );
            assert.ok(
                fs.existsSync(
                    path.join(shippedRoot, 'skills', 'magicspec-dev', 'workflows', `${name}.md`),
                ),
                `${name}: the body exists`,
            );
        }
        assert.ok(
            !/\/magicspec-dev:[a-z]/.test(router.replace('`/magicspec-dev:<command>`', '')),
            'the router prints no colon form',
        );

        // The maintenance command is stated in the repository's own documents, not in any shipped file.
        const development = readShipped('docs/development.md');
        assert.ok(
            development.includes('## Maintenance commands') &&
                !/^\| `(?:fix|sync)` \|/m.test(development),
            'the development guide lists the commands, without a repair or a synchronization of its own',
        );
        // The one route for a failed step of the engine's own scenarios.
        assert.ok(
            readShipped('docs/dev-test.md').includes(
                'ends the `simulate` run with `/magicspec fix` as its one next step, as in every project; in this repository that command repairs the engine itself',
            ),
            'the contributor page names the one route',
        );
        assert.ok(
            readShipped('docs/distribution.md').includes(
                'the maintenance commands `init`, `test`, `release`, `reverse` and `steward`',
            ),
            'the distribution page lists the set',
        );
        for (const rel of [
            'skills/magicspec/SKILL.md',
            'skills/magicspec/workflows/fix.md',
        ])
            assert.ok(
                !readShipped(rel).includes('magicspec-dev'),
                `${rel} names no maintenance command`,
            );
    });

    test('the steward body and its references name only scripts and references that exist, and the references folder holds exactly the ones the body loads (steward.b2)', () => {
        const root = path.resolve(TESTS_DIR, '..');
        const skill = path.join(root, 'skills', 'magicspec-dev');
        const body = readShipped('skills/magicspec-dev/workflows/steward.md');
        assert.ok(
            body.startsWith('# Steward Workflow\n\n**Command:** `/magicspec-dev steward'),
            'the body opens with its command',
        );
        const referenceDir = path.join(skill, 'references', 'steward');
        const loaded = [
            ...new Set(body.match(/references\/steward\/[a-z-]+\.md/g)),
        ].sort();
        assert.deepStrictEqual(
            loaded,
            [
                'board',
                'changes',
                'local',
                'profile',
                'pull-requests',
                'readiness',
                'replies',
                'setup',
                'triage',
            ].map((name) => `references/steward/${name}.md`),
            'the body loads the nine references',
        );
        assert.deepStrictEqual(
            fs.readdirSync(referenceDir).sort(),
            [
                'board-readme.md',
                ...loaded.map((rel) => path.basename(rel)),
            ].sort(),
            'the folder holds the eight references and the board description',
        );
        const texts = [
            body,
            ...fs
                .readdirSync(referenceDir)
                .map((name) => fs.readFileSync(path.join(referenceDir, name), 'utf8')),
        ];
        const named = new Set(
            texts.flatMap((text) => text.match(/scripts\/steward\/[a-z-]+\.sh/g) || []),
        );
        assert.ok(
            named.size >= 8,
            `the texts name the scripts: ${[
                ...named,
            ].join(', ')}`,
        );
        for (const rel of named)
            assert.ok(fs.existsSync(path.join(root, rel)), `${rel} is named and exists`);
        for (const text of texts) {
            for (const rel of text.match(/references\/steward\/[a-z-]+\.md/g) || [])
                assert.ok(fs.existsSync(path.join(skill, rel)), `${rel} is named and exists`);
            assert.ok(
                !/(^|[^/])\breference\/[a-z-]+\.md/.test(text),
                'no path of the sibling layout is left',
            );
            assert.ok(!/\bunattended\b/.test(text), 'no unattended run is described');
        }
        // The board script reads its description from this folder.
        assert.ok(
            fs
                .readFileSync(path.join(root, 'scripts', 'steward', 'board.sh'), 'utf8')
                .includes('"$here/../../skills/magicspec-dev/references/steward/board-readme.md"'),
            'board.sh reads the board description from the references',
        );
    });

    test('the maintenance reverse body fixes the criteria before the first agent, keeps the orchestrator out of every agent, holds a gate case back, saves reports on arrival, stops on a closed list and changes no file of the repository', () => {
        const body = readShipped('skills/magicspec-dev/workflows/reverse.md');
        for (const needle of [
            '**Command:** `/magicspec-dev reverse',
            'This command changes **no engine file, no specification and no state of this repository**',
            '`criteria.md` holds metrics, thresholds, the verdict rule, the gate case and the budget before any agent starts, the baseline run included.',
            'at least one gate case is seen by no agent and no revision before the gate',
            'You never play an agent and never edit what an agent wrote.',
            'its report goes verbatim into `runs/{k}/reports/` the moment it arrives',
            'a result that works and misses a criterion is `FAIL`',
            'The study stops, and writes its report, only when one of these holds:',
            'Run no finalization: this command writes nothing in this repository.',
        ]) {
            assert.ok(body.includes(needle), `reverse.md states: ${needle}`);
        }
        const stages = [
            ...body.matchAll(/^### \d\. (\w+)$/gm),
        ].map((m) => m[1]);
        assert.deepStrictEqual(
            stages,
            [
                'Frame',
                'Baseline',
                'Study',
                'Design',
                'Iterate',
                'Gate',
                'Report',
            ],
            'the seven stages in order',
        );
    });

    test('the fix body states its entry and argument contract, the steps FX-1 to FX-9 in order, the five classes and the specification test, the report layout, asks nothing and finalizes as a fix; the router row, help and the page agree', () => {
        const body = readShipped('skills/magicspec/workflows/fix.md');
        assert.ok(
            body.startsWith('---\ndescription: Workflow for reported defects'),
            'the body has its description',
        );
        assert.ok(
            body.includes(
                '**Trigger:** `/magicspec fix [defect]`. The defect is required. Arguments:',
            ),
            'the defect is a required argument',
        );
        for (const form of [
            '- *(empty)* — the argument form asks for the defect once.',
            '- `{defect}` — what is wrong, in words;',
            '- `{workspace} "{defect}"` — the same, in a specific workspace',
        ]) {
            assert.ok(body.includes(form), `the entry lists: ${form}`);
        }
        assert.ok(
            body.includes('`node scripts/executor.js feedback list`'),
            'the suggestions come from the open findings',
        );
        assert.ok(
            body.includes('Examples: `/magicspec fix "the export drops the last row"`'),
            'the entry has examples the detail view reads',
        );
        assert.ok(
            body.includes(
                '**Asks nothing**: beyond the argument form for a missing defect, no question is asked.',
            ),
            'it asks nothing',
        );
        assert.ok(
            body.includes('context-load --command fix'),
            'the routing chain knows the command',
        );

        // The steps, in order, with what each states.
        const steps = [
            '0. **Pre-flight**',
            '1. **Re-verify (first)**',
            '2. **Reproduce before changing**',
            '3. **Confirm the cause**',
            '4. **Classify (closed rule)**',
            '4a. **Group by cause**',
            '5. **Sibling sites**',
            '6. **Record the repair as a change**',
            '7. **Leave the repair to the build**',
            '8. **Regression left behind**',
        ];
        const positions = steps.map((s) => body.indexOf(`\n${s}`));
        for (const [i, at] of positions.entries())
            assert.notStrictEqual(at, -1, `the body has step ${steps[i]}`);
        assert.deepStrictEqual(
            [
                ...positions,
            ].sort((a, b) => a - b),
            positions,
            'the steps run in order',
        );
        const step = (label) => {
            const at = body.indexOf(`\n${label}`);
            const next = steps[steps.indexOf(label) + 1];
            return body.slice(at, next ? body.indexOf(`\n${next}`) : body.indexOf('\n## Report\n'));
        };
        assert.ok(step('1. **Re-verify (first)**').includes('*fixed in the current version*'));
        assert.ok(
            step('2. **Reproduce before changing**').includes('classified `Unreproduced`') &&
                step('2. **Reproduce before changing**').includes(
                    '**nothing is changed for it and nothing is asked**',
                ),
        );
        assert.ok(
            step('3. **Confirm the cause**').includes('is a hypothesis') &&
                step('3. **Confirm the cause**').includes(
                    'make it in a scratch copy and never in the product',
                ),
        );
        const classify = step('4. **Classify (closed rule)**');
        const classes = [
            '**Implementation defect**',
            '**Specification gap**',
            '**Specification defect**',
            '**Not a defect**',
            '**External**',
        ].map((c) => classify.indexOf(`- ${c}`));
        assert.ok(
            classes.every((at) => at !== -1) &&
                [
                    ...classes,
                ]
                    .sort((a, b) => a - b)
                    .join() === classes.join(),
            'the five classes, in the order of the rule',
        );
        assert.ok(
            classify.includes(
                '*would an implementer who reads only the specifications reintroduce this defect?*',
            ),
            'the deciding question of the specification test, verbatim',
        );
        assert.ok(step('4a. **Group by cause**').includes('one cause is one change'));
        assert.ok(
            step('5. **Sibling sites**').includes(
                'the same guard, parser, path computation or rule in another file',
            ),
        );
        const record = step('6. **Record the repair as a change**');
        assert.ok(
            record.includes('a change of kind `fix` in `changes.md`') &&
                record.includes('`workflows/spec.md` §A Later Input') &&
                record.includes('`@role:spec-critic`'),
            'the repair is a recorded change, checked and reviewed as a later input',
        );
        const repair = step('7. **Leave the repair to the build**');
        assert.ok(
            repair.includes('writes no product code and no task') &&
                repair.includes('`@role:debugger` when the first attempt fails'),
        );
        assert.ok(
            step('8. **Regression left behind**').includes(
                'It was seen to fail here, before any repair',
            ),
        );

        // The report layout, as the specification gives it, and the finalization.
        const layout = [
            '[Fix] {n} reported → {r} reproduced, {u} unreproduced, {a} already fixed',
            '  {id} {class} — {confirmed cause} — {spec change | none} — Verify: {check}',
            '  Sibling sites: {k} fixed, {m} recorded',
            'Next: {one command}',
        ].join('\n');
        assert.ok(
            body.includes(`\`\`\`plaintext\n${layout}\n\`\`\``),
            'the report layout is in a plaintext block',
        );
        assert.strictEqual(
            body.split(
                'node scripts/executor.js finalize --workflow=fix --workspace={active-workspace}',
            ).length - 1,
            2,
            'the scope and the protocol both name the fix finalization',
        );
        assert.ok(
            body.includes(
                "a confirmed cause inside the skill folder of this engine is the engine's, not the project's",
            ),
            'a cause in the skill folder is external',
        );

        // The router row, the help list and the page.
        const rows = require(path.join(scriptsDir, 'lib', 'hosts.js')).readCommands();
        const row = rows.find((r) => r.name === 'fix');
        assert.ok(row, 'the router has the row');
        assert.deepStrictEqual(
            {
                group: row.group,
                demand: row.demand,
                body: row.body,
            },
            {
                group: 'quality',
                demand: 'deep',
                body: 'fix.md',
            },
        );
        assert.ok(row.missing.startsWith('**required**'), 'a missing defect is asked for');
        assert.deepStrictEqual(
            rows.map((r) => r.name).slice(0, 7),
            [
                'spec',
                'plan',
                'task',
                'run',
                'goal',
                'resume',
                'fix',
            ],
            'the row opens the quality group, after the pipeline',
        );
        const help = readShipped('skills/magicspec/workflows/help.md');
        const groupAt = help.indexOf('Quality\n  fix');
        assert.notStrictEqual(groupAt, -1, 'help renders the quality group');
        assert.ok(
            help.indexOf('Pipeline\n') < groupAt &&
                groupAt < help.indexOf('Delivery\n  ship') &&
                help.indexOf('Delivery\n  ship') < help.indexOf('Project\n  status'),
            'the four groups, in the order pipeline, quality, delivery, project',
        );
        assert.ok(
            help.includes('`fix`: its *Entry*, the open findings'),
            'help names where the suggestions come from',
        );
        const triggers = /^\*\*Triggers:\*\*\s+(.+)$/m.exec(body)[1].trim();
        assert.ok(
            readShipped('docs/fix.md').includes(triggers),
            "the page carries the body's triggers verbatim",
        );
        assert.ok(
            readShipped('docs/fix.md').includes('**Slash command:** `/magicspec fix [defect]`'),
        );
    });

    test('the documentation draws four stages: docs/plan.md follows the plan body, docs/task.md keeps decomposition only, the pipeline reads spec, plan, task, run everywhere, and no page names a command the router lacks', () => {
        const repo = path.resolve(TESTS_DIR, '..');
        const read = (rel) => fs.readFileSync(path.join(repo, rel), 'utf8');
        const planBody = read('skills/magicspec/workflows/plan.md');
        const planDoc = read('docs/plan.md');
        const taskDoc = read('docs/task.md');

        // The page carries the body's triggers verbatim and its own slash command, so the maintenance sync has a line to propagate.
        const triggers = /^\*\*Triggers:\*\*\s+(.+)$/m.exec(planBody)[1].trim();
        assert.ok(
            planDoc.includes(`**Triggers:** ${triggers}`),
            'docs/plan.md carries the Triggers line of plan.md',
        );
        assert.ok(planDoc.includes('**Slash command:** `/magicspec plan [arg]`'));
        assert.ok(
            /## Sync Note\s+Synchronized with engine workflows on \d{4}-\d{2}-\d{2} \(v\d+\.\d+\.\d+\)\./.test(
                planDoc,
            ),
            'and a Sync Note',
        );

        // The planning steps are on the plan page, not on the task page.
        for (const owned of [
            'First Plan and Replan',
            'Planning Audit',
            'Applying a Review',
        ]) {
            assert.ok(planDoc.includes(owned), `docs/plan.md describes ${owned}`);
            assert.ok(!taskDoc.includes(owned), `docs/task.md does not describe ${owned}`);
        }
        for (const kept of [
            'The Gate',
            'Findings Go Back',
            'Selection and Splitting',
            'Pack and Check',
        ]) {
            assert.ok(taskDoc.includes(kept), `docs/task.md describes ${kept}`);
        }
        assert.ok(taskDoc.includes('| `update` | Plan alias |'), 'the update alias is explained');

        // The pipeline, in each place it is drawn or sentenced.
        const readme = read('README.md');
        const index = read('docs/README.md');
        assert.ok(readme.includes('*Thought → Spec → Plan → Task → Run → Code*'));
        assert.ok(readme.includes('📋 Specification  →  🗺️ Plan  →  ✅ Task  →  ⚡ Run'));
        assert.ok(index.includes('*Thought → Spec → Plan → Task → Run → Code*'));
        assert.ok(index.includes('**4 core workflows** and **15 auxiliary workflows**'));
        assert.ok(
            index.includes('SPEC --> PLAN["🗺️ Plan"]') &&
                index.includes('PLAN --> TASK["✅ Task"]') &&
                index.includes('TASK --> RUN["⚡ Run"]'),
        );
        assert.ok(
            index.includes('| **2** | **Plan** | `plan.md`') &&
                index.includes('| **3** | **Task** | `task.md`'),
        );
        assert.ok(index.includes('Spec → Plan → Task → Run'));
        assert.ok(read('docs/spec.md').includes('before running `/magicspec plan`'));
        assert.ok(read('docs/rule.md').includes('`/magicspec plan {workspace}` by default'));

        // No page, and no shipped text, names a command the router does not list (an alias counts as listed).
        const hosts = require(path.join(scriptsDir, 'lib', 'hosts.js'));
        const known = new Set(
            hosts.readCommands().flatMap((r) => [
                r.name,
                ...r.aliases,
            ]),
        );
        const phantoms = [];
        const scan = (rel) => {
            const full = path.join(repo, rel);
            if (fs.statSync(full).isDirectory()) {
                for (const entry of fs.readdirSync(full)) scan(path.join(rel, entry));
            } else if (rel.endsWith('.md')) {
                fs.readFileSync(full, 'utf8')
                    .split(/\r?\n/)
                    .forEach((line, i) => {
                        for (const m of line.matchAll(/(?:^|[\s`"(])\/magicspec ([a-z][a-z-]*)/g)) {
                            if (!known.has(m[1]))
                                phantoms.push(`${rel}:${i + 1} /magicspec ${m[1]}`);
                        }
                    });
            }
        };
        for (const rel of [
            'skills/magicspec',
            'docs',
            'README.md',
        ])
            scan(rel);
        assert.deepStrictEqual(phantoms, [], 'every command a page names is a row of the router');
    });

    test('shipped text: no workflow body starts a later stage by itself, and a drift found in a run goes back to plan', () => {
        const dir = path.join(shippedRoot, 'skills', 'magicspec', 'workflows');
        // Wording that makes one stage start the next: an automatic invocation, an auto-run, the old narration.
        const chaining =
            /automatically invoke|auto-run `\/magicspec|Auto-Handoff|invoking `?\/magicspec (?:plan|task|run)\b/i;
        for (const planted of [
            'automatically invoke `/magicspec task` to regenerate the plan',
            'auto-run `/magicspec task {workspace} update` to synchronize',
            '[Auto-Handoff] Specs Stable. Invoking /magicspec task.',
            'then proceed — invoking `/magicspec plan`',
        ]) {
            assert.ok(chaining.test(planted), `the detector fires on: ${planted}`);
        }
        for (const spared of [
            'name it as the next step, never started',
            'by editing the Draft or invoking `/magicspec spec amend`',
        ]) {
            assert.ok(!chaining.test(spared), `the detector spares: ${spared}`);
        }
        const bodies = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
        assert.ok(bodies.includes('plan.md') && bodies.includes('run.md'));
        for (const body of bodies) {
            assert.ok(
                !chaining.test(fs.readFileSync(path.join(dir, body), 'utf8')),
                `${body} starts no later stage`,
            );
        }

        // run: a drift goes back to the plan, and what only `spec` can change goes to `spec`.
        const run = readShipped('skills/magicspec/workflows/run.md');
        assert.ok(run.includes('- **Replan** → `/magicspec plan`'));
        const handoff = lineWith(run, '- **Handoff**:');
        for (const needle of [
            'that command is `/magicspec spec {workspace}` when a unit is ambiguous or leaves a question open, since only `spec` changes a unit',
            '`/magicspec plan {workspace}` per Post-Task Replan (`CONSTITUTION.md §5`) when the plan no longer fits or the code has drifted from what the task assumes',
        ])
            assert.ok(handoff?.includes(needle), `the handoff of run states: ${needle}`);
    });

    test('shipped text: no engine body promises a manual command it has no wrapper for (T247)', () => {
        const promisesManualCommand = (text) => /\bmanual command\b/i.test(text);
        assert.ok(
            promisesManualCommand('| **L2** | Full audit | Plan Complete or manual command |'),
            'the detector must flag the retired wording',
        );
        assert.ok(
            !promisesManualCommand(
                '| **L2** | Full audit | Plan Complete (`run.md` Plan Completion) |',
            ),
            'and spare a trigger that names a step',
        );

        for (const { rel, text } of engineBodies()) {
            assert.ok(
                !promisesManualCommand(text),
                `${rel} advertises a "manual command" that no workflow wrapper provides`,
            );
        }
    });

    test('shipped text: /magicspec-dev:test adjudicates and fixes its findings itself — no approval gate, an evidence ladder, one outcome per finding (T252)', () => {
        // Detector: wording that makes a fix wait for the user. The constitution allows a question
        // only for consent and at intake, this repository removes every other gate, and a proposal
        // with a marked default is redundant by construction.
        const approvalGate =
            /show to user|for yes\/no|after (?:user )?approval|\|approve\||propose a fix|needs an amendment of the core/i;
        for (const gated of [
            'Show to user for Yes/No (C1).',
            'Surgical Patch: Apply precisely after approval.',
            'Changes applied only after user approval.',
            'H -->|Approve| I[C14 Enforcement Gate]',
            'If any test fails, document the failure reason and propose a fix.',
            'Only an action, or a fix that needs an amendment of the core constitution, stops the run.',
        ]) {
            assert.ok(approvalGate.test(gated), `the detector must flag: ${gated}`);
        }
        for (const clean of [
            'No approval prompt: only a C27 whitelist entry stops the run for a question.',
            'Apply the winner in the same run.',
        ]) {
            assert.ok(!approvalGate.test(clean), `the detector must spare: ${clean}`);
        }

        const workflow = 'skills/magicspec-dev/workflows/test.md';
        const skill = 'skills/magicspec-dev/workflows/test.md';
        const docs = 'docs/dev-test.md';
        for (const rel of [
            workflow,
            skill,
            docs,
            'tests/suite.md',
        ]) {
            assert.ok(
                !approvalGate.test(readShipped(rel)),
                `${rel} must not make a fix wait for approval`,
            );
        }

        // The workflow and the skill generated from it state the ladder, the selection and the record.
        for (const rel of [
            workflow,
            skill,
        ]) {
            const text = readShipped(rel);
            for (const needle of [
                '**Adjudication**',
                '*Reproduction*',
                '*Dead end*',
                '*Contradiction*',
                '*Reading test*',
                '**Fix Selection**',
                'Exactly one outcome',
                '[DR] {finding}',
            ]) {
                assert.ok(text.includes(needle), `${rel} must state ${needle}`);
            }
        }
        assert.ok(
            readShipped(docs).includes('Adjudication'),
            'the docs page must describe the adjudication',
        );
        // What a second pass still finds is reported, not patched: the text, the diagram and the page.
        for (const needle of [
            'if a second Succession pass still finds new failures, report remaining issues and stop',
            'J -->|first pass, new issues| H',
            'J -->|second pass, new issues| K',
        ])
            assert.ok(readShipped(workflow).includes(needle), `${workflow} states: ${needle}`);
        assert.ok(
            readShipped(docs).includes(
                'if second pass still finds new failures, report remaining issues and stop',
            ),
            'the page states the same bound',
        );
    });

    test('shipped text: a fork the evidence does not settle is forecast, never asked — no surface hands the user a choice of route, workspace, scan mode or architecture (DA-10)', () => {
        // Detector: the wordings by which a workflow handed such a fork to the user. Each gate
        // now resolves by the Consequence Forecast. Consent questions (E1, E2, E4) and the idea
        // intake survey (E6) are not in the list and must stay untouched.
        const choiceGate = new RegExp(
            [
                'ask (?:the|one) (?:WI-4|multiple-choice)',
                'WI-4 three-option question',
                'HALTs? for (?:user|the) choice',
                'user picks Focused or Quick',
                'Question Only at Ambiguity Gate',
                'single specification-authoring exception',
                'Engineer Posture \\(C25\\) exception',
                'Step 0 ambiguity question',
                'only condition that pauses for user input',
                'Hard-fork ambiguities and Core-Amendment proposals',
            ].join('|'),
            'i',
        );
        for (const gated of [
            'On `ambiguous` → ask the WI-4 three-option question.',
            '>500 files: recommend Focused/Quick. HALT for user choice (C9 Depth Control gate).',
            'Hard-fork ambiguity is the only condition that pauses for user input.',
            'Re-enter the Step 0 ambiguity question (same three-option menu).',
        ]) {
            assert.ok(choiceGate.test(gated), `the detector must flag: ${gated}`);
        }
        for (const clean of [
            'On `ambiguous` → resolve it by the Consequence Forecast (DA-10); nothing is asked.',
            'Core-Amendment proposals (C27 E4) are the only exception that pauses for explicit user input.',
            'Deleting a spec (E1) asks one consent question.',
            '`/magicspec spec {idea}` may ask before writing specs — one survey round, options from the forecast.',
        ]) {
            assert.ok(!choiceGate.test(clean), `the detector must spare: ${clean}`);
        }

        // A document's history records what used to be true; only its body is shipped behavior.
        const body = (rel) => readShipped(rel).split(/\n## (?:Document History|Sync Note)\b/)[0];
        const surfaces = [
            ...engineBodies().map(({ rel }) => rel),
            ...listShipped('skills/magicspec/roles', [
                '.md',
            ]),
            'skills/magicspec/CONSTITUTION.md',
            ...listShipped('workflows', [
                '.md',
            ]),
            ...listShipped('skills', [
                '.md',
            ]),
            ...listShipped('docs', [
                '.md',
            ]),
        ];
        for (const rel of surfaces) {
            const hit = body(rel)
                .split(/\r?\n/)
                .find((line) => choiceGate.test(line));
            assert.ok(!hit, `${rel} still hands a fork to the user: ${hit}`);
        }
    });

    test('shipped text: the Consequence Forecast (DA-10) is stated where those forks used to be asked — the constitution, routing, intake and scan depth', () => {
        const agentRules = readShipped('skills/magicspec/CONSTITUTION.md');
        assert.match(agentRules, /- \*\*E7 \(Command Intake\)\*\*/, 'the always-on rules state E7');
        assert.match(
            agentRules,
            /at the invocation itself \(E7, command intake\)/,
            'the checklist',
        );
        assert.match(
            agentRules,
            /- `\/magicspec help` — read-only list of the commands/,
            'help joins the drift-check exemptions',
        );
        // The user rules carry the procedure to watching-process agents.
        const rules = readShipped('skills/magicspec/CONSTITUTION.md');
        const start = rules.indexOf('**DA-10 (Consequence Forecast)**');
        assert.ok(start !== -1, 'skills/magicspec/CONSTITUTION.md §7 must state DA-10');
        const bullet = rules.slice(start, rules.indexOf('\n- ', start));
        for (const needle of [
            'hedge',
            'Wrong premise',
            'Adversarial',
            'worst-case',
            '`- Assumption:` line',
        ]) {
            assert.ok(
                bullet.includes(needle),
                `skills/magicspec/CONSTITUTION.md DA-10 must name ${needle}`,
            );
        }

        // Routing, intake and scan depth now resolve by the forecast.
        assert.ok(
            lineWith(
                readShipped('skills/magicspec/references/context.md'),
                '- `ambiguous` →',
            )?.includes('Consequence Forecast'),
            'context.md must route an ambiguous signal to the forecast',
        );
        // The intake survey (E6): two gates, forecast-written options with an Other, re-checked free
        // text, a convergent dialogue, delegated answers recorded as premises, the intent statement.
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const intake = spec.slice(spec.indexOf('### Step 0.5'), spec.indexOf('### Explore Mode'));
        for (const needle of [
            'Gate 1 — comprehension',
            'Gate 2 — sufficiency',
            'Consequence Forecast',
            'hedge',
            '**Other: …**',
            'goes back through Gates 1 and 2',
            'strictly smaller',
            '`- Assumption: {premise} — if wrong:',
            '`[Intake] Understood as:',
        ]) {
            assert.ok(intake.includes(needle), `spec.md Step 0.5 must state ${needle}`);
        }
        const e6 = rules.slice(
            rules.indexOf('**E6 (Idea Intake Gate)**'),
            rules.indexOf('### Autonomy exemptions', rules.indexOf('**E6 (Idea Intake Gate)**')),
        );
        for (const needle of [
            'may ask before writing',
            'Other',
            'you decide',
            '`- Assumption:` line',
            'never asked',
        ]) {
            assert.ok(
                e6.includes(needle),
                `skills/magicspec/CONSTITUTION.md E6 must state ${needle}`,
            );
        }
        assert.ok(
            lineWith(
                readShipped('skills/magicspec/workflows/analyze.md'),
                '**>500 files**',
            )?.includes('Consequence Forecast'),
            'analyze.md must choose the scan mode by the forecast',
        );
    });

    test('a premise has one written form, the `- Assumption:` line of its unit, which the forms of a set state and the document check reads (workflows.10, T497)', () => {
        for (const file of [
            ...listShipped('skills/magicspec', [
                '.md',
            ]),
            ...listShipped('docs', [
                '.md',
            ]),
        ])
            assert.ok(
                !readShipped(file).includes('Assumption (forecast)'),
                `${file} names another form of a premise`,
            );
        assert.ok(
            readShipped('skills/magicspec/templates/set/changes.md').includes(
                '`- Assumption: {premise} — if wrong: {what changes}`',
            ),
            'the form of a set states it',
        );
    });

    test('shipped text: a spec ambiguity found in a run takes one route — an Open line of the task that ends with /magicspec spec, the one command that changes a unit — in the debugger card and the run page (T258)', () => {
        const card = cardLine('skills/magicspec/roles/debugger.md', '4. For (b)');
        assert.ok(card, 'the debugger card must carry its step for a spec ambiguity');
        for (const needle of [
            '`- Open: {task} —',
            '; /magicspec spec {workspace}`',
            'the line holds back this task alone',
        ]) {
            assert.ok(card.includes(needle), `the debugger step must state ${needle}`);
        }

        // The stale wordings: a handoff of the session to the specification workflow.
        const toSpec =
            /hand off to `spec\.md`|via `\/magicspec spec`|delegate to `\/magicspec spec`|jumps to the Spec Workflow/;
        assert.ok(
            !toSpec.test(card),
            'the debugger card must not hand the session to the specification workflow',
        );
        for (const stale of [
            'For (b): hand off to `spec.md` workflow via `magic.spec` to resolve the ambiguity.',
            'If spec is ambiguous → **HALT** and delegate to `/magicspec spec` for update.',
            'A delegated handoff jumps to the Spec Workflow (Explore Mode) where specifications are formally updated.',
        ]) {
            assert.ok(toSpec.test(stale), `the detector must flag: ${stale}`);
        }

        // The run page agrees with the workflow body: one command, never the specification workflow.
        const page = readShipped('docs/run.md');
        assert.ok(
            !toSpec.test(page),
            'docs/run.md must not route a run to the specification workflow',
        );
        assert.ok(
            lineWith(page, '- **Handoff**:')?.includes(
                'a unit that is ambiguous is an open item naming `/magicspec spec {workspace}`',
            ),
            'the run page must name the command that changes a unit',
        );
    });

    test('shipped text: the post-write constitutional conflict report names the rule that is already written and one way to resolve it (T259)', () => {
        const rule = readShipped('skills/magicspec/workflows/rule.md');
        const review = rule.slice(
            rule.indexOf('**Constitutional Review (Post-Write)**'),
            rule.indexOf('## Finalization Protocol'),
        );
        assert.notStrictEqual(review, '', 'the post-write review section must be found');
        const halt = lineWith(review, 'Practical conflict found');
        assert.ok(halt, 'the post-write review must define its HALT');
        for (const needle of [
            '**HALT**',
            '(already written)',
            '`/magicspec rule amend R{n}`',
        ]) {
            assert.ok(halt.includes(needle), `the post-write HALT must state ${needle}`);
        }
        assert.ok(
            !/resolve before writing/i.test(rule),
            'a review that runs after the write must not tell the agent to resolve before writing',
        );
    });

    test("a report names one next step: a body whose own step can differ from the finalization's line says which holds, and a rule found to conflict after the write has its amendment first (workflows.10)", () => {
        const bodies = 'skills/magicspec/workflows/';
        for (const name of [
            'ship',
            'docs',
            'measure',
            'review',
        ])
            assert.ok(
                readShipped(`${bodies}${name}.md`).includes(
                    "where the two differ, follow the report's",
                ),
                name,
            );

        const rule = readShipped(`${bodies}rule.md`);
        const finalization = rule.slice(
            rule.indexOf('## Finalization Protocol'),
            rule.indexOf('## Rule Completion Checklist'),
        );
        assert.ok(
            finalization.includes(
                'stays the command of this run; where the two differ, follow the narrated one',
            ),
            finalization,
        );
        const step = lineWith(rule, '- **Next step (DA-6)**:') ?? '';
        const [amendment, plan] = [
            '`/magicspec rule amend R{n}` when the review above found a conflict',
            'otherwise default `/magicspec plan {workspace}`',
        ].map((needle) => step.indexOf(needle));
        assert.ok(amendment !== -1 && amendment < plan, step);
        assert.ok(
            lineWith(rule, 'Practical conflict found')?.includes(
                'the steps after the review and the finalization still run',
            ),
            'the halt after the write does not leave the rule without its finalization',
        );
        assert.ok(
            lineWith(readShipped(`${bodies}help.md`), '**The previous step.**')?.includes(
                "where a report and the finalization's line under it name different steps, the report's is the one",
            ),
            'the previous step is read from the report',
        );
        const guide = readShipped('docs/rule.md');
        assert.ok(
            guide.slice(guide.indexOf('## 6.')).includes('`/magicspec rule amend R{n}`'),
            'the guide says what follows a conflict found after the write',
        );
    });

    test('a convention the agent proposes in spec is named in the report and waits for nothing, and one the person stated is written at once (workflows.3)', () => {
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const triggers = spec.slice(
            spec.indexOf('### Updating the Rules'),
            spec.indexOf('## Finalization Protocol'),
        );
        for (const trigger of [
            'T1',
            'T2',
            'T3',
        ])
            assert.match(
                lineWith(triggers, `| ${trigger} |`) ?? '',
                /\| Proposed in the report, not written \|$/,
                trigger,
            );
        assert.match(lineWith(triggers, '| T4 |') ?? '', /\| Written at once \|$/);
        for (const needle of [
            '`→ /magicspec rule add "{convention}"`',
            'nothing is written, nothing is asked and the work goes on',
        ])
            assert.ok(triggers.includes(needle), needle);
        assert.doesNotMatch(
            spec,
            /propose & wait|do not adopt|atomic approval|presenting the proposal/i,
            'no wait for an approval is left',
        );
        assert.ok(
            readShipped('docs/spec.md').includes('is not written and you are not asked about it'),
            'the guide says it too',
        );
    });

    test('the context module tells the load as it runs: what context-load printed, then the rules, before any wide read, and no closed list of commands (workflows.2)', () => {
        const context = readShipped('skills/magicspec/references/context.md');
        const chain = context.slice(
            context.indexOf('## Workspace Resolution Chain'),
            context.indexOf('| Priority | Source |'),
        );
        const listed = /Every command that acts on one workspace's artifacts([^.]*)\./.exec(chain);
        assert.ok(listed, chain);
        const unrouted = [
            ...listed[1].matchAll(/`([a-z]+)`/g),
        ].map((m) => m[1]);
        // The commands the sentence sets apart are those whose body never calls the subcommand.
        assert.deepStrictEqual(
            engineBodies()
                .filter(
                    (body) =>
                        body.rel.includes('/workflows/') && !body.text.includes('context-load'),
                )
                .map((body) => path.basename(body.rel, '.md'))
                .sort(),
            unrouted.filter((name) => name !== 'graph').sort(),
        );

        const load = context.slice(
            context.indexOf('## Post-Resolution'),
            context.indexOf('**Project Scripts**'),
        );
        assert.ok(
            load.indexOf('`context-load` has printed the live lines') <
                load.indexOf('what is left to read is the rules'),
        );
        assert.doesNotMatch(context, /in this exact order/);
        assert.match(
            lineWith(context, '- **Cache-Prefix Invariant**') ?? '',
            /the live lines `context-load` prints → the workspace `rules\.md`/,
        );
    });

    test('shipped text: the analysis the specification workflow delegates is governed by analyze.md alone — no guard that forbids the writes it makes, no approval wait, no effort plea — and the read-only guard names Explore Mode only', () => {
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const analyze = readShipped('skills/magicspec/workflows/analyze.md');

        const delegation = spec.slice(
            spec.indexOf('### Project Analysis Delegation'),
            spec.indexOf('### Dispatching from Raw Input'),
        );
        assert.ok(
            delegation.startsWith('### Project Analysis Delegation'),
            'spec.md must keep the Project Analysis Delegation section',
        );
        for (const needle of [
            '`workflows/analyze.md` governs',
            'Core Invariant 3',
            'adds no step and no guard',
        ]) {
            assert.ok(delegation.includes(needle), `the delegation must state ${needle}`);
        }
        // The guard the delegated analysis could not obey: analyze.md writes the engine snapshot
        // into the registry of workspaces in every mode.
        assert.ok(
            analyze.includes('node scripts/executor.js record-engine-snapshot'),
            'analyze.md must still write the engine snapshot (the premise of the delegation)',
        );
        for (const stale of [
            'MUST NOT modify',
            'explicitly approves',
            'thinking partner',
            'deeply analyze',
            'output thoughts directly',
        ]) {
            assert.ok(
                !delegation.includes(stale),
                `the delegation must not carry the contradicting or inert wording: ${stale}`,
            );
        }

        // Core Invariant 2 and the graph refresh name Explore Mode as the read-only mode.
        const prohibitions = lineWith(spec, '2. **Prohibitions**');
        assert.ok(prohibitions, 'spec.md must keep its Prohibitions invariant');
        assert.ok(
            !prohibitions.includes('Explore/Analyze'),
            'Prohibitions must not bind an analysis',
        );
        assert.ok(
            prohibitions.includes('during Explore Mode'),
            'Prohibitions must bind Explore Mode',
        );
        const refresh = lineWith(spec, 'Skip the refresh in');
        assert.ok(
            refresh && !/Project Analysis Delegation\*\* — both are read-only/.test(refresh),
            'the refresh skip must not call the delegated analysis read-only',
        );
        assert.ok(
            !spec.includes('Explore/Analysis Delegation read-only modes'),
            'the checklist must not call the delegated analysis read-only',
        );

        // The safe-drafting statement the delegation used to carry belongs to Explore Mode.
        const explore = spec.slice(
            spec.indexOf('### Explore Mode (Brainstorming)'),
            spec.indexOf('### Mode Transition'),
        );
        assert.ok(
            explore.includes('never in `.magicspec/`') && explore.includes('temporary file'),
            'Explore Mode must state that its drafts stay out of .magicspec/',
        );
    });

    test('shipped text: the drift section reads the engine snapshot from the engineVersion key of the registry of workspaces, and the analysis, the status briefing and the sync body name the same place', () => {
        const constitution = readShipped('skills/magicspec/CONSTITUTION.md');
        const start = constitution.indexOf('## 1. Engine Upgrade Detection');
        const section = constitution.slice(start, constitution.indexOf('## 2. Specification'));
        assert.ok(start !== -1 && section.length > 0, 'the constitution keeps its drift section');

        const step2 = section.slice(
            section.indexOf('2. Read `snapshot_engine`'),
            section.indexOf('3. If `local_engine'),
        );
        assert.match(
            step2,
            /`engineVersion` key of `\.magicspec\/workspace\.json`, the\s+registry of workspaces/,
            'step 2 reads the snapshot from the registry of workspaces',
        );
        assert.match(step2, /treat as `fresh`/, 'no snapshot is fresh');
        assert.match(
            section,
            /never write the `engineVersion` key by hand; `\/magicspec analyze` does/,
            'the snapshot contract names the key and its writer',
        );
        assert.ok(
            !/the `\*\*Engine Version:\*\*` field updates/.test(section),
            'the contract no longer names the global registry as the place of the snapshot',
        );
        assert.match(
            constitution,
            /compared `\.version` to the `engineVersion` key\s+of `\.magicspec\/workspace\.json`/,
            'the checklist names the key',
        );

        const analyze = readShipped('skills/magicspec/workflows/analyze.md');
        const snapshot = analyze.slice(
            analyze.indexOf('## Engine Snapshot Update'),
            analyze.indexOf('## Advisory Report — Recommendations Format'),
        );
        assert.ok(
            snapshot.includes(
                '`engineVersion` key of the registry of workspaces, `.magicspec/workspace.json`',
            ) &&
                snapshot.includes('changes no other key') &&
                snapshot.includes("This command is the key's only writer"),
            'the analyze snapshot step writes the key of the registry of workspaces and nothing else',
        );
        assert.ok(
            !analyze.includes('`**Engine Version:**` in `.magicspec/INDEX.md`') &&
                !analyze.includes('update the `**Engine Version:**` field'),
            'no analyze step writes the global registry field any more',
        );
        for (const file of [
            'status',
            'sync',
        ]) {
            assert.ok(
                readShipped(`skills/magicspec/workflows/${file}.md`).includes('`engineVersion`'),
                `${file}.md names the engineVersion snapshot`,
            );
        }
    });

    test('shipped text: docs names its kinds and the HTML form, writes only documentation, ends with one named command and its finalization, and states the containment rule with its one exception (docs)', () => {
        const docs = readShipped('skills/magicspec/workflows/docs.md');
        assert.match(
            docs,
            /^---\ndescription: Workflow for the product's documentation/,
            'the body opens with its frontmatter description',
        );
        for (const kind of [
            'sync',
            'write',
            'diagram',
            'notes',
            'migration',
            'onboarding',
        ]) {
            assert.ok(
                docs.includes(`### ${kind}`) || docs.includes(`- \`${kind}`),
                `the body names the kind ${kind}`,
            );
        }
        for (const needle of [
            '/magicspec docs [kind] [target] [--html]',
            '## The HTML Form',
            'self-contained',
            'reports coverage per feature and kind of page',
            'node scripts/executor.js context-load --command docs',
            '**Input Pass**:',
            '`roles/prompt-engineer/input-pass.md`',
            '**Finalization**: after the pages are written and the report printed, run `node scripts/executor.js finalize --workflow=docs --workspace={active-workspace}`',
            '## Finalization Protocol (Mandatory)',
            '**One Stage**: after the report, end the invocation.',
            'a named document that `goal` is working toward is handed to it',
            '## Docs Completion Checklist',
            '## Handoffs',
        ]) {
            assert.ok(docs.includes(needle), `docs.md states: ${needle}`);
        }
        assert.ok(
            /^ {2}☐ /m.test(docs.slice(docs.indexOf('## Docs Completion Checklist'))),
            'the checklist uses its ☐ lines',
        );
        assert.ok(
            !/create-workspace/.test(docs) && !/finalize --workflow=(?!docs )/.test(docs),
            'docs.md finalizes as docs only and creates no workspace',
        );
        // The one write is documentation: the ownership line says what is never written.
        const ownership = lineWith(docs, '- **Ownership**');
        assert.ok(ownership, 'the Ownership line is found');
        for (const needle of [
            'never writes source code',
            'a specification, the plan, a task, a rule or anything under the state folder',
            '`CHANGELOG.md`',
        ]) {
            assert.ok(ownership.includes(needle), `Ownership states: ${needle}`);
        }
        // Containment with its one exception, in the body.
        const containment = lineWith(docs, '- **Containment**');
        assert.ok(containment, 'the Containment guard is found');
        for (const needle of [
            "a product whose subject is itself a specification-driven process may name that process's commands and concepts",
            "the kind of record and never an instance of this project's own",
            "never from a page's wish to cite",
            'a product that only uses a specification-driven process is not one',
        ]) {
            assert.ok(containment.includes(needle), `docs.md Containment states: ${needle}`);
        }
    });

    test('shipped text: the containment exception stands in the constitution, the rule module and every restatement of the rule, and the rule stays whole for an ordinary product (constitution)', () => {
        const kernel = readShipped('skills/magicspec/CONSTITUTION.md');
        const start = kernel.indexOf('## 6. SDD Containment');
        const section = kernel.slice(start, kernel.indexOf('## 7. Autonomous'));
        assert.ok(start !== -1 && section.length > 0, 'the kernel keeps its containment section');
        assert.match(
            section,
            /One\s+exception: a product whose subject is itself a specification-driven process may name that process's\s+commands and concepts in its pages as features, never the project's own records\./,
            'the section states the one exception',
        );
        // The rule itself is untouched: the forbidden classes, the build wiring and the module to read.
        for (const needle of [
            'Never write a reference to it into a product',
            'task IDs, phase designators',
            "never wire the engine into the product's build, CI or packaging",
            '**read it before writing or editing any product file.**',
            '[references/rules/containment.md](references/rules/containment.md)',
        ]) {
            assert.ok(
                section.replace(/\s+/g, ' ').includes(needle),
                `the section keeps: ${needle}`,
            );
        }
        assert.ok(
            Buffer.byteLength(kernel) < 16384,
            `the rule kernel stays under its budget (${Buffer.byteLength(kernel)} bytes)`,
        );

        const rule = readShipped('skills/magicspec/references/rules/containment.md');
        const exception = rule.slice(
            rule.indexOf('### The One Exception'),
            rule.indexOf('### Example'),
        );
        assert.ok(exception.length > 0, 'the rule module has its exception section');
        const flat = exception.replace(/\s+/g, ' ');
        for (const needle of [
            "may name that process's **commands and concepts** in its pages as its features",
            'The subject is read from the product',
            'A product that merely *uses* an SDD is not one',
            "Never the project's own records.",
            'a task ID, a unit address, a path into its state folder and a document of its set',
            'The Structural Rule is untouched.',
            'The scans follow the exception.',
        ]) {
            assert.ok(flat.includes(needle), `the exception states: ${needle}`);
        }
        // The Reference Rule and its classes stay as they were, ahead of the exception.
        const before = rule.slice(0, rule.indexOf('### The One Exception'));
        for (const needle of [
            '### Reference Rule',
            'Never write references to SDD artifacts into product files',
            '- **Always**:',
            '### Structural Rule (Scaffold Boundary)',
        ]) {
            assert.ok(before.includes(needle), `the rule module keeps: ${needle}`);
        }

        // Every place that restates the rule carries the exception, and none forbids it.
        for (const rel of [
            'skills/magicspec/roles/coder.md',
            'skills/magicspec/roles/code-reviewer.md',
            'skills/magicspec/workflows/analyze.md',
            'skills/magicspec/workflows/docs.md',
        ]) {
            const text = readShipped(rel).replace(/\s+/g, ' ');
            assert.ok(
                /specification-driven process/.test(text) && /commands and concepts/.test(text),
                `${rel} names the exception`,
            );
        }
        const reviewer = readShipped('skills/magicspec/roles/code-reviewer.md');
        assert.ok(
            reviewer.includes('Any occurrence in product files is FAIL, except that'),
            'the reviewer still fails an occurrence, the exception being the only exception',
        );
    });

    test("the maintenance router holds the precedence for the engine's own repository — a defect is the user's fix, a synchronization the user's sync, the scenarios run through simulate, a feature is never reverse — and its test row states what it takes (dev_skill.1, dev_skill.b1)", () => {
        const router = readShipped('skills/magicspec-dev/SKILL.md');
        const at = router.indexOf('## Precedence');
        assert.ok(at !== -1, 'the router has its precedence section');
        assert.ok(
            router.indexOf('## Commands') < at && at < router.indexOf('## Dispatch'),
            'the precedence follows the table and comes before the dispatch',
        );
        const section = router.slice(at, router.indexOf('## Dispatch'));
        const rules = section.split('\n').filter((line) => /^\d\. \*\*/.test(line));
        assert.strictEqual(
            rules.length,
            4,
            'four rules: defect, synchronization, scenario, feature',
        );
        const expected = [
            [
                '1. **An engine defect is `/magicspec fix`.**',
                "a failing harness case, lint findings, a failure in another platform's build log",
                '`/magicspec-dev fix {report}` runs `/magicspec fix {report}`',
            ],
            [
                '2. **A synchronization is `/magicspec sync`.**',
                '`/magicspec-dev sync {argument}` runs `/magicspec sync {argument}`',
            ],
            [
                "3. **The engine's scenarios run through `/magicspec simulate`.**",
                "the user skill's `simulate`",
                'never runs scenarios',
                'A failed step goes on to `/magicspec fix`.',
            ],
            [
                '4. **A new feature is never `reverse`.**',
                '`/magicspec goal` or `/magicspec spec`',
                'changes no file',
            ],
        ];
        expected.forEach((needles, i) => {
            for (const needle of needles)
                assert.ok(rules[i].includes(needle), `rule ${i + 1} states: ${needle}`);
        });
        assert.ok(
            section.includes('whichever skill or command was typed'),
            'the rules hold whatever was typed',
        );

        // The dispatch carries the same two words, for an agent that reads no further than it.
        assert.ok(
            router
                .slice(router.indexOf('## Dispatch'))
                .includes(
                    '`fix` and `sync` are commands of the user skill (Precedence 1 and 2): run them there with that argument, whole and unchanged',
                ),
            'the dispatch hands the two words over with their argument',
        );

        // The rows keep the table shape the projection reads and say what each command takes.
        const projection = require(
            path.join(TESTS_DIR, '..', 'scripts', 'init', 'project-dev-skill.js'),
        );
        const commands = projection.readCommands(path.resolve(TESTS_DIR, '..'));
        assert.strictEqual(commands.length, 5, 'five commands');
        const summary = (name) => commands.find((c) => c.name === name)?.summary ?? '';
        assert.ok(
            summary('test').includes("not for running the engine's scenarios") &&
                summary('test').includes('`/magicspec simulate`'),
            'the test row sends the scenarios to simulate',
        );
        assert.ok(
            !summary('test').includes('|'),
            'a row summary holds no pipe, which would split the table',
        );
    });

    test("the maintenance test hands the engine's scenarios to the user skill's simulate and keeps the workflow text and the suite, and the cognitive case expects no port (dev_skill.1, dev_skill.b1)", () => {
        const test_ = readShipped('skills/magicspec-dev/workflows/test.md');
        const triggers = lineWith(test_, '**Triggers:**');
        assert.ok(
            triggers && !triggers.includes('*"Simulate"*'),
            'no longer triggered by "Simulate"',
        );
        const scope = lineWith(test_, "- **Not for the engine's scenarios**");
        assert.ok(scope, 'the scope names what the command is not for');
        for (const needle of [
            '`.magicspec/{workspace}/simulations/`',
            "the user skill's `/magicspec simulate`",
            '`/magicspec simulate explore`',
            'a failed step it finds goes on to `/magicspec fix`',
            'the object does',
        ])
            assert.ok(scope.includes(needle), `test.md states: ${needle}`);
        const shippedSimulate = readShipped('skills/magicspec/workflows/simulate.md');
        assert.ok(
            shippedSimulate.includes('- `explore ["{focus}"] [{url}]`') &&
                shippedSimulate.includes('`Last run` record'),
            'the handed-over modes exist in the shipped simulate body',
        );
        for (const kept of [
            '**Scope:**',
            '## Core Invariants (Mandatory)',
            '**Adjudication**',
            'takes the lowest-capability tier it offers',
        ])
            assert.ok(test_.includes(kept), `test.md keeps: ${kept}`);

        const suite = readShipped('tests/suite/test.md');
        const maintenanceCase = suite.slice(suite.indexOf('### T315'));
        assert.ok(
            maintenanceCase.includes(
                'The repair is made on `master` alone: nothing is ported and no worktree is made',
            ),
            'the cognitive case expects no port',
        );
    });

    test('shipped text takes a person of any level from the idea to the built product: an idea runs goal, a bare goal on an empty project asks what to build, and the picker recommends goal for a pipeline stage (router.3, router.4, workflows.7)', () => {
        const flat = (/** @type {string} */ rel) => readShipped(rel).replace(/\s+/g, ' ');
        const goal = flat('skills/magicspec/workflows/goal.md');
        for (const needle of [
            'on a project with nothing written yet, ask once what to build',
            'Nothing is asked, with two exceptions: a project with nothing written yet — no unit and no plan — where the argument form of `workflows/help.md` Step 4 asks once what to build (E7), and the answer runs as a statement;',
            'With no unit written yet in `product.md` or `spec/`, the argument form',
            '[DR] Routed to goal — {what it builds}, specified and built without stopping. (Override: /magicspec spec "{text}")',
            'a goal that stopped for no progress is continued with `withoutProgress` set back to 0',
        ])
            assert.ok(goal.includes(needle), `goal.md: ${needle}`);
        const help = flat('skills/magicspec/workflows/help.md');
        for (const needle of [
            'A pipeline stage found this way is recommended as `goal`, which takes that stage and every one after it without stopping, and on a project with nothing written asks what to build.',
        ])
            assert.ok(help.includes(needle), `help.md: ${needle}`);
        const router = flat('skills/magicspec/SKILL.md');
        assert.ok(
            router.includes('otherwise the next milestone; with neither, asked for |'),
            'the goal row says a bare goal with nothing to continue asks',
        );
        const constitution = flat('skills/magicspec/CONSTITUTION.md');
        for (const needle of [
            'Questions are reserved for consent — destructive or irreversible actions and external release artifacts',
            'A safety measure (a backup, a dry run, a disposable copy) is a default, never a question.',
        ])
            assert.ok(constitution.includes(needle), `the constitution: ${needle}`);
        const run = flat('skills/magicspec/workflows/run.md');
        assert.ok(
            run.includes(
                'the `- Open:` lines of `memory/state.md` that name the task (the dead ends an earlier attempt recorded) or its milestone',
            ),
            'the builder of a set reads the dead ends recorded for its task',
        );
        const context = flat('skills/magicspec/references/context.md');
        assert.ok(
            context.includes(
                'a sole workspace that holds no document yet has no lexicon to differ from, and the outcome is `existing:{it}`',
            ),
            'a first idea in the only, empty workspace creates no second workspace',
        );
        assert.ok(
            goal.includes('and with nothing pending `Next: none — nothing pending`'),
            'the goal report names no command when nothing is pending',
        );
        const readme = flat('README.md');
        assert.ok(
            readme.includes('Ask me nothing; decide everything yourself') &&
                !readme.includes('Ask me two things'),
            'the installation prompt decides the version and the hosts',
        );
    });

    test("shipped text: a scenario run records the product's own version (workflows.8)", () => {
        const flat = (/** @type {string} */ rel) => readShipped(rel).replace(/\s+/g, ' ');
        assert.ok(
            flat('skills/magicspec/workflows/simulate.md').includes(
                "never the state folder's `.version`",
            ),
        );
    });
};
