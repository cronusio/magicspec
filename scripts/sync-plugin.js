#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./cli-guard').guardCli('sync-plugin', module);

const fs = require('fs');
const path = require('path');
const { enginePath } = require('./engine-path');
const { writeFileSafe, isDryRun, normalizePath } = require(enginePath('scripts', 'utils'));
const { readCommands } = require(enginePath('scripts', 'lib', 'hosts'));

// ═══════════════════════════════════════════════════════════════════════════
// PLUGIN CHANNEL (manifests and command entries of the engine folder)
// ═══════════════════════════════════════════════════════════════════════════
//
// The engine folder is the plugin the repository's marketplaces list. What a host reads
// inside it — its plugin manifest, and for Claude Code one command entry per command — is
// derived here from the router's table and the version file, so it can never fall behind
// either. The engine version event calls `syncPlugin` before it writes the manifest of
// fingerprints; a user installation has no copy of this script and never regenerates.

/** The plugin's name: the skill's name, so Claude Code names the entries `/magicspec:<command>`. */
const PLUGIN_NAME = 'magicspec';

/** What the plugin is, in the words a host's plugin list shows. */
const PLUGIN_DESCRIPTION =
    'Specification-Driven Development for AI coding agents: specify, plan, break down, build, fix, review and ship through one pipeline of Markdown workflows and Node scripts.';

/** Search words of the plugin listings. */
const KEYWORDS = Object.freeze([
    'sdd',
    'specification',
    'planning',
    'workflow',
    'agents',
]);

/** The folder of the command entries, inside the engine folder. */
const COMMANDS_DIR = 'commands';

// ───────────────────────────────────────────────────────────────────────────
// Sources
// ───────────────────────────────────────────────────────────────────────────

/**
 * @returns {string} The engine version, from the version file of the engine folder.
 * @throws {Error} When the version file is missing.
 */
function readVersion() {
    return fs.readFileSync(enginePath('.version'), 'utf8').trim();
}

/**
 * @returns {string} The repository address the engine folder states (`scripts/package.json`).
 * @throws {Error} When the folder states none.
 */
function readRepository() {
    const meta = JSON.parse(fs.readFileSync(enginePath('scripts', 'package.json'), 'utf8'));
    const address = String(meta.repository || '').replace(/\.git$/, '');
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(address)) {
        throw new Error('the engine folder states no repository address (scripts/package.json)');
    }
    return address;
}

/**
 * @param {string} cell - A cell of the router's table.
 * @returns {string} The cell as plain text: backticks and bold markers removed.
 */
