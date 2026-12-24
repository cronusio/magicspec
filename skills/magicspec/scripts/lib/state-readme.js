// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { engineRoot, overwrite, readTextIfPresent } = require('../utils');
const diagnostics = require('./diagnostics');
const { installationRemedy } = require('./engine-integrity');
const { readRepository } = require('./feedback-draft');

// ═══════════════════════════════════════════════════════════════════════════
// STATE FOLDER README (what the folder is, for a person who meets it cold)
// ═══════════════════════════════════════════════════════════════════════════
//
// The state folder carries a readme, written from the form `templates/readme.md`, that says what
// the folder holds, which engine keeps it and where to get that engine. It lies in the state
// folder and is kept under version control with the records, so it is no projection: the advice,
// the removal and the checks of projections never reach it. The marker on its heading tells the
// engine's text from the project's own: a marked readme follows the installed engine, an unmarked
// one is the project's and is left byte-identical.

/** The comment the heading of the engine's readme ends with. */
const README_MARKER = '<!-- magicspec-readme -->';

/** The one placeholder of the form: the address of the engine's repository. */
const REPOSITORY_PLACEHOLDER = '{{REPOSITORY}}';

// ───────────────────────────────────────────────────────────────────────────
// The Text
// ───────────────────────────────────────────────────────────────────────────

/**
 * The text of the readme the installed engine ships, or the reason there is none.
 *
 * @returns {{text: string, reason?: undefined} | {text?: undefined, reason: string}}
 */
function readmeSource() {
    const formPath = path.join(engineRoot(), 'templates', 'readme.md');
    let form;
    try {
        form = fs.readFileSync(formPath, 'utf8');
    } catch {
        return {
            reason: 'the form templates/readme.md is missing from the engine folder',
        };
    }
    const repository = readRepository();
    if (!repository)
        return {
            reason: 'the engine folder states no repository address (the repository field of scripts/package.json)',
        };
    return {
        text: form.split(REPOSITORY_PLACEHOLDER).join(repository).replace(/\r\n/g, '\n'),
    };
}

/**
 * The text of the readme: the form with the repository address filled in, every line ending with
 * a line feed.
 *
 * @returns {string | null} The text, or null when the form or the repository address is missing.
 */
function readmeText() {
    return readmeSource().text ?? null;
}

/**
 * Whether a stored readme already holds a text, reading each carriage return before a line feed
 * as part of the line ending, so a copy whose endings version control changed is not rewritten.
 *
 * @param {string} stored - The readme as it is on disk.
 * @param {string} text - The text it should hold.
 * @returns {boolean}
 */
function sameReadme(stored, text) {
    return stored.replace(/\r\n/g, '\n') === text;
}

// ───────────────────────────────────────────────────────────────────────────
// Writing
// ───────────────────────────────────────────────────────────────────────────

/**
 * Gives the state folder its readme: written when missing, rewritten when it carries the marker
 * and holds another text, left alone when it holds the same text or no marker. With no form or no
 * repository address nothing is written and the finding `README_NOT_WRITTEN` is recorded.
 *
 * @param {string} stateDir - Absolute path of the state folder (`.magicspec`).
 * @param {string} [source] - The script that asks, named in the finding.
 * @returns {{action: 'written'|'replaced'|'unchanged'|'foreign'|'not-written', file: string, reason?: string}}
 * @throws {Error} When the file is there and the system does not let it be read, or does not let
 *   the text be written, so that no readme of the project's own is replaced unread.
 */
function writeReadme(stateDir, source = 'init') {
    const file = path.join(stateDir, 'README.md');
    const stored = readTextIfPresent(file);
    if (stored !== null && !stored.includes(README_MARKER))
        return {
            action: 'foreign',
            file,
        };
    const { text, reason } = readmeSource();
    if (text === undefined) {
        diagnostics.record({
            severity: 'warning',
            source,
            code: 'README_NOT_WRITTEN',
            message: `The readme of the state folder was not written: ${reason}.`,
            locus: file,
            remedy: installationRemedy(),
        });
        return {
            action: 'not-written',
            file,
            reason,
        };
    }
    if (stored !== null && sameReadme(stored, text))
        return {
            action: 'unchanged',
            file,
        };
    fs.mkdirSync(stateDir, {
        recursive: true,
    });
    overwrite(file, text);
    return {
        action: stored === null ? 'written' : 'replaced',
        file,
    };
}

/**
 * The line a script prints for what {@link writeReadme} did; an unchanged readme gets none, and
 * only a readme that was not there is reported as created.
 *
 * @param {ReturnType<typeof writeReadme>} result
 * @param {string} shown - The readme's path as the script prints it.
 * @returns {string | null}
 */
function readmeLine(result, shown) {
    switch (result.action) {
        case 'written':
            return `✅ Created ${shown}`;
        case 'replaced':
            return `♻️  Updated ${shown} (the engine's readme text changed)`;
        case 'foreign':
            return `⚠️  Left alone (not written by this engine): ${shown}`;
        case 'not-written':
            return `⚠️  Not written: ${shown} — ${result.reason}`;
        default:
            return null;
    }
}

module.exports = {
    README_MARKER,
    readmeText,
    sameReadme,
    writeReadme,
    readmeLine,
};
