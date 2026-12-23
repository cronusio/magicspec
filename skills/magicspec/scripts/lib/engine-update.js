// @ts-check
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { normalizePath, removeFolder } = require('../utils');
const { zipFiles } = require('./zip');

// ═══════════════════════════════════════════════════════════════════════════
// THE UPDATE OF AN INSTALLED ENGINE
// ═══════════════════════════════════════════════════════════════════════════
//
// What is published is found, unpacked and proven outside the project; only then is the installed
// folder replaced, after a copy of it is kept. The folder itself is never renamed or removed, only
// what it holds: a link that leads to it stays whole, and a program that watches it blocks nothing.

/** The branch the channel `edge` follows. */
const MAIN_LINE = 'master';
/** Where the engine lies in every published archive, below the archive's one top folder. */
const ENGINE_IN_ARCHIVE = 'skills/magicspec/';
const VERSION = /^\d+\.\d+\.\d+$/;
/** Milliseconds an answer, and a download, may take. */
const ANSWER_TIME = 30_000;
const DOWNLOAD_TIME = 180_000;

// ───────────────────────────────────────────────────────────────────────────
// What Is Published
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} a - A version of three numbers.
 * @param {string} b - Another.
 * @returns {number} Below zero when `a` is older than `b`, zero when they are equal.
 */
function compareVersions(a, b) {
    const right = b.split('.').map(Number);
    const differing = a
        .split('.')
        .map((part, i) => Number(part) - right[i])
        .find((difference) => difference !== 0);
    return differing ?? 0;
}

/**
 * @param {string} dir - An engine folder.
 * @returns {string|null} Its version, or null when it states none.
 */
function versionOf(dir) {
    try {
        const text = fs.readFileSync(path.join(dir, '.version'), 'utf8').trim();
        return VERSION.test(text) ? text : null;
    } catch {
        return null;
    }
}

/**
 * Asks an address and gives the answer its redirects lead to.
 *
 * @param {string} url
 * @param {number} time - Milliseconds the whole answer may take.
 * @returns {Promise<Response>}
 * @throws {Error} When nothing answers, or the answer is a failure.
 */
async function ask(url, time) {
    let answer;
    try {
        answer = await fetch(url, {
            signal: AbortSignal.timeout(time),
        });
    } catch (err) {
        throw new Error(`${url} did not answer (${err.cause?.code || err.message})`);
    }
    if (answer.status >= 400) throw new Error(`${url} answered ${answer.status}`);
    return answer;
}

/**
 * The engine a channel offers now.
 *
 * @param {'release'|'edge'} channel
 * @param {string} repository - The address of the engine's repository.
 * @returns {Promise<{version: string, moves: boolean, archive: string, label: string, changes: string}>}
 * @throws {Error} When the repository does not answer or offers nothing.
 */
