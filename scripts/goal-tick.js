#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('goal-tick', module);

const fs = require('node:fs');
const path = require('node:path');
const { readTextIfPresent } = require('./utils');

// ═══════════════════════════════════════════════════════════════════════════
// GOAL TICK (the progress of one iteration of a goal, counted)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * `goal-tick --before` keeps the recorded states a goal's progress is measured by: the `Done`
 * lines, the status of each change, the milestones of the plan in their order, the last run of
 * each scenario and the states of the goal's criteria. `goal-tick` after the step compares them
 * with the states now, counts the iteration into the goal record through its one writer, and
 * prints `continue` or `stop: {condition}` for the stop conditions a record decides.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js goal-tick [--before] [--workspace <name>]
 */

/** Iterations without progress that stop a goal that states no number of its own. */
const DEFAULT_NO_PROGRESS = 3;

// ───────────────────────────────────────────────────────────────────────────
// The Recorded States
// ───────────────────────────────────────────────────────────────────────────

/**
 * The last run of each scenario file: its `Last run` line and the step lines under it.
 *
 * @param {string} wsDir - The workspace folder.
 * @returns {Record<string, string[]>} By file name.
 */
function scenarioRuns(wsDir) {
    const dir = path.join(wsDir, 'simulations');
    /** @type {Record<string, string[]>} */
    const runs = {};
    let names = [];
    try {
        names = fs.readdirSync(dir).filter((n) => n.endsWith('.md'));
    } catch (error) {
        if (/** @type {NodeJS.ErrnoException} */ (error).code !== 'ENOENT') throw error;
    }
    for (const name of names.sort()) {
        const lines = fs.readFileSync(path.join(dir, name), 'utf8').split(/\r?\n/);
        runs[name] = lines.filter((l) => /^\*\*Last run:\*\*|^- Step \d+:/.test(l));
    }
    return runs;
}

/**
 * The recorded states of a workspace that a goal's progress is measured by.
 *
 * @param {string} wsDir - The workspace folder.
 * @param {{ criteria: { state: string, text: string }[] }} goal
 * @returns {{ done: string[], chores: number, changes: Record<string, string | null>,
 *   milestones: string[], scenarios: Record<string, string[]>, criteria: string[] }}
 */
