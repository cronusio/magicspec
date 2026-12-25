// @ts-check
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { STATE_DIR_NAME, isDryRun, patiently, readTextIfPresent } = require('../utils');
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

// ═══════════════════════════════════════════════════════════════════════════
// PLACES BESIDE A COMMAND (allowed by the person, kept outside every project)
// ═══════════════════════════════════════════════════════════════════════════
//
// A header that names a place asks for it; the place is in force only where the person allowed
// it. The allowance lives in the person's own configuration folder, never in the project, so no
// file a clone or a push brings can give a script a place, and it is bound to the script's
// content, so a script changed since has lost its place.

const PLACES_FILE = 'script-places.json';

/** The files the person is shown in the prompt of `--allow`; the count of the rest follows. */
const SHOWN_FILES = 20;

/**
 * A name with a control, format, line-separating or paragraph-separating character can change how
 * a line of the prompt is drawn: a line break, an escape sequence, a right-to-left override.
 */
const UNSAFE_NAME = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/**
 * @typedef {object} PlaceAllowance
 * @property {string} root - The real path of the project's root.
 * @property {string} name - The script's name.
 * @property {'before' | 'after'} place
 * @property {string} command
 * @property {string} sha256 - The fingerprint of the scripts folder.
 */

/** @typedef {{ok: boolean, message: string}} PlaceResult */

/**
 * The engine's folder of the person's own configuration.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string} `$XDG_CONFIG_HOME/magicspec`, else `%APPDATA%\magicspec` on Windows and
 *   `~/.config/magicspec` elsewhere.
 */
function placesFolder(env = process.env) {
    if (env.XDG_CONFIG_HOME) return path.resolve(env.XDG_CONFIG_HOME, 'magicspec');
    if (process.platform === 'win32' && env.APPDATA) return path.resolve(env.APPDATA, 'magicspec');
    return path.resolve(os.homedir(), '.config', 'magicspec');
}

/**
 * @param {string} target
 * @returns {string} The real path, or the resolved path of what does not exist yet.
 */
function realOrResolved(target) {
    try {
        return fs.realpathSync.native(target);
    } catch {
        return path.resolve(target);
    }
}

/**
 * Compares two real paths as the file system does: without letter case on Windows.
 *
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function samePath(a, b) {
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

/**
 * The file of the allowances for a project, unless the configuration folder lies inside it.
 *
 * @param {string} projectRoot
 * @param {NodeJS.ProcessEnv} env
 * @returns {{root: string, folder: string, file: string | null}} `file` is null when the folder
 *   lies inside the project's root, where a file of the repository could stand.
 */
function placesFile(projectRoot, env) {
    const root = realOrResolved(projectRoot);
    const folder = placesFolder(env);
    const within = (/** @type {string} */ base, /** @type {string} */ target) => {
        const relative = path.relative(base, target);
        return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
    };
    const inside =
        within(root, realOrResolved(folder)) || within(path.resolve(projectRoot), folder);
    return {
        root,
        folder,
        file: inside ? null : path.join(folder, PLACES_FILE),
    };
}

/**
 * Reads the allowances; a missing or malformed file holds none.
 *
 * @param {string} file
 * @returns {PlaceAllowance[]}
 * @throws {Error} When the file is there and the system does not let it be read, so that a change
 *   writes over no allowance it never saw.
 */
function readAllowances(file) {
    const text = readTextIfPresent(file);
    if (text === null) return [];
    let data;
    try {
        data = JSON.parse(text);
    } catch {
        return [];
    }
    if (!data || !Array.isArray(data.places)) return [];
    return data.places.filter(
        (/** @type {unknown} */ entry) =>
            entry !== null &&
            typeof entry === 'object' &&
            [
                'root',
                'name',
                'place',
                'command',
                'sha256',
            ].every(
                (key) => typeof (/** @type {Record<string, unknown>} */ (entry)[key]) === 'string',
            ),
    );
}

/**
 * Feeds every entry under a folder into a hash, in the byte order of its relative path: a file by
 * its path, its length and its bytes, a folder by its path and then its own entries. A link is not
 * followed and gives no hash: what it points at can change without anything in the folder
 * changing. Nor does a name that could change how a line of the prompt is drawn.
 *
 * @param {import('node:crypto').Hash} hash
 * @param {string} folder
 * @param {string} prefix - The folder's path relative to the scripts folder, with `/`.
 * @param {string[]} files - Receives the relative path of each file, in the order hashed.
 * @returns {void}
 * @throws {Error} When an entry cannot be read, is a link or has an unsafe name.
 */
