// @ts-check
'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    ROOT,
    scriptsDir,
    createTempWorkspace,
    copyTemplates,
    cleanup,
    createFinalizeFixture,
    requireFromFixture,
    runCheckPrerequisites,
} = require('./lib/base');
const { treeDigest } = require('./lib/sim');

// ───────────────────────────────────────────────────────────────────────────
// The one file of settings and the `settings` command (kernel.11)
// ───────────────────────────────────────────────────────────────────────────

module.exports = () => {
    const fixture = (settings) => {
        const tempDir = createTempWorkspace();
        createFinalizeFixture(tempDir, {
            workspace: 'engine',
        });
        copyTemplates(tempDir, 'settings.json');
        if (settings !== undefined) writeSettings(tempDir, settings);
        return tempDir;
    };

    const writeSettings = (tempDir, settings) =>
        fs.writeFileSync(
            path.join(tempDir, '.magicspec', 'settings.json'),
            typeof settings === 'string' ? settings : JSON.stringify(settings),
        );

    const run = (tempDir, args, env = {}) =>
        spawnSync(
            process.execPath,
            [
                path.join(tempDir, 'skills', 'magicspec', 'scripts', 'executor.js'),
                ...args,
            ],
            {
                cwd: tempDir,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    MAGIC_FINALIZE: '',
                    CLAUDE_CODE_SESSION_ID: 'session-1',
                    ...env,
                },
            },
        );

    const held = (tempDir, env) => {
        const result = run(
            tempDir,
            [
                'settings',
                '--json',
            ],
            env,
        );
        assert.strictEqual(result.status, 0, result.stderr);
        return JSON.parse(result.stdout);
    };

    const settingsWarnings = (tempDir) =>
        runCheckPrerequisites(tempDir).warnings.filter((w) => w.type.startsWith('SETTINGS_'));

    test('settings prints every setting with its value and source, the environment outranking the file, and writes nothing (kernel.11)', () => {
        const tempDir = fixture({
            finalization: {
                enabled: true,
            },
            bloat: {
                spec: {
                    soft: 120,
                },
            },
        });
        try {
            const before = treeDigest(tempDir);
            const text = run(
                tempDir,
                [
                    'settings',
                ],
                {
                    MAGIC_FINALIZE: '0',
                },
            );
            assert.strictEqual(text.status, 0, text.stderr);
            assert.match(text.stdout, /finalization\.enabled\s+false\s+\(environment\)/);
            assert.match(text.stdout, /bloat\.spec\.soft\s+120\s+\(file\)/);
            assert.match(text.stdout, /bloat\.spec\.hard\s+500\s+\(default\)/);
            assert.deepStrictEqual(treeDigest(tempDir), before);
        } finally {
            cleanup(tempDir);
        }
    });

    test('the pre-flight warns once for each unknown key and wrong kind in the settings, naming the key, and the default stands (kernel.11)', () => {
        const tempDir = fixture({
            finalisation: {},
            checkpoints: {
                enabled: 'no',
            },
        });
        try {
            fs.writeFileSync(
                path.join(tempDir, '.magicspec', 'workspace.json'),
                JSON.stringify({
                    default: 'engine',
                    workspaces: {
                        engine: {
                            format: '4',
                        },
                    },
                }),
            );
            const warnings = settingsWarnings(tempDir);
            assert.deepStrictEqual(
                warnings.map((w) => w.type),
                [
                    'SETTINGS_UNKNOWN',
                    'SETTINGS_KIND',
                ],
            );
            assert.match(warnings[0].message, /finalisation/);
            assert.match(warnings[1].message, /checkpoints\.enabled/);
            assert.strictEqual(held(tempDir).values['checkpoints.enabled'].value, true);

            writeSettings(tempDir, '{ "finalization": ');
            assert.deepStrictEqual(
                settingsWarnings(tempDir).map((w) => w.type),
                [
                    'SETTINGS_KIND',
                ],
            );
            const library = requireFromFixture(tempDir, 'lib', 'feedback.js');
            assert.strictEqual(
                library.readChannel(tempDir).channel,
                'draft',
                'a settings file that cannot be read never widens the channel',
            );
        } finally {
            cleanup(tempDir);
        }
    });

    for (const [title, settings] of [
        [
            'the record of the command in flight',
            {
                checkpoints: {
                    enabled: false,
                },
            },
        ],
        [
            'finalization',
            {
                finalization: {
                    enabled: false,
                },
            },
        ],
    ]) {
        test(`checkpoint --start writes nothing and exits 0 when the settings turn ${title} off (kernel.11)`, () => {
            const tempDir = fixture(settings);
            try {
                const before = treeDigest(tempDir);
                const started = run(tempDir, [
                    'checkpoint',
                    '--workspace=engine',
                    '--start',
                    '--command=run',
                ]);
                assert.strictEqual(started.status, 0, started.stderr);
                assert.deepStrictEqual(treeDigest(tempDir), before);
            } finally {
                cleanup(tempDir);
            }
        });
    }

    const template = (name) =>
        JSON.parse(
            fs.readFileSync(path.join(ROOT, 'skills', 'magicspec', 'templates', name), 'utf8'),
        );

    test('the form of the settings holds every key with its default, and the form of the registry holds no setting (templates.4)', () => {
        const { SETTINGS } = require(path.join(scriptsDir, 'lib', 'settings.js'));
        const form = template('settings.json');
        const flat = (value, prefix) =>
            Object.entries(value).flatMap(([name, held]) => {
                const key = prefix ? `${prefix}.${name}` : name;
                return held !== null && typeof held === 'object' && !SETTINGS[key]
                    ? flat(held, key)
                    : [
                          [
                              key,
                              held,
                          ],
                      ];
            });
        assert.deepStrictEqual(
            Object.fromEntries(flat(form, '')),
            Object.fromEntries(
                Object.entries(SETTINGS).map(([key, setting]) => [
                    key,
                    setting.value,
                ]),
            ),
        );
        assert.deepStrictEqual(Object.keys(template('workspace.json')), [
            'default',
            'workspaces',
        ]);
    });

    test('finalize reads the settings file: switched off there, it says so and writes nothing (kernel.11)', () => {
        const tempDir = fixture({
            finalization: {
                enabled: false,
            },
        });
        try {
            const before = treeDigest(tempDir);
            const result = run(tempDir, [
                'finalize',
                '--workflow=run',
                '--workspace=engine',
            ]);
            assert.strictEqual(result.status, 0, result.stderr);
            assert.match(result.stdout, /disabled in the settings/);
            assert.deepStrictEqual(treeDigest(tempDir), before);
        } finally {
            cleanup(tempDir);
        }
    });
};
