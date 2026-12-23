#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('init', module);

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const {
    normalizePath,
    engineRoot,
    parseFlags,
    resolveProjectRoot,
    STATE_DIR_NAME,
    statePath,
} = require('./utils');
const diagnostics = require('./lib/diagnostics');
const { writeLiveState } = require('./lib/doc-set-state');
const hosts = require('./lib/hosts');
const { writeReadme, readmeLine } = require('./lib/state-readme');
const { SETTINGS_FILE } = require('./lib/settings');

// ═══════════════════════════════════════════════════════════════════════════
// SDD INITIALIZER (Project Bootstrapper)
// ═══════════════════════════════════════════════════════════════════════════

// `--host=<name>[,<name>]` also writes what each named host needs to find the engine
// (the rule and the skill link). An unknown name, or a source that cannot be read, stops the run
// before anything is written.
const { values: initFlags, errors: initFlagErrors } = parseFlags(process.argv.slice(2), {
    valueFlags: [
        '--host',
    ],
});
if (initFlagErrors.length > 0) {
    console.error(`HALT: ${initFlagErrors[0]}`);
    process.exit(1);
}
let requestedHosts = [];
if (initFlags['--host']) {
    const parsed = hosts.parseHosts(initFlags['--host']);
    if (parsed.unknown.length > 0) {
        console.error(
            `HALT: Unknown host '${parsed.unknown.join("', '")}'. Known hosts: ${Object.keys(hosts.HOSTS).join(', ')}.`,
        );
        process.exit(1);
    }
    try {
        hosts.readCommands();
        hosts.readRuleSource();
    } catch (err) {
        console.error(`HALT: ${err.message}`);
        process.exit(1);
    }
    requestedHosts = parsed.hosts;
}

const projectRoot = resolveProjectRoot();
const designDirRaw = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
const designDir = path.resolve(projectRoot, designDirRaw);
const isGlobalRegistry = path.basename(designDir) === STATE_DIR_NAME;

// ───────────────────────────────────────────────────────────────────────────
// Helpers & Logic
// ───────────────────────────────────────────────────────────────────────────

if (!fs.existsSync(path.join(projectRoot, '.git'))) {
    console.log('Note: not a git repository. Proceeding with SDD initialization anyway.');
}

const templatesDir = path.join(engineRoot(), 'templates');

/**
 * Reads a template and replaces placeholders.
 * @param {string} name Template filename.
 * @param {Record<string, string>} placeholders Mapping of keys to values.
 */
function getTemplate(name, placeholders = {}) {
    const filePath = path.join(templatesDir, name);
    if (!fs.existsSync(filePath)) {
        console.warn(`⚠️ Template not found: ${name}. Using empty string.`);
        diagnostics.record({
            severity: 'fix',
            source: 'init',
            code: 'TEMPLATE_MISSING',
            message: `Template not found: ${name}; used an empty string instead.`,
            locus: filePath,
        });
        return '';
    }
    let content = fs.readFileSync(filePath, 'utf8');
    for (const [key, val] of Object.entries(placeholders)) {
        const regex = new RegExp(`{{${key}}}`, 'g');
        content = content.replace(regex, val);
    }
    return content;
}

/** @param {string} p - Absolute path. @returns {string} The path as printed: project-relative, forward slashes. */
const shown = (p) => normalizePath(path.relative(projectRoot, p));

/**
 * Writes the registry of workspaces from its form, unless it is already there. The form registers
 * the first workspace.
 */
function createRegistry() {
    if (!fs.existsSync(designDir))
        fs.mkdirSync(designDir, {
            recursive: true,
        });

    const workspacePath = path.join(designDir, 'workspace.json');
    if (!fs.existsSync(workspacePath)) {
        const content = getTemplate('workspace.json');
        fs.writeFileSync(workspacePath, content);
        console.log(`✅ Created ${shown(workspacePath)}`);
    }
}

/** Writes the settings file from its form, unless it is there. */
function createSettings() {
    const stateDir = path.join(projectRoot, STATE_DIR_NAME);
    const settingsPath = path.join(stateDir, SETTINGS_FILE);
    if (!fs.existsSync(stateDir) || fs.existsSync(settingsPath)) return;
    fs.writeFileSync(settingsPath, getTemplate(SETTINGS_FILE));
    console.log(`✅ Created ${shown(settingsPath)}`);
}

/**
 * Gives a workspace folder its live state, the one file a workspace holds before its first `spec`.
 *
 * @param {string} workspaceDir - Absolute folder of the workspace.
 */
