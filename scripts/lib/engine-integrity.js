// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// THE ENGINE FOLDER AGAINST ITS MANIFEST
// ═══════════════════════════════════════════════════════════════════════════
//
// Everything that asks whether the engine is altered asks here — the two pre-flights, the integrity
// check and the update — so they agree on what counts, and on the remedy they name. Read-only.

const fs = require('node:fs');
const path = require('node:path');
const {
    hashFile,
    getAllFiles,
    normalizePath,
    loadGitignore,
    resolveProjectRoot,
    realOrNull,
    BUILD_NOISE_DIRS,
    VOLATILE_STATE_FILES,
    isSystemFile,
    hasEngineWriteTooling,
    describeManifestDelta,
    engineRoot,
    engineRel,
    executorHint,
} = require('../utils');

/** The most files the one warning line names. */
const NAMED_FILES = 3;
/** How often, and after how many milliseconds, files that cannot be read are tried again. */
const TRIES = 10;
const TRY_AFTER = 100;
/** Folders in which a file is never one added to the engine. */
const PASSED_OVER = [
    'history',
    ...BUILD_NOISE_DIRS,
];

/**
 * @typedef {object} Comparison
 * @property {boolean} manifestMissing
 * @property {{ file: string, delta: ReturnType<typeof describeManifestDelta>, unreadable?: string }[]} modified
 *   A file that could not be read counts as changed, with the code of the failure.
 * @property {string[]} missing
 * @property {string[]} added
 * @property {{ file: string, found: string }[]} endingsOnly - Files whose bytes equal the
 *   manifest's once line endings are normalized: a checkout that converts line endings
 *   (autocrlf) does this to every file. Not drift.
 */

/**
 * The files of the engine folder that count as part of it, a link among them, wherever it leads. A
 * file the project ignores is no part of the engine it keeps, nor is one a system leaves there.
 * @returns {{fullPath: string, file: string}[]} Each by its path and by that relative to the folder.
 */
function filesOfEngine() {
    // Both are compared by their real paths: a short Windows name or a substituted drive in one
    // spelling alone would put the folder outside the project, where no ignore rule applies.
    const engine = realOrNull(engineRoot()) || engineRoot();
    const root = resolveProjectRoot();
    const realRoot = realOrNull(root) || root;
    const isIgnored = loadGitignore(root);
    return getAllFiles(engine, PASSED_OVER)
        .map((fullPath) => ({
            fullPath,
            file: normalizePath(path.relative(engine, fullPath)),
        }))
        .filter(
            ({ fullPath, file }) =>
                !isSystemFile(file) && !isIgnored(path.relative(realRoot, fullPath)),
        );
}

/**
 * The files of the engine folder that its manifest does not list.
 * @param {Record<string, string>} manifest
 * @returns {string[]} Paths relative to the engine folder.
 */
function addedFiles(manifest) {
    return filesOfEngine()
        .map(({ file }) => file)
        .filter(
            (file) =>
                file !== '.checksums' &&
                !VOLATILE_STATE_FILES.has(file) &&
                !Object.hasOwn(manifest, file),
        );
}

/**
 * The links of the engine folder, one in the place of a listed file included.
 * @returns {string[]} Paths relative to the engine folder.
 */
function linksOfEngine() {
    return filesOfEngine()
        .filter(({ fullPath }) => fs.lstatSync(fullPath).isSymbolicLink())
        .map(({ file }) => file);
}

/**
 * The hashes of files. One that cannot be read is tried again, since another program, a virus scanner
 * or an editor, may hold it for a moment; the wait is one for all of them. A folder is never waited for.
 * @param {string[]} files - Absolute paths.
 * @returns {Map<string, {hash?: string, unreadable?: string}>} By path: the hash, or why there is none.
 */
function hashesOf(files) {
    const found = new Map();
    const unread = (/** @type {string} */ file) => {
        try {
            found.set(file, {
                hash: hashFile(file),
            });
            return false;
        } catch (err) {
            const unreadable = err.code || err.message;
            found.set(file, {
                unreadable,
            });
            return unreadable !== 'EISDIR';
        }
    };
    let left = files.filter(unread);
    for (let tries = TRIES; left.length > 0 && tries > 0; tries--) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, TRY_AFTER);
        left = left.filter(unread);
    }
    return found;
}

