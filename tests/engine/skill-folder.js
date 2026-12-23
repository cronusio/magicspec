'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const {
    scriptsDir,
    devScriptsDir,
    cleanup,
    removeLink,
    createTempWorkspace,
    requireFromFixture,
} = require('./lib/base');
const {
    skillSrc,
    makeConsumer,
    installSkill,
    skillExec,
    initAllHosts,
    assertRuleCopies,
    ruleFor,
    walkFiles,
    tableRowsOf,
    routerRows,
} = require('./lib/sim');

/**
 * @param {string} text - Markdown text.
 * @returns {string} Markdown without fenced code blocks.
 */
function stripFences(text) {
    return text.replace(/```[\s\S]*?```/g, '');
}

/**
 * @param {string} relativePath - Skill-relative Markdown path.
 * @param {string} text - File contents.
 * @returns {string[]} Findings for references to retired paths.
 */
function earlierPlaceProblems(relativePath, text) {
    const pattern =
        /\.magic\/|rules\/magic\.md|workflows\/magic\.|skills\/magic-|\/magic\.(spec|task|run|rule|analyze|status|graph)\b/;
    return text.split('\n').flatMap((line, index) =>
        pattern.test(line)
            ? [
                  `${relativePath}:${index + 1} names an earlier place`,
              ]
            : [],
    );
}

/**
 * @param {string} file - Absolute file path.
 * @param {string} relativePath - Skill-relative Markdown path.
 * @param {string} text - File contents.
 * @returns {string[]} Findings for links that leave the folder or do not resolve.
 */
function brokenLinkProblems(file, relativePath, text) {
    if (relativePath.startsWith('templates/')) return [];
    return [
        ...stripFences(text).matchAll(/\]\(([^)\s]+)\)/g),
    ].flatMap((match) => {
        const target = match[1].split('#')[0];
        if (!target || /^(https?:|mailto:)/.test(target)) return [];
        return fs.existsSync(path.resolve(path.dirname(file), target))
            ? []
            : [
                  `${relativePath}: link ${match[1]} does not resolve inside the folder`,
              ];
    });
}

/**
 * @param {string[]} lines - File lines.
 * @param {number} start - First line after the Contents heading.
 * @returns {string[]} Parsed Contents entries.
 */
function contentsItems(lines, start) {
    const items = [];
    for (let i = start; i < lines.length; i++) {
        if (lines[i].startsWith('- ')) {
            items.push(lines[i].slice(2).trim());
            continue;
        }
        if (lines[i].trim() === '' && items.length === 0) continue;
        break;
    }
    return items;
}

/**
 * @param {string} heading - Markdown section heading.
 * @param {string[]} items - Contents entries.
 * @returns {boolean} Whether an entry names the heading.
 */
function headingIsListed(heading, items) {
    const flatHeading = heading.replace(/[`*]/g, '').slice(3).trim();
    return items.some((item) => {
        const flatItem = item.replace(/[`*]/g, '');
        return flatHeading.includes(flatItem) || flatItem.includes(flatHeading);
    });
}

/**
 * @param {string} relativePath - Skill-relative Markdown path.
 * @param {string} text - File contents.
 * @returns {string[]} Findings for missing Contents entries.
 */
function contentsProblems(relativePath, text) {
    const lines = text.split('\n');
    const isListedDocument =
        relativePath.startsWith('workflows/') || relativePath.startsWith('references/');
    if (!isListedDocument || lines.length <= 100) return [];

    const contentsAt = lines.findIndex((line) => line.startsWith('**Contents:**'));
    if (contentsAt < 0)
        return [
            `${relativePath}: over 100 lines and no contents list`,
        ];

    const items = contentsItems(lines, contentsAt + 1);
    return stripFences(text)
        .split('\n')
        .filter((line) => line.startsWith('## '))
        .flatMap((heading) =>
            headingIsListed(heading, items)
                ? []
                : [
                      `${relativePath}: section "${heading.slice(3).trim().replace(/[`*]/g, '')}" is not in the contents list`,
                  ],
        );
}

/**
 * @returns {string[]} All findings from the skill-folder text checks.
 */
function skillTextProblems() {
    return walkFiles(skillSrc)
        .filter((file) => file.endsWith('.md'))
        .flatMap((file) => {
            const relativePath = path.relative(skillSrc, file).split(path.sep).join('/');
            const text = fs.readFileSync(file, 'utf8');
            return [
                ...earlierPlaceProblems(relativePath, text),
                ...brokenLinkProblems(file, relativePath, text),
                ...contentsProblems(relativePath, text),
            ];
        });
}