function initWorkspace(workspaceDir) {
    const written = writeLiveState(workspaceDir, templatesDir);
    if (written) console.log(`✅ Created ${shown(written)}`);
}

/**
 * Gives the state folder its readme and prints one line for each outcome but an unchanged one.
 */
function initReadme() {
    const result = writeReadme(statePath(projectRoot));
    const line = readmeLine(result, shown(result.file));
    if (line) console.log(line);
}

if (isGlobalRegistry) createRegistry();
// Whichever workspace is named: the runner names one in every project that is set up.
initReadme();
initWorkspace(isGlobalRegistry ? path.join(designDir, 'main') : designDir);
createSettings();

// Auto-install Git hooks if in a git repo
if (fs.existsSync(path.join(projectRoot, '.git'))) {
    console.log('🔗 Installing Magic Git hooks...');
    const executorPath = path.join(__dirname, 'executor.js');
    // The installer's own words (a hook of the project's, a redirected hooks folder) are the
    // reason worth recording; they are shown as they come and kept for the digest.
    const installed = spawnSync(
        process.execPath,
        [
            executorPath,
            'install-hooks',
        ],
        {
            cwd: projectRoot,
            encoding: 'utf8',
            stdio: [
                'ignore',
                'inherit',
                'pipe',
            ],
        },
    );
    if (installed.stderr) process.stderr.write(installed.stderr);
    if (installed.status !== 0) {
        console.warn('Note: Could not automatically install Git hooks.');
        const reason =
            (installed.stderr || '').split('\n').find((line) => line.trim()) ||
            installed.error?.message ||
            `exit ${installed.status}`;
        diagnostics.record({
            severity: 'warning',
            source: 'init',
            code: 'GIT_HOOKS_NOT_INSTALLED',
            message: `Could not automatically install Git hooks: ${reason.trim()}`,
        });
    }
}

// Host projections: the rule and the skill link for each named host.
const LABELS = {
    written: '✅ Wrote',
    replaced: '♻️  Updated',
    unchanged: '= Unchanged',
    foreign: '⚠️  Left alone (not written by this engine)',
    'in place': '= In place',
    linked: '🔗 Linked',
    conflict: '⚠️  Left alone',
    unlinkable: '⚠️  Could not link',
    plugin: '= Not linked (plugin)',
};
for (const name of requestedHosts) {
    console.log(`🧩 ${hosts.HOSTS[name].label}`);
    for (const row of hosts.projectHost(name, projectRoot)) {
        console.log(
            `   ${LABELS[row.action] || row.action}: ${row.path}${row.detail ? ` — ${row.detail}` : ''}`,
        );
    }
}

// Version-control guidance: the engine and what is generated from it are installed
// dependencies; vendoring the engine instead needs one line so that line-ending conversion
// on another machine cannot make the integrity check fail.
const guidance = hosts.versionControlLines(requestedHosts, projectRoot);
console.log('');
// A project that vendors the engine says so in .gitattributes: its folder stays out of the block.
const ignoreAction = hosts.writeIgnoreBlock(projectRoot, hosts.blockLines(guidance, projectRoot));
console.log(
    ignoreAction === 'skipped'
        ? '📋 .gitignore left as it is (this repository commits the engine); the lines an installed project ignores:'
        : '📋 .gitignore ' +
              (ignoreAction === 'written' ? 'updated' : 'already holds') +
              ' (the engine and what is generated from it are installed, like node_modules/):',
);
for (const line of guidance.ignore) console.log(`   ${line}`);
if (guidance.engineInProject) {
    console.log(
        '   To commit the engine instead (vendoring), take its folder out of the .gitignore block and add to .gitattributes:',
    );
    console.log(`   /${guidance.engineInProject}/** -text`);
}

// The project's own ignore rules must not hide what it is meant to commit.
if (fs.existsSync(path.join(projectRoot, '.git'))) {
    const kept = [
        'workspace.json',
        SETTINGS_FILE,
        'README.md',
        'main/memory/state.md',
    ]
        .map((name) => path.join(projectRoot, STATE_DIR_NAME, name))
        .filter((file) => fs.existsSync(file))
        .map(shown);
    for (const { file, rule } of hosts.ignoredByProject(projectRoot, kept)) {
        console.warn(
            `⚠️  ${file} belongs in version control, and ${rule} ignores it: change that line.`,
        );
    }
}