function hashTree(hash, folder, prefix, files) {
    const names = fs
        .readdirSync(folder)
        .sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
    for (const name of names) {
        const full = path.join(folder, name);
        const relative = `${prefix}${name}`;
        if (UNSAFE_NAME.test(name))
            throw new Error(`${JSON.stringify(relative)} has an unsafe name`);
        const stat = fs.lstatSync(full);
        if (stat.isSymbolicLink()) throw new Error(`${relative} is a link`);
        if (stat.isDirectory()) {
            hash.update(`folder\0${relative}\0`);
            hashTree(hash, full, `${relative}/`, files);
        } else {
            const bytes = fs.readFileSync(full);
            hash.update(`file\0${relative}\0${bytes.length}\0`);
            hash.update(bytes);
            files.push(relative);
        }
    }
}

/**
 * The fingerprint an allowance holds for: every entry of the scripts folder by its path, so the
 * script given another kind, which another interpreter starts, and a changed, added or removed file
 * it could import each give another one. What a script reads from outside the folder is not in it.
 *
 * @param {string} projectRoot
 * @returns {{sha256: string, files: string[]} | null} The fingerprint and the relative paths of the
 *   files it covers; null when the folder cannot be read whole or holds a link or an unsafe name.
 */
function readFolder(projectRoot) {
    const hash = crypto.createHash('sha256');
    /** @type {string[]} */
    const files = [];
    try {
        hashTree(hash, path.join(projectRoot, STATE_DIR_NAME, SCRIPTS_DIR_NAME), '', files);
    } catch {
        return null;
    }
    return {
        sha256: hash.digest('hex'),
        files,
    };
}

/**
 * The fingerprint of the scripts folder.
 *
 * @param {string} projectRoot
 * @returns {string | null} Null when the folder cannot be read whole or holds a link or an unsafe
 *   name.
 */
function fingerprint(projectRoot) {
    return readFolder(projectRoot)?.sha256 ?? null;
}

/**
 * Whether an allowance is the one for this script of this project as it is now.
 *
 * @param {PlaceAllowance} entry
 * @param {string} root
 * @param {ProjectScript} script
 * @param {string | null} sha256
 * @returns {boolean}
 */
function matches(entry, root, script, sha256) {
    return (
        sha256 !== null &&
        script.with !== null &&
        samePath(entry.root, root) &&
        entry.name === script.name &&
        entry.place === script.with.place &&
        entry.command === script.with.command &&
        entry.sha256 === sha256
    );
}

/**
 * Whether the place a script's header asks for is in force: the person allowed this script, at
 * this place, with this content, for this project. Nothing is read from the project's folder.
 *
 * @param {string} projectRoot
 * @param {ProjectScript} script
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {boolean}
 */
function placeInForce(projectRoot, script, env = process.env) {
    if (script.with === null) return false;
    const { root, file } = placesFile(projectRoot, env);
    if (file === null) return false;
    const sha256 = fingerprint(projectRoot);
    try {
        return readAllowances(file).some((entry) => matches(entry, root, script, sha256));
    } catch {
        // An allowance that cannot be read gives no place, and the command that asked goes on.
        return false;
    }
}

/**
 * Finds the script whose place is allowed or withdrawn.
 *
 * @param {string} projectRoot
 * @param {string} name
 * @returns {ProjectScript | string} The script, or why the name names none with a place.
 */
function scriptWithPlace(projectRoot, name) {
    const script = readProjectScripts(projectRoot).scripts.find((each) => each.name === name);
    if (script === undefined)
        return `'${oneLine(name)}' is no valid script of ${STATE_DIR_NAME}/${SCRIPTS_DIR_NAME}/; project-scripts lists them`;
    if (script.with === null) return `'${script.name}' names no place: its header has no @with`;
    return script;
}

/**
 * Writes the allowances through a temporary file and a rename.
 *
 * @param {string} folder
 * @param {string} file
 * @param {PlaceAllowance[]} places
 * @returns {void}
 * @throws {Error} When the folder or the file cannot be written.
 */
function writeAllowances(folder, file, places) {
    if (isDryRun()) {
        console.log(`  🧪 [dry-run] would write: ${file}`);
        return;
    }
    fs.mkdirSync(folder, {
        recursive: true,
    });
    const temporary = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(
        temporary,
        `${JSON.stringify(
            {
                places,
            },
            null,
            2,
        )}\n`,
    );
    patiently(() => fs.renameSync(temporary, file));
}

/**
 * Changes the allowance of one script: the shared steps of allowing and withdrawing.
 *
 * @param {string} projectRoot
 * @param {string} name
 * @param {NodeJS.ProcessEnv} env
 * @param {(script: ProjectScript, root: string, kept: PlaceAllowance[], had: boolean, file: string) => {places: PlaceAllowance[] | null, message: string, ok?: boolean}} change
 *   The allowances to write (null for none), the line to print and, false, a refusal.
 * @returns {PlaceResult}
 */
