#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('update-state', module);

// ═══════════════════════════════════════════════════════════════════════════
// UPDATE-STATE — writes the live memory of a workspace
// ═══════════════════════════════════════════════════════════════════════════
//
// The lines a run writes in `memory/state.md` — a task in flight, its `Done` line, an `Open`
// line, a dead end, the guard — and the goal `/magicspec goal` pursues, `memory/goal.md`, whose
// shape and bound the goal block keeps. One writer, under the lock of the workspace's live memory.

const fs = require('fs');
const path = require('path');
const {
    parseFlags,
    resolveProjectRoot,
    executorHint,
    STATE_DIR_NAME,
    unregisteredWorkspaceMessage,
    overwrite,
    patiently,
    readTextIfPresent,
    runMain,
} = require('./utils');
const diagnostics = require('./lib/diagnostics');
const { isRegisteredWorkspace, notSetLine } = require('./lib/doc-set-state');
const { withFileLock } = require('./lib/file-lock');
const {
    GoalError,
    GOAL_FILE,
    GOAL_FILE_HEADING,
    normalizeGoal,
    renderGoalSection,
} = require('./lib/goal-block');
const {
    setNow,
    setDone,
    correctDone,
    addOpen,
    correctOpen,
    addDeadEnd,
    setGuard,
} = require('./lib/state-lines');

/** The options that each make one write; a call gives exactly one. */
const WRITES = [
    '--now',
    '--done',
    '--open',
    '--dead-end',
    '--guard',
    '--goal-file',
    '--goal-clear',
];

/**
 * Names the lock one workspace's live memory is written under. It lives in the state folder's
 * cache, which projects keep out of version control.
 *
 * @param {string} wsDir - The folder of the workspace.
 * @returns {string} The path of the lock file.
 */
function stateLockPath(wsDir) {
    return path.join(path.dirname(wsDir), '.cache', `state-${path.basename(wsDir)}.lock`);
}

/**
 * Writes the goal file of a workspace, or removes it.
 *
 * @param {string} wsDir - The folder of the workspace.
 * @param {unknown} goal - A goal object to record, or `null` to remove the record.
 * @returns {void}
 * @throws {InstanceType<typeof GoalError>} When the goal is one the section cannot hold; nothing
 *   is written.
 */
function recordGoalFile(wsDir, goal) {
    // Rendered ahead of every write, so a refusal changes nothing.
    const section =
        goal === null ? null : renderGoalSection(normalizeGoal(goal), GOAL_FILE_HEADING);
    const goalPath = path.join(wsDir, ...GOAL_FILE);
    withFileLock(stateLockPath(wsDir), () => {
        const name = GOAL_FILE.join('/');
        if (section !== null) {
            fs.mkdirSync(path.dirname(goalPath), {
                recursive: true,
            });
            patiently(() => overwrite(goalPath, section));
            console.log(`[update-state] ${name} written`);
        } else if (fs.existsSync(goalPath)) {
            patiently(() => fs.rmSync(goalPath));
            console.log(`[update-state] ${name} removed`);
        } else {
            console.log(`[update-state] ${name} absent; nothing removed`);
        }
    });
}

/**
 * Applies one change to `memory/state.md` under the lock; a missing file starts as the form's title.
 *
 * @param {string} wsDir - The folder of the workspace.
 * @param {(text: string) => string} change - A writer of `lib/state-lines.js`.
 * @returns {void}
 */
function writeStateLines(wsDir, change) {
    const file = path.join(wsDir, 'memory', 'state.md');
    /** @type {string | undefined} */
    let refused;
    withFileLock(stateLockPath(wsDir), () => {
        const text = readTextIfPresent(file) ?? '';
        let after;
        try {
            after = change(text);
        } catch (error) {
            refused = error instanceof Error ? error.message : String(error);
            return;
        }
        if (after === text) {
            console.log('[update-state] memory/state.md already holds it; nothing written');
            return;
        }
        fs.mkdirSync(path.dirname(file), {
            recursive: true,
        });
        patiently(() => overwrite(file, after));
        console.log('[update-state] memory/state.md written');
    });
    // Ended here and not inside the lock, which is released first.
    if (refused !== undefined) halt(refused);
}

