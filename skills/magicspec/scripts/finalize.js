#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('finalize', module);

const fs = require('fs');
const path = require('path');
const {
    writeFileSafe,
    mkdirSafe,
    parseFlags,
    resolveProjectRoot,
    statePath,
    resolveInsideProject,
    STATE_DIR_NAME,
    GRAPH_DIR_NAME,
    isWorkspaceName,
    workspaceNameProblem,
    unregisteredWorkspaceMessage,
    hasEngineWriteTooling,
} = require('./utils');
const { stripQuoted } = require('./lib/scan-hygiene');
const { ensureInitialized, bumpPatch, writeVersion } = require('./lib/project-version');
const { withFileLock } = require('./lib/file-lock');
const {
    computeSignificance,
    gitChangedPaths,
    gitFileStatus,
    gitFileNumstat,
    patternsOfFormat,
} = require('./lib/significance');
const { createIfMissing, appendBullet } = require('./lib/changelog-writer');
const { deriveChangelogCategory, buildChangelogBullet } = require('./lib/changelog-bullets');
const { archiveCompletedPhases, findArchiveCandidates } = require('./lib/phase-archiver');
const { listPhaseFiles } = require('./lib/phase-files');
const { OPEN_TASK_RE, parseOpenTask } = require('./lib/checklist');
const { findPendingWork } = require('./lib/pending-work');
const { readSimulationFindings } = require('./lib/simulation-findings');
const { getTrackingBlock, readField } = require('./lib/tracking-entries');
const { updateState } = require('./update-state');
const {
    isDocSetWorkspace,
    doneAddresses,
    nextReadyTask,
    openLines,
    heldAddresses,
    answerOpenLines,
    nextStep,
    withNextLine,
} = require('./lib/doc-set-state');
const diagnostics = require('./lib/diagnostics');
const feedback = require('./lib/feedback');
const { readInvocation, ownerOf, clearInvocation } = require('./lib/invocation');

// ═══════════════════════════════════════════════════════════════════════════
// FINALIZATION PROTOCOL (Post-Workflow Orchestrator)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Triggered by `/magicspec spec`, `/magicspec plan`, `/magicspec task`, `/magicspec run`, `/magicspec rule`
 * (and `fix`, `simulate`, `review`, `measure`, `ship` and `docs`) after the workflow's main
 * steps complete and before its Completion Checklist. Detects significant artifact changes, bumps the project's
 * patch version, appends a CHANGELOG entry, and prints a structured stdout
 * block for the calling agent to relay to the user verbatim.
 *
 * Hard rule: this script NEVER invokes `git commit`, `git add`, or any
 * write-side git operation. Read-only git probes only.
 */

// ───────────────────────────────────────────────────────────────────────────
// Paths & Constants
// ───────────────────────────────────────────────────────────────────────────

const projectRoot = resolveProjectRoot();
const designCacheDir = statePath(projectRoot, '.cache');
const stateFile = path.join(designCacheDir, 'finalize-state.json');

const VALID_WORKFLOWS = new Set([
    'spec',
    'plan',
    'task',
    'run',
    'rule',
    'fix',
    'simulate',
    'review',
    'measure',
    'ship',
    'docs',
]);

/**
 * The words finalize uses to tell the user that the SC-2 state update was
 * written (SC-6.1), so the moment is known to be safe to end a session at.
 * Printed only after an update that actually succeeded — never for a preview,
 * a skipped update or a failed one: a promise of safety the engine did not earn
 * is worse than silence.
 */
const CHECKPOINT_CLAIM = 'checkpoint saved';

// ───────────────────────────────────────────────────────────────────────────
// Argument Parsing
// ───────────────────────────────────────────────────────────────────────────

/**
 * Parses argv into a normalized options object.
 *
 * @returns {{
 *   workflow: string|null,
 *   workspace: string|null,
 *   dryRun: boolean,
 *   noBump: boolean,
 *   noChangelog: boolean,
 *   force: boolean,
 * }}
 */
