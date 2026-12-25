// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { loadDocSet, computePack, revisionOf } = require('../check-docs');
const {
    engineRel,
    isSkippedDir,
    loadGitignore,
    normalizePath,
    BUILD_NOISE_DIRS,
    STATE_DIR_NAME,
} = require('../utils');
const { TEST_FILE, fileNameOf, fileOfRow } = require('./created-files');
const { HOSTS } = require('./hosts');

// ═══════════════════════════════════════════════════════════════════════════
// DOC SET COVERAGE (which requirements of a workspace a task observes)
// ═══════════════════════════════════════════════════════════════════════════
//
// A set's coverage is of its behaviour requirements: one is `covered` when it has an Accept check and the pack of at
// least one task holds it, `unobserved` when it has a check and no pack holds it, and
// `unchecked` when it states no check. A withdrawn requirement is not counted. Its map is
// compared with the code: a path or a file a row names that is not there, and a file of the
// workspace's scope no row holds.

/** The address of a behaviour requirement; a binding unit has a `b` before its number. */
const REQUIREMENT = /^[a-z][a-z0-9_]*\.\d+$/;

/**
 * @typedef {{ address: string, state: 'covered' | 'unobserved' | 'unchecked' }} Requirement
 */

/**
 * The state of every requirement of a set, in the order the set defines them.
 *
 * @param {string} dir - The folder of the workspace.
 * @returns {Requirement[]}
 */
function requirementsOf(dir) {
    const set = loadDocSet(dir);
    const packed = new Set(set.tasks.flatMap((t) => computePack(set, t.address)));
    return [
        ...set.units,
    ]
        .filter(
            ([address, [unit]]) => REQUIREMENT.test(address) && !revisionOf(unit.text)?.withdrawn,
        )
        .map(([address, [unit]]) => {
            if (!/^- Accept:/m.test(unit.text))
                return {
                    address,
                    state: 'unchecked',
                };
            return {
                address,
                state: packed.has(address) ? 'covered' : 'unobserved',
            };
        });
}

/**
 * The folders that hold no file of the product: the state folder, the engine folder when it lies
 * inside the project, and the folders a host reads its copies from.
 *
 * @returns {string[]} Folder paths relative to the project root, each ending in a slash.
 */
function engineFolders() {
    const hosts = Object.values(HOSTS)
        .flatMap((host) => [
            host.skills,
            host.rule.path,
        ])
        .map((p) => p.split('/'))
        .filter((parts) => parts.length > 1 && parts[0].startsWith('.'))
        .map((parts) => parts[0]);
    const engine = engineRel();
    const inside =
        engine !== '.' && !path.isAbsolute(engine)
            ? [
                  engine,
              ]
            : [];
    return [
        ...new Set([
            STATE_DIR_NAME,
            ...hosts,
            ...inside,
        ]),
    ].map((folder) => `${folder}/`);
}

/**
 * The path a map row names, as the walk writes paths; an empty cell and a dash name none.
 *
 * @param {string} cell
 * @returns {string | null}
 */