/**
 * Compares the engine folder with its manifest, file by file in both directions.
 * @returns {Comparison}
 * @throws {Error} When the manifest cannot be read.
 */
function compareWithManifest() {
    const engine = engineRoot();
    const manifest = path.join(engine, '.checksums');
    /** @type {Comparison} */
    const result = {
        manifestMissing: !fs.existsSync(manifest),
        modified: [],
        missing: [],
        added: [],
        endingsOnly: [],
    };
    if (result.manifestMissing) return result;
    const listed = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    const hashes = hashesOf(
        Object.keys(listed)
            .map((relPath) => path.join(engine, relPath))
            .filter((fullPath) => fs.existsSync(fullPath)),
    );
    for (const [relPath, storedHash] of Object.entries(listed)) {
        if (relPath === '.checksums') continue;
        const file = normalizePath(relPath);
        const fullPath = path.join(engine, relPath);
        // A listed file that is gone is drift of the same kind as an edited one.
        const read = hashes.get(fullPath);
        if (!read) {
            result.missing.push(file);
        } else if (read.unreadable) {
            result.modified.push({
                file,
                delta: null,
                unreadable: read.unreadable,
            });
        } else if (read.hash !== storedHash) {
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
    result.added = addedFiles(listed);
    return result;
}

/**
 * What restores an altered engine in an installation, in the words of every report of one: the
 * command that does it, then the way for an engine the command does not restore.
 * @param {string} [folder] - The engine folder as the report names it.
 * @returns {string}
 */
function installationRemedy(folder = engineRel()) {
    return `Restore ${folder}/ with /magicspec update, or /magicspec update edge for an engine of the branch master; where that command cannot run, leaves the engine alone or gets no answer, restore it from the release archive. Do not regenerate .checksums.`;
}

/**
 * The remedy an integrity failure names depends on what this installation can do. The developer
 * repository can bless an intentional engine edit through `update-engine-meta`. A user
 * installation cannot regenerate the manifest — and must not, since that would mask the change —
 * so its only remedy is a restore, and there is no automated fix to suggest.
 * @returns {{ canRunC14: boolean, c14Fix: string, restoreHint: string }}
 */
function remedies() {
    return {
        canRunC14: hasEngineWriteTooling(),
        c14Fix: `${executorHint()} update-engine-meta`,
        restoreHint: installationRemedy(),
    };
}

/**
 * What is altered in the engine folder, in one clause that names the first files.
 * @returns {string | null} Null when the folder matches its manifest.
 * @throws {Error} When the folder cannot be compared.
 */
function alteration() {
    const { manifestMissing, modified, missing, added } = compareWithManifest();
    if (manifestMissing) return `'${engineRel()}/.checksums' is missing`;
    const altered = [
        ...modified.map(
            ({ file, unreadable }) => `${file} (${unreadable ? 'cannot be read' : 'modified'})`,
        ),
        ...missing.map((file) => `${file} (missing)`),
        ...added.map((file) => `${file} (added)`),
    ];
    if (altered.length === 0) return null;
    const rest = altered.length - NAMED_FILES;
    return `${altered.length} file(s) of ${engineRel()}/ differ from its manifest: ${altered.slice(0, NAMED_FILES).join(', ')}${rest > 0 ? ` and ${rest} more` : ''}`;
}

/**
 * The one warning line of an altered engine, for a script whose output a workflow reads.
 * @returns {string | null} Null when the folder matches its manifest, and when it cannot be
 *   compared: a warning must never become the failure of the script that prints it.
 */
function warningLine() {
    try {
        const what = alteration();
        if (what === null) return null;
        const { canRunC14, c14Fix, restoreHint } = remedies();
        return `[ENGINE_INTEGRITY] ${what}. ${canRunC14 ? `Run \`${c14Fix}\`.` : restoreHint} A warning, no finding of the set.`;
    } catch {
        return null;
    }
}

module.exports = {
    compareWithManifest,
    linksOfEngine,
    alteration,
    installationRemedy,
    remedies,
    warningLine,
};
