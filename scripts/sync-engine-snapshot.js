#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./cli-guard').guardCli('sync-engine-snapshot', module);

const fs = require('fs');
const path = require('path');
const { enginePath, repoRoot } = require('./engine-path');
const { writeFileSafe } = require(enginePath('scripts', 'utils'));

// ═══════════════════════════════════════════════════════════════════════════
// SCRIPT: SYNC-ENGINE-SNAPSHOT
// ═══════════════════════════════════════════════════════════════════════════
// Dev-repo-only counterpart to the engine snapshot step of /magicspec analyze.
// Engine Upgrade Detection (CONSTITUTION.md §1) compares the engine `.version`
// against the `engineVersion` key of the registry of workspaces
// (`.magicspec/workspace.json`) to catch an *external* engine replacement; in
// this engine's own dev-repo every bump is first-party, so the key is kept
// current directly by update-engine-meta.js (guarded by the same scripts/
// presence check already used for checksum regeneration — consumer installs
// never call this).

const VERSION_PATH = enginePath('.version');
const REGISTRY_PATH = path.join(repoRoot(), '.magicspec', 'workspace.json');
const SNAPSHOT_KEY = 'engineVersion';

// ───────────────────────────────────────────────────────────────────────────
// Snapshot Writer
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reads the registry of workspaces as a plain object.
 *
 * @returns {Record<string, unknown>|null} The parsed registry, or null (after a warning) when
 *     the file is missing, unparseable or not an object.
 */
function readRegistry() {
    if (!fs.existsSync(REGISTRY_PATH)) {
        console.warn(
            '⚠️  .magicspec/workspace.json not found — skipping Engine Version snapshot sync.',
        );
        return null;
    }
    try {
        const parsed = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
        // Falls through to the warning below.
    }
    console.warn(
        '⚠️  .magicspec/workspace.json is not a JSON object — skipping Engine Version snapshot sync.',
    );
    return null;
}

/**
 * Writes the current engine `.version` into the `engineVersion` key of
 * `.magicspec/workspace.json`, adding the key when it is missing and touching no other key.
 * Non-blocking by contract: called from inside an engine version bump that must complete regardless of
 * the state of this file, so a missing or unreadable registry warns and returns rather than
 * throwing.
 *
 * @returns {void}
 */
function sync() {
    if (!fs.existsSync(VERSION_PATH)) {
        console.warn('⚠️  Engine .version not found — skipping Engine Version snapshot sync.');
        return;
    }
    const version = fs.readFileSync(VERSION_PATH, 'utf8').trim();

    const registry = readRegistry();
    if (!registry) return;
    if (registry[SNAPSHOT_KEY] === version) return;

    registry[SNAPSHOT_KEY] = version;
    if (writeFileSafe(REGISTRY_PATH, `${JSON.stringify(registry, null, 2)}\n`)) {
        console.log(` ✅ Engine Version snapshot synced: ${version}`);
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Execution
// ───────────────────────────────────────────────────────────────────────────

if (require.main === module) {
    sync();
}

module.exports = sync;
