// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');
const { TESTS_DIR, cleanup } = require('./lib/base');

// ═══════════════════════════════════════════════════════════════════════════
// THE STEWARD'S SCRIPTS
// ═══════════════════════════════════════════════════════════════════════════
//
// The steward's scripts are bash. They run here with the bash Git for Windows ships on Windows
// (the `bash` on PATH there can be the WSL launcher, which sees another file system) and with
// the system bash elsewhere; without one the cases skip and say why.

const ROOT = path.resolve(TESTS_DIR, '..');
const STEWARD_DIR = path.join(ROOT, 'scripts', 'steward');

// ───────────────────────────────────────────────────────────────────────────
// Running Bash
// ───────────────────────────────────────────────────────────────────────────

/**
 * @returns {string | null} The bash program to run the scripts with, or null when there is none.
 */
const findBash = () => {
    if (process.platform === 'win32') {
        const exec = spawnSync(
            'git',
            [
                '--exec-path',
            ],
            {
                encoding: 'utf8',
            },
        );
        if (exec.status !== 0) return null;
        // <Git>/mingw64/libexec/git-core -> <Git>/bin/bash.exe
        const gitRoot = path.resolve(exec.stdout.trim(), '..', '..', '..');
        const candidate = path.join(gitRoot, 'bin', 'bash.exe');
        return fs.existsSync(candidate) ? candidate : null;
    }
    const probe = spawnSync(
        'bash',
        [
            '--version',
        ],
        {
            encoding: 'utf8',
        },
    );
    return probe.status === 0 ? 'bash' : null;
};

const BASH = findBash();
const NO_BASH = BASH ? false : 'no bash found (Git for Windows bash on Windows)';

/**
 * Runs one script of the steward with bash.
 *
 * @param {string} script - The file name under `scripts/steward/`.
 * @param {string[]} args - Its arguments.
 * @param {{cwd?: string, input?: string, env?: Record<string, string>}} [options] - Working
 *     directory (the repository by default), standard input and extra environment.
 * @returns {{status: number | null, stdout: string, stderr: string}} The outcome.
 */
const runSteward = (script, args, options = {}) => {
    const result = spawnSync(
        String(BASH),
        [
            path.join(STEWARD_DIR, script),
            ...args,
        ],
        {
            cwd: options.cwd || ROOT,
            input: options.input,
            encoding: 'utf8',
            env: {
                ...process.env,
                STEWARD_OFFLINE: '1',
                // In continuous integration this names the real repository; a fixture is told
                // its repository by its origin instead.
                GITHUB_REPOSITORY: '',
                ...(options.env || {}),
            },
        },
    );
    return {
        status: result.status,
        stdout: result.stdout || '',
        stderr: result.stderr || '',
    };
};

/**
 * @returns {string} A new empty folder outside the repository.
 */
const tempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'steward-'));

/**
 * Writes the files of a fixture tree.
 *
 * @param {string} dir - The fixture root.
 * @param {Record<string, string>} files - Relative path to content.
 */
const writeFiles = (dir, files) => {
    for (const [rel, body] of Object.entries(files)) {
        const file = path.join(dir, rel);
        fs.mkdirSync(path.dirname(file), {
            recursive: true,
        });
        fs.writeFileSync(file, body);
    }
};

/**
 * Runs git in a fixture repository and fails the case when it fails.
 *
 * @param {string} cwd - The fixture repository.
 * @param {string[]} args - The git arguments.
 * @returns {string} Its trimmed standard output.
 */
const git = (cwd, args) => {
    const result = spawnSync('git', args, {
        cwd,
        encoding: 'utf8',
    });
    assert.strictEqual(result.status, 0, `git ${args.join(' ')}:\n${result.stderr}`);
    return result.stdout.trim();
};

/**
 * Makes a fixture repository whose origin is a GitHub repository, so the steward's scripts can
 * tell which repository they act for without asking the network.
 *
 * @param {string} dir - An empty folder.
 */
const initRepo = (dir) => {
    git(dir, [
        'init',
        '--quiet',
        '--initial-branch=master',
    ]);
    for (const [key, value] of [
        [
            'user.name',
            'Fixture',
        ],
        [
            'user.email',
            'fixture@example.invalid',
        ],
        [
            'core.autocrlf',
            'false',
        ],
        [
            'commit.gpgsign',
            'false',
        ],
    ]) {
        git(dir, [
            'config',
            key,
            value,
        ]);
    }
    git(dir, [
        'remote',
        'add',
        'origin',
        'https://github.com/acme/demo.git',
    ]);
};

/**
 * Commits every change of a fixture repository.
 *
 * @param {string} dir - The fixture repository.
 * @param {string} subject - The commit subject.
 * @returns {string} The new commit.
 */
const commitAll = (dir, subject) => {
    git(dir, [
        'add',
        '--all',
    ]);
    git(dir, [
        'commit',
        '--quiet',
        '-m',
        subject,
    ]);
    return git(dir, [
        'rev-parse',
        'HEAD',
    ]);
};

/**
 * @param {string} text - A file's content.
 * @returns {string} Its SHA-256, hex, as the engine manifest holds it.
 */
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

/**
 * Puts a stub `gh` first on the path: it records each call in `gh.log` and answers from the
 * table `answers` (a substring of the call to its output and its exit status, 0 when left out),
 * else prints `0`.
 *
 * @param {string} dir - A folder for the stub and its log.
 * @param {Array<[string, string, number?]>} answers - The answers, first match wins.
 * @returns {{env: Record<string, string>, calls: () => string[]}} The environment to run with and
 *     a reader of the recorded calls.
 */
const stubGh = (dir, answers) => {
    const log = path.join(dir, 'gh.log');
    const cases = answers
        .map(
            ([needle, output, status = 0]) =>
                `\t*'${needle}'*) printf '%s\\n' '${output}'; exit ${status} ;;`,
        )
        .join('\n');
    writeFiles(dir, {
        'bin/gh': `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> "$STUB_GH_LOG"\ncase "$*" in\n${cases}\n\t*) echo 0 ;;\nesac\n`,
    });
    fs.chmodSync(path.join(dir, 'bin', 'gh'), 0o755);
    const pathKey = Object.keys(process.env).find((key) => key.toUpperCase() === 'PATH') || 'PATH';
    return {
        env: {
            [pathKey]: `${path.join(dir, 'bin')}${path.delimiter}${process.env[pathKey] || ''}`,
            STUB_GH_LOG: log,
        },
        calls: () =>
            fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : [],
    };
};

/**
 * Makes a repository with a real remote: a bare one that stands for GitHub, the working copy
 * with one pushed commit on `master`, and a second clone that stands for everybody else.
 *
 * @param {string} dir - An empty folder.
 * @returns {{work: string, other: string, origin: string}} The three folders.
 */
