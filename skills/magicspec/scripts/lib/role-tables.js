// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// TABLES OF A ROLE CARD (what lies in the folder of a card)
// ═══════════════════════════════════════════════════════════════════════════
//
// A card keeps the parts of it that are read apart, and the programs that compute what one of
// its gates rests on, in a folder of its own name. Two tables of the card name them, each in a
// code span: `## Fragments` as `{card}/{file}.md`, `## Checks` as `{card}/checks/{name}.cjs`.
// The pre-flight compares the tables with the folder, and the runner starts only what a table
// names, so both read them here.

/** The shape of a check's file under the folder of its card; the name is the one it is run by. */
const CHECK_FILE = /^checks\/([a-z0-9]+(?:-[a-z0-9]+)*)\.cjs$/;

/**
 * The files one table of a card names: each code span of a row that starts with the card's
 * own folder name. A span outside the section, or of another folder, names none.
 *
 * @param {string} content - The card's text.
 * @param {string} stem - The card's file name without `.md`.
 * @param {string} heading - The heading of the section, without its marks.
 * @returns {string[]} The named paths, relative to the roles folder, each once.
 */
function tableRows(content, stem, heading) {
    const lines = content.split(/\r?\n/);
    const start = lines.findIndex((line) => line.trimEnd() === `## ${heading}`);
    if (start === -1) return [];
    const named = new Set();
    for (const line of lines.slice(start + 1)) {
        if (/^#{1,2} /.test(line)) break;
        if (!line.trimStart().startsWith('|')) continue;
        for (const [, span] of line.matchAll(/`([^`]+)`/g)) {
            if (span.startsWith(`${stem}/`)) named.add(span);
        }
    }
    return [
        ...named,
    ];
}

/**
 * The files the tables of a card name, as `{card}/{path}` with forward slashes.
 *
 * @param {string} content - The card's text.
 * @param {string} stem - The card's file name without `.md`.
 * @returns {{fragments: string[], checks: string[]}} The named paths of each table.
 */
function namedFiles(content, stem) {
    return {
        fragments: tableRows(content, stem, 'Fragments'),
        checks: tableRows(content, stem, 'Checks'),
    };
}

/**
 * The name a check is run by.
 *
 * @param {string} file - A path a card's table names, as `{card}/{path}`.
 * @param {string} stem - The card's file name without `.md`.
 * @returns {string|null} The name; null when the path is not that of a check of the card.
 */
function checkName(file, stem) {
    if (!file.startsWith(`${stem}/`)) return null;
    return CHECK_FILE.exec(file.slice(stem.length + 1))?.[1] ?? null;
}

module.exports = {
    namedFiles,
    checkName,
};