function plain(cell) {
    return cell.replace(/[`*]/g, '').trim();
}

// ───────────────────────────────────────────────────────────────────────────
// Generated Content
// ───────────────────────────────────────────────────────────────────────────

/**
 * The plugin manifests each host reads inside the engine folder, by their path in it.
 * Claude Code loads a root `SKILL.md` as the one skill when its manifest has no `skills` key;
 * Codex and Antigravity are told that the folder itself is the skill.
 *
 * @param {string} version - The engine version.
 * @param {string} repository - The repository address.
 * @returns {Record<string, Record<string, unknown>>} Manifest objects by folder-relative path.
 */
function manifests(version, repository) {
    const author = {
        name: repository.split('/')[3],
        url: `https://github.com/${repository.split('/')[3]}`,
    };
    const common = {
        name: PLUGIN_NAME,
        version,
        description: PLUGIN_DESCRIPTION,
        author,
        homepage: repository,
        repository,
        license: 'MIT',
        keywords: [
            ...KEYWORDS,
        ],
    };
    return {
        '.claude-plugin/plugin.json': common,
        '.codex-plugin/plugin.json': {
            ...common,
            skills: './',
            interface: {
                displayName: 'MagicSpec',
                shortDescription: 'Specification-Driven Development pipeline',
                developerName: author.name,
                category: 'Productivity',
                websiteURL: repository,
            },
        },
        '.antigravity-plugin/plugin.json': {
            ...common,
            skills: './',
        },
    };
}

/**
 * Quotes a value for a YAML header: a JSON string is a valid YAML double-quoted scalar.
 *
 * @param {string} text - The value.
 * @returns {string} The quoted value.
 */
function yamlString(text) {
    return JSON.stringify(text);
}

/**
 * The command entry of one command: its row's description and argument hint, kept out of
 * the model's own choice, a heading that names the entry (a Markdown file opens with one) and
 * a body that only runs the router with the command.
 *
 * @param {{name: string, summary: string, argument: string, body: string}} command - A row of the router.
 * @returns {string} The entry's text.
 */
function commandEntry(command) {
    return [
        '---',
        `description: ${yamlString(plain(command.summary))}`,
        `argument-hint: ${yamlString(plain(command.argument))}`,
        'disable-model-invocation: true',
        '---',
        '',
        `# /${PLUGIN_NAME}:${command.name}`,
        '',
        `Run this plugin's \`${PLUGIN_NAME}\` skill (\`${PLUGIN_NAME}:${PLUGIN_NAME}\` in Claude Code) with the arguments \`${command.name} $ARGUMENTS\`. Its router names the command, meets its argument contract and reads \`workflows/${command.body}\`; this entry routes nothing itself.`,
        '',
        '<!-- Generated from the command table of SKILL.md. Do not edit: a change to the table regenerates it. -->',
        '',
    ].join('\n');
}

// ───────────────────────────────────────────────────────────────────────────
// Writing
// ───────────────────────────────────────────────────────────────────────────

/**
 * Writes a file when its content differs; a dry run (`MAGIC_DRY_RUN=1`) reports it and writes
 * nothing.
 *
 * @param {string} file - Absolute path.
 * @param {string} content - The content.
 * @param {string[]} written - Collects the engine-relative paths that differed.
 * @returns {void}
 */
function writeIfChanged(file, content, written) {
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return;
    written.push(normalizePath(path.relative(enginePath(), file)));
    if (isDryRun()) return;
    fs.mkdirSync(path.dirname(file), {
        recursive: true,
    });
    writeFileSafe(file, content);
}

/**
 * Removes the entries whose command left the router's table.
 *
 * @param {Set<string>} names - The entry file names that stay.
 * @param {string[]} written - Collects the engine-relative paths removed.
 * @returns {void}
 */
function removeStaleEntries(names, written) {
    const dir = enginePath(COMMANDS_DIR);
    if (!fs.existsSync(dir)) return;
    for (const file of fs.readdirSync(dir)) {
        if (names.has(file)) continue;
        if (!isDryRun()) fs.unlinkSync(path.join(dir, file));
        written.push(`${COMMANDS_DIR}/${file}`);
    }
}

/**
 * Brings the plugin manifests and the command entries of the engine folder in line with its
 * router and its version. Writes only what differs, and nothing in a dry run.
 *
 * @returns {string[]} Engine-relative paths that differed: written or removed, or that would be.
 */
function syncPlugin() {
    const written = [];
    // An engine folder without its router is no plugin (a test fixture of the version event):
    // there is no table to derive the entries from, so the channel has nothing to write.
    if (!fs.existsSync(enginePath('SKILL.md'))) return written;
    const version = readVersion();
    const repository = readRepository();
    for (const [rel, manifest] of Object.entries(manifests(version, repository))) {
        writeIfChanged(
            enginePath(...rel.split('/')),
            `${JSON.stringify(manifest, null, 2)}\n`,
            written,
        );
    }
    const names = new Set();
    for (const command of readCommands()) {
        const file = `${command.name}.md`;
        names.add(file);
        writeIfChanged(enginePath(COMMANDS_DIR, file), commandEntry(command), written);
    }
    removeStaleEntries(names, written);
    return written;
}

// ───────────────────────────────────────────────────────────────────────────
// Execution
// ───────────────────────────────────────────────────────────────────────────

if (require.main === module) {
    try {
        const written = syncPlugin();
        if (written.length === 0)
            console.log('= Plugin manifests and command entries are current.');
        const verb = isDryRun() ? '🧪 Would write' : '✅ Plugin';
        for (const rel of written) console.log(`${verb}: ${rel}`);
    } catch (err) {
        console.error(`❌ Plugin sync failed: ${err instanceof Error ? err.message : err}`);
        process.exit(1);
    }
}

module.exports = {
    syncPlugin,
};
