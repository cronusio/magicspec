// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// THE ENGINE FOLDER AGAINST ITS MANIFEST
// ═══════════════════════════════════════════════════════════════════════════
//
// Both pre-flights ask the same question — `check-prerequisites` and, for the workflows that read
// a set, `check-docs` — so the comparison and the remedy it names live here once. Read-only.

const fs = require('node:fs');
const path = require('node:path');
const {
    hashFile,
    normalizePath,
    hasEngineWriteTooling,
    describeManifestDelta,
    engineRoot,
    engineRel,
    executorHint,
} = require('../utils');

/** The most files the one warning line names. */
const NAMED_FILES = 3;

/**
 * @typedef {object} Comparison
 * @property {boolean} manifestMissing
 * @property {{ file: string, delta: ReturnType<typeof describeManifestDelta> }[]} modified
 * @property {string[]} missing
 * @property {{ file: string, found: string }[]} endingsOnly - Files whose bytes equal the
 *   manifest's once line endings are normalized: a checkout that converts line endings
 *   (autocrlf) does this to every file. Not drift.
 */

/**
 * Compares every file the manifest lists with the file on disk.
 * @returns {Comparison}
 * @throws {Error} When the manifest or a listed file cannot be read.
 */
function compareWithManifest() {
    const engine = engineRoot();
    const manifest = path.join(engine, '.checksums');
    /** @type {Comparison} */
    const result = {
        manifestMissing: !fs.existsSync(manifest),
        modified: [],
        missing: [],
        endingsOnly: [],
    };
    if (result.manifestMissing) return result;
    for (const [relPath, storedHash] of Object.entries(
        JSON.parse(fs.readFileSync(manifest, 'utf8')),
    )) {
        if (relPath === '.checksums') continue;
        const file = normalizePath(relPath);
        const fullPath = path.join(engine, relPath);
        // A listed file that is gone is drift of the same kind as an edited one — the update
        // check reports it, so the two must agree.
        if (!fs.existsSync(fullPath)) {
            result.missing.push(file);
        } else if (hashFile(fullPath) !== storedHash) {
            const delta = describeManifestDelta(fullPath, String(storedHash));
            if (delta?.lineEndingsOnly)
                result.endingsOnly.push({
                    file,
                    found: delta.found,
                });
            else
                result.modified.push({
                    file,
                    delta,
                });
        }
    }
    return result;
}

/**
 * The remedy an integrity failure names depends on what this installation can do. The developer
 * repository can bless an intentional engine edit through C14 (`update-engine-meta`). A user
 * installation cannot regenerate the manifest — and must not, since that would mask the change —
 * so its only remedy is a restore, and there is no automated fix to suggest.
 * @returns {{ canRunC14: boolean, c14Fix: string, restoreHint: string }}
 */
function remedies() {
    return {
        canRunC14: hasEngineWriteTooling(),
        c14Fix: `${executorHint()} update-engine-meta`,
        restoreHint: `Restore ${engineRel()}/ from the release archive; do not regenerate .checksums.`,
    };
}

/**
 * The one warning line of an altered engine, for a script whose output a workflow reads.
 * @returns {string | null} Null when the folder matches its manifest, and when it cannot be
 *   compared: a warning must never become the failure of the script that prints it.
 */
function warningLine() {
    try {
        const { manifestMissing, modified, missing } = compareWithManifest();
        const altered = [
            ...modified.map(({ file }) => `${file} (modified)`),
            ...missing.map((file) => `${file} (missing)`),
        ];
        if (!manifestMissing && altered.length === 0) return null;
        const rest = altered.length - NAMED_FILES;
        const what = manifestMissing
            ? `'${engineRel()}/.checksums' is missing.`
            : `${altered.length} file(s) of ${engineRel()}/ differ from its manifest: ${altered.slice(0, NAMED_FILES).join(', ')}${rest > 0 ? ` and ${rest} more` : ''}.`;
        const { canRunC14, c14Fix, restoreHint } = remedies();
        return `[ENGINE_INTEGRITY] ${what} ${canRunC14 ? `Run \`${c14Fix}\`.` : restoreHint} A warning, no finding of the set.`;
    } catch {
        return null;
    }
}

module.exports = {
    compareWithManifest,
    remedies,
    warningLine,
};