const initRemote = (dir) => {
    const [origin, work, other] = [
        'origin.git',
        'work',
        'other',
    ].map((name) => path.join(dir, name));
    fs.mkdirSync(work);
    initRepo(work);
    git(dir, [
        'init',
        '--quiet',
        '--bare',
        '--initial-branch=master',
        origin,
    ]);
    git(work, [
        'remote',
        'set-url',
        'origin',
        origin,
    ]);
    writeFiles(work, {
        'a.txt': 'a\n',
        'b.txt': 'b\n',
        '.gitignore': 'ignored/\n',
    });
    commitAll(work, 'base');
    git(work, [
        'push',
        '--quiet',
        '--set-upstream',
        'origin',
        'master',
    ]);
    // As in a clone: the scripts read the main line from here and ask no network for it.
    git(work, [
        'remote',
        'set-head',
        'origin',
        'master',
    ]);
    git(dir, [
        'clone',
        '--quiet',
        '--config',
        'core.autocrlf=false',
        origin,
        other,
    ]);
    for (const [key, value] of [
        [
            'user.name',
            'Other',
        ],
        [
            'user.email',
            'other@example.invalid',
        ],
        [
            'core.autocrlf',
            'false',
        ],
        [
            'commit.gpgsign',
            'false',
        ],
    ])
        git(other, [
            'config',
            key,
            value,
        ]);
    return {
        work,
        other,
        origin,
    };
};

/**
 * Commits files in the second clone and pushes them, as a merged pull request does.
 *
 * @param {string} other - The second clone.
 * @param {Record<string, string>} files - Relative path to content.
 */
const pushFromOther = (other, files) => {
    writeFiles(other, files);
    commitAll(other, 'merged elsewhere');
    git(other, [
        'push',
        '--quiet',
        'origin',
        'master',
    ]);
};

/**
 * Runs `local.sh` in a working copy whose remote answers.
 *
 * @param {string} cwd - The working copy.
 * @param {...string} args - The arguments.
 * @returns {{status: number | null, stdout: string, stderr: string}} The outcome.
 */
const local = (cwd, ...args) =>
    runSteward('local.sh', args, {
        cwd,
        env: {
            STEWARD_OFFLINE: '0',
        },
    });

/**
 * @param {string} cwd - The working copy.
 * @returns {Record<string, string>} The state `local.sh` prints, by key.
 */
const localState = (cwd) => {
    const result = local(cwd);
    assert.strictEqual(result.status, 0, result.stderr);
    return Object.fromEntries(
        result.stdout
            .trim()
            .split('\n')
            .map((line) => [
                line.slice(0, line.indexOf('=')),
                line.slice(line.indexOf('=') + 1),
            ]),
    );
};

/** The ending every message of the steward carries. */
const ENDING =
    '_Written by an AI assistant on behalf of the cronusio/magicspec maintainers. A maintainer reads this thread and can step in._\n' +
    '<!-- repo-steward:v1 kind=answer state=answered round=0 -->';

