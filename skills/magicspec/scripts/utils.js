#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ═══════════════════════════════════════════════════════════════════════════
// SHARED UTILITIES (Engine Kernel)
// ═══════════════════════════════════════════════════════════════════════════

// ───────────────────────────────────────────────────────────────────────────
// Engine Integrity Surface (Single Source of Truth)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Files that must NOT appear in `.checksums` because they change as part of
 * normal engine operation and would produce spurious ENGINE_INTEGRITY warnings.
 *
 * Per-project state caches (sync-docs, finalize, project-meta) live outside
 * the engine folder (in `.cache/` or `.magicspec/.cache/`) and never reach this set.
 * What remains is the engine version file, which is bumped on every release.
 *
 * Consumers:
 *   - generate-checksums.js — must skip these when building the manifest.
 *   - lib/engine-integrity.js — must skip these when detecting drift.
 */
const VOLATILE_STATE_FILES = new Set([
    '.version', // bumped on every engine update; drift-detector already skips it
]);

/** Files a system leaves in a folder it shows, in lower case: never the engine's, never an edit. */
const SYSTEM_FILES = new Set([
    '.ds_store',
    'thumbs.db',
    'desktop.ini',
]);

/**
 * @param {string} file - A path or a name.
 * @returns {boolean} Whether a system left it, in whatever letter case.
 */
function isSystemFile(file) {
    return SYSTEM_FILES.has(path.basename(file).toLowerCase());
}

/**
 * Where the maintenance scripts live, relative to the project root. The one place
 * the location is written: the maintenance-layout step changes this line and nothing
 * else. The scripts are never `require`d from the engine, only probed for and run.
 */
const MAINTENANCE_SCRIPTS_DIR = [
    'scripts',
];

/** The requests to end that a program can catch: the keyboard, another program, a closed terminal. */
const REQUESTS_TO_END = /** @type {const} */ ([
    'SIGINT',
    'SIGTERM',
    'SIGHUP',
]);

/** The line that shows which pre-commit hooks the installer wrote (and `remove` may delete). */
const HOOK_MARKER = '# MagicSpec Pre-commit Hook';

/**
 * Path of a maintenance script, whether or not it exists in this checkout.
 *
 * @param {string} name - File name, for example `generate-checksums.js`.
 * @returns {string} Absolute path under the project's maintenance folder.
 */
function maintenanceScript(name) {
    return path.join(resolveProjectRoot(), ...MAINTENANCE_SCRIPTS_DIR, name);
}

/**
 * @param {string} target - Path to canonicalize.
 * @returns {string} The real path, or the resolved path when it cannot be read.
 */
function realPathOrSelf(target) {
    try {
        return fs.realpathSync.native(target);
    } catch {
        return path.resolve(target);
    }
}

/**
 * Whether this checkout is the engine's own repository — as opposed to an
 * installation, which has the engine folder under a host directory and no
 * maintenance scripts.
 *
 * The predicate has two halves and needs both: the engine folder is where the
 * repository keeps it (`<root>/skills/magicspec`), and the manifest builder is in the
 * maintenance folder (`<root>/scripts`). A project may own a `scripts/` folder, and no host installs a skill at
 * `<root>/skills/`, so neither half alone is a signal. It is a presence probe,
 * never a `require`, so the engine still loads and runs with no maintenance
 * folder. It answers one question — "can this checkout bless an engine change by
 * regenerating `.checksums`?" — and decides which remedy an integrity failure may
 * name: `update-engine-meta` in the developer repo, a restore everywhere else.
 * It is the only place the question is asked.
 *
 * @returns {boolean} True in the developer repository, false in an installation.
 */
function hasEngineWriteTooling() {
    let root;
    try {
        root = resolveProjectRoot();
    } catch {
        return false;
    }
    const engine = realPathOrSelf(engineRoot());
    const inPlace = realPathOrSelf(path.join(root, 'skills', 'magicspec')) === engine;
    return inPlace && fs.existsSync(maintenanceScript('generate-checksums.js'));
}

// ───────────────────────────────────────────────────────────────────────────
// Dry-Run Guard (Read-Only Invariant)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Indicates whether the current process is running under dry-run semantics.
 * Set by orchestrators (e.g. sync.js) via MAGIC_DRY_RUN=1. All filesystem
 * mutation helpers below honor this flag — callers should prefer them over
 * raw fs.* write calls to preserve the read-only invariant.
 *
 * @returns {boolean} True when MAGIC_DRY_RUN is set to a truthy value.
 */
function isDryRun() {
    const v = process.env.MAGIC_DRY_RUN;
    return v === '1' || v === 'true';
}

/** How often, and after how many milliseconds, a step another program holds up is tried again. */
const TRIES = 10;
const TRY_AFTER = 100;

/**
 * Takes a step again while it fails. A program that looks at new files, as a virus scanner, an
 * indexer or an editor does, may hold one for a moment. What the refusal is called differs from
 * system to system and from kind of hold to kind of hold, so none is singled out.
 *
 * @template T
 * @param {() => T} step
 * @param {string} [file] - The file the step reads or changes, for a failure that does not name it.
 * @returns {T}
 * @throws {Error} When the step fails to the last, with the last failure.
 */
function patiently(step, file) {
    for (let left = TRIES; ; left--) {
        try {
            return step();
        } catch (err) {
            if (left <= 1) throw file === undefined ? err : naming(err, file);
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, TRY_AFTER);
        }
    }
}

/**
 * A failure that says which file it is about. The system names no path when it refuses to read or
 * write a file that is open already, as one whose bytes another program has locked.
 *
 * @param {Error} error
 * @param {string} file
 * @returns {Error} The same error, with the file in its message.
 */
function naming(error, file) {
    if (error.message.includes(file)) return error;
    const { message, stack } = error;
    error.message = `${message} '${file}'`;
    // The stack was written with the message as it was, and is what an uncaught error prints.
    error.stack = stack?.replace(message, () => error.message);
    return error;
}

/**
 * Writes a text from the start of an open file. The position is named, since the handle of a file
 * that was read stands at its end.
 *
 * @param {number} handle
 * @param {Buffer} bytes
 * @returns {void}
 * @throws {Error} When a part of it cannot be written.
 */
