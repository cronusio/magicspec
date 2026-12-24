// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const git = require('./git-utils');
const { setting } = require('./settings');
const { STATE_DIR_NAME, normalizePath, readTextIfPresent, writeFileSafe } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// WHAT A REVIEW HAS JUDGED (So That a Repeated One Reads Only What Changed)
// ═══════════════════════════════════════════════════════════════════════════
//
// A review of a diff that begins from nothing each time never ends: the repair of its findings is a
// new diff. The content of each file a review judged is kept by the id git gives it, which is the
// same before and after a commit, beside the one the file had at the base, since what was read is
// the way from the one to the other. The next review names the files of which both are the same and
// reads the rest. The state folder is left out: its records are what the code is judged against.
// So is the version the finalization raises, or each review would leave one file to the next.

/**
 * @typedef {Record<string, string | null>} Contents - The id of each file's content by its path; null
 *   for one that could not be read, which stands for no judgement.
 */

/**
 * @typedef {Record<string, { id: string | null, base: string | null }>} Changes - By path, the
 *   content of each file now and at the base of the diff.
 */

/**
 * @typedef {object} Judged
 * @property {Changes | null} pending - The files a review in progress was given.
 * @property {Record<string, { id: string, base: string | null, record: string }>} judged - By path,
 *   the contents judged last and the record that holds the judgement.
 */

/**
 * @typedef {object} Scope
 * @property {string[]} judge - The changed files no review has judged as they are, sorted.
 * @property {string[]} standing - The changed files that stand as a review judged them, sorted.
 * @property {string[]} records - The numbers of those reviews, the oldest first.
 * @property {number} own - How many files of the engine's own records the diff holds; none is judged.
 */

/** Stands in the place of a content id for a file that is not there. */
const REMOVED = 'removed';

/**
 * @param {string} wsDir - Absolute folder of the workspace.
 * @returns {string} The file that keeps what its reviews judged.
 */
function judgedFile(wsDir) {
    return path.join(path.dirname(wsDir), '.cache', 'reviews', `${path.basename(wsDir)}.json`);
}

/**
 * Reads what the reviews of a workspace judged. A file that is absent or cannot be parsed holds
 * nothing: the next review then reads the whole diff, which is never wrong, only longer.
 *
 * @param {string} wsDir
 * @returns {Judged}
 * @throws {Error} When the system does not let the file be read.
 */
function readJudged(wsDir) {
    const text = readTextIfPresent(judgedFile(wsDir)) ?? '{}';
    let kept;
    try {
        kept = JSON.parse(text);
    } catch {
        kept = null;
    }
    return {
        pending: kept?.pending ?? null,
        judged: kept?.judged ?? {},
    };
}

/**
 * @param {string} wsDir
 * @param {Judged} state
 * @returns {void}
 * @throws {Error} When it cannot be written.
 */
function writeJudged(wsDir, state) {
    const file = judgedFile(wsDir);
    fs.mkdirSync(path.dirname(file), {
        recursive: true,
    });
    writeFileSafe(file, `${JSON.stringify(state, null, 2)}\n`);
}

/**
 * @param {string} projectRoot
 * @returns {(rel: string) => boolean} Whether a file, by its path relative to the root, is one of the
 *   engine's own records: the state folder and the version that the finalization writes.
 */
function recordsOf(projectRoot) {
    const version = normalizePath(String(setting(projectRoot, 'finalization.versionPath')));
    return (rel) => rel.startsWith(`${STATE_DIR_NAME}/`) || rel === version;
}

/**
 * @param {string} file
 * @returns {import('node:fs').Stats | undefined} What stands at a path, a link as itself; undefined
 *   when nothing does, a path that leads through a file included.
 * @throws {Error} When the system does not let it be looked at.
 */
function entryAt(file) {
    try {
        return fs.lstatSync(file);
    } catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined;
        throw error;
    }
}

/**
 * The files of a diff, each with the id of its content.
 *
 * @param {string} projectRoot
 * @param {string[]} files - Relative to the root.
 * @param {string | null} head - The commit whose content is meant; null for the working tree.
 * @returns {Contents}
 * @throws {Error} When git does not list the commit, or a link cannot be read.
 */
function contentsOf(projectRoot, files, head) {
    if (head) {
        const ids = git.treeIds(projectRoot, head);
        return Object.fromEntries(
            files.map((rel) => [
                rel,
                ids.get(rel) ?? REMOVED,
            ]),
        );
    }
    const entries = files.map((rel) => ({
        rel,
        entry: entryAt(path.join(projectRoot, rel)),
    }));
    const ids = git.fileIds(
        projectRoot,
        entries.filter(({ entry }) => entry?.isFile()).map(({ rel }) => rel),
    );
    return Object.fromEntries(
        entries.map(({ rel, entry }) => [
            rel,
            !entry
                ? REMOVED
                : entry.isSymbolicLink()
                  ? `link ${fs.readlinkSync(path.join(projectRoot, rel))}`
                  : (ids.get(rel) ?? null),
        ]),
    );
}