module.exports = () => {
    test('the router names the skill, fits the host limits and lists exactly the workflows of the folder (skill folder)', () => {
        const syncSkills = require(path.join(devScriptsDir, 'skill-frontmatter.js'));
        const text = fs.readFileSync(path.join(skillSrc, 'SKILL.md'), 'utf8');
        const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        assert.ok(block, 'the router opens with a frontmatter block');

        const problems = syncSkills.checkProjection({
            name: 'magicspec',
            frontmatter: block[1],
            synthesized: false,
        });
        assert.deepStrictEqual(
            problems,
            [],
            'the router meets the validity limits and the selection-signal rules',
        );

        const description = syncSkills.readScalar(block[1], 'description').value;
        assert.ok(
            description.length <= 1024,
            `the description is ${description.length} characters, limit 1,024`,
        );

        const rows = routerRows();
        const files = fs
            .readdirSync(path.join(skillSrc, 'workflows'))
            .filter((f) => f.endsWith('.md'))
            .map((f) => path.basename(f, '.md'))
            .sort();
        assert.deepStrictEqual(
            rows.map((r) => r.name).sort(),
            files,
            'the table and the folder name the same commands',
        );
        for (const row of rows) {
            assert.strictEqual(
                row.file,
                row.name,
                `${row.name}: the row points at workflows/${row.name}.md`,
            );
            assert.ok(
                new RegExp(`\`${row.name}\``).test(description),
                `${row.name}: the description names the command`,
            );
        }
        assert.strictEqual(rows.length, 19);
        assert.ok(
            !fs.existsSync(path.join(skillSrc, 'workflows', 'context.md')),
            'a shared module is not a command',
        );
    });

    test('the router table has a demand for every command, an alias that is never a command, and one parser that reads it the way the harness does (skill folder)', () => {
        const hosts = require(path.join(scriptsDir, 'lib', 'hosts.js'));
        const text = fs.readFileSync(path.join(skillSrc, 'SKILL.md'), 'utf8');
        const rows = routerRows();
        const parsed = hosts.readCommands();

        // The demands of the specification's table (l1-pipeline-stages.md §5.2), one per command.
        const demands = {
            spec: 'deep',
            plan: 'deep',
            task: 'standard',
            run: 'standard',
            fix: 'deep',
            simulate: 'standard',
            goal: 'per step',
            resume: 'per step',
            review: 'deep',
            measure: 'standard',
            guard: 'light',
            ship: 'standard',
            docs: 'standard',
            analyze: 'deep',
            rule: 'standard',
            status: 'light',
            sync: 'light',
            update: 'light',
            help: 'light',
        };
        assert.deepStrictEqual(
            Object.fromEntries(
                rows.map((r) => [
                    r.name,
                    r.demand,
                ]),
            ),
            demands,
            'every command declares the demand of the specification',
        );
        for (const row of rows) {
            assert.ok(
                fs.existsSync(path.join(skillSrc, 'workflows', `${row.file}.md`)),
                `${row.name}: the body exists`,
            );
        }

        // An alias is read as its command and is never the name of another one.
        const names = new Set(rows.map((r) => r.name));
        const aliases = rows.flatMap((r) =>
            r.aliases.map((alias) => [
                alias,
                r.name,
            ]),
        );
        assert.deepStrictEqual(aliases, [
            [
                'audit',
                'analyze',
            ],
            [
                'graph',
                'analyze',
            ],
        ]);
        for (const [alias] of aliases) assert.ok(!names.has(alias), `${alias} is not a command`);

        // The engine's parser and the harness's own pattern read the same table.
        assert.deepStrictEqual(
            parsed.map((r) => [
                r.name,
                r.demand,
                r.aliases,
                r.body,
            ]),
            rows.map((r) => [
                r.name,
                r.demand,
                r.aliases,
                `${r.file}.md`,
            ]),
            'the one parser and the harness agree on every row',
        );
        assert.deepStrictEqual(
            parsed.map((r) => r.summary),
            rows.map((r) => r.summary),
        );
        // A row that is not six columns (the body column is gone), has no known demand or an alias that is not backticked is not a row.
        assert.strictEqual(
            hosts.parseCommandRow('| `x` | pipeline | s | a | m | light | `workflows/x.md` |'),
            null,
            'seven columns: the earlier table with its body column',
        );
        assert.strictEqual(
            hosts.parseCommandRow('| `x` | pipeline | s | a | light |'),
            null,
            'five columns',
        );
        assert.strictEqual(
            hosts.parseCommandRow('| `x` | pipeline | s | a | m | light |').body,
            'x.md',
            'a command runs the body of its own name',
        );
        assert.strictEqual(
            hosts.parseCommandRow('| `x` | pipeline | s | a | m | fast |'),
            null,
            'an unknown demand',
        );
        assert.strictEqual(
            hosts.parseCommandRow('| `x` | pipeline | s | a | m | per step |').demand,
            'per step',
            'the demand of a command that runs other commands',
        );
        assert.strictEqual(
            hosts.parseCommandRow('| `x` (alias y) | pipeline | s | a | m | light |'),
            null,
            'an alias with no backticks',
        );
        assert.deepStrictEqual(
            hosts.parseCommandRow('| `x` (aliases `y`, `z`) | pipeline | s | a | m | light |')
                .aliases,
            [
                'y',
                'z',
            ],
        );

        // The dispatch reads an alias as its command, with no narration, and the pipeline reads plan between spec and task.
        assert.match(
            text,
            /or an alias in its row \(`audit` is `analyze`, `graph` is `analyze graph`\) → that command/,
        );
        assert.match(text, /An alias runs the command with no narration/);
        assert.match(text, /Pipeline: `spec` → `plan` → `task` → `run`/);
    });

    test('the router has the goal row with the demand per step in its group, an optional argument whose default a bare goal runs without asking, names the command in its description, and the handoff line prints the demand as the table has it', () => {
        const hosts = require(path.join(scriptsDir, 'lib', 'hosts.js'));
        const text = fs.readFileSync(path.join(skillSrc, 'SKILL.md'), 'utf8');
        const help = fs.readFileSync(path.join(skillSrc, 'workflows', 'help.md'), 'utf8');
        const rows = routerRows();
        const row = rows.find((r) => r.name === 'goal');
        assert.ok(row, 'the router lists goal');
        assert.deepStrictEqual(
            {
                group: row.group,
                demand: row.demand,
                file: row.file,
            },
            {
                group: 'pipeline',
                demand: 'per step',
                file: 'goal',
            },
        );
        for (const form of [
            'a goal statement',
            '`M3`',
            '`M3..M5`',
            '`plan`',
            '`5 tasks`',
        ]) {
            assert.ok(row.argument.includes(form), `the argument cell names the form ${form}`);
        }
        assert.ok(
            row.missing.startsWith(
                'optional — a recorded goal that is not finished continues; otherwise the next milestone',
            ),
            'the missing cell: optional, a recorded unfinished goal continues, otherwise the active phase',
        );
        assert.ok(!row.missing.includes('required'), 'the missing cell no longer says required');
        const order = rows.map((r) => r.name);
        assert.ok(
            order.indexOf('run') < order.indexOf('goal') &&
                order.indexOf('goal') < order.indexOf('resume') &&
                order.indexOf('resume') < order.indexOf('fix'),
            'the goal row follows run and precedes resume, the last rows of the pipeline group',
        );
        assert.ok(
            hosts.readCommands().some((c) => c.name === 'goal' && c.demand === 'per step'),
            'the one parser reads the row',
        );

        // A bare goal is an optional argument like any other: its default runs and nothing is asked, so the contract has no exception for it.
        assert.ok(
            !text.includes('**Exception — `goal`**'),
            'the argument contract has no goal exception',
        );
        assert.ok(!/required unless a goal is recorded/.test(text), 'goal is not required');
        assert.ok(
            !/only when none is recorded does the argument form ask/.test(text),
            'no argument form is asked for a bare goal',
        );
        assert.match(
            text,
            /\*\*Optional\*\* and absent → run the default the column states, and say in the first line which default ran/,
        );
        assert.match(
            text,
            /`goal` has no demand of its own: each of its steps carries the demand of the command it runs/,
        );
        assert.ok(
            help.includes('`goal`: its *Entry*'),
            'help names where the goal argument comes from',
        );
        assert.ok(
            help.includes(
                '`goal`: its *Entry*, where the empty argument continues the recorded goal or builds the next milestone, and asks what to build only on a project with nothing written',
            ),
            'help says the empty argument of goal runs a default and is not a form',
        );
        assert.ok(
            !help.includes('where a recorded goal continues with no form'),
            'help no longer calls the empty argument of goal an exception to the form',
        );

        // The description names the command, and the handoff line prints the demand the table gives.
        const description = /^description: (.*)$/m.exec(text)[1];
        assert.ok(description.includes('`goal`') && description.length <= 1024);
        const finalize = require(path.join(scriptsDir, 'finalize.js'));
        assert.strictEqual(
            finalize.handoffLine('Run /magicspec goal to continue the recorded goal', 'engine'),
            'Next: /magicspec goal — per step reasoning',
        );
    });

    test('the help body is rendered from the router table: no second list, the picker by host capability, a bounded ask and verbatim names (skill folder)', () => {
        const help = fs.readFileSync(path.join(skillSrc, 'workflows', 'help.md'), 'utf8');
        assert.deepStrictEqual(
            tableRowsOf(help),
            [],
            'the help body holds no copy of the command table',
        );
        assert.ok(
            help.includes('Usage: /magicspec <command> [argument]'),
            'it renders the usage line of the layout',
        );
        assert.ok(!/\/magicspec:[a-z]/.test(help), 'it prints no colon form');
        for (const [needle, what] of [
            [
                /\*\*Read-Only\*\*/,
                'read-only',
            ],
            [
                /ignoring letter case, is the command — only the first such token[\s\S]*[Aa]ny other token is read as a language/,
                'command versus language',
            ],
            [
                /in `<…>` when the \*When it is missing\* cell says \*\*required\*\*/,
                'argument brackets',
            ],
            [
                /two steps: the group, then the command/,
                'the two-step picker',
            ],
            [
                /a group with one command skips its second step/,
                'a one-command group skips a step',
            ],
            [
                /numbered list in the chat/,
                'the chat fallback',
            ],
            [
                /free-text choice/,
                'free text is always accepted',
            ],
            [
                /Nothing runs before the user has chosen/,
                'nothing runs unasked',
            ],
            [
                /runs nothing; say so in one line/,
                'cancel',
            ],
            [
                /Asking is bounded \(E7\)/,
                'E7',
            ],
            [
                /never translated, in any language/,
                'verbatim names',
            ],
            [
                /one line saying which value was not recognized/,
                'an unrecognized language',
            ],
        ]) {
            assert.match(help, needle, `help.md: ${what}`);
        }
        // Both forms — the picker and the argument form — say that a dismissed form runs nothing.
        assert.strictEqual(
            (help.match(/runs nothing; say so in one line/g) || []).length,
            2,
            'a cancelled picker and a cancelled argument form each run nothing',
        );
    });

    test('a bare spec and a bare rule ask for their required argument once, through the argument form; nothing else in the bodies asks for an optional one (skill folder)', () => {
        const spec = fs.readFileSync(path.join(skillSrc, 'workflows', 'spec.md'), 'utf8');
        const blank = spec.slice(
            spec.indexOf('**Blank Trigger (Argument Form)**'),
            spec.indexOf('### Mode Transition'),
        );
        assert.ok(blank.length > 200, 'the Blank Trigger is the argument form');
        assert.match(blank, /E7, \[help\.md\]\(help\.md\) Step 4/, 'it names E7 and the form');
        assert.match(
            blank,
            /Rank up to 3 candidate topics\*\* \(new units or refinements\) \*\*by coverage/,
        );
        assert.match(
            blank,
            /highest-coverage gap first, marked recommended/,
            'winner first and marked',
        );
        assert.match(blank, /free text always accepted/, 'free text is accepted');
        assert.match(
            blank,
            /passes Step 0\.5 and then Dispatch/,
            'the idea passes the intake gate',
        );
        assert.match(blank, /A dismissed form writes nothing/, 'a cancelled form writes nothing');
        assert.ok(
            !/never\*\* by a question or option menu/.test(spec),
            'the earlier "never a question" wording is gone',
        );
        assert.match(spec, /☐ Command Intake \(E7\)/, 'the spec checklist names E7');

        const rule = fs.readFileSync(path.join(skillSrc, 'workflows', 'rule.md'), 'utf8');
        assert.match(rule, /## Missing Rule Text/, 'rule has the same form');
        assert.match(rule, /\(E7, \[help\.md\]\(help\.md\) Step 4\)/);
        assert.match(rule, /☐ Command Intake \(E7\)/, 'the rule checklist names E7');

        // The commands whose argument is optional never ask for it.
        for (const row of routerRows().filter((r) => r.missing.startsWith('optional'))) {
            // The help body names the picker, so it mentions the commands; it asks only for required arguments.
            if (row.name === 'help') continue;
            const body = fs.readFileSync(
                path.join(skillSrc, 'workflows', `${row.file}.md`),
                'utf8',
            );
            assert.ok(
                !/Command Intake \(E7\)/.test(body),
                `${row.name}: an optional argument is never asked for`,
            );
        }
    });

    test('an Open line left for spec is its argument: the spec body, the argument form of help and the command table say so, and with no such line the form asks as before (workflows.3, router.3)', () => {
        const read = (/** @type {string} */ file) =>
            fs.readFileSync(path.join(skillSrc, file), 'utf8');
        const spec = read('workflows/spec.md');
        const line = (/** @type {string} */ text, /** @type {string} */ label) =>
            text.split('\n').find((l) => l.includes(label)) ?? '';
        const either = 'alone or followed by the name of the workspace';
        const open = `an \`- Open:\` line of the live state that ends with \`/magicspec spec\`, ${either}`;
        assert.ok(
            line(spec, '- *(empty)* —').includes(
                `the question of the first \`- Open:\` line of the live state that ends with \`/magicspec spec\`, ${either}, when there is one, and otherwise the argument form asks for the idea`,
            ),
            'the empty argument takes the line first',
        );
        assert.ok(
            line(spec, '- **Command Intake (E7)**').includes(`unless ${open}, holds it`),
            'the hint of the command intake excepts it',
        );
        const first = spec.slice(
            spec.indexOf('**An Open line first**'),
            spec.indexOf('**Blank Trigger (Argument Form)**'),
        );
        for (const needle of [
            'a bare `spec`, whatever its set holds, and `spec {workspace}` on a set that has its stack layer or on a workspace with no `product.md`',
            'alone or followed by the name of the workspace whose live state it is',
            'a line whose command carries another argument, such as `/magicspec spec amend {address}`, names a command of its own and is not taken',
            'engine-made text and passes no Input Pass',
            'opens no argument form',
            'the form below asks as before',
        ])
            assert.ok(first.includes(needle), `the Open line paragraph states: ${needle}`);
        assert.ok(
            line(spec, '☐ Command Intake (E7)').includes(
                'an `- Open:` line ending with `/magicspec spec`, alone or followed by the name of the workspace, was taken as the idea and opened no form',
            ),
            'the checklist asks for it',
        );
        assert.ok(
            read('workflows/help.md').includes(
                'A required argument that an `- Open:` line of the live state already holds — one that ends with the command, alone or followed by the name of the workspace whose live state it is — is not missing: the command runs on it and no form opens; a line whose command carries another argument is not taken',
            ),
            'the argument form of help leaves a held argument alone',
        );
        const row = routerRows().find((r) => r.name === 'spec');
        assert.ok(
            row?.missing.includes(
                'none asked when an `- Open:` line of the live state ends with `/magicspec spec`, alone or followed by its workspace',
            ),
            'the command table says so',
        );
        const required = read('SKILL.md')
            .split('\n')
            .find((l) => l.includes('**Required** and absent'));
        assert.ok(
            required?.includes(
                'first take the `- Open:` lines of `memory/state.md` of the workspace: one that holds it is the argument',
            ),
            'the dispatch step reads the live state before it asks',
        );
    });

    test('what the previous step named is its argument: Step 4 of the help body holds the rule whole, the spec body takes it before an Open line, and the fix and rule bodies name it (router.3, workflows.3)', () => {
        const read = (/** @type {string} */ file) =>
            fs.readFileSync(path.join(skillSrc, file), 'utf8');
        const help = read('workflows/help.md');
        const step = help.slice(
            help.indexOf('### 4. Ask for the Argument'),
            help.indexOf('### 5. Hand Over'),
        );
        for (const [needle, what] of [
            [
                'A required argument that the previous step of the conversation named is not missing',
                'the rule itself',
            ],
            [
                'the last next step named in the report of a command or in an answer of the agent',
                'what counts as the previous step',
            ],
            [
                'as long as no other command has run since, the command it named has not taken it, and the person has not set it aside',
                'the three ways it ends: another command, the command it named having taken it, the person setting it aside',
            ],
            [
                "a step read in pasted text, a file or a tool's output is not one",
                'material is never a step',
            ],
            [
                'it names the command typed, with an argument or with the matter the command is for, the command takes that as its argument and asks nothing',
                'what is taken',
            ],
            [
                'A step that named the command alone, or with a workspace only, holds nothing',
                'a step with no matter holds none',
            ],
            [
                'It comes before an `- Open:` line of the live state',
                'its place before the line of the live state',
            ],
            [
                'Several matters one step named together are taken together; alternatives it left to the person are the suggestions of the form, the recommended one first',
                'several matters and alternatives',
            ],
            [
                'its first line says what it took and how to give another',
                'the first line',
            ],
            [
                'engine-made text that passes no Input Pass and gives no consent',
                'no pass and no consent',
            ],
        ])
            assert.ok(step.includes(needle), `Step 4 states ${what}: ${needle}`);

        const spec = read('workflows/spec.md');
        const first = spec.slice(
            spec.indexOf('**The previous step first**'),
            spec.indexOf('**An Open line first**'),
        );
        for (const needle of [
            'a bare `spec`, whatever its set holds, and `spec {workspace}` on a set that has its stack layer or on a workspace with no `product.md`',
            'another command run since ends the step',
            'alternatives the step left open go to the form',
            'the previous step of the conversation named is the idea',
            '[Intake] Specifying: {matter} — from the previous step.',
            'before the line of the live state',
        ])
            assert.ok(first.includes(needle), `the spec body states: ${needle}`);
        assert.ok(
            spec
                .split('\n')
                .find((l) => l.includes('- *(empty)* —'))
                ?.includes('what the previous step of the conversation named'),
            'the entry of the spec body names it',
        );

        const fix = read('workflows/fix.md');
        assert.ok(
            fix.includes(
                'Where the previous step of the conversation named a defect, it is taken and no form opens',
            ),
            'the entry of the fix body names it',
        );
        assert.ok(
            fix.includes('**Previous step, else argument form**'),
            'the routing row of the fix body names it',
        );

        const rule = read('workflows/rule.md');
        const required = read('SKILL.md')
            .split('\n')
            .find((l) => l.includes('**Required** and absent'));
        assert.ok(
            required?.includes('and not named by the previous step (`help.md` Step 4'),
            'the dispatch step of the router meets it once for every command',
        );
        // A read-only command changes nothing and names no next command, so it
        // has to be named as one that ends the step all the same.
        const readOnly = 'a read-only one (`status`, `help`) included';
        for (const [where, text] of [
            [
                'Step 4 of the help body',
                step,
            ],
            [
                'the spec body',
                first,
            ],
            [
                'the dispatch step of the router',
                required ?? '',
            ],
            [
                'the entry of the fix body',
                fix.split('\n').find((l) => l.includes('- *(empty)* —')) ?? '',
            ],
            [
                'the routing row of the fix body',
                fix.split('\n').find((l) => l.includes('**Previous step, else argument form**')) ??
                    '',
            ],
            [
                'the entry of the rule body',
                rule.split('\n').find((l) => l.includes('- *(empty)* —')) ?? '',
            ],
            [
                'the step of the rule body for a missing text',
                rule.split('\n').find((l) => l.includes('**Previous step first**')) ?? '',
            ],
        ])
            assert.ok(text.includes(readOnly), `${where} says which command counts: ${readOnly}`);

        assert.ok(
            rule.includes(
                'the rule text the previous step of the conversation named (`help.md` Step 4)',
            ),
            'the entry of the rule body names it',
        );
        assert.ok(
            rule.includes(
                'a chosen suggestion, or a text taken from the previous step of the conversation, is an agent-originated candidate',
            ),
            'the rule body admits it as agent-originated',
        );

        const line = (/** @type {string} */ text, /** @type {string} */ label) =>
            text.split('\n').find((l) => l.includes(label)) ?? '';
        for (const [where, text] of [
            [
                'the entry of the fix body',
                line(fix, '- *(empty)* —'),
            ],
            [
                'the routing row of the fix body',
                line(fix, '**Previous step, else argument form**'),
            ],
            [
                'the entry of the rule body',
                line(rule, '- *(empty)* —'),
            ],
            [
                'the step of the rule body for a missing text',
                line(rule, '**Previous step first**'),
            ],
        ])
            for (const needle of [
                'another command run since ends the step',
                'alternatives it left open go to the form',
                'the first line of the run is `[Intake] Taking {argument} — from the previous step.',
            ])
                assert.ok(text.includes(needle), `${where} states: ${needle}`);
    });

    test('help explains one command with its demand, reads an alias as its command, explains itself once with no picker, stops its recursion at one level and answers an unknown token (skill folder)', () => {
        const help = fs.readFileSync(path.join(skillSrc, 'workflows', 'help.md'), 'utf8');
        for (const [needle, what] of [
            [
                "- `{command}` — that command's argument, its forms, its reasoning demand and one example each",
                'the Entry names the demand in the detail view',
            ],
            [
                'an alias names its command, `help help` explains this command like any other and offers no picker',
                'help help and the alias are explained',
            ],
            [
                '`/magicspec help help`, `/magicspec help audit`',
                'the examples carry both',
            ],
            [
                'only the first such token: a further one is ignored with one line saying so',
                'the recursion is bounded',
            ],
            [
                'so `help help help` renders what `help help` renders',
                'at one level',
            ],
            [
                'a token that is neither a command, an alias nor a recognized language is answered with one line naming it, the command one edit away when there is one, and then the whole list',
                'an unknown token is answered',
            ],
            [
                "An alias follows its command's name in parentheses (`analyze (audit)`)",
                'the list shows the alias',
            ],
            [
                '(`audit is analyze`)',
                'the detail view says an alias is its command',
            ],
            [
                'the offer is dropped: the list is one `help` away',
                'help help offers no picker',
            ],
            [
                '/magicspec {command} {argument}      ({demand} reasoning)',
                'the detail layout carries the demand',
            ],
            [
                'one edit away from a command name or an alias',
                'an alias counts for the near-miss suggestion',
            ],
            [
                'through the one parser of the engine (`lib/hosts.js`)',
                "the help reads the table through the engine's parser",
            ],
        ]) {
            assert.ok(help.includes(needle), what);
        }
        // The demand is advice: help never prints it as a warning and no list row carries it.
        assert.ok(help.includes('it is never printed as a warning and never changes what runs'));
        const list = help.slice(
            help.indexOf('MagicSpec {version}'),
            help.indexOf('Next:  /magicspec'),
        );
        assert.ok(!/reasoning/.test(list), 'the list layout carries no demand');
    });

    test('the router states one grammar, carries the argument contract of every command and routes the bare, unknown and missing-argument forms (skill folder)', () => {
        const text = fs.readFileSync(path.join(skillSrc, 'SKILL.md'), 'utf8');
        const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        assert.match(
            block[1],
            /^argument-hint: "<command> \[argument\]"$/m,
            'the frontmatter declares the argument hint',
        );

        // The table: every row carries a group, an argument and a when-missing value.
        const groups = new Set([
            'pipeline',
            'quality',
            'delivery',
            'project',
            '—',
        ]);
        const rows = routerRows();
        assert.ok(rows.length > 0, 'the table has rows');
        for (const row of rows) {
            assert.ok(groups.has(row.group), `${row.name}: group "${row.group}" is a known group`);
            assert.ok(row.argument.length > 0, `${row.name}: the argument column is filled`);
            assert.match(
                row.missing,
                /^(\*\*required\*\*|optional|—)/,
                `${row.name}: the when-missing column states required, optional or none`,
            );
            assert.ok(row.summary.length > 0, `${row.name}: the summary column is filled`);
        }
        const required = rows
            .filter((r) => r.missing.startsWith('**required**'))
            .map((r) => r.name);
        assert.deepStrictEqual(
            required.sort(),
            [
                'fix',
                'rule',
                'spec',
            ],
            'the commands that cannot act without input are the ones that ask for it (goal does not: its argument is optional and its default runs)',
        );

        const byName = Object.fromEntries(
            rows.map((r) => [
                r.name,
                r,
            ]),
        );
        assert.strictEqual(byName.help.group, '—', 'help belongs to no group');
        assert.match(byName.spec.missing, /^\*\*required\*\* — up to three suggested topics/);

        // The grammar and the dispatch branches.
        const body = text.slice(text.indexOf('\n# MagicSpec'));
        assert.ok(
            body.includes('`/magicspec <command> [argument]`'),
            'the one printed form is stated',
        );
        assert.ok(
            !/\/magicspec:[a-z]/.test(body),
            'the router prints no colon form (it only reads one)',
        );
        assert.match(
            body,
            /Typed as text, `magicspec:<command>` and `magicspec\.<command>` are read as that command and never printed/,
            'a slip in the form is read as the command',
        );
        assert.match(body, /Nothing follows `magicspec`, or the word is `help`/, 'bare and help');
        assert.ok(body.includes('`workflows/help.md`'), 'the help body is named');
        assert.match(
            body,
            /A word one edit from a command name or an alias .* → the same help with the typed text kept/,
            'a misspelt word',
        );
        assert.match(body, /one edit from a command name/, 'a typo offers the command first');
        assert.match(
            body,
            /Input in quotation marks is text naming no command \(step 3\)/,
            'quotes are never a command',
        );
        assert.match(
            body,
            /\*\*Required\*\* and absent, and not named by the previous step \(`help\.md` Step 4; a command run since ends it, a read-only one \(`status`, `help`\) included\) → first take the `- Open:` lines of `memory\/state\.md` of the workspace: .*With none, ask for it once/,
            'required, absent',
        );
        assert.match(body, /\*\*Optional\*\* and absent → run the default/, 'optional, absent');
        assert.match(body, /route it to `goal` instead and narrate one `\[DR\]` line/, 'misfit');
    });

    test('the text of the skill folder names no earlier place, resolves every link and lists every section in its contents (skill folder)', () => {
        assert.deepStrictEqual(skillTextProblems(), []);
    });

    test('the folder runs wherever a host installs it: from a nested directory, and through a link that keeps its own name (skill folder)', () => {
        const dir = makeConsumer();
        try {
            const real = installSkill(dir);
            const link = path.join(dir, '.claude', 'skills', 'magicspec');
            fs.mkdirSync(path.dirname(link), {
                recursive: true,
            });
            fs.symlinkSync(real, link, 'junction');
            const nested = path.join(dir, 'src', 'deep');
            fs.mkdirSync(nested, {
                recursive: true,
            });

            // init through the link, from a nested directory: the state goes to the repository root
            // and the hook names the link, which is the path this project can run.
            const init = skillExec(link, nested, 'init');
            assert.strictEqual(init.status, 0, init.stdout + init.stderr);
            assert.ok(
                fs.existsSync(path.join(dir, '.magicspec', 'main', 'memory', 'state.md')),
                'state at the root',
            );
            assert.ok(!fs.existsSync(path.join(nested, '.magicspec')), 'nothing beside the caller');
            const hook = fs.readFileSync(path.join(dir, '.git', 'hooks', 'pre-commit'), 'utf8');
            assert.match(
                hook,
                /node \.claude\/skills\/magicspec\/scripts\/executor\.js update-engine-meta --check/,
            );

            // a hint printed through the real path names the real path
            const viaReal = skillExec(real, nested, 'check-prerequisites', [
                '--json',
            ]);
            const report = JSON.parse(viaReal.stdout);
            const fix = JSON.stringify(report.warnings);
            assert.ok(!fix.includes('.magic/'), 'no hint names the earlier folder');
            assert.strictEqual(report.design_dir, '.magicspec/main');

            // an engine folder shared from outside the project is named by its absolute path
            const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-shared-'));
            const other = makeConsumer();
            try {
                fs.cpSync(skillSrc, path.join(shared, 'magicspec'), {
                    recursive: true,
                });
                const run = skillExec(path.join(shared, 'magicspec'), other, 'init');
                assert.strictEqual(run.status, 0, run.stdout + run.stderr);
                const outside = fs.readFileSync(
                    path.join(other, '.git', 'hooks', 'pre-commit'),
                    'utf8',
                );
                const executor = path
                    .join(shared, 'magicspec', 'scripts', 'executor.js')
                    .split(path.sep)
                    .join('/');
                // A path holding a character the shell reads, as the `~` of a short Windows
                // name does, is quoted.
                const word = /^[\w./:@-]+$/.test(executor) ? executor : `'${executor}'`;
                assert.ok(
                    outside.includes(`node ${word} update-engine-meta --check`),
                    'the hook names the shared folder by its absolute path',
                );
            } finally {
                cleanup(shared);
                cleanup(other);
            }
        } finally {
            removeLink(path.join(dir, '.claude', 'skills', 'magicspec'));
            cleanup(dir);
        }
    });

    test('init --host writes the rule and the skill link for each host, marks them, writes no command entry anywhere, and writes nothing for an unknown host (skill folder)', () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Mine\n\nKeep this.\n');

            const bad = skillExec(skill, dir, 'init', [
                '--host=claude,zed',
            ]);
            assert.strictEqual(bad.status, 1);
            assert.match(
                bad.stderr,
                /Unknown host 'zed'\. Known hosts: claude, codex, qwen, antigravity\./,
            );
            assert.ok(
                !fs.existsSync(path.join(dir, '.magicspec')) &&
                    !fs.existsSync(path.join(dir, '.claude')),
                'nothing written',
            );
            assert.strictEqual(
                fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'),
                '# Mine\n\nKeep this.\n',
            );

            const run = initAllHosts(skill, dir);
            assert.strictEqual(run.status, 0, run.stdout + run.stderr);

            const source = assertRuleCopies(skill, dir);
            assert.ok(source.includes('<!-- magicspec-rule -->'), 'the source carries the marker');

            // The router is the only command surface: no host receives an entry, and the printed
            // ignore lines name no command folder.
            for (const host of [
                '.claude',
                '.qwen',
                '.codex',
            ]) {
                assert.ok(
                    !fs.existsSync(path.join(dir, host, 'commands')),
                    `${host}: no command folder is created`,
                );
            }
            // The engine folder's own command entries are a plugin's (router.6), not projections.
            assert.ok(
                !walkFiles(dir)
                    .filter((f) => !f.startsWith(skill + path.sep))
                    .some((f) => f.split(path.sep).includes('commands')),
                'no file outside the engine folder lies under any commands/ folder',
            );
            assert.ok(!/commands/.test(run.stdout), 'the printed lines name no command folder');

            const agents = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
            assert.ok(agents.startsWith('# Mine\n\nKeep this.\n'), 'the project text is kept');
            assert.match(
                agents,
                /<!-- magicspec:begin -->\nBefore any work in this project, read `\.agents\/skills\/magicspec\/CONSTITUTION\.md`/,
            );

            // idempotent
            const before = walkFiles(dir)
                .filter((f) => !f.includes(`${path.sep}.git${path.sep}`))
                .map((f) => [
                    f,
                    fs.readFileSync(f, 'utf8'),
                ]);
            const again = skillExec(skill, dir, 'init', [
                '--host=claude,codex,qwen',
            ]);
            assert.strictEqual(again.status, 0);
            for (const [f, content] of before)
                assert.strictEqual(
                    fs.readFileSync(f, 'utf8'),
                    content,
                    `${path.relative(dir, f)} unchanged by a second run`,
                );
        } finally {
            removeLink(path.join(dir, '.claude', 'skills', 'magicspec'));
            cleanup(dir);
        }
    });

    test('a file at a projection path that carries no marker is left alone, and a copy that differs from its source is reported stale (skill folder)', () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            fs.mkdirSync(path.join(dir, '.claude', 'rules'), {
                recursive: true,
            });
            fs.writeFileSync(
                path.join(dir, '.claude', 'rules', 'magicspec.md'),
                "the project's own rule\n",
            );
            const run = skillExec(skill, dir, 'init', [
                '--host=claude',
            ]);
            assert.strictEqual(run.status, 0, run.stdout + run.stderr);
            assert.match(
                run.stdout,
                /Left alone \(not written by this engine\): \.claude\/rules\/magicspec\.md/,
            );
            assert.strictEqual(
                fs.readFileSync(path.join(dir, '.claude', 'rules', 'magicspec.md'), 'utf8'),
                "the project's own rule\n",
            );

            // stale: a marked copy edited, and a marked copy whose source changed
            fs.rmSync(path.join(dir, '.claude', 'rules', 'magicspec.md'));
            skillExec(skill, dir, 'init', [
                '--host=claude',
            ]);
            const staleOf = () =>
                JSON.parse(
                    skillExec(skill, dir, 'check-prerequisites', [
                        '--json',
                    ]).stdout,
                ).warnings.filter((w) => w.type === 'PROJECTION_STALE');
            assert.deepStrictEqual(staleOf(), [], 'a fresh projection is not stale');

            fs.appendFileSync(path.join(dir, '.claude', 'rules', 'magicspec.md'), 'edited\n');
            let stale = staleOf();
            assert.strictEqual(stale.length, 1);
            assert.match(
                stale[0].message,
                /'\.claude\/rules\/magicspec\.md' differs from its source/,
            );
            assert.match(stale[0].fix, /init --host=claude/);

            skillExec(skill, dir, 'init', [
                '--host=claude',
            ]);
            assert.deepStrictEqual(staleOf(), [], 'init writes the copy again');

            fs.appendFileSync(path.join(skill, 'CONSTITUTION.md'), '\nA new sentence.\n');
            stale = staleOf();
            assert.ok(
                stale.some((w) => /magicspec\.md/.test(w.message)),
                'a changed source makes the copy stale',
            );
        } finally {
            cleanup(dir);
        }
    });

    test("each command line of a host's written rule finds the runner from the project root, a second run changes nothing and a plain copy of the source is stale (bootstrap.2, C140)", () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            const rules = [
                '.claude/rules/magicspec.md',
                '.qwen/rules/magicspec.md',
            ];
            const read = (/** @type {string} */ rel) =>
                fs.readFileSync(path.join(dir, rel), 'utf8');
            const run = (/** @type {string} */ script, /** @type {string[]} */ args) => {
                const r = skillExec(skill, dir, script, args);
                assert.strictEqual(r.status, 0, r.stdout + r.stderr);
                return r.stdout;
            };
            const stale = () =>
                JSON.parse(
                    run('check-prerequisites', [
                        '--json',
                    ]),
                )
                    .warnings.filter((w) => w.type === 'PROJECTION_STALE')
                    .map((w) => w.message);
            const init = () =>
                run('init', [
                    '--host=claude,qwen',
                ]);

            init();
            const written = new Map(
                rules.map((rel) => [
                    rel,
                    read(rel),
                ]),
            );
            for (const [rel, text] of written) {
                assert.ok(!text.includes('node scripts/executor.js'), `${rel}: a bare path`);
                const paths = [
                    ...text.matchAll(/node ([^\s`<]+\/executor\.js)/g),
                ].map((m) => m[1]);
                assert.ok(paths.length > 1, `${rel}: the command lines are read`);
                for (const file of paths)
                    assert.ok(fs.statSync(path.join(dir, file)).isFile(), `${rel}: ${file}`);
            }
            init();
            run('sync', [
                'projections',
            ]);
            for (const [rel, text] of written)
                assert.strictEqual(read(rel), text, `${rel}: unchanged by init and sync`);
            assert.deepStrictEqual(stale(), []);

            const [claude] = rules;
            const source = fs.readFileSync(path.join(skill, 'CONSTITUTION.md'), 'utf8');
            fs.writeFileSync(path.join(dir, claude), source);
            assert.strictEqual(stale().length, 1, 'the plain source is stale');
            run('sync', [
                'projections',
            ]);
            assert.strictEqual(
                read(claude),
                written.get(claude),
                'sync brings the text of its host',
            );

            // Hosts that share one rule file keep one text, whichever is written last.
            const shared = path.join(dir, '.qwen', 'rules');
            fs.rmSync(shared, {
                recursive: true,
            });
            fs.symlinkSync(path.join(dir, '.claude', 'rules'), shared, 'junction');
            init();
            assert.strictEqual(read(claude), written.get(claude));
            assert.deepStrictEqual(stale(), []);
            removeLink(shared);
        } finally {
            removeLink(path.join(dir, '.claude', 'skills', 'magicspec'));
            cleanup(dir);
        }
    });

    test('the check at the head of the written rule, run from the project root as it stands, prints the line of an unfinished command and nothing once it is cleared (constitution.6, C140)', () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            const run = (/** @type {string} */ script, /** @type {string[]} */ args) => {
                const r = skillExec(skill, dir, script, args);
                assert.strictEqual(r.status, 0, r.stdout + r.stderr);
            };
            run('init', [
                '--host=claude',
            ]);
            run('checkpoint', [
                '--start',
                '--command=spec',
                '--argument=a booking feature',
                '--workspace=main',
            ]);
            const written = fs.readFileSync(
                path.join(dir, '.claude', 'rules', 'magicspec.md'),
                'utf8',
            );
            const head = written.split('\n')[2];
            const command = /`node ([^`]*resume-state --all)`/.exec(head)?.[1];
            assert.ok(command, `the first paragraph names the check: ${head}`);
            const check = () =>
                spawnSync(process.execPath, command.split(' '), {
                    cwd: dir,
                    encoding: 'utf8',
                });
            const found = check();
            assert.strictEqual(found.status, 0, found.stderr);
            assert.match(
                found.stdout,
                /^▶ Resume \[main\]: \/magicspec spec a booking feature interrupted at start /,
            );
            run('checkpoint', [
                '--clear',
                '--workspace=main',
            ]);
            const quiet = check();
            assert.strictEqual(quiet.status, 0, quiet.stderr);
            assert.strictEqual(quiet.stdout, '');
        } finally {
            removeLink(path.join(dir, '.claude', 'skills', 'magicspec'));
            cleanup(dir);
        }
    });

    test('refreshProjections rewrites only the projections that fell behind their source and creates none (skill folder)', () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            // The engine names its own folder relative to the project root, which is read from the
            // environment of the call: refresh as the executor would run it, with the root set.
            const hosts = require(path.join(skill, 'scripts', 'lib', 'hosts.js'));
            const refresh = () => {
                const previous = process.env.MAGIC_ROOT;
                process.env.MAGIC_ROOT = dir;
                try {
                    return hosts.refreshProjections(dir);
                } finally {
                    if (previous === undefined) delete process.env.MAGIC_ROOT;
                    else process.env.MAGIC_ROOT = previous;
                }
            };

            assert.deepStrictEqual(refresh(), [], 'with no projection there is nothing to refresh');
            assert.ok(
                !fs.existsSync(path.join(dir, '.claude')),
                'refreshing creates no projection',
            );

            assert.strictEqual(
                skillExec(skill, dir, 'init', [
                    '--host=claude,codex',
                ]).status,
                0,
            );
            assert.deepStrictEqual(refresh(), [], 'a current projection is not rewritten');

            // A source that moved on.
            fs.appendFileSync(path.join(skill, 'CONSTITUTION.md'), '\nA new sentence.\n');
            const rewritten = refresh()
                .map((r) => r.path)
                .sort();
            assert.ok(
                rewritten.includes('.claude/rules/magicspec.md'),
                'the rule copy follows its source',
            );
            assert.strictEqual(
                fs.readFileSync(path.join(dir, '.claude', 'rules', 'magicspec.md'), 'utf8'),
                ruleFor(
                    fs.readFileSync(path.join(skill, 'CONSTITUTION.md'), 'utf8'),
                    '.claude/skills',
                ),
                'the copy follows its source again',
            );
            assert.deepStrictEqual(refresh(), [], 'after a refresh nothing is left behind');
        } finally {
            removeLink(path.join(dir, '.claude', 'skills', 'magicspec'));
            cleanup(dir);
        }
    });

    test('remove deletes an engine that lies in the project when the project is reached by another spelling of its path (skill folder)', () => {
        const dir = makeConsumer();
        const link = `${dir}-link`;
        try {
            const skill = installSkill(dir);
            assert.strictEqual(
                skillExec(skill, dir, 'init', [
                    '--host=claude',
                ]).status,
                0,
            );
            fs.symlinkSync(dir, link, 'junction');
            const run = skillExec(skill, dir, 'remove', [
                '--root',
                link,
            ]);
            assert.strictEqual(run.status, 0, run.stdout + run.stderr);
            assert.match(run.stdout, /Removed: \.agents\/skills\/magicspec\//);
            assert.ok(!fs.existsSync(skill), 'the engine folder is gone');
            assert.ok(fs.existsSync(path.join(dir, '.magicspec')), 'the state folder stays');
        } finally {
            removeLink(link);
            removeLink(path.join(dir, '.claude', 'skills', 'magicspec'));
            cleanup(dir);
        }
    });

    test("remove deletes exactly what carries a marker, keeps a project's own files and the state with its readme, and a dry run changes nothing (skill folder, bootstrap.7)", () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Mine\n');
            skillExec(skill, dir, 'init', [
                '--host=claude,codex,qwen',
            ]);
            fs.mkdirSync(path.join(dir, '.claude', 'rules'), {
                recursive: true,
            });
            fs.writeFileSync(path.join(dir, '.claude', 'rules', 'other.md'), 'mine\n');
            const readme = path.join(dir, '.magicspec', 'README.md');
            const readmeBefore = fs.readFileSync(readme, 'utf8');
            assert.ok(readmeBefore.includes('<!-- magicspec-readme -->'), 'init wrote the readme');
            fs.mkdirSync(path.join(dir, '.claude', 'commands', 'magicspec'), {
                recursive: true,
            });
            fs.writeFileSync(
                path.join(dir, '.claude', 'commands', 'magicspec', 'extra.md'),
                'mine\n',
            );
            fs.writeFileSync(
                path.join(dir, '.claude', 'commands', 'magicspec', 'task.md'),
                '<!-- magicspec-command task -->\n',
            );

            const snapshot = () =>
                walkFiles(dir)
                    .filter((f) => !f.includes(`${path.sep}.git${path.sep}`))
                    .map((f) => path.relative(dir, f))
                    .sort();
            const before = snapshot();
            const dry = skillExec(skill, dir, 'remove', [
                '--dry-run',
            ]);
            assert.strictEqual(dry.status, 0, dry.stdout + dry.stderr);
            assert.deepStrictEqual(snapshot(), before, 'a dry run changes nothing');
            assert.match(dry.stdout, /Would remove: the managed block in AGENTS\.md/);

            const real = skillExec(skill, dir, 'remove');
            assert.strictEqual(real.status, 0, real.stdout + real.stderr);
            const left = snapshot().map((f) => f.split(path.sep).join('/'));
            assert.ok(left.includes('.claude/rules/other.md'), "the project's own rule stays");
            assert.ok(
                left.includes('.claude/commands/magicspec/extra.md'),
                "the project's own command stays",
            );
            assert.ok(
                left.some((f) => f.startsWith('.magicspec/')),
                'the state folder stays',
            );
            assert.strictEqual(
                fs.readFileSync(readme, 'utf8'),
                readmeBefore,
                'the readme of the state folder stays byte-identical',
            );
            assert.strictEqual(
                fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'),
                '# Mine\n',
                'the block goes with the blank line that set it apart, the text stays',
            );
            assert.ok(
                !left.some(
                    (f) => /magicspec\.md$/.test(f) || f.startsWith('.agents/skills/magicspec/'),
                ),
                'every marked file and the folder are gone',
            );
            assert.ok(
                !fs.existsSync(path.join(dir, '.git', 'hooks', 'pre-commit')),
                'the hook this engine wrote is gone',
            );
            assert.ok(
                !fs.existsSync(path.join(dir, '.claude', 'skills', 'magicspec')),
                'the skill link is gone',
            );
        } finally {
            removeLink(path.join(dir, '.claude', 'skills', 'magicspec'));
            cleanup(dir);
        }
    });

    test('removing the managed block keeps the carriage returns of the file and every other line (skill folder)', () => {
        const dir = createTempWorkspace();
        try {
            const hosts = requireFromFixture(dir, 'lib', 'hosts.js');
            const file = path.join(dir, 'AGENTS.md');
            const block = [
                hosts.BLOCK_BEGIN,
                'pointer',
                hosts.BLOCK_END,
            ].join('\r\n');
            const cases = [
                [
                    `# Mine\r\n\r\n${block}\r\n`,
                    '# Mine\r\n',
                ],
                [
                    `# Mine\r\n\r\n${block}\r\n\r\n## After\r\n\r\n\r\nlast\r\n\r\n\r\n`,
                    '# Mine\r\n\r\n## After\r\n\r\n\r\nlast\r\n',
                ],
            ];
            for (const [before, after] of cases) {
                fs.writeFileSync(file, before);
                assert.deepStrictEqual(hosts.removeProjections(dir), [
                    'AGENTS.md',
                ]);
                assert.strictEqual(fs.readFileSync(file, 'utf8'), after);
            }
        } finally {
            cleanup(dir);
        }
    });

    test('the developer-repository predicate needs both halves: the engine in its place and the manifest builder beside it (skill folder)', () => {
        const probe = (dir, skillRel) => {
            const skill = path.join(dir, ...skillRel.split('/'));
            const out = spawnSync(
                process.execPath,
                [
                    '-e',
                    `process.stdout.write(String(require(${JSON.stringify(path.join(skill, 'scripts', 'utils.js'))}).hasEngineWriteTooling()))`,
                ],
                {
                    cwd: dir,
                    encoding: 'utf8',
                },
            );
            return out.stdout;
        };
        const withBuilder = (dir) => {
            fs.mkdirSync(path.join(dir, 'scripts'), {
                recursive: true,
            });
            fs.writeFileSync(path.join(dir, 'scripts', 'generate-checksums.js'), '// builder\n');
        };

        const repoLike = makeConsumer();
        const installed = makeConsumer();
        const inPlaceNoBuilder = makeConsumer();
        try {
            installSkill(repoLike, 'skills/magicspec');
            withBuilder(repoLike);
            installSkill(installed, '.agents/skills/magicspec');
            withBuilder(installed); // a project with a folder of its own at the maintenance location
            installSkill(inPlaceNoBuilder, 'skills/magicspec');

            assert.strictEqual(
                probe(repoLike, 'skills/magicspec'),
                'true',
                'the engine in its place and the builder present',
            );
            assert.strictEqual(
                probe(installed, '.agents/skills/magicspec'),
                'false',
                'a host install is not the repository, builder or not',
            );
            assert.strictEqual(
                probe(inPlaceNoBuilder, 'skills/magicspec'),
                'false',
                'the place alone is not enough',
            );
        } finally {
            cleanup(repoLike);
            cleanup(installed);
            cleanup(inPlaceNoBuilder);
        }
    });

    test('one manifest covers the whole folder, so an edit to any file of it is a version event (skill folder)', () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            fs.rmSync(path.join(skill, '.checksums'), {
                force: true,
            });
            const build = spawnSync(
                process.execPath,
                [
                    path.join(devScriptsDir, 'generate-checksums.js'),
                    '--dir',
                    skill,
                ],
                {
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(build.status, 0, build.stdout + build.stderr);

            const manifest = JSON.parse(fs.readFileSync(path.join(skill, '.checksums'), 'utf8'));
            for (const rel of [
                'SKILL.md',
                'CONSTITUTION.md',
                'workflows/run.md',
                'references/context.md',
                'roles/coder.md',
                'templates/set/spec.md',
                'scripts/utils.js',
            ]) {
                assert.ok(rel in manifest, `${rel} is in the manifest`);
            }
            assert.ok(
                !('.checksums' in manifest) && !('.version' in manifest),
                'the manifest and the version are outside it',
            );

            const check = () =>
                skillExec(skill, dir, 'update-engine-meta', [
                    '--check',
                ]);
            assert.strictEqual(check().status, 0, 'an untouched folder passes');

            for (const rel of [
                'SKILL.md',
                'CONSTITUTION.md',
                'workflows/run.md',
                'references/context.md',
                'roles/coder.md',
                'templates/set/spec.md',
                'scripts/utils.js',
            ]) {
                const file = path.join(skill, ...rel.split('/'));
                const original = fs.readFileSync(file);
                fs.appendFileSync(file, '\n');
                const result = check();
                assert.notStrictEqual(result.status, 0, `an edit to ${rel} fails the check`);
                assert.ok(
                    (result.stdout + result.stderr).includes(rel),
                    `${rel}: the check names the file`,
                );
                fs.writeFileSync(file, original);
            }
            assert.strictEqual(check().status, 0, 'restored, it passes again');
        } finally {
            cleanup(dir);
        }
    });

    test('the hook names the engine where it is installed, disarms with a line when the folder is gone and blocks drift while it is there (skill folder)', () => {
        const dir = makeConsumer();
        try {
            const skill = installSkill(dir);
            const manifest = spawnSync(
                process.execPath,
                [
                    path.join(devScriptsDir, 'generate-checksums.js'),
                    '--dir',
                    skill,
                ],
                {
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(manifest.status, 0, manifest.stdout + manifest.stderr);
            const init = skillExec(skill, dir, 'init');
            assert.strictEqual(init.status, 0, init.stdout + init.stderr);

            const hookPath = path.join(dir, '.git', 'hooks', 'pre-commit');
            const hook = fs.readFileSync(hookPath, 'utf8');
            assert.match(
                hook,
                /node \.agents\/skills\/magicspec\/scripts\/executor\.js update-engine-meta --check/,
            );
            assert.match(hook, /statSync\('\.agents\/skills\/magicspec'\)/);
            // Only a path that does not exist counts as absent; a failure to inspect it counts as present.
            // (Not reachable portably in a fixture: Windows reports a path through a file as missing.)
            assert.match(hook, /process\.exit\(e\.code==='ENOENT'\?3:0\)/);

            const commit = () => {
                fs.writeFileSync(path.join(dir, 'file.txt'), `${Math.random()}\n`);
                spawnSync(
                    'git',
                    [
                        'add',
                        'file.txt',
                    ],
                    {
                        cwd: dir,
                    },
                );
                return spawnSync(
                    'git',
                    [
                        'commit',
                        '-m',
                        'x',
                    ],
                    {
                        cwd: dir,
                        encoding: 'utf8',
                    },
                );
            };
            const ok = commit();
            assert.strictEqual(ok.status, 0, ok.stdout + ok.stderr);
            assert.match(ok.stdout + ok.stderr, /Engine in sync/);

            fs.appendFileSync(path.join(skill, 'roles', 'coder.md'), '\n');
            const drift = commit();
            assert.notStrictEqual(
                drift.status,
                0,
                'drift in any file of the folder blocks the commit',
            );
            assert.match(
                drift.stdout + drift.stderr,
                /Engine drift detected in \.agents\/skills\/magicspec\//,
            );

            fs.rmSync(skill, {
                recursive: true,
                force: true,
            });
            const gone = commit();
            assert.strictEqual(gone.status, 0, 'a removed engine lets the commit through');
            const lines = (gone.stdout + gone.stderr)
                .split('\n')
                .filter((l) => l.includes('[Magic Sync]'));
            assert.strictEqual(lines.length, 1);
            assert.match(
                lines[0],
                /\(\.agents\/skills\/magicspec\/\) is not installed here, so nothing was checked/,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('the router lists nineteen commands in the four groups of the help, a near command says what it is not for, audit and graph are aliases of analyze, and the two routers hold at most 16500 characters and 26 commands (router.1, router.b1)', () => {
        const text = fs.readFileSync(path.join(skillSrc, 'SKILL.md'), 'utf8');
        const rows = routerRows();
        const byName = Object.fromEntries(
            rows.map((r) => [
                r.name,
                r,
            ]),
        );

        // The table: six columns, no body column; each command runs the body of its own name.
        assert.ok(
            text.includes(
                '| Command | Group | What it does, and what it is not for | Argument | When it is missing | Demand |',
            ),
            'the header names the six columns',
        );
        assert.ok(!/\| Body \|/.test(text), 'no body column');
        assert.ok(
            text.includes('Every command runs its body, `workflows/<command>.md`'),
            'the body is derived from the name',
        );

        // The groups, contiguous and in the order the help renders them.
        const groups = [];
        for (const row of rows) {
            const last = groups[groups.length - 1];
            if (last && last[0] === row.group) last[1].push(row.name);
            else
                groups.push([
                    row.group,
                    [
                        row.name,
                    ],
                ]);
        }
        assert.deepStrictEqual(groups, [
            [
                'pipeline',
                [
                    'spec',
                    'plan',
                    'task',
                    'run',
                    'goal',
                    'resume',
                ],
            ],
            [
                'quality',
                [
                    'fix',
                    'simulate',
                    'review',
                    'measure',
                    'guard',
                ],
            ],
            [
                'delivery',
                [
                    'ship',
                    'docs',
                ],
            ],
            [
                'project',
                [
                    'analyze',
                    'rule',
                    'status',
                    'sync',
                    'update',
                ],
            ],
            [
                '—',
                [
                    'help',
                ],
            ],
        ]);
        const help = fs.readFileSync(path.join(skillSrc, 'workflows', 'help.md'), 'utf8');
        assert.ok(
            help.includes(
                'four groups, **Pipeline**, **Quality**, **Delivery** and **Project**, and they appear in the order of the table',
            ),
            'the help names the same four groups',
        );

        // Where two commands are near, each row sets the request aside for the other.
        for (const [name, other] of [
            [
                'spec',
                'goal',
            ],
            [
                'resume',
                'status',
            ],
            [
                'fix',
                'ship',
            ],
            [
                'simulate',
                'measure',
            ],
            [
                'measure',
                'simulate',
            ],
            [
                'review',
                'analyze',
            ],
            [
                'analyze',
                'review',
            ],
            [
                'ship',
                'fix',
            ],
            [
                'docs',
                'sync',
            ],
        ]) {
            const summary = byName[name].summary;
            assert.ok(
                new RegExp(`(not for|and building it is) [^;]*\`${other}`).test(summary),
                `${name}: the row sets a request aside for ${other}`,
            );
        }
        assert.ok(
            byName.run.summary.includes('alters no specified behaviour'),
            'run: the chore lane',
        );
        assert.ok(byName.goal.summary.includes('the command for a change to behaviour'));

        // The aliases: read as analyze, never commands, never bodies; graph reaches the graph mode.
        assert.deepStrictEqual(byName.analyze.aliases, [
            'audit',
            'graph',
        ]);
        for (const alias of byName.analyze.aliases) {
            assert.ok(!byName[alias], `${alias} has no row`);
            assert.ok(
                !fs.existsSync(path.join(skillSrc, 'workflows', `${alias}.md`)),
                `${alias} has no body`,
            );
        }
        assert.ok(
            text.includes("an alias reads its command's body"),
            'step 4 reads the body of the command',
        );
        const analyze = fs.readFileSync(path.join(skillSrc, 'workflows', 'analyze.md'), 'utf8');
        assert.ok(
            analyze.includes('`graph` | Reserved keyword') &&
                analyze.includes('`/magicspec graph` arrives here as this form'),
            'the analyze body takes the alias as its graph mode',
        );

        // The bound on both routers: characters as Unicode code points, commands without their aliases.
        const devRouter = fs.readFileSync(
            path.join(skillSrc, '..', 'magicspec-dev', 'SKILL.md'),
            'utf8',
        );
        const characters =
            [
                ...text,
            ].length +
            [
                ...devRouter,
            ].length;
        assert.ok(
            characters <= 16500,
            `the two routers hold ${characters} characters, limit 16500`,
        );
        const devCommands = require(
            path.join(devScriptsDir, 'init', 'project-dev-skill.js'),
        ).readCommands(path.resolve(skillSrc, '..', '..'));
        assert.strictEqual(rows.length, 19);
        assert.strictEqual(devCommands.length, 5);
        assert.ok(
            rows.length + devCommands.length <= 26,
            'at most 26 commands, an alias not counted',
        );
    });

    test('the retired plugin builder is gone: no builder script, no executor command, no shipped text that offers one; the plugin channel is written by a maintenance tool (skill folder)', () => {
        // The name is assembled so that a search for the removed command finds only history.
        const removed = [
            'build',
            'plugin',
        ].join('-');
        assert.ok(
            !fs.existsSync(path.join(skillSrc, 'scripts', `${removed}.js`)),
            'the builder script is removed',
        );
        const run = spawnSync(
            process.execPath,
            [
                path.join(skillSrc, 'scripts', 'executor.js'),
                removed,
            ],
            {
                encoding: 'utf8',
            },
        );
        assert.strictEqual(run.status, 1, 'the executor no longer knows the command');
        assert.match(run.stderr, /Unknown command/);
        const manifest = fs.readFileSync(path.join(skillSrc, '.checksums'), 'utf8');
        assert.ok(!manifest.includes(removed), 'the integrity manifest does not list it');
        for (const file of walkFiles(skillSrc).filter((f) => /\.(md|js|json)$/.test(f))) {
            assert.ok(
                !fs.readFileSync(file, 'utf8').includes(removed),
                `${path.relative(skillSrc, file)} names the removed command`,
            );
        }
    });

    const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(...parts), 'utf8'));

    /** Runs the maintenance tool of the plugin channel. */
    const syncPluginTool = (args, env = {}) =>
        spawnSync(
            process.execPath,
            [
                path.join(devScriptsDir, 'sync-plugin.js'),
                ...args,
            ],
            {
                encoding: 'utf8',
                env: {
                    ...process.env,
                    ...env,
                },
            },
        );

    test('the plugin channel: each marketplace lists the distribution branch, the engine folder holds no plugin manifest, the maintenance tool has nothing left to write and the maintenance skill is internal (maintenance.8)', () => {
        const repo = path.resolve(skillSrc, '..', '..');

        const claude = readJson(repo, '.claude-plugin', 'marketplace.json');
        assert.deepStrictEqual(
            claude.plugins.map((p) => [
                p.name,
                p.source,
            ]),
            [
                [
                    'magicspec',
                    {
                        source: 'github',
                        repo: 'cronusio/magicspec',
                        ref: 'dist',
                    },
                ],
            ],
            'the Claude Code marketplace lists one plugin, the distribution branch',
        );
        const codex = readJson(repo, '.agents', 'plugins', 'marketplace.json');
        assert.deepStrictEqual(
            codex.plugins.map((p) => [
                p.name,
                p.source,
            ]),
            [
                [
                    'magicspec',
                    {
                        source: 'url',
                        url: 'https://github.com/cronusio/magicspec.git',
                        ref: 'dist',
                    },
                ],
            ],
            'the Codex marketplace lists one plugin, the distribution branch',
        );

        for (const rel of [
            '.claude-plugin',
            '.codex-plugin',
            '.antigravity-plugin',
        ]) {
            assert.ok(
                !fs.existsSync(path.join(skillSrc, rel)),
                `the engine folder holds no ${rel}/`,
            );
        }

        // The tool would write nothing: the folder holds exactly what it generates.
        const dry = syncPluginTool([], {
            MAGIC_DRY_RUN: '1',
        });
        assert.strictEqual(dry.status, 0, dry.stdout + dry.stderr);
        assert.match(
            dry.stdout,
            /^= Plugin manifests and command entries are current\.$/m,
            `the plugin channel is behind its sources:\n${dry.stdout}`,
        );

        assert.match(
            fs.readFileSync(path.join(repo, '.github', 'workflows', 'release.yml'), 'utf8'),
            /git clone [^\n]*--branch dist[\s\S]*sync-plugin\.js --dist[\s\S]*git push [^\n]* dist\n/,
            'a release adds the distribution tree as a commit on the branch dist',
        );

        const dev = fs.readFileSync(path.join(repo, 'skills', 'magicspec-dev', 'SKILL.md'), 'utf8');
        const header = dev.split('\n---')[0];
        assert.match(
            header,
            /\nmetadata:\n {2}internal: true\n?/,
            'the maintenance skill is internal, so an installer of every skill leaves it out',
        );
    });

    test('the command entries are the router commands: one per row, its cells as description and hint, kept out of the model choice, running the router with its own command (router.6)', () => {
        const rows = routerRows();
        const entries = fs
            .readdirSync(path.join(skillSrc, 'commands'))
            .filter((f) => f.endsWith('.md'))
            .sort();
        assert.deepStrictEqual(
            entries,
            rows.map((r) => `${r.name}.md`).sort(),
            'one entry per command of the table, and no alias has one',
        );
        const plain = (cell) => cell.replace(/[`*]/g, '').trim();
        for (const row of rows) {
            const text = fs.readFileSync(path.join(skillSrc, 'commands', `${row.name}.md`), 'utf8');
            const [, header, body] = text.split(/^---$/m);
            assert.ok(
                header.includes(`\ndescription: ${JSON.stringify(plain(row.summary))}\n`),
                `${row.name}: the description is the row's`,
            );
            assert.ok(
                header.includes(`\nargument-hint: ${JSON.stringify(plain(row.argument))}\n`),
                `${row.name}: the argument hint is the row's`,
            );
            assert.match(header, /\ndisable-model-invocation: true\n/, `${row.name}: user-typed`);
            assert.ok(
                body.startsWith(`\n\n# /magicspec:${row.name}\n\n`),
                `${row.name}: the body opens with the heading that names the entry`,
            );
            assert.ok(
                body.includes(`\`${row.name} $ARGUMENTS\``) &&
                    body.includes(`workflows/${row.name}.md`) &&
                    body.includes('`magicspec:magicspec`'),
                `${row.name}: the entry runs the router with its own command`,
            );
        }
    });

    test('the plugin distribution: the tree holds the engine at its root with a manifest per host carrying its version and a manifest of fingerprints it passes, a second build writes nothing, and a folder of other files is refused (maintenance.8)', () => {
        const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-dist-'));
        const dist = path.join(parent, 'dist');
        try {
            const first = syncPluginTool([
                '--dist',
                dist,
            ]);
            assert.strictEqual(first.status, 0, first.stdout + first.stderr);

            const version = fs.readFileSync(path.join(skillSrc, '.version'), 'utf8').trim();
            for (const rel of [
                '.claude-plugin',
                '.codex-plugin',
                '.antigravity-plugin',
            ]) {
                const manifest = readJson(dist, rel, 'plugin.json');
                assert.strictEqual(manifest.name, 'magicspec', `${rel}: the plugin is magicspec`);
                assert.strictEqual(manifest.version, version, `${rel}: the engine version`);
                // Claude Code loads a root SKILL.md as the one skill when no skills key is set.
                if (rel !== '.claude-plugin')
                    assert.strictEqual(manifest.skills, './', `${rel}: the folder is the skill`);
                else assert.ok(!('skills' in manifest), `${rel}: no skills key`);
            }
            assert.ok(fs.existsSync(path.join(dist, 'commands', 'spec.md')), 'the entries ship');

            const check = spawnSync(
                process.execPath,
                [
                    path.join(dist, 'scripts', 'executor.js'),
                    'update-engine-meta',
                    '--check',
                ],
                {
                    cwd: parent,
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(check.status, 0, check.stdout + check.stderr);

            const second = syncPluginTool([
                '--dist',
                dist,
            ]);
            assert.match(second.stdout, /current/, second.stdout + second.stderr);

            const foreign = path.join(parent, 'foreign');
            fs.mkdirSync(foreign);
            fs.writeFileSync(path.join(foreign, 'keep.txt'), 'mine');
            const refused = syncPluginTool([
                '--dist',
                foreign,
            ]);
            assert.strictEqual(refused.status, 1, refused.stdout);
            assert.deepStrictEqual(fs.readdirSync(foreign), [
                'keep.txt',
            ]);
        } finally {
            fs.rmSync(parent, {
                recursive: true,
                force: true,
            });
        }
    });

    test('the vendors directories: the distribution holds the readme, the license and the icon with listing fields within their limits, and the upload tree of ChatGPT and Codex holds the skill under skills/ (maintenance.9)', () => {
        const repo = path.resolve(skillSrc, '..', '..');
        const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-listing-'));
        try {
            const dist = path.join(parent, 'dist');
            const upload = path.join(parent, 'upload');
            for (const args of [
                [
                    '--dist',
                    dist,
                ],
                [
                    '--codex',
                    upload,
                ],
            ]) {
                const run = syncPluginTool(args);
                assert.strictEqual(run.status, 0, run.stdout + run.stderr);
                assert.match(
                    syncPluginTool(args).stdout,
                    /current/,
                    'a second build writes nothing',
                );
            }

            const same = (a, b) => fs.readFileSync(a).equals(fs.readFileSync(b));
            for (const tree of [
                dist,
                upload,
            ]) {
                assert.ok(same(path.join(tree, 'LICENSE'), path.join(repo, 'LICENSE')));
                const readme = fs.readFileSync(path.join(tree, 'README.md'), 'utf8');
                assert.ok(readme.split(/\s+/).length >= 40, 'the readme says what the plugin does');
                assert.match(readme, /## What it runs and writes[\s\S]*## What it sends/);
                const icon = fs.readFileSync(path.join(tree, 'assets', 'icon.png'));
                assert.strictEqual(icon.subarray(1, 4).toString(), 'PNG');
                const [width, height] = [
                    icon.readUInt32BE(16),
                    icon.readUInt32BE(20),
                ];
                assert.ok(width === height && width >= 512 && width <= 2048, 'a square icon');
            }

            const listing = readJson(upload, '.codex-plugin', 'plugin.json').interface;
            assert.ok(listing.displayName.length <= 30, 'the display name');
            assert.ok(listing.shortDescription.length <= 30, 'the short description');
            assert.ok(listing.defaultPrompt.length <= 3, 'the starter prompts');
            assert.ok(listing.defaultPrompt.every((p) => p.length <= 128));
            assert.ok(fs.existsSync(path.join(repo, 'PRIVACY.md')), 'the statement it links to');
            assert.match(listing.privacyPolicyURL, /\/PRIVACY\.md$/);
            assert.strictEqual(
                readJson(upload, '.codex-plugin', 'plugin.json').skills,
                './skills/',
            );
            assert.ok(!fs.existsSync(path.join(upload, 'SKILL.md')), 'no skill at the root');

            const check = spawnSync(
                process.execPath,
                [
                    path.join(upload, 'skills', 'magicspec', 'scripts', 'executor.js'),
                    'update-engine-meta',
                    '--check',
                ],
                {
                    cwd: parent,
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(check.status, 0, check.stdout + check.stderr);
            assert.ok(fs.existsSync(path.join(upload, 'skills', 'magicspec', 'SKILL.md')));

            assert.match(
                fs.readFileSync(path.join(repo, '.github', 'workflows', 'release.yml'), 'utf8'),
                /sync-plugin\.js --codex[\s\S]*zip -qr [\s\S]*gh release upload /,
                'a release attaches the upload archive',
            );
        } finally {
            fs.rmSync(parent, {
                recursive: true,
                force: true,
            });
        }
    });

    test('init in a plugin installation writes the rule and the pointer and no link to the plugin folder, and antigravity is a host of AGENTS.md (bootstrap.2)', () => {
        const hostsLib = require(path.join(scriptsDir, 'lib', 'hosts.js'));
        assert.ok(
            hostsLib.inPluginStore('/home/u/.claude/plugins/cache/magicspec/magicspec/4.0.1'),
        );
        assert.ok(hostsLib.inPluginStore('C:\\Users\\u\\.gemini\\config\\plugins\\magicspec'));
        assert.ok(!hostsLib.inPluginStore('/work/app/.agents/skills/magicspec'));
        assert.ok(!hostsLib.inPluginStore('/work/plugins/magicspec'));

        const dir = makeConsumer();
        const store = fs.mkdtempSync(path.join(os.tmpdir(), 'magic-store-'));
        try {
            const skill = path.join(store, 'plugins', 'cache', 'magicspec', 'magicspec', '1.0.0');
            fs.cpSync(skillSrc, skill, {
                recursive: true,
            });
            const run = skillExec(skill, dir, 'init', [
                '--host=claude,antigravity',
            ]);
            assert.strictEqual(run.status, 0, run.stdout + run.stderr);
            assert.strictEqual(
                fs.readFileSync(path.join(dir, '.claude', 'rules', 'magicspec.md'), 'utf8'),
                fs.readFileSync(path.join(skill, 'CONSTITUTION.md'), 'utf8'),
                'in a plugin installation the rule equals its source',
            );
            assert.ok(
                !JSON.parse(
                    skillExec(skill, dir, 'check-prerequisites', [
                        '--json',
                    ]).stdout,
                ).warnings.some((w) => w.type === 'PROJECTION_STALE'),
                'and is not stale',
            );
            for (const rel of [
                '.claude/skills/magicspec',
                '.agents/skills/magicspec',
            ]) {
                assert.ok(!fs.existsSync(path.join(dir, ...rel.split('/'))), `${rel}: no link`);
            }
            assert.strictEqual(
                run.stdout.match(/Not linked \(plugin\)/g)?.length,
                2,
                'each host says why it has no link',
            );
            assert.ok(
                !/\/(\.claude|\.agents)\/skills\/magicspec\//.test(run.stdout),
                'no ignore line names a link that was not made',
            );
            const agents = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
            assert.match(agents, /<!-- magicspec:begin -->/, 'antigravity gets the pointer block');
            assert.ok(
                agents.includes(`${skill.split(path.sep).join('/')}/CONSTITUTION.md`),
                'the pointer names the plugin folder',
            );
        } finally {
            cleanup(dir);
            cleanup(store);
        }
    });

    test('no form of the 3.x layout ships: templates/ holds none of the registry, constitution, plan, ledger, workbook, state or specification forms, and no shipped file names one (skill folder)', () => {
        const retired = [
            'global-index',
            'workspace-index',
            'rules',
            'plan',
            'tasks',
            'phase',
            'state',
            'spec',
            'micro-spec',
        ];
        for (const name of retired) {
            assert.ok(
                !fs.existsSync(path.join(skillSrc, 'templates', `${name}.md`)),
                `templates/${name}.md is gone`,
            );
        }
        const named = new RegExp(`templates/(${retired.join('|')})\\.md`);
        for (const file of walkFiles(skillSrc)) {
            const rel = path.relative(skillSrc, file);
            if (rel === '.checksums') continue;
            const hit = fs.readFileSync(file, 'utf8').match(named);
            assert.ok(!hit, `${rel} names ${hit?.[0]}`);
        }
    });
};