function writeFromStart(handle, bytes) {
    for (let at = 0; at < bytes.length; )
        at += fs.writeSync(handle, bytes, at, bytes.length - at, at);
}

/**
 * Gives an open file back the text it had. A second refusal is not told: the caller has the first,
 * which says why the file could not be changed.
 *
 * @param {number} handle
 * @param {Buffer} was
 * @returns {void}
 */
function putBack(handle, was) {
    try {
        writeFromStart(handle, was);
        if (fs.fstatSync(handle).size > was.length) fs.ftruncateSync(handle, was.length);
    } catch {}
}

/**
 * Writes a file without emptying it first. The runtime's own write empties a file as it opens it,
 * so one that another program lets be opened and not changed would be left empty by the refusal.
 * It is written in its place and not replaced by a rename, which Windows refuses while a program
 * merely keeps the file open, and which would part a hard link from its twins. It is cut to the new
 * length last, since a cut made first loses the end of the old text when the write is refused. Windows
 * refuses the cut alone while another program has the file mapped into its memory, and the old text is
 * then put back.
 *
 * @param {string} file
 * @param {string|Buffer} content
 * @returns {void}
 * @throws {Error} When the file cannot be written, with its name; its old content is then whole, unless
 *   putting it back is refused too.
 */
function overwrite(file, content) {
    try {
        const bytes = Buffer.from(content);
        let handle;
        try {
            handle = fs.openSync(file, 'r+');
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
            fs.writeFileSync(file, bytes);
            return;
        }
        try {
            const was = fs.readFileSync(handle);
            try {
                writeFromStart(handle, bytes);
                fs.ftruncateSync(handle, bytes.length);
            } catch (error) {
                putBack(handle, was);
                throw error;
            }
        } finally {
            fs.closeSync(handle);
        }
    } catch (error) {
        throw naming(error, file);
    }
}

/**
 * Writes a file, honoring MAGIC_DRY_RUN. In dry-run mode, logs the intended
 * mutation (path + whether content would actually change) and skips the write.
 *
 * @param {string} filePath - Absolute or relative target path.
 * @param {string|Buffer} content - Data to write.
 * @returns {boolean} True when a physical write occurred; false under dry-run.
 */
function writeFileSafe(filePath, content) {
    if (isDryRun()) {
        const existed = fs.existsSync(filePath);
        const changed = !existed || fs.readFileSync(filePath, 'utf8') !== String(content);
        const rel = path.relative(process.cwd(), filePath);
        const tag = existed ? (changed ? 'would modify' : 'unchanged') : 'would create';
        console.log(`  🧪 [dry-run] ${tag}: ${rel}`);
        return false;
    }
    patiently(() => overwrite(filePath, content));
    return true;
}

/**
 * Appends to a file, honoring MAGIC_DRY_RUN.
 *
 * @param {string} filePath - Absolute or relative target path.
 * @param {string|Buffer} content - Data to append.
 * @returns {boolean} True when a physical append occurred; false under dry-run.
 */
function appendFileSafe(filePath, content) {
    if (isDryRun()) {
        const rel = path.relative(process.cwd(), filePath);
        console.log(`  🧪 [dry-run] would append to: ${rel}`);
        return false;
    }
    fs.appendFileSync(filePath, content);
    return true;
}

/**
 * Creates a directory (recursive), honoring MAGIC_DRY_RUN.
 *
 * @param {string} dirPath - Absolute or relative directory path.
 * @returns {boolean} True when a physical mkdir occurred; false under dry-run.
 */
function mkdirSafe(dirPath) {
    if (fs.existsSync(dirPath)) return false;
    if (isDryRun()) {
        const rel = path.relative(process.cwd(), dirPath);
        console.log(`  🧪 [dry-run] would create dir: ${rel}`);
        return false;
    }
    fs.mkdirSync(dirPath, {
        recursive: true,
    });
    return true;
}

/**
 * Converts Windows-style backslashes to POSIX forward slashes.
 * Use when emitting paths into JSON, logs, or any cross-platform surface.
 *
 * @param {string} p - Path with any separator mix.
 * @returns {string} Path using forward slashes only.
 */
function normalizePath(p) {
    return String(p).replace(/\\/g, '/');
}

/**
 * Calculates SHA256 hash of a file.
 *
 * @param {string} filePath - Absolute or relative path to the file.
 * @returns {string} Hex-encoded SHA256 hash.
 * @throws {Error} If the file cannot be read.
 */
function hashFile(filePath) {
    const fileBuffer = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(fileBuffer).digest('hex');
}

/**
 * Calculates SHA256 hash of a file with retry safety for race conditions.
 * Returns null if the file does not exist.
 *
 * @param {string} filePath - Absolute or relative path to the file.
 * @param {number} [retry=5] - Number of retry attempts on read failure.
 * @returns {string|null} Hex-encoded SHA256 hash, or null if file missing.
 * @throws {Error} If all retries are exhausted.
 */
function hashFileSafe(filePath, retry = 5) {
    if (!fs.existsSync(filePath)) return null;
    try {
        return hashFile(filePath);
    } catch (e) {
        if (retry > 0) {
            // Synchronous 200 ms pause that sleeps instead of burning a core.
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
            return hashFileSafe(filePath, retry - 1);
        }
        throw e;
    }
}

/**
 * Describes HOW a file differs from the hash its manifest recorded, so an
 * integrity finding can say more than "modified": both hashes, and whether the
 * bytes are the recorded content with other line endings — the difference that
 * is both common (autocrlf, an editor's `files.eol`, a tool that rewrites a
 * file) and invisible in an editor. A field report of two engine files flagged
 * and later found byte-identical to the release could not be explained
 * afterwards, because `modified locally` was printed alike for an edit, a
 * line-ending conversion and a swapped manifest, and no hash was recorded.
 *
 * Total by design: a diagnostic must never become a second failure, so an
 * unreadable file yields `null` and the caller simply omits the detail.
 *
 * @param {string} filePath - Path of the file on disk.
 * @param {string} expectedHash - Hex SHA-256 the manifest records for it.
 * @returns {{expected: string, actual: string, found: string, lineEndingsOnly: boolean, expectedEol: (string|null)}|null}
 *   `found` is the file's own line-ending style (`LF`, `CRLF`, `mixed`, `none`);
 *   `expectedEol` (`LF` or `CRLF`) is the style the manifest's bytes use, set only
 *   when line endings are the whole difference. `null` when the file cannot be read.
 */
