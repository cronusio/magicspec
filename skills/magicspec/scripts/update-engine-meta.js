#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('update-engine-meta', module);

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const {
    hashFileSafe,
    getAllFiles,
    normalizePath,
    writeFileSafe,
    VOLATILE_STATE_FILES,
    loadGitignore,
    BUILD_NOISE_DIRS,
    hasEngineWriteTooling,
    describeManifestDelta,
    engineRoot,
    engineRel,
    executorHint,
    maintenanceScript,
    resolveProjectRoot,
} = require('./utils');
const diagnostics = require('./lib/diagnostics');
const hosts = require('./lib/hosts');

// ═══════════════════════════════════════════════════════════════════════════
// ENGINE META UPDATER (C14 Compliance)
// ═══════════════════════════════════════════════════════════════════════════

const magicDir = engineRoot();
const ENGINE_REL = engineRel();
const projectRoot = resolveProjectRoot();
const versionPath = path.join(magicDir, '.version');
const checksumsPath = path.join(magicDir, '.checksums');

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
 * the pointer block) from the engine folder they were made from, and removes the command
 * entries an earlier installation left.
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
        console.log(
            row.kind === 'command'
                ? `🗑️  Removed retired command entry: ${row.path}`
                : `🔁 Refreshed projection: ${row.path}`,
        );
    }
}

/**
 * Handles a missing checksum manifest without masking release drift.
 *
 * @returns {void}
 */
function handleMissingChecksums() {
    if (checkOnly) {
        console.error(`❌ ${ENGINE_REL}/.checksums missing. Restore ${ENGINE_REL}/ from origin.`);
        process.exit(1);
    }
    console.log('⚠️ Checksums missing. Initializing...');
    runGenerateChecksums();
}

/**
 * Determines whether a path belongs in the checksum comparison.
 *
 * @param {string} rel - Engine-relative path.
 * @param {string} fullPath - Absolute engine file path.
 * @param {object} oldChecksums - Existing checksum manifest.
 * @param {function(string): boolean} isGitignored - Project gitignore predicate.
 * @returns {boolean|null} Whether it is manifested, or null when excluded.
 */
function manifestEntryStatus(rel, fullPath, oldChecksums, isGitignored) {
    if (rel === '.checksums' || VOLATILE_STATE_FILES.has(rel)) return null;
    const isManifested = Object.hasOwn(oldChecksums, rel);
    if (!isManifested && isGitignored(normalizePath(path.relative(projectRoot, fullPath))))
        return null;
    return isManifested;
}

/**
 * Compares one eligible engine file with its manifest entry.
 *
 * @param {string} rel - Engine-relative path.
 * @param {string} fullPath - Absolute engine file path.
 * @param {boolean} isManifested - Whether the manifest already lists the path.
 * @param {object} oldChecksums - Existing checksum manifest.
 * @param {{anyChanged: boolean, eolOnly: string[]}} result - Scan state to update.
 * @returns {void}
 */
function compareEngineFile(rel, fullPath, isManifested, oldChecksums, result) {
    const currentHash = hashFileSafe(fullPath);
    if (oldChecksums[rel] === currentHash) return;
    const delta = isManifested ? describeManifestDelta(fullPath, oldChecksums[rel]) : null;
    // A checkout that only changes line endings is unchanged from the release bytes.
    if (delta?.lineEndingsOnly) {
        result.eolOnly.push(rel);
        return;
    }
    console.log(`✨ Detected change in: ${rel}`);
    result.anyChanged = true;
}

/**
 * Adds eligible files from one engine scan zone to the manifest comparison.
 *
 * @param {{dir: string, relBase: string}} zone - Directory and relative-path base.
 * @param {object} oldChecksums - Existing checksum manifest.
 * @param {function(string): boolean} isGitignored - Project gitignore predicate.
 * @param {{anyChanged: boolean, eolOnly: string[], onDisk: Set<string>}} result - Scan state to update.
 * @returns {void}
 */
function scanEngineZone(zone, oldChecksums, isGitignored, result) {
    if (!fs.existsSync(zone.dir)) return;
    const ignoreDirs = [
        'history',
        ...BUILD_NOISE_DIRS,
    ];
    for (const fullPath of getAllFiles(zone.dir, ignoreDirs)) {
        const rel = normalizePath(path.relative(zone.relBase, fullPath));
        const status = manifestEntryStatus(rel, fullPath, oldChecksums, isGitignored);
        if (status === null) continue;
        result.onDisk.add(rel);
        compareEngineFile(rel, fullPath, status, oldChecksums, result);
    }
}

