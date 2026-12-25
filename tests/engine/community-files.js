'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const {
    TESTS_DIR,
    scriptsDir,
    createTempWorkspace,
    requireFromFixture,
    cleanup,
} = require('./lib/base');
const {
    assertStates,
    listFilesUnder,
    writeTreeFiles,
    makeFinalizeProject,
    runEngine,
    readShipped,
    lineWith,
    cardLine,
    routerRows,
} = require('./lib/sim');

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // The contribution guide: marked blocks only, and a template that does not ship
    // ───────────────────────────────────────────────────────────────────────────
    const guideFixture = (guide) => {
        const dir = createTempWorkspace(true);
        fs.mkdirSync(path.join(dir, '.magicspec'));
        fs.writeFileSync(
            path.join(dir, '.magicspec', 'RULES.md'),
            '## 1. Naming\nUNIQUE-RULE-LINE\n## 7. Misc\n',
        );
        // A global registry beside the registry of workspaces: the guide's block reads only the latter.
        fs.writeFileSync(
            path.join(dir, '.magicspec', 'INDEX.md'),
            '## Workspaces\n\n| Workspace | Description |\n| --- | --- |\n| legacy | From the global registry | [legacy/INDEX.md](legacy/INDEX.md) |\n\n## Meta\n',
        );
        fs.writeFileSync(
            path.join(dir, '.magicspec', 'workspace.json'),
            `${JSON.stringify(
                {
                    default: 'engine',
                    workspaces: {
                        engine: {
                            description: 'costs $& and $1',
                            format: '4',
                        },
                        docs: {
                            description: 'Pipe | and\nbreak',
                        },
                    },
                },
                null,
                2,
            )}\n`,
        );
        fs.writeFileSync(
            path.join(dir, 'skills', 'magicspec', 'SKILL.md'),
            [
                '| Command | Group | What it does | Argument | When it is missing | Demand |',
                '| --- | --- | --- | --- | --- | --- |',
                '| `spec` | pipeline | Writes specifications | an idea | **required** | deep |',
                '| `run` (alias `go`) | pipeline | Runs the tasks | a workspace | optional | standard |',
                '',
            ].join('\n'),
        );
        if (guide !== null) fs.writeFileSync(path.join(dir, 'CONTRIBUTING.md'), guide);
        fs.mkdirSync(path.join(dir, 'scripts', 'templates'), {
            recursive: true,
        });
        fs.writeFileSync(
            path.join(dir, 'scripts', 'templates', 'contributing.md'),
            '# Contributing to {{project_name}}\n\nSeed prose.\n\n<!-- generated:commands -->\n<!-- /generated:commands -->\n',
        );
        const run = () =>
            execFileSync(
                process.execPath,
                [
                    path.join(dir, 'scripts', 'sync-docs.js'),
                ],
                {
                    cwd: dir,
                    stdio: 'pipe',
                },
            );
        return {
            dir,
            run,
            guidePath: path.join(dir, 'CONTRIBUTING.md'),
        };
    };
    const withoutBlockBodies = (text) =>
        text.replace(/(<!-- generated:([a-z]+) -->)[\s\S]*?(<!-- \/generated:\2 -->)/g, '$1$3');

    test('the guide generator writes only between its markers, leaves the prose as written, and a second run changes nothing', () => {
        const guide = [
            '# Hand-written guide',
            '',
            'Version <!-- generated:version -->v0.0.0<!-- /generated:version --> of the engine.',
            '',
            '## Commands',
            '',
            '<!-- generated:commands -->',
            'STALE COMMAND TABLE',
            '<!-- /generated:commands -->',
            '',
            'Prose between the blocks stays exactly as written.',
            '',
            '<!-- generated:workspaces -->',
            'STALE WORKSPACES',
            '<!-- /generated:workspaces -->',
            '',
            'Closing prose.',
            '',
        ].join('\n');
        const { dir, run, guidePath } = guideFixture(guide);
        try {
            run();
            const after = fs.readFileSync(guidePath, 'utf8');
            assert.strictEqual(
                withoutBlockBodies(after),
                withoutBlockBodies(guide),
                'nothing outside the markers changed',
            );
            assert.ok(
                after.includes('<!-- generated:version -->v1.0.0<!-- /generated:version -->'),
            );
            assert.ok(after.includes('| `/magicspec spec` | Writes specifications |'));
            assert.ok(after.includes('| `/magicspec run` | Runs the tasks |'));
            assert.ok(
                !after.includes('/magicspec go'),
                'an alias is not a row of its own: the guide lists commands',
            );
            assert.ok(!after.includes('STALE'), 'the stale block bodies were replaced');
            assert.ok(
                after.includes('costs $& and $1'),
                'a body is data: its dollar sequences are written as they are',
            );
            assert.ok(
                after.includes(
                    '| Workspace | Description |\n| --- | --- |\n| engine | costs $& and $1 |\n| docs | Pipe \\| and break |\n<!-- /generated:workspaces -->',
                ),
                'the workspaces block lists the registry of workspaces in its order, cells escaped',
            );
            assert.ok(
                !after.includes('legacy') && !after.includes('INDEX.md'),
                'the global registry is not read and the block links nothing',
            );
            assert.ok(!after.includes('UNIQUE-RULE-LINE'), 'the constitution is not embedded');
            run();
            assert.strictEqual(
                fs.readFileSync(guidePath, 'utf8'),
                after,
                'a second run changes nothing',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('the readme and the contribution guide carry the version of the engine beside them (community.2)', () => {
        const version = readShipped('skills/magicspec/.version').trim();
        const behind = [
            {
                file: 'README.md',
                shown: /\*\*Active Development\*\* \(v([\d.]+)\)/,
                sync: 'node scripts/sync-manifests.js',
            },
            {
                file: 'CONTRIBUTING.md',
                shown: /<!-- generated:version -->v([\d.]+)<!-- \/generated:version -->/,
                sync: 'node scripts/sync-docs.js',
            },
        ]
            .map(({ file, shown, sync }) => ({
                file,
                sync,
                found: shown.exec(readShipped(file))?.[1] ?? 'no version',
            }))
            .filter(({ found }) => found !== version)
            .map(({ file, sync, found }) => `${file} shows ${found}, not ${version}: run ${sync}`);
        assert.deepStrictEqual(behind, []);
    });

    test('no page gives the release archive as the remedy of an altered engine without the update command before it (integrity.7, C164)', () => {
        const repo = path.join(TESTS_DIR, '..');
        /** The sentences that send to the archive alone; for an engine that cannot start it is right. */
        const archiveAlone = (/** @type {string} */ text) =>
            text.split(/(?<=[.!?|])\s+/).filter((sentence) => {
                const archive = sentence.search(/\barchive\b/);
                if (archive === -1 || !/\brestor(?:e|es|ed|ing)\b/i.test(sentence)) return false;
                const command = sentence.indexOf('/magicspec update');
                return !(command !== -1 && command < archive) && !/\bstart\b/.test(sentence);
            });
        assert.strictEqual(archiveAlone('Restore the folder from the release archive.').length, 1);
        assert.deepStrictEqual(
            archiveAlone(
                'Restore it with `/magicspec update`, or from the archive. An engine that cannot start is restored from the archive.',
            ),
            [],
        );
        for (const page of [
            'AGENTS.md',
            'README.md',
            ...fs
                .readdirSync(path.join(repo, 'docs'))
                .filter((name) => name.endsWith('.md'))
                .map((name) => `docs/${name}`),
        ])
            assert.deepStrictEqual(
                archiveAlone(fs.readFileSync(path.join(repo, page), 'utf8')),
                [],
                page,
            );
    });

    test('a guide without markers receives them once, below its prose, and a second run changes nothing', () => {
        const guide = '# Hand-written guide\n\nOnly prose lives here.\n';
        const { dir, run, guidePath } = guideFixture(guide);
        try {
            run();
            const after = fs.readFileSync(guidePath, 'utf8');
            assert.ok(after.startsWith(guide), 'the prose is kept byte for byte');
            for (const key of [
                'version',
                'commands',
                'workspaces',
            ]) {
                assert.strictEqual(
                    after.split(`<!-- generated:${key} -->`).length - 1,
                    1,
                    `the ${key} block is added once`,
                );
            }
            assert.ok(after.includes('| `/magicspec spec` | Writes specifications |'));
            run();
            assert.strictEqual(
                fs.readFileSync(guidePath, 'utf8'),
                after,
                'the markers are not added twice',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('a repository with no guide is seeded from the maintenance template, and a block with unpaired markers is left alone', () => {
        const seeded = guideFixture(null);
        try {
            seeded.run();
            const text = fs.readFileSync(seeded.guidePath, 'utf8');
            assert.ok(text.includes('Seed prose.'), 'the seed is the starting text');
            assert.ok(text.includes('| `/magicspec run` | Runs the tasks |'));
        } finally {
            cleanup(seeded.dir);
        }
        const broken =
            '# Guide\n\n<!-- generated:commands -->\nhand text without a closing marker\n';
        const unpaired = guideFixture(broken);
        try {
            unpaired.run();
            const text = fs.readFileSync(unpaired.guidePath, 'utf8');
            assert.ok(
                text.includes('<!-- generated:commands -->\nhand text without a closing marker\n'),
                'an unpaired block is left as it is',
            );
            assert.strictEqual(
                text.split('<!-- generated:commands -->').length - 1,
                1,
                'and no second pair of markers is added beside it',
            );
        } finally {
            cleanup(unpaired.dir);
        }
    });

    test('a project with only the registry of workspaces gets one row per registered workspace in the guide, no placeholder and no link', () => {
        const guide =
            '# Guide\n\n<!-- generated:workspaces -->\nSTALE WORKSPACES\n<!-- /generated:workspaces -->\n';
        const { dir, run, guidePath } = guideFixture(guide);
        try {
            fs.rmSync(path.join(dir, '.magicspec', 'INDEX.md'));
            fs.rmSync(path.join(dir, '.magicspec', 'RULES.md'));
            fs.writeFileSync(
                path.join(dir, '.magicspec', 'workspace.json'),
                `${JSON.stringify(
                    {
                        default: 'engine',
                        workspaces: {
                            engine: {
                                description: 'Magic SDD core engine logic.',
                                format: '4',
                            },
                        },
                    },
                    null,
                    2,
                )}\n`,
            );
            run();
            const after = fs.readFileSync(guidePath, 'utf8');
            assert.ok(
                after.includes(
                    '<!-- generated:workspaces -->\n| Workspace | Description |\n| --- | --- |\n| engine | Magic SDD core engine logic. |\n<!-- /generated:workspaces -->',
                ),
                'the block is the table of the registered workspace',
            );
            assert.ok(!after.includes('No workspaces registered'), 'no placeholder');
            assert.ok(!/\]\(/.test(after), 'no link into the state folder');
        } finally {
            cleanup(dir);
        }
    });

    test('the contribution-guide template is a maintenance artifact: it is not in the shipped folder and nothing shipped names it', () => {
        const repo = path.resolve(TESTS_DIR, '..');
        const engine = path.join(repo, 'skills', 'magicspec');
        assert.ok(
            !fs.existsSync(path.join(engine, 'templates', 'contributing.md')),
            'the template left the engine folder',
        );
        assert.ok(
            fs.existsSync(path.join(repo, 'scripts', 'templates', 'contributing.md')),
            'and lives beside the generator',
        );
        const offenders = listFilesUnder(
            engine,
            (f) => /\.(md|js|json)$/.test(f) || path.basename(f) === '.checksums',
        )
            .filter((f) => /templates\/contributing\.md/.test(fs.readFileSync(f, 'utf8')))
            .map((f) => path.relative(repo, f));
        assert.deepStrictEqual(offenders, [], 'no shipped file names the template');
    });

    // ───────────────────────────────────────────────────────────────────────────
    // Issue forms and the maintainer instruction (community health files)
    // ───────────────────────────────────────────────────────────────────────────
    // A small reader, no dependency: the top-level keys of a form and the labels of its fields, in order.
    const readIssueForm = (file) => {
        const text = fs.readFileSync(file, 'utf8');
        return {
            keys: [
                ...text.matchAll(/^([a-z_]+):/gm),
            ].map((m) => m[1]),
            labels: [
                ...text.matchAll(/^ {6}label: (.+)$/gm),
            ].map((m) => m[1].trim()),
            text,
        };
    };
    const issueFormsDir = path.resolve(TESTS_DIR, '..', '.github', 'ISSUE_TEMPLATE');

    test("the issue forms carry the sections the engine's reports and the policy name, and the chooser disables blank issues", () => {
        const keys = [
            'name',
            'description',
            'title',
            'labels',
            'body',
        ];
        const bug = readIssueForm(path.join(issueFormsDir, 'bug-report.yml'));
        const change = readIssueForm(path.join(issueFormsDir, 'change-proposal.yml'));
        const feedback = readIssueForm(path.join(issueFormsDir, 'agent-feedback.yml'));
        for (const form of [
            bug,
            change,
            feedback,
        ])
            assert.deepStrictEqual(form.keys, keys);

        // The bug form asks for the version, the host, the command, the steps, the expectation and the outcome.
        assert.deepStrictEqual(bug.labels, [
            'Engine version',
            'Host and operating system',
            'Command typed',
            'Steps to reproduce',
            'What you expected',
            'What happened',
        ]);

        // The agent-feedback form has the seven sections of the report layout, in that order.
        const layout = [
            'Summary',
            'What happened',
            'Expected / suggestion',
            'Impact',
            'Environment',
            'Engine-observed context',
            'Report details',
        ];
        assert.deepStrictEqual(feedback.labels, layout);
        assert.match(feedback.text, /^labels: \["agent-feedback"\]$/m);
        const spec = path.resolve(
            TESTS_DIR,
            '..',
            '.magicspec',
            'engine',
            'specifications',
            'l1-agent-feedback.md',
        );
        if (fs.existsSync(spec)) {
            const specText = fs.readFileSync(spec, 'utf8');
            const specLines = [
                ...specText.matchAll(/^ {2}## (.+)$/gm),
            ].map((m) => m[1]);
            assert.strictEqual(
                specLines.length,
                layout.length,
                'the specification lists the same number of sections',
            );
            for (const [index, label] of layout.entries()) {
                assert.ok(
                    specLines[index].startsWith(label),
                    `section ${index + 1} of the report layout is: ${label}`,
                );
            }
        }

        // The chooser: blank issues off, the private reporting page linked, no Discussions page.
        const config = readIssueForm(path.join(issueFormsDir, 'config.yml'));
        assert.deepStrictEqual(config.keys, [
            'blank_issues_enabled',
            'contact_links',
        ]);
        assert.match(config.text, /^blank_issues_enabled: false$/m);
        assert.ok(
            config.text.includes('/security/advisories/new'),
            'the private vulnerability reporting page is linked',
        );
        assert.ok(!/discussions/i.test(config.text), 'no Discussions page is linked');
    });

    test('the maintainer instruction lists the three settings with their paths, the observed state and the files that depend on them, and the documentation index links it', () => {
        const repo = path.resolve(TESTS_DIR, '..');
        const page = fs.readFileSync(path.join(repo, 'docs', 'repository-settings.md'), 'utf8');
        for (const setting of [
            'Private vulnerability reporting',
            'Discussions',
            'Label `agent-feedback`',
        ]) {
            // The row of the settings table: the setting, then its path through the service's settings.
            assert.ok(
                page.includes(`\n| ${setting} | Repository `),
                `the table has a row for: ${setting}`,
            );
        }
        assert.ok(
            page.includes(
                '**Settings** → **Security** → **Advanced Security** → **Private vulnerability reporting**',
            ),
        );
        assert.ok(page.includes('**Settings** → **General** → **Features** → **Discussions**'));
        assert.ok(page.includes('**Issues** → **Labels** → **New label**'));
        assert.match(page, /State observed \d{4}-\d{2}-\d{2}/);
        for (const file of [
            'SECURITY.md',
            '.github/ISSUE_TEMPLATE/config.yml',
            '.github/ISSUE_TEMPLATE/agent-feedback.yml',
        ]) {
            assert.ok(
                page.includes(`| \`${file}\` |`),
                `the page names the dependent file: ${file}`,
            );
        }
        assert.ok(
            !/T-\d{2}[A-Z]\d{2}|Phase \d+|\.magicspec\//.test(page),
            'a product page carries no task identifier, phase or state-folder path',
        );
        const index = fs.readFileSync(path.join(repo, 'docs', 'README.md'), 'utf8');
        assert.ok(index.includes('(repository-settings.md)'), 'docs/README.md links the page');
    });

    test("the repository's contribution guide keeps the contract order, copies no part of the constitution and lists the router's commands", () => {
        const repo = path.resolve(TESTS_DIR, '..');
        const guide = fs.readFileSync(path.join(repo, 'CONTRIBUTING.md'), 'utf8');

        // The five sections, in the order the contract states.
        const headings = [
            ...guide.matchAll(/^## (\d)\. (.+)$/gm),
        ].map((m) => [
            Number(m[1]),
            m[2],
        ]);
        assert.deepStrictEqual(
            headings.map(([n]) => n),
            [
                1,
                2,
                3,
                4,
                5,
            ],
        );
        const patterns = [
            /report a bug.*propose a change/i,
            /set up.*checks/i,
            /pull request/i,
            /conventions/i,
            /conduct/i,
        ];
        for (const [index, [, title]] of headings.entries()) assert.match(title, patterns[index]);

        // The three generated blocks are present and paired.
        for (const key of [
            'version',
            'commands',
            'workspaces',
        ]) {
            assert.ok(
                guide.includes(`<!-- generated:${key} -->`) &&
                    guide.includes(`<!-- /generated:${key} -->`),
                `the ${key} block is paired`,
            );
        }

        // A product file names no task identifier and no phase designator.
        assert.ok(
            !/\bT-\d+[A-Z]\d+\b|\bPhase \d+\b|\bphase-\d+\b/.test(guide),
            'no task identifier or phase designator',
        );

        // No three consecutive lines of the guide equal three consecutive lines of the shipped constitution.
        const rules = fs.readFileSync(
            path.join(repo, 'skills', 'magicspec', 'CONSTITUTION.md'),
            'utf8',
        );
        const lines = (text) => text.split(/\r?\n/).map((line) => line.trim());
        const runs = (all) => all.slice(0, -2).map((_, i) => all.slice(i, i + 3).join('\n'));
        const constitutionRuns = new Set(
            runs(lines(rules)).filter((run) => run.replace(/\s/g, '').length > 40),
        );
        const copied = runs(lines(guide)).filter((run) => constitutionRuns.has(run));
        assert.deepStrictEqual(copied, [], 'the guide links the constitution and does not copy it');

        // The command table lists exactly the commands of the router (a stale table means: run the maintenance sync).
        const router = fs.readFileSync(path.join(repo, 'skills', 'magicspec', 'SKILL.md'), 'utf8');
        const hosts = require(path.join(scriptsDir, 'lib', 'hosts.js'));
        const routerCommands = router
            .split(/\r?\n/)
            .map((l) => hosts.parseCommandRow(l))
            .filter(Boolean)
            .map((r) => r.name);
        const block = guide.slice(
            guide.indexOf('<!-- generated:commands -->'),
            guide.indexOf('<!-- /generated:commands -->'),
        );
        const guideCommands = [
            ...block.matchAll(/^\| `\/magicspec ([a-z-]+)` \|/gm),
        ].map((m) => m[1]);
        assert.deepStrictEqual(
            guideCommands,
            routerCommands,
            "the guide's command table follows the router; run the maintenance sync",
        );
    });

    test('the scenario template carries the scenario contract — actor, verified statements, preconditions, numbered steps with expected outcomes, variants and a per-step last-run record — and says a step describes the observable surface only', () => {
        const text = readShipped('skills/magicspec/templates/simulation.md');
        for (const needle of [
            '# {Area}',
            '`.magicspec/{workspace}/simulations/{area}.md`',
            '## S-{n}: {title}',
            '**Actor:** {a role or persona the product has, from anonymous visitor to administrator}',
            '**Verifies:** {address}, {address}',
            '**Milestone:** M{n}',
            '**Preconditions:**',
            '**Steps:**',
            '1. {user action} → expect: {observable outcome}',
            '**Variants:**',
            '**Last run:** {YYYY-MM-DD} · v{product version}',
            '- Step 1: {pass, fail, inconclusive or skipped} · {live or traced}',
            '- Step 2: fail · live — observed: {what happened instead of the expected outcome}',
        ]) {
            assert.ok(text.includes(needle), `the template carries: ${needle}`);
        }
        for (const variant of [
            'edge input',
            'error path',
            'permission boundary',
            'interruption',
        ]) {
            assert.ok(text.includes(variant), `a scenario names the variant: ${variant}`);
        }
        for (const needle of [
            'no code, no selectors tied to markup, no internal function names',
            'cited under `Verifies` by its address: a unit (`checkout.2`) or a scope item of `product.md` (`P1`)',
            '`Milestone` names the milestone that writes or last updates the scenario',
            'a step whose expectation no specification states is not invented here, it is reported as a specification gap',
            'Only `Last run` is written by a run, and a run changes no product code',
            'a traced pass is weaker evidence than a live one',
        ]) {
            assert.ok(text.includes(needle), `the template states: ${needle}`);
        }
        assert.ok(
            !/\bl[12]-[a-z0-9-]+\.md\b/.test(text),
            'a shipped template names no specification file of this repository',
        );
    });

    // A deployed role card: the frontmatter lines named, then the mission, its steps and anti-pattern lines.
    // Returns the mission text for the caller's own checks.
    const assertCardShape = (card, frontmatterLines, missionStart, minLines) => {
        for (const line of frontmatterLines) {
            assert.ok(card.includes(line), `the card carries: ${line}`);
        }
        const body = card.slice(card.indexOf('## Mission'));
        const lines = body.split('\n').filter((line) => /^(\d+\. |- )/.test(line));
        assert.ok(
            lines.length >= minLines,
            `the card has its steps and anti-patterns (${lines.length})`,
        );
        const mission = body.split('\n').find((line) => line.startsWith(missionStart));
        assert.ok(mission, 'the card carries the mission');
        return mission;
    };

    test('the simulator-tester card is distinct from the test-engineer, states the scenario contract, the two execution modes, the safety rule and findings-not-patches', () => {
        const card = readShipped('skills/magicspec/roles/simulator-tester.md');
        const mission = assertCardShape(
            card,
            [
                'id: simulator-tester',
                'layer: reviewer',
                '  - workflow: plan.md',
                '  - workflow: run.md',
                '  - workflow: simulate.md',
                '  - to: debugger',
                '  - to: test-engineer',
            ],
            'Judge the product from the user',
            15,
        );
        assert.ok(
            mission.includes(
                'Distinct from `test-engineer`, which gates one task against its `Done when`',
            ),
            'the role is distinct from the QA gate',
        );

        for (const needle of [
            'a role or persona the product has, from anonymous visitor to administrator',
            'edge input, error path, permission boundary, interruption',
            'no code, no selectors tied to markup, no internal function names',
            'A step whose expectation no unit states is not invented',
            'run a step live only when the product can be started and driven in the session and the instance is local or disposable; otherwise trace the step',
            'a traced pass is weaker evidence than a live one',
            'never run live without consent',
            'Change no product code.',
            'exactly one next step: `/magicspec fix` with the findings',
            'A milestone with user-facing behaviour that no scenario could reach is a planning finding.',
            '`scenario out of date`',
        ]) {
            assert.ok(card.includes(needle), `the card states: ${needle}`);
        }
    });

    test('the simulate body states its entry and scope forms, the labelled modes, the safety rule with its one consent question, findings not patches, the coverage report and one next step; the router row and the role card agree', () => {
        const body = readShipped('skills/magicspec/workflows/simulate.md');
        assert.ok(
            body.startsWith('---\ndescription: Workflow for product simulation'),
            'the body has its description',
        );
        assert.ok(
            body.includes(
                '**Trigger:** `/magicspec simulate [scope]`. The scope is optional. Arguments:',
            ),
            'the scope is optional',
        );
        for (const form of [
            '- *(empty)* — every scenario of the resolved workspace',
            '- `{area}` — the scenarios of one file',
            '- `"{feature or unit}"` — the scenarios that verify it',
            '- `--live-only` — steps that cannot run live are skipped and listed, never traced',
            '- `{workspace} …` — any of the above in a specific workspace',
        ]) {
            assert.ok(body.includes(form), `the entry has: ${form}`);
        }
        for (const needle of [
            'context-load --command simulate',
            'every step result carries `live` or `traced`',
            'A traced `pass` is weaker evidence than a live one',
            'is never counted as a live pass',
            'only against a local or disposable instance of the product',
            'is never run live',
            'one question, at most three fixed options — skip it (the default',
            'no product file, unit or test is changed',
            'a specification gap, reported as a finding',
            '**Coverage report**',
            'found by reading the units, not the graph',
            '`scenario out of date`',
            '[Simulate] {s} scenarios, {n} steps',
            '`/magicspec fix` with the findings when there are any',
            'finalize --workflow=simulate',
        ]) {
            assert.ok(body.includes(needle), `the body states: ${needle}`);
        }
        for (const step of [
            '1. **Pre-flight**',
            '2. **Decide the mode**',
            '3. **Run**',
            '4. **Record**',
            '5. **Findings and coverage**',
        ]) {
            assert.ok(body.includes(step), `the steps run in order: ${step}`);
        }
        assert.ok(
            body.indexOf('1. **Pre-flight**') < body.indexOf('2. **Decide the mode**') &&
                body.indexOf('4. **Record**') < body.indexOf('5. **Findings and coverage**'),
            'in that order',
        );
        for (const heading of [
            '## Entry',
            '## Argument Routing',
            '## Core Invariants (Mandatory)',
            '## Workflow: Simulation',
            '## Report',
            '## Finalization Protocol (Mandatory)',
            '## Simulate Completion Checklist',
            '## Handoffs',
        ]) {
            assert.ok(body.includes(`\n${heading}\n`), `the body has ${heading}`);
        }
        assert.ok(
            body.includes('`@role:simulator-tester`'),
            'the card is named by the body, so it is not dormant',
        );
        assert.ok(
            !/\bl[12]-[a-z0-9-]+\.md\b/.test(body) && !/\.magicspec\/engine\b/.test(body),
            'a shipped body names no specification file or workspace of this repository',
        );

        // The router row, the group and the demand.
        const row = routerRows().find((r) => r.name === 'simulate');
        assert.ok(row, 'the router lists simulate');
        assert.deepStrictEqual(
            {
                group: row.group,
                demand: row.demand,
                file: row.file,
            },
            {
                group: 'quality',
                demand: 'standard',
                file: 'simulate',
            },
        );
        assert.ok(
            row.missing.startsWith('optional'),
            'its scope is optional: it runs its default and says which',
        );
        const router = readShipped('skills/magicspec/SKILL.md');
        assert.ok(
            router.includes("`simulate` to run the product's user scenarios"),
            'the router description names it',
        );
    });

    test('finalize --workflow=simulate: accepted, the scenario files are the significant change, the next step is fix while failed or inconclusive steps stay in them and the plan-state step when none does, and the reader ignores a layout shown in a comment or a code block', () => {
        const scenarioFile = (steps) =>
            [
                '# Checkout',
                '',
                '<!-- - Step 9: fail · live — observed: a layout shown in a comment is not a finding -->',
                '',
                '## S-1: Pay by card',
                '',
                '**Actor:** visitor',
                '**Verifies:** {address}',
                '',
                '**Steps:**',
                '',
                '1. Add an item → expect: the cart shows one item',
                '',
                '**Last run:** 2026-11-12 · v1.0.0',
                '',
                ...steps,
                '',
                '```',
                '- Step 8: fail · live — observed: a layout in a code block is not a finding',
                '```',
                '',
            ].join('\n');
        const failing = makeFinalizeProject({
            done: false,
        });
        const clean = makeFinalizeProject({
            done: false,
        });
        try {
            writeTreeFiles(failing.dir, {
                '.magicspec/ws/simulations/checkout.md': scenarioFile([
                    '- Step 1: pass · live',
                    '- Step 2: fail · live — observed: the total is `0`',
                    '- Step 3: inconclusive · traced',
                ]),
            });
            const result = runEngine(
                failing.dir,
                'finalize',
                '--workflow=simulate',
                '--workspace=ws',
            );
            const out = result.stdout + result.stderr;
            assert.strictEqual(result.status, 0, out);
            assert.match(out, /\| Workflow \| \/magicspec simulate \|/, 'the workflow is accepted');
            assert.strictEqual(
                fs.readFileSync(path.join(failing.dir, '.magicspec', '.version'), 'utf8').trim(),
                '0.1.1',
                'a changed scenario file is a significant change: the version bumps',
            );
            assert.ok(
                !fs.existsSync(path.join(failing.dir, 'CHANGELOG.md')),
                'a run of scenarios writes no changelog line',
            );
            assert.match(
                out,
                /Run \/magicspec fix ws to repair 2 simulation findings/,
                'two open findings: the next action is fix',
            );
            assert.match(
                out,
                /Next: \/magicspec fix ws — deep reasoning/,
                'the handoff line names fix with its demand',
            );

            // Every step passed: nothing is handed to fix, the plan state decides.
            writeTreeFiles(clean.dir, {
                '.magicspec/ws/simulations/checkout.md': scenarioFile([
                    '- Step 1: pass · live',
                    '- Step 2: pass · traced',
                ]),
            });
            const calm = runEngine(clean.dir, 'finalize', '--workflow=simulate', '--workspace=ws');
            assert.strictEqual(calm.status, 0, calm.stdout + calm.stderr);
            assert.doesNotMatch(
                calm.stdout,
                /Run \/magicspec fix/,
                'no open finding: fix is not named',
            );
            assert.match(
                calm.stdout,
                /Next: \/magicspec run ws/,
                'the open task of the plan comes next',
            );

            // A step that no unit covers is open as well, whatever words its line carries.
            writeTreeFiles(clean.dir, {
                '.magicspec/ws/simulations/checkout.md': scenarioFile([
                    '- Step 1: pass · live — the cart was opened twice',
                    '- Step 2: inconclusive · traced — specification gap',
                ]),
            });
            const gap = runEngine(clean.dir, 'finalize', '--workflow=simulate', '--workspace=ws');
            assert.strictEqual(gap.status, 0, gap.stdout + gap.stderr);
            assert.strictEqual(
                gap.stdout.trimEnd().split('\n').pop(),
                'Next: /magicspec fix ws — deep reasoning',
                'a specification gap goes to the repair',
            );
        } finally {
            cleanup(failing.dir);
            cleanup(clean.dir);
        }

        // The reader: area, scenario, step, result, mode and the observed text as written.
        const reader = requireFromFixture(
            path.resolve(TESTS_DIR, '..'),
            'lib',
            'simulation-findings.js',
        );
        const found = reader.findingsOfFile(
            scenarioFile([
                '- Step 1: pass · live',
                '- Step 2: fail · live — observed: the total is `0`',
                '- Step 3: inconclusive · traced',
            ]),
            'checkout',
        );
        assert.deepStrictEqual(found, [
            {
                area: 'checkout',
                scenario: 'S-1',
                title: 'Pay by card',
                step: 2,
                result: 'fail',
                mode: 'live',
                observed: 'the total is `0`',
            },
            {
                area: 'checkout',
                scenario: 'S-1',
                title: 'Pay by card',
                step: 3,
                result: 'inconclusive',
                mode: 'traced',
                observed: '',
            },
        ]);
        const worded = reader.findingsOfFile(
            scenarioFile([
                '- Step 1: inconclusive · traced — specification gap',
                '- Step 2: fail · traced — scenario out of date',
                '- Step 3: fail · live (screenshot: evidence/2026-12-19/S-1-2.png)',
                '- Step 4: pass · traced — nothing failed',
                '- Step 5: skipped · traced — step 2 failed',
            ]),
            'checkout',
        );
        assert.deepStrictEqual(
            worded.map((f) => [
                f.step,
                f.result,
                f.observed,
            ]),
            [
                [
                    1,
                    'inconclusive',
                    'specification gap',
                ],
                [
                    2,
                    'fail',
                    'scenario out of date',
                ],
                [
                    3,
                    'fail',
                    '(screenshot: evidence/2026-12-19/S-1-2.png)',
                ],
            ],
            'the result and the mode make a finding, whatever the line says after them',
        );
        assert.deepStrictEqual(
            reader.readSimulationFindings(path.join(os.tmpdir(), 'magic-no-such-workspace')),
            [],
            'a missing folder holds no finding',
        );

        assert.deepStrictEqual(
            requireFromFixture(path.resolve(TESTS_DIR, '..'), 'lib', 'significance.js').WHITELIST[
                'magic.simulate'
            ],
            [
                '.magicspec/{ws}/simulations/**/*.md',
            ],
        );

        // The rule kernel names the workflow and stays within its budget; the fix body says where the findings are read.
        const kernel = readShipped('skills/magicspec/CONSTITUTION.md');
        assert.ok(
            Buffer.byteLength(kernel) < 16384,
            `the rule kernel is under 16 KB (${Buffer.byteLength(kernel)} bytes)`,
        );
        const fix = readShipped('skills/magicspec/workflows/fix.md');
        assert.ok(
            fix.includes(
                'the `fail` and `inconclusive` steps of the `Last run` records under `.magicspec/{workspace}/simulations/`',
            ),
            'the argument form reads them there',
        );
        assert.ok(
            fix.includes("a failed or inconclusive step of a scenario's `Last run` record"),
            'and so does the argument table',
        );
    });

    test('the ui-ux-designer card states context first, one design system, states, accessibility, the early draft and verification by looking, the coder adopts its stance', () => {
        const card = readShipped('skills/magicspec/roles/ui-ux-designer.md');
        const mission = assertCardShape(
            card,
            [
                'id: ui-ux-designer',
                'layer: executor',
                '  - workflow: spec.md',
                '  - workflow: task.md',
                '  - workflow: run.md',
                '  - to: code-reviewer',
                '  - to: test-engineer',
                '  - to: simulator-tester',
            ],
            'Treat a product',
            13,
        );
        assert.ok(
            mission.includes('is the stance `coder` adopts for layout and front-end work'),
            'the card names the coder stance',
        );
        assert.ok(
            mission.includes('advisory hints: the role works with none installed'),
            'recommended skills are hints (R6)',
        );

        for (const needle of [
            'gather and cite the existing design context',
            'one design-system document',
            'never redefine a token',
            'the normal state and the empty, loading, error, partial, disabled and long-content states',
            'contrast, keyboard operation and focus order, accessible names, reduced motion, and the sizes or windows it must work at',
            'nothing pauses for a look',
            'a screenshot, a driven browser, a captured terminal',
            'the check is a review against the units',
            "The method is named in the task's `Done when`.",
            // The patterns the product does not use, and the draft compared with the design context.
            'the rules for overriding them in one place, and the patterns the product does not use',
            'a general wish such as "not generic" names none and is not an entry',
            'look at the draft as step 6 does and compare it with the design context',
            'a pattern in it that no cited source chose is a default the draft fell back on',
            "added by name to the design system's patterns not used",
            'or guarding against defaults with a general wish instead of named patterns',
        ]) {
            assert.ok(card.includes(needle), `the card states: ${needle}`);
        }

        // The coder adopts the stance: one sub-bullet under the minimal-diff step of the card.
        const stance =
            '   - **Interface work:** when the task changes what a person sees or operates (layout, front-end), adopt the stance of `@role:ui-ux-designer` for that part: the design system and the states and accessibility statements of the units govern, and the `Done when` names how the result is looked at.';
        assert.ok(
            readShipped('skills/magicspec/roles/coder.md').includes(stance),
            'the coder card carries the stance',
        );
        assert.strictEqual(
            readShipped('skills/magicspec/roles/coder.md').split('@role:ui-ux-designer').length - 1,
            1,
            'the coder names the role once',
        );
    });

    test('the game-developer card designs a mechanic in measures, builds it in a scene of its own and checks what a machine can, leaving feel to a playtest (roles.5, roles.6)', () => {
        const card = readShipped('skills/magicspec/roles/game-developer.md');
        const mission = assertCardShape(
            card,
            [
                'id: game-developer',
                'layer: executor',
                '  - workflow: spec.md',
                '  - workflow: task.md',
                '  - workflow: run.md',
                '  - to: code-reviewer',
                '  - to: test-engineer',
                '  - to: simulator-tester',
                '  - to: ui-ux-designer',
                '  - to: end-user',
            ],
            'Treat the mechanics of a game',
            20,
        );
        assert.ok(
            mission.includes('is the stance `coder` adopts for game work'),
            'the card names the coder stance',
        );
        assert.ok(
            mission.includes('advisory hints: the role works with none installed'),
            'recommended skills are hints',
        );

        for (const needle of [
            // roles.5: the design in measures.
            "the product's description states the game's pillars",
            'and its anti-pillars, the experiences it rejects',
            'if the player does this, they feel that',
            'and what shows it, something a playtest can see',
            'each parameter with a safe range and what raising or lowering it does',
            'every feel target is a measure',
            'no unmeasured adjective stands as a target',
            'never in the structures of a game engine',
            "the unit holds each parameter's range",
            "the tuned value lives in the game's data, so tuning a number changes no unit",
            'the mechanic the player repeats most often comes first',
            'within a layer the riskiest first',
            'Menus and the on-screen display stay with `ui-ux-designer`',
            // roles.6: the build and the checks.
            "read its version from the project and take its interfaces from that version's documentation, never from memory",
            'a scene of its own that one command launches',
            'with its parameters read from data that can be changed while it runs',
            "the rules run from a seed and from the game's own count of steps, never the wall clock",
            'a skilled scripted player that wins, a weak one that struggles and an idle one that loses within a bound',
            'No threshold is lowered to make a check pass.',
            'is recorded as waiting for a playtest',
            'and never as passed',
            'Nothing waits for that playtest',
            'after three rounds of tuning in which the hypothesis does not show, the numbers stop',
            'recorded with its source and its licence',
            'has a goal, a way to win, a way to lose and a way to start again',
            'a built mechanic to `end-user` for a proxy playtest through its player lens, which leaves the playtest waiting',
        ]) {
            assert.ok(card.includes(needle), `the card states: ${needle}`);
        }
    });

    test('the end-user card is an entry file with one fragment per lens: what it knows, the label of its judgement, the proxy verdict on a game, the counts of a traced journey, and each lens with its criteria and verdicts (roles.7, roles.8)', () => {
        const card = readShipped('skills/magicspec/roles/end-user.md');
        const mission = assertCardShape(
            card,
            [
                'id: end-user',
                'layer: reviewer',
                '  - workflow: simulate.md',
                '  - to: ui-ux-designer',
                '  - to: game-developer',
            ],
            'Judge a running product from its user',
            12,
        );
        for (const needle of [
            'Distinct from `simulator-tester`, which checks each step against what a unit states',
            'from `ui-ux-designer`, which states an interface',
            'from the scope lens of a review',
        ]) {
            assert.ok(mission.includes(needle), `the mission states: ${needle}`);
        }
        for (const needle of [
            'only what the product is for and the goal of the journey it walks',
            'a context that does not hold the documents',
            'what was written does not anchor what it finds',
            'the journeys of the run whose steps ran live',
            'A journey traced rather than run gives only what can be counted',
            'its steps, its inputs, its elements',
            'with the moment that decided it',
            'each proposal names the unit it would change',
            'A proposal is never a defect',
            "labelled as the agent's judgement",
            "A verdict on a game is a proxy: it leaves the game's playtest waiting",
            'the amendment of the unit that its largest proposal names',
        ]) {
            assert.ok(card.includes(needle), `the entry states: ${needle}`);
        }

        const table = card.slice(card.indexOf('## Fragments'), card.indexOf('## Anti-patterns'));
        assert.ok(card.includes('## Fragments'), 'the entry has its table of fragments');
        for (const row of [
            '| `end-user/app.md` |',
            '| `end-user/player.md` |',
        ]) {
            assert.ok(table.includes(row), `the table names: ${row}`);
        }

        const app = readShipped('skills/magicspec/roles/end-user/app.md');
        const player = readShipped('skills/magicspec/roles/end-user/player.md');
        for (const [name, text] of [
            [
                'app.md',
                app,
            ],
            [
                'player.md',
                player,
            ],
        ]) {
            assert.ok(!text.startsWith('---'), `${name} holds no YAML header`);
            assert.ok(text.startsWith('# End user — the '), `${name} opens with its heading`);
        }
        for (const needle of [
            'the steps, the inputs and the waits the goal took',
            'against the fewest it needs',
            'an input the product asks for that it already holds',
            'Unfit defaults',
            'a default that most users would change',
            'Dead ends',
            'is listed as a candidate to remove',
            '`would use`',
            '`would put up with`',
            '`would leave`',
        ]) {
            assert.ok(app.includes(needle), `the application lens states: ${needle}`);
        }
        for (const needle of [
            'The first minute',
            'offers a decision, a risk or a variation each time round, or only repetition',
            'neither trivial nor unfair',
            'whether the goal and the reward pull the player on',
            'the player would start again',
            '`hooked`',
            '`indifferent`',
            '`bored`',
            '`frustrated`',
            'The verdict is a proxy: the playtest stays waiting.',
        ]) {
            assert.ok(player.includes(needle), `the player lens states: ${needle}`);
        }
    });

    test("a product that moves on its own is driven fairly: the cards, the simulate, task and run bodies, the scenario form and the guides state the hold, the actor's own way in, the evidence and the stop of what was started (roles.6, roles.7, roles.9, roles.10, workflows.6)", () => {
        const simulate = readShipped('skills/magicspec/workflows/simulate.md');
        const texts = {
            'skills/magicspec/roles/game-developer.md': [
                'it stands still between requests and advances by an asked-for number of its own steps, or until a named condition holds within a stated number of steps',
                "The game's own pause is not that hold",
                'A game started for a check is stopped when the check ends, also when it fails.',
                'a check plays through the input a device would give',
                'is measured on the game engine, never assumed',
                'it never stands for what the player does',
                'use the driver the project or the host already has before building one',
                'a check on a release build shows that the build does not hold it',
                'A parameter changed while the scene runs takes effect at once',
                'They run without the presentation',
                'the same seed and the same inputs, played twice, end in the same state',
                'as its seed, its inputs and the step at which it failed',
                'none stands for another',
                'is never put back to an earlier number',
                'It is done when the running game shows it',
            ],
            'skills/magicspec/roles/simulator-tester.md': [
                'a step done through one is traced, not live',
                'hold it between your looks when it can be held, otherwise send the inputs and the waits of the step together',
                'Every wait names its condition and its bound.',
                'read the state before sending it again',
                'each acts in a session of its own with an identity of its own',
                'stop every instance the run started, also after a failed step',
            ],
            'skills/magicspec/roles/end-user/player.md': [
                'belong to the driving and not to the game: they are named and decide no verdict',
                'the journey gives counts and no verdict',
            ],
            'skills/magicspec/roles/ui-ux-designer.md': [
                'the centre of the view and the area of the main action stay free',
                'only what the next decision needs is always shown',
                'While a menu or a dialog is open the game takes no play input',
                'paused, resumed and loses focus',
                'Readability is judged over the moving game',
            ],
            'skills/magicspec/workflows/simulate.md': [
                "  ☐ Live steps done the actor's own way, none through a shortcut",
                "it is held between the agent's looks when it can be held",
                'or no unit states what to expect — its line then says `specification gap`',
                'Safety forbids the instance, the report says why in one line',
                'So does a live journey the lens gives no verdict.',
                '  ☐ Every instance the run started is stopped, also after a failed step',
            ],
            'skills/magicspec/roles/end-user.md': [
                'A journey the fragment gives no verdict gives counts, as a traced one does.',
            ],
            'skills/magicspec/templates/simulation.md': [
                'or one the lens gives no verdict',
                '{; each other user who acts at the same moment}',
            ],
            'docs/simulate.md': [
                "is held between the agent's looks, or gets the inputs and waits of a step together",
                '- **Nothing left running.**',
            ],
            'docs/spec.md': [
                'The role therefore drives it held',
                'a check shows that a release build does not hold it',
            ],
        };
        assertStates(texts);
        for (const [start, needle] of [
            [
                '2. **Decide the mode** of',
                'a step done through one is traced, not live',
            ],
            [
                '3. **Run** each',
                'an outcome the driving decided is `inconclusive`',
            ],
            [
                '3. **Run** each',
                'read the state before sending it again',
            ],
            [
                '4b. **Experience pass**',
                'stop every instance the run started',
            ],
        ])
            assert.ok(lineWith(simulate, start).includes(needle), `${start} states: ${needle}`);
        for (const [file, start, needle] of [
            [
                'task.md',
                '   - **Game Tasks (conditional)**',
                'checks that the release build holds no such driver',
            ],
            [
                'run.md',
                '3.1b. **Game Implementation (conditional)**',
                'names each kind of evidence for itself',
            ],
        ])
            assert.ok(
                lineWith(readShipped(`skills/magicspec/workflows/${file}`), start).includes(needle),
                `${file} states: ${needle}`,
            );
    });

    test('spec, task and run activate the game developer once each at their game gates, with a checklist line, and the coder names the stance for game work (roles.5, roles.6)', () => {
        const role = '@role:game-developer';
        const count = (text) => text.split(role).length - 1;

        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const design = lineWith(spec, '- **Game Design (conditional)**');
        assert.ok(design, 'the Creation step has the game design bullet');
        assert.strictEqual(count(spec), 1, 'the spec body names the role once');
        for (const needle of [
            '`@role:game-developer` writes the design in measures',
            "the game's pillars and its anti-pillars",
            'a hypothesis that can fail',
            'each with a safe range and what raising or lowering it does',
            'never an unmeasured adjective',
            "the tuned value lives in the game's data",
            'Menus and the on-screen display are interfaces and follow the bullet above',
        ]) {
            assert.ok(design.includes(needle), `the game design bullet states: ${needle}`);
        }
        assert.ok(
            spec.indexOf(lineWith(spec, '- **Interface**')) < spec.indexOf(design) &&
                spec.indexOf(design) < spec.indexOf('### A Later Input'),
            'the bullet follows the interface bullet in the first version',
        );
        assert.ok(spec.includes('  ☐ Game Design:'), 'the spec checklist has the line');

        const task = readShipped('skills/magicspec/workflows/task.md');
        const tasks = lineWith(task, '   - **Game Tasks (conditional)**');
        assert.ok(tasks, 'Step 4 has the game tasks bullet');
        assert.strictEqual(count(task), 1, 'the task body names the role once');
        for (const needle of [
            '`@role:game-developer` orders and checks it',
            'The mechanic the player repeats most often is decomposed first',
            "A mechanic's first task builds it in a scene of its own that one command launches",
            'the skilled, weak and idle scripted players',
            'lists what waits for a playtest, which is never marked passed and which no task waits for',
            'a goal, a way to win, a way to lose and a way to start again',
        ]) {
            assert.ok(tasks.includes(needle), `the game tasks bullet states: ${needle}`);
        }
        assert.ok(
            task.indexOf(tasks) < task.indexOf('5. **Task Instruction Review**'),
            'the bullet sits inside Step 4',
        );
        assert.ok(task.includes('  ☐ Game Tasks:'), 'the task checklist has the line');

        const run = readShipped('skills/magicspec/workflows/run.md');
        const step = lineWith(run, '3.1b. **Game Implementation (conditional)**');
        assert.ok(step, 'Step 3 has the game step');
        assert.strictEqual(count(run), 1, 'the run body names the role once');
        for (const needle of [
            'adopts the `@role:game-developer` stance',
            "the game engine's version is read from the project",
            'built first in its scene of its own with its parameters in data',
            "its rules run from a seed and the game's own count of steps",
            'no threshold is lowered to pass one',
            'recorded in the `Done` line as waiting for a playtest, with what to try, never as passed',
            'Nothing waits for the playtest',
            'After three rounds of tuning in which the hypothesis does not show, the numbers stop',
            'recorded with its source and its licence',
        ]) {
            assert.ok(step.includes(needle), `step 3.1b states: ${needle}`);
        }
        const order = [
            '3.1. **Interface Implementation',
            '3.1b. **Game Implementation',
            '3.2. **Scenario Upkeep',
        ].map((s) => run.indexOf(s));
        assert.ok(order[0] < order[1] && order[1] < order[2], 'the step sits between 3.1 and 3.2');
        assert.ok(run.includes('  ☐ Game (conditional):'), 'the run checklist has the line');

        const coder = readShipped('skills/magicspec/roles/coder.md');
        assert.ok(
            coder.includes(
                '   - **Game work:** when the task builds or changes a game mechanic, adopt the stance of `@role:game-developer` for that part: the mechanic is built first in a scene of its own with its parameters in data, its rules are seeded, and what only a person can judge is recorded as waiting for a playtest, never as passed.',
            ),
            'the coder card carries the stance',
        );
        assert.strictEqual(count(coder), 1, 'the coder names the role once');
    });

    test("simulate runs the experience pass of the end user after the live steps, labels each verdict as the agent's judgement, names the amendment of the largest proposal when no step failed and the repair when one did; the scenario form and the guide show it (roles.7)", () => {
        const simulate = readShipped('skills/magicspec/workflows/simulate.md');
        const pass = lineWith(simulate, '4b. **Experience pass**');
        assert.ok(pass, 'the steps hold the experience pass');
        assert.strictEqual(
            simulate.split('@role:end-user').length - 1,
            1,
            'the body activates the end user once',
        );
        for (const needle of [
            'after the live steps of the run, activate `@role:end-user`',
            "through the lens the product's kind calls for — an application or a game",
            'only the fragment its `## Fragments` table names for that kind',
            "a fresh context given the product's purpose, each journey's goal and the way to drive the product, and not the documents of the set",
            'a journey that ran only traced gives counts — steps, inputs, elements — and no verdict',
            "Every verdict is labelled as the agent's judgement",
            'a verdict on a game is a proxy that leaves its playtest waiting',
            "one experience line in each scenario's `Last run`",
            'A proposal is not a finding',
            'When no step of the run failed, the next step is `/magicspec spec amend {address}` with the largest proposal',
            'when a step failed, the next step is `/magicspec fix` with the findings',
        ]) {
            assert.ok(pass.includes(needle), `the pass states: ${needle}`);
        }
        const order = [
            '4. **Record**',
            '4b. **Experience pass**',
            '5. **Findings and coverage**',
        ].map((s) => simulate.indexOf(s));
        assert.ok(
            order[0] < order[1] && order[1] < order[2],
            'the pass follows the record of the run',
        );
        assert.ok(
            simulate.includes(
                "  Experience ({app | player}, the agent's judgement): {verdict per journey} — largest proposal: {address} — {change}",
            ),
            'the report has the experience line',
        );
        assert.ok(
            simulate.includes(
                'The proposal stays in `Last run` and is no `Open` line: it blocks nothing.',
            ) && !simulate.includes('- Open: {address} — experience'),
            'a proposal is the next step of the report and no line of the live state',
        );
        assert.ok(simulate.includes('  ☐ Experience pass:'), 'the checklist has the line');

        const form = readShipped('skills/magicspec/templates/simulation.md');
        const line = lineWith(form, '- Experience: ');
        assert.ok(line, 'the form shows an experience line in Last run');
        for (const needle of [
            'would use, would put up with or would leave',
            'hooked, indifferent, bored or frustrated',
            "the agent's judgement",
            'decided at:',
            'proposals: {address}: {change}',
            'counts only',
        ]) {
            assert.ok(line.includes(needle), `the experience line carries: ${needle}`);
        }
        assert.ok(form.indexOf('**Last run:**') < form.indexOf(line), 'the line sits in Last run');

        const guide = readShipped('docs/simulate.md');
        const section = guide.slice(
            guide.indexOf('### The experience pass'),
            guide.indexOf('## 5. Safety'),
        );
        assert.ok(guide.includes('### The experience pass'), 'the guide has the section');
        for (const needle of [
            'the `end-user` role walks the same journeys again',
            '*would use*, *would put up with* or *would leave*',
            '*hooked*, *indifferent*, *bored* or *frustrated*',
            "It is the agent's judgement and is labelled so",
            'a journey that was only traced gives counts and no verdict',
            'When no step failed, the next step is `/magicspec spec amend` with the largest proposal',
        ]) {
            assert.ok(section.includes(needle), `the guide states: ${needle}`);
        }
    });

    test('the design-system template carries tokens, components, overrides and the accessibility baseline in one place, with no header of the earlier specification format', () => {
        const design = readShipped('skills/magicspec/templates/design-system.md');
        for (const needle of [
            '# {Product} Design System',
            '## 1. Motivation',
            '## 2. Design Context',
            'Absent all of them, say so here and state where the choices below come from.',
            '## 3. Tokens',
            '| Colour — {name} |',
            '| Type — {name} |',
            '| Spacing — {name} |',
            '| Radius — {name} |',
            '| Elevation — {name} |',
            '| Motion — {name} |',
            '## 4. Components',
            '- **Variants:**',
            '- **States:**',
            '## 5. Overrides',
            '## 6. Accessibility Baseline',
            '- **Reduced motion:**',
            '## 7. Patterns Not Used',
            'each named concretely: a background tone, a heading treatment, a label style, a button shape',
            'a general wish such as "not generic" names none and is not an entry',
            'a pattern in a draft that no source in section 2 chose is either recorded there with its source or added here by name',
            '## 8. Implementation Notes',
            'screen and flow units reference it and never redefine a token',
        ]) {
            assert.ok(design.includes(needle), `the design-system template carries: ${needle}`);
        }
        const baselineAt = design.indexOf('## 6. Accessibility Baseline');
        const patternsAt = design.indexOf('## 7. Patterns Not Used');
        assert.ok(
            baselineAt < patternsAt && patternsAt < design.indexOf('## 8. Implementation Notes'),
            'the patterns not used sit after the accessibility baseline and before the implementation notes',
        );
        assert.ok(
            !/^\*\*(Version|Status|Layer|Implements):\*\*|^## Document History|^## Related Specifications/m.test(
                design,
            ),
            'no header of the earlier specification format',
        );
        assert.ok(
            !/\bl[12]-[a-z0-9-]+\.md\b/.test(design),
            'a shipped template names no specification file of this repository',
        );
    });

    test('a milestone with user-facing behaviour has its scenarios written by its tasks: the planner card has the step after the plan check, and task.md the bullet and the checklist line', () => {
        const card = readShipped('skills/magicspec/roles/planner.md');
        const step = cardLine(
            'skills/magicspec/roles/planner.md',
            '7. **Scenarios (for a milestone with user-facing behaviour, before write-back):**',
        );
        assert.ok(step, 'the scenarios are step 7 of the card');
        for (const needle of [
            'activate `@role:simulator-tester` for each milestone that adds or changes what a person sees or does with the product',
            'its tasks write or update the scenarios (`task.md`, Scenarios)',
            'A milestone with user-facing behaviour and no way to simulate it is a planning finding, resolved before the plan is written',
        ]) {
            assert.ok(step.includes(needle), `step 7 states: ${needle}`);
        }
        assert.ok(
            card.indexOf('6. **Plan check') < card.indexOf(step) &&
                card.indexOf(step) < card.indexOf('8. Write back to `plan.md` only'),
            'the step sits between the plan check and the write-back',
        );
        assert.ok(
            card.includes('9. End at the stage boundary:'),
            'the stage boundary is step 9 of the card',
        );

        const task = readShipped('skills/magicspec/workflows/task.md');
        const bullet = lineWith(task, '   - **Scenarios**');
        assert.ok(bullet, 'task.md has the bullet');
        for (const needle of [
            'the tasks that change it write or update its scenarios',
            '`@role:simulator-tester`',
            '`**Milestone:** M{n}`',
        ]) {
            assert.ok(bullet.includes(needle), `the Scenarios bullet states: ${needle}`);
        }
        assert.ok(task.includes('  ☐ Scenarios:'), 'the checklist has the line');
        assert.ok(
            !/\.magicspec\/engine\b/.test(task),
            'the shipped body names no workspace of this repository',
        );
    });

    test('decomposition writes the listed scenarios in the validation tasks and gives an interface task its draft, its design acceptance and a named way of looking', () => {
        const task = readShipped('skills/magicspec/workflows/task.md');
        const scenarios = lineWith(task, '   - **Scenarios**');
        assert.ok(scenarios, 'Step 4 has the scenarios bullet');
        for (const needle of [
            'the tasks that change it write or update its scenarios',
            '`templates/simulation.md`, by `@role:simulator-tester`',
            "with the scenario file named in the task's `Creates` and `Done when`",
        ]) {
            assert.ok(scenarios.includes(needle), `the scenarios bullet states: ${needle}`);
        }
        const interfaces = lineWith(task, '   - **Interface tasks**');
        assert.ok(interfaces, 'Step 4 has the interface bullet');
        for (const needle of [
            '`@role:ui-ux-designer` adds the design acceptance',
            'starts with a draft task the person can look at',
            'the build continues without waiting for that look',
            'The `Done when` of every interface task names how the result is looked at',
            'a screenshot, a driven browser, a captured terminal',
            'or, where it cannot render, reviewed against them',
        ]) {
            assert.ok(interfaces.includes(needle), `the interface bullet states: ${needle}`);
        }
        const step4 = task.indexOf('4. **Decompose**');
        assert.ok(
            step4 < task.indexOf(scenarios) &&
                task.indexOf(interfaces) < task.indexOf('5. **Task Instruction Review**'),
            'both bullets sit inside Step 4',
        );
        for (const line of [
            '  ☐ Scenarios:',
            '  ☐ Interface tasks:',
        ]) {
            assert.ok(task.includes(line), `the checklist has: ${line}`);
        }
        assert.ok(
            !/\.magicspec\/engine\b/.test(task),
            'the shipped body names no workspace of this repository',
        );
    });

    test('execution keeps the scenarios with the code, implements an interface task in the designer stance and looks at the result as its Verify line names, and the QA review asks for both', () => {
        const run = readShipped('skills/magicspec/workflows/run.md');
        const interfaceStep = lineWith(run, '3.1. **Interface Implementation (conditional)**');
        const scenarioStep = lineWith(run, '3.2. **Scenario Upkeep (conditional)**');
        assert.ok(interfaceStep && scenarioStep, 'Step 3 has both conditional steps');
        for (const needle of [
            'adopts the `@role:ui-ux-designer` stance',
            "the design system and the interface statements of the task's units govern",
            "the way the task's `Done when` names",
            'a screenshot, a driven browser, a captured terminal',
            'otherwise reviewed against them; the method used is recorded in the `Done` line',
            'Nothing pauses for a look: the render is evidence, not a gate.',
        ]) {
            assert.ok(interfaceStep.includes(needle), `step 3.1 states: ${needle}`);
        }
        for (const needle of [
            'activate `@role:simulator-tester` in the same task, as tests are kept',
            'its builder updates the affected scenarios under `.magicspec/{workspace}/simulations/` to the behaviour the unit states',
            'recorded as the finding `scenario out of date`',
            'corrected in the same task when the unit settles its expectation',
            'is the ambiguity of the Handoff in Step 4',
        ]) {
            assert.ok(scenarioStep.includes(needle), `step 3.2 states: ${needle}`);
        }
        const order = [
            '3. **Execute**',
            '3.1. **Interface Implementation',
            '3.2. **Scenario Upkeep',
            '3.3. **Decision Review',
            '3.4. **Diff Review',
        ].map((s) => run.indexOf(s));
        assert.ok(
            order.every((at, i) => at !== -1 && (i === 0 || order[i - 1] < at)),
            'the steps run in order between Execute and Decision Review',
        );
        assert.ok(
            run.includes(
                '   - **Scenario and interface evidence**: a task that changed user-facing behaviour shows its scenarios updated (3.2); an interface task shows how it was looked at (3.1).',
            ),
            'the QA review asks for both',
        );
        for (const line of [
            '  ☐ Scenario upkeep:',
            '  ☐ Interface:',
        ]) {
            assert.ok(run.includes(line), `the checklist has: ${line}`);
        }
        assert.ok(
            !/\.magicspec\/engine\b/.test(run),
            'the shipped body names no workspace of this repository',
        );
    });

    test('the specification workflow has the interface designer write the interface statements — context first, one design system, the states and the accessibility statements — and the specification guide says the same', () => {
        const spec = readShipped('skills/magicspec/workflows/spec.md');
        const bullet = lineWith(spec, '- **Interface**');
        assert.ok(bullet, 'the first version has the interface bullet');
        for (const needle of [
            '`@role:ui-ux-designer` writes the interface statements of the units that show it',
            'The design context is gathered and cited first',
            'with none of them the unit says so and says where its choices come from',
            'one design-system document, written from `templates/design-system.md`',
            'never redefine a token of',
            'the normal state and the empty, loading, error, partial, disabled and long-content states that apply',
            'what the person can do in each',
            'contrast, keyboard operation and focus order, accessible names, reduced motion, the sizes or windows it must work at',
            'as verifiable statements',
            'A change of such a unit holds to the same.',
        ]) {
            assert.ok(bullet.includes(needle), `the interface bullet states: ${needle}`);
        }
        assert.ok(
            spec.indexOf('### First Version') < spec.indexOf(bullet) &&
                spec.indexOf(bullet) < spec.indexOf('### A Later Input'),
            'the bullet sits in the first version',
        );
        assert.ok(spec.includes('  ☐ Interface:'), 'the checklist has the line');
        assert.ok(
            !/\.magicspec\/engine\b/.test(spec),
            'the shipped body names no workspace of this repository',
        );

        const guide = readShipped('docs/spec.md');
        const section = guide.slice(
            guide.indexOf('### 5.5 Interface Specifications'),
            guide.indexOf('## 6. Safety & Integrity'),
        );
        assert.ok(
            section.length > 0 && guide.indexOf('### 5.5 Interface Specifications') !== -1,
            'the guide has the section',
        );
        for (const needle of [
            '**Context first**',
            '**One design system**',
            '**States**',
            '**Accessibility**',
            'skills/magicspec/templates/design-system.md',
            'never redefine a token',
        ]) {
            assert.ok(section.includes(needle), `the guide states: ${needle}`);
        }
    });

    test('the issue chooser holds the three forms and no duplicate feature form, and the pull request template asks for what, the engine folder and the checks with the AI notice (community.b2, community.b3)', () => {
        const repo = path.resolve(TESTS_DIR, '..');
        assert.deepStrictEqual(
            fs
                .readdirSync(path.join(repo, '.github', 'ISSUE_TEMPLATE'))
                .filter((name) => name !== 'config.yml')
                .sort(),
            [
                'agent-feedback.yml',
                'bug-report.yml',
                'change-proposal.yml',
            ],
            'a change is proposed through the change proposal form only',
        );
        const template = fs.readFileSync(
            path.join(repo, '.github', 'PULL_REQUEST_TEMPLATE.md'),
            'utf8',
        );
        const headings = [
            ...template.matchAll(/^## (.+)$/gm),
        ].map((m) => m[1]);
        assert.deepStrictEqual(headings, [
            'What and why',
            'Engine folder',
            'Checks',
        ]);
        const section = (name) => {
            const start = template.indexOf(`## ${name}`);
            const next = template.indexOf('\n## ', start + 3);
            return template.slice(start, next === -1 ? undefined : next);
        };
        assert.match(section('What and why'), /Fixes #/, 'the issue it resolves is linked');
        assert.match(
            section('Engine folder'),
            /update-engine-meta/,
            'an engine change carries its version event',
        );
        assert.match(section('Checks'), /node --test tests\/engine\.js/);
        assert.match(
            template,
            /<!-- An AI assistant reviews pull requests on behalf of the maintainers[^>]*-->\s*$/,
            'the AI notice closes the template as a comment',
        );
    });
};