function describeManifestDelta(filePath, expectedHash) {
    let buf;
    try {
        buf = fs.readFileSync(filePath);
    } catch {
        return null;
    }
    const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
    const actual = sha(buf);
    // 'latin1' maps every byte to exactly one code unit, so the decode/encode
    // round trip below is lossless for any content, multi-byte text included.
    const text = buf.toString('latin1');
    const crlf = (text.match(/\r\n/g) || []).length;
    const lf = (text.match(/(?<!\r)\n/g) || []).length;
    const found = crlf && lf ? 'mixed' : crlf ? 'CRLF' : lf ? 'LF' : 'none';

    let expectedEol = null;
    if (actual !== expectedHash) {
        const asLf = text.replace(/\r\n/g, '\n');
        if (sha(Buffer.from(asLf, 'latin1')) === expectedHash) expectedEol = 'LF';
        else if (sha(Buffer.from(asLf.replace(/\n/g, '\r\n'), 'latin1')) === expectedHash)
            expectedEol = 'CRLF';
    }
    return {
        expected: expectedHash,
        actual,
        found,
        lineEndingsOnly: expectedEol !== null,
        expectedEol,
    };
}

/**
 * Recursively collects all files in a directory. A link is one of them, wherever it leads, and is never
 * followed.
 *
 * @param {string} dirPath - Root directory to scan.
 * @param {string[]} [ignoreDirs=['history']] - Directory names to skip.
 * @param {string[]} [arrayOfFiles=[]] - Accumulator for recursive calls.
 * @returns {string[]} Array of absolute file paths.
 */
function getAllFiles(
    dirPath,
    ignoreDirs = [
        'history',
    ],
    arrayOfFiles = [],
) {
    for (const entry of fs.readdirSync(dirPath, {
        withFileTypes: true,
    })) {
        const fullPath = path.join(dirPath, entry.name);
        if (!entry.isDirectory()) arrayOfFiles.push(fullPath);
        else if (!ignoreDirs.includes(entry.name)) getAllFiles(fullPath, ignoreDirs, arrayOfFiles);
    }

    return arrayOfFiles;
}

// ───────────────────────────────────────────────────────────────────────────
// Scan Hygiene (Shared Skip Floor)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Build/tooling noise directories that no engine scanner ever treats as a
 * scan target, regardless of its domain.
 *
 * This is the *shared* half of every scanner's skip list. Each scanner unions
 * it with its own domain excludes — directories that are out of scope for
 * that tool's question (e.g. `.magicspec` is excluded by extract-rationale but
 * is the primary subject of detect-communities). Domain excludes stay local
 * to each scanner by design; only genuinely tool-agnostic noise belongs here.
 *
 * The floor is kept hardcoded even though most projects gitignore these
 * paths: scanners union it with `loadGitignore` (never replace one with the
 * other), so projects whose .gitignore does not cover their build output are
 * still protected.
 *
 * @type {ReadonlyArray<string>}
 */
const BUILD_NOISE_DIRS = Object.freeze([
    'node_modules',
    '.git',
    '.venv',
    'venv',
    'env',
    'ENV',
    '__pycache__',
    '.pytest_cache',
    '.ruff_cache',
    'dist',
    'build',
    'target',
    'temp',
    'sandbox',
    '.hatch',
]);

/**
 * The generic build-output names of the floor. They are skipped only where they are build
 * output — directly under the project root — because a nested folder of the same name
 * (`internal/build`, `src/env`, a Go or Java package) is ordinary source, and skipping it would
 * leave a blind spot that no scan reports. The other names of the floor are never source at
 * any depth.
 *
 * @type {ReadonlyArray<string>}
 */
const ROOT_ONLY_NOISE_DIRS = Object.freeze([
    'env',
    'ENV',
    'dist',
    'build',
    'target',
    'temp',
    'sandbox',
]);

/**
 * The folders in which a host keeps a copy of the engine or its projections inside a project. They
 * are the engine and not the project's code, so every scan leaves them out whatever the ignore file
 * says, the way it leaves out the folders of the floor.
 *
 * @type {ReadonlyArray<string>}
 */
const ENGINE_COPY_DIRS = Object.freeze([
    '.claude/skills/magicspec',
    '.agents/skills/magicspec',
    '.qwen/skills/magicspec',
]);

/**
 * Whether a scanner skips a directory entry by name.
 *
 * @param {Set<string>|ReadonlyArray<string>} skipNames - The scanner's skip set (the floor plus its own excludes).
 * @param {string} name - The entry's own name.
 * @param {string} relPath - The entry's forward-slash path relative to the project root.
 * @returns {boolean} True when the name is in the set and, for a root-only name, the entry is at the root.
 */
function isSkippedDir(skipNames, name, relPath) {
    if (ENGINE_COPY_DIRS.includes(String(relPath))) return true;
    const listed = skipNames instanceof Set ? skipNames.has(name) : skipNames.includes(name);
    if (!listed) return false;
    return !ROOT_ONLY_NOISE_DIRS.includes(name) || !String(relPath).includes('/');
}

// ───────────────────────────────────────────────────────────────────────────
// Shared Walkers and Probes
// ───────────────────────────────────────────────────────────────────────────

/**
 * Collects the files under a directory, depth first, in directory order. A symbolic link is
 * never followed and a directory that cannot be read is skipped without a word.
 *
 * @param {string} dir - Absolute directory to walk.
 * @param {{skipDir?: (entry: import('fs').Dirent, abs: string) => boolean, takeFile?: (entry: import('fs').Dirent, abs: string) => boolean}} [filters] - `skipDir` true leaves a directory unvisited; `takeFile` true collects a file (default: every file).
 * @param {string[]} [result] - Accumulator.
 * @returns {string[]} Absolute paths of the collected files.
 */