function rowPath(cell) {
    const text = normalizePath(cell.replace(/`/g, '').trim())
        .replace(/^\.\//, '')
        .replace(/\/+$/, '');
    return text === '' || /^(—|-)$/.test(text) ? null : text;
}

/**
 * A row of the map: its path, and each file its interface cell names with whether it is there.
 *
 * @typedef {{ address: string, path: string, files: { path: string, there: boolean }[] }} MapRow
 */

/**
 * Rows of a map that name a path, in their order, with the files each names.
 *
 * @param {{ address: string, where: string, api: string }[]} mapRows - The rows as the set holds them.
 * @param {string} root - The project root.
 * @returns {MapRow[]}
 */
function rowsWithFiles(mapRows, root) {
    /** @type {string[] | null} */
    let listed = null;
    const everyFile = () => {
        listed ??= projectFiles(root);
        return listed;
    };
    const filesOf = (/** @type {string} */ where, /** @type {string} */ cell) => {
        /** @type {MapRow['files']} */
        const files = [];
        for (const item of cell.split(',')) {
            const name = fileNameOf(item);
            if (name === null) continue;
            const file = fileOfRow(root, where, name, files.at(-1)?.path, everyFile);
            if (file) files.push(file);
        }
        return files;
    };
    return mapRows.flatMap((row) => {
        const where = rowPath(row.where);
        return where === null
            ? []
            : [
                  {
                      address: row.address,
                      path: where,
                      files: filesOf(where, row.api),
                  },
              ];
    });
}

/**
 * The rows of a set's map that name a path, in the order the map holds them.
 *
 * @param {string} dir - The folder of the workspace.
 * @param {string} root - The project root.
 * @returns {MapRow[]}
 */
function mapPathsOf(dir, root) {
    return rowsWithFiles(loadDocSet(dir).mapRows, root);
}

/**
 * Whether a file stands in a folder; the root gives only the files directly in it.
 *
 * @param {string} folder
 * @param {string} file
 * @returns {boolean}
 */
function inFolder(folder, file) {
    return folder === '.' ? !file.includes('/') : file.startsWith(`${folder}/`);
}

/**
 * The row that holds a file: its path is the file or a folder above it. A row at the project's root
 * would hold every file and say nothing, so it holds the folders of the files it names.
 *
 * @param {MapRow[]} rows
 * @param {string} file - Relative to the project root.
 * @returns {MapRow | undefined}
 */
function holdingRow(rows, file) {
    return rows.find((r) =>
        r.path === '.'
            ? r.files.some((named) => inFolder(path.posix.dirname(named.path), file))
            : file === r.path || inFolder(r.path, file),
    );
}

/**
 * What a row names that is not there: its path, or else each file of its interface cell.
 *
 * @param {MapRow} row
 * @param {string} root - The project root.
 * @returns {{ address: string, path: string }[]}
 */
function missingOf(row, root) {
    const gone = fs.existsSync(path.join(root, row.path))
        ? row.files.filter((f) => !f.there).map((f) => f.path)
        : [
              row.path,
          ];
    return gone.map((where) => ({
        address: row.address,
        path: where,
    }));
}

/** Folders a scan of the code never enters, besides what `.gitignore` leaves out. */
const SKIP_DIRS = new Set([
    ...BUILD_NOISE_DIRS,
    '.references',
]);

/**
 * Every file of the project, the build noise and what `.gitignore` leaves out aside. A link is
 * judged where its target lives: following it would count the target twice, and a link to a
 * folder would otherwise be reported as one file.
 *
 * @param {string} root - The project root.
 * @returns {string[]} Paths relative to the root, with forward slashes.
 */
function projectFiles(root) {
    const isIgnored = loadGitignore(root);
    /** @type {string[]} */
    const files = [];
    const walk = (/** @type {string} */ dir) => {
        /** @type {fs.Dirent[]} */
        let entries;
        try {
            entries = fs.readdirSync(dir, {
                withFileTypes: true,
            });
        } catch {
            return;
        }
        for (const entry of entries) {
            const full = path.join(dir, entry.name);
            const rel = normalizePath(path.relative(root, full));
            if (isSkippedDir(SKIP_DIRS, entry.name, rel) || isIgnored(rel)) continue;
            if (entry.isSymbolicLink()) continue;
            if (entry.isDirectory()) walk(full);
            else files.push(rel);
        }
    };
    walk(root);
    return files;
}

/**
 * The files a map row is expected to hold: not the engine's folders, not a test, not the changelog.
 *
 * @param {string[]} files - Relative to the project root.
 * @returns {string[]}
 */
function productFiles(files) {
    const outside = engineFolders();
    return files.filter(
        (f) =>
            !outside.some((folder) => f.startsWith(folder)) &&
            !TEST_FILE.test(f) &&
            f !== 'CHANGELOG.md',
    );
}

/**
 * Compares the map of a set with the code.
 *
 * @param {string} dir - The folder of the workspace.
 * @param {string} root - The project root.
 * @param {string[]} files - The files of the workspace's scope, relative to the root.
 * @returns {{ total: number, missing: { address: string, path: string }[], unmapped: string[] } | null}
 *   `total` counts the files a row is expected to hold; `null` when the set has no map.
 */
function compareMap(dir, root, files) {
    if (!fs.existsSync(path.join(dir, 'memory', 'map.md'))) return null;
    const rows = mapPathsOf(dir, root);
    const expected = productFiles(files);
    const byPath = (/** @type {string} */ a, /** @type {string} */ b) =>
        a < b ? -1 : a > b ? 1 : 0;
    return {
        total: expected.length,
        missing: rows.flatMap((r) => missingOf(r, root)).sort((a, b) => byPath(a.path, b.path)),
        unmapped: expected.filter((f) => !holdingRow(rows, f)).sort(byPath),
    };
}

/**
 * The report of a set's coverage.
 *
 * @param {string} dir - The folder of the workspace.
 * @param {{ root: string, files: string[] }} [code] - The project and the files of the scope; the
 *   map is compared with them when given.
 * @returns {{ requirements: Requirement[], summary: { total: number, covered: number, unobserved: number, unchecked: number }, map: ReturnType<typeof compareMap>, lines: string[] }}
 *   `lines` is one line per requirement not covered, then one per map path that is missing and per
 *   file no row holds, then the totals.
 */
function setCoverage(dir, code) {
    const requirements = requirementsOf(dir);
    const count = (/** @type {string} */ state) =>
        requirements.filter((r) => r.state === state).length;
    const summary = {
        total: requirements.length,
        covered: count('covered'),
        unobserved: count('unobserved'),
        unchecked: count('unchecked'),
    };
    const map = code ? compareMap(dir, code.root, code.files) : null;
    const total = `${summary.covered} of ${summary.total} requirements covered`;
    const lines = [
        ...requirements.filter((r) => r.state !== 'covered').map((r) => `${r.address}: ${r.state}`),
        ...(map?.missing.map((r) => `${r.address}: ${r.path} is missing`) ?? []),
        ...(map?.unmapped.map((file) => `${file}: no map row`) ?? []),
        map
            ? `${total}, ${map.missing.length} map path(s) missing, ${map.unmapped.length} file(s) with no map row`
            : total,
    ];
    return {
        requirements,
        summary,
        map,
        lines,
    };
}

module.exports = {
    compareMap,
    holdingRow,
    mapPathsOf,
    projectFiles,
    rowPath,
    rowsWithFiles,
    setCoverage,
};