/**
 * The command an Open line ends with. It is given without its `/magicspec` prefix — a shell that
 * converts paths (Git Bash) rewrites an argument that begins with a slash — and a prefix given
 * anyway, rewritten or not, is taken off before the one this line writes.
 *
 * @param {string | undefined} value - `{command} {workspace}`.
 * @returns {string | undefined}
 */
function commandOf(value) {
    if (value === undefined) return undefined;
    return `/magicspec ${value.trim().replace(/^.*?magicspec\s+/, '')}`;
}

/**
 * The change the state options name, built before anything is written so a refusal changes nothing.
 *
 * @param {Record<string, string>} values - The value options.
 * @param {boolean} correct - Whether `--done` or `--open` corrects the line the address has.
 * @param {string} workspace - The name of the workspace, for the command of a dead end.
 * @returns {(text: string) => string}
 * @throws {Error} When an option lacks the one it needs or a value is empty.
 */
function stateChange(values, correct, workspace) {
    const need = (/** @type {string} */ flag, /** @type {string} */ by) => {
        const value = values[flag];
        if (value === undefined) throw new Error(`${by} needs ${flag}`);
        return value;
    };
    if (values['--now'] !== undefined) return (text) => setNow(text, values['--now']);
    if (values['--done'] !== undefined) {
        const outcome = need('--outcome', '--done');
        const record = correct ? correctDone : setDone;
        return (text) => record(text, values['--done'], outcome);
    }
    if (values['--open'] !== undefined) {
        const body = need('--text', '--open');
        const command = commandOf(values['--command']);
        return correct
            ? (text) => correctOpen(text, values['--open'], body, command, values['--which'])
            : (text) => addOpen(text, values['--open'], body, command);
    }
    if (values['--dead-end'] !== undefined) {
        const body = need('--text', '--dead-end');
        return (text) => addDeadEnd(text, values['--dead-end'], body, workspace);
    }
    const mode = values['--guard'];
    if (mode !== 'careful' && mode !== 'freeze' && mode !== 'off')
        throw new Error(`--guard takes careful, freeze or off, not '${mode}'`);
    const frozen = mode === 'freeze' ? need('--path', '--guard freeze') : undefined;
    return (text) => setGuard(text, mode, frozen);
}

/**
 * Reads the goal object a `--goal-file` names, relative to the project root.
 *
 * @param {string} file - Path of a JSON file holding one goal object.
 * @returns {unknown} The parsed JSON, to be checked by the goal block.
 * @throws {InstanceType<typeof GoalError>} When the file cannot be read or is not JSON.
 */
function readGoalFile(file) {
    try {
        return JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
    } catch (error) {
        const why = error instanceof Error ? error.message : String(error);
        throw new GoalError(`The goal file '${file}' could not be read as JSON: ${why}`);
    }
}

/**
 * Ends the run for a goal that cannot be recorded: one error line, one recorded finding, exit 1.
 * Called before anything is written, so the record is as it was.
 *
 * @param {string} message - What is wrong with the goal.
 * @returns {never}
 */
function refuseGoal(message) {
    console.error(`[update-state] HALT: the goal was refused — ${message}`);
    diagnostics.record({
        severity: 'error',
        source: 'update-state',
        code: 'STATE_GOAL_REFUSED',
        message: `The goal block was not written: ${message}`,
    });
    process.exit(1);
}

/**
 * Ends the run for a call that cannot be applied.
 *
 * @param {string} message - What is wrong with it.
 * @returns {never}
 */
function halt(message) {
    console.error(`[update-state] HALT: ${message}`);
    process.exit(1);
}

/**
 * Names the folder of a registered workspace; any other ends the run.
 *
 * @param {string} workspaceArg - The design directory.
 * @returns {string} The folder of the workspace, absolute.
 */
