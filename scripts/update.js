#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('update', module);

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
    REQUESTS_TO_END,
    engineRel,
    engineRoot,
    normalizePath,
    removeFolder,
    resolveProjectRoot,
    statePath,
} = require('./utils');
const hosts = require('./lib/hosts');
const { compareWithManifest } = require('./lib/engine-integrity');
const { readRepository } = require('./lib/feedback-draft');
const { withFileLock } = require('./lib/file-lock');
const {
    MAIN_LINE,
    compareVersions,
    versionOf,
    published,
    stageEngine,
    keepEngine,
    replaceEngine,
    runEngine,
} = require('./lib/engine-update');

// ═══════════════════════════════════════════════════════════════════════════
// UPDATE (replace the installed engine by a newer published one)
// ═══════════════════════════════════════════════════════════════════════════
//
// Usage: node scripts/executor.js update [edge] [--dry-run]

/** The most altered files the report names. */
const NAMED_FILES = 5;

const projectRoot = resolveProjectRoot();
/** The installed engine by its real path: what is replaced, whatever link led here. */
const engine = fs.realpathSync.native(engineRoot());
/** The file that keeps an engine to one update. It is beside the engine: several projects may use it. */
const lock = path.join(path.dirname(engine), '.magicspec-update.lock');
/** Milliseconds after which the lock of a machine that cannot be asked counts as left behind. */
const LOCK_LEFT = 600_000;

// ───────────────────────────────────────────────────────────────────────────
// What Is Installed
// ───────────────────────────────────────────────────────────────────────────

/**
 * An installation this command must not touch, with the way that applies to it.
 *
 * @returns {string|null}
 */
function refusal() {
    if (hosts.inPluginStore(engine))
        return 'This engine is a plugin, which the agent that installed it updates: `/plugin update magicspec@magicspec` in Claude Code, `codex plugin marketplace upgrade` in Codex.';
    if (fs.existsSync(path.join(engine, '..', '..', 'scripts', 'generate-checksums.js')))
        return "This is the engine's own repository: bring it up to date with version control.";
    return null;
}

/**
 * @returns {string[]} The files of the installed engine that differ from its manifest.
 */
function alteredFiles() {
    try {
        const { manifestMissing, modified, missing, added } = compareWithManifest();
        return manifestMissing
            ? [
                  '.checksums',
              ]
            : [
                  ...modified.map(({ file }) => file),
                  ...missing,
                  ...added,
              ];
    } catch {
        return [
            '.checksums',
        ];
    }
}

/**
 * @param {string[]} files
 * @returns {string} Their count and the first names.
 */
function named(files) {
    const rest = files.length - NAMED_FILES;
    return `${files.length} file(s) differ from its manifest: ${files.slice(0, NAMED_FILES).join(', ')}${rest > 0 ? ` and ${rest} more` : ''}`;
}

/**
 * Why the installed engine stays, or null when the offered one replaces it.
 *
 * @param {string|null} installed - The installed version; null when the engine states none.
 * @param {string[]} altered - From `alteredFiles`.
 * @param {{version: string, moves: boolean, label: string}} offer - From `published`.
 * @returns {string|null}
 */
function reasonToStay(installed, altered, offer) {
    if (installed === null) return null;
    const order = compareVersions(installed, offer.version);
    if (order < 0 || (order === 0 && altered.length > 0)) return null;
    if (order === 0)
        return `The engine is current: ${installed} is the version of ${offer.label}. Nothing was changed.`;
    const lines = [
        `The installed engine ${installed} is newer than ${offer.label} (${offer.version}) and stays. Nothing was changed.`,
    ];
    if (altered.length > 0) lines.push(`  altered   ${named(altered)}`);
    if (!offer.moves)
        lines.push(`  edge      \`update edge\` takes the state of the branch ${MAIN_LINE}`);
    return lines.join('\n');
}

// ───────────────────────────────────────────────────────────────────────────
// One Update at a Time
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {number} pid - The process a lock names.
 * @returns {boolean} Whether this machine has it, and it is not this one: numbers are given again,
 *   in a container soon.
 */
function isRunning(pid) {
    if (pid === process.pid) return false;
    try {
        process.kill(pid, 0);
        return true;
    } catch (err) {
        return err.code !== 'ESRCH';
    }
}

/**
 * Why another update keeps this one from the engine. The lock of a process that is gone keeps nobody.
 *
 * @returns {string|null}
 */
