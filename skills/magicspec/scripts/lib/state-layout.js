'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { GRAPH_DIR_NAME, ARCHIVES_DIR_NAME } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// STATE LAYOUT (The Folders the Engine Keeps at the Root of the State Folder)
// ═══════════════════════════════════════════════════════════════════════════
//
// The folders the engine keeps beside the workspaces begin with a full stop, which no workspace
// name has (`.cache/`, `.graph/`, `.archives/`). An earlier engine named two of them without it
// (`graph/`, `archives/`), and a project that was built by that engine still holds them. This
// module finds those folders and moves them to their present names. A folder that is a registered
// workspace is a workspace and stays where it is, and a name held under both forms is a
// disagreement that needs a person: both are named and nothing of either is touched.

/** The folders that were renamed, as `[earlier name, present name]`. */
const EARLIER_FOLDERS = Object.freeze([
    Object.freeze([
        'graph',
        GRAPH_DIR_NAME,
    ]),
    Object.freeze([
        'archives',
        ARCHIVES_DIR_NAME,
    ]),
]);

/**
 * Whether a path is a folder.
 *
 * @param {string} abs - Absolute path.
 * @returns {boolean}
 */
function isFolder(abs) {
    try {
        return fs.statSync(abs).isDirectory();
    } catch {
        return false;
    }
}

/**
 * The folders of the state folder that are held under an earlier name.
 *
 * @param {string} designAbs - Absolute path of the state folder.
 * @param {string[]} registeredNames - The names of the registered workspaces.
 * @returns {{from: string, to: string, both: boolean}[]} Each folder with its present name; `both`
 *   when the present name exists too. A folder that is a registered workspace is not listed.
 */
function earlierFolders(designAbs, registeredNames) {
    const found = [];
    for (const [from, to] of EARLIER_FOLDERS) {
        if (registeredNames.includes(from)) continue;
        if (!isFolder(path.join(designAbs, from))) continue;
        found.push({
            from,
            to,
            both: fs.existsSync(path.join(designAbs, to)),
        });
    }
    return found;
}

/**
 * Runs the `layout` area of `sync`: moves each earlier folder to its present name, and reports a
 * name held under both forms as a disagreement. Under `--dry-run` it records and moves nothing.
 *
 * @param {{report: ReturnType<import('./sync-report').createReport>, designAbs: string, registeredNames: string[]}} ctx
 * @returns {void}
 */
function syncLayout(ctx) {
    const { report, designAbs, registeredNames } = ctx;
    const folders = earlierFolders(designAbs, registeredNames);
    for (const { from, to, both } of folders) {
        const source = path.join(designAbs, from);
        if (both) {
            report.disagreements.push({
                location: `${report.shown(source)}/`,
                difference: `the folder is held under both \`${from}/\` and \`${to}/\``,
                command: `keep the files you need in \`${to}/\` and delete \`${from}/\` by hand`,
            });
            continue;
        }
        if (!report.dryRun) fs.renameSync(source, path.join(designAbs, to));
        report.written.push({
            area: 'layout',
            file: `${report.shown(source)}/`,
            what: `moved to \`${to}/\``,
        });
    }
}

module.exports = {
    EARLIER_FOLDERS,
    earlierFolders,
    syncLayout,
};