/**
 * @param {string} projectRoot
 * @param {string[]} files - Relative to the root.
 * @param {string | null} base - The commit the diff is taken against; null before the first one.
 * @param {string | null} head - The other end; null for the working tree.
 * @returns {Changes}
 * @throws {Error} When git does not list a commit, or a file cannot be looked at.
 */
function changesOf(projectRoot, files, base, head) {
    const now = contentsOf(projectRoot, files, head);
    const before = base ? contentsOf(projectRoot, files, base) : {};
    return Object.fromEntries(
        files.map((rel) => [
            rel,
            {
                id: now[rel],
                base: before[rel] ?? REMOVED,
            },
        ]),
    );
}

/**
 * Splits the files of a diff into those to judge and those that stand as judged.
 *
 * @param {Changes} changes
 * @param {Judged['judged']} judged
 * @returns {{ judge: string[], standing: string[], records: string[] }}
 */
function splitJudged(changes, judged) {
    const stands = (/** @type {string} */ rel) =>
        changes[rel].id !== null &&
        judged[rel]?.id === changes[rel].id &&
        judged[rel].base === changes[rel].base;
    const standing = Object.keys(changes).filter(stands).sort();
    return {
        judge: Object.keys(changes)
            .filter((rel) => !stands(rel))
            .sort(),
        standing,
        records: [
            ...new Set(standing.map((rel) => judged[rel].record)),
        ].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))),
    };
}

/**
 * Names what a review has to judge, and keeps the content it is given until its record is written.
 *
 * @param {{ projectRoot: string, wsDir: string, files: string[], base: string | null, head: string | null, whole: boolean }} diff
 *   - `whole` judges each file again: what stood of them stands no longer.
 * @returns {Scope}
 * @throws {Error} When what was judged cannot be read or written.
 */
function openReview({ projectRoot, wsDir, files, base, head, whole }) {
    const { judged } = readJudged(wsDir);
    const isRecord = recordsOf(projectRoot);
    const pending = changesOf(
        projectRoot,
        files.filter((rel) => !isRecord(rel)),
        base,
        head,
    );
    if (whole) for (const rel of Object.keys(pending)) delete judged[rel];
    writeJudged(wsDir, {
        pending,
        judged,
    });
    return {
        ...splitJudged(pending, judged),
        own: files.filter(isRecord).length,
    };
}

/**
 * Takes the files a review was given as judged by its record.
 *
 * @param {string} wsDir
 * @param {string} record - `R{n}`.
 * @returns {number | null} How many files the record judged; null when no review was opened.
 * @throws {Error} When what was judged cannot be read or written.
 */
function closeReview(wsDir, record) {
    const { pending, judged } = readJudged(wsDir);
    if (pending === null) return null;
    const { judge } = splitJudged(pending, judged);
    for (const rel of judge) {
        const { id, base } = pending[rel];
        if (id !== null)
            judged[rel] = {
                id,
                base,
                record,
            };
    }
    writeJudged(wsDir, {
        pending: null,
        judged,
    });
    return judge.length;
}

/**
 * Whether a file of the working tree is not as a review judged it, against the base that a review
 * without a reference takes. A workspace whose reviews left nothing asks git for nothing.
 *
 * @param {string} projectRoot
 * @param {string} wsDir
 * @param {string[]} files - Changed files, relative to the root.
 * @returns {boolean}
 */
function holdsUnjudged(projectRoot, wsDir, files) {
    const { judged } = readJudged(wsDir);
    if (files.some((rel) => !judged[rel])) return true;
    const { base } = git.reviewBase(projectRoot);
    return splitJudged(changesOf(projectRoot, files, base, null), judged).judge.length > 0;
}

/**
 * The newest review of a diff and how it ended.
 *
 * @param {string} wsDir
 * @returns {{ record: string, verdict: 'pass' | 'fail' | null } | null} `verdict` is null for a
 *   record that states none; null when no diff was reviewed.
 */
function newestVerdict(wsDir) {
    const dir = path.join(wsDir, 'reviews');
    const numbers = (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
        .map((name) => /^R(\d+)\.md$/.exec(name)?.[1])
        .filter((n) => n !== undefined)
        .map(Number)
        .sort((a, b) => b - a);
    for (const n of numbers) {
        const text = readTextIfPresent(path.join(dir, `R${n}.md`)) ?? '';
        if (!/\*\*Target:\*\* diff\b/.test(text)) continue;
        const verdict = /^## Verdict\s+`?(pass|fail)\b/m.exec(text)?.[1];
        return {
            record: `R${n}`,
            verdict: verdict === 'pass' || verdict === 'fail' ? verdict : null,
        };
    }
    return null;
}

module.exports = {
    openReview,
    closeReview,
    holdsUnjudged,
    newestVerdict,
};
