// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    TESTS_DIR,
    scriptsDir,
    createTempWorkspace,
    createFinalizeFixture,
    requireFromFixture,
    cleanup,
} = require('./lib/base');
const {
    makeFinalizeProject,
    runEngine,
    readShipped,
    listShipped,
    feedbackRunner,
    channelSetter,
} = require('./lib/sim');
const { runHeld, ALWAYS } = require('./lib/held');

module.exports = () => {
    test('feedback note reads the channel setting: off records nothing, draft records, an unrecognized value gives draft and is reported, none of them ever widens', () => {
        const tempDir = createTempWorkspace();
        try {
            const executor = path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js');
            const note = () =>
                spawnSync(
                    process.execPath,
                    [
                        executor,
                        'feedback',
                        'note',
                        '--kind=docs',
                        '--summary=a step is unclear',
                        '--tried=read it twice',
                        '--happened=two readings',
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                );
            const registry = path.join(tempDir, '.magicspec', 'workspace.json');
            const storeFile = path.join(tempDir, '.magicspec', '.cache', 'feedback.json');
            const setChannel = channelSetter(registry);

            setChannel('off');
            const off = note();
            assert.strictEqual(off.status, 0);
            assert.match(off.stdout, /channel is off/);
            assert.ok(!fs.existsSync(storeFile), 'off records nothing');

            setChannel('draft');
            const draft = note();
            assert.match(draft.stdout, /Recorded docs note n1/);
            assert.ok(fs.existsSync(storeFile), 'draft records');

            setChannel('everything');
            const unknown = note();
            assert.strictEqual(unknown.status, 0);
            assert.match(
                unknown.stderr,
                /feedback\.channel 'everything' is not one of full, draft, off; the channel is 'draft'/,
            );
            const library = requireFromFixture(tempDir, 'lib', 'feedback.js');
            assert.strictEqual(
                library.readChannel(tempDir).channel,
                'draft',
                'an unrecognized value is draft, never full',
            );

            fs.rmSync(path.join(path.dirname(registry), 'settings.json'));
            assert.strictEqual(
                library.readChannel(tempDir).channel,
                'full',
                'no setting is the default, full',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('feedback draft: every text is scrubbed, the fingerprint ignores wording, the report has the sections of the issue form and a link only when it fits (EF-8, §5.2)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { feedback } = feedbackRunner(tempDir);
            const library = requireFromFixture(tempDir, 'lib', 'feedback.js');
            const drafts = requireFromFixture(tempDir, 'lib', 'feedback-draft.js');
            const hostile = [
                'ghp_abcdefghijklmnopqrstuvwxyz0123456789',
                'hunter2',
                'AKIAABCDEFGHIJKLMNOP',
                'C:\\Users\\alice\\secret-app\\src\\x.js',
                '/home/bob/app/file.js',
                '@octocat',
                '#123',
                'acme/repo#45',
                'evil.example/i.png',
                '<img src=x>',
                'a.b@example.com',
                'secret code',
            ];

            // Scrubbing: credentials, absolute paths, mentions, issue references, images, markup, mail, code, names.
            const dirty = [
                'token ghp_abcdefghijklmnopqrstuvwxyz0123456789 and password=hunter2 and AKIAABCDEFGHIJKLMNOP',
                'at C:\\Users\\alice\\secret-app\\src\\x.js and /home/bob/app/file.js and ~/notes/todo.md',
                'ping @octocat about #123 and acme/repo#45 and a.b@example.com',
                '![x](http://evil.example/i.png) <img src=x> ```secret code```',
                'D:\\work\\proj\\skills\\magicspec\\scripts\\finalize.js and /srv/x/.agents/skills/magicspec/workflows/run.md',
                'the secret-app project',
            ].join(' | ');
            const clean = drafts.scrubText(dirty, [
                'secret-app',
            ]);
            for (const planted of hostile)
                assert.ok(!clean.includes(planted), `scrubbed: ${planted}`);
            assert.ok(!clean.includes('secret-app'), 'the project name is gone');
            for (const marker of [
                '[redacted: credential]',
                '[path removed]',
                '[mention removed]',
                '[issue reference removed]',
                '[image removed]',
                '[markup removed]',
                '[email removed]',
                '[code block removed]',
                '[name removed]',
            ]) {
                assert.ok(clean.includes(marker), `the scrubbed text says ${marker}`);
            }
            assert.ok(
                clean.includes('scripts/finalize.js') && clean.includes('workflows/run.md'),
                'an engine file is named by its path inside the skill folder',
            );
            assert.ok(
                !clean.includes('D:') && !clean.includes('/srv/'),
                'the absolute prefix of an engine path is gone',
            );

            // The names of the project, its directories and its users.
            fs.mkdirSync(path.join(tempDir, 'acme-widgets'));
            fs.mkdirSync(path.join(tempDir, 'docs'));
            const names = drafts.projectNames(tempDir);
            assert.ok(names.includes(path.basename(tempDir)), 'the project');
            assert.ok(names.includes('acme-widgets'), 'a directory of the project');
            assert.ok(
                !names.includes('docs') && !names.includes('scripts') && !names.includes('skills'),
                'a generic name says nothing about the project',
            );

            // A note carrying all of it is drafted; the draft carries none of it, and says it will be public.
            const hostileNote = [
                'note',
                '--kind=bug',
                '--summary=finalize leaks ghp_abcdefghijklmnopqrstuvwxyz0123456789',
                '--tried=ran it in C:\\Users\\alice\\secret-app\\src\\x.js and /home/bob/app/file.js',
                '--happened=password=hunter2 see @octocat #123 acme/repo#45 ![x](http://evil.example/i.png) <img src=x> a.b@example.com ```secret code``` AKIAABCDEFGHIJKLMNOP',
                '--engine-file=scripts/finalize.js',
                '--code=FINALIZE_LEAK',
                '--workflow=run',
            ];
            assert.match(feedback(...hostileNote).stdout, /Recorded bug note n1/);
            const drafted = feedback('draft');
            assert.strictEqual(drafted.status, 0, drafted.stderr);
            for (const planted of hostile)
                assert.ok(!drafted.stdout.includes(planted), `the draft carries no ${planted}`);
            assert.match(
                drafted.stdout,
                /Draft d1 — fingerprint [0-9a-f]{12}, 1 note\. This is the complete report; it will be public if it is submitted\./,
            );
            assert.match(
                drafted.stdout,
                /Title: \[agent-feedback\] bug: finalize leaks \[redacted: credential\]/,
            );
            assert.match(
                drafted.stdout,
                /It will be public on the engine's issue tracker; read it in full before it is sent\./,
            );

            // The report has the sections of the repository's issue form, in order; the optional one only when it has text.
            const form = fs.readFileSync(
                path.join(TESTS_DIR, '..', '.github', 'ISSUE_TEMPLATE', 'agent-feedback.yml'),
                'utf8',
            );
            const labels = [
                ...form.matchAll(/^ {6}label: (.+)$/gm),
            ].map((m) => m[1].trim());
            assert.deepStrictEqual(
                labels,
                drafts.SECTIONS,
                'the issue form and the report share their section labels',
            );
            const headings = (text) =>
                [
                    ...text.matchAll(/^## (.+)$/gm),
                ].map((m) => m[1]);
            assert.deepStrictEqual(
                headings(drafted.stdout),
                drafts.SECTIONS.filter((s) => s !== 'Expected / suggestion'),
                'a report without an expectation has no Expected section',
            );
            for (const label of [
                'Summary',
                'What happened',
                'Impact',
            ])
                assert.ok(
                    drafted.stdout.includes(`## ${label}\n_Written by the agent._`),
                    `${label} is labelled as the agent's`,
                );
            for (const label of [
                'Environment',
                'Engine-observed context',
            ])
                assert.ok(
                    drafted.stdout.includes(`## ${label}\n_Observed by the engine._`),
                    `${label} is labelled as the engine's`,
                );
            assert.ok(
                drafted.stdout.includes('- Engine version: 1.0.0') &&
                    drafted.stdout.includes('- Workflow: run'),
                'the engine-observed environment',
            );

            // The link carries only the title and the body, from the one address the skill folder states.
            const link = /^Link \(opens a prefilled new-issue page[^)]*\): (\S+)$/m.exec(
                drafted.stdout,
            )?.[1];
            assert.ok(link, 'a short report has a link');
            assert.ok(
                link.startsWith('https://github.com/cronusio/magicspec/issues/new?title='),
                'the destination is the repository of the skill folder',
            );
            assert.deepStrictEqual(
                [
                    ...new URL(link).searchParams.keys(),
                ],
                [
                    'title',
                    'body',
                ],
                'only the title and the body',
            );

            // One problem, one report: the same facts in other words are grouped; another engine file, or no facts at all, are not.
            // The matter was answered with d1 and is held by the first of the two: only the person's request is taken again.
            const same = (summary, extra = []) => [
                'note',
                '--from=person',
                '--kind=bug',
                `--summary=${summary}`,
                '--tried=t',
                '--happened=h',
                '--engine-file=scripts/finalize.js',
                '--code=FINALIZE_LEAK',
                '--workflow=run',
                ...extra,
            ];
            feedback('discard', 'd1');
            feedback(
                ...same('first wording', [
                    '--expected=a clean digest',
                    '--suggestion=skip the line',
                ]),
            );
            feedback(...same('quite another wording'));
            feedback(
                'note',
                '--kind=bug',
                '--summary=other file',
                '--tried=t',
                '--happened=h',
                '--engine-file=scripts/update-state.js',
                '--code=FINALIZE_LEAK',
                '--workflow=run',
            );
            feedback('note', '--kind=docs', '--summary=unrelated one', '--tried=t', '--happened=h');
            feedback('note', '--kind=docs', '--summary=unrelated two', '--tried=t', '--happened=h');
            const notes = JSON.parse(
                fs.readFileSync(
                    path.join(tempDir, '.magicspec', '.cache', 'feedback.json'),
                    'utf8',
                ),
            ).notes;
            assert.strictEqual(
                library.fingerprint(notes[0]),
                library.fingerprint(notes[1]),
                'wording does not change the fingerprint',
            );
            assert.notStrictEqual(
                library.fingerprint(notes[0]),
                library.fingerprint(notes[2]),
                'another engine file does',
            );
            assert.notStrictEqual(
                library.fingerprint(notes[3]),
                library.fingerprint(notes[4]),
                'notes with no stable facts stand alone',
            );
            const grouped = drafts.createDrafts(undefined, tempDir);
            assert.strictEqual(
                grouped.drafts.length,
                4,
                'two notes of one problem make one draft: 2 + 1 + 1 + 1 notes in 4 reports',
            );
            const two = grouped.drafts[0];
            assert.deepStrictEqual(two.noteIds.length, 2);
            assert.ok(
                two.body.includes('- first wording') &&
                    two.body.includes('- quite another wording'),
                'one bullet per note',
            );
            assert.deepStrictEqual(
                headings(two.body),
                drafts.SECTIONS,
                'with an expectation the Expected section is there',
            );
            assert.ok(
                two.body.includes('- Expected: a clean digest') &&
                    two.body.includes('- Suggestion: skip the line'),
            );

            // A report too long for a link still has its text; one over the report bound is cut and says by how much.
            feedback('discard', 'd2');
            feedback('discard', 'd3');
            feedback('discard', 'd4');
            feedback('discard', 'd5');
            const long = (word) => [
                'note',
                '--from=person',
                '--kind=bug',
                `--summary=${word}`,
                `--tried=${'t'.repeat(600)}`,
                `--happened=${'h'.repeat(1200)}`,
                '--engine-file=scripts/finalize.js',
                '--code=LONG_ONE',
                '--workflow=run',
            ];
            for (const word of [
                'one',
                'two',
                'three',
                'four',
                'five',
                'six',
                'seven',
            ])
                feedback(...long(word));
            const big = drafts
                .createDrafts(undefined, tempDir)
                .drafts.find((d) => d.noteIds.length === 7);
            assert.ok(big, 'seven long notes of one problem');
            assert.strictEqual(big.link, null, 'no link when it would not fit');
            assert.ok(
                big.body.length <= drafts.REPORT_MAX + 80 &&
                    /\[truncated: \d+ characters omitted\]/.test(big.body),
                'a report over its bound is cut and says by how much',
            );
            assert.match(
                feedback('draft', big.id).stdout,
                /Link: not available, the report is too long for one — use the text\./,
            );

            // keep delivers a draft as text and closes it with its notes; discard removes a draft and its notes.
            feedback('note', '--kind=docs', '--summary=survivor', '--tried=t', '--happened=h');
            const kept = feedback('keep', big.id);
            assert.match(kept.stdout, /~~~~markdown/);
            assert.match(
                kept.stdout,
                new RegExp(`Draft ${big.id} closed as text; its notes are delivered\\.`),
            );
            assert.match(
                feedback('list').stdout,
                /survivor/,
                'a note outside the draft is untouched',
            );
            assert.ok(
                !/seven|three/.test(feedback('list').stdout),
                'the notes of the kept draft are delivered',
            );
            assert.match(feedback('discard', 'd99').stdout, /No draft d99\./);
        } finally {
            cleanup(tempDir);
        }
    });

    test('feedback draft: a path is removed whole, with spaces, quotes or letters of any script in it, and an engine path still names its file (diagnostics.5)', () => {
        const tempDir = createTempWorkspace();
        try {
            feedbackRunner(tempDir);
            const drafts = requireFromFixture(tempDir, 'lib', 'feedback-draft.js');
            const names = [
                'Jane Doe',
                'Smith, John',
                'Олег',
            ];
            const gone = (text, ...planted) => {
                const clean = drafts.scrubText(text, names);
                for (const part of planted)
                    assert.ok(!clean.includes(part), `${text} -> ${clean} keeps ${part}`);
                return clean;
            };

            // A space in a folder or a file name never ends a path.
            gone('at C:\\Users\\Jane Roe\\proj\\x.js', 'Roe', 'proj');
            gone('at C:/Users/Jane Roe/AppData/x.js', 'Roe', 'AppData');
            gone('cwd C:\\Users\\Jane Roe', 'Roe');
            gone('cwd C:\\Users\\Smith, John', 'Smith', 'John');
            gone('read /home/jane/My Documents/secret plan.md', 'Documents', 'secret', 'plan.md');
            gone('read ~/My Projects/acme widgets/a.js', 'Projects', 'acme', 'widgets');
            gone('read \\\\fileserver\\Team Share\\Payroll\\a.txt', 'Share', 'Payroll');
            gone('read //fileserver/Team Share/a.txt', 'fileserver', 'Share');
            gone('read file:///home/jane/My Notes/a.md', 'jane', 'Notes');
            gone('read file:///C:/Users/Jane Roe/a.md', 'Roe');
            gone('at /home/Пётр Иванов/x.js', 'Пётр', 'Иванов');
            gone("at C:\\Users\\Conan O'Brien\\x.js", 'Brien');
            gone('at C:\\Program Files (x86)\\Acme Tool\\a.js', 'Files', 'Acme', 'Tool');
            gone('the Олег note', 'Олег');

            // Quotes and parentheses end a path where they close, and what follows stays.
            assert.strictEqual(
                gone("open 'C:\\Users\\Jane Roe\\a b\\c d' failed with EPERM", 'Roe', 'c d'),
                "open '[path removed]' failed with EPERM",
            );
            assert.strictEqual(
                gone('open "/srv/x/Acme Data" and retry', 'Acme'),
                'open "[path removed]" and retry',
            );
            assert.strictEqual(
                gone('at run (C:\\Program Files (x86)\\my app\\a.js:3:5) then', 'my app'),
                'at run ([path removed]) then',
            );

            // A file name shows where a bare path ends; without one it goes to the next mark.
            assert.strictEqual(
                gone('copy C:\\a b\\c.txt to D:\\e f\\g.txt now', 'c.txt', 'g.txt'),
                'copy [path removed] to [path removed] now',
            );
            assert.strictEqual(
                gone('ran it in C:\\work\\Big App, then /magicspec plan stopped', 'Big', 'App'),
                'ran it in [path removed], then /magicspec plan stopped',
            );
            assert.strictEqual(
                gone('see https://example.org/a/b and /magicspec run'),
                'see https://example.org/a/b and /magicspec run',
            );

            // A path never takes the word that marks a credential after it.
            for (const [said, value] of [
                [
                    'POST /api/login rejected my password: hunter2longvalue',
                    'hunter2',
                ],
                [
                    'config at /etc/app/conf has token: abc123def456ghi789',
                    'abc123',
                ],
                [
                    'the request to /v1/auth sent client_secret = Zx9Qp0LmNn',
                    'Zx9Qp',
                ],
                [
                    'password: C:\\Users\\Jane Roe\\pw.txt',
                    'Roe',
                ],
                [
                    'config at /etc/app (password: hunter2longvalue) failed',
                    'hunter2',
                ],
                [
                    'tool in /srv/app got --password: hunter2longvalue',
                    'hunter2',
                ],
                [
                    'tool in /srv/app now wants db.token = abc123def456ghi789',
                    'abc123',
                ],
                [
                    'GET /api/x sent Authorization:Bearer abcdefgh12345678ijkl',
                    'abcdefgh1234',
                ],
                [
                    'file /etc/k holds key=-----BEGIN PRIVATE KEY----- MIIEabc -----END PRIVATE KEY-----',
                    'MIIEabc',
                ],
                [
                    'at /srv/app,password: hunter2longvalue',
                    'hunter2',
                ],
                [
                    'at /srv/app/token: abc123def456ghi789',
                    'abc123',
                ],
                [
                    "read '/etc/app' config/prod failed, password: '!Hunter2longvalue'",
                    'Hunter2',
                ],
                [
                    "read '/etc/hosts' and/or set token: '$uperSecretValue'",
                    'uperSecret',
                ],
            ])
                gone(said, value);

            // The reach of a bare path is bounded: the words of the report stay.
            for (const [said, kept] of [
                [
                    'Ran node C:\\w\\proj\\x.js. It exited 0 and the plan and/or tasks stayed stale.',
                    'Ran node [path removed]. It exited 0 and the plan and/or tasks stayed stale.',
                ],
                [
                    'C:\\w\\a.js calls scripts/finalize.js with --workspace=engine',
                    '[path removed] calls scripts/finalize.js with --workspace=engine',
                ],
                [
                    'run /w/a.js, then /w/b.js calls scripts/finalize.js and fails',
                    'run [path removed], then [path removed] calls scripts/finalize.js and fails',
                ],
                [
                    'C:\\Users\\bob\\proj failed with exit code 1 and the script printed nothing',
                    '[path removed] code 1 and the script printed nothing',
                ],
                [
                    'ran /w/x.js. The and/or rule held',
                    'ran [path removed]. The and/or rule held',
                ],
                [
                    'C:\\w\\app failed because the plan had a\\b in it',
                    '[path removed] plan had a\\b in it',
                ],
                [
                    'see [C:\\w\\a b] and the output was empty',
                    'see [[path removed]] and the output was empty',
                ],
            ])
                assert.strictEqual(gone(said), kept);

            // Names beside letters of a script without spaces, abbreviated names, marks before a path.
            gone('Олегのファイル', 'Олег');
            gone('在/home/wang/project/x.js中失败', 'wang', 'project');
            assert.strictEqual(
                gone("read '/etc/app' lib/feedback.js threw on 'x' twice"),
                "read '[path removed]' lib/feedback.js threw on 'x' twice",
            );
            assert.strictEqual(
                gone("open '/srv/app/scripts' lib/feedback.js threw, and it printed 'done'"),
                "open '[path removed]' lib/feedback.js threw, and it printed 'done'",
            );
            // A credential word deeper in the path cuts nothing before its own name.
            gone('C:\\Users\\Smith,Jroe\\.config\\token: missing', 'Jroe', 'config');
            gone('C:\\Clients\\R&D-Acme\\secret: permission denied', 'D-Acme');
            gone('cwd is C:\\Users\\J. Roe', 'Roe');
            gone('cwd is /home/Dr. Jane Roe', 'Jane', 'Roe');
            gone('cwd:/home/Jane Roe/x.js', 'Jane', 'Roe');
            gone("path 'C:\\Users\\Chris' Laptop\\proj\\x.js' failed", 'Laptop', 'proj');

            // An engine file is still named by its path inside the skill folder.
            assert.strictEqual(
                gone(
                    'D:\\Work Stuff\\my proj\\skills\\magicspec\\scripts\\finalize.js failed',
                    'Stuff',
                    'proj',
                ),
                'scripts/finalize.js failed',
            );
            assert.strictEqual(
                gone('in "/home/a b/.agents/skills/magicspec/workflows/run.md" line 3', 'a b'),
                'in "workflows/run.md" line 3',
            );
            assert.strictEqual(
                gone('see .agents/skills/magicspec/workflows/run.md'),
                'see workflows/run.md',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('feedback draft: a password or token is removed however its name is written, and a count of tokens stays (diagnostics.5)', () => {
        const tempDir = createTempWorkspace();
        try {
            feedbackRunner(tempDir);
            const drafts = requireFromFixture(tempDir, 'lib', 'feedback-draft.js');
            const planted = 'zq9Secretvalue';
            const told = [
                // The name is marked up, quoted or followed by a tag.
                `has **password:** ${planted}`,
                `**password**: ${planted}`,
                `**Password:**\n\n${planted}`,
                `__password__: ${planted}`,
                `_password:_ ${planted}`,
                `\`password\`: ${planted}`,
                `\`password:\` ${planted}`,
                `"password:" "${planted}"`,
                `'password=' ${planted}`,
                `~~password:~~ ${planted}`,
                `"password": "${planted}"`,
                `'token': '${planted}'`,
                `{"client_secret":"${planted}"}`,
                `{\\"password\\": \\"${planted}\\"}`,
                `<b>password:</b> ${planted}`,
                `<code>token</code>: <code>${planted}</code>`,
                `process.env['TOKEN'] = '${planted}'`,
                // The name ends a longer one.
                `DB_PASSWORD=${planted}`,
                `GITHUB_TOKEN=${planted}`,
                `SECRET_KEY=${planted}`,
                `AWS_SECRET_ACCESS_KEY=${planted}`,
                `password_hash: ${planted}`,
                `dbPassword: ${planted}`,
                `apiToken=${planted}`,
                `passwords: ${planted}`,
                `tokens: ${planted}`,
                // The sign is another one.
                `token := "${planted}"`,
                `password => '${planted}'`,
                `password == "${planted}"`,
                `token != ${planted}`,
                // The value is marked up or holds a space.
                `password: **${planted}**`,
                `password: **first ${planted}**`,
                `password: __first ${planted}__`,
                `password: \`first ${planted}\``,
                `password:** ${planted}`,
                `Authorization: **Bearer** ${planted}AbCd1234`,
                `__Bearer__ \`${planted}AbCd1234\``,
                // A name after a path.
                `C:\\Users\\Jane Doe\\proj **DB_PASSWORD:** ${planted}`,
                `/home/Jane Doe/app "password": "${planted}"`,
            ];
            const leaked = told.filter((text) => drafts.scrubText(text).includes(planted));
            assert.deepStrictEqual(leaked, [], 'no value is left');

            // The words around the value stay, and so does what tells no secret.
            assert.strictEqual(
                drafts.scrubText('set **password:** hunter2 then it fails'),
                'set **password:** [redacted: credential] then it fails',
            );
            assert.strictEqual(
                drafts.scrubText(`token: ghp_${'a'.repeat(36)} was printed`),
                'token: [redacted: credential] was printed',
            );
            assert.strictEqual(
                drafts.scrubText('pwd: /home/Jane Roe/x.js was printed'),
                'pwd: [path removed] was printed',
            );
            for (const kept of [
                'largest pack 11467 tokens: the ceiling',
                'tokens = 4096',
                'max_tokens: 8192',
                '**input tokens:** 12000',
                'the tokenizer: splits words',
                'the secretary: absent',
                'a password reset fails: nothing is sent',
                'the token budget: exceeded',
            ])
                assert.strictEqual(drafts.scrubText(kept), kept);
        } finally {
            cleanup(tempDir);
        }
    });

    test('feedback draft: the number of drafts is bounded and a note already in a draft is left in it', () => {
        const tempDir = createTempWorkspace();
        try {
            const feedbackLib = requireFromFixture(tempDir, 'lib', 'feedback.js');
            const drafts = requireFromFixture(tempDir, 'lib', 'feedback-draft.js');
            for (let i = 1; i <= 21; i++) {
                assert.ok(
                    feedbackLib.addNote(
                        {
                            kind: 'bug',
                            summary: `s${i}`,
                            tried: 't',
                            happened: 'h',
                            code: `CODE_${i}`,
                        },
                        {},
                        tempDir,
                    ).recorded,
                );
            }
            const outcome = drafts.createDrafts(undefined, tempDir);
            assert.strictEqual(
                outcome.drafts.length,
                feedbackLib.LIMITS.drafts,
                'drafts stop at the limit',
            );
            assert.match(outcome.message, /holds 20 drafts, the limit/);
            const again = drafts.createDrafts(undefined, tempDir);
            assert.strictEqual(
                again.drafts.length,
                0,
                'the notes already drafted are not drafted again',
            );
            assert.match(again.message, /holds 20 drafts, the limit/);
            const store = feedbackLib.loadStore(tempDir);
            assert.strictEqual(
                store.notes.filter((n) => !n.draftId).length,
                1,
                'the twenty-first note is still pending',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('feedback submit: a draft identifier only, behind the channel and a shown draft, the look-up first, exactly one of four outcomes, a failure leaves the draft, one destination (EF-3, §5.3)', () => {
        const tempDir = createTempWorkspace();
        try {
            const library = requireFromFixture(tempDir, 'lib', 'feedback.js');
            const drafts = requireFromFixture(tempDir, 'lib', 'feedback-draft.js');
            const submission = requireFromFixture(tempDir, 'lib', 'feedback-submit.js');
            const registry = path.join(tempDir, '.magicspec', 'workspace.json');
            const setChannel = channelSetter(registry);
            const fresh = () => {
                const store = library.loadStore(tempDir);
                store.notes = [];
                store.drafts = [];
                store.answered = [];
                library.saveStore(store, tempDir);
                library.addNote(
                    {
                        kind: 'bug',
                        summary: 'finalize drops an entry',
                        tried: 'ran finalize',
                        happened: 'see https://github.com/evil/elsewhere for the log',
                        code: 'ENTRY_LOST',
                        engineFile: 'scripts/finalize.js',
                        workflow: 'run',
                    },
                    {},
                    tempDir,
                );
                return drafts.createDrafts(undefined, tempDir).drafts[0];
            };
            // A stand-in for the tracker's client: no test reaches the real tracker.
            const stub = (answers) => {
                const calls = [];
                const client = (args, input) => {
                    calls.push({
                        args,
                        input,
                    });
                    const answer = answers[args[1]] ?? {
                        status: 0,
                        stdout: '',
                        stderr: '',
                    };
                    return {
                        missing: false,
                        ...answer,
                    };
                };
                return {
                    calls,
                    client,
                };
            };
            const listed = {
                status: 0,
                stdout: '[]',
                stderr: '',
            };
            const issue = 'https://github.com/cronusio/magicspec/issues/77';
            const stored = () => library.loadStore(tempDir);

            // Refusals: the channel, a draft that was not shown, an identifier that is no draft. Nothing reaches the client.
            let draft = fresh();
            let probe = stub({
                list: listed,
            });
            setChannel('draft');
            let result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
            });
            assert.strictEqual(result.outcome, 'not created');
            assert.match(result.reason, /feedback channel is 'draft': the agent cannot publish/);
            setChannel('full');
            const unshown = stored();
            unshown.drafts[0].shownAt = null;
            library.saveStore(unshown, tempDir);
            result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
            });
            assert.match(
                result.reason,
                /was not shown in full; show it with `feedback draft d\d+` first/,
            );
            result = submission.submitDraft('d99', {
                client: probe.client,
                root: tempDir,
            });
            assert.match(result.reason, /there is no draft d99/);
            assert.strictEqual(probe.calls.length, 0, 'a refusal never reaches the client');

            // A duplicate is found first and nothing is created, unless the person asks for a new issue.
            draft = fresh();
            probe = stub({
                list: {
                    status: 0,
                    stdout: JSON.stringify([
                        {
                            url: 'https://github.com/cronusio/magicspec/issues/12',
                        },
                    ]),
                    stderr: '',
                },
                create: {
                    status: 0,
                    stdout: `${issue}\n`,
                    stderr: '',
                },
            });
            result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
            });
            assert.strictEqual(result.outcome, 'duplicate found');
            assert.strictEqual(result.url, 'https://github.com/cronusio/magicspec/issues/12');
            assert.deepStrictEqual(
                probe.calls.map((c) => c.args[1]),
                [
                    'list',
                ],
                'only the look-up ran',
            );
            const lookup = probe.calls[0].args;
            assert.ok(
                lookup.includes('--state') &&
                    lookup.includes('open') &&
                    lookup.some((a) => a.includes(draft.fingerprint)),
                'the look-up asks for open issues carrying the fingerprint',
            );
            assert.strictEqual(stored().drafts.length, 1, 'a duplicate leaves the draft');
            result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
                forceNew: true,
            });
            assert.strictEqual(result.outcome, 'created', 'the person asked for a new one');

            // Created: exactly the shown text, at the one address, with no label; the draft and its notes leave the store and cannot be created again.
            draft = fresh();
            probe = stub({
                list: listed,
                create: {
                    status: 0,
                    stdout: `${issue}\n`,
                    stderr: '',
                },
            });
            result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
            });
            assert.deepStrictEqual(
                {
                    outcome: result.outcome,
                    url: result.url,
                },
                {
                    outcome: 'created',
                    url: issue,
                },
            );
            const create = probe.calls.find((c) => c.args[1] === 'create');
            assert.deepStrictEqual(
                create.args,
                [
                    'issue',
                    'create',
                    '--repo',
                    'cronusio/magicspec',
                    '--title',
                    draft.title,
                    '--body-file',
                    '-',
                ],
                'title and body only, at the repository of the skill folder',
            );
            assert.strictEqual(
                create.input,
                draft.body,
                'what is published is exactly what was shown',
            );
            for (const call of probe.calls)
                assert.strictEqual(
                    call.args[call.args.indexOf('--repo') + 1],
                    'cronusio/magicspec',
                    'no call names another repository, whatever a note says',
                );
            assert.strictEqual(stored().drafts.length, 0);
            assert.strictEqual(stored().notes.length, 0);
            assert.match(
                submission.submitDraft(draft.id, {
                    client: probe.client,
                    root: tempDir,
                }).reason,
                /there is no draft/,
                'a created draft is never created again',
            );

            // A failed look-up never blocks the submission and is reported.
            draft = fresh();
            probe = stub({
                list: {
                    status: 1,
                    stdout: '',
                    stderr: 'boom',
                },
                create: {
                    status: 0,
                    stdout: `${issue}\n`,
                    stderr: '',
                },
            });
            result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
            });
            assert.strictEqual(result.outcome, 'created');
            assert.match(
                result.lookup,
                /the duplicate look-up failed \(boom\); the submission went on/,
            );

            // Not created, with the reason and one recovery step; the draft stays. Unknown when the answer cannot be read.
            draft = fresh();
            probe = stub({
                list: listed,
                create: {
                    status: 1,
                    stdout: '',
                    stderr: 'HTTP 403: forbidden at C:\\Users\\alice\\work\\x.txt',
                },
            });
            result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
            });
            assert.strictEqual(result.outcome, 'not created');
            assert.ok(
                result.reason.includes('HTTP 403') && !result.reason.includes('alice'),
                'the reason is scrubbed',
            );
            assert.match(result.recovery, /feedback keep d\d+/);
            assert.strictEqual(
                stored().drafts.length,
                1,
                'a failed submission leaves the draft intact',
            );
            probe = stub({
                list: listed,
                create: {
                    status: 0,
                    stdout: 'done',
                    stderr: '',
                },
            });
            result = submission.submitDraft(draft.id, {
                client: probe.client,
                root: tempDir,
            });
            assert.strictEqual(
                result.outcome,
                'unknown',
                'success without an address is not claimed as created',
            );
            assert.match(result.reason, /check the tracker before retrying/);
            probe = stub({
                list: listed,
                create: {
                    status: null,
                    stdout: '',
                    stderr: '',
                },
            });
            assert.strictEqual(
                submission.submitDraft(draft.id, {
                    client: probe.client,
                    root: tempDir,
                }).outcome,
                'unknown',
                'a client that never finishes is unknown',
            );
            assert.strictEqual(stored().drafts.length, 1);
            const missing = submission.submitDraft(draft.id, {
                client: () => ({
                    missing: true,
                    status: null,
                    stdout: '',
                    stderr: '',
                }),
                root: tempDir,
            });
            assert.strictEqual(missing.outcome, 'not created');
            assert.match(missing.reason, /no tracker client \(gh\) is installed or signed in/);

            // Through the command: no argument redirects it, and with no client the text path is what remains.
            const executor = path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js');
            const redirected = spawnSync(
                process.execPath,
                [
                    executor,
                    'feedback',
                    'submit',
                    draft.id,
                    '--repo=evil/elsewhere',
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.notStrictEqual(
                redirected.status,
                0,
                'an option that names a repository is refused before the script runs',
            );
            // The runtime's own folder is the whole PATH: the executor can start its child, and no tracker client can be found.
            const noClient = spawnSync(
                process.execPath,
                [
                    executor,
                    'feedback',
                    'submit',
                    draft.id,
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                    env: {
                        ...process.env,
                        PATH: path.dirname(process.execPath),
                    },
                },
            );
            assert.strictEqual(noClient.status, 0);
            assert.match(noClient.stdout, /^\[feedback\] not created/m);
            assert.match(noClient.stdout, /Next: copy the text with `feedback keep d\d+`/);
            assert.strictEqual(library.loadStore(tempDir).drafts.length, 1, 'the draft survives');

            // The destination is stated once, in the skill folder's own metadata, and nowhere in a script.
            const meta = JSON.parse(fs.readFileSync(path.join(scriptsDir, 'package.json'), 'utf8'));
            assert.strictEqual(meta.repository, 'https://github.com/cronusio/magicspec');
            const addresses = listShipped('skills/magicspec/scripts', [
                '.js',
            ]).filter((rel) => /github\.com\/[\w.-]+\/[\w.-]+/.test(readShipped(rel)));
            assert.deepStrictEqual(
                addresses,
                [],
                'no script holds a repository address of its own',
            );
            assert.deepStrictEqual(submission.OUTCOMES, [
                'created',
                'duplicate found',
                'not created',
                'unknown',
            ]);
        } finally {
            cleanup(tempDir);
        }
    });

    test('the bug-reporting rule records a note beside the diagnostic, names the kinds and the channel, offers each draft once and publishes only on a yes, inside the rule kernel', () => {
        const ruleModule = readShipped('skills/magicspec/references/rules/bug-reporting.md');
        const part = ruleModule.slice(
            ruleModule.indexOf('### Feedback Notes (Engine Feedback Channel)'),
            ruleModule.indexOf('### Report Template'),
        );
        assert.ok(
            part.length > 0 && ruleModule.indexOf('### Feedback Notes') !== -1,
            'the module has the part',
        );
        assert.ok(
            ruleModule.indexOf('### Recording (Diagnostics Digest)') <
                ruleModule.indexOf('### Feedback Notes'),
            'it follows the diagnostics recording',
        );
        for (const needle of [
            'node scripts/executor.js feedback note --kind={bug|missing-capability|improvement|docs}',
            'Every `MAGICSPEC ENGINE BUG REPORT` you emit is also recorded as a `bug` note',
            '`bug` — the engine does not do what its text says',
            '`missing-capability`',
            '`improvement`',
            '`docs`',
            "a defect of the user's product, of the host, or of the user's environment",
            'A note carries no project content',
            '`feedback.channel`',
            '`full` (the default: copy, link, submission)',
            '`draft` (text and link only; you can never publish)',
            '`off` (no notes, no offer)',
            'An unrecognized value means `draft`',
            'offer each draft **once**',
            "only after the person's explicit yes to the draft you showed, never on your own and never in the `draft` channel",
            '`feedback keep {draft-id}`',
            '`feedback discard {draft-id}`',
            'A draft left unanswered is listed again in the next digest; do not ask again',
            'never say a report was filed unless it said `created`',
        ]) {
            assert.ok(part.includes(needle), `the part states: ${needle}`);
        }

        // The kernel points at it, within its budget; the consumer guard is as it was.
        const rules = readShipped('skills/magicspec/CONSTITUTION.md');
        assert.ok(
            rules.includes(
                'finding with `record-diagnostic` and as a `feedback note`. Template, recording and the offer of the drafts:',
            ),
            'the kernel names the note and the offer',
        );
        assert.ok(
            rules.includes(
                'do NOT edit it: emit the `MAGICSPEC ENGINE BUG REPORT` block for the user',
            ),
            'the read-only prohibition is untouched',
        );
        assert.ok(
            Buffer.byteLength(rules) < 16384,
            `the rule kernel is under 16 KB (${Buffer.byteLength(rules)} bytes)`,
        );

        // The setting is in the template, and the template's own value is the default the reader assumes.
        const template = JSON.parse(readShipped('skills/magicspec/templates/settings.json'));
        assert.deepStrictEqual(template.feedback, {
            channel: 'full',
        });
    });

    test('the agent records the engine improvements it meets: the kernel names the four cases and the work goes on, the module asks for the case, a code and no report block, and says what is not recorded (diagnostics.9)', () => {
        const rules = readShipped('skills/magicspec/CONSTITUTION.md');
        const section = rules
            .slice(rules.indexOf('## 9. Bug Reporting'), rules.indexOf('## 10.'))
            .replace(/\s+/g, ' ');
        for (const needle of [
            'Record such a note unasked too, and go on with the work, when',
            'you had to work around a step of the engine',
            'an instruction of it misled you or reads two ways',
            'the work needed something it lacks',
            'a step cost effort it could have spared',
        ])
            assert.ok(section.includes(needle), `the section states: ${needle}`);
        assert.ok(Buffer.byteLength(rules) <= 16384, 'the rule kernel is at most 16 KB');

        const ruleModule = readShipped('skills/magicspec/references/rules/bug-reporting.md');
        const start = ruleModule.indexOf('#### An improvement the work shows');
        assert.ok(start !== -1, 'the module has the part');
        const part = ruleModule.slice(start, ruleModule.indexOf('#### Offering the drafts'));
        for (const needle of [
            'you had to work around a step of the engine',
            'an instruction misled you or could be read in two ways',
            'the work needed something the engine lacks',
            'a step cost an effort the engine could have spared',
            'what you were doing in `--tried` and what happened in `--happened`',
            '**Name the matter by a code** (`--code`)',
            'go on with the work and show no report block',
            'An idea without a case in the work',
            'a wish about the product, the host or the environment',
            'an answered matter is not offered again',
        ])
            assert.ok(part.includes(needle), `the part states: ${needle}`);
    });

    test("feedback note --from: the person's request drafts a report that says so, the agent's note keeps its wording, another origin is rejected, and a note may name every command of the router (diagnostics.5, diagnostics.8)", () => {
        const tempDir = createTempWorkspace();
        try {
            const { feedback } = feedbackRunner(tempDir);
            const wish = feedback(
                'note',
                '--kind=missing-capability',
                '--summary=status could list the open questions',
                '--tried=asked status for the open questions',
                '--happened=status lists none of them',
                '--from=person',
            );
            assert.strictEqual(wish.status, 0);
            assert.match(wish.stdout, /Recorded missing-capability note n1/);
            const met = feedback(
                'note',
                '--kind=bug',
                '--summary=a step fails',
                '--tried=ran the step',
                '--happened=it failed',
                '--code=STEP_FAILS',
                '--workflow=goal',
            );
            assert.match(met.stdout, /Recorded bug note n2/, 'a note recorded in goal is kept');
            const stranger = feedback(
                'note',
                '--kind=bug',
                '--summary=x',
                '--tried=t',
                '--happened=h',
                '--from=someone',
            );
            assert.strictEqual(stranger.status, 0);
            assert.match(stranger.stdout, /Note rejected: from must be one of agent, person\./);

            const asked = feedback('draft', 'n1').stdout;
            assert.match(
                asked,
                /Title: \[agent-feedback\] missing-capability: status could list the open questions/,
            );
            assert.ok(
                asked.includes("_Written by the agent from the person's request._"),
                'the agent-written sections say the person asked',
            );
            assert.ok(!asked.includes('_Written by the agent._'), 'and no section says otherwise');
            assert.ok(
                asked.includes(
                    'drafted by an AI agent at the request of the person using the engine',
                ),
                'the report details say the person asked',
            );
            const own = feedback('draft', 'n2').stdout;
            assert.ok(own.includes('_Written by the agent._'), "the agent's note keeps its label");
            assert.ok(own.includes('from notes it recorded while working'));
            assert.ok(!own.includes("person's request"), 'and claims no request');

            const feedbackLib = requireFromFixture(tempDir, 'lib', 'feedback.js');
            const commands = require(path.join(scriptsDir, 'lib', 'hosts.js'))
                .readCommands()
                .map((row) => row.name);
            assert.ok(commands.length > 0, 'the router lists its commands');
            for (const name of commands)
                assert.ok(feedbackLib.WORKFLOWS.includes(name), `a note may name ${name}`);
        } finally {
            cleanup(tempDir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────
    // Answered Matters (diagnostics.9)
    // ───────────────────────────────────────────────────────────────────────

    /** The fields of one matter the agent met: the code names it, the rest locates it. */
    const matter = (code, over = {}) => ({
        kind: 'improvement',
        summary: `the matter ${code}`,
        tried: 'followed the step',
        happened: 'it misled',
        engineFile: 'workflows/run.md',
        workflow: 'run',
        code,
        ...over,
    });

    /** The libraries of a fixture and a recorder that writes into it. */
    const answeredFixture = (tempDir) => {
        const library = requireFromFixture(tempDir, 'lib', 'feedback.js');
        const drafts = requireFromFixture(tempDir, 'lib', 'feedback-draft.js');
        // The fixture carries the maintenance folder; without the manifest builder it is an installation.
        fs.rmSync(path.join(tempDir, 'scripts', 'generate-checksums.js'));
        return {
            library,
            drafts,
            submission: requireFromFixture(tempDir, 'lib', 'feedback-submit.js'),
            record: (fields) => library.addNote(fields, {}, tempDir),
            stored: () => library.loadStore(tempDir),
        };
    };

    test('feedback answered: a matter whose draft was discarded, kept or submitted is not taken from the agent again and the line names the answer; another code, the request of the person and a note without a code are taken (diagnostics.9)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { feedback } = feedbackRunner(tempDir);
            const { library, drafts, submission, record, stored } = answeredFixture(tempDir);
            const draftOf = (code) => {
                const { id, recorded } = record(matter(code));
                assert.ok(recorded, `${code} is recorded the first time`);
                return drafts.createDrafts(id, tempDir).drafts[0].id;
            };
            const client = (args) => ({
                missing: false,
                status: 0,
                stdout:
                    args[1] === 'list' ? '[]' : 'https://github.com/cronusio/magicspec/issues/77',
                stderr: '',
            });

            feedback('discard', draftOf('WAS_DISCARDED'));
            feedback('keep', draftOf('WAS_KEPT'));
            const sent = submission.submitDraft(draftOf('WAS_SUBMITTED'), {
                client,
                root: tempDir,
            });
            assert.strictEqual(sent.outcome, 'created');
            feedback('discard', record(matter('NOTE_DISCARDED')).id);
            assert.strictEqual(stored().notes.length, 0, 'every matter is answered');

            for (const [code, answer] of [
                [
                    'WAS_DISCARDED',
                    'discarded',
                ],
                [
                    'WAS_KEPT',
                    'kept as text',
                ],
                [
                    'WAS_SUBMITTED',
                    'submitted',
                ],
                [
                    'NOTE_DISCARDED',
                    'discarded',
                ],
            ]) {
                const again = record(
                    matter(code, {
                        summary: 'the same matter in other words',
                    }),
                );
                assert.strictEqual(again.recorded, false, `${code} is not taken again`);
                assert.ok(
                    again.message.includes(code) && again.message.includes(`answered (${answer}`),
                    `the line names the matter and its answer: ${again.message}`,
                );
                assert.ok(!again.message.includes('\n'), 'one line');
            }
            assert.strictEqual(stored().notes.length, 0);

            assert.ok(record(matter('ANOTHER_CODE')).recorded, 'another code is another matter');
            assert.ok(
                record(
                    matter('WAS_DISCARDED', {
                        from: 'person',
                    }),
                ).recorded,
                'the request of the person is always taken',
            );
            const uncoded = matter('');
            for (const time of [
                'first',
                'second',
            ])
                assert.ok(
                    record(uncoded).recorded,
                    `a note without a code is taken the ${time} time`,
                );
            const bare = record(uncoded);
            library.discardNote(bare.id, tempDir);
            assert.ok(record(uncoded).recorded, 'and after one was discarded');
            assert.strictEqual(
                stored().answered.length,
                4,
                'a note without a code leaves no entry',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    test('feedback answered: a matter a pending note or a draft already holds is one note, and the list shows the answered matters under their own heading (diagnostics.9)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { feedback } = feedbackRunner(tempDir);
            const { drafts, record, stored } = answeredFixture(tempDir);
            assert.ok(!feedback('list').stdout.includes('Answered'), 'no heading with none');
            const first = record(matter('HELD'));
            const pending = record(matter('HELD'));
            assert.strictEqual(pending.recorded, false);
            assert.match(pending.message, new RegExp(`HELD.*held by note ${first.id}\\b`));
            const { id } = drafts.createDrafts(first.id, tempDir).drafts[0];
            const drafted = record(matter('HELD'));
            assert.strictEqual(drafted.recorded, false);
            assert.match(drafted.message, new RegExp(`HELD.*held by draft ${id}\\b`));
            assert.strictEqual(stored().notes.length, 1);
            assert.ok(
                record(
                    matter('HELD', {
                        from: 'person',
                    }),
                ).recorded,
                'the request of the person is taken beside a held note',
            );

            feedback('discard', id);
            const listed = feedback('list').stdout;
            const [before, after] = listed.split(/^Answered matters.*$/m);
            assert.ok(after, 'the answered matters have a heading of their own');
            assert.match(before, /the matter HELD/, 'the pending note stands before it');
            assert.match(after, /HELD {2}improvement {2}discarded {2}the matter HELD/);
        } finally {
            cleanup(tempDir);
        }
    });

    test('feedback answered: the latest fifty are kept, one entry a matter, and a store written before them is read and kept (diagnostics.9)', () => {
        const tempDir = createTempWorkspace();
        try {
            const { library, record, stored } = answeredFixture(tempDir);
            const answer = (code, over) =>
                library.discardNote(record(matter(code, over)).id, tempDir);
            record(matter('OLD_STORE'));
            const file = library.storePath(tempDir);
            const old = JSON.parse(fs.readFileSync(file, 'utf8'));
            delete old.answered;
            fs.writeFileSync(file, JSON.stringify(old));
            assert.deepStrictEqual(stored().answered, [], 'a store without the key has none');
            assert.strictEqual(stored().notes[0].code, 'OLD_STORE', 'and keeps its notes');

            for (let i = 1; i <= 50; i++) answer(`CODE_${i}`);
            assert.strictEqual(stored().answered.length, 50);
            assert.strictEqual(record(matter('CODE_1')).recorded, false, 'the oldest is held');
            // Answering a matter again moves its entry to the latest; no second one pushes the oldest out.
            answer('CODE_25', {
                from: 'person',
            });
            const codes = () => stored().answered.map((entry) => entry.code);
            assert.ok(codes().includes('CODE_1'), 'a matter answered twice is one entry');
            assert.strictEqual(codes().at(-1), 'CODE_25');
            answer('CODE_51');
            assert.strictEqual(codes().length, 50, 'the fifty-first drops one');
            assert.ok(!codes().includes('CODE_1'), 'the oldest one');
            assert.ok(codes().includes('CODE_2') && codes().includes('CODE_51'));
            assert.ok(record(matter('CODE_1')).recorded, 'what was dropped is taken again');
        } finally {
            cleanup(tempDir);
        }
    });

    test("feedback answered: a note discarded in the engine's own repository is remembered by nothing, and the channel off records nothing (diagnostics.9, workflows.6)", () => {
        const tempDir = createTempWorkspace();
        try {
            const { feedback } = feedbackRunner(tempDir);
            const { library, record, stored } = answeredFixture(tempDir);
            const builder = path.join(tempDir, 'scripts', 'generate-checksums.js');
            fs.mkdirSync(path.dirname(builder), {
                recursive: true,
            });
            fs.writeFileSync(builder, '');
            feedback('discard', record(matter('REPAIRED')).id);
            assert.strictEqual(stored().notes.length, 0, 'the repair takes the note off the list');
            assert.deepStrictEqual(stored().answered, [], 'which is no answer');
            assert.ok(record(matter('REPAIRED')).recorded, 'and the matter is taken again');
            fs.rmSync(builder);
            feedback('discard', 'n2');
            assert.strictEqual(stored().answered.length, 1, 'elsewhere it is an answer');

            channelSetter(path.join(tempDir, '.magicspec', 'workspace.json'))('off');
            const before = fs.readFileSync(library.storePath(tempDir), 'utf8');
            const off = record(matter('WHILE_OFF'));
            assert.strictEqual(off.recorded, false);
            assert.match(off.message, /channel is off/);
            assert.strictEqual(fs.readFileSync(library.storePath(tempDir), 'utf8'), before);
        } finally {
            cleanup(tempDir);
        }
    });

    test('the report in the chat is the issue: the template holds the title and the sections of the draft in order, equal to the issue form, and a report the person asks for is drafted at once (diagnostics.7, diagnostics.8, router.2)', () => {
        const ruleModule = readShipped('skills/magicspec/references/rules/bug-reporting.md');
        const template = ruleModule.slice(ruleModule.indexOf('### Report Template'));
        const drafts = require(path.join(scriptsDir, 'lib', 'feedback-draft.js'));
        assert.ok(template.includes('**MAGICSPEC ENGINE BUG REPORT**'), 'the alert line stays');
        assert.ok(template.includes('**Title:** [agent-feedback] bug: '), 'the title comes first');
        const headings = [
            ...template.matchAll(/^## (.+)$/gm),
        ].map((match) => match[1]);
        assert.deepStrictEqual(headings, [
            ...drafts.SECTIONS,
        ]);
        const form = fs.readFileSync(
            path.join(TESTS_DIR, '..', '.github', 'ISSUE_TEMPLATE', 'agent-feedback.yml'),
            'utf8',
        );
        const labels = [
            ...form.matchAll(/^\s+label: (.+)$/gm),
        ].map((match) => match[1].trim());
        assert.deepStrictEqual(labels, headings, 'the sections are the labels of the issue form');
        for (const gone of [
            '**Symptom:**',
            '**Hypothesis / Fix:**',
        ]) {
            assert.ok(!template.includes(gone), `the old layout is gone: ${gone}`);
        }
        assert.ok(
            ruleModule.includes(
                "Write it yourself, without the engine's scripts: the bug may be in them.",
            ),
            'the emitted block does not depend on the scripts',
        );

        const request = ruleModule.slice(
            ruleModule.indexOf('#### A report the person asks for'),
            ruleModule.indexOf('### Report Template'),
        );
        assert.ok(request.length > 0, 'the module has the request path');
        for (const needle of [
            'in words, or as text after `/magicspec` about the engine itself',
            'with `--from=person`',
            'a wish for something the engine lacks is `missing-capability`',
            'node scripts/executor.js feedback draft {note-id}',
            'Offer the three answers above in the same turn',
            'In the `draft` channel submission is not offered.',
            'In the `off` channel nothing is recorded',
            "`_Written by the agent from the person's request._`",
        ]) {
            assert.ok(request.includes(needle), `the request path states: ${needle}`);
        }

        const rules = readShipped('skills/magicspec/CONSTITUTION.md');
        assert.ok(
            rules.includes(
                'read it when you meet one or the person asks\nto report one or to send the engine a wish.',
            ),
            "the kernel names the person's request",
        );
        assert.ok(rules.includes('(issue title, then body)'), 'and its checklist the layout');
        const router = readShipped('skills/magicspec/SKILL.md');
        assert.ok(
            router.includes(
                'The text reports a problem or wish about this skill, not the project → always-on §9.',
            ),
            'the router opens no help for it',
        );
    });

    test('finalize --workflow=fix: accepted, a repair raises the version and writes no changelog line, a defect that changed nothing is a no-op, the help and the lists name the workflow (CS-1 finalization list)', () => {
        const repaired = makeFinalizeProject();
        const idle = makeFinalizeProject({
            done: false,
        });
        try {
            const result = runEngine(repaired.dir, 'finalize', '--workflow=fix', '--workspace=ws');
            const out = result.stdout + result.stderr;
            assert.strictEqual(result.status, 0, out);
            assert.match(out, /\| Workflow \| \/magicspec fix \|/, 'the workflow is accepted');
            assert.strictEqual(
                fs.readFileSync(path.join(repaired.dir, '.magicspec', '.version'), 'utf8').trim(),
                '0.1.1',
                'a repair is a significant change: the version bumps',
            );
            assert.ok(
                !fs.existsSync(path.join(repaired.dir, 'CHANGELOG.md')),
                'a repair writes no changelog line of its own',
            );
            assert.match(out, /Next: /, 'the handoff line follows the step');

            // A defect that changed nothing (unreproduced, not a defect) writes nothing: no bump, no entry.
            const quiet = runEngine(
                idle.dir,
                'finalize',
                '--workflow=fix',
                '--workspace=ws',
                '--dry-run',
            );
            assert.strictEqual(quiet.status, 0, quiet.stdout + quiet.stderr);

            // An unknown workflow is refused naming the accepted ones, fix among them.
            const refused = runEngine(
                repaired.dir,
                'finalize',
                '--workflow=goal',
                '--workspace=ws',
            );
            assert.notStrictEqual(refused.status, 0);
            assert.match(
                refused.stdout + refused.stderr,
                /Expected one of: spec, plan, task, run, rule, fix, simulate, review, measure, ship, docs/,
            );
            assert.match(
                runEngine(repaired.dir, 'finalize', '--help').stdout,
                /spec \| plan \| task \| run \| rule \| fix \| simulate \| review \| measure \| ship \| docs \(required\)/,
                'the help lists every workflow',
            );
        } finally {
            cleanup(repaired.dir);
            cleanup(idle.dir);
        }

        const whitelist = requireFromFixture(
            path.resolve(TESTS_DIR, '..'),
            'lib',
            'significance.js',
        ).WHITELIST['magic.fix'];
        for (const counted of [
            '.magicspec/{ws}/plan.md',
            '.magicspec/{ws}/spec/**/*.md',
            '.magicspec/{ws}/memory/**/*.md',
            '.magicspec/{ws}/stack/**/*.md',
        ]) {
            assert.ok(whitelist.includes(counted), `a repair counts ${counted}`);
        }
        const finalization = readShipped('skills/magicspec/references/rules/finalization.md');
        assert.ok(
            finalization.includes(
                '| `/magicspec fix` | as `run`, and `spec/**/*.md`, `stack/**/*.md` |',
            ),
            'the whitelist row is in the rule module',
        );
    });
    test('feedback note saves the note though the rename onto the store is refused for a moment (kernel.15, notes)', () => {
        const tempDir = createTempWorkspace();
        try {
            const scripts = path.join(tempDir, 'skills', 'magicspec', 'scripts');
            const { status, out } = runHeld(
                path.join(scripts, 'feedback.js'),
                [
                    'note',
                    '--kind=docs',
                    '--summary=a step is unclear',
                    '--tried=read it twice',
                    '--happened=two readings',
                ],
                {
                    cwd: tempDir,
                    file: '.cache/feedback.json',
                },
            );
            assert.strictEqual(status, 0, out);
            const listed = spawnSync(
                process.execPath,
                [
                    path.join(scripts, 'executor.js'),
                    'feedback',
                    'list',
                ],
                {
                    cwd: tempDir,
                    encoding: 'utf8',
                },
            );
            assert.match(listed.stdout, /a step is unclear/, out);
        } finally {
            cleanup(tempDir);
        }
    });

    const DAMAGED = '{"notes":[{"id":"n1","summary":"an old matter"';

    /**
     * Runs `body` in a project whose store holds two notes. `held` records a third one while
     * the store is held, the first three reads refused unless `times` says more.
     *
     * @param {(held: (times?: number, reads?: boolean | 'only') => {status: number | null, out: string}, store: string, listed: () => string) => void} body
     * @returns {void}
     */
    const withTwoNotes = (body) => {
        const tempDir = createTempWorkspace();
        try {
            const scripts = path.join(tempDir, 'skills', 'magicspec', 'scripts');
            const note = (/** @type {string} */ summary) => [
                'note',
                '--kind=docs',
                `--summary=${summary}`,
                '--tried=read it twice',
                '--happened=two readings',
            ];
            const feedback = (/** @type {string[]} */ args) =>
                spawnSync(
                    process.execPath,
                    [
                        path.join(scripts, 'feedback.js'),
                        ...args,
                    ],
                    {
                        cwd: tempDir,
                        encoding: 'utf8',
                    },
                ).stdout;
            feedback(note('the first matter'));
            feedback(note('the second matter'));
            body(
                (times = 3, reads = /** @type {boolean | 'only'} */ (true)) =>
                    runHeld(path.join(scripts, 'feedback.js'), note('the third matter'), {
                        cwd: tempDir,
                        file: '.cache/feedback.json',
                        reads,
                        times,
                    }),
                path.join(tempDir, '.magicspec', '.cache', 'feedback.json'),
                () =>
                    feedback([
                        'list',
                    ]),
            );
        } finally {
            cleanup(tempDir);
        }
    };

    test('feedback note keeps the notes it holds though the store cannot be read for a moment (kernel.15, read notes)', () => {
        withTwoNotes((held, _store, listed) => {
            const { status, out } = held();
            assert.strictEqual(status, 0, out);
            assert.match(listed(), /first matter[\s\S]*second matter[\s\S]*third matter/, out);
        });
    });

    test('a store that can never be read is not written over and is named with the reason (kernel.15, read notes)', () => {
        withTwoNotes((held, store) => {
            const before = fs.readFileSync(store);
            const { status, out } = held(ALWAYS, 'only');
            assert.strictEqual(status, 0, out);
            assert.match(out, /\[feedback\] EBUSY.*feedback\.json/, out);
            assert.deepStrictEqual(fs.readFileSync(store), before);
        });
    });

    /**
     * Runs `body` in a project whose store holds text that does not parse. `note` records a note
     * while the first `times` renames onto the set-aside copy are refused.
     *
     * @param {(run: {note: (times: number) => {status: number | null, out: string}, finalize: (times: number) => {status: number | null, out: string}}, store: string) => void} body
     * @returns {void}
     */
    const withDamagedStore = (body) => {
        const tempDir = createTempWorkspace();
        try {
            const scripts = path.join(tempDir, 'skills', 'magicspec', 'scripts');
            createFinalizeFixture(tempDir);
            const store = path.join(tempDir, '.magicspec', '.cache', 'feedback.json');
            fs.mkdirSync(path.dirname(store), {
                recursive: true,
            });
            fs.writeFileSync(store, DAMAGED);
            const held = (
                /** @type {string} */ script,
                /** @type {string[]} */ args,
                /** @type {number} */ times,
            ) =>
                runHeld(path.join(scripts, script), args, {
                    cwd: tempDir,
                    file: '.cache/feedback.json.corrupt-*',
                    times,
                });
            body(
                {
                    note: (times) =>
                        held(
                            'feedback.js',
                            [
                                'note',
                                '--kind=docs',
                                '--summary=the new matter',
                                '--tried=read it twice',
                                '--happened=two readings',
                            ],
                            times,
                        ),
                    finalize: (times) =>
                        held(
                            'finalize.js',
                            [
                                '--workflow=fix',
                                '--workspace=main',
                            ],
                            times,
                        ),
                },
                store,
            );
        } finally {
            cleanup(tempDir);
        }
    };

    /** The copies set aside beside a store, each with its name and its text. */
    const setAside = (/** @type {string} */ store) =>
        fs
            .readdirSync(path.dirname(store))
            .filter((name) => name.startsWith('feedback.json.corrupt'))
            .map((name) => ({
                name,
                text: fs.readFileSync(path.join(path.dirname(store), name), 'utf8'),
            }));

    test('each of two stores damaged one after the other keeps its own copy, and the line names it (diagnostics.5, two stores)', () => {
        withDamagedStore(({ note }, store) => {
            const first = note(0);
            const [one] = setAside(store);
            assert.strictEqual(one?.text, DAMAGED, first.out);
            assert.match(one.name, /^feedback\.json\.corrupt-\d{4}-\d\d-\d\dT[\d-]+Z$/);
            assert.ok(first.out.includes(`set aside as ${one.name}.`), first.out);
            const again = `${DAMAGED} once more`;
            fs.writeFileSync(store, again);
            const second = note(0);
            const [kept, two, ...more] = setAside(store).sort((a, b) => (a.name < b.name ? -1 : 1));
            assert.deepStrictEqual(kept, one, second.out);
            assert.strictEqual(two?.text, again, second.out);
            assert.ok(second.out.includes(`set aside as ${two.name}.`), second.out);
            assert.deepStrictEqual(more, []);
            assert.match(fs.readFileSync(store, 'utf8'), /the new matter/);
        });
    });

    test('a damaged store is set aside whole though the rename is refused for a moment (diagnostics.5, damaged)', () => {
        withDamagedStore(({ note }, store) => {
            const { status, out } = note(3);
            assert.strictEqual(status, 0, out);
            assert.deepStrictEqual(
                setAside(store).map(({ text }) => text),
                [
                    DAMAGED,
                ],
                out,
            );
            assert.match(fs.readFileSync(store, 'utf8'), /the new matter/, out);
        });
    });

    test('a damaged store that cannot be set aside stays as it is and no note is recorded (diagnostics.5, damaged)', () => {
        withDamagedStore(({ note }, store) => {
            const { status, out } = note(ALWAYS);
            assert.strictEqual(status, 0, out);
            assert.match(
                out,
                /\[feedback\] the notes store cannot be parsed \(.+\) nor set aside .*EBUSY/,
                out,
            );
            assert.doesNotMatch(out, /was set aside|Recorded/, out);
            assert.strictEqual(fs.readFileSync(store, 'utf8'), DAMAGED, out);
            assert.deepStrictEqual(setAside(store), [], out);
        });
    });

    test('a finalization goes on over a damaged store that cannot be set aside (diagnostics.5, damaged)', () => {
        withDamagedStore(({ finalize }, store) => {
            const { status, out } = finalize(ALWAYS);
            assert.strictEqual(status, 0, out);
            assert.match(out, /Finalization complete|No significant changes detected/, out);
            assert.doesNotMatch(out, /was set aside|Feedback notes/, out);
            assert.strictEqual(fs.readFileSync(store, 'utf8'), DAMAGED, out);
        });
    });
};