function walkFiles(dir, filters = {}, result = []) {
    let entries;
    try {
        entries = fs.readdirSync(dir, {
            withFileTypes: true,
        });
    } catch {
        return result;
    }
    for (const entry of entries) {
        if (entry.isSymbolicLink()) continue;
        const abs = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (!filters.skipDir?.(entry, abs)) walkFiles(abs, filters, result);
        } else if (entry.isFile() && (!filters.takeFile || filters.takeFile(entry, abs))) {
            result.push(abs);
        }
    }
    return result;
}

/**
 * @param {string} dir - Directory holding specifications.
 * @returns {string[]} The names of its Markdown files.
 * @throws {Error} When the directory cannot be read.
 */
function listMarkdownFiles(dir) {
    return fs.readdirSync(dir).filter((name) => name.endsWith('.md'));
}

/**
 * Reads one value option of a scanner; `--name x` and `--name=x` mean the same.
 *
 * @param {string[]} args - The script's arguments.
 * @param {string} flag - The option as typed, such as `--scope`.
 * @returns {string|null} The value, or null when the option is absent or empty.
 */
function readOptionValue(args, flag) {
    const at = args.findIndex((a) => a === flag || a.startsWith(`${flag}=`));
    if (at === -1) return null;
    return args[at].startsWith(`${flag}=`)
        ? args[at].slice(flag.length + 1) || null
        : args[at + 1] || null;
}

/**
 * @param {string} p - Path to inspect.
 * @returns {boolean} True for a symbolic link or a junction, without following it.
 */
function isLink(p) {
    try {
        return fs.lstatSync(p).isSymbolicLink();
    } catch {
        return false;
    }
}

/**
 * @param {string} p - Path to resolve.
 * @returns {string|null} Its real path, or null when it does not exist.
 */
function realOrNull(p) {
    try {
        return fs.realpathSync.native(p);
    } catch {
        return null;
    }
}

/**
 * Removes a folder a script made for itself. What the script reports is decided by then, so a folder
 * that another program holds is an answer here and never an error.
 *
 * @param {string} dir
 * @returns {string|null} Why the folder stays, or null when it is gone.
 */
function removeFolder(dir) {
    try {
        fs.rmSync(dir, {
            recursive: true,
            force: true,
            maxRetries: 3,
        });
        return null;
    } catch (err) {
        return err.message;
    }
}

/**
 * Runs a script's `main` and exits with its code; a crash prints one line (and the stack under
 * `MAGIC_DEBUG`) and exits 1.
 *
 * @param {string} name - The script's name, for the failure line.
 * @param {() => number} main - The script body, returning its exit code.
 * @returns {void}
 */