function workspaceDirOf(workspaceArg) {
    const unregistered = unregisteredWorkspaceMessage(workspaceArg);
    if (unregistered) halt(unregistered);
    const wsDir = path.resolve(workspaceArg);
    if (!isRegisteredWorkspace(wsDir)) halt(notSetLine('update-state', path.basename(wsDir)));
    return wsDir;
}

/**
 * Writes the state line the options name; a value the writer refuses ends the run before the lock. A
 * correction is judged by the lines that stand, so it is refused under the lock.
 *
 * @param {Record<string, string>} values - The value options.
 * @param {boolean} correct - Whether `--done` or `--open` corrects the line the address has.
 * @param {string} wsDir - The folder of the workspace.
 * @returns {void}
 */
function applyStateOptions(values, correct, wsDir) {
    let change;
    try {
        change = stateChange(values, correct, path.basename(wsDir));
        if (!correct) change('');
    } catch (error) {
        halt(error instanceof Error ? error.message : String(error));
    }
    writeStateLines(wsDir, change);
}

/**
 * Records the goal a file holds, or clears it.
 *
 * @param {string | undefined} goalFile - The `--goal-file` value; none clears the goal.
 * @param {string} wsDir - The folder of the workspace.
 * @returns {void}
 */
function applyGoalOptions(goalFile, wsDir) {
    try {
        recordGoalFile(wsDir, goalFile === undefined ? null : readGoalFile(goalFile));
    } catch (error) {
        if (!(error instanceof GoalError)) throw error;
        refuseGoal(error.message);
    }
}

/**
 * Writes the line or records the goal the arguments name.
 *
 * @returns {void}
 */
function runCli() {
    const args = process.argv.slice(2);
    const cli = parseFlags(args, {
        valueFlags: [
            '--workspace',
            '--goal-file',
            '--now',
            '--done',
            '--outcome',
            '--open',
            '--text',
            '--command',
            '--which',
            '--dead-end',
            '--guard',
            '--path',
        ],
        boolFlags: [
            '--goal-clear',
            '--correct',
        ],
    });
    if (cli.errors.length > 0) halt(cli.errors[0]);
    const correct = Boolean(cli.flags['--correct']);
    if (correct && cli.values['--done'] === undefined && cli.values['--open'] === undefined)
        halt('--correct needs --done or --open');
    if (cli.values['--which'] !== undefined && !(correct && cli.values['--open'] !== undefined))
        halt('--which needs --open and --correct');
    const given = WRITES.filter((flag) =>
        flag === '--goal-clear' ? cli.flags[flag] : cli.values[flag] !== undefined,
    );
    const goalFile = cli.values['--goal-file'];
    const clear = Boolean(cli.flags['--goal-clear']);
    if (goalFile !== undefined && clear) {
        refuseGoal('--goal-file and --goal-clear cannot be given together.');
    }
    if (given.length !== 1) {
        console.error(
            `Usage: ${executorHint()} update-state --workspace=<dir> ` +
                '(--now <task> | --done <address> --outcome <text> [--correct] | --open <address> --text <text> [--command <command>] [--correct [--which <words>]] | --dead-end <task> --text <text> | --guard careful|freeze --path <path>|off | --goal-file=<json> | --goal-clear)',
        );
        process.exit(1);
    }

    // `--workspace` here is a design *directory* (may contain separators), not the bare workspace
    // name that executor.js validates. Absent → ambient env. Relative design directories are
    // relative to the project root, wherever the caller stands.
    process.chdir(resolveProjectRoot());
    const wsDir = workspaceDirOf(
        cli.values['--workspace'] || process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME,
    );
    if (goalFile === undefined && !clear) applyStateOptions(cli.values, correct, wsDir);
    else applyGoalOptions(goalFile, wsDir);
}

if (require.main === module) {
    runMain('update-state', () => {
        runCli();
        return 0;
    });
}

module.exports = {
    recordGoalFile,
};
