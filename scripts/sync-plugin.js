#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./cli-guard').guardCli('sync-plugin', module);

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { enginePath } = require('./engine-path');
const { writeFileSafe, isDryRun, normalizePath, hashFile, parseFlags, getAllFiles } = require(
    enginePath('scripts', 'utils'),
);
const { readCommands } = require(enginePath('scripts', 'lib', 'hosts'));

// ═══════════════════════════════════════════════════════════════════════════
// PLUGIN CHANNEL (command entries of the engine folder, manifests of the distribution)
// ═══════════════════════════════════════════════════════════════════════════
//
// The repository's marketplaces list the plugin of the distribution branch, which holds the
// engine folder's files at its root with one plugin manifest per host beside them. Claude Code
// reads one command entry per command inside the engine folder; the engine version event keeps
// those current. A release writes the distribution tree with `--dist <dir>`: the files the
// engine's manifest of fingerprints lists, the manifests and a manifest of fingerprints that
// covers them all. The manifests and the entries are derived from the router's table and the
// version file, so they can never fall behind either.
//
// The vendors' directories ask for more than an installer: the distribution also holds the readme,
// the license and the icon (`scripts/plugin/`), and each manifest the listing fields of its host.
// The directory of ChatGPT and Codex takes an uploaded archive with the skill in a folder of its
// own; `--codex <dir>` writes that tree.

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

/** Keeps the line endings of the distribution as its manifest of fingerprints records them. */
const DIST_ATTRIBUTES = '* text=auto eol=lf\n';

/** The name the listings show. */
const DISPLAY_NAME = 'MagicSpec';

/** Where the distribution holds the icon. */
const ICON = 'assets/icon.png';

/** The files of a listing beside the engine's and the manifests, by their path in the tree. */
const LISTING_SOURCES = Object.freeze({
    'README.md': path.join(__dirname, 'plugin', 'README.md'),
    LICENSE: path.join(__dirname, '..', 'LICENSE'),
    [ICON]: path.join(__dirname, 'plugin', 'icon.png'),
});

/** Requests a listing offers to start with: at most three, of at most 128 characters each. */
const STARTER_PROMPTS = Object.freeze([
    'Use magicspec to write a specification for a new feature',
    'Use magicspec to plan the work and break it into tasks',
    'Use magicspec status to say where this project stands',
]);

/** The longer text of the listing of ChatGPT and Codex. */
const LONG_DESCRIPTION =
    'MagicSpec makes the agent settle what to build before it writes code, and keeps the specification, the plan and the code in step. It is one skill of Markdown workflows and Node.js scripts: specify, plan, break down, build, fix, review and ship, in any language or stack. Node.js 22 or newer is required.';

