#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('create-workspace', module);

const fs = require('fs');
const path = require('path');
const { engineRoot, resolveProjectRoot, statePath, STATE_DIR_NAME } = require('./utils');
const { writeLiveState } = require('./lib/doc-set-state');

// ═══════════════════════════════════════════════════════════════════════════
// CREATE-WORKSPACE (WI-6)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Atomically registers a new workspace in the document set format and gives it its live state.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js create-workspace --name=<name>
 *     [--description="<text>"] [--default]
 *
 * Per WI-6 atomicity: validates name → provisions .magicspec/{name}/memory/state.md →
 * registers the workspace in workspace.json with `"format": "4"`. Failure of any step rolls
 * back the prior steps so the project state remains consistent. The folder holds only its
 * live state: the documents are written by the first `spec`.
 *
 * @returns {void} Exits process with non-zero on failure.
 */

// ───────────────────────────────────────────────────────────────────────────
// Argument Parsing
// ───────────────────────────────────────────────────────────────────────────

const WORKSPACE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

const args = process.argv.slice(2);
let name = null;
let description = null;
let makeDefault = false;
let dryRun = false;

for (const arg of args) {
    if (arg.startsWith('--name=')) {
        name = arg.slice('--name='.length);
    } else if (arg.startsWith('--description=')) {
        description = arg.slice('--description='.length).replace(/^["']|["']$/g, '');
    } else if (arg === '--default') {
        makeDefault = true;
    } else if (arg === '--dry-run') {
        dryRun = true;
    }
}

if (!name) {
    console.error(
        'Usage: create-workspace --name=<name> [--description="..."] [--default] [--dry-run]',
    );
    process.exit(1);
}

if (!WORKSPACE_NAME_RE.test(name)) {
    console.error(`HALT: Invalid workspace name '${name}'. Must match ${WORKSPACE_NAME_RE}.`);
    process.exit(1);
}

// ───────────────────────────────────────────────────────────────────────────
// Pre-flight (Atomicity Stage 1)
// ───────────────────────────────────────────────────────────────────────────

const projectRoot = resolveProjectRoot();
const designDir = statePath(projectRoot);
const workspaceJsonPath = path.join(designDir, 'workspace.json');
const targetDir = path.join(designDir, name);

if (!fs.existsSync(designDir)) {
    console.error(
        `HALT: '${STATE_DIR_NAME}/' does not exist. Run 'init' first to bootstrap the project.`,
    );
    process.exit(1);
}

if (!fs.existsSync(workspaceJsonPath)) {
    console.error(`HALT: '${STATE_DIR_NAME}/workspace.json' missing. Run 'init' first.`);
    process.exit(1);
}

let workspaceData;
try {
    workspaceData = JSON.parse(fs.readFileSync(workspaceJsonPath, 'utf8'));
} catch (err) {
    console.error(`HALT: Failed to parse workspace.json: ${err.message}`);
    process.exit(1);
}

if (!workspaceData.workspaces || typeof workspaceData.workspaces !== 'object') {
    workspaceData.workspaces = {};
}

if (workspaceData.workspaces[name]) {
    console.error(`HALT: Workspace '${name}' already registered in workspace.json.`);
    process.exit(1);
}

if (fs.existsSync(targetDir)) {
    console.error(
        `HALT: Directory '${STATE_DIR_NAME}/${name}/' already exists but is not registered. Resolve manually before retry.`,
    );
    process.exit(1);
}

// ───────────────────────────────────────────────────────────────────────────
// Atomic Mutation (Stages 2-3 with rollback)
// ───────────────────────────────────────────────────────────────────────────

const templatesDir = path.join(engineRoot(), 'templates');
const statePathShown = `${STATE_DIR_NAME}/${name}/memory/state.md`;

if (dryRun) {
    console.log(`[Dry-Run] Would register workspace '${name}' in workspace.json with format 4.`);
    console.log('[Dry-Run] Would create:');
    console.log(`  - ${statePathShown}`);
    if (makeDefault) console.log(`[Dry-Run] Would set default to '${name}'.`);
    process.exit(0);
}

const created = [];

function rollback(reason) {
    console.error(`HALT: ${reason}. Rolling back partial creation.`);
    for (const p of created.reverse()) {
        try {
            const stat = fs.statSync(p);
            if (stat.isDirectory())
                fs.rmSync(p, {
                    recursive: true,
                    force: true,
                });
            else fs.unlinkSync(p);
        } catch {
            // best-effort rollback
        }
    }
    process.exit(1);
}

try {
    // Stage 2: provision the workspace folder with its live state (the folder is new, so
    // removing it on rollback removes everything written into it)
    created.push(targetDir);
    writeLiveState(targetDir, templatesDir);
} catch (err) {
    rollback(`Failed to provision the workspace folder: ${err.message}`);
}

// Stage 3: register in workspace.json (last — easiest to roll back)
const inferredDescription =
    description || `Workspace '${name}' (auto-created via create-workspace).`;
workspaceData.workspaces[name] = {
    description: inferredDescription,
    format: '4',
};

if (makeDefault) {
    workspaceData.default = name;
}

try {
    const serialized = JSON.stringify(workspaceData, null, 2) + '\n';
    fs.writeFileSync(workspaceJsonPath, serialized);
} catch (err) {
    rollback(`Failed to update workspace.json: ${err.message}`);
}

// ───────────────────────────────────────────────────────────────────────────
// Reporting
// ───────────────────────────────────────────────────────────────────────────

console.log(`✅ Created workspace '${name}'`);
console.log(`   - ${statePathShown}`);
console.log(`   - registered in ${STATE_DIR_NAME}/workspace.json (format 4)`);
if (makeDefault) {
    console.log(`   - set as default workspace`);
}
console.log(
    `(Revert: git restore ${STATE_DIR_NAME}/workspace.json && rm -rf ${STATE_DIR_NAME}/${name})`,
);
