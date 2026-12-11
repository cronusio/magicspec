// @ts-check
'use strict';

const { enginePath } = require('./engine-path');

// ═══════════════════════════════════════════════════════════════════════════
// COMMAND LINE GUARD (maintenance scripts)
// ═══════════════════════════════════════════════════════════════════════════
//
// The maintenance scripts write to the repository: the manifest, the registries, the docs. A
// request for help, or a typo in an option, must not reach that code. Each script calls
// `guardCli` as its first act; it answers `--help` and refuses what the script does not read,
// with the grammar of the engine's own command table (`lib/commands.js`), so there is one
// definition of what an option is. The table below describes what the scripts already read;
// the harness compares it with the scripts' source.

const commands = require(enginePath('scripts', 'lib', 'commands'));

/**
 * @type {Record<string, {summary: string, options?: Record<string, {kind: string, help: string}>, positional?: string[]}>}
 */
const MAINTENANCE_COMMANDS = {
    'sync-docs': {
        summary:
            'Refill the marked blocks of CONTRIBUTING.md and the Sync Note lines of docs/ from the registries.',
    },
    'check-security-policy': {
        summary:
            'Check that the supported-versions table of SECURITY.md matches the version being released.',
        options: {
            '--version': {
                kind: 'space',
                help: 'Version being released (default: the content of skills/magicspec/.version)',
            },
            '--policy': {
                kind: 'space',
                help: 'Policy file (default: SECURITY.md)',
            },
        },
    },
    'release-notes': {
        summary: 'Print the CHANGELOG.md section of a version; exit 1 when it has none.',
        positional: [
            'version',
        ],
        options: {
            '--changelog': {
                kind: 'space',
                help: 'Changelog file (default: CHANGELOG.md)',
            },
        },
    },
    'release-set': {
        summary:
            'Check that a release tag names the engine version, is free (or, with --tagged, pushed from a branch of origin) and has its notes.',
        positional: [
            'tag',
        ],
        options: {
            '--tagged': {
                kind: 'bool',
                help: 'Check a tag that already exists, as the release job does',
            },
            '--root': {
                kind: 'space',
                help: 'Repository to check (default: this one)',
            },
        },
    },
    'sync-manifests': {
        summary: 'Align the version in README.md and package.json with the engine version.',
    },
    'sync-engine-snapshot': {
        summary:
            'Write the engine version into the engineVersion key of the registry of workspaces.',
    },
    'sync-plugin': {
        summary:
            'Write the command entries of the engine folder from its router; with --dist, the distribution tree with the plugin manifests; with --codex, the upload tree of the ChatGPT and Codex directory.',
        options: {
            '--dist': {
                kind: 'space',
                help: 'Folder to write the distribution tree into (absent, empty or an earlier one)',
            },
            '--codex': {
                kind: 'space',
                help: 'Folder to write the upload tree of ChatGPT and Codex into (same rules)',
            },
        },
    },
    'generate-checksums': {
        summary: 'Rebuild the integrity manifest (.checksums) of an engine folder.',
        options: {
            '--dir': {
                kind: 'value',
                help: 'Engine folder (default: skills/magicspec)',
            },
        },
    },
    'validate-hardlinks': {
        summary: 'Check the links and hardlinks the repository keeps for agent hosts.',
        options: {
            '--strict': {
                kind: 'bool',
                help: 'Exit non-zero on any drift',
            },
        },
    },
    benchmark: {
        summary: 'Compare the token cost of graph queries with reading the raw specifications.',
        options: {
            '--depth': {
                kind: 'space',
                help: 'Breadth-first depth for graph queries (default 2)',
            },
            '--top': {
                kind: 'space',
                help: 'How many god nodes seed the queries (default 5)',
            },
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
        },
    },
};

/**
 * First act of a maintenance script that runs as a program: answers `--help` and refuses an
 * option the script does not read, before anything is read or written. Does nothing when the
 * script is loaded by another module.
 *
 * @param {string} name - The script, as in the table above.
 * @param {{ exports: unknown }} scriptModule - The calling script's `module`, compared with
 *     `require.main` only (a script that assigns `module.exports` narrows its `module` type).
 * @returns {void}
 */
function guardCli(name, scriptModule) {
    if (require.main !== scriptModule) return;
    const entry = MAINTENANCE_COMMANDS[name];
    if (!entry) throw new Error(`cli-guard: '${name}' is not in the maintenance table.`);
    const argv = process.argv.slice(2);
    const tail = commands.usageFor(name, entry).slice(name.length).trim();
    const usage = `node scripts/${name}.js ${tail}`.trimEnd();
    if (argv.includes('--help') || argv.includes('-h')) {
        console.log(
            commands.helpFor(
                `${name}.js`,
                entry,
                'node',
                false,
                `scripts/${name}.js ${tail}`.trimEnd(),
            ),
        );
        process.exit(0);
    }
    const errors = commands.validateEntry(entry, argv);
    if (errors.length > 0) {
        console.error(`HALT: ${errors[0]}`);
        console.error(`Usage: ${usage}   (see --help)`);
        process.exit(2);
    }
}

module.exports = {
    MAINTENANCE_COMMANDS,
    guardCli,
};