// ───────────────────────────────────────────────────────────────────────────
// Sources
// ───────────────────────────────────────────────────────────────────────────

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
 * The plugin manifests each host reads at the root of the distribution, by their path in it.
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
        '.claude-plugin/plugin.json': {
            ...common,
            displayName: DISPLAY_NAME,
            icon: `./${ICON}`,
        },
        '.codex-plugin/plugin.json': {
            ...common,
            skills: './',
            interface: {
                displayName: DISPLAY_NAME,
                shortDescription: 'Spec-driven development',
                longDescription: LONG_DESCRIPTION,
                developerName: author.name,
                category: 'Developer Tools',
                capabilities: [
                    'Read',
                    'Write',
                ],
                defaultPrompt: [
                    ...STARTER_PROMPTS,
                ],
                logo: `./${ICON}`,
                composerIcon: `./${ICON}`,
                websiteURL: repository,
                supportURL: `${repository}/issues`,
                privacyPolicyURL: `${repository}/blob/master/PRIVACY.md`,
                termsOfServiceURL: `${repository}/blob/master/LICENSE`,
            },
        },
        '.antigravity-plugin/plugin.json': {
            ...common,
            skills: './',
            displayName: DISPLAY_NAME,
            logo: ICON,
            suggestedPrompts: [
                ...STARTER_PROMPTS,
            ],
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
 * @param {string} root - The folder the reported path is relative to.
 * @param {string} file - Absolute path.
 * @param {string | Buffer} content - The content.
 * @param {string[]} written - Collects the relative paths that differed.
 * @returns {void}
 */
function writeIfChanged(root, file, content, written) {
    if (fs.existsSync(file) && fs.readFileSync(file).equals(Buffer.from(content))) return;
    written.push(normalizePath(path.relative(root, file)));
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
 * Brings the command entries of the engine folder in line with its router. Writes only what
 * differs, and nothing in a dry run.
 *
 * @returns {string[]} Engine-relative paths that differed: written or removed, or that would be.
 */
function syncPlugin() {
    const written = [];
    // An engine folder without its router is no plugin (a test fixture of the version event):
    // there is no table to derive the entries from, so the channel has nothing to write.
    if (!fs.existsSync(enginePath('SKILL.md'))) return written;
    const names = new Set();
    for (const command of readCommands()) {
        const file = `${command.name}.md`;
        names.add(file);
        writeIfChanged(
            enginePath(),
            enginePath(COMMANDS_DIR, file),
            commandEntry(command),
            written,
        );
    }
    removeStaleEntries(names, written);
    return written;
}

// ───────────────────────────────────────────────────────────────────────────
// Distribution Tree
// ───────────────────────────────────────────────────────────────────────────

/**
 * The files of the engine folder, as its manifest of fingerprints lists them, with their bytes.
 * A file that differs from its fingerprint stops the build: a distribution never ships a tree
 * its own integrity check would refuse.
 *
 * @returns {Map<string, Buffer>} Bytes by engine-relative path, the version file among them.
 * @throws {Error} When the manifest is behind the folder.
 */
function engineFiles() {
    const listed = JSON.parse(fs.readFileSync(enginePath('.checksums'), 'utf8'));
    const files = new Map();
    for (const [rel, expected] of Object.entries(listed)) {
        const file = enginePath(...rel.split('/'));
        if (!fs.existsSync(file) || hashFile(file) !== expected) {
            throw new Error(
                `'${rel}' differs from the manifest of fingerprints; run update-engine-meta first`,
            );
        }
        files.set(rel, fs.readFileSync(file));
    }
    files.set('.version', fs.readFileSync(enginePath('.version')));
    return files;
}

/**
 * @param {Map<string, Buffer>} files - Every file of the distribution but the manifest itself.
 * @returns {string} The manifest of fingerprints, in the byte order of the paths as UTF-8.
 */
function fingerprints(files) {
    const entries = [
        ...files,
    ]
        .filter(([rel]) => rel !== '.version')
        .sort(([a], [b]) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8')))
        .map(([rel, bytes]) => [
            rel,
            crypto.createHash('sha256').update(bytes).digest('hex'),
        ]);
    return `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`;
}

/**
 * Refuses a folder that holds something other than an earlier distribution: the build removes
 * the files it does not write, and must never remove a person's.
 *
 * @param {string} dir - Absolute folder.
 * @returns {string[]} The files it holds, relative, forward slashes (`.git/` left out).
 * @throws {Error} When it holds files and no manifest of this plugin.
 */
function earlierDistribution(dir) {
    if (!fs.existsSync(dir)) return [];
    const held = getAllFiles(dir, [
        '.git',
    ]).map((file) => normalizePath(path.relative(dir, file)));
    if (held.length === 0) return held;
    const ours = [
        '.claude-plugin',
        '.codex-plugin',
    ].some((folder) => {
        try {
            const file = path.join(dir, folder, 'plugin.json');
            return JSON.parse(fs.readFileSync(file, 'utf8')).name === PLUGIN_NAME;
        } catch {
            return false; // No manifest: not a distribution.
        }
    });
    if (!ours) {
        throw new Error(`'${dir}' holds files that are not an earlier distribution of the plugin`);
    }
    return held;
}

/**
 * @returns {Map<string, Buffer>} The readme, the license and the icon of a listing.
 */
function listingFiles() {
    return new Map(
        Object.entries(LISTING_SOURCES).map(([rel, source]) => [
            rel,
            fs.readFileSync(source),
        ]),
    );
}

/** @param {Record<string, unknown>} manifest - A manifest. @returns {Buffer} Its file. */
function manifestFile(manifest) {
    return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
}

/**
 * Makes a folder hold exactly the files given: writes what differs and removes what an earlier
 * distribution holds and this one does not.
 *
 * @param {string} dir - The folder to write.
 * @param {() => Map<string, Buffer>} collect - The files, by their path in the folder.
 * @returns {string[]} Paths relative to the folder that differed, or that would.
 * @throws {Error} When the folder is not ours or the files cannot be collected.
 */
function writeTree(dir, collect) {
    const target = path.resolve(dir);
    const held = earlierDistribution(target);
    const files = collect();

    const written = [];
    for (const [rel, bytes] of files) {
        writeIfChanged(target, path.join(target, ...rel.split('/')), bytes, written);
    }
    for (const rel of held.filter((rel) => !files.has(rel))) {
        if (!isDryRun()) fs.unlinkSync(path.join(target, ...rel.split('/')));
        written.push(rel);
    }
    return written;
}

/** @returns {Record<string, Record<string, unknown>>} The manifests of the engine at hand. */
function currentManifests() {
    const version = fs.readFileSync(enginePath('.version'), 'utf8').trim();
    return manifests(version, readRepository());
}

/**
 * Writes the distribution tree: the engine's files, the plugin manifests, the listing files, the
 * line-ending attributes and the manifest of fingerprints that covers them.
 *
 * @param {string} dir - The folder to write.
 * @returns {string[]} Paths relative to the folder that differed, or that would.
 * @throws {Error} When the engine folder is behind its manifest or the folder is not ours.
 */
function buildDist(dir) {
    return writeTree(dir, () => {
        const files = new Map([
            ...engineFiles(),
            ...listingFiles(),
        ]);
        for (const [rel, manifest] of Object.entries(currentManifests())) {
            files.set(rel, manifestFile(manifest));
        }
        files.set('.gitattributes', Buffer.from(DIST_ATTRIBUTES));
        files.set('.checksums', Buffer.from(fingerprints(files)));
        return files;
    });
}

/**
 * Writes the tree that is zipped and uploaded to the directory of ChatGPT and Codex: the engine
 * folder as it is under `skills/magicspec/`, the Codex manifest and the listing files at the root.
 *
 * @param {string} dir - The folder to write.
 * @returns {string[]} Paths relative to the folder that differed, or that would.
 * @throws {Error} When the engine folder is behind its manifest or the folder is not ours.
 */
function buildCodexUpload(dir) {
    return writeTree(dir, () => {
        const files = listingFiles();
        const engine = engineFiles();
        engine.set('.checksums', fs.readFileSync(enginePath('.checksums')));
        for (const [rel, bytes] of engine) files.set(`skills/${PLUGIN_NAME}/${rel}`, bytes);
        const manifest = currentManifests()['.codex-plugin/plugin.json'];
        files.set(
            '.codex-plugin/plugin.json',
            manifestFile({
                ...manifest,
                skills: './skills/',
            }),
        );
        return files;
    });
}

// ───────────────────────────────────────────────────────────────────────────
// Execution
// ───────────────────────────────────────────────────────────────────────────

if (require.main === module) {
    try {
        const { values, errors } = parseFlags(process.argv.slice(2), {
            valueFlags: [
                '--dist',
                '--codex',
            ],
        });
        if (errors.length > 0) throw new Error(errors[0]);
        const dist = values['--dist'];
        const codex = values['--codex'];
        if (dist && codex) throw new Error('--dist and --codex write different trees: name one');
        let written;
        if (dist) written = buildDist(dist);
        else if (codex) written = buildCodexUpload(codex);
        else written = syncPlugin();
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
    buildCodexUpload,
    buildDist,
    syncPlugin,
};