function changeAllowance(projectRoot, name, env, change) {
    const script = scriptWithPlace(projectRoot, name);
    if (typeof script === 'string')
        return {
            ok: false,
            message: script,
        };
    const { root, folder, file } = placesFile(projectRoot, env);
    if (file === null)
        return {
            ok: false,
            message: `the configuration folder ${folder} lies inside the project, so no allowance is written`,
        };
    const all = readAllowances(file);
    const kept = all.filter((entry) => !(samePath(entry.root, root) && entry.name === script.name));
    const {
        places,
        message,
        ok = true,
    } = change(script, root, kept, kept.length < all.length, file);
    if (places !== null) writeAllowances(folder, file, places);
    return {
        ok,
        message: message.replace('{file}', file),
    };
}

/**
 * What the person is shown before an allowance is recorded.
 *
 * @typedef {object} AllowSummary
 * @property {string} name - The script's name.
 * @property {string} file - The script's file, relative to the project.
 * @property {string} run - The command line that starts it.
 * @property {'before' | 'after'} place
 * @property {string} command
 * @property {string[]} files - The files of the scripts folder the fingerprint covers.
 * @property {string} sha256 - The fingerprint that is recorded when the person agrees.
 * @property {string} writes - The file the allowance is written to.
 */

/**
 * Records the person's allowance of the place a script's header asks for, after `confirm` has
 * been shown what is recorded. The fingerprint recorded is the one shown, not a later read.
 *
 * @param {string} projectRoot
 * @param {string} name
 * @param {(summary: AllowSummary) => true | string} confirm - Returns true when the person agrees,
 *   otherwise the line that says why nothing is recorded.
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {PlaceResult}
 * @throws {Error} When the allowance cannot be written.
 */
function allowPlace(projectRoot, name, confirm, env = process.env) {
    return changeAllowance(projectRoot, name, env, (script, root, kept, _had, writes) => {
        const place = /** @type {NonNullable<ProjectScript['with']>} */ (script.with);
        const folder = readFolder(projectRoot);
        if (folder === null)
            return {
                ok: false,
                places: null,
                message: `the scripts folder cannot be read whole or holds a link or a name with an unsafe character, so nothing was allowed for ${script.name}`,
            };
        const verdict = confirm({
            name: script.name,
            file: script.file,
            run: script.run,
            place: place.place,
            command: place.command,
            files: folder.files,
            sha256: folder.sha256,
            writes,
        });
        if (verdict !== true)
            return {
                ok: false,
                places: null,
                message: verdict,
            };
        return {
            places: [
                ...kept,
                {
                    root,
                    name: script.name,
                    place: place.place,
                    command: place.command,
                    sha256: folder.sha256,
                },
            ],
            message: `Allowed ${script.name} to run ${place.place} ${place.command} on this machine, recorded in {file}. Way back: project-scripts --withdraw ${script.name}`,
        };
    });
}

/**
 * The files of the prompt as quoted text on one line, the first `SHOWN_FILES` and the count of the
 * rest.
 *
 * @param {string[]} files
 * @returns {string}
 */
function coveredFiles(files) {
    const shown = files.slice(0, SHOWN_FILES).map((file) => JSON.stringify(file));
    const rest = files.length - shown.length;
    return `${shown.join(', ')}${rest > 0 ? `, and ${rest} more` : ''}`;
}

/**
 * The confirmation of the command: it refuses unless a person can answer at a terminal, shows what
 * is recorded and accepts only the script's name.
 *
 * @param {{isTerminal: boolean, write: (text: string) => void, readLine: () => string}} io
 * @returns {(summary: AllowSummary) => true | string}
 */
function terminalConfirm(io) {
    return (summary) => {
        if (!io.isTerminal)
            return '--allow needs a terminal: run it in your own terminal, where it shows the script and asks for its name';
        io.write(
            [
                `Allow ${summary.name} to run ${summary.place} ${summary.command} on this machine?`,
                `  script:      ${summary.file} (${summary.run})`,
                `  fingerprint: ${summary.sha256}`,
                `  covers:      every file of ${STATE_DIR_NAME}/${SCRIPTS_DIR_NAME}/, by name and content: ${coveredFiles(summary.files)}`,
                `  writes:      ${summary.writes}`,
                "Type the script's name to allow it, anything else to stop:",
            ].join('\n'),
        );
        return io.readLine().trim() === summary.name
            ? true
            : "the name typed is not the script's name, so nothing was allowed";
    };
}

/**
 * Removes the person's allowance of a script's place.
 *
 * @param {string} projectRoot
 * @param {string} name
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {PlaceResult}
 * @throws {Error} When the allowances cannot be written.
 */
function withdrawPlace(projectRoot, name, env = process.env) {
    return changeAllowance(projectRoot, name, env, (script, _root, kept, had) =>
        had
            ? {
                  places: kept,
                  message: `Withdrew the place of ${script.name}, recorded in {file}`,
              }
            : {
                  places: null,
                  message: `${script.name} had no allowance on this machine; nothing was written`,
              },
    );
}

module.exports = {
    SCRIPTS_DIR_NAME,
    SCRIPT_RUNNERS,
    readProjectScripts,
    placesFolder,
    placeInForce,
    allowPlace,
    terminalConfirm,
    withdrawPlace,
};
