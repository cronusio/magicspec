// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { hasEngineWriteTooling } = require('../utils');
const { readSimulationFindings } = require('./simulation-findings');
const feedback = require('./feedback');
const {
    doneAddresses,
    nextReadyTask,
    openLines,
    heldAddresses,
    answerOpenLines,
    nextStep,
} = require('./doc-set-state');

// ═══════════════════════════════════════════════════════════════════════════
// NEXT ACTION (the step a workspace waits for, as finalization computes it)
// ═══════════════════════════════════════════════════════════════════════════
//
// Finalization writes the next ready task into `memory/state.md` and names the step the
// workspace waits for; the status briefing names the same step for the same state. Both read it
// from here, so the two cannot come to disagree.

// ───────────────────────────────────────────────────────────────────────────
// What Outranks the Document Set
// ───────────────────────────────────────────────────────────────────────────

/**
 * Whether a scenario step still recorded as failing has its repair built: a built change whose
 * source names the scenario.
 *
 * @param {{ status: string | null, source: string }[]} changes
 * @param {string} wsDir - The workspace folder.
 * @returns {boolean}
 */
function repairedFindingsOpen(changes, wsDir) {
    const built = changes.filter((c) => c.status === 'built');
    return readSimulationFindings(wsDir).some((f) =>
        built.some((c) => new RegExp(`(^|[^\\w-])${f.scenario}(?![\\w-])`).test(c.source)),
    );
}

/**
 * The repair of the findings a simulation just recorded, which outranks whatever the set waits
 * for; null after any other workflow or when none is open.
 *
 * @param {string} workflow
 * @param {string} workspace
 * @param {string} wsDir - The workspace folder.
 * @returns {string | null}
 */
function simulationNextAction(workflow, workspace, wsDir) {
    if (workflow !== 'simulate') return null;
    const open = readSimulationFindings(wsDir).length;
    if (open === 0) return null;
    return `Run /magicspec fix ${workspace} to repair ${open} simulation finding${open === 1 ? '' : 's'}`;
}

/**
 * In the engine's own repository the notes the agent recorded are a work queue: while
 * any wait, the next step is `/magicspec fix` with them. A step that sends the set to the plan
 * keeps its place, because a repair is recorded against a plan that must stand.
 *
 * @param {string} workspace - Workspace name.
 * @param {string} wsDir - The workspace design directory (`<project>/<state folder>/<workspace>`).
 * @param {string} next - The next step the document set computed.
 * @returns {string} `next`, or the work-queue step.
 */
function workQueueFirst(workspace, wsDir, next) {
    try {
        if (!hasEngineWriteTooling() || /^Run \/magicspec plan\b/.test(next)) return next;
        const count = feedback.pendingCount(path.resolve(wsDir, '..', '..'));
        if (count === 0) return next;
        return `Run /magicspec fix ${workspace} to work through ${count} pending feedback note${count === 1 ? '' : 's'}`;
    } catch {
        return next; // a fault in the channel never changes a workflow's result
    }
}

// ───────────────────────────────────────────────────────────────────────────
// The Step
// ───────────────────────────────────────────────────────────────────────────

/**
 * The step a workspace waits for after a workflow, and the next ready task: the Open lines the
 * workflow answers move on first, then the findings of a simulation, the document set and the
 * engine's work queue decide, in that order.
 *
 * @param {object} at
 * @param {string} at.workflow - The workflow that ran; a read-only one answers no Open line.
 * @param {string} at.workspace
 * @param {string} at.wsDir - The workspace folder.
 * @param {string} at.stateText - `memory/state.md` as it stands.
 * @returns {{ answered: string, next: string | null, nextAction: string }} `answered` is the state
 *   text with the answered Open lines moved on, `next` the next ready task.
 */
function computeNextAction({ workflow, workspace, wsDir, stateText }) {
    const { loadDocSet } = require('../check-docs');
    const set = loadDocSet(wsDir);
    // An Open line that names this workflow is answered by it and moves on to the next stage.
    const answered = answerOpenLines(stateText, workflow, workspace);
    const done = doneAddresses(answered);
    const lines = openLines(answered);
    const next = nextReadyTask(set.tasks, done, heldAddresses(lines, done));
    // Findings a simulation just recorded outrank whatever the set waits for: they go to the repair.
    const nextAction = workQueueFirst(
        workspace,
        wsDir,
        simulationNextAction(workflow, workspace, wsDir) ??
            nextStep(set, done, {
                next,
                hasStack: fs.existsSync(path.join(wsDir, 'stack')),
                hasProduct: fs.existsSync(path.join(wsDir, 'product.md')),
                workspace,
                lines,
                rerun: repairedFindingsOpen(set.changes, wsDir),
            }),
    );
    return {
        answered,
        next,
        nextAction,
    };
}

module.exports = {
    computeNextAction,
    workQueueFirst,
};