function recordedStates(wsDir, goal) {
    const { doneAddresses } = require('./lib/doc-set-state');
    const { loadDocSet } = require('./check-docs');
    const stateText = readTextIfPresent(path.join(wsDir, 'memory', 'state.md')) ?? '';
    const set = loadDocSet(wsDir);
    return {
        done: [
            ...doneAddresses(stateText),
        ].sort(),
        // An address ends at its first space there, so every chore reads as one: they are counted.
        chores: stateText.match(/^- Done: chore: /gm)?.length ?? 0,
        changes: Object.fromEntries(
            set.changes.map((/** @type {{ address: string, status: string | null }} */ c) => [
                c.address,
                c.status,
            ]),
        ),
        milestones: set.milestones.map((/** @type {{ address: string }} */ m) => m.address),
        scenarios: scenarioRuns(wsDir),
        criteria: goal.criteria.map((c) => `${c.state} ${c.text}`),
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Counting and Stopping
// ───────────────────────────────────────────────────────────────────────────

/**
 * The goal counted after one iteration.
 *
 * @template {{ withoutProgress: number, iterations: number, tasksDone: number, phasesDone: number }} G
 * @param {G} goal
 * @param {ReturnType<typeof recordedStates> | null} before - The kept states; null when none was kept.
 * @param {ReturnType<typeof recordedStates>} now
 * @returns {{ goal: G, progress: boolean | null }} `progress` is null when nothing was compared.
 */
function countIteration(goal, before, now) {
    const counted = {
        ...goal,
        iterations: goal.iterations + 1,
    };
    if (before === null)
        return {
            goal: counted,
            progress: null,
        };
    const progress = JSON.stringify(before) !== JSON.stringify(now);
    const kept = new Set(before.done);
    const gained = now.done.filter((a) => !kept.has(a));
    return {
        goal: {
            ...counted,
            withoutProgress: progress ? 0 : goal.withoutProgress + 1,
            tasksDone: goal.tasksDone + gained.filter((a) => /^M\d+\.T\d+$/.test(a)).length,
            phasesDone: goal.phasesDone + gained.filter((a) => /^M\d+$/.test(a)).length,
        },
        progress,
    };
}

/**
 * The stop condition a record decides, in the order the goal body checks them; null to continue.
 * The goal's bound is read for the counts it states: rounds without progress, iterations and
 * milestones; an elapsed time is the body's to judge.
 *
 * @param {{ criteria: { state: string }[], withoutProgress: number, iterations: number,
 *   phasesDone: number, tasksDone: number, taskLimit: number | null, bound: string | null }} goal
 * @returns {string | null}
 */
function stopCondition(goal) {
    if (goal.criteria.length > 0 && goal.criteria.every((c) => c.state === 'met')) return 'done';
    const bound = goal.bound ?? '';
    const stated = (/** @type {RegExp} */ pattern) => {
        const m = pattern.exec(bound);
        return m ? Number(m[1]) : null;
    };
    const noProgress = stated(/(\d+)\s+(?:rounds?|iterations?)\s+without progress/i);
    if (goal.withoutProgress >= (noProgress ?? DEFAULT_NO_PROGRESS)) return 'no progress';
    const iterations = noProgress === null ? stated(/(\d+)\s+iterations?/i) : null;
    const milestones = stated(/(\d+)\s+(?:milestones?|phases?)/i);
    if (iterations !== null && goal.iterations >= iterations) return 'bound reached';
    if (milestones !== null && goal.phasesDone >= milestones) return 'bound reached';
    if (goal.taskLimit !== null && goal.tasksDone >= goal.taskLimit) return 'bound reached';
    return null;
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Entry point.
 *
 * @returns {number} The exit code: 1 when no goal is recorded or no workspace can be chosen.
 */
function main() {
    const chosen = require('./resolve-workspace').scriptWorkspace('goal', [
        '--before',
    ]);
    if (chosen === null) return 1;
    const { workspace, designAbs, flags } = chosen;
    const wsDir = path.join(designAbs, workspace);
    const { GOAL_FILE, parseGoalSection } = require('./lib/goal-block');
    const goal = parseGoalSection(readTextIfPresent(path.join(wsDir, ...GOAL_FILE)) ?? '');
    if (goal === null) {
        console.error(`HALT: no goal is recorded in ${workspace}`);
        return 1;
    }
    const snapshot = path.join(designAbs, '.cache', 'goal', `${workspace}.json`);
    const now = recordedStates(wsDir, goal);
    if (flags['--before']) {
        fs.mkdirSync(path.dirname(snapshot), {
            recursive: true,
        });
        fs.writeFileSync(snapshot, `${JSON.stringify(now, null, 2)}\n`);
        console.log(`goal-tick: the recorded states of ${workspace} are kept`);
        return 0;
    }
    let before = null;
    try {
        before = JSON.parse(fs.readFileSync(snapshot, 'utf8'));
    } catch {
        // No kept states: the iteration is counted and nothing is compared.
    }
    const { goal: counted, progress } = countIteration(goal, before, now);
    require('./update-state').recordGoalFile(wsDir, counted);
    fs.rmSync(snapshot, {
        force: true,
    });
    const compared =
        progress === null
            ? 'no states were kept before the step: nothing compared'
            : progress
              ? 'progress'
              : `no progress (${counted.withoutProgress} in a row)`;
    console.log(
        `goal-tick: iteration ${counted.iterations}, ${compared}; tasks done ${counted.tasksDone}, milestones done ${counted.phasesDone}`,
    );
    const stop = stopCondition(counted);
    console.log(stop === null ? 'continue' : `stop: ${stop}`);
    return 0;
}

if (require.main === module) process.exit(main());