function runMain(name, main) {
    try {
        process.exit(main());
    } catch (err) {
        console.error(`❌ ${name} failed: ${err.message}`);
        if (process.env.MAGIC_DEBUG) console.error(err.stack);
        process.exit(1);
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Project Location (Single Source of Truth)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Name of the SDD state folder at the project root. This is the one place the
 * name is spelled: scripts build state paths through `statePath()` and compare
 * against this constant, so a rename is a change here and in the shipped text.
 */
const STATE_DIR_NAME = '.magicspec';

/**
 * Builds a path inside the state folder of a project.
 *
 * @param {string} rootDir - Project root (see `resolveProjectRoot`).
 * @param {...string} segments - Path segments below the state folder.
 * @returns {string} `<rootDir>/<state folder>/<segments>`.
 */
function statePath(rootDir, ...segments) {
    return path.join(rootDir, STATE_DIR_NAME, ...segments);
}

/**
 * Locates the engine folder — the one that holds `.version`, `templates/` and
 * `scripts/` — from this file's own location. It is the only fixed point the
 * engine has: a script that needs a template, a role card or the version asks
 * here instead of counting `..` from its own depth. The result is the real
 * location, which for a linked or cached installation lies outside the project.
 *
 * @returns {string} Absolute path of the engine folder.
 */
function engineRoot() {
    return path.resolve(__dirname, '..');
}

/**
 * The engine folder as a command line should name it: relative to the project
 * root when it lies inside the project (`skills/magicspec` here, `.agents/skills/magicspec`
 * in an installation), absolute when it lies
 * outside (a linked or cached installation). The executor exports the path it
 * was started by as `MAGIC_ENGINE_DIR`, so a skill folder reached through a link
 * is named by the link — the path the project can run — and not by the real
 * location Node resolves it to.
 *
 * @returns {string} Forward-slash path, without a trailing slash.
 */
function engineRel() {
    const engine = process.env.MAGIC_ENGINE_DIR
        ? path.resolve(process.env.MAGIC_ENGINE_DIR)
        : engineRoot();
    let root;
    try {
        root = resolveProjectRoot();
    } catch {
        root = process.cwd();
    }
    const rel = normalizePath(path.relative(root, engine));
    if (rel === '') return '.';
    return rel.startsWith('..') || path.isAbsolute(rel) ? normalizePath(engine) : rel;
}

/**
 * The command that starts the executor, as printed in hints and remedies.
 *
 * @returns {string} `node <engine folder>/scripts/executor.js`.
 */
function executorHint() {
    return `node ${engineRel()}/scripts/executor.js`;
}

/**
 * @param {string} candidate - Path to probe.
 * @returns {boolean} True when the path exists and is a directory.
 */
function isDirectory(candidate) {
    try {
        return fs.statSync(candidate).isDirectory();
    } catch {
        return false;
    }
}

/**
 * Finds the project an engine command acts on, from the working context and
 * never from the engine's own location (the engine may be linked, cached or
 * installed at any depth). The first of these decides:
 *
 *   1. the explicit root — `opts.root` (the `--root` argument), then `MAGIC_ROOT`;
 *   2. the nearest ancestor of the working directory that holds the state folder;
 *   3. the nearest ancestor that holds a `.git` entry (a directory or a file);
 *   4. the working directory itself — a project that has neither yet.
 *
 * Ancestors are walked on the path the operating system reports for the working
 * directory; links are not resolved, so a project reached through a junction
 * keeps the project's own ancestors.
 *
 * @param {{root?: string, cwd?: string, env?: NodeJS.ProcessEnv}} [opts] - Overrides; defaults are the process state.
 * @returns {string} Absolute project root.
 * @throws {Error} When an explicit root names something that is not a directory.
 */
function resolveProjectRoot(opts = {}) {
    const cwd = path.resolve(opts.cwd || process.cwd());
    const env = opts.env || process.env;
    const explicit = opts.root || env.MAGIC_ROOT;

    if (explicit) {
        const abs = path.resolve(cwd, explicit);
        if (!isDirectory(abs)) {
            const source = opts.root ? '--root' : 'MAGIC_ROOT';
            throw new Error(`Project root '${abs}' (from ${source}) is not a directory.`);
        }
        return abs;
    }

    const ancestors = [];
    for (let dir = cwd; ; ) {
        ancestors.push(dir);
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
    }

    return (
        ancestors.find((dir) => isDirectory(path.join(dir, STATE_DIR_NAME))) ||
        ancestors.find((dir) => fs.existsSync(path.join(dir, '.git'))) ||
        cwd
    );
}

// ───────────────────────────────────────────────────────────────────────────
// Graph Artifact Locations (Single Source of Truth)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Name of the folder, inside the state folder, that holds everything the graph derives. It begins
 * with a full stop, as every folder the engine keeps at the root of the state folder does: a
 * workspace name cannot, so a workspace never shares its name with one of them.
 */
const GRAPH_DIR_NAME = '.graph';

/**
 * Locates the artifacts the graph subsystem derives. They all live in one folder
 * because the wiki, the page and the snapshots are generated from the graph and
 * are stale the moment it is. The general state cache (`.cache/`) is not graph
 * specific and stays where it is.
 *
 * @param {string} designAbs - Absolute path of the state folder (the one holding `workspace.json`).
 * @returns {{dir: string, cache: string, wiki: string, html: string, snapshot: string, before: string}}
 */
function graphPaths(designAbs) {
    const dir = path.join(designAbs, GRAPH_DIR_NAME);
    return {
        dir,
        cache: path.join(dir, '.cache'),
        wiki: path.join(dir, 'wiki'),
        html: path.join(dir, 'graph.html'),
        snapshot: path.join(dir, 'snapshot.json'),
        before: path.join(dir, 'before.json'),
    };
}

// ───────────────────────────────────────────────────────────────────────────
// CLI Argument Grammar (Single Source of Truth)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Canonical shape of a workspace *name* (not a path): the value accepted by
 * `--workspace` on `executor.js`. Shared so every guard rejects the same set.
 *
 * Scripts that take a workspace *directory* (`update-state.js`) must NOT use
 * this — a directory legitimately contains separators.
 */
const WORKSPACE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/**
 * The names a file system reserves for a device, in any letter case. A folder of such a name cannot
 * be written on Windows (what is written under it goes to the device and is lost), and a project
 * that holds one cannot be checked out there, so no command accepts one as a workspace name.
 */
const RESERVED_DEVICE_NAME_RE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * Why a name cannot be a workspace name: the one sentence every guard prints after its own lead.
 *
 * @param {unknown} name - The name that was given.
 * @returns {string|null} The reason, or null when the name is a valid workspace name.
 */
function workspaceNameProblem(name) {
    if (typeof name !== 'string' || !WORKSPACE_NAME_RE.test(name)) {
        return `Must match ${WORKSPACE_NAME_RE}.`;
    }
    if (RESERVED_DEVICE_NAME_RE.test(name)) {
        return `It is a name that file systems reserve for a device (CON, PRN, AUX, NUL, COM1 to COM9, LPT1 to LPT9), so what is written under it is lost; choose another name.`;
    }
    return null;
}

/**
 * @param {unknown} name - The name that was given.
 * @returns {boolean} True when the name may be a workspace name.
 */
function isWorkspaceName(name) {
    return workspaceNameProblem(name) === null;
}

/**
 * The one sentence for a workspace name the registry does not hold: it names the name and
 * lists what is registered, so the person can correct the typo instead of guessing.
 *
 * @param {string} name - The name that was given.
 * @param {string[]} registered - The names `workspace.json` registers.
 * @returns {string} Message without a `HALT:` prefix.
 */
function unknownWorkspaceMessage(name, registered) {
    return `Unknown workspace '${name}'. Available: [${registered.join(', ')}].`;
}

/**
 * The names a parsed `workspace.json` registers: the keys whose entry is an object. An entry
 * that is `null` or a string registers nothing.
 *
 * @param {{workspaces?: unknown}|null|undefined} registry - The parsed registry.
 * @returns {string[]} Registered names, in registry order.
 */
function registeredWorkspaceNames(registry) {
    const entries = registry?.workspaces;
    if (!entries || typeof entries !== 'object') return [];
    return Object.keys(entries).filter(
        (name) => entries[name] && typeof entries[name] === 'object',
    );
}

/**
 * The check every script that writes into a workspace folder makes before it writes: the folder
 * must be one the registry beside it holds. A folder under the state folder that the registry does
 * not hold is how an artifact lands outside every workspace — a mistyped name, a name copied from
 * an example, a path composed by an agent.
 *
 * Only a judgment the registry can make is made. The state folder itself, a folder with no
 * registry beside it (a project that is not initialized yet, a custom design root) and a registry
 * without a `workspaces` object all pass: there is nothing to compare with.
 *
 * @param {string} workspaceDir - The folder a script is about to write into, absolute or relative to the working directory.
 * @returns {string|null} The message for an unregistered folder (without `HALT:`); `null` when the folder may be written.
 */
function unregisteredWorkspaceMessage(workspaceDir) {
    const abs = path.resolve(workspaceDir);
    let registry;
    try {
        registry = JSON.parse(
            fs.readFileSync(path.join(path.dirname(abs), 'workspace.json'), 'utf8'),
        );
    } catch {
        return null;
    }
    if (!registry?.workspaces || typeof registry.workspaces !== 'object') return null;
    const registered = registeredWorkspaceNames(registry);
    const name = path.basename(abs);
    return registered.includes(name) ? null : unknownWorkspaceMessage(name, registered);
}

/**
 * Splits an argument token into its flag name and first equals-sign position.
 *
 * @param {string} token - Argument token to split.
 * @returns {{equalsAt: number, key: string}} Flag name and equals-sign position, or -1 when absent.
 */
function flagParts(token) {
    const equalsAt = token.indexOf('=');
    return {
        equalsAt,
        key: equalsAt === -1 ? token : token.slice(0, equalsAt),
    };
}

/**
 * Handles one boolean flag token.
 *
 * @param {string} key - Flag name.
 * @param {number} equalsAt - Position of `=`, or -1 when absent.
 * @param {Object<string, boolean>} flags - Parsed boolean flags.
 * @param {string[]} errors - Parse errors to extend.
 * @returns {void}
 */
function recordBooleanFlag(key, equalsAt, flags, errors) {
    if (equalsAt !== -1) {
        errors.push(`'${key}' is a boolean flag and takes no value.`);
        return;
    }
    flags[key] = true;
}

/**
 * Parses a value-taking flag and returns the last argument index it consumed.
 *
 * @param {string[]} argv - All argument tokens.
 * @param {number} index - Current argument index.
 * @param {string} key - Flag name.
 * @param {number} equalsAt - Position of `=`, or -1 when absent.
 * @param {Object<string, string>} values - Parsed flag values.
 * @param {string[]} errors - Parse errors to extend.
 * @returns {number} Current index, or the index of a consumed value token.
 */
function parseValueFlag(argv, index, key, equalsAt, values, errors) {
    if (equalsAt !== -1) {
        const value = argv[index].slice(equalsAt + 1);
        if (value === '') {
            errors.push(`'${key}' requires a non-empty value.`);
            return index;
        }
        values[key] = value;
        return index;
    }

    const next = argv[index + 1];
    // A following flag means the value was omitted, not that it is `--x`.
    if (next === undefined || next.startsWith('--')) {
        errors.push(`'${key}' requires a value (use ${key}=<value> or ${key} <value>).`);
        return index;
    }
    if (next === '') {
        errors.push(`'${key}' requires a non-empty value.`);
        return index + 1;
    }
    values[key] = next;
    return index + 1;
}

/**
 * Parses or forwards one argument token and returns the last argument index it consumed.
 *
 * @param {string[]} argv - All argument tokens.
 * @param {number} index - Current argument index.
 * @param {Set<string>} valueFlags - Flags that require values.
 * @param {Set<string>} boolFlags - Flags that take no values.
 * @param {{values: Object<string, string>, flags: Object<string, boolean>, rest: string[], errors: string[]}} result - Parse result to update.
 * @returns {number} Current index, or the index of a consumed value token.
 */
function parseFlagToken(argv, index, valueFlags, boolFlags, result) {
    const token = argv[index];
    const { key, equalsAt } = flagParts(token);
    if (boolFlags.has(key)) {
        recordBooleanFlag(key, equalsAt, result.flags, result.errors);
        return index;
    }
    if (!valueFlags.has(key)) {
        result.rest.push(token);
        return index;
    }
    return parseValueFlag(argv, index, key, equalsAt, result.values, result.errors);
}

/**
 * Parses an argv slice under the shared flag grammar.
 *
 * @param {string[]} argv - Argument tokens already sliced past the script name.
 * @param {{valueFlags?: string[], boolFlags?: string[]}} [spec] - Flag taxonomy.
 * @returns {{values: Object<string,string>, flags: Object<string,boolean>, rest: string[], errors: string[]}}
 */
function parseFlags(argv, spec = {}) {
    const valueFlags = new Set(spec.valueFlags || []);
    const boolFlags = new Set(spec.boolFlags || []);
    const result = {
        values: Object.create(null),
        flags: Object.create(null),
        rest: [],
        errors: [],
    };
    for (let i = 0; i < argv.length; i++) {
        i = parseFlagToken(argv, i, valueFlags, boolFlags, result);
    }
    return result;
}

// ───────────────────────────────────────────────────────────────────────────
// Gitignore Filtering
// ───────────────────────────────────────────────────────────────────────────

/**
 * Translates one gitignore glob into a regular-expression source fragment.
 *
 * Glob semantics (not regex): `*` spans a single path segment, `?` one
 * character, `**` crosses segment boundaries. Every other regex metacharacter
 * is escaped so patterns like `.*_cache` mean "literal dot, then anything".
 *
 * @param {string} pattern - Gitignore pattern with leading `!`, leading `/` and trailing `/` already stripped.
 * @returns {string} Regex source (unanchored).
 */
function globToRegexSource(pattern) {
    let source = '';

    for (let i = 0; i < pattern.length; i++) {
        const char = pattern[i];

        if (char === '*') {
            if (pattern[i + 1] === '*') {
                // `**/` crosses directories (and may match zero of them); bare `**` matches anything.
                if (pattern[i + 2] === '/') {
                    source += '(?:.*/)?';
                    i += 2;
                } else {
                    source += '.*';
                    i += 1;
                }
            } else {
                source += '[^/]*';
            }
        } else if (char === '?') {
            source += '[^/]';
        } else {
            source += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
        }
    }

    return source;
}

/**
 * Loads `.gitignore` and compiles it into a path predicate that follows real
 * gitignore semantics for the subset relevant to source scanning:
 *
 *   - rules are **ordered**, and the *last* matching rule decides — this is what
 *     makes the `.env*` + `!.env.example` idiom work
 *   - a pattern containing a slash anywhere but the end is anchored to the root
 *     (`/dist`, `docs/build/`); otherwise it matches at any depth (`node_modules`)
 *   - globs are path-aware: `*` and `?` stop at `/`, `**` crosses segments
 *   - an ignored **directory** cannot be rescued by a negation inside it, matching
 *     git's own rule; ancestors are therefore evaluated before the leaf
 *   - `#` comments and blank lines are skipped
 *   - no rule applies to a path outside `rootDir`
 *
 * Trailing-slash (directory-only) patterns are applied to the leaf as well,
 * since callers invoke this predicate on directory entries to prune the walk.
 * A regular file whose name collides with a directory-only pattern is therefore
 * also ignored — an accepted, vanishingly rare imprecision.
 *
 * @param {string} [rootDir='.'] - Project root containing `.gitignore`.
 * @returns {function(string): boolean} Predicate: true when the relative path is ignored.
 */
function loadGitignore(rootDir = '.') {
    let content;
    try {
        content = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
    } catch {
        return () => false;
    }

    /** @type {{ re: RegExp, negated: boolean }[]} Ordered rules; last match wins. */
    const rules = [];

    for (const raw of content.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;

        const negated = line.startsWith('!');
        const body = (negated ? line.slice(1) : line).replace(/\/+$/, '');
        if (!body) continue;

        // Anchored when a separator appears at the start or the middle.
        const rooted = body.startsWith('/') || body.slice(0, -1).includes('/');
        const source = globToRegexSource(body.replace(/^\/+/, ''));
        if (!source) continue;

        rules.push({
            re: new RegExp(rooted ? `^${source}$` : `^(?:.*/)?${source}$`),
            negated,
        });
    }

    if (rules.length === 0) return () => false;

    /**
     * @param {string} relPath - Path relative to `rootDir`, any separator style.
     * @returns {boolean} True when the path lies inside an ignored tree.
     */
    return function isIgnored(relPath) {
        const normalized = normalizePath(relPath);
        if (!normalized || normalized === '.') return false;
        // A repository's rules never apply outside it: not to a path that leaves the root, and
        // not to one given as absolute, as a path on another drive comes out.
        if (path.isAbsolute(relPath) || normalized.split('/')[0] === '..') return false;

        const parts = normalized.split('/');
        let prefix = '';

        for (let i = 0; i < parts.length; i++) {
            prefix = i === 0 ? parts[0] : `${prefix}/${parts[i]}`;

            // Last matching rule wins, exactly as git resolves conflicts.
            let ignored = false;
            for (const rule of rules) {
                if (rule.re.test(prefix)) ignored = !rule.negated;
            }

            // An excluded ancestor is final: git never descends to re-include.
            if (ignored) return true;
        }

        return false;
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Paths Named by the Project
// ───────────────────────────────────────────────────────────────────────────

/**
 * Resolves a path that the project's own configuration names (`workspace.json` is part of the
 * repository, so a cloned repository chooses it) and returns it only when it stays inside the
 * project: relative, no `..` that leaves, and — through the nearest entry that exists — no link
 * that leads out, a link whose target is missing included. Data read back from the project is data, never a place to write elsewhere.
 *
 * @param {string} rootDir - Project root.
 * @param {unknown} relPath - The path as the configuration spells it.
 * @returns {string|null} The absolute path, or null when it is not a path inside the project.
 */
function resolveInsideProject(rootDir, relPath) {
    if (typeof relPath !== 'string' || relPath.trim() === '' || relPath.includes('\0')) return null;
    if (path.isAbsolute(relPath)) return null;
    const resolved = path.resolve(rootDir, relPath);
    if (!isWithinPath(rootDir, resolved) || resolved === path.resolve(rootDir)) return null;
    return resolveNearestContainedEntry(rootDir, resolved);
}

/**
 * Checks whether a resolved target stays within its base path.
 *
 * @param {string} base - Base directory.
 * @param {string} target - Resolved target path.
 * @returns {boolean} Whether the target is within the base.
 */
function isWithinPath(base, target) {
    const rel = path.relative(base, target);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * The text of a file, or null when it does not exist, a path that leads through a file included. A read that fails for another reason is taken
 * again, since another program may hold the file for a moment, and thrown when it fails to the
 * last: a file that could not be read is never one that is not there.
 *
 * @param {string} file
 * @returns {string | null}
 * @throws {Error} When the file is there and cannot be read.
 */
function readTextIfPresent(file) {
    return patiently(() => {
        try {
            return fs.readFileSync(file, 'utf8');
        } catch (error) {
            if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null;
            throw error;
        }
    }, file);
}

/**
 * Reads a path entry while distinguishing a missing component from other errors.
 *
 * @param {string} probe - Path component to inspect.
 * @returns {{entry: import('fs').Stats|null, error: boolean}} The entry, if present, and whether inspection failed.
 */
function readPathEntry(probe) {
    try {
        return {
            entry: fs.lstatSync(probe),
            error: false,
        };
    } catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
            return {
                entry: null,
                error: false,
            };
        }
        return {
            entry: null,
            error: true,
        };
    }
}

/**
 * Resolves one existing path component, rejecting links that leave the project.
 *
 * @param {string} realRoot - Canonical project root.
 * @param {string} probe - Existing path component.
 * @param {string} resolved - Requested absolute path.
 * @param {import('fs').Stats} entry - Existing directory entry.
 * @returns {string|null} Requested path when the entry remains inside the project.
 */
function resolveContainedEntry(realRoot, probe, resolved, entry) {
    if (entry.isSymbolicLink()) {
        let target;
        try {
            target = fs.realpathSync.native(probe);
        } catch {
            return null;
        }
        return isWithinPath(realRoot, target) ? resolved : null;
    }
    return isWithinPath(realRoot, realPathOrSelf(probe)) ? resolved : null;
}

/**
 * Checks the nearest existing component of a requested project-relative path.
 *
 * @param {string} rootDir - Project root.
 * @param {string} resolved - Requested absolute path.
 * @returns {string|null} Requested path when it stays inside the canonical project root.
 */
function resolveNearestContainedEntry(rootDir, resolved) {
    // The nearest component that exists as an entry, a link counting as one even when its target
    // does not (`existsSync` follows the link and calls a dangling one absent, which let a write
    // through a link to a missing outside file pass for a write in the project).
    const realRoot = realPathOrSelf(rootDir);
    let probe = resolved;
    for (;;) {
        const { entry, error } = readPathEntry(probe);
        if (error) return null;
        if (entry) return resolveContainedEntry(realRoot, probe, resolved, entry);
        const parent = path.dirname(probe);
        if (parent === probe) return null;
        probe = parent;
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Path Set Matching (Single Matcher Invariant)
// ───────────────────────────────────────────────────────────────────────────

/** Characters that make a path-set entry a pattern rather than a literal path. */
const PATH_PATTERN_CHARS = /[*?]/;

/**
 * Canonical spelling of one path-set entry — a workspace `scope` element or a Canonical
 * Reference `Path` cell: forward slashes, no leading `./` or `/`, no trailing slash.
 *
 * @param {string} entry - Entry as written.
 * @returns {string} The entry; `''` stands for the whole project.
 */
function normalizePathEntry(entry) {
    const spelled = normalizePath(String(entry).trim())
        .replace(/^(\.\/)+/, '')
        .replace(/^\/+/, '')
        .replace(/\/+$/, '');
    return spelled === '.' ? '' : spelled;
}

/**
 * Compiles one path-set entry into a test over repository-relative, forward-slash paths.
 * The one definition of what a scope entry or a reference path means:
 *
 *   `dir` or `dir/`   the folder itself and everything beneath it
 *   `file.ext`        exactly that file
 *   `*`               any characters within one path segment
 *   `**`              any characters across segments
 *
 * Matching is anchored at the repository root and case-sensitive. A pattern that names a
 * folder (`src/*`) covers what lies beneath what it matches, as a plain folder does.
 *
 * @param {string} entry - Entry as written.
 * @returns {{entry: string, source: string, isPattern: boolean, staticPrefix: string, test: function(string): boolean}}
 *   `staticPrefix` is the leading run of segments without a wildcard (the folder a pattern lives under).
 */
function compilePathEntry(entry) {
    const source = normalizePathEntry(entry);
    if (source === '') {
        return {
            entry,
            source,
            isPattern: false,
            staticPrefix: '',
            test: () => true,
        };
    }
    const isPattern = PATH_PATTERN_CHARS.test(source);
    const segments = source.split('/');
    const firstWild = segments.findIndex((s) => PATH_PATTERN_CHARS.test(s));
    const staticPrefix = (firstWild === -1 ? segments : segments.slice(0, firstWild)).join('/');
    if (!isPattern) {
        return {
            entry,
            source,
            isPattern,
            staticPrefix,
            test: (p) => p === source || p.startsWith(`${source}/`),
        };
    }
    const re = new RegExp(`^(?:${globToRegexSource(source)})(?:/.*)?$`);
    return {
        entry,
        source,
        isPattern,
        staticPrefix,
        test: (p) => re.test(p),
    };
}

/**
 * Compiles a list of path-set entries.
 *
 * @param {string[]} entries - Entries as written; blank ones are dropped.
 * @returns {{
 *   entries: ReturnType<typeof compilePathEntry>[],
 *   matches: function(string): boolean,
 *   matchedBy: function(string): (ReturnType<typeof compilePathEntry>|null),
 *   unmatched: function(Iterable<string>): ReturnType<typeof compilePathEntry>[],
 *   mayContain: function(string): boolean,
 * }} `matches` — some entry covers the path; `matchedBy` — the first that does;
 *   `unmatched` — the entries that cover none of the given paths (the Zero-Match Guard);
 *   `mayContain` — whether something under the given top-level folder can match.
 */
function compilePathSet(entries) {
    const compiled = (entries || [])
        .filter((e) => String(e).trim() !== '')
        .map((e) => compilePathEntry(e));
    return {
        entries: compiled,
        matches: (p) => compiled.some((c) => c.test(p)),
        matchedBy: (p) => compiled.find((c) => c.test(p)) || null,
        unmatched: (paths) => {
            const hit = compiled.map(() => false);
            for (const p of paths) {
                compiled.forEach((c, i) => {
                    if (!hit[i] && c.test(p)) hit[i] = true;
                });
                if (hit.every(Boolean)) break;
            }
            return compiled.filter((_, i) => !hit[i]);
        },
        mayContain: (topLevel) =>
            compiled.some((c) => {
                if (c.source === '') return true;
                const first = c.source.split('/')[0];
                if (first === '**') return true;
                if (!PATH_PATTERN_CHARS.test(first)) return first === topLevel;
                return new RegExp(`^(?:${globToRegexSource(first)})$`).test(topLevel);
            }),
    };
}

/**
 * Resolves the root .magicspec/ directory that contains workspace.json.
 * If MAGIC_WORKSPACE_DIR points to a workspace subdirectory, walks up one level.
 *
 * @param {string} rootDir - Project root (process.cwd()).
 * @returns {{designDir: string, designAbs: string}}
 */
function resolveDesignRoot(rootDir) {
    const envDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
    const candidate = path.resolve(rootDir, envDir);
    if (fs.existsSync(path.join(candidate, 'workspace.json'))) {
        return {
            designDir: envDir,
            designAbs: candidate,
        };
    }
    const parent = path.dirname(candidate);
    if (parent !== candidate && fs.existsSync(path.join(parent, 'workspace.json'))) {
        return {
            designDir: path.relative(rootDir, parent),
            designAbs: parent,
        };
    }
    return {
        designDir: envDir,
        designAbs: candidate,
    };
}

module.exports = {
    overwrite,
    patiently,
    hashFile,
    hashFileSafe,
    describeManifestDelta,
    getAllFiles,
    normalizePath,
    isDryRun,
    writeFileSafe,
    appendFileSafe,
    mkdirSafe,
    loadGitignore,
    resolveInsideProject,
    normalizePathEntry,
    compilePathEntry,
    compilePathSet,
    PATH_PATTERN_CHARS,
    resolveDesignRoot,
    resolveProjectRoot,
    statePath,
    engineRoot,
    engineRel,
    executorHint,
    graphPaths,
    parseFlags,
    GRAPH_DIR_NAME,
    STATE_DIR_NAME,
    BUILD_NOISE_DIRS,
    ROOT_ONLY_NOISE_DIRS,
    ENGINE_COPY_DIRS,
    isSkippedDir,
    walkFiles,
    listMarkdownFiles,
    readOptionValue,
    readTextIfPresent,
    isLink,
    realOrNull,
    removeFolder,
    runMain,
    WORKSPACE_NAME_RE,
    workspaceNameProblem,
    isWorkspaceName,
    unknownWorkspaceMessage,
    registeredWorkspaceNames,
    unregisteredWorkspaceMessage,
    VOLATILE_STATE_FILES,
    isSystemFile,
    hasEngineWriteTooling,
    maintenanceScript,
    HOOK_MARKER,
    REQUESTS_TO_END,
};