function heldByAnother() {
    let text;
    let age;
    try {
        text = fs.readFileSync(lock, 'utf8');
        age = Date.now() - fs.statSync(lock).mtimeMs;
    } catch {
        return null;
    }
    // A lock without a name was made this moment, or by nobody who can be asked.
    const [, pid, machine] = /^(\d+) (.+)$/m.exec(text) ?? [];
    if (machine === os.hostname() ? !isRunning(Number(pid)) : age > LOCK_LEFT) return null;
    return `another update of it is running (${pid ? `process ${pid} on ${machine}` : 'it gives no name'}); if none is, delete ${normalizePath(lock)}`;
}

/**
 * Makes the lock, unless there is one.
 *
 * @returns {boolean} Whether it was made.
 * @throws {Error} When it cannot be made for another reason.
 */
function makeLock() {
    try {
        fs.writeFileSync(lock, `${process.pid} ${os.hostname()}\n`, {
            flag: 'wx',
        });
        return true;
    } catch (err) {
        if (err.code === 'EEXIST') return false;
        throw new Error(`${normalizePath(lock)} cannot be made (${err.code})`);
    }
}

/**
 * Takes the engine for this update alone.
 *
 * @throws {Error} When another update has it, or the lock cannot be made.
 */
function takeEngine() {
    if (makeLock()) return;
    // One at a time judges a lock and removes it: of two that find the same one left behind, the
    // slower would otherwise remove the lock the faster has just made.
    withFileLock(`${lock}.guard`, () => {
        const why = heldByAnother();
        if (why) throw new Error(why);
        fs.rmSync(lock, {
            force: true,
        });
        if (!makeLock()) throw new Error(heldByAnother() ?? 'another update of it has just run');
    });
}

// ───────────────────────────────────────────────────────────────────────────
// What Follows the Engine
// ───────────────────────────────────────────────────────────────────────────

/**
 * Lets the new engine write again what an engine generates outside its folder, for the hosts whose
 * rule this project holds. A link to the skill names no host: several read one skills folder.
 *
 * @returns {{done: boolean, lines: string[]}} The lines of the report.
 */
function refreshProject() {
    if (!fs.existsSync(statePath(projectRoot)))
        return {
            done: true,
            lines: [
                '  project   not set up yet: nothing to bring in line',
            ],
        };
    const used = [
        ...new Set(
            hosts
                .findProjections(projectRoot)
                .filter(({ kind }) => kind !== 'link')
                .map(({ host }) => host),
        ),
    ];
    // Started by the path this command was started by: `init` writes that path into what it makes.
    const { ok, output } = runEngine(process.env.MAGIC_ENGINE_DIR || engine, projectRoot, [
        'init',
        ...(used.length > 0
            ? [
                  `--host=${used.join(',')}`,
              ]
            : []),
    ]);
    if (!ok)
        return {
            done: false,
            lines: [
                `  project   the \`init\` of the new engine failed; run it again${used.length > 0 ? ` with --host=${used.join(',')}` : ''}:`,
                output,
            ],
        };
    return {
        done: true,
        lines: [
            `  project   brought in line by \`init\`${used.length > 0 ? ` for ${used.join(', ')}` : ''}`,
            ...output.split('\n').filter((line) => line.includes('⚠️')),
        ],
    };
}

/**
 * `refreshProject` with an answer for a project it cannot read: the engine is replaced by then, and
 * nothing that is left to do says otherwise.
 *
 * @returns {ReturnType<typeof refreshProject>}
 */
function refreshed() {
    try {
        return refreshProject();
    } catch (err) {
        return {
            done: false,
            lines: [
                `  project   not brought in line (${err.message}): run \`init --host=<your hosts>\` when that is settled`,
            ],
        };
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Prints a line that has left this process before the next statement runs, so it is read even when
 * the process is ended without a chance to say more.
 *
 * @param {string} line
 */
function printAtOnce(line) {
    try {
        fs.writeSync(process.stderr.fd, `${line}\n`);
    } catch {
        console.error(line);
    }
}

/**
 * Lets no request to end this command — from the keyboard, a closed terminal or a host whose time
 * limit has passed — end it from here on. What is left to do ends by itself within seconds, and
 * only then are the folder and the project whole and the report printed.
 */
function holdRequests() {
    for (const signal of REQUESTS_TO_END) process.on(signal, () => {});
}

/**
 * Downloads, proves and installs the offered engine, and prints the report.
 *
 * @param {Awaited<ReturnType<typeof published>>} offer
 * @returns {Promise<number>} Exit code.
 * @throws {Error} When the engine could not be replaced.
 */
async function install(offer) {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'magicspec-update-'));
    /** The line that names the temporary folder when it stays; what was done is decided before it. */
    const tidy = () => {
        const why = removeFolder(scratch);
        return why
            ? [
                  `  left      ${normalizePath(scratch)}/ — a temporary folder that could not be removed (${why}); delete it when no program holds it`,
              ]
            : [];
    };
    let taken = false;
    try {
        const staged = await stageEngine(offer, scratch);
        takeEngine();
        taken = true;
        const outcome = replaceInstalled(offer, staged);
        console.log(
            [
                ...outcome.report,
                ...tidy(),
                ...outcome.ending,
            ].join('\n'),
        );
        return outcome.done ? 0 : 1;
    } catch (err) {
        for (const line of tidy()) console.error(line);
        throw err;
    } finally {
        // One that stays names a process that is about to end: the next update takes it over.
        if (taken) removeFolder(lock);
    }
}

