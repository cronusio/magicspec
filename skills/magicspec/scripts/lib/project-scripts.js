// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { STATE_DIR_NAME } = require('../utils');
const { FINALIZING_COMMANDS } = require('./commands');

// ═══════════════════════════════════════════════════════════════════════════
// PROJECT SCRIPTS (the project's own scripts, read and never started)
// ═══════════════════════════════════════════════════════════════════════════
//
// A project script is one file directly in the scripts folder of the state folder, with a header
// that says what it does, when it is used, its arguments and what it changes. Anyone who can write
// to the repository can write that header, so every value is shown as one bounded line and nothing
// here starts a script: the command line is returned as text for the agent to run, and the host's
// own permission question then names the script and not the engine.

const SCRIPTS_DIR_NAME = '.scripts';

/** The program that starts each kind of file. */
const SCRIPT_RUNNERS = Object.freeze({
    '.mjs': 'node',
    '.cjs': 'node',
    '.js': 'node',
    '.py': process.platform === 'win32' ? 'python' : 'python3',
    '.sh': 'bash',
    '.ps1': 'pwsh -File',
});

const REQUIRED_FIELDS = [
    'does',
    'use',
    'args',
    'changes',
];
const HEADER_LINES = 40;
const HEADER_BYTES = 65536;
const VALUE_LENGTH = 200;

/**
 * @typedef {object} ProjectScript
 * @property {string} name - The file's name without its extension.
 * @property {string} file - The path from the project root, with forward slashes.
 * @property {string} does
 * @property {string} use
 * @property {string} args
 * @property {string} changes
 * @property {{place: 'before' | 'after', command: string} | null} with - The command it accompanies.
 * @property {string} run - The command line that starts it, without its arguments.
 */

/** @typedef {{file: string, problem: string}} ScriptFinding */

// ───────────────────────────────────────────────────────────────────────────
// The Header
// ───────────────────────────────────────────────────────────────────────────

/**
 * Makes one bounded line of text a stranger may have written.
 *
 * @param {string} text
 * @returns {string} Without control and format characters, at most 200 characters.
 */
function oneLine(text) {
    const clean = text
        .replace(/\s+/g, ' ')
        .replace(/[\p{Cc}\p{Cf}]/gu, '')
        .trim();
    const characters = Array.from(clean);
    return characters.length > VALUE_LENGTH
        ? `${characters.slice(0, VALUE_LENGTH - 1).join('')}…`
        : clean;
}

/**
 * Reads the start of a file, as much as a header can take.
 *
 * @param {string} file
 * @returns {string}
 * @throws {Error} When the file cannot be read.
 */
function readStart(file) {
    const descriptor = fs.openSync(file, 'r');
    try {
        const buffer = Buffer.alloc(HEADER_BYTES);
        return buffer.toString('utf8', 0, fs.readSync(descriptor, buffer, 0, HEADER_BYTES, 0));
    } finally {
        fs.closeSync(descriptor);
    }
}

/**
 * Takes the header fields from the first lines of a script. The first line of a field counts, and
 * a field this version does not know is ignored.
 *
 * @param {string} text
 * @returns {Map<string, string>}
 */
function readHeader(text) {
    const fields = new Map();
    for (const line of text.split(/\r?\n/).slice(0, HEADER_LINES)) {
        const match = /^[^\p{L}\p{N}]*@(does|use|args|changes|with)\s+(.+)$/u.exec(line);
        if (!match || fields.has(match[1])) continue;
        const value = oneLine(match[2]);
        if (value) fields.set(match[1], value);
    }
    return fields;
}

// ───────────────────────────────────────────────────────────────────────────
// One File
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reads the place beside a command.
 *
 * @param {string} value - The text of `@with`.
 * @returns {ProjectScript['with']} `null` when it names no place or no command that finalizes.
 */
function readPlace(value) {
    const match = /^(before|after) ([a-z]+)$/.exec(value);
    if (!match || !FINALIZING_COMMANDS.has(match[2])) return null;
    return {
        place: match[1] === 'before' ? 'before' : 'after',
        command: match[2],
    };
}

/**
 * Says what keeps a header from being whole.
 *
 * @param {Map<string, string>} fields
 * @returns {string | null} `null` when nothing does.
 */