function parseArgs() {
    const { values, flags, errors } = parseFlags(process.argv.slice(2), {
        valueFlags: [
            '--workflow',
            '--workspace',
        ],
        boolFlags: [
            '--dry-run',
            '--no-bump',
            '--no-changelog',
            '--force',
        ],
    });

    if (errors.length > 0) {
        console.error(`❌ ${errors[0]}`);
        process.exit(1);
    }

    const workspace = values['--workspace'] || null;
    // Reaches `path.join(designAbs, workspace)` on direct invocation (no
    // MAGIC_WORKSPACE_DIR), so it must satisfy the same guard executor.js applies.
    if (workspace && !isWorkspaceName(workspace)) {
        console.error(
            `❌ Invalid workspace name '${workspace}'. ${workspaceNameProblem(workspace)}`,
        );
        process.exit(1);
    }

    return {
        workflow: values['--workflow'] || null,
        workspace,
        dryRun: Boolean(flags['--dry-run']),
        noBump: Boolean(flags['--no-bump']),
        noChangelog: Boolean(flags['--no-changelog']),
        force: Boolean(flags['--force']),
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Workspace & Config Resolution
// ───────────────────────────────────────────────────────────────────────────

/**
 * Resolves the active workspace from CLI flag, env vars, or workspace.json default.
 *
 * @param {string|null} cliWorkspace
 * @returns {string}
 */
function resolveWorkspace(cliWorkspace) {
    if (cliWorkspace) return cliWorkspace;
    if (process.env.MAGIC_WORKSPACE) return process.env.MAGIC_WORKSPACE;

    const envDir = process.env.MAGIC_WORKSPACE_DIR;
    if (envDir && envDir !== STATE_DIR_NAME) return path.basename(envDir);

    const workspaceJson = statePath(projectRoot, 'workspace.json');
    if (fs.existsSync(workspaceJson)) {
        try {
            const data = JSON.parse(fs.readFileSync(workspaceJson, 'utf8'));
            if (data.default) {
                if (typeof data.default !== 'string' || !isWorkspaceName(data.default)) {
                    throw new Error(
                        `Invalid default workspace in ${STATE_DIR_NAME}/workspace.json. ${workspaceNameProblem(data.default)}`,
                    );
                }
                return data.default;
            }
        } catch (e) {
            throw new Error(`Cannot parse ${STATE_DIR_NAME}/workspace.json: ${e.message}`);
        }
    }
    throw new Error('No workspace specified. Pass --workspace=<name> or set MAGIC_WORKSPACE.');
}

/**
 * Loads the `finalization` section from workspace.json, applying defaults.
 *
 * @returns {{
 *   enabled: boolean,
 *   autoBump: boolean,
 *   autoChangelog: boolean,
 *   changelogPath: string,
 *   versionPath: string,
 * }}
 */
function loadConfig() {
    const defaults = {
        enabled: true,
        autoBump: true,
        autoChangelog: true,
        changelogPath: 'CHANGELOG.md',
        versionPath: `${STATE_DIR_NAME}/.version`,
    };
    const workspaceJson = statePath(projectRoot, 'workspace.json');
    if (!fs.existsSync(workspaceJson)) return defaults;
    try {
        const data = JSON.parse(fs.readFileSync(workspaceJson, 'utf8'));
        return Object.assign({}, defaults, data.finalization || {});
    } catch {
        return defaults;
    }
}

/**
 * Reports whether phase archival is on. Archival stays on unless the
 * `archival.enabled` setting of workspace.json is exactly `false`: a missing
 * file, an unreadable one, an absent section or key, and any other value
 * (the string "false" included) all leave it on.
 *
 * @returns {boolean} False only when workspace.json sets `archival.enabled` to `false`.
 */
function isArchivalEnabled() {
    const workspaceJson = statePath(projectRoot, 'workspace.json');
    if (!fs.existsSync(workspaceJson)) return true;
    try {
        const data = JSON.parse(fs.readFileSync(workspaceJson, 'utf8'));
        return !(data.archival && data.archival.enabled === false);
    } catch {
        return true;
    }
}

/**
 * Stands in for the archival step when `archival.enabled` is `false`. Nothing
 * is moved. One informational line says why, and it is printed only when a
 * finished phase is waiting, so a skipped step can be told from nothing to
 * archive.
 *
 * @param {string} wsDir - Absolute path to the workspace design directory.
 * @returns {{ archived: never[], skipped: never[], unrecognized: never[] }} An empty archival result.
 */
function noteArchivalOff(wsDir) {
    const waiting = findArchiveCandidates(wsDir);
    if (waiting.length > 0) {
        console.log(
            `ℹ  Phase archival is off (archival.enabled = false in workspace.json): ` +
                `${waiting.length} finished phase(s) stay in tasks/.`,
        );
    }
    return {
        archived: [],
        skipped: [],
        unrecognized: [],
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Session-State Update (SC-2)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Commands that must never appear in a synthesized `Next Action`.
 *
 * `CONSTITUTION.md` §5 reserves `/magicspec spec` to a real `/magicspec plan` Pre-flight
 * HALT and keeps `/magicspec analyze` on-demand. The constraint is enforced on the
 * field rather than per-branch because STATE.md `Next Action` carries no
 * provenance: `/magicspec status` replays it verbatim, so a line written by one
 * workflow is read back in the context of another.
 *
 * @type {RegExp}
 */
const RESERVED_COMMAND_RE = /\/magicspec (spec|analyze)\b/;

/**
 * The part of a `Next Action` that names the step, with the task title taken out. The
 * `Execute {id} {title} via /magicspec run {ws}` step embeds the title as the ledger wrote it,
 * and a title may name a command (`Document /magicspec spec …`). Both readers of the field that
 * look for a command — the reserved-command guard and the handoff line — must read the command the
 * composer appended after the title, never one inside it. The composer's own tail is the last
 * ` via /magicspec ` of the text, so a title that contains the same words is skipped too.
 *
 * @param {string} nextAction - A `Next Action`.
 * @returns {string} The text with the title removed from an `Execute` step; any other text unchanged.
 */
function stepOf(nextAction) {
    const text = nextAction || '';
    const at = text.lastIndexOf(' via /magicspec ');
    const head = /^Execute (\S+) /.exec(text);
    if (!head || at < head[0].length - 1) return text;
    return `Execute ${head[1]}${text.slice(at)}`;
}

/**
 * In the engine's own repository the notes the agent recorded are a work queue (EF-12): while
 * any wait, the next step is `/magicspec fix` with them. A step that sends the plan to be revalidated
 * (`Run /magicspec plan …`: a pending directive, a stale plan, a plan to update) keeps its place,
 * because a repair is recorded in a phase of a plan that must stand; the open-ended "plan new scope"
 * and "nothing pending" states do not.
 *
 * @param {string} workspace - Workspace name.
 * @param {string} wsDir - The workspace design directory (`<project>/<state folder>/<workspace>`).
 * @param {string} next - The next step the plan state computed.
 * @returns {string} `next`, or the work-queue step.
 */
function workQueueFirst(workspace, wsDir, next) {
    try {
        if (!hasEngineWriteTooling() || /^Run \/magicspec plan\b/.test(next)) return next;
        const count = feedback.pendingCount(path.resolve(wsDir, '..', '..'));
        if (count === 0) return next;
        return `Run /magicspec fix ${workspace} to work through ${count} pending feedback note${count === 1 ? '' : 's'}`;
    } catch {
        return next; // a fault in the channel never changes a workflow's result (EF-11)
    }
}

/**
 * Computes the post-workflow `Next Action` for STATE.md and enforces the §5
 * reserved-command invariant on the result.
 *
 * The guard is deliberately placed at the single exit rather than on each
 * branch of the synthesis: an earlier fix corrected only the `run` branch and
 * left `task` emitting `/magicspec spec`, which is the regression this closes.
 * A violation degrades to the planning funnel with a warning — `finalize` is
 * non-blocking by contract and must never abort over a recommendation string.
 *
 * @param {string} workflow - `spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs`.
 * @param {string} workspace
 * @param {string} wsDir - Absolute path to the workspace design directory.
 * @param {Object} [plan] - A {@link classifyPlanState} result already read by the
 *   caller, so `Next Action` and `Status` share one ledger read.
 * @returns {string}
 */
function computeNextAction(workflow, workspace, wsDir, plan) {
    const next = workQueueFirst(
        workspace,
        wsDir,
        synthesizeNextAction(workflow, workspace, wsDir, plan),
    );
    if (RESERVED_COMMAND_RE.test(stepOf(next))) {
        const message =
            `Next Action "${next}" names a command reserved by ` +
            `CONSTITUTION.md §5; substituting the /magicspec plan funnel.`;
        console.warn(`[state] ${message}`);
        diagnostics.record({
            severity: 'fix',
            source: 'finalize',
            code: 'NEXT_ACTION_SUBSTITUTED',
            message,
            locus: 'STATE.md',
        });
        return `Run /magicspec plan ${workspace} to plan`;
    }
    return next;
}

/**
 * The value for a plan with no open tasks. When work is waiting — an open
 * Backlog item, a spec the plan has not caught up with, a registry ahead of
 * the plan — the planning funnel is the true recommendation. When nothing is,
 * naming any command would invite a run that can only report no changes, and
 * the value would be persisted and replayed by the briefing every session, so
 * it states the fact and names none.
 *
 * "Nothing pending" is only ever concluded from checks that actually ran and
 * came back empty: a missing input, an unreadable one, or any error resolves
 * to the funnel. A wrongly silent line hides work; a wrongly present one costs
 * one command.
 *
 * @param {string} workspace - Workspace name, for the funnel command.
 * @param {string} wsDir - The workspace design directory.
 * @returns {string} A one-line `Next Action` value.
 */
function planCompleteNextAction(workspace, wsDir) {
    const funnel = `Plan complete — run /magicspec plan ${workspace} to plan new scope`;
    try {
        const pending = findPendingWork(wsDir);
        // A phase the plan holds and the ledger has no row for is waiting for its tasks, not complete.
        if (pending.nextUndecomposed) {
            const phase = pending.nextUndecomposed.phase;
            // The task command decomposes nothing on a plan the registry has moved past or that
            // leaves a Stable specification unplaced (its Plan Gate, PL-4), so those findings of
            // the planning command come first, as in the status briefing's order. A constitution
            // the plan has not caught up with is named earlier, for every workflow but `plan`.
            if (pending.syncGap || pending.orphanedSpecs.length > 0) {
                return `Run /magicspec plan ${workspace} to bring the plan up to date before decomposing Phase ${phase}`;
            }
            return `Run /magicspec task ${workspace} to decompose Phase ${phase}`;
        }
        const nothingPending =
            pending.registryEvaluated &&
            pending.backlogEvaluated &&
            pending.planComplete &&
            pending.orphanedSpecs.length === 0 &&
            pending.syncGap === null &&
            pending.openBacklogItems.length === 0;
        return nothingPending ? 'Plan complete — nothing pending' : funnel;
    } catch (err) {
        diagnostics.record({
            severity: 'warning',
            source: 'finalize',
            code: 'PENDING_WORK_UNEVALUABLE',
            message:
                `Could not tell whether work is pending (${err.message}); ` +
                'recommending the planning funnel instead of concluding nothing is.',
            locus: 'STATE.md',
        });
        return funnel;
    }
}

/**
 * Reports whether a phase is blocked, reading its two independent signals: the
 * phase file's own frontmatter `status:` and its registry row in TASKS.md.
 *
 * Either signal alone is authoritative. The two are written by different steps
 * and are not updated atomically, so requiring agreement would wave a
 * half-applied transition straight through the guard.
 *
 * @param {string} phaseContent - Phase file source.
 * @param {string} tasksContent - TASKS.md source.
 * @param {string} phaseNo - Phase number as it appears in the file name.
 * @returns {boolean}
 */
function isPhaseBlocked(phaseContent, tasksContent, phaseNo) {
    const frontmatter = phaseContent.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (frontmatter && /^status:\s*["']?Blocked["']?\s*$/im.test(frontmatter[1])) return true;

    const row = tasksContent.match(
        new RegExp(`^\\| \\[Phase ${phaseNo}\\]\\([^)]*\\)[^\\n]*$`, 'm'),
    );
    return row ? /\bBlocked\b/.test(row[0]) : false;
}

/**
 * Reports whether a specific checklist task is excluded from an
 * agent-executable recommendation, reading its own `## Detailed Tracking`
 * entry — independent of the phase-level signals {@link isPhaseBlocked}
 * checks.
 *
 * A phase in good standing can still have, as an open checklist line, a task
 * whose own tracking entry marks it `Status: Blocked` or `Assignment: User`
 * — the same class of contradiction `isPhaseBlocked` guards against, one
 * level down (SC-2.1(c)). Absence of either field,
 * or an `Assignment` value outside `Agent | User`, defaults to
 * agent-actionable: the defect this closes is a missing check on tasks that
 * positively declare themselves off-limits, not grounds for a stricter
 * default against tasks that declare nothing.
 *
 * @param {string} content - Phase file source (scan-hygiene stripped).
 * @param {string} taskId - Task ID as it appears in the checklist, e.g. `T-1A01`.
 * @returns {boolean}
 */
function isTaskExcluded(content, taskId) {
    // The block reader is shared with resume-state.js (lib/tracking-entries.js)
    // so the two can never disagree about where an entry ends.
    const block = getTrackingBlock(content, taskId);
    if (block === null) return false;
    const status = readField(block, 'Status');
    if (status && /^Blocked\b/.test(status)) return true;
    const assignment = readField(block, 'Assignment');
    return !!(assignment && /^User\b/.test(assignment));
}

/**
 * Reads the plan ledger once and classifies where the plan stands. Both
 * `Next Action` (the string) and `Status` (the reconciliation) derive from this
 * one result, so the two fields cannot describe different plans.
 *
 * Three-tier lookup: inline TASKS.md → phase files → registry table. Kinds:
 * - `inline-open` — an open checkbox in TASKS.md itself (`id`, `title`).
 * - `blocked-phase` — the first open phase file is Blocked (`id` of its first
 *   open task).
 * - `actionable` — an open, agent-executable task in a phase in good standing
 *   (`id`, `title`).
 * - `all-excluded` — open tasks exist but every one is Blocked (by its
 *   Detailed Tracking entry, or by being written as a `- [!]` line) or
 *   `Assignment: User` (`id` of the first excluded task).
 * - `registry-open` — no open checkbox, but the registry shows a phase that is
 *   not Done (`phase`).
 * - `complete` — no open work anywhere.
 * - `unreadable` — the ledger could not be read; never thrown, so callers
 *   degrade to the planning funnel.
 *
 * @param {string} wsDir - Absolute path to the workspace design directory.
 * @returns {{kind: string, id?: string, title?: string, phase?: string}}
 */
function classifyPlanState(wsDir) {
    try {
        const tasks = fs.readFileSync(path.join(wsDir, 'TASKS.md'), 'utf8');
        const inline = findInlinePlanTask(tasks);
        if (inline.state) return inline.state;
        const phases = findPhasePlanTask(wsDir, tasks, inline.excludedTask);
        if (phases.state) return phases.state;
        if (phases.excludedTask)
            return {
                kind: 'all-excluded',
                id: phases.excludedTask,
            };
        return classifyRegistryPlanState(tasks);
    } catch {
        return {
            kind: 'unreadable',
        };
    }
}

/**
 * Finds the first inline task that can be recommended and remembers excluded work.
 *
 * @param {string} tasks - TASKS.md contents.
 * @returns {{state: Object|null, excludedTask: string|null}}
 */
function findInlinePlanTask(tasks) {
    let excludedTask = null;
    for (const line of tasks.split(/\r?\n/)) {
        const task = parseOpenTask(line);
        if (!task) continue;
        if (task.blocked) {
            excludedTask = excludedTask || task.id;
            continue;
        }
        return {
            state: {
                kind: 'inline-open',
                id: task.id,
                title: task.title,
            },
            excludedTask,
        };
    }
    return {
        state: null,
        excludedTask,
    };
}

/**
 * Finds actionable work in canonical phase files, retaining the first excluded task.
 *
 * @param {string} wsDir - Workspace design directory.
 * @param {string} tasks - TASKS.md contents.
 * @param {string|null} excludedTask - First excluded inline task, if any.
 * @returns {{state: Object|null, excludedTask: string|null}}
 */
function findPhasePlanTask(wsDir, tasks, excludedTask) {
    const tasksDir = path.join(wsDir, 'tasks');
    if (!fs.existsSync(tasksDir))
        return {
            state: null,
            excludedTask,
        };
    for (const { file, number } of listPhaseFiles(tasksDir)) {
        const result = classifyPhaseFile(tasksDir, file, String(number), tasks);
        excludedTask = excludedTask || result.excludedTask;
        if (result.state)
            return {
                state: result.state,
                excludedTask,
            };
    }
    return {
        state: null,
        excludedTask,
    };
}

/**
 * Classifies open work in one phase workbook.
 *
 * @param {string} tasksDir - Phase workbook directory.
 * @param {string} file - Phase filename.
 * @param {string} phaseNo - Phase number.
 * @param {string} tasks - TASKS.md registry contents.
 * @returns {{state: Object|null, excludedTask: string|null}}
 */
function classifyPhaseFile(tasksDir, file, phaseNo, tasks) {
    const rawContent = fs.readFileSync(path.join(tasksDir, file), 'utf8');
    const content = stripQuoted(rawContent);
    const anyOpen = content.match(OPEN_TASK_RE);
    if (!anyOpen)
        return {
            state: null,
            excludedTask: null,
        };
    if (isPhaseBlocked(content, tasks, phaseNo)) {
        return {
            state: {
                kind: 'blocked-phase',
                id: anyOpen[2],
            },
            excludedTask: null,
        };
    }
    return findActionablePhaseTask(content, rawContent);
}

/**
 * Scans a phase workbook for an open task not assigned to a user or blocker.
 *
 * @param {string} content - Quote-stripped phase source.
 * @param {string} rawContent - Original phase source for display titles.
 * @returns {{state: Object|null, excludedTask: string|null}}
 */
function findActionablePhaseTask(content, rawContent) {
    let excludedTask = null;
    const strippedLines = content.split(/\r?\n/);
    const rawLines = rawContent.split(/\r?\n/);
    for (let i = 0; i < strippedLines.length; i++) {
        const task = parseOpenTask(strippedLines[i]);
        if (!task) continue;
        if (task.blocked || isTaskExcluded(content, task.id)) {
            excludedTask = excludedTask || task.id;
            continue;
        }
        const rawTask = parseOpenTask(rawLines[i] ?? '');
        return {
            state: {
                kind: 'actionable',
                id: task.id,
                title: rawTask ? rawTask.title : task.title,
            },
            excludedTask,
        };
    }
    return {
        state: null,
        excludedTask,
    };
}

/**
 * Uses the registry table when no inline or phase-file task remains.
 *
 * @param {string} tasks - TASKS.md contents.
 * @returns {Object} Plan classification.
 */
function classifyRegistryPlanState(tasks) {
    const activePhase = tasks.match(/\| \[Phase (\d+)\]\([^)]+\) \|[^|]+\| `(?!Done)([^`]+)` \|/);
    return activePhase
        ? {
              kind: 'registry-open',
              phase: activePhase[1],
          }
        : {
              kind: 'complete',
          };
}

/**
 * Derives the raw recommendation from the plan ledger, following pipeline
 * order (spec → plan → task → run). Plan-state-aware per SC-2.1: for task/run the
 * recommendation comes from the actual plan state (open tasks → run; plan
 * complete → replan), never a fixed "execute the active phase" against an
 * empty plan.
 *
 * Callers should use {@link computeNextAction}, which applies the §5 guard.
 *
 * @param {string} workflow - `spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs`.
 * @param {string} workspace
 * @param {string} wsDir - Absolute path to the workspace design directory.
 * @param {Object} [classified] - A pre-read {@link classifyPlanState} result.
 * @returns {string}
 */
function synthesizeNextAction(workflow, workspace, wsDir, classified) {
    const earlyAction = earlyWorkflowNextAction(workflow, workspace, wsDir);
    if (earlyAction) return earlyAction;
    return planStateNextAction(workspace, wsDir, classified || classifyPlanState(wsDir));
}

/**
 * Resolves workflow-specific handoffs that precede plan-state recommendations.
 *
 * @param {string} workflow
 * @param {string} workspace
 * @param {string} wsDir
 * @returns {string|null}
 */
function earlyWorkflowNextAction(workflow, workspace, wsDir) {
    // spec/rule changes require (re)planning before execution — the plan must
    // absorb the amended specs/rules first (pipeline order).
    // A finding a decomposition or a run handed back is the next step until the plan is rewritten.
    const directive = pendingDirective(wsDir);
    if (directive) return `Run /magicspec plan ${workspace} \x22${directive}\x22`;

    const simulationAction = simulationNextAction(workflow, workspace, wsDir);
    if (simulationAction) return simulationAction;
    if (workflow === 'spec') return `Run /magicspec plan ${workspace} to update the plan`;
    if (workflow === 'rule')
        return `Run /magicspec plan ${workspace} to revalidate the plan against amended rules`;
    if (workflow !== 'plan') {
        // A plan written against an older constitution is stale (PL-4): it is revalidated before more work.
        const stale = rulesGapAfter(wsDir);
        if (stale)
            return `Run /magicspec plan ${workspace} to revalidate the plan against amended rules`;
    }
    if (workflow === 'plan') {
        // A plan that was just written leaves the task ledger behind it: decomposition is next.
        const behind = ledgerAfterPlan(wsDir);
        if (behind) return behind.replace('{ws}', workspace);
    }
    return null;
}

/**
 * Whether a scenario step still recorded as failing has a repair that is built: a change of the set
 * reads `built` and its `Source` names the scenario, so only a new run can close the finding.
 *
 * @param {{ status: string | null, source: string }[]} changes
 * @param {string} wsDir
 * @returns {boolean}
 */
function repairedFindingsOpen(changes, wsDir) {
    const built = changes.filter((c) => c.status === 'built');
    return readSimulationFindings(wsDir).some((f) =>
        built.some((c) => new RegExp(`(^|[^\\w-])${f.scenario}(?![\\w-])`).test(c.source)),
    );
}

/**
 * Resolves any unresolved simulation findings before plan state is considered.
 *
 * @param {string} workflow
 * @param {string} workspace
 * @param {string} wsDir
 * @returns {string|null}
 */
function simulationNextAction(workflow, workspace, wsDir) {
    if (workflow !== 'simulate') return null;
    const open = readSimulationFindings(wsDir).length;
    if (open === 0) return null;
    return `Run /magicspec fix ${workspace} to repair ${open} simulation finding${open === 1 ? '' : 's'}`;
}

/**
 * Maps a classified plan state to the corresponding user-facing next step.
 *
 * @param {string} workspace
 * @param {string} wsDir
 * @param {Object} plan
 * @returns {string}
 */
function planStateNextAction(workspace, wsDir, plan) {
    // task/run: derive the next step from the actual plan state (SC-2.1).
    // A plan with nothing left to execute has one way forward, from either workflow: `/magicspec
    // run` would only Stall, so `task.md` Step 8 hands nothing to it and `run.md` Select (*Stalled*)
    // sends the user to `/magicspec task`, which surfaces whatever the blocker needs.
    const afterBlocker = `re-run /magicspec plan ${workspace}`;
    switch (plan.kind) {
        case 'inline-open':
        case 'actionable':
            return `Execute ${plan.id} ${plan.title} via /magicspec run ${workspace}`;
        case 'blocked-phase':
            return (
                `Resolve blocker on ${plan.id} (${workspace}) — ` +
                `see STATE.md ## Blockers, then ${afterBlocker}`
            );
        case 'all-excluded':
            return (
                `${plan.id} and any other open tasks need user or blocker ` +
                `action — see STATE.md ## Blockers / the phase's ## Detailed Tracking, ` +
                `then ${afterBlocker}`
            );
        case 'registry-open':
            return `Continue Phase ${plan.phase} via /magicspec run ${workspace}`;
        case 'complete':
            // No open tasks anywhere → plan complete. The recommendation is
            // uniform across workflows (SC-2.1 + CONSTITUTION.md §5): new scope
            // enters through the /magicspec plan funnel, whose Pre-flight raises the
            // HALT that sanctions spec authoring. Naming /magicspec spec here would
            // short-circuit that funnel — and, because /magicspec status replays this
            // field verbatim, would resurface after /magicspec run where §5 forbids it.
            return planCompleteNextAction(workspace, wsDir);
        default:
            return `Run /magicspec plan ${workspace} to plan`;
    }
}

/**
 * The pending replan directive of a workspace, in one line for a quoted argument, or `null` when
 * there is none, it was retired by a rewritten plan, or the files cannot be read (a missing
 * recommendation is better than a wrong one).
 *
 * @param {string} wsDir - The workspace design directory.
 * @returns {string|null}
 */
function pendingDirective(wsDir) {
    try {
        const pending = findPendingWork(wsDir);
        return pending.replanDirective
            ? pending.replanDirective.directive.replace(/\x22/g, '\x27')
            : null;
    } catch {
        return null;
    }
}

/**
 * Whether the plan records a constitution version that is not the constitution's own now.
 *
 * @param {string} wsDir - The workspace design directory.
 * @returns {boolean} False when it cannot be told.
 */
function rulesGapAfter(wsDir) {
    try {
        return findPendingWork(wsDir).rulesGap !== null;
    } catch {
        return false;
    }
}

/**
 * After `/magicspec plan`: whether the task ledger was decomposed from an older plan, and then
 * the decomposition step to name. `{ws}` stands for the workspace, filled by the caller.
 *
 * A complete plan — every phase of the ledger terminal — is left to the plan-complete resolution,
 * which names the planning funnel when work is pending and no step when nothing is, for every
 * workflow. The task command re-syncs only tasks that are not Done, so a ledger with no open phase
 * has nothing for it to apply (PL-5), and its Plan Gate refuses on an open design item, which is
 * a finding of the planning command, so a re-sync there could only send the person back.
 *
 * @param {string} wsDir - The workspace design directory.
 * @returns {string|null} The next step, or `null` when the ledger is in step with the plan or the
 *   plan state decides the step.
 */
function ledgerAfterPlan(wsDir) {
    try {
        const pending = findPendingWork(wsDir);
        if (pending.nextUndecomposed) {
            return `Run /magicspec task {ws} to decompose Phase ${pending.nextUndecomposed.phase}`;
        }
        // The task command's Sync step blocks, releases or cancels only tasks that are not Done, so a
        // ledger whose every phase is terminal has nothing to apply: the plan state decides the step.
        if (!pending.ledgerBehindPlan || pending.planComplete) return null;
        return 'Run /magicspec task {ws} to bring the tasks in line with the plan';
    } catch {
        return null;
    }
}

/**
 * Reads the top-level `Status` value from STATE.md, through the shared
 * quote-strip so a quoted label is never read as the field.
 *
 * @param {string} wsDir - Absolute path to the workspace design directory.
 * @returns {string|null} The trimmed value, or null when unreadable or absent.
 */
function readTopStatus(wsDir) {
    try {
        const content = stripQuoted(fs.readFileSync(path.join(wsDir, 'STATE.md'), 'utf8'));
        const match = content.match(/^\*\*Status:\*\* (.+)$/m);
        return match ? match[1].trim() : null;
    } catch {
        return null;
    }
}

/**
 * Decides the checkpoint's `Status` write from the same classification that
 * produced `Next Action` (SC-1.4): `Active` becomes `Blocked` when nothing
 * agent-executable is left in a blocked phase, and a stale `Blocked` returns
 * to `Active` when work can proceed or the plan is complete. Every other case
 * — an unreadable ledger, a registry-only row, a value outside
 * `Active | Blocked` (a hand-set `Paused`), a missing field — writes nothing.
 *
 * @param {{kind: string}} plan - A {@link classifyPlanState} result.
 * @param {string|null} current - The current top-level `Status` value.
 * @returns {'Active'|'Blocked'|null} The value to write, or null for no write.
 */
function reconcileStatus(plan, current) {
    const blocked = plan.kind === 'blocked-phase' || plan.kind === 'all-excluded';
    const workable =
        plan.kind === 'actionable' || plan.kind === 'inline-open' || plan.kind === 'complete';
    if (blocked && current === 'Active') return 'Blocked';
    if (workable && current === 'Blocked') return 'Active';
    return null;
}

/**
 * Resolves the workspace's design directory, honoring the exact precedence
 * {@link resolveWorkspace} already used to name `workspace`: an explicit
 * `--workspace` flag or `MAGIC_WORKSPACE` always outranks `MAGIC_WORKSPACE_DIR`.
 *
 * `MAGIC_WORKSPACE_DIR` is trusted as the literal directory only in the one case
 * where it was itself the signal that produced `workspace` (no flag, no
 * `MAGIC_WORKSPACE`) — the case where a custom design root legitimately
 * doesn't sit at `.magicspec/{workspace}`. In every other case it may be left
 * over from an unrelated invocation in the same shell/process environment
 * and must not silently redirect a write away from the workspace a
 * higher-precedence source already resolved.
 *
 * @param {string|null} cliWorkspace - The `--workspace` flag value, if given.
 * @param {string} workspace - The already-resolved workspace name.
 * @param {string} designAbs - Absolute `.magicspec/` path.
 * @returns {string} Absolute path to the workspace's design directory.
 */
function resolveWorkspaceDir(cliWorkspace, workspace, designAbs) {
    const envDir = process.env.MAGIC_WORKSPACE_DIR;
    const envNamedThisWorkspace = !cliWorkspace && !process.env.MAGIC_WORKSPACE && envDir;
    return envNamedThisWorkspace
        ? path.resolve(projectRoot, envDir)
        : path.join(designAbs, workspace);
}

/**
 * SC-2: patches STATE.md after every finalize invocation — significant or
 * not — so live memory reflects each completed command. Non-blocking:
 * failures degrade to a warning and never abort finalization.
 *
 * @param {Object} opts - Parsed CLI options.
 * @param {string} workspace
 * @param {string} wsDir - Absolute path to the workspace's design directory.
 * @returns {{updated: boolean, dryRun?: boolean, nextAction?: string}}
 */
function updateSessionState(opts, workspace, wsDir) {
    if (isDocSetWorkspace(wsDir, workspace)) return updateDocSetState(opts, workspace, wsDir);
    // One ledger read feeds both fields, so they cannot describe different plans.
    const plan = classifyPlanState(wsDir);
    const nextAction = computeNextAction(opts.workflow, workspace, wsDir, plan);
    const status = reconcileStatus(plan, readTopStatus(wsDir));
    if (opts.dryRun) {
        const statusPart = status ? `, Status=${status}` : '';
        console.log(
            `[state] (dry-run) Would patch STATE.md: Updated=<now>, Next Action="${nextAction}"${statusPart}, auto-progress recompute.`,
        );
        return {
            updated: false,
            dryRun: true,
            nextAction,
        };
    }
    try {
        updateState(
            wsDir,
            status
                ? {
                      nextAction,
                      status,
                  }
                : {
                      nextAction,
                  },
            {
                autoProgress: true,
            },
        );
        return {
            updated: true,
            nextAction,
        };
    } catch (e) {
        console.warn(`⚠  STATE.md update skipped (non-blocking): ${e.message}`);
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'STATE_UPDATE_SKIPPED',
            message: `STATE.md update skipped (non-blocking): ${e.message}`,
            locus: 'STATE.md',
        });
        return {
            updated: false,
        };
    }
}

/**
 * Archives the finished phases of a 3.x workspace, or reports archival off; a 4.0 workspace has no
 * phase workbooks (its done milestones stay in plan.md), so nothing is archived there.
 *
 * @param {string} wsDir - The workspace design directory.
 * @param {string} workspace
 * @param {{ dryRun?: boolean }} opts
 * @returns {{ archived: string[], skipped: string[] }}
 */
function archivePhases(wsDir, workspace, opts) {
    if (isDocSetWorkspace(wsDir, workspace))
        return {
            archived: [],
            skipped: [],
        };
    return isArchivalEnabled()
        ? archiveCompletedPhases(wsDir, {
              dryRun: opts.dryRun,
          })
        : noteArchivalOff(wsDir);
}

/**
 * The state file a finalize result wrote: `memory/state.md` on a 4.0 workspace, `STATE.md` otherwise.
 *
 * @param {{ stateFile?: string }} stateResult
 * @returns {string}
 */
function stateFileOf(stateResult) {
    return stateResult.stateFile || 'STATE.md';
}

/**
 * SC-10(c): the invocation record of the command being finalized goes with its saved checkpoint —
 * the same moment `${CHECKPOINT_CLAIM}` is earned. A record owned by another command stays: it
 * belongs to an invocation that has not ended, such as a goal whose steps finalize one by one.
 * Non-blocking.
 *
 * @param {{ workflow: string }} opts - Parsed CLI options.
 * @param {string} designAbs - Absolute path of the state folder.
 * @param {string} workspace
 * @param {{ updated: boolean }} stateResult
 * @returns {void}
 */
function releaseInvocation(opts, designAbs, workspace, stateResult) {
    if (!stateResult.updated) return;
    try {
        const record = readInvocation(designAbs, workspace);
        if (record && ownerOf(record) === opts.workflow) clearInvocation(designAbs, workspace);
    } catch (e) {
        console.warn(`⚠  Invocation record not removed (non-blocking): ${e.message}`);
    }
}

// ───────────────────────────────────────────────────────────────────────────
// A 4.0 Workspace (memory/state.md)
// ───────────────────────────────────────────────────────────────────────────

/**
 * The session-state step of a 4.0 workspace: the next ready task is written as the `Next` line of
 * `memory/state.md`; `Now`, `Done` and `Open` stay as the workflows wrote them, and `STATE.md`
 * is not written. Non-blocking, as the 3.x step is.
 *
 * @param {Object} opts - Parsed CLI options.
 * @param {string} workspace
 * @param {string} wsDir - Absolute path to the workspace's design directory.
 * @returns {{updated: boolean, dryRun?: boolean, nextAction?: string, stateFile: string}}
 */
function updateDocSetState(opts, workspace, wsDir) {
    const stateFile = 'memory/state.md';
    try {
        const statePath = path.join(wsDir, 'memory', 'state.md');
        const text = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8') : '# State\n';
        const { loadDocSet } = require('./check-docs');
        const set = loadDocSet(wsDir);
        // An Open line that names this workflow is answered by it and moves on to the next stage.
        const answered = answerOpenLines(text, opts.workflow, workspace);
        const done = doneAddresses(answered);
        const lines = openLines(answered);
        const next = nextReadyTask(set.tasks, done, heldAddresses(lines, done));
        // Findings a simulation just recorded outrank whatever the set waits for: they go to the repair.
        const nextAction =
            simulationNextAction(opts.workflow, workspace, wsDir) ??
            nextStep(set, done, {
                next,
                hasStack: fs.existsSync(path.join(wsDir, 'stack')),
                workspace,
                lines,
                rerun: repairedFindingsOpen(set.changes, wsDir),
            });
        if (opts.dryRun) {
            console.log(`[state] (dry-run) Would set ${stateFile}: Next=${next ?? 'none'}.`);
            return {
                updated: false,
                dryRun: true,
                nextAction,
                stateFile,
            };
        }
        const after = withNextLine(answered, next);
        fs.mkdirSync(path.dirname(statePath), {
            recursive: true,
        });
        if (after !== text) fs.writeFileSync(statePath, after);
        return {
            updated: true,
            nextAction,
            stateFile,
        };
    } catch (e) {
        console.warn(`⚠  ${stateFile} update skipped (non-blocking): ${e.message}`);
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'STATE_UPDATE_SKIPPED',
            message: `${stateFile} update skipped (non-blocking): ${e.message}`,
            locus: stateFile,
        });
        return {
            updated: false,
            stateFile,
        };
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Changed-File Enumeration (stdout listing completeness)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Upper bound on files listed in the stdout artifact listing. Beyond it the
 * output states how many were omitted.
 *
 * @type {number}
 */
const MAX_LISTED_FILES = 15;

/**
 * Enumerates every file changed in the working tree, for the stdout
 * `### Changed artifacts` listing.
 *
 * Deliberately wider than the significance whitelist. Significance answers
 * "should this bump the version" and is correctly scoped to SDD artifacts;
 * this answers "what did the invocation actually change", and for a
 * task-execution finalize the task's own product-code deliverable is outside
 * the whitelist by construction. Header derivation keeps reading the
 * whitelist subset.
 *
 * @param {Array<{path: string}>} fallbackFiles - Used when git is unavailable.
 * @returns {{files: Array<Object>, omitted: number}}
 */
function collectChangedFiles(fallbackFiles) {
    const probe = gitChangedPaths(projectRoot);
    if (!probe.available || probe.paths.length === 0) {
        return {
            files: fallbackFiles,
            omitted: 0,
        };
    }
    // The engine's own state (caches, the graph) is no change of the project's: leave it out, and
    // list the significant files first so the cap cuts the rest.
    const own = [
        `${STATE_DIR_NAME}/.cache/`,
        `${STATE_DIR_NAME}/${GRAPH_DIR_NAME}/`,
    ];
    const significant = new Set(fallbackFiles.map((f) => f.path));
    const paths = probe.paths
        .filter((p) => !own.some((o) => p.startsWith(o)))
        .sort((a, b) => Number(significant.has(b)) - Number(significant.has(a)));
    if (paths.length === 0)
        return {
            files: fallbackFiles,
            omitted: 0,
        };
    const capped = paths.slice(0, MAX_LISTED_FILES);
    return {
        files: capped.map((p) => ({
            path: p,
            status: gitFileStatus(projectRoot, p),
            ...gitFileNumstat(projectRoot, p),
        })),
        omitted: paths.length - capped.length,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// State File
// ───────────────────────────────────────────────────────────────────────────

/**
 * @returns {Object}
 */
function readState() {
    if (!fs.existsSync(stateFile)) return {};
    try {
        return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    } catch {
        return {};
    }
}

/**
 * @param {Object} state
 */
function writeState(state) {
    mkdirSafe(path.dirname(stateFile));
    writeFileSafe(stateFile, JSON.stringify(state, null, 2) + '\n');
}

// ───────────────────────────────────────────────────────────────────────────
// Output Formatting
// ───────────────────────────────────────────────────────────────────────────

/**
 * Emits the "no significant changes" block to stdout.
 *
 * @param {string} workflow
 * @param {string} workspace
 * @param {string[]} patterns
 * @param {string} version
 */
function emitSkip(workflow, workspace, patterns, version) {
    process.stdout.write(
        [
            `⏭️  No significant changes detected for /magicspec ${workflow} on workspace '${workspace}'.`,
            `Whitelist checked: ${patterns.length ? patterns.join(', ') : '(none)'}.`,
            `Project version unchanged: ${version}.`,
            '',
        ].join('\n'),
    );
}

/**
 * Renders the change-count cell. The two numbers answer different questions —
 * how much changed, and how much of it drove the version bump — so the cell
 * names both whenever they differ.
 *
 * @param {number} total - Files changed in the working tree.
 * @param {number} [whitelisted] - Files matching the significance whitelist.
 * @returns {string}
 */
function describeChangeCounts(total, whitelisted) {
    if (whitelisted === undefined || whitelisted === total) return `${total} file(s)`;
    return `${total} file(s) — ${whitelisted} whitelisted`;
}

/**
 * Emits the full "finalization complete" block to stdout.
 *
 * @param {Object} ctx
 */
function emitSuccess(ctx) {
    const lines = successHeaderLines(ctx);
    appendChangedArtifacts(lines, ctx.files, ctx.omitted === undefined ? 0 : ctx.omitted);
    appendArchivedPhases(lines, ctx.archivedPhases);

    // Diagnostics digest and next step render once, from emitTail() — never
    // here (that split is what keeps their order identical to the skip
    // path's). The trailing blank line is kept so emitTail()'s own leading
    // blank still produces a gap at the boundary.
    lines.push(``);
    process.stdout.write(lines.join('\n'));
}

/**
 * Builds the summary table lines for the finalization result.
 *
 * @param {Object} ctx
 * @returns {string[]}
 */
function successHeaderLines(ctx) {
    const {
        workflow,
        workspace,
        previous,
        next,
        files,
        omitted = 0,
        whitelistCount,
        gitAvailable,
        changelogResult,
        stateResult,
        diagnosticsCount,
    } = ctx;
    const lines = [
        `✅ Finalization complete`,
        ``,
        `| Field | Value |`,
        `| --- | --- |`,
        `| Workflow | /magicspec ${workflow} |`,
        `| Workspace | ${workspace} |`,
        `| Project version | ${previous} → ${next} |`,
        `| Detected changes | ${describeChangeCounts(files.length + omitted, whitelistCount)} |`,
    ];
    appendChangelogStatus(lines, changelogResult);
    lines.push(`| Git mode | ${gitAvailable ? 'git diff' : 'snapshot fallback'} |`);
    appendStateStatus(lines, stateResult);
    appendDiagnosticsStatus(lines, diagnosticsCount);
    lines.push(``);
    lines.push(`### Changed artifacts`);
    lines.push(``);
    return lines;
}

/**
 * Appends the CHANGELOG status row when the finalization attempted a write.
 *
 * @param {string[]} lines
 * @param {Object|null} result
 * @returns {void}
 */
function appendChangelogStatus(lines, result) {
    if (!result) return;
    const status = result.deduped
        ? `skipped (duplicate — run 'release-changelog' to rotate [Unreleased])`
        : result.formatWarning
          ? 'prepended with warning (non-standard format)'
          : `appended to [Unreleased] § ${result.category}`;
    lines.push(`| CHANGELOG | ${status} |`);
}

/**
 * Appends the state update row when session state was part of finalization.
 *
 * @param {string[]} lines
 * @param {Object|null} result
 * @returns {void}
 */
function appendStateStatus(lines, result) {
    if (!result) return;
    const status = result.updated
        ? `updated (SC-2) — ${CHECKPOINT_CLAIM}`
        : result.dryRun
          ? 'dry-run preview'
          : 'skipped (warning above)';
    lines.push(`| ${stateFileOf(result)} | ${status} |`);
}

/**
 * Appends the diagnostics row only when at least one finding exists.
 *
 * @param {string[]} lines
 * @param {Object|null} count
 * @returns {void}
 */
function appendDiagnosticsStatus(lines, count) {
    // DG-7: a row that renders on every invocation regardless of content is a
    // row nobody reads — present only when there is something to report.
    if (!count || count.total <= 0) return;
    const parts = [];
    if (count.error > 0) parts.push(`${count.error} error${count.error !== 1 ? 's' : ''}`);
    if (count.warning > 0) parts.push(`${count.warning} warning${count.warning !== 1 ? 's' : ''}`);
    if (count.fix > 0) parts.push(`${count.fix} fix${count.fix !== 1 ? 'es' : ''}`);
    lines.push(`| Diagnostics | ${count.total} finding(s): ${parts.join(', ')} — see below |`);
}

/**
 * Appends the changed-file listing and omitted-count note.
 *
 * @param {string[]} lines
 * @param {Array<Object>} files
 * @param {number} omitted
 * @returns {void}
 */
function appendChangedArtifacts(lines, files, omitted) {
    for (const f of files) {
        const numstat = f.added || f.deleted ? ` (+${f.added} -${f.deleted})` : '';
        lines.push(`- \`${f.path}\` [${f.status}]${numstat}`);
    }
    if (omitted > 0) {
        lines.push(`- _(+${omitted} more changed file${omitted !== 1 ? 's' : ''} not listed)_`);
    }
}

/**
 * Appends the archived phase section when at least one phase was moved.
 *
 * @param {string[]} lines
 * @param {Array<{file: string, name?: string}>|undefined} archivedPhases
 * @returns {void}
 */
function appendArchivedPhases(lines, archivedPhases) {
    if (!archivedPhases || archivedPhases.length === 0) return;
    lines.push(``, `### Archived phases`, ``);
    for (const { file, name } of archivedPhases) {
        lines.push(`- \`${file}\`${name ? ` — ${name}` : ''} → \`archives/tasks/${file}\``);
    }
}

/**
 * The handoff line a stage ends with: `Next: /magicspec {command} {argument} — {demand} reasoning`.
 * The command and its argument are the ones the `Next Action` records — the command is the first
 * `/magicspec <command>` of that text, the argument its flags (`--to 4`, as an Open line names
 * them), its workspace and a quoted directive, when it names them — and the demand is read from
 * the router's command table through the engine's one parser, so the table is not copied here.
 * An alias reads as its command. A `Next Action` that names no command, or one the router does
 * not list, gets no line.
 *
 * @param {string} nextAction - The `Next Action` this invocation persisted.
 * @param {string} workspace - The workspace the workflow ran for.
 * @returns {string|null} The line, or `null`.
 */
function handoffLine(nextAction, workspace) {
    const hit =
        /\/magicspec ([a-z][a-z-]*)((?: --[a-z][a-z-]*(?: [A-Za-z0-9][A-Za-z0-9._/-]*)?)*)(?: ([A-Za-z0-9][A-Za-z0-9._-]*))?(?: (\x22[^\x22]*\x22))?/.exec(
            stepOf(nextAction),
        );
    if (!hit) return null;
    let commands;
    try {
        commands = require('./lib/hosts').readCommands();
    } catch {
        return null; // an unreadable router costs the line, never the finalization
    }
    const row = commands.find((c) => c.name === hit[1] || c.aliases.includes(hit[1]));
    if (!row) return null;
    // The second token is an argument only when it is the workspace; otherwise it is prose ("to plan").
    const named = hit[3] === workspace;
    const argument =
        hit[2] + (named ? ` ${workspace}` : '') + (named && hit[4] ? ` ${hit[4]}` : '');
    return `Next: /magicspec ${row.name}${argument} — ${row.demand} reasoning`;
}

/**
 * The block of pending feedback notes, between the digest and the next step. A fault in the
 * channel costs the block and nothing else (EF-11).
 *
 * @param {boolean} [dryRun] - A preview records no offer.
 * @returns {string|null} The block, or null.
 */
function pendingNotesBlock(dryRun) {
    try {
        return feedback.pendingBlock({
            developer: hasEngineWriteTooling(),
            dryRun: Boolean(dryRun),
            root: projectRoot,
        });
    } catch {
        return null;
    }
}

/**
 * Renders the terminal block shared by both finalize exit paths, in a fixed
 * order (DG-5): the engine diagnostics digest
 * (omitted entirely when there is nothing to report — DG-7), then the next
 * step (DG-6) — the exact string this invocation persisted to STATE.md,
 * never recomputed. Neither `emitSkip()` nor `emitSuccess()` may render
 * either of these blocks; that prohibition is the whole mechanism by which
 * the two exit paths cannot drift apart.
 *
 * @param {{nextAction?: string, workspace?: string, findings?: Object[]}} ctx
 * @returns {void}
 */
function emitTail(ctx) {
    const { nextAction, workspace, findings = [] } = ctx;

    // Each present block is joined internally, then blocks are joined with a
    // single blank line between them — avoids the double-blank a naive
    // per-block leading-and-trailing '' would produce once the (formerly
    // unconditional) auto-commit notice stopped anchoring the spacing.
    const blocks = [];
    const digest = diagnostics.formatDigest(findings);
    if (digest.length > 0) blocks.push(digest.join('\n'));
    const notes = pendingNotesBlock(ctx.dryRun);
    if (notes) blocks.push(notes);
    if (nextAction) {
        // The handoff line follows the step it summarizes, once: the next command, its argument, its demand.
        const handoff = handoffLine(nextAction, workspace);
        blocks.push(
            [
                '### Next step',
                '',
                nextAction,
                ...(handoff
                    ? [
                          '',
                          handoff,
                      ]
                    : []),
            ].join('\n'),
        );
    }

    if (blocks.length === 0) return;
    process.stdout.write('\n' + blocks.join('\n\n') + '\n');
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Runs post-workflow finalization.
 *
 * @returns {number} Exit code.
 */
function main() {
    if (isFinalizationDisabled()) return 0;
    const opts = parseArgs();
    if (opts.dryRun) process.env.MAGIC_DRY_RUN = '1';
    if (!validateWorkflow(opts.workflow)) return 1;
    const config = loadConfig();
    if (!config.enabled) return noteWorkspaceFinalizationDisabled();
    const context = prepareFinalization(opts, config);
    if (!context) return 1;
    if (!context.sig.significant && !opts.force) return finalizeSkipped(context);
    return finalizeSignificant(context);
}

/**
 * Reports whether environment settings disable finalization.
 *
 * @returns {boolean}
 */
function isFinalizationDisabled() {
    if (process.env.MAGIC_FINALIZE !== '0' && process.env.MAGIC_FINALIZE !== 'false') return false;
    console.log('⏭️  Finalization disabled via MAGIC_FINALIZE=0.');
    return true;
}

/**
 * Validates the workflow argument and prints the expected values on failure.
 *
 * @param {string|null} workflow
 * @returns {boolean}
 */
function validateWorkflow(workflow) {
    if (workflow && VALID_WORKFLOWS.has(workflow)) return true;
    console.error(
        `❌ Invalid or missing --workflow. Expected one of: ${[
            ...VALID_WORKFLOWS,
        ].join(', ')} (for example --workflow=run).`,
    );
    return false;
}

/**
 * Reports the workspace configuration's disabled state.
 *
 * @returns {0}
 */
function noteWorkspaceFinalizationDisabled() {
    console.log(`⏭️  Finalization disabled in workspace.json (finalization.enabled = false).`);
    return 0;
}

/**
 * Resolves paths and significance data shared by both finalize exit paths.
 *
 * @param {Object} opts - Parsed CLI options.
 * @param {Object} config - Finalization settings.
 * @returns {Object|null} Run context, or null after a reported validation error.
 */
function prepareFinalization(opts, config) {
    const designAbs = statePath(projectRoot);
    if (!fs.existsSync(designAbs)) {
        console.error(
            `❌ ${STATE_DIR_NAME}/ not found at ${designAbs}. Run /magicspec spec to bootstrap.`,
        );
        return null;
    }
    const workspace = resolveWorkspaceForFinalize(opts);
    if (!workspace) return null;
    const wsDir = resolveWorkspaceDir(opts.workspace, workspace, designAbs);
    if (!validateRegisteredWorkspace(wsDir)) return null;
    const outputPaths = resolveFinalizationOutputPaths(config);
    if (!outputPaths) return null;

    const currentVersion = ensureInitialized(outputPaths.versionPath).version;
    const state = readState();
    const sig = computeSignificance({
        cwd: projectRoot,
        workflow: `magic.${opts.workflow}`,
        workspace,
        lastSnapshot: state.lastSnapshot || {},
    });
    reportUnreadableHashes(sig.nextSnapshot);
    return {
        opts,
        config,
        designAbs,
        workspace,
        wsDir,
        ...outputPaths,
        currentVersion,
        state,
        sig,
    };
}

/**
 * Resolves the workspace name and reports any resolution error.
 *
 * @param {Object} opts - Parsed CLI options.
 * @returns {string|null}
 */
function resolveWorkspaceForFinalize(opts) {
    try {
        return resolveWorkspace(opts.workspace);
    } catch (error) {
        console.error(`❌ ${error.message}`);
        return null;
    }
}

/**
 * Checks that the resolved workspace is registered.
 *
 * @param {string} wsDir - Workspace design directory.
 * @returns {boolean}
 */
function validateRegisteredWorkspace(wsDir) {
    const unregistered = unregisteredWorkspaceMessage(wsDir);
    if (!unregistered) return true;
    console.error(`❌ ${unregistered}`);
    return false;
}

/**
 * Resolves configured output files and rejects paths outside the project.
 *
 * @param {Object} config - Finalization settings.
 * @returns {{versionPath: string, changelogPath: string}|null}
 */
function resolveFinalizationOutputPaths(config) {
    const versionPath = resolveInsideProject(projectRoot, config.versionPath);
    const changelogPath = resolveInsideProject(projectRoot, config.changelogPath);
    for (const [key, resolved] of [
        [
            'versionPath',
            versionPath,
        ],
        [
            'changelogPath',
            changelogPath,
        ],
    ]) {
        if (resolved) continue;
        console.error(
            `❌ finalization.${key} in ${STATE_DIR_NAME}/workspace.json must name a file inside the project (relative, no link or \`..\` that leaves it); nothing was written.`,
        );
        return null;
    }
    return {
        versionPath,
        changelogPath,
    };
}

/**
 * Records unreadable significance hashes for the final diagnostic digest.
 *
 * @param {Object<string, string>} snapshot
 * @returns {void}
 */
function reportUnreadableHashes(snapshot) {
    for (const [relPath, hash] of Object.entries(snapshot)) {
        if (hash !== 'UNREADABLE') continue;
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'SIGNIFICANCE_HASH_UNREADABLE',
            message: `Whitelisted file could not be read for significance hashing: ${relPath}`,
            locus: relPath,
        });
    }
}

/**
 * Runs the no-significant-change path and stores the latest snapshot.
 *
 * @param {Object} context - Prepared finalization context.
 * @returns {0}
 */
function finalizeSkipped(context) {
    const { opts, workspace, wsDir, currentVersion, designAbs, state, sig } = context;
    emitSkip(
        opts.workflow,
        workspace,
        patternsOfFormat(sig.patterns, isDocSetWorkspace(wsDir, workspace), workspace),
        currentVersion,
    );
    const stateResult = updateSessionState(opts, workspace, wsDir);
    releaseInvocation(opts, designAbs, workspace, stateResult);
    if (stateResult.updated) {
        console.log(`[state] ${stateFileOf(stateResult)} updated — ${CHECKPOINT_CLAIM}.`);
    }
    const findings = diagnostics.revalidate(opts.dryRun ? diagnostics.read() : diagnostics.drain());
    emitTail({
        nextAction: stateResult.nextAction,
        workspace,
        findings,
        dryRun: opts.dryRun,
    });
    writeState(
        Object.assign({}, state, {
            lastCheckedAt: new Date().toISOString(),
            lastWorkflow: `magic.${opts.workflow}`,
            lastWorkspace: workspace,
            lastSnapshot: sig.nextSnapshot,
        }),
    );
    return 0;
}

/**
 * Runs all significant-change steps and stores the bumped snapshot.
 *
 * @param {Object} context - Prepared finalization context.
 * @returns {0}
 */
function finalizeSignificant(context) {
    const { opts, config, workspace, wsDir, designAbs, versionPath, sig } = context;
    // Raising the version and adding the bullets is one step taken by one run at a time: runs
    // started together would each raise the version from the value they read before the others
    // wrote it, and give two finalizations one version.
    const { previous, next, changelogResult } = withFileLock(`${versionPath}.lock`, () => ({
        ...updateProjectVersion(config, opts, versionPath),
        changelogResult: updateProjectChangelog(context),
    }));
    const archivedPhases = archiveFinalizedPhases(context);
    const stateResult = updateSessionState(opts, workspace, wsDir);
    releaseInvocation(opts, designAbs, workspace, stateResult);
    const findings = diagnostics.revalidate(opts.dryRun ? diagnostics.read() : diagnostics.drain());
    const diagnosticsCount = diagnostics.summarize(findings);
    const listed = collectChangedFiles(sig.files);
    emitSuccess({
        workflow: opts.workflow,
        workspace,
        previous,
        next,
        files: listed.files,
        omitted: listed.omitted,
        whitelistCount: sig.files.length,
        gitAvailable: sig.gitAvailable,
        changelogResult,
        archivedPhases,
        stateResult,
        diagnosticsCount,
    });
    emitTail({
        nextAction: stateResult.nextAction,
        workspace,
        findings,
        dryRun: opts.dryRun,
    });
    writeState({
        lastVersion: next,
        lastBumpAt: new Date().toISOString(),
        lastWorkflow: `magic.${opts.workflow}`,
        lastWorkspace: workspace,
        lastSnapshot: sig.nextSnapshot,
    });
    return 0;
}

/**
 * Bumps the project version when enabled and reports both version values. The version is read
 * here, when the step is taken, and not when the run began.
 *
 * @param {Object} config
 * @param {Object} opts
 * @param {string} versionPath
 * @returns {{previous: string, next: string}}
 */
function updateProjectVersion(config, opts, versionPath) {
    const previous = ensureInitialized(versionPath).version;
    let next = previous;
    if (config.autoBump && !opts.noBump) {
        next = bumpPatch(previous);
        writeVersion(versionPath, next);
    }
    return {
        previous,
        next,
    };
}

/**
 * Attempts the configured changelog update, recording failures as diagnostics.
 *
 * @param {Object} context - Prepared finalization context.
 * @returns {Object|null}
 */
function updateProjectChangelog(context) {
    const { config, opts, changelogPath, workspace, sig } = context;
    if (!config.autoChangelog || opts.noChangelog) return null;
    try {
        createIfMissing(changelogPath);
        const category = deriveChangelogCategory(opts.workflow, sig.files);
        const bullet = buildChangelogBullet(opts.workflow, workspace, sig.files);
        const result = {
            ...appendBullet(changelogPath, category, bullet),
            category,
            bullet,
        };
        if (result.formatWarning) reportChangelogFormatWarning();
        return result;
    } catch (error) {
        console.warn(`⚠️  Could not update CHANGELOG.md: ${error.message}`);
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'CHANGELOG_WRITE_FAILED',
            message: `Could not update CHANGELOG.md: ${error.message}`,
            locus: 'CHANGELOG.md',
        });
        return null;
    }
}

/**
 * Reports that a changelog entry was added to a non-standard format.
 *
 * @returns {void}
 */
function reportChangelogFormatWarning() {
    console.warn(
        `⚠️  CHANGELOG.md does not follow Keep-a-Changelog format. Prepended with marker. Consider migrating.`,
    );
    diagnostics.record({
        severity: 'fix',
        source: 'finalize',
        code: 'CHANGELOG_FORMAT_NONSTANDARD',
        message:
            'CHANGELOG.md does not follow Keep-a-Changelog format; entry prepended with a marker.',
        locus: 'CHANGELOG.md',
        remedy: 'Consider migrating CHANGELOG.md to Keep-a-Changelog format.',
    });
}

/**
 * Archives eligible phases for run/fix workflows and records any failure.
 *
 * @param {Object} context - Prepared finalization context.
 * @returns {string[]}
 */
function archiveFinalizedPhases(context) {
    const { opts, workspace, wsDir } = context;
    if (opts.workflow !== 'run' && opts.workflow !== 'fix') return [];
    try {
        const result = archivePhases(wsDir, workspace, opts);
        if (result.skipped.length > 0) reportSkippedArchive(result.skipped.length);
        return result.archived;
    } catch (error) {
        console.warn(`⚠  Phase archival warning: ${error.message}`);
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'PHASE_ARCHIVE_FAILED',
            message: `Phase archival warning: ${error.message}`,
        });
        return [];
    }
}

/**
 * Records already-archived files skipped by the archival step.
 *
 * @param {number} count
 * @returns {void}
 */
function reportSkippedArchive(count) {
    console.warn(`⚠  Phase archival: skipped ${count} already-archived file(s).`);
    diagnostics.record({
        severity: 'warning',
        source: 'finalize',
        code: 'PHASE_ARCHIVE_SKIPPED',
        message: `Phase archival skipped ${count} already-archived file(s).`,
    });
}

// Exported for the regression harness.
// computeNextAction carries the SC-2.1 plan-state logic and is unit-tested
// in isolation; main() is the CLI entrypoint.
module.exports = {
    main,
    computeNextAction,
    workQueueFirst,
    RESERVED_COMMAND_RE,
    classifyPlanState,
    reconcileStatus,
    updateSessionState,
    resolveWorkspaceDir,
    collectChangedFiles,
    emitSuccess,
    emitTail,
    handoffLine,
};

// Execute only as a CLI, not when required by tests.
if (require.main === module) {
    try {
        process.exit(main());
    } catch (error) {
        console.error(`❌ Finalization failed: ${error.message}`);
        if (process.env.MAGIC_DEBUG) console.error(error.stack);
        process.exit(1);
    }
}