/**
 * Puts the offered engine in the place of the installed one and brings the project in line. What is
 * installed is read here, where no other update can change it: one may have ended since the offer.
 *
 * @param {Awaited<ReturnType<typeof published>>} offer
 * @param {string} staged - The offered engine, unpacked and proven.
 * @returns {{done: boolean, report: string[], ending: string[]}} The lines of the report.
 * @throws {Error} When the engine could not be replaced.
 */
function replaceInstalled(offer, staged) {
    const version = versionOf(staged) ?? offer.version;
    const installed = versionOf(engine);
    const altered = alteredFiles();
    const stays = reasonToStay(installed, altered, {
        ...offer,
        version,
    });
    if (stays)
        return {
            done: true,
            report: [
                `[Update] ${stays}`,
            ],
            ending: [],
        };
    const { kept, lost } = keepEngine(engine, statePath(projectRoot));
    const inside = path.relative(projectRoot, kept);
    const keptShown = normalizePath(inside.startsWith('..') ? kept : inside);
    holdRequests();
    printAtOnce(
        `[Update] Replacing the engine. The installed one is kept whole in ${keptShown}/: if this run ends without a report, put its files in place of those in ${engineRel()}/ and run \`init\` again.`,
    );
    const files = replaceEngine({
        staged,
        engine,
        kept,
        lost,
        projectRoot,
    });
    const { done, lines } = refreshed();
    return {
        done,
        report: [
            `[Update] The engine is now ${version}, from ${offer.label} (was ${installed || 'of no stated version'}).`,
            `  replaced  ${engineRel()}/ — ${files} files`,
            ...(altered.length > 0
                ? [
                      `  altered   in the previous engine ${named(altered)}`,
                  ]
                : []),
            `  kept      ${keptShown}/ — the previous engine; to go back, put its files in place of the new ones and run \`init\` again`,
            ...lost.map(
                ({ link, why }) =>
                    `  link      ${link} — not in that copy: it could not be made (${why})`,
            ),
            ...lines,
        ],
        ending: [
            `  changes   ${offer.changes}`,
            'Next: /magicspec analyze — deep reasoning',
        ],
    };
}

/**
 * Entry point.
 *
 * @returns {Promise<number>} Exit code: 0 when the engine was replaced or may stay, else 1.
 */
async function main() {
    const argv = process.argv.slice(2);
    const dryRun = argv.includes('--dry-run');
    const word = argv.find((arg) => !arg.startsWith('--'));
    if (word !== undefined && word !== 'edge') {
        console.error(
            `HALT: Unknown argument '${word}'. Forms: update (the latest release), update edge (the branch ${MAIN_LINE}); --dry-run with either changes nothing.`,
        );
        return 1;
    }
    const refused = refusal();
    if (refused) {
        console.error(`HALT: ${refused}`);
        return 1;
    }
    // Looked at first: while another update replaces the engine, no file of it may be there to read.
    const why = heldByAnother();
    if (why) {
        console.error(`HALT: The engine was not updated: ${why}.`);
        return 1;
    }
    const repository = readRepository();
    if (!repository) {
        console.error(
            'HALT: The engine folder states no address of its repository: replace it from a release by hand.',
        );
        return 1;
    }
    try {
        const offer = await published(word === 'edge' ? 'edge' : 'release', repository);
        const installed = versionOf(engine);
        const altered = alteredFiles();
        const stays = reasonToStay(installed, altered, offer);
        if (stays) {
            console.log(`[Update] ${stays}`);
            return 0;
        }
        if (dryRun) {
            console.log(
                `[Update] Would replace the engine ${installed || 'of no stated version'} in ${engineRel()}/ by ${offer.version}, from ${offer.label}. Nothing was changed (dry run).${altered.length > 0 ? `\n  altered   ${named(altered)}` : ''}\n  changes   ${offer.changes}`,
            );
            return 0;
        }
        return await install(offer);
    } catch (err) {
        console.error(`HALT: The engine was not updated: ${err.message}.`);
        return 1;
    }
}

main().then((code) => {
    process.exitCode = code;
});
