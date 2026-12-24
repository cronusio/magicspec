// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// A FILE ANOTHER PROGRAM HOLDS FOR A MOMENT
// ═══════════════════════════════════════════════════════════════════════════
//
// Preloaded into a subcommand, this file refuses the first writes of one file, or the first renames
// onto it, with the code a real hold gives. A virus scanner, an indexer or an editor does the same
// for a moment, which no case can arrange on its own. A hold that lets nobody read refuses the
// reads and the removals of the file too. A case about a file nobody can read refuses the reads
// alone: a refused write would keep the file whatever the reader did. A program may also share the
// file and lock its bytes: it opens then, and only its content is refused. One that has the file mapped
// into its memory refuses less still: the file is read and written, and only not made shorter.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

/** As many refusals as a case can meet: the hold that never ends. */
const ALWAYS = 1e9;

const asSlashed = (/** @type {string} */ file) => file.replaceAll('\\', '/');

/**
 * Whether a path is the file of the hold: it ends with it, or, for a name that ends with a star, its
 * name begins so.
 * @param {string} target
 * @param {string} file
 */
function isFile(target, file) {
    return file.endsWith('*')
        ? target.includes(`/${file.slice(0, -1)}`)
        : target.endsWith(`/${file}`);
}

/**
 * Puts a wrapper in the place of a function of `fs`.
 * @param {string} name
 * @param {(original: (...args: unknown[]) => unknown, args: unknown[]) => unknown} wrapper
 */
function wrap(name, wrapper) {
    const functions = /** @type {Record<string, (...args: unknown[]) => unknown>} */ (
        /** @type {unknown} */ (fs)
    );
    const original = functions[name];
    functions[name] = (...args) => wrapper(original, args);
}

/**
 * Refuses the calls that open, replace or remove the file, as a hold that shares nothing does. The
 * message holds the path. Opening for reading alone is no write.
 * @param {(target: unknown) => boolean} held - Whether this call on this path is refused.
 * @param {string} code
 * @param {boolean | 'only'} reads
 */
function holdFile(held, code, reads) {
    const calls = [];
    if (reads !== 'only') calls.push('openSync', 'writeFileSync', 'renameSync');
    if (reads) calls.push('readFileSync');
    if (reads === true) calls.push('rmSync');
    for (const name of calls)
        wrap(name, (original, args) => {
            // A rename acts on the file it replaces.
            const target = args[name === 'renameSync' ? 1 : 0];
            const counts = name !== 'openSync' || /[wa+]/.test(String(args[1] ?? 'r'));
            if (counts && held(target))
                throw Object.assign(new Error(`${code}: held for this case, open '${target}'`), {
                    code,
                });
            return original(...args);
        });
}

/**
 * Keeps the path of each file that is open, since a call by a handle names none.
 * @returns {Map<unknown, unknown>} The path each open handle was opened with.
 */
function openPaths() {
    /** @type {Map<unknown, unknown>} */
    const opened = new Map();
    wrap('openSync', (original, args) => {
        const handle = original(...args);
        opened.set(handle, args[0]);
        return handle;
    });
    wrap('closeSync', (original, args) => {
        opened.delete(args[0]);
        return original(...args);
    });
    return opened;
}

/**
 * Lets the file be opened and refuses its content, as a lock on its bytes does. The system then
 * names no path, and a write that empties the file at its opening has emptied it by then.
 * @param {(target: unknown) => boolean} held - Whether this call on this path is refused.
 * @param {string} code
 * @param {'read' | 'write'} content
 */
function holdContent(held, code, content) {
    const { openSync, closeSync } = fs;
    const opened = openPaths();
    const calls =
        content === 'read'
            ? [
                  'readFileSync',
                  'readSync',
              ]
            : [
                  'writeFileSync',
                  'writeSync',
              ];
    for (const name of calls)
        wrap(name, (original, args) => {
            const [target, , options] = args;
            if (!held(opened.get(target) ?? target)) return original(...args);
            const flag = /** @type {{flag?: string} | undefined} */ (options)?.flag ?? 'w';
            if (name === 'writeFileSync' && typeof target === 'string')
                closeSync(openSync(target, flag));
            throw Object.assign(new Error(`${code}: resource busy or locked, ${content}`), {
                code,
                syscall: content,
            });
        });
}

/**
 * Lets the file be read and written and refuses to make it shorter, as the system does while another
 * program has it mapped into its memory. The system names no path, and what was written stays.
 * @param {(target: unknown) => boolean} held - Whether this call on this path is refused.
 * @param {string} code
 */
function holdCut(held, code) {
    const opened = openPaths();
    wrap('ftruncateSync', (original, args) => {
        const [handle, length = 0] = /** @type {[number, number?]} */ (args);
        if (fs.fstatSync(handle).size > length && held(opened.get(handle)))
            throw Object.assign(new Error(`${code}: unknown error, ftruncate`), {
                code,
                syscall: 'ftruncate',
            });
        return original(...args);
    });
}

if (process.env.HELD_STUB) {
    const { file, code, times, reads, content } = JSON.parse(process.env.HELD_STUB);
    let left = times;
    const held = (/** @type {unknown} */ target) =>
        typeof target === 'string' && isFile(asSlashed(path.resolve(target)), file) && left-- > 0;
    if (content === 'cut') holdCut(held, code);
    else if (content) holdContent(held, code, content);
    else holdFile(held, code, reads);
}

/**
 * Runs a script of the engine while one file is held.
 * @param {string} script - The script to run.
 * @param {string[]} args
 * @param {{cwd: string, file: string, code?: string, times?: number, reads?: boolean | 'only', content?: 'read' | 'write' | 'cut', env?: Record<string, string>}} hold
 *   - `file` is the end of its path with forward slashes, a star at its end standing for the rest of a
 *   name; `times` is how many calls are refused,
 *   three by default; `reads` refuses reads and removals besides writes, or with `'only'` reads and
 *   nothing else; `content` lets the file be opened and refuses that part of its content alone, in
 *   place of the rest: reading it, writing it, or cutting it to a smaller length; `env` is added to
 *   the environment of the run.
 * @returns {{status: number | null, out: string}}
 */
function runHeld(
    script,
    args,
    { cwd, file, code = 'EBUSY', times = 3, reads = false, content = undefined, env = {} },
) {
    const res = spawnSync(
        process.execPath,
        [
            '--require',
            __filename,
            script,
            ...args,
        ],
        {
            cwd,
            encoding: 'utf8',
            env: {
                ...process.env,
                ...env,
                HELD_STUB: JSON.stringify({
                    file,
                    code,
                    times,
                    reads,
                    content,
                }),
            },
        },
    );
    return {
        status: res.status,
        out: `${res.stdout || ''}${res.stderr || ''}`,
    };
}

module.exports = {
    runHeld,
    ALWAYS,
};
