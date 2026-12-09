#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('record-engine-snapshot', module);

const fs = require('fs');
const path = require('path');
const { engineRoot, resolveProjectRoot, STATE_DIR_NAME, writeFileSafe } = require('./utils');

// ═══════════════════════════════════════════════════════════════════════════
// RECORD ENGINE SNAPSHOT (The Writer of `engineVersion`)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Sets the `engineVersion` key of the registry of workspaces (`.magicspec/workspace.json`) to the
 * engine's current `.version`, the snapshot the upgrade detection of the constitution compares
 * against. It is the step `/magicspec analyze` ends with; no other key of the file changes, and a
 * snapshot that already holds the version writes nothing.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js record-engine-snapshot
 */

const SNAPSHOT_KEY = 'engineVersion';

/**
 * Records the snapshot.
 *
 * @param {string} projectRoot - Absolute project root.
 * @returns {number} The exit code.
 */
function record(projectRoot) {
    const registryPath = path.join(projectRoot, STATE_DIR_NAME, 'workspace.json');
    if (!fs.existsSync(registryPath)) {
        console.error(
            `HALT: ${STATE_DIR_NAME}/workspace.json does not exist: there is no registry of workspaces to record the engine version in.`,
        );
        return 1;
    }
    let version;
    try {
        version = fs.readFileSync(path.join(engineRoot(), '.version'), 'utf8').trim();
    } catch {
        version = '';
    }
    if (!version) {
        console.error(
            'HALT: the engine has no readable .version, so there is no version to record.',
        );
        return 1;
    }
    let registry;
    try {
        registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    } catch {
        registry = null;
    }
    if (!registry || typeof registry !== 'object' || Array.isArray(registry)) {
        console.error(`HALT: ${STATE_DIR_NAME}/workspace.json is not a JSON object.`);
        return 1;
    }
    if (registry[SNAPSHOT_KEY] === version) {
        console.log(`Engine snapshot already ${version}.`);
        return 0;
    }
    registry[SNAPSHOT_KEY] = version;
    writeFileSafe(registryPath, `${JSON.stringify(registry, null, 2)}\n`);
    console.log(`Engine snapshot recorded: ${version}.`);
    return 0;
}

if (require.main === module) {
    process.exit(record(resolveProjectRoot()));
}

module.exports = {
    record,
};
