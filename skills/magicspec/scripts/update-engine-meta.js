#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('update-engine-meta', module);

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const {
    writeFileSafe,
    hasEngineWriteTooling,
    engineRoot,
    engineRel,
    maintenanceScript,
    resolveProjectRoot,
} = require('./utils');
const diagnostics = require('./lib/diagnostics');
const {
    compareWithManifest,
    installationRemedy,
    linksOfEngine,
    remedies,
} = require('./lib/engine-integrity');
const hosts = require('./lib/hosts');

// ═══════════════════════════════════════════════════════════════════════════
// ENGINE META UPDATER
// ═══════════════════════════════════════════════════════════════════════════

const magicDir = engineRoot();
const ENGINE_REL = engineRel();
const projectRoot = resolveProjectRoot();
const versionPath = path.join(magicDir, '.version');

// Arguments parsing
const args = process.argv.slice(2);
let checkOnly = false;

for (let i = 0; i < args.length; i++) {
    if (args[i] === '--check') {
        checkOnly = true;
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Core Logic
// ───────────────────────────────────────────────────────────────────────────

/**
 * Regenerates the host projections that already exist in the project (the rule copy,
 * the pointer block) from the engine folder they were made from.
 *
 * A projection is only ever refreshed, never created: which hosts a project serves is
 * the decision of `init --host`. Run on every write invocation, so an edit to the rule
 * source cannot leave a stale copy behind.
 *
 * @returns {void}
 */
function refreshHostProjections() {
    const refreshed = hosts.refreshProjections(projectRoot);
    if (refreshed.length === 0) {
        console.log('ℹ️ No host projection to refresh.');
        return;
    }
    for (const row of refreshed) {
        console.log(`🔁 Refreshed projection: ${row.path}`);
    }
}

/**
 * Handles a missing checksum manifest without masking release drift.
 *
 * @returns {void}
 */
function handleMissingChecksums() {
    if (checkOnly) failCheckOnly(`${ENGINE_REL}/.checksums missing.`);
    console.log('⚠️ Checksums missing. Initializing...');
    runGenerateChecksums();
}

/**
 * Reports engine files whose only differences are line endings.
 *
 * @param {string[]} files - Engine-relative paths.
 * @returns {void}
 */
function reportLineEndingOnly(files) {
    if (files.length === 0) return;
    console.log(
        `ℹ️  ${files.length} engine file(s) differ from the release only in line endings; they are treated as unchanged. ` +
            `To keep the release bytes on checkout, add \`/${ENGINE_REL}/** -text\` to .gitattributes.`,
    );
}

/**
 * Names each file that differs from the manifest.
 *
 * @param {import('./lib/engine-integrity').Comparison} comparison
 * @returns {boolean} Whether any does.
 */
function reportDrift({ modified, added, missing }) {
    const changed = [
        ...modified.map(({ file, unreadable }) =>
            unreadable ? `${file} (cannot be read: ${unreadable})` : file,
        ),
        ...added,
    ];
    for (const file of changed) console.log(`✨ Detected change in: ${file}`);
    for (const file of missing) console.log(`🗑️  Missing engine file: ${file}`);
    return changed.length + missing.length > 0;
}

/**
 * Ends a read-only check that failed, with the remedy of this installation.
 *
 * @param {string} what - What is wrong, as a sentence.
 * @returns {never}
 */
function failCheckOnly(what) {
    const { canRunC14, c14Fix, restoreHint } = remedies();
    console.error(`❌ ${what} ${canRunC14 ? `Run \`${c14Fix}\` to resolve.` : restoreHint}`);
    process.exit(1);
}

/**
 * Runs one step of the write branch that lives in the maintenance scripts, when they are
 * present; otherwise warns and records the finding. The only sanctioned reach from the
 * engine into the maintenance scripts: a lazy load behind an existence check.
 *
 * @param {string} file - The maintenance script's file name.
 * @param {(loaded: any) => void} run - Calls the loaded module.
 * @param {{code: string, skipped: string}} absent - The finding's code and what was skipped.
 * @returns {void}
 */
function runMaintenanceStep(file, run, absent) {
    const scriptPath = maintenanceScript(file);
    if (fs.existsSync(scriptPath)) {
        run(require(scriptPath));
        return;
    }
    console.warn(`⚠️  scripts/${file} not found — skipping ${absent.skipped} (dev repo only).`);
    diagnostics.record({
        severity: 'warning',
        source: 'update-engine-meta',
        code: absent.code,
        message: `scripts/${file} not found; ${absent.skipped} skipped (dev repo only).`,
    });
}

/**
 * Refreshes the engine version snapshot when the maintenance script is available.
 *
 * @returns {void}
 */
function syncEngineVersionSnapshot() {
    runMaintenanceStep('sync-engine-snapshot.js', (syncEngineSnapshot) => syncEngineSnapshot(), {
        code: 'SNAPSHOT_SYNC_UNAVAILABLE',
        skipped: 'the Engine Version snapshot sync',
    });
}

/**
 * Regenerates the command entries of the engine folder from its router, when the maintenance
 * script is available. Runs before the
 * manifest of fingerprints is written, so the manifest covers what it wrote.
 *
 * @returns {void}
 */
function syncPluginChannel() {
    runMaintenanceStep(
        'sync-plugin.js',
        ({ syncPlugin }) => {
            for (const rel of syncPlugin()) console.log(` ✅ Plugin: ${rel}`);
        },
        {
            code: 'PLUGIN_SYNC_UNAVAILABLE',
            skipped: 'the plugin command entries',
        },
    );
}

/**
 * Ends the version event, before anything is written, over what the manifest cannot state: raising
 * the version would resolve nothing, and the next check would fail again.
 *
 * @param {import('./lib/engine-integrity').Comparison} comparison
 * @returns {void}
 */
function refuseWhatCannotBeStated({ modified }) {
    const found = [
        ...modified
            .filter(({ unreadable }) => unreadable)
            .map(({ file, unreadable }) => `${file} cannot be read (${unreadable})`),
        ...linksOfEngine().map(
            (file) => `${file} is a link: remove it, or put the file itself in its place`,
        ),
    ];
    if (found.length === 0) return;
    console.error(
        '❌ Nothing was changed: the manifest states neither a link nor a file that cannot be read.',
    );
    for (const line of found) console.error(`   ${line}`);
    process.exit(1);
}

/**
 * Resolves detected engine drift by reporting it or updating the release metadata.
 *
 * @param {import('./lib/engine-integrity').Comparison} comparison
 * @returns {void}
 */
function resolveEngineDrift(comparison) {
    if (checkOnly) failCheckOnly('Engine drift detected.');
    if (!hasEngineWriteTooling()) refuseUserInstallWrite();
    refuseWhatCannotBeStated(comparison);
    bumpVersion();
    refreshHostProjections();
    syncEngineVersionSnapshot();
    syncPluginChannel();
    runGenerateChecksums();
    console.log('✅ Engine metadata and version updated.');
}

/**
 * Updates the engine metadata: checksums and version.
 *
 * @returns {void}
 */
function updateEngineMeta() {
    console.log('🔍 Checking engine integrity...');

    const comparison = compareWithManifest();
    if (comparison.manifestMissing) {
        handleMissingChecksums();
        return;
    }
    reportLineEndingOnly(comparison.endingsOnly.map(({ file }) => file));
    if (reportDrift(comparison)) {
        resolveEngineDrift(comparison);
        return;
    }
    console.log('ℹ️ No changes detected in ' + ENGINE_REL + '/ (checksum-tracked engine core).');
}

/**
 * Bumps the patch version in the engine folder's `.version`.
 * @returns {string} The new version string.
 */
function bumpVersion() {
    if (!fs.existsSync(versionPath)) {
        writeFileSafe(versionPath, '1.0.0');
        return '1.0.0';
    }

    const currentVersion = fs.readFileSync(versionPath, 'utf8').trim();
    const parts = currentVersion.split('.');
    if (parts.length === 3) {
        parts[2] = parseInt(parts[2], 10) + 1;
        const newVersion = parts.join('.');
        if (writeFileSafe(versionPath, newVersion)) {
            console.log(`📈 Version bumped: ${currentVersion} -> ${newVersion}`);
        } else {
            console.log(`🧪 [dry-run] would bump version: ${currentVersion} -> ${newVersion}`);
        }
        return newVersion;
    }
    return currentVersion;
}

/**
 * Executes the checksum generation script. The manifest builder lives in
 * scripts/ (developer-only tool); user installations ship .checksums
 * pre-generated and never regenerate. Falls back to a graceful warning if
 * the maintenance folder is absent so a user-side accidental drift surfaces a clear message
 * instead of a missing-file crash.
 */
function runGenerateChecksums() {
    const scriptPath = maintenanceScript('generate-checksums.js');
    if (!hasEngineWriteTooling()) {
        console.warn(
            '⚠️  generate-checksums.js not found at scripts/ — this is a user installation.',
        );
        console.warn('   Engine writes (checksums regeneration) are a developer operation.');
        console.warn(`   ${installationRemedy()}`);
        diagnostics.record({
            severity: 'warning',
            source: 'update-engine-meta',
            code: 'CHECKSUM_TOOLING_UNAVAILABLE',
            message:
                'scripts/generate-checksums.js not found (user installation); checksum regeneration skipped.',
            remedy: installationRemedy(),
        });
        return;
    }
    execFileSync(
        process.execPath,
        [
            scriptPath,
            '--dir',
            magicDir,
        ],
        {
            stdio: 'inherit',
        },
    );
}

/**
 * Refuses the write branch in a user installation: nothing is bumped,
 * synced or regenerated, and the process exits non-zero. The standard
 * "this is a user installation" guidance (and its diagnostics finding) comes
 * from {@link runGenerateChecksums}, which does nothing else there — drift that
 * cannot be resolved must not read as success.
 *
 * @returns {never}
 */
function refuseUserInstallWrite() {
    runGenerateChecksums();
    console.error(
        '❌ Engine drift not resolved: nothing was changed (version and .checksums untouched).',
    );
    process.exit(1);
}

// Execute
try {
    updateEngineMeta();
} catch (error) {
    console.error(`❌ Failed to update engine meta: ${error.message}`);
    process.exit(1);
}
