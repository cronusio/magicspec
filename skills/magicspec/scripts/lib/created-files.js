// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');

// ═══════════════════════════════════════════════════════════════════════════
// CREATED FILES (the file names a task's Creates writes)
// ═══════════════════════════════════════════════════════════════════════════
//
// A task of a document set names the files it creates in prose, among other words. The pack
// reads them to show what earlier tasks built, and `mark-built` to write a component's map row;
// both read them the same way, from here.

/** A task address, which the `(extends M{n}.T{k})` marker writes beside a file name. */
const TASK_ADDRESS = /^M\d+\.T\d+$/;

/**
 * The file names written in a task's Creates text: words with an extension, such as
 * `src/hello.rs` or `` `go.mod` ``, a task address left out. A word that is not a file of the
 * project is dropped by the caller that reads the files.
 *
 * @param {string} creates - The Creates field.
 * @returns {string[]} Distinct names, in the order written.
 */
function fileNamesIn(creates) {
    const names = creates.match(/[\w./-]+/g) ?? [];
    return [
        ...new Set(
            names.filter((n) => /^[\w./-]*[\w-]\.[A-Za-z0-9]+$/.test(n) && !TASK_ADDRESS.test(n)),
        ),
    ];
}

/**
 * The file name that an item of a map row's interface cell is, or `null` when it is other words.
 *
 * @param {string} item
 * @returns {string | null}
 */
function fileNameOf(item) {
    const name = item.replace(/`/g, '').trim();
    return fileNamesIn(name)[0] === name ? name : null;
}

/**
 * @param {string} root - The project root.
 * @param {string} rel - A path relative to it.
 * @returns {boolean} Whether a file stands there.
 */
function isFile(root, rel) {
    return (
        fs
            .statSync(path.join(root, rel), {
                throwIfNoEntry: false,
            })
            ?.isFile() ?? false
    );
}

/**
 * @param {string | undefined} before - A file, relative to the root; none is the root itself.
 * @param {string} name
 * @returns {string} The path of the name in the folder of that file.
 */
function besideOf(before, name) {
    return path.posix.join(path.posix.dirname(before ?? '.'), name);
}

/**
 * The files of the project that a task's Creates names. A name that is not found from the root is
 * the file of that name beside the one before it, and a word that names no file is left out.
 *
 * @param {string} root - The project root.
 * @param {string} creates - The Creates field.
 * @returns {string[]} Paths relative to the root, in the order written.
 */
function createdFiles(root, creates) {
    /** @type {string[]} */
    const found = [];
    for (const name of fileNamesIn(creates)) {
        const file = [
            path.posix.normalize(name),
            besideOf(found.at(-1), name),
        ].find((rel) => isFile(root, rel));
        if (file) found.push(file);
    }
    return found;
}

/**
 * The file that a name in a map row stands for: the one found from the row's path, the one beside
 * the file before it, or else the only file under that path that ends with the name, since a row
 * may name a file without its folder.
 *
 * @param {string} root - The project root.
 * @param {string} where - The path of the row.
 * @param {string} name
 * @param {string | undefined} before - The file the row names before it, relative to the root.
 * @param {() => string[]} projectFiles - The files of the project, asked for only when needed.
 * @returns {{ path: string, there: boolean } | null} Its path relative to the root, or `null` for a
 *   name that several files end with: one of them is there, and which one is not known.
 */
function fileOfRow(root, where, name, before, projectFiles) {
    const folder = isFile(root, where) ? path.posix.dirname(where) : where;
    const direct = path.posix.join(folder, name);
    const found = [
        direct,
        besideOf(before, name),
    ].find((rel) => isFile(root, rel));
    if (found)
        return {
            path: found,
            there: true,
        };
    const under = folder === '.' ? '' : `${folder}/`;
    const alike = projectFiles().filter((f) => f.startsWith(under) && f.endsWith(`/${name}`));
    if (alike.length > 1) return null;
    return {
        path: alike[0] ?? direct,
        there: alike.length === 1,
    };
}

/** A test file, which is no part of a component's interface and has no map row of its own. */
const TEST_FILE = /(^|\/)(tests?|spec)\/|[._-](test|spec)\.[A-Za-z0-9]+$/;

module.exports = {
    TEST_FILE,
    createdFiles,
    fileNameOf,
    fileNamesIn,
    fileOfRow,
};