module.exports = () => {
    // ───────────────────────────────────────────────────────────────────────────
    // The Scripts Parse
    // ───────────────────────────────────────────────────────────────────────────
    test('every script of the steward parses with bash -n', {
        skip: NO_BASH,
    }, () => {
        const scripts = fs.readdirSync(STEWARD_DIR).filter((name) => name.endsWith('.sh'));
        assert.ok(
            scripts.length >= 5,
            `expected the steward's scripts, found ${scripts.join(', ')}`,
        );
        for (const name of scripts) {
            const result = spawnSync(
                String(BASH),
                [
                    '-n',
                    path.join(STEWARD_DIR, name),
                ],
                {
                    encoding: 'utf8',
                },
            );
            assert.strictEqual(result.status, 0, `${name} does not parse:\n${result.stderr}`);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Guard
    // ───────────────────────────────────────────────────────────────────────────
    test('guard.sh passes a disclosed and marked message and refuses the rest', {
        skip: NO_BASH,
    }, () => {
        const good = runSteward(
            'guard.sh',
            [
                'message',
            ],
            {
                input: `The answer.\n\n${ENDING}\n`,
            },
        );
        assert.strictEqual(
            good.status,
            0,
            `a disclosed, marked message must pass:\n${good.stderr}`,
        );

        const bare = runSteward(
            'guard.sh',
            [
                'message',
            ],
            {
                input: 'The answer.\n',
            },
        );
        assert.strictEqual(bare.status, 2, 'a message without the disclosure must be refused');
        assert.match(bare.stderr, /disclosure/);

        const unmarked = runSteward(
            'guard.sh',
            [
                'message',
            ],
            {
                input: 'The answer.\n\n_Written by an AI assistant on behalf of the maintainers._\n',
            },
        );
        assert.strictEqual(unmarked.status, 2, 'a message without the marker must be refused');
        assert.match(unmarked.stderr, /marker/);

        const token = `ghp_${'a'.repeat(36)}`;
        const leaking = runSteward(
            'guard.sh',
            [
                'message',
            ],
            {
                input: `The token is ${token}.\n\n${ENDING}\n`,
            },
        );
        assert.strictEqual(leaking.status, 2, 'a message holding a token must be refused');
        assert.match(leaking.stderr, /credential/);

        const title = runSteward(
            'guard.sh',
            [
                'text',
            ],
            {
                input: `fix: use ${token}`,
            },
        );
        assert.strictEqual(title.status, 2, 'a title holding a token must be refused');
        const plain = runSteward(
            'guard.sh',
            [
                'text',
            ],
            {
                input: 'fix(steward): refuse a stale manifest',
            },
        );
        assert.strictEqual(plain.status, 0, plain.stderr);
    });

    // ───────────────────────────────────────────────────────────────────────────
    // Earlier Release Lines
    // ───────────────────────────────────────────────────────────────────────────
    test("the steward's texts port nothing to an earlier release line (steward.7)", () => {
        const read = (/** @type {string} */ rel) =>
            fs.readFileSync(path.join(ROOT, 'skills', 'magicspec-dev', rel), 'utf8');
        const texts = [
            'workflows/steward.md',
            ...fs
                .readdirSync(path.join(ROOT, 'skills', 'magicspec-dev', 'references', 'steward'))
                .map((name) => `references/steward/${name}`),
        ];
        for (const file of texts)
            assert.ok(
                !/\bported (the way|only|by)|(?<!nothing is )\bported to\b|ports a repair|Carry a merged change|next release of \{line\}/.test(
                    read(file),
                ),
                `${file} carries no port`,
            );
        for (const file of [
            'references/steward/changes.md',
            'references/steward/pull-requests.md',
        ])
            assert.ok(read(file).includes('nothing is ported'), `${file} says nothing is ported`);
    });

    test('the steward sends a defect through goal with the report as its text, as it sends a change to behaviour, and a change that alters no specified behaviour through run (steward.7, steward.b2)', () => {
        const read = (/** @type {string} */ rel) =>
            fs.readFileSync(path.join(ROOT, 'skills', 'magicspec-dev', rel), 'utf8');
        const row = read('references/steward/changes.md')
            .split('\n')
            .find((line) => line.startsWith('| `magicspec` |'));
        assert.ok(row, 'the planning table has the row of the document set');
        for (const needle of [
            "a defect of the engine, with the issue's report as the text, and a change to behaviour, with the item's requirement and its link: `/magicspec goal {text}`",
            'a change that alters no specified behaviour: `/magicspec run "{change}"`',
        ])
            assert.ok(row.includes(needle), `the row states: ${needle}`);
        for (const file of [
            'workflows/steward.md',
            ...fs
                .readdirSync(path.join(ROOT, 'skills', 'magicspec-dev', 'references', 'steward'))
                .map((name) => `references/steward/${name}`),
        ])
            assert.ok(
                !/magicspec-dev[ :]fix/.test(read(file)),
                `${file} names no repair command of the maintenance skill`,
            );
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Profile
    // ───────────────────────────────────────────────────────────────────────────
    test('profile.sh reads the repository profile without an unknown key', {
        skip: NO_BASH,
    }, () => {
        const result = runSteward('profile.sh', [
            'list',
        ]);
        assert.strictEqual(result.status, 0, result.stderr);
        assert.strictEqual(result.stderr, '', 'no key of the profile is unknown');
        for (const line of [
            'autonomy.merge_external=allowed (profile)',
            'release.lines=master (profile)',
            'release.procedure=skills/magicspec-dev/workflows/release.md (profile)',
            'release.version_file=skills/magicspec/.version (default)',
            'limits.allowed_bots=dependabot[bot] (profile)',
        ])
            assert.ok(result.stdout.includes(`${line}\n`), `the profile gives ${line}`);
        assert.doesNotMatch(result.stdout, /^release\.target/m, 'no release target key is left');

        const dir = tempDir();
        try {
            writeFiles(dir, {
                'steward.yml': 'release:\n  targets_file: targets.txt\n',
            });
            const unknown = runSteward(
                'profile.sh',
                [
                    'list',
                ],
                {
                    env: {
                        STEWARD_PROFILE: path.join(dir, 'steward.yml'),
                    },
                },
            );
            assert.match(
                unknown.stderr,
                /'release\.targets_file' in the profile is not a known key/,
            );
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Planning Ecosystem
    // ───────────────────────────────────────────────────────────────────────────
    test('context.sh reports the MagicSpec document set as the planning ecosystem', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            writeFiles(dir, {
                '.magicspec/workspace.json':
                    '{"default":"main","workspaces":{"main":{"format":"4"}}}\n',
                'skills/magicspec/SKILL.md': '---\nname: magicspec\n---\n',
            });
            const value = (key) =>
                runSteward(
                    'context.sh',
                    [
                        'get',
                        key,
                    ],
                    {
                        cwd: dir,
                    },
                ).stdout.trim();
            assert.strictEqual(value('ecosystem'), 'magicspec');
            assert.strictEqual(value('ecosystem_used'), 'yes');
            assert.strictEqual(value('ecosystem_available'), 'yes');
            assert.strictEqual(value('planning_paths'), '.magicspec');

            fs.rmSync(path.join(dir, 'skills'), {
                recursive: true,
                force: true,
            });
            assert.strictEqual(value('ecosystem_used'), 'yes');
            assert.strictEqual(
                value('ecosystem_available'),
                'no',
                'without the engine folder the ecosystem is used but not available',
            );
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Writing Script: Locked Paths and Protected Shapes
    // ───────────────────────────────────────────────────────────────────────────
    test('act.sh locked lists the paths the steward never merges and no other', {
        skip: NO_BASH,
    }, () => {
        const result = runSteward('act.sh', [
            'locked',
            'scripts/release.js',
            '.github/workflows/release.yml',
            'scripts/steward/guard.sh',
            'skills/magicspec-dev/workflows/steward.md',
            '.github/workflows/test.yml',
            'skills/magicspec/SKILL.md',
            'README.md',
        ]);
        assert.strictEqual(
            result.status,
            1,
            `a locked path must make it exit 1:\n${result.stderr}`,
        );
        const listed = result.stdout.split('\n').filter(Boolean);
        for (const locked of [
            'scripts/release.js',
            '.github/workflows/release.yml',
            'scripts/steward/guard.sh',
            'skills/magicspec-dev/workflows/steward.md',
        ]) {
            assert.ok(listed.includes(locked), `${locked} is locked; listed: ${listed.join(', ')}`);
        }
        for (const open of [
            '.github/workflows/test.yml',
            'skills/magicspec/SKILL.md',
            'README.md',
        ]) {
            assert.ok(
                !listed.includes(open),
                `${open} is not locked; listed: ${listed.join(', ')}`,
            );
        }
        const none = runSteward('act.sh', [
            'locked',
            'README.md',
            'skills/magicspec/SKILL.md',
        ]);
        assert.strictEqual(none.status, 0, none.stderr);
    });

    test('act.sh patch-danger takes a lock package only with the integrity the registry publishes', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            writeFiles(dir, {
                '@biomejs/biome/2.6.10':
                    '{"name":"@biomejs/biome","dist":{"integrity":"sha512-Published=="}}',
            });
            const patch = (integrity) =>
                [
                    '@@ -10,4 +10,4 @@',
                    "-  '@biomejs/biome@2.6.9':",
                    '-    resolution: {integrity: sha512-Older==}',
                    "+  '@biomejs/biome@2.6.10':",
                    `+    resolution: {integrity: ${integrity}}`,
                    "     engines: {node: '>=14.21.3'}",
                    '',
                ].join('\n');
            const env = {
                STEWARD_REGISTRY: pathToFileURL(dir).href,
            };
            const published = runSteward(
                'act.sh',
                [
                    'patch-danger',
                    'pnpm-lock.yaml',
                ],
                {
                    input: patch('sha512-Published=='),
                    env,
                },
            );
            assert.strictEqual(
                published.status,
                0,
                `the published integrity must pass:\n${published.stdout}${published.stderr}`,
            );
            const swapped = runSteward(
                'act.sh',
                [
                    'patch-danger',
                    'pnpm-lock.yaml',
                ],
                {
                    input: patch('sha512-Swapped=='),
                    env,
                },
            );
            assert.strictEqual(
                swapped.status,
                1,
                'an integrity the registry does not publish must be refused',
            );
            assert.match(swapped.stdout, /integrity is not the one the npm registry publishes/);
        } finally {
            cleanup(dir);
        }
    });

    test('act.sh patch-danger takes a package.json change only inside devDependencies', {
        skip: NO_BASH,
    }, () => {
        const inside = runSteward(
            'act.sh',
            [
                'patch-danger',
                'package.json',
            ],
            {
                input: [
                    '@@ -20,4 +20,4 @@',
                    '   "devDependencies": {',
                    '-    "@biomejs/biome": "2.6.9",',
                    '+    "@biomejs/biome": "2.6.10",',
                    '     "fallow": "3.53.0"',
                    '',
                ].join('\n'),
            },
        );
        assert.strictEqual(inside.status, 0, `a devDependencies bump must pass:\n${inside.stdout}`);
        const outside = runSteward(
            'act.sh',
            [
                'patch-danger',
                'package.json',
            ],
            {
                input: [
                    '@@ -10,4 +10,4 @@',
                    '   "dependencies": {',
                    '-    "left-pad": "1.3.0"',
                    '+    "left-pad": "1.3.1"',
                    '   },',
                    '',
                ].join('\n'),
            },
        );
        assert.strictEqual(outside.status, 1, 'a line outside devDependencies must be refused');
        assert.match(outside.stdout, /left-pad.*outside devDependencies/);
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Writing Script: The Engine Manifest
    // ───────────────────────────────────────────────────────────────────────────
    test('act.sh engine-manifest refuses an engine change without its version event', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            initRepo(dir);
            const manifest = (skill) =>
                `{\n  "SKILL.md": "${sha256(skill)}",\n  "workflows/run.md": "${sha256('run\n')}"\n}\n`;
            writeFiles(dir, {
                'skills/magicspec/SKILL.md': 'first\n',
                'skills/magicspec/workflows/run.md': 'run\n',
                'skills/magicspec/.version': '4.0.1\n',
                'skills/magicspec/.checksums': manifest('first\n'),
            });
            const base = commitAll(dir, 'base');
            const check = (head) =>
                runSteward(
                    'act.sh',
                    [
                        'engine-manifest',
                        base,
                        head,
                    ],
                    {
                        cwd: dir,
                    },
                );

            writeFiles(dir, {
                'skills/magicspec/SKILL.md': 'second\n',
            });
            const stale = check(commitAll(dir, 'stale'));
            assert.strictEqual(stale.status, 1, 'a stale manifest must be refused');
            assert.match(stale.stdout, /SKILL\.md: the manifest does not hold its fingerprint/);
            assert.match(stale.stdout, /\.version: not raised/);

            writeFiles(dir, {
                'skills/magicspec/.checksums': manifest('second\n'),
            });
            const unraised = check(commitAll(dir, 'manifest only'));
            assert.strictEqual(
                unraised.status,
                1,
                'a manifest without a raised version must be refused',
            );
            assert.doesNotMatch(unraised.stdout, /fingerprint/);
            assert.match(unraised.stdout, /\.version: not raised/);

            writeFiles(dir, {
                'skills/magicspec/.version': '4.0.2\n',
            });
            const event = check(commitAll(dir, 'version event'));
            assert.strictEqual(event.status, 0, `the version event must pass:\n${event.stdout}`);

            fs.rmSync(path.join(dir, 'skills', 'magicspec', 'workflows'), {
                recursive: true,
                force: true,
            });
            writeFiles(dir, {
                'skills/magicspec/.version': '4.0.3\n',
            });
            const removed = check(commitAll(dir, 'removal'));
            assert.strictEqual(
                removed.status,
                1,
                'a removed file the manifest still lists must be refused',
            );
            assert.match(
                removed.stdout,
                /workflows\/run\.md: removed, but the manifest still lists it/,
            );
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Writing Script: Deleting a Branch
    // ───────────────────────────────────────────────────────────────────────────
    test('act.sh delete-branch refuses the maintained lines before asking GitHub, and open work', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            initRepo(dir);
            writeFiles(dir, {
                'README.md': 'fixture\n',
                'steward.yml': 'release:\n  lines: master v3.0 v2.1 lts\n',
            });
            commitAll(dir, 'base');
            const gh = stubGh(dir, [
                [
                    'repos/acme/demo --jq .default_branch',
                    'master',
                ],
                [
                    'repos/acme/demo/branches/',
                    'abc123\tfalse',
                ],
                [
                    'state=open',
                    '1',
                ],
            ]);
            const remove = (branch) =>
                runSteward(
                    'act.sh',
                    [
                        'delete-branch',
                        branch,
                    ],
                    {
                        cwd: dir,
                        env: {
                            ...gh.env,
                            STEWARD_PROFILE: path.join(dir, 'steward.yml'),
                        },
                    },
                );

            for (const [branch, reason] of /** @type {Array<[string, RegExp]>} */ ([
                [
                    'master',
                    /default branch/,
                ],
                [
                    'v3.0',
                    /maintained line|release line/,
                ],
                [
                    'lts',
                    /maintained line/,
                ],
                [
                    'v9.1',
                    /release line/,
                ],
            ])) {
                const result = remove(branch);
                assert.strictEqual(result.status, 2, `${branch} must be refused`);
                assert.match(result.stderr, reason);
                assert.deepStrictEqual(gh.calls(), [], `GitHub was asked about ${branch}`);
            }

            const open = remove('feature/steward');
            assert.strictEqual(
                open.status,
                2,
                'a branch with an open pull request must be refused',
            );
            assert.match(open.stderr, /has an open pull request/);
            assert.ok(
                gh.calls().some((call) => call.includes('state=open')),
                'the open pull request was asked for',
            );
            assert.ok(
                !gh.calls().some((call) => call.includes('DELETE')),
                `nothing may be deleted:\n${gh.calls().join('\n')}`,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('act.sh merge never merges without its guard: not offline, and not when the head commit is unknown', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            initRepo(dir);
            writeFiles(dir, {
                'README.md': 'fixture\n',
            });
            commitAll(dir, 'base');
            // Every unmatched call answers `0`: the pull request view gives no head commit.
            const gh = stubGh(dir, []);
            const merge = (env) =>
                runSteward(
                    'act.sh',
                    [
                        'merge',
                        '7',
                        'squash',
                        'fix: a subject',
                    ],
                    {
                        cwd: dir,
                        env: {
                            ...gh.env,
                            ...env,
                        },
                    },
                );

            const offline = merge({});
            assert.strictEqual(offline.status, 2, 'an offline merge must be refused');
            assert.match(offline.stderr, /merge needs the network/);
            assert.deepStrictEqual(gh.calls(), [], 'an offline merge asks GitHub nothing');

            const unknown = merge({
                STEWARD_OFFLINE: '0',
            });
            assert.strictEqual(unknown.status, 2, 'a merge without a head commit must be refused');
            assert.match(unknown.stderr, /nothing was merged/);
            assert.ok(
                !gh.calls().some((call) => call.startsWith('pr merge')),
                `nothing may be merged:\n${gh.calls().join('\n')}`,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('a refused GitHub call is no answer: on a base without protection every check of the head counts, and an unreadable permission is none', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            initRepo(dir);
            writeFiles(dir, {
                'README.md': 'fixture\n',
            });
            commitAll(dir, 'base');
            // What `gh api` does for a branch without protection: the error body on its output
            // and a failing exit status.
            const green = (state) =>
                stubGh(dir, [
                    [
                        'protection/required_status_checks',
                        '{"message":"Branch not protected","status":"404"}',
                        1,
                    ],
                    [
                        'collaborators/',
                        '{"message":"Not Found","status":"404"}',
                        1,
                    ],
                    [
                        '--json baseRefName',
                        'master',
                    ],
                    [
                        '--json statusCheckRollup',
                        `harness\t${state}`,
                    ],
                ]);
            const run = (script, args, gh) =>
                runSteward(script, args, {
                    cwd: dir,
                    env: gh.env,
                });

            const gh = green('SUCCESS');
            const passed = run(
                'act.sh',
                [
                    'checks-green',
                    '8',
                ],
                gh,
            );
            assert.strictEqual(passed.status, 0, passed.stdout + passed.stderr);

            const permission = run(
                'api.sh',
                [
                    'permission',
                    'nobody',
                ],
                gh,
            );
            assert.strictEqual(permission.stdout, 'none\n');

            const failed = run(
                'act.sh',
                [
                    'checks-green',
                    '8',
                ],
                green('FAILURE'),
            );
            assert.strictEqual(failed.status, 1);
            assert.match(failed.stdout, /check 'harness': FAILURE/);
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Local Work
    // ───────────────────────────────────────────────────────────────────────────
    test('local.sh prints the state of the working copy and lists every file of the local work (steward.10)', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            const { work, other } = initRemote(dir);
            const clean = localState(work);
            assert.strictEqual(clean.state, 'clean');
            assert.strictEqual(clean.branch, 'master');
            assert.strictEqual(clean.fetched, 'yes');
            assert.strictEqual(local(work, 'files').stdout, '');

            pushFromOther(other, {
                'c.txt': 'c\n',
            });
            const behind = localState(work);
            assert.strictEqual(behind.state, 'behind', 'the commit of the remote was fetched');
            assert.strictEqual(behind.behind, '1');
            assert.strictEqual(
                local(work, 'files').stdout,
                '',
                'a commit of the remote is no local work',
            );

            writeFiles(work, {
                'b.txt': 'b, committed\n',
            });
            commitAll(work, 'local');
            writeFiles(work, {
                'a.txt': 'a, changed\n',
                'dir/new file.txt': 'new\n',
                'ignored/x': 'x\n',
            });
            const carry = localState(work);
            assert.strictEqual(carry.state, 'carry');
            assert.deepStrictEqual(
                [
                    carry.changed,
                    carry.ahead,
                    carry.behind,
                    carry.main_ahead,
                ],
                [
                    '2',
                    '1',
                    '1',
                    '1',
                ],
            );
            assert.deepStrictEqual(local(work, 'files').stdout.trim().split('\n'), [
                'a.txt',
                'b.txt',
                'dir/new file.txt',
            ]);
            assert.deepStrictEqual(
                local(
                    work,
                    'files',
                    git(work, [
                        'rev-parse',
                        'HEAD',
                    ]),
                )
                    .stdout.trim()
                    .split('\n'),
                [
                    'a.txt',
                    'dir/new file.txt',
                ],
                'a commit named does not count',
            );

            assert.strictEqual(
                localState(work).tree,
                carry.tree,
                'a second reading of the same copy',
            );
            assert.match(
                git(work, [
                    'status',
                    '--porcelain',
                ]),
                /^\?\? dir\//m,
                'reading stages nothing',
            );
            writeFiles(work, {
                'dir/new file.txt': 'new, changed\n',
            });
            assert.notStrictEqual(localState(work).tree, carry.tree, 'an untracked file changed');

            commitAll(work, 'more');
            git(work, [
                'switch',
                '--quiet',
                '--create',
                'topic',
                'origin/master',
            ]);
            const topic = localState(work);
            assert.deepStrictEqual(
                [
                    topic.state,
                    topic.ahead,
                    topic.main_ahead,
                ],
                [
                    'carry',
                    '0',
                    '2',
                ],
                'the unpushed commits of the main line are seen from another branch',
            );
            assert.match(local(work, 'files').stdout, /^b\.txt$/m, 'and so are their files');

            git(work, [
                'switch',
                '--quiet',
                '--detach',
            ]);
            assert.strictEqual(localState(work).state, 'blocked');
        } finally {
            cleanup(dir);
        }
    });

    test('local.sh push pushes without force, and refuses local work that holds a credential without printing it (steward.10)', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            const { work, other, origin } = initRemote(dir);
            const tip = () =>
                git(origin, [
                    'rev-parse',
                    'master',
                ]);
            const base = tip();
            const token = `ghp_${'a'.repeat(36)}`;

            writeFiles(work, {
                'new.txt': `token ${token}\n`,
            });
            const untracked = local(work, 'scan');
            assert.strictEqual(untracked.status, 1, 'an untracked file is scanned');
            assert.match(untracked.stdout, /^new\.txt: something shaped like a credential$/m);
            assert.match(local(work, 'push').stderr, /not committed; nothing was pushed/);

            commitAll(work, 'holds a token');
            writeFiles(work, {
                'new.txt': 'clean\n',
            });
            commitAll(work, 'removes it');
            const refused = local(work, 'push');
            assert.strictEqual(
                refused.status,
                2,
                'a token in an earlier commit is still pushed with it',
            );
            assert.match(refused.stderr, /new\.txt/);
            assert.ok(
                !(refused.stdout + refused.stderr).includes(token),
                'the value is not printed',
            );
            assert.strictEqual(tip(), base, 'nothing was pushed');

            git(work, [
                'reset',
                '--quiet',
                '--hard',
                base,
            ]);
            writeFiles(work, {
                '.env': 'NAME=value\n',
            });
            assert.match(local(work, 'scan').stdout, /^\.env: a file that holds credentials/m);
            fs.rmSync(path.join(work, '.env'));

            writeFiles(work, {
                'a.txt': 'a, changed\n',
            });
            commitAll(work, 'plain');
            const pushed = local(work, 'push');
            assert.strictEqual(pushed.status, 0, pushed.stderr);
            assert.strictEqual(
                tip(),
                git(work, [
                    'rev-parse',
                    'HEAD',
                ]),
            );

            git(other, [
                'pull',
                '--quiet',
                '--ff-only',
            ]);
            pushFromOther(other, {
                'c.txt': 'c\n',
            });
            const moved = tip();
            writeFiles(work, {
                'b.txt': 'b, changed\n',
            });
            commitAll(work, 'behind');
            assert.notStrictEqual(
                local(work, 'push').status,
                0,
                'a branch that moved is not overwritten',
            );
            assert.strictEqual(tip(), moved);
        } finally {
            cleanup(dir);
        }
    });

    test('local.sh integrate moves a branch forward, puts unpushed commits on top, and leaves the branch as it was at a conflict (steward.10)', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            const { work, other } = initRemote(dir);
            pushFromOther(other, {
                'c.txt': 'c\n',
            });
            assert.match(local(work, 'integrate').stdout, /moved forward/);
            assert.ok(fs.existsSync(path.join(work, 'c.txt')));

            writeFiles(work, {
                'a.txt': 'a, local\n',
            });
            const dirty = local(work, 'integrate');
            assert.strictEqual(dirty.status, 2);
            assert.match(dirty.stderr, /not committed/);
            commitAll(work, 'local');
            pushFromOther(other, {
                'b.txt': 'b, theirs\n',
            });
            const onTop = local(work, 'integrate');
            assert.strictEqual(onTop.status, 0, onTop.stdout + onTop.stderr);
            assert.strictEqual(
                git(work, [
                    'rev-list',
                    '--count',
                    'HEAD..origin/master',
                ]),
                '0',
            );
            assert.strictEqual(
                git(work, [
                    'log',
                    '-1',
                    '--format=%s',
                ]),
                'local',
            );

            pushFromOther(other, {
                'a.txt': 'a, theirs\n',
            });
            const before = git(work, [
                'rev-parse',
                'HEAD',
            ]);
            const conflict = local(work, 'integrate');
            assert.strictEqual(conflict.status, 1);
            assert.match(conflict.stdout, /^a\.txt$/m, 'the file in conflict is named');
            assert.strictEqual(
                git(work, [
                    'rev-parse',
                    'HEAD',
                ]),
                before,
            );
            const after = localState(work);
            assert.deepStrictEqual(
                [
                    after.branch,
                    after.operation,
                    after.changed,
                ],
                [
                    'master',
                    'none',
                    '0',
                ],
            );
        } finally {
            cleanup(dir);
        }
    });

    test('local.sh aside keeps the whole local work on a branch and returns the main line to its upstream (steward.10)', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            const { work } = initRemote(dir);
            assert.strictEqual(
                local(work, 'aside', 'steward/aside').status,
                2,
                'nothing to set aside',
            );
            writeFiles(work, {
                'b.txt': 'b, committed\n',
            });
            commitAll(work, 'local');
            writeFiles(work, {
                'a.txt': 'a, changed\n',
                'new.txt': 'new\n',
            });

            const hook = path.join(work, '.git', 'hooks', 'pre-commit');
            writeFiles(work, {
                '.git/hooks/pre-commit': '#!/bin/sh\nexit 1\n',
            });
            fs.chmodSync(hook, 0o755);
            const { tree } = localState(work);
            const refused = local(work, 'aside', 'steward/aside');
            assert.strictEqual(refused.status, 2, 'a hook that refuses is not passed over');
            const kept = localState(work);
            assert.deepStrictEqual(
                [
                    kept.branch,
                    kept.tree,
                    kept.ahead,
                ],
                [
                    'master',
                    tree,
                    '1',
                ],
                'the work is where it was',
            );
            assert.strictEqual(
                git(work, [
                    'branch',
                    '--list',
                    'steward/aside',
                ]),
                '',
            );
            fs.rmSync(hook);

            const done = local(work, 'aside', 'steward/aside');
            assert.strictEqual(done.status, 0, done.stderr);
            assert.strictEqual(localState(work).state, 'clean');
            assert.strictEqual(
                git(work, [
                    'rev-parse',
                    'master',
                ]),
                git(work, [
                    'rev-parse',
                    'origin/master',
                ]),
            );
            assert.deepStrictEqual(
                git(work, [
                    'diff',
                    '--name-only',
                    'master',
                    'steward/aside',
                ]).split('\n'),
                [
                    'a.txt',
                    'b.txt',
                    'new.txt',
                ],
            );
            assert.strictEqual(
                local(work, 'aside', 'steward/aside').status,
                2,
                'a name that is taken is refused',
            );
        } finally {
            cleanup(dir);
        }
    });

    test('act.sh merge refuses a pull request of any author over a file of the local work and merges one over other files (steward.10)', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            const { work } = initRemote(dir);
            const merge = () => {
                const gh = stubGh(fs.mkdtempSync(path.join(dir, 'gh-')), [
                    [
                        'repo view',
                        'acme/demo',
                    ],
                    [
                        '--json author,headRefOid,changedFiles',
                        'owner\tfalse\tabc123\t1',
                    ],
                    [
                        'pulls/7/files',
                        'a.txt',
                    ],
                    [
                        'protection/required_status_checks',
                        '{}',
                        1,
                    ],
                    [
                        '--json baseRefName',
                        'master',
                    ],
                    [
                        '--json statusCheckRollup',
                        'harness\tSUCCESS',
                    ],
                    [
                        'collaborators/owner/permission',
                        'admin',
                    ],
                ]);
                const result = runSteward(
                    'act.sh',
                    [
                        'merge',
                        '7',
                        'squash',
                        'fix: a subject',
                    ],
                    {
                        cwd: work,
                        env: {
                            ...gh.env,
                            STEWARD_OFFLINE: '0',
                        },
                    },
                );
                return {
                    ...result,
                    merged: gh.calls().some((call) => call.startsWith('pr merge 7')),
                };
            };
            writeFiles(work, {
                'b.txt': 'b, changed\n',
            });
            const apart = merge();
            assert.strictEqual(apart.status, 0, apart.stderr);
            assert.ok(apart.merged, 'a change of another file does not hold the merge back');

            writeFiles(work, {
                'a.txt': 'a, changed\n',
            });
            for (const where of [
                'uncommitted',
                'unpushed',
            ]) {
                if (where === 'unpushed') commitAll(work, 'local');
                const over = merge();
                assert.strictEqual(
                    over.status,
                    2,
                    `an ${where} change of the same file must refuse the merge`,
                );
                assert.match(over.stderr, /not on GitHub yet \(a\.txt\)/);
                assert.ok(!over.merged, 'nothing was merged');
            }
        } finally {
            cleanup(dir);
        }
    });

    test("the steward's run settles the local work before the tracker, waits for no answer and starts a change from the newest main line (steward.1, steward.10)", () => {
        const read = (/** @type {string} */ rel) =>
            fs.readFileSync(path.join(ROOT, 'skills', 'magicspec-dev', rel), 'utf8');
        const body = read('workflows/steward.md');
        const step = (/** @type {number} */ n) =>
            body.split('\n').find((line) => line.startsWith(`${n}. **`)) || '';
        assert.match(
            step(1),
            /settle the local work before you read anything of the tracker: `references\/steward\/local\.md`/,
        );
        assert.match(step(11), /Never end or pause the run on a question/);
        assert.match(step(12), /back on the branch the run started on and up to date/);
        assert.match(body, /a run asks nothing and waits for nothing on its way/);
        assert.doesNotMatch(body, /always attended|is in the conversation/);
        assert.match(body, /^Local work {2,}\S/m, 'the report has its line');

        const reference = read('references/steward/local.md');
        for (const call of [
            'scan',
            'integrate',
            'push',
            'aside steward/aside-<date>',
        ])
            assert.ok(
                reference.includes(`bash scripts/steward/local.sh ${call}`),
                `the reference runs ${call}`,
            );
        assert.match(reference, /ask nothing about them, and discard nothing/);
        assert.match(reference, /change no code: skip step 8/);

        assert.match(
            read('references/steward/changes.md'),
            /git switch --no-track -c steward\/<n>-<short-slug> origin\/master/,
        );
        assert.match(
            read('references/steward/changes.md'),
            /answered by its own forecast .* never waits/,
        );
        assert.match(
            read('references/steward/pull-requests.md'),
            /Bring this copy up to date: on `master`, `bash scripts\/steward\/local\.sh integrate`/,
        );
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Readiness
    // ───────────────────────────────────────────────────────────────────────────
    test('readiness.sh reports the engine version and each maintained line, without state-folder commits', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            initRepo(dir);
            writeFiles(dir, {
                '.magicspec/workspace.json':
                    '{"default":"engine","workspaces":{"engine":{"format":"4"}}}\n',
                '.magicspec/engine/plan.md': '# Plan\n',
                'skills/magicspec/SKILL.md': '---\nname: magicspec\n---\n',
                'skills/magicspec/.version': '1.0.0\n',
                'steward.yml': 'release:\n  lines: master v3.0\n',
            });
            commitAll(dir, 'chore(release): v1.0.0');
            git(dir, [
                'tag',
                'v1.0.0',
            ]);
            git(dir, [
                'branch',
                'v3.0',
            ]);
            writeFiles(dir, {
                'skills/magicspec/SKILL.md': '---\nname: magicspec\n---\nSteward.\n',
                'skills/magicspec/.version': '1.0.1\n',
            });
            commitAll(dir, 'feat: add the steward');
            writeFiles(dir, {
                '.magicspec/engine/plan.md': '# Plan\n\nM16.\n',
            });
            commitAll(dir, 'feat: record the plan');
            writeFiles(dir, {
                'skills/magicspec/SKILL.md': '---\nname: magicspec\n---\nSteward, checked.\n',
                'skills/magicspec/.version': '1.0.2\n',
            });
            commitAll(dir, 'fix: refuse a stale manifest');

            git(dir, [
                'checkout',
                '--quiet',
                'v3.0',
            ]);
            writeFiles(dir, {
                'skills/magicspec/.version': '3.0.0\n',
            });
            commitAll(dir, 'chore(release): v3.0.0');
            git(dir, [
                'tag',
                'v3.0.0',
            ]);
            writeFiles(dir, {
                'skills/magicspec/.version': '3.0.1\n',
            });
            commitAll(dir, 'fix: backport the guard');
            writeFiles(dir, {
                'CHANGELOG.md': '# Changelog\n\n## [3.0.1]\n',
            });
            commitAll(dir, 'chore(release): prepare v3.0.1');
            git(dir, [
                'checkout',
                '--quiet',
                'master',
            ]);

            const result = runSteward(
                'readiness.sh',
                [
                    '--default-branch',
                    'master',
                ],
                {
                    cwd: dir,
                    env: {
                        STEWARD_PROFILE: path.join(dir, 'steward.yml'),
                    },
                },
            );
            assert.strictEqual(result.status, 0, result.stderr);
            const [first] = result.stdout.split('\n');
            assert.strictEqual(first, 'state=accumulating version=1.0.2');
            assert.match(result.stdout, /feat: add the steward/);
            assert.match(result.stdout, /fix: refuse a stale manifest/);
            assert.doesNotMatch(
                result.stdout,
                /record the plan/,
                'a state-folder commit is not counted',
            );

            const master = result.stdout.indexOf('### Line `master`');
            const line = result.stdout.indexOf('### Line `v3.0`');
            assert.ok(
                master > 0 && line > master,
                `one section per maintained line:\n${result.stdout}`,
            );
            assert.match(
                result.stdout.slice(master, line),
                /Version file: `1\.0\.2`\. Newest tag: v1\.0\.0\./,
                'the newest tag of a line is one the line holds',
            );
            const lineSection = result.stdout.slice(line);
            assert.match(lineSection, /Version file: `3\.0\.1`\. Newest tag: v3\.0\.0\./);
            assert.match(lineSection, /fix: backport the guard/);
            assert.doesNotMatch(lineSection, /chore\(release\)/, 'a release commit is not counted');
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Branch Cleanup and the Board
    // ───────────────────────────────────────────────────────────────────────────
    test('prune-branches.sh never lists a maintained line and deletes nothing on a dry run', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            writeFiles(dir, {
                'steward.yml': 'release:\n  lines: master v3.0 v2.1\n',
            });
            const branches = [
                'master',
                'v3.0',
                'v2.1',
                'v1.9',
                'feature/done',
                'feature/open',
            ]
                .map((name) => `${name}\tabc123\tfalse`)
                .join('\n');
            const gh = stubGh(dir, [
                [
                    'repos/acme/demo --jq .default_branch',
                    'master',
                ],
                [
                    'branches?per_page',
                    branches,
                ],
                [
                    'state=open&head=acme:feature/open',
                    '1',
                ],
                [
                    'state=closed',
                    '1',
                ],
            ]);
            const result = runSteward('prune-branches.sh', [], {
                cwd: dir,
                env: {
                    ...gh.env,
                    GITHUB_REPOSITORY: 'acme/demo',
                    STEWARD_PROFILE: path.join(dir, 'steward.yml'),
                    DRY_RUN: 'true',
                },
            });
            assert.strictEqual(result.status, 0, result.stderr);
            const deleted = result.stdout
                .split('\n')
                .filter((row) => row.startsWith('would delete '))
                .map((row) => row.slice('would delete '.length));
            assert.deepStrictEqual(deleted, [
                'feature/done',
            ]);
            assert.match(result.stdout, /keep {4}master \(default branch\)/);
            assert.match(result.stdout, /keep {4}v3\.0 \(maintained line\)/);
            assert.match(result.stdout, /keep {4}v1\.9 \(release line\)/);
            assert.match(result.stdout, /keep {4}feature\/open \(has an open pull request\)/);
            assert.ok(
                !gh.calls().some((call) => call.includes('DELETE')),
                `a dry run deletes nothing:\n${gh.calls().join('\n')}`,
            );
        } finally {
            cleanup(dir);
        }
    });

    test('board.sh apply refuses a queue line for another repository before touching the board', {
        skip: NO_BASH,
    }, () => {
        const dir = tempDir();
        try {
            initRepo(dir);
            writeFiles(dir, {
                'queue.tsv': 'item\thttps://github.com/other/repo/issues/7\tStatus=Ready\n',
            });
            const gh = stubGh(dir, []);
            const result = runSteward(
                'board.sh',
                [
                    'apply',
                    path.join(dir, 'queue.tsv'),
                ],
                {
                    cwd: dir,
                    env: gh.env,
                },
            );
            assert.match(result.stderr, /is not an issue or pull request of acme\/demo/);
            assert.match(result.stderr, /queue line 1 skipped/);
            // Only the owner of this repository is looked up; no project call is made for the line.
            const touched = gh.calls().filter((call) => /project|other\/repo|graphql/.test(call));
            assert.deepStrictEqual(touched, [], 'the board was touched for another repository');
        } finally {
            cleanup(dir);
        }
    });

    // ───────────────────────────────────────────────────────────────────────────
    // The Housekeeping Definitions
    // ───────────────────────────────────────────────────────────────────────────
    test('the readiness, reminder, cleanup and dependency definitions are well formed and call the steward scripts (ci.b3)', () => {
        const github = path.join(ROOT, '.github');
        const read = (rel) => fs.readFileSync(path.join(github, rel), 'utf8');
        /**
         * A small check of the YAML subset these files use, with no dependency: spaces only, an
         * even indent, every line a key, a list item, a block scalar line or a comment.
         *
         * @param {string} rel - The file under `.github/`.
         * @returns {string[]} Its top-level keys.
         */
        const topKeys = (rel) => {
            const text = read(rel);
            assert.ok(!text.includes('\t'), `${rel} has no tab`);
            let block = -1;
            for (const [index, line] of text.split('\n').entries()) {
                const indent = line.length - line.trimStart().length;
                if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
                if (block !== -1 && indent > block) continue;
                block = -1;
                assert.strictEqual(indent % 2, 0, `${rel}:${index + 1} has an even indent`);
                assert.match(
                    line.trim(),
                    /^(- )?([A-Za-z0-9_.-]+|"[^"]+"):( .*)?$|^- [^:]+$/,
                    `${rel}:${index + 1} is a key or a list item`,
                );
                if (/: [|>]-?$/.test(line)) block = indent;
            }
            return [
                ...text.matchAll(/^([a-z_]+):/gm),
            ].map((m) => m[1]);
        };

        for (const rel of [
            'workflows/steward-readiness.yml',
            'workflows/steward-stale.yml',
            'workflows/branch-cleanup.yml',
        ]) {
            assert.deepStrictEqual(
                topKeys(rel),
                [
                    'name',
                    'on',
                    'permissions',
                    'concurrency',
                    'jobs',
                ],
                `${rel} has the workflow keys`,
            );
            assert.doesNotMatch(
                read(rel),
                /anthropic|claude-code-action|ANTHROPIC_API_KEY/i,
                `${rel} runs no agent`,
            );
        }

        const readiness = read('workflows/steward-readiness.yml');
        assert.match(
            readiness,
            /run: bash scripts\/steward\/readiness\.sh --default-branch master --publish$/m,
        );
        assert.match(readiness, /fetch-depth: 0/);
        for (const trigger of [
            /^ {2}push:\n {4}branches: \[master\]$/m,
            /^ {2}schedule:$/m,
            /^ {2}release:\n {4}types: \[published\]$/m,
        ])
            assert.match(
                readiness,
                trigger,
                'the readiness runs on a push, weekly and after a release',
            );
        // The release workflow publishes with GITHUB_TOKEN, whose events start no other workflow,
        // so the readiness follows the release workflow itself, by its name.
        const releaseName = /^name: (.+)$/m.exec(read('workflows/release.yml'))?.[1];
        assert.ok(releaseName, 'the release workflow has a name');
        assert.match(
            readiness,
            new RegExp(
                `^ {2}workflow_run:\\n {4}workflows: \\[${releaseName}\\]\\n {4}types: \\[completed\\]$`,
                'm',
            ),
            'the readiness runs when the release workflow completes',
        );
        assert.match(
            readiness,
            /^ {4}if: github\.event_name != 'workflow_run' \|\| github\.event\.workflow_run\.conclusion == 'success'$/m,
            'a failed release changes no notice',
        );

        const stale = read('workflows/steward-stale.yml');
        const onlyLabels = /only-labels: "([^"]+)"/.exec(stale);
        assert.ok(onlyLabels, 'the reminders take one label');
        const labels = fs.readFileSync(path.join(STEWARD_DIR, 'labels.sh'), 'utf8');
        for (const label of [
            onlyLabels[1],
            /stale-issue-label: "([^"]+)"/.exec(stale)?.[1],
        ])
            assert.ok(label && labels.includes(`\n${label}|`), `labels.sh creates '${label}'`);
        assert.match(stale, /days-before-stale: 14$/m);
        assert.match(stale, /days-before-close: 7$/m);
        assert.match(stale, /days-before-pr-close: -1$/m, 'a pull request is never closed');
        for (const marker of stale.match(/<!-- repo-steward:v1 [^>]*-->/g) || [])
            assert.match(marker, /^<!-- repo-steward:v1 kind=[a-z-]+ /, 'each message is marked');

        const cleanup = read('workflows/branch-cleanup.yml');
        assert.match(cleanup, /run: bash scripts\/steward\/prune-branches\.sh /);
        assert.match(
            cleanup,
            /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/,
            'a fork branch is not touched',
        );

        assert.deepStrictEqual(topKeys('dependabot.yml'), [
            'version',
            'updates',
        ]);
        const dependabot = read('dependabot.yml');
        const ecosystems = [
            ...dependabot.matchAll(/package-ecosystem: ([a-z-]+)/g),
        ].map((m) => m[1]);
        assert.deepStrictEqual(ecosystems, [
            'github-actions',
            'npm',
        ]);
        assert.strictEqual(
            (dependabot.match(/^ {6}default-days: 14$/gm) || []).length,
            2,
            'each ecosystem waits 14 days',
        );
    });
};