function headerProblem(fields) {
    const missing = REQUIRED_FIELDS.filter((field) => !fields.has(field));
    if (missing.length === REQUIRED_FIELDS.length && !fields.has('with'))
        return 'no header: the first lines hold no @does, @use, @args and @changes';
    if (missing.length > 0)
        return `the header lacks ${missing.map((field) => `@${field}`).join(', ')}`;
    const place = fields.get('with');
    if (place !== undefined && readPlace(place) === null)
        return `@with takes "before" or "after" and one of ${[
            ...FINALIZING_COMMANDS,
        ].join(', ')}`;
    return null;
}

/**
 * Reads one file of the scripts folder.
 *
 * @param {string} folder
 * @param {string} fileName
 * @returns {ProjectScript | string} The script, or what keeps the file from being one.
 */
function readScript(folder, fileName) {
    const extension = path.extname(fileName);
    const name = path.basename(fileName, extension);
    const runner = /** @type {Record<string, string | undefined>} */ (SCRIPT_RUNNERS)[extension];
    if (runner === undefined)
        return `no known way to start it: the extensions are ${Object.keys(SCRIPT_RUNNERS).join(', ')}`;
    if (!/^[a-z0-9-]{1,40}$/.test(name))
        return 'the name is not 1 to 40 characters of a to z, 0 to 9 and the hyphen';
    let fields;
    try {
        fields = readHeader(readStart(path.join(folder, fileName)));
    } catch (error) {
        return `cannot be read (${/** @type {NodeJS.ErrnoException} */ (error).code})`;
    }
    const problem = headerProblem(fields);
    if (problem !== null) return problem;
    const file = `${STATE_DIR_NAME}/${SCRIPTS_DIR_NAME}/${fileName}`;
    const field = (/** @type {string} */ key) => fields.get(key) ?? '';
    return {
        name,
        file,
        does: field('does'),
        use: field('use'),
        args: field('args'),
        changes: field('changes'),
        with: readPlace(field('with')),
        run: `${runner} ${file}`,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// The Folder
// ───────────────────────────────────────────────────────────────────────────

/**
 * Lists the regular files directly in the scripts folder. A link is not followed, the folder
 * itself included.
 *
 * @param {string} folder
 * @returns {string[]} File names in byte order; empty when there is no folder.
 * @throws {Error} When the folder is there and cannot be read.
 */
function listFiles(folder) {
    const stat = fs.lstatSync(folder, {
        throwIfNoEntry: false,
    });
    if (stat === undefined) return [];
    if (!stat.isDirectory()) throw new Error(`${STATE_DIR_NAME}/${SCRIPTS_DIR_NAME} is no folder`);
    return fs
        .readdirSync(folder, {
            withFileTypes: true,
        })
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name)
        .sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
}

/**
 * Reads the project scripts. It starts none and writes nothing.
 *
 * @param {string} projectRoot
 * @returns {{scripts: ProjectScript[], findings: ScriptFinding[]}} The valid scripts in the order
 *   of their names, and one finding for each file that is no valid script.
 * @throws {Error} When the scripts folder is there and cannot be read.
 */
function readProjectScripts(projectRoot) {
    const folder = path.join(projectRoot, STATE_DIR_NAME, SCRIPTS_DIR_NAME);
    /** @type {Map<string, ProjectScript>} */
    const scripts = new Map();
    /** @type {ScriptFinding[]} */
    const findings = [];
    for (const fileName of listFiles(folder)) {
        const read = readScript(folder, fileName);
        const twin = typeof read === 'string' ? undefined : scripts.get(read.name);
        if (typeof read === 'string' || twin !== undefined)
            findings.push({
                file: oneLine(fileName),
                problem: twin ? `the name is used twice: ${twin.file} has it` : String(read),
            });
        else scripts.set(read.name, read);
    }
    return {
        scripts: [
            ...scripts.values(),
        ].sort((a, b) => (a.name < b.name ? -1 : 1)),
        findings,
    };
}

module.exports = {
    SCRIPTS_DIR_NAME,
    SCRIPT_RUNNERS,
    readProjectScripts,
};