async function published(channel, repository) {
    if (channel === 'edge') {
        const file = `${repository}/raw/${MAIN_LINE}/${ENGINE_IN_ARCHIVE}.version`;
        const version = (await (await ask(file, ANSWER_TIME)).text()).trim();
        if (!VERSION.test(version)) throw new Error(`${file} states no version`);
        return {
            version,
            moves: true,
            archive: `${repository}/archive/refs/heads/${MAIN_LINE}.zip`,
            label: `the branch ${MAIN_LINE}`,
            changes: `${repository}/blob/${MAIN_LINE}/CHANGELOG.md`,
        };
    }
    const latest = `${repository}/releases/latest`;
    // The address of the last answer names the release: a renamed repository answers first with a
    // redirect to the same address under its new name, which names none.
    const answer = await ask(latest, ANSWER_TIME);
    await answer.body?.cancel();
    const version = /\/releases\/tag\/v(\d+\.\d+\.\d+)$/.exec(answer.url)?.[1];
    if (!version) throw new Error(`${latest} names no release`);
    return {
        version,
        moves: false,
        archive: `${repository}/releases/download/v${version}/magicspec-v${version}.zip`,
        label: 'the latest release',
        changes: `${repository}/releases/tag/v${version}`,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Proving It
// ───────────────────────────────────────────────────────────────────────────

/**
 * Runs a subcommand of an engine as a person would, with nothing of the calling engine's own
 * settings: the variables it hands to its scripts name the old folder and the old project. What a
 * terminal sends to all its programs — Ctrl+C, its own end — does not reach it: the caller waits for
 * it, and one ended on the way would be taken for one that failed.
 *
 * @param {string} engine - The engine folder.
 * @param {string} root - The project the subcommand acts on.
 * @param {string[]} args
 * @returns {{ok: boolean, output: string}}
 */
function runEngine(engine, root, args) {
    const env = Object.fromEntries(
        Object.entries(process.env).filter(([name]) => !name.startsWith('MAGIC_')),
    );
    // A group of its own, which `spawnSync` gives though its types do not say so. On Windows that
    // option opens a window for what the program starts in turn; a hidden console does the same.
    const apart =
        process.platform === 'win32'
            ? {
                  windowsHide: true,
              }
            : {
                  detached: true,
              };
    const run = spawnSync(
        process.execPath,
        [
            path.join(engine, 'scripts', 'executor.js'),
            ...args,
            '--root',
            root,
        ],
        {
            cwd: root,
            env,
            encoding: 'utf8',
            ...apart,
        },
    );
    return {
        ok: run.status === 0,
        output: `${run.stdout || ''}${run.stderr || run.error?.message || ''}`.trim(),
    };
}

/**
 * The integrity check of an engine by itself, which also shows that it starts on this runtime.
 *
 * @param {string} engine - The engine folder.
 * @param {string} root - The project it is run in.
 * @throws {Error} When the check fails, with what it printed last.
 */
function proveEngine(engine, root) {
    const { ok, output } = runEngine(engine, root, [
        'update-engine-meta',
        '--check',
    ]);
    if (ok) return;
    // The remedy the check ends with is for a person who meets an altered engine, not for this one.
    const why = output
        .split('\n')
        .at(-1)
        ?.replace(/\.? Restore .*$/, '');
    throw new Error(`it fails its own check: ${why}`);
}

/**
 * Downloads a published engine, unpacks it into a folder outside the project and proves it there.
 *
 * @param {{version: string, archive: string, moves: boolean}} offer - From `published`.
 * @param {string} dir - An empty folder of its own.
 * @returns {Promise<string>} The unpacked engine folder.
 * @throws {Error} When the archive holds no sound engine of the version offered. A branch may have
 *   moved on since it was asked for its version, so there a later one is taken too.
 */
async function stageEngine({ version, archive, moves }, dir) {
    const answer = await ask(archive, DOWNLOAD_TIME);
    const files = zipFiles(Buffer.from(await answer.arrayBuffer()));
    const engine = path.join(dir, 'magicspec');
    for (const file of files) {
        const inside = file.name.slice(file.name.indexOf('/') + 1);
        if (!inside.startsWith(ENGINE_IN_ARCHIVE)) continue;
        const rel = inside.slice(ENGINE_IN_ARCHIVE.length);
        if (/[\\:]/.test(rel) || rel.split('/').some((part) => /^\.{0,2}$/.test(part)))
            throw new Error(`the archive holds a file outside the engine: ${file.name}`);
        const target = path.join(engine, rel);
        fs.mkdirSync(path.dirname(target), {
            recursive: true,
        });
        fs.writeFileSync(target, file.read());
    }
    if (!fs.existsSync(path.join(engine, 'SKILL.md')))
        throw new Error(`the archive holds no engine under ${ENGINE_IN_ARCHIVE}`);
    const found = versionOf(engine);
    if (found !== version && !(moves && found && compareVersions(found, version) > 0))
        throw new Error(`the archive holds the version ${found}, not ${version}`);
    proveEngine(engine, dir);
    return engine;
}

// ───────────────────────────────────────────────────────────────────────────
// Replacing
// ───────────────────────────────────────────────────────────────────────────

/** How often, and after how many milliseconds, a step another program holds up is tried again. */
const TRIES = 10;
const TRY_AFTER = 100;
/** The most entries a message names. */
const NAMED_ENTRIES = 3;

/**
 * Takes a step again while it fails. A program that looks at new files, as a virus scanner does, may
 * hold one for a moment.
 *
 * @param {() => void} step
 * @throws {Error} When the step fails to the last.
 */
function patiently(step) {
    for (let left = TRIES; ; left--) {
        try {
            step();
            return;
        } catch (err) {
            if (left <= 1) throw err;
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, TRY_AFTER);
        }
    }
}

/**
 * @typedef {'folder'|'file'|'link'} Kind
 */

/**
 * What a folder holds, each folder before what lies in it. A link is one entry and never followed.
 *
 * @param {string} dir
 * @param {string} [below] - The part of it to read, relative to it.
 * @param {Map<string, Kind>} [found]
 * @returns {Map<string, Kind>} The kinds by path relative to the folder.
 * @throws {Error} When a folder cannot be read.
 */
function contents(dir, below = '', found = new Map()) {
    for (const entry of fs.readdirSync(path.join(dir, below), {
        withFileTypes: true,
    })) {
        const rel = path.join(below, entry.name);
        if (entry.isDirectory()) {
            found.set(rel, 'folder');
            contents(dir, rel, found);
        } else {
            found.set(rel, entry.isSymbolicLink() ? 'link' : 'file');
        }
    }
    return found;
}

/**
 * Makes a link that leads where another one leads. Windows tells links to folders from links to
 * files, and lets everybody make only a junction, which leads to a folder by its whole path.
 *
 * @param {string} leadsTo - The target as the link states it.
 * @param {string} link - The link to make.
 * @param {string} place - Where the link belongs in the engine folder: a relative target counts from
 *   there.
 * @throws {Error} When the system refuses it.
 */
function makeLink(leadsTo, link, place) {
    let type;
    if (process.platform === 'win32') {
        const target = fs.statSync(path.resolve(path.dirname(place), leadsTo), {
            throwIfNoEntry: false,
        });
        const whole = path.isAbsolute(leadsTo);
        const folder = target ? target.isDirectory() : whole;
        type = folder ? (whole ? 'junction' : 'dir') : 'file';
    }
    fs.symlinkSync(leadsTo, link, /** @type {fs.symlink.Type} */ (type));
}

/**
 * Copies what a folder holds, a link as a link.
 *
 * @param {string} from
 * @param {string} to - A folder that holds nothing of it; made when missing.
 * @returns {{files: number, lost: {link: string, why: string}[]}} The files copied, and the links
 *   the system did not let be made, each with where it leads.
 * @throws {Error} When a file cannot be copied.
 */
function copyTree(from, to) {
    fs.mkdirSync(to, {
        recursive: true,
    });
    let files = 0;
    const lost = [];
    for (const [rel, kind] of contents(from)) {
        const source = path.join(from, rel);
        const target = path.join(to, rel);
        if (kind === 'folder') {
            fs.mkdirSync(target, {
                recursive: true,
            });
        } else if (kind === 'file') {
            fs.copyFileSync(source, target);
            files++;
        } else {
            const leadsTo = fs.readlinkSync(source);
            try {
                makeLink(leadsTo, target, source);
            } catch (err) {
                lost.push({
                    link: `${normalizePath(rel)} -> ${leadsTo}`,
                    why: err.code || err.message,
                });
            }
        }
    }
    return {
        files,
        lost,
    };
}

/**
 * @param {string} entry
 * @throws {Error} When the entry stays.
 */
function removeEntry(entry) {
    fs.rmSync(entry, {
        recursive: true,
        force: true,
        maxRetries: 3,
    });
}

/**
 * What would keep the engine folder from being emptied, as far as it can be seen before a file is
 * touched. On Windows another program may hold an entry — a file it has open, the folder it works in —
 * and to give the entry the name it has is refused as its removal would be. Elsewhere it is the
 * folder that decides whether what lies in it may go.
 *
 * @param {string} engine
 * @returns {string|null} The first entry and why it stays, or null.
 */
function blockIn(engine) {
    const windows = process.platform === 'win32';
    const inside = [
        ...contents(engine),
    ];
    const asked = windows
        ? inside.map(([rel]) => rel)
        : [
              '.',
              ...inside.filter(([, kind]) => kind === 'folder').map(([rel]) => rel),
          ];
    const held = (/** @type {string} */ entry) => {
        try {
            fs.renameSync(entry, entry);
        } catch (err) {
            // Any other refusal says nothing: a folder with an open file in it may still go.
            if (err.code === 'EBUSY') throw err;
        }
    };
    for (const rel of asked) {
        const entry = path.join(engine, rel);
        try {
            if (windows) patiently(() => held(entry));
            else fs.accessSync(entry, fs.constants.W_OK | fs.constants.X_OK);
        } catch (err) {
            return `${normalizePath(rel)} ${windows ? 'is held by another program' : 'may not be written'} (${err.code})`;
        }
    }
    return null;
}

/**
 * @param {Kind|undefined} kind - The kind of both entries.
 * @param {string} a
 * @param {string} b
 * @returns {boolean} Whether they are equal; one that cannot be read is not.
 */
function same(kind, a, b) {
    try {
        if (kind === 'link') return fs.readlinkSync(a) === fs.readlinkSync(b);
        return kind === 'folder' || fs.readFileSync(a).equals(fs.readFileSync(b));
    } catch {
        return false;
    }
}

/**
 * The files and links in which two folders differ. An empty folder makes no difference.
 *
 * @param {string} a
 * @param {string} b
 * @returns {string[]} Their paths relative to the folder.
 */
function differences(a, b) {
    const left = contents(a);
    const right = contents(b);
    return [
        ...new Set([
            ...left.keys(),
            ...right.keys(),
        ]),
    ].filter((rel) => {
        const kind = left.get(rel) ?? 'folder';
        return (
            kind !== (right.get(rel) ?? 'folder') ||
            !same(kind, path.join(a, rel), path.join(b, rel))
        );
    });
}

/**
 * Makes the engine folder hold what its copy holds, whatever entry of it can be neither removed nor
 * written: every other one is brought back all the same.
 *
 * @param {string} kept - The copy.
 * @param {string} engine
 * @throws {Error} When the two still differ, with the entries and the first refusal.
 */
function putBack(kept, engine) {
    const wanted = contents(kept);
    let refusal = '';
    const attempt = (/** @type {() => void} */ step) => {
        try {
            step();
        } catch (err) {
            refusal ||= err.message;
        }
    };
    // What does not belong goes first, since it may take the space the old files need.
    for (const [rel, kind] of [
        ...contents(engine),
    ].reverse()) {
        const entry = path.join(engine, rel);
        if (kind === wanted.get(rel) && same(kind, path.join(kept, rel), entry)) continue;
        attempt(() => (kind === 'folder' ? fs.rmdirSync(entry) : removeEntry(entry)));
    }
    const there = contents(engine);
    /** Whether a link that could not be removed stands in the way: nothing is written through one. */
    const behindLink = (/** @type {string} */ rel) =>
        rel
            .split(path.sep)
            .some((_, i, parts) => there.get(parts.slice(0, i + 1).join(path.sep)) === 'link');
    // The links come last: what one leads to may be in the folder itself.
    const ordered = [
        ...wanted,
    ].sort(([, a], [, b]) => Number(a === 'link') - Number(b === 'link'));
    for (const [rel, kind] of ordered) {
        const source = path.join(kept, rel);
        const target = path.join(engine, rel);
        if ((kind === there.get(rel) && same(kind, source, target)) || behindLink(rel)) continue;
        attempt(() => {
            if (kind === 'folder') fs.mkdirSync(target);
            else if (kind === 'file') fs.copyFileSync(source, target);
            else makeLink(fs.readlinkSync(source), target, target);
        });
    }
    const left = differences(kept, engine).map(normalizePath);
    if (left.length === 0) return;
    const rest = left.length - NAMED_ENTRIES;
    throw new Error(
        `${left.slice(0, NAMED_ENTRIES).join(', ')}${rest > 0 ? ` and ${rest} more` : ''}: ${refusal || 'not as in the copy'}`,
    );
}

/**
 * The folder the copy goes into. The temporary directory may be one for all users of the machine, so
 * a folder there gets a name nobody knows beforehand, and only its owner can change what it holds.
 *
 * @param {string} stateDir - The state folder of the project; it may not exist.
 * @returns {string}
 */
function shelfFor(stateDir) {
    if (!fs.existsSync(stateDir))
        return fs.mkdtempSync(path.join(os.tmpdir(), 'magicspec-engine-'));
    const shelf = path.join(stateDir, '.cache', 'engines');
    fs.mkdirSync(shelf, {
        recursive: true,
    });
    return shelf;
}

/**
 * Removes a copy, and the folder it is in when that holds nothing else.
 *
 * @param {string} copy
 * @returns {string|null} Why the copy stays, or null when it is gone.
 */
function dropCopy(copy) {
    const why = removeFolder(copy);
    if (why) return why;
    try {
        fs.rmdirSync(path.dirname(copy));
    } catch {
        // Other copies are in it.
    }
    return null;
}

/**
 * Copies the installed engine to a folder no earlier copy occupies. The folder has the name of a
 * version only once the copy is whole: one cut short is never taken for a way back.
 *
 * @param {string} engine - The installed engine, by its real path.
 * @param {string} stateDir - The state folder of the project; it may not exist.
 * @returns {{kept: string, lost: {link: string, why: string}[]}} The folder of the copy, and the
 *   links that are not in it.
 * @throws {Error} When the copy cannot be made whole.
 */
function keepEngine(engine, stateDir) {
    const shelf = shelfFor(stateDir);
    const partial = fs.mkdtempSync(path.join(shelf, 'partial-'));
    try {
        const { lost } = copyTree(engine, partial);
        const name = versionOf(engine) || 'unknown';
        let kept = path.join(shelf, name);
        for (let n = 2; fs.existsSync(kept); n++) kept = path.join(shelf, `${name}-${n}`);
        patiently(() => fs.renameSync(partial, kept));
        return {
            kept,
            lost,
        };
    } catch (err) {
        dropCopy(partial);
        throw err;
    }
}

/**
 * Replaces what the installed folder holds by a proven engine, and puts the installed one back
 * when anything fails; its copy is removed only once the folder is seen to equal it. It must not be
 * ended half-way: the caller holds the requests to end.
 *
 * @param {{staged: string, engine: string, projectRoot: string} & ReturnType<typeof keepEngine>} folders
 * @returns {number} The files of the new engine.
 * @throws {Error} When the replacement failed; the message says where the installed engine is.
 */
function replaceEngine({ staged, engine, kept, lost, projectRoot }) {
    const copyGoes = () => {
        const stays = dropCopy(kept);
        return stays ? `its copy could not be removed from ${kept} (${stays})` : 'its copy removed';
    };
    const block = blockIn(engine);
    if (block)
        throw new Error(`${block}; the installed engine was left as it was, and ${copyGoes()}`);
    try {
        for (const name of fs.readdirSync(engine)) removeEntry(path.join(engine, name));
        const { files } = copyTree(staged, engine);
        proveEngine(engine, projectRoot);
        return files;
    } catch (err) {
        try {
            putBack(kept, engine);
        } catch (again) {
            throw new Error(
                `${err.message}; the installed engine could not be put back either (${again.message}). It is whole in ${kept}: copy it to ${engine}`,
            );
        }
        const how =
            lost.length > 0
                ? `but for what could not be copied (${lost.map(({ link }) => link).join(', ')})`
                : 'as it was';
        throw new Error(
            `${err.message}; the installed engine was put back ${how}, and ${copyGoes()}`,
        );
    }
}

module.exports = {
    MAIN_LINE,
    compareVersions,
    versionOf,
    published,
    stageEngine,
    keepEngine,
    replaceEngine,
    runEngine,
};
