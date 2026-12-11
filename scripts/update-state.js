#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('update-state', module);

// ═══════════════════════════════════════════════════════════════════════════
// UPDATE-STATE — records the goal of a workspace
// ═══════════════════════════════════════════════════════════════════════════
//
// The live memory of a workspace is `memory/state.md`, which the workflows write by hand; the
// one record a script writes is the goal `/magicspec goal` pursues, `memory/goal.md`, whose
// shape and bound the goal block keeps.

const fs = require('fs');
const path = require('path');
const {
    parseFlags,
    resolveProjectRoot,
    executorHint,
    STATE_DIR_NAME,
    unregisteredWorkspaceMessage,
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
            fs.writeFileSync(goalPath, section, 'utf8');
            console.log(`[update-state] ${name} written`);
        } else if (fs.existsSync(goalPath)) {
            fs.rmSync(goalPath);
            console.log(`[update-state] ${name} removed`);
        } else {
            console.log(`[update-state] ${name} absent; nothing removed`);
        }
    });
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
 * Records or clears the goal the arguments name.
 *
 * @returns {void}
 */
function runCli() {
    const args = process.argv.slice(2);
    const cli = parseFlags(args, {
        valueFlags: [
            '--workspace',
            '--goal-file',
        ],
        boolFlags: [
            '--goal-clear',
        ],
    });
    if (cli.errors.length > 0) halt(cli.errors[0]);
    const goalFile = cli.values['--goal-file'];
    const clear = Boolean(cli.flags['--goal-clear']);
    if (goalFile !== undefined && clear) {
        refuseGoal('--goal-file and --goal-clear cannot be given together.');
    }
    if (goalFile === undefined && !clear) {
        console.error(
            `Usage: ${executorHint()} update-state --workspace=<dir> ` +
                '(--goal-file=<json>|--goal-clear)',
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
    try {
        recordGoalFile(wsDir, goalFile === undefined ? null : readGoalFile(goalFile));
    } catch (error) {
        if (!(error instanceof GoalError)) throw error;
        refuseGoal(error.message);
    }
}

if (require.main === module) {
    runCli();
}