/**
 * Scans the engine folder and compares eligible files with the checksum manifest.
 *
 * @param {object} oldChecksums - Existing checksum manifest.
 * @returns {{anyChanged: boolean, eolOnly: string[], onDisk: Set<string>}} Scan results.
 */
function scanEngineFiles(oldChecksums) {
    const result = {
        anyChanged: false,
        eolOnly: [],
        onDisk: new Set(),
    };
    const isGitignored = loadGitignore(projectRoot);
    scanEngineZone(
        {
            dir: magicDir,
            relBase: magicDir,
        },
        oldChecksums,
        isGitignored,
        result,
    );
    return result;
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
 * Finds manifest entries that were not present in the disk scan and reports each one.
 *
 * @param {object} oldChecksums - Existing checksum manifest.
 * @param {Set<string>} onDisk - Eligible engine paths found on disk.
 * @returns {string[]} Missing engine-relative paths in manifest order.
 */
function reportMissingEngineFiles(oldChecksums, onDisk) {
    const missingFiles = Object.keys(oldChecksums).filter((rel) => !onDisk.has(rel));
    for (const rel of missingFiles) console.log(`🗑️  Missing engine file: ${rel}`);
    return missingFiles;
}

/**
 * Prints the failure guidance for a read-only checksum check.
 *
 * @param {string[]} missingFiles - Manifest entries absent from disk.
 * @returns {never}
 */
function failCheckOnly(missingFiles) {
    if (missingFiles.length > 0) {
        console.error(
            `❌ ${missingFiles.length} file(s) listed in ${ENGINE_REL}/.checksums are absent from disk. ` +
                `Restore ${ENGINE_REL}/ from the release archive.`,
        );
    } else if (hasEngineWriteTooling()) {
        console.error(
            `❌ Engine drift detected. Run \`${executorHint()} update-engine-meta\` to resolve.`,
        );
    } else {
        console.error(
            `❌ Engine drift detected. Restore ${ENGINE_REL}/ from the release archive — ` +
                'do not regenerate .checksums (that would mask the change).',
        );
    }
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
 * Regenerates the plugin manifests and the command entries of the engine folder from its
 * router and its new version, when the maintenance script is available. Runs before the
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
            skipped: 'the plugin manifests and command entries',
        },
    );
}

/**
 * Resolves detected engine drift by reporting it or updating the release metadata.
 *
 * @param {string[]} missingFiles - Manifest entries absent from disk.
 * @returns {void}
 */
function resolveEngineDrift(missingFiles) {
    if (checkOnly) return failCheckOnly(missingFiles);
    if (!hasEngineWriteTooling()) refuseUserInstallWrite();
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
    console.log('🔍 Checking engine integrity (C14)...');

    if (!fs.existsSync(checksumsPath)) {
        handleMissingChecksums();
        return;
    }

    const oldChecksums = JSON.parse(fs.readFileSync(checksumsPath, 'utf8'));
    const scan = scanEngineFiles(oldChecksums);
    reportLineEndingOnly(scan.eolOnly);
    const missingFiles = reportMissingEngineFiles(oldChecksums, scan.onDisk);
    if (scan.anyChanged || missingFiles.length > 0) {
        resolveEngineDrift(missingFiles);
        return;
    }
    console.log('ℹ️ No changes detected in ' + ENGINE_REL + '/ (checksum-tracked engine core).');
}

/**
 * Bumps the patch version in the engine folder's `.version` (C1.7).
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
        console.warn(`   To clear drift: restore ${ENGINE_REL}/ from the release archive.`);
        diagnostics.record({
            severity: 'warning',
            source: 'update-engine-meta',
            code: 'CHECKSUM_TOOLING_UNAVAILABLE',
            message:
                'scripts/generate-checksums.js not found (user installation); checksum regeneration skipped.',
            remedy: `To clear drift: restore ${ENGINE_REL}/ from the release archive.`,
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
 * Refuses the C14 write branch in a user installation: nothing is bumped,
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
