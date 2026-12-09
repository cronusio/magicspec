#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('resume-state', module);

const fs = require('fs');
const path = require('path');
const {
    parseFlags,
    resolveDesignRoot,
    resolveProjectRoot,
    STATE_DIR_NAME,
    isWorkspaceName,
} = require('./utils');
const { stripQuoted } = require('./lib/scan-hygiene');
const { collectInFlight } = require('./lib/in-flight');
const { isGitRepo, headSha, changedPaths } = require('./lib/git-utils');
const diagnostics = require('./lib/diagnostics');
const { GOAL_FILE, countCriteria, describeScope, parseGoalSection } = require('./lib/goal-block');
const { isDocSetWorkspace, moveInFlight } = require('./lib/doc-set-state');
const { readInvocation, ownerOf } = require('./lib/invocation');

// ═══════════════════════════════════════════════════════════════════════════
// RESUME STATE (Shared Resume-Detection Predicate)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Reports, from recorded state alone, which work a session would be resuming.
 *
 * Three records say there is work to resume, in this order: the invocation record of a command
 * that did not finish (written by `checkpoint`), a task whose tracking entry reads
 * `Status: In Progress` in a live phase workbook (or in the legacy flat `TASKS.md`), and a
 * recorded goal. Nothing else counts: each record is written at the event it describes, so no
 * separate notes have to be kept in step with it. Every line names `/magicspec resume`.
 *
 * Silent when there is nothing to resume. Read-only — it writes no artifact, and its
 * one non-fatal condition (a `STATE.md` that exists but cannot be read) is
 * recorded through the shared diagnostics collector like every engine finding;
 * a clean run writes nothing at all. It never exits non-zero: every caller
 * treats a missing or failing script as silence, so a fault here must not
 * become a halt in someone else's workflow.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js resume-state [--workspace=<name>] [--all] [--json]
 *
 * By default one workspace is read: the one the executor resolved (its
 * `--workspace` flag, or the registry default), which reaches this script as
 * `MAGIC_WORKSPACE_DIR` — the executor consumes `--workspace` itself and does not
 * forward it, so "flag omitted" and "flag defaulted" look identical from here.
 * That is why reading every registered workspace needs its own explicit flag,
 * `--all`, rather than the absence of another: a caller that has resolved a
 * workspace (every workflow's context load) stays inside it, and only the
 * session-start rule, which runs before any workspace is resolved, asks for all.
 * Under direct invocation an explicit `--workspace` still wins.
 */

// ───────────────────────────────────────────────────────────────────────────
// Paths & Constants
// ───────────────────────────────────────────────────────────────────────────

const projectRoot = resolveProjectRoot();

/** Tasks named in one workspace's line before the rest collapse to `+{n} more`. */
const MAX_TASKS_PER_WORKSPACE = 3;

/** Workspace lines printed before the rest collapse to `+{n} more`. */
const MAX_WORKSPACES = 3;

/** An interrupted command's argument is cut to this many characters on its line. */
const MAX_ARGUMENT_SHOWN = 60;

/** The command that acts on any resume line. */
const RESUME_HINT = ' — /magicspec resume';

// ───────────────────────────────────────────────────────────────────────────
// Workspace Discovery
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reads `workspace.json`.
 *
 * @param {string} designAbs - Absolute path of the design root (`.magicspec/`).
 * @returns {{ names: string[], defaultName: string|null }|null} `null` when the
 *          registry is absent or unreadable.
 */
function readRegistry(designAbs) {
    try {
        const data = JSON.parse(fs.readFileSync(path.join(designAbs, 'workspace.json'), 'utf8'));
        if (!data?.workspaces || typeof data.workspaces !== 'object') return null;
        return {
            names: Object.keys(data.workspaces).filter((name) => isWorkspaceName(name)),
            defaultName:
                typeof data.default === 'string' && isWorkspaceName(data.default)
                    ? data.default
                    : null,
        };
    } catch {
        return null;
    }
}

/**
 * Names the workspace the executor resolved, from `MAGIC_WORKSPACE_DIR`.
 *
 * @param {string} designAbs - Absolute path of the design root (`.magicspec/`).
 * @returns {string|null} `null` when the variable is unset or names the root itself.
 */
function workspaceFromEnv(designAbs) {
    const envDir = process.env.MAGIC_WORKSPACE_DIR;
    if (!envDir) return null;
    const abs = path.resolve(projectRoot, envDir);
    if (abs === designAbs || path.dirname(abs) !== designAbs) return null;
    const name = path.basename(abs);
    return isWorkspaceName(name) ? name : null;
}

/**
 * Decides which workspaces to inspect.
 *
 * @param {string} designAbs - Absolute path of the design root (`.magicspec/`).
 * @param {{ all: boolean, workspace: string|null }} request
 * @returns {{ name: string, dir: string }[]}
 */
function listWorkspaces(designAbs, request) {
    const registry = readRegistry(designAbs);
    const at = (name) => ({
        name,
        dir: path.join(designAbs, name),
    });

    if (request.workspace !== null) {
        return isWorkspaceName(request.workspace)
            ? [
                  at(request.workspace),
              ]
            : [];
    }
    // A workspace half way to 4.0 is not read: the commands on it stop and name the move.
    if (request.all && registry !== null)
        return registry.names.map(at).filter((w) => !moveInFlight(w.dir, w.name));

    const resolved = workspaceFromEnv(designAbs) || registry?.defaultName;
    if (resolved)
        return [
            at(resolved),
        ];

    // No registry: an older single-workspace layout keeps STATE.md at the root.
    return fs.existsSync(path.join(designAbs, 'STATE.md'))
        ? [
              {
                  name: 'default',
                  dir: designAbs,
              },
          ]
        : [];
}

// ───────────────────────────────────────────────────────────────────────────
// Reading Recorded State
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reads a text file, telling an absent file apart from an unreadable one.
 *
 * @param {string} file - Absolute path.
 * @returns {{ text: string }|{ missing: true }|{ error: Error }}
 */
function readText(file) {
    try {
        return {
            text: fs.readFileSync(file, 'utf8'),
        };
    } catch (error) {
        return error && error.code === 'ENOENT'
            ? {
                  missing: true,
              }
            : {
                  error,
              };
    }
}

/**
 * Reads one single-line `STATE.md` field, returning its value as written.
 *
 * The line is located in the SH-1-stripped text — a label quoted inside a
 * code span or a fence is not a field in force — and the value is then read
 * from the raw line at the same index, because stripping deletes code spans
 * and a `Next Action` routinely carries one.
 *
 * @param {string} stripped - `STATE.md` after `stripQuoted()`.
 * @param {string} raw - `STATE.md` as written.
 * @param {RegExp} labelRe - Matches the whole field line; group 1 is the value.
 * @returns {string|null}
 */
function readStateField(stripped, raw, labelRe) {
    const strippedLines = stripped.split(/\r?\n/);
    const rawLines = raw.split(/\r?\n/);
    for (let i = 0; i < strippedLines.length; i++) {
        if (!labelRe.test(strippedLines[i])) continue;
        const rawMatch = (rawLines[i] || '').match(labelRe);
        return rawMatch ? rawMatch[1].trim() : null;
    }
    return null;
}

/**
 * The interrupted invocation of a workspace, if its record is still there.
 *
 * @param {string} designAbs - Absolute path of the design root (`.magicspec/`).
 * @param {string} name - The workspace name.
 * @returns {{command: string, argument: string, last_step: string, age_minutes: number,
 *            session: string|null}|null}
 */
function interruptedInvocation(designAbs, name) {
    const record = readInvocation(designAbs, name);
    if (record === null) return null;
    const since = Date.parse(record.updated || record.started || '');
    return {
        command: ownerOf(record),
        argument: record.argument || '',
        last_step: record.steps.at(-1)?.step ?? 'start',
        age_minutes: Number.isNaN(since)
            ? 0
            : Math.max(0, Math.floor((Date.now() - since) / 60000)),
        session: record.session ?? null,
    };
}

/**
 * Inspects one workspace.
 *
 * @param {{ name: string, dir: string }} workspace
 * @returns {{ workspace: string, source: string, tasks: Object[], attempts: number,
 *             nextAction: string|null, changedFiles: number|null,
 *             goal: ReturnType<typeof parseGoalSection>,
 *             invocation: ReturnType<typeof interruptedInvocation> }|null}
 *          `null` when there is nothing to resume: no interrupted invocation, and either no
 *          task in flight and no goal or no readable `STATE.md`. `changedFiles` is filled
 *          in by the caller.
 */
function inspectWorkspace(workspace) {
    const invocation = interruptedInvocation(path.dirname(workspace.dir), workspace.name);
    if (isDocSetWorkspace(workspace.dir, workspace.name))
        return inspectDocSet(workspace, invocation);
    const interruptedOnly = () =>
        invocation === null
            ? null
            : {
                  workspace: workspace.name,
                  source: 'in-progress',
                  tasks: [],
                  attempts: 0,
                  nextAction: null,
                  changedFiles: null,
                  goal: null,
                  invocation,
              };
    const state = readText(path.join(workspace.dir, 'STATE.md'));
    if (state.error) {
        // A missing STATE.md is a fresh workspace and not a finding; one that
        // exists but cannot be read is, and DG-1 wants it recorded, not only printed.
        const message = `STATE.md of workspace '${workspace.name}' exists but cannot be read: ${state.error.message}`;
        console.error(`[resume-state] ${message}`);
        diagnostics.record({
            severity: 'warning',
            source: 'resume-state',
            code: 'RESUME_STATE_UNREADABLE',
            message,
            locus: 'STATE.md',
        });
        return interruptedOnly();
    }
    if (state.text === undefined) return interruptedOnly();

    const stripped = stripQuoted(state.text);
    const tasks = collectInFlight(workspace.dir);
    // A goal recorded in the block (GM-3) is work to resume too, task in flight or not.
    const goal = parseGoalSection(state.text);
    if (tasks.length === 0 && goal === null && invocation === null) return null;

    return {
        workspace: workspace.name,
        source: 'in-progress',
        tasks,
        attempts: tasks.reduce((sum, task) => sum + task.attempts, 0),
        nextAction: readStateField(stripped, state.text, /^- \*\*Next Action:\*\*[ \t]+(.+)$/),
        changedFiles: null,
        goal,
        invocation,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// A 4.0 Workspace (memory/state.md)
// ───────────────────────────────────────────────────────────────────────────

/** A field value that says nothing is recorded there. */
const EMPTY_VALUE = /^(—|-|none|)$/i;

/**
 * The resume summary of a 4.0 workspace, from `memory/state.md` — what is being built now, what
 * is next and how many questions are open — and from `memory/goal.md`, the goal being pursued.
 * Nothing to resume when neither `Now` nor `Open` holds something, no goal is recorded and no
 * invocation was interrupted.
 *
 * @param {{ name: string, dir: string }} workspace
 * @param {ReturnType<typeof interruptedInvocation>} invocation
 * @returns {object|null}
 */
function inspectDocSet(workspace, invocation) {
    const state = readText(path.join(workspace.dir, 'memory', 'state.md'));
    const record = readText(path.join(workspace.dir, ...GOAL_FILE));
    const recorded = record.text === undefined ? null : parseGoalSection(record.text);
    // A goal every criterion of which is met, with no consent queued, is finished: there is
    // nothing in it to resume, and a session start must not announce it.
    const finished =
        recorded !== null &&
        recorded.criteria.length > 0 &&
        recorded.criteria.every((c) => c.state === 'met') &&
        recorded.consents.length === 0;
    const goal = finished ? null : recorded;
    const values = (/** @type {string} */ label) =>
        [
            ...(state.text ?? '').matchAll(new RegExp(`^- ${label}:[ \\t]*(.*)$`, 'gm')),
        ]
            .map((m) => m[1].trim())
            .filter((v) => !EMPTY_VALUE.test(v));
    const now = values('Now')[0] ?? null;
    const open = values('Open').length;
    if (now === null && open === 0 && goal === null && invocation === null) return null;
    return {
        workspace: workspace.name,
        source: 'memory',
        tasks: [],
        attempts: 0,
        now,
        open,
        nextAction: values('Next')[0] ?? null,
        changedFiles: null,
        goal,
        invocation,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Working Tree
// ───────────────────────────────────────────────────────────────────────────

/**
 * Counts the files modified in the working tree since the last commit,
 * untracked ones included and `.magicspec/` excluded — the bookkeeping the
 * resume line already reports. The in-flight product is recovered from the
 * tree, never from anyone's notes.
 *
 * @returns {number|null} `null` when the tree cannot say: not a repository, or
 *          a repository with no commit yet (where "changed since HEAD" has no meaning).
 */
function countModifiedFiles() {
    if (!isGitRepo(projectRoot) || headSha(projectRoot) === null) return null;
    return changedPaths(projectRoot).filter((file) => !file.startsWith(`${STATE_DIR_NAME}/`))
        .length;
}

// ───────────────────────────────────────────────────────────────────────────
// Rendering
// ───────────────────────────────────────────────────────────────────────────

/**
 * Renders one workspace's resume line: an interrupted command first, then what is recorded in
 * flight, closed by the command that continues it.
 *
 * @param {ReturnType<typeof inspectWorkspace>} summary - A non-null summary.
 * @returns {string}
 */
function formatLine(summary) {
    const interrupted = summary.invocation === null ? null : describeInvocation(summary.invocation);
    const recorded = summary.source === 'memory' ? docSetBody(summary) : ledgerBody(summary);
    const parts = [
        interrupted,
        recorded,
    ].filter(Boolean);
    return `▶ Resume [${summary.workspace}]: ${parts.join('; ')}${RESUME_HINT}`;
}

/**
 * @param {NonNullable<ReturnType<typeof interruptedInvocation>>} invocation
 * @returns {string} For example `/magicspec spec an idea interrupted at intake (5 min ago)`.
 */
function describeInvocation(invocation) {
    const text = invocation.argument.replace(/\s+/g, ' ').trim();
    const argument =
        text.length > MAX_ARGUMENT_SHOWN ? `${text.slice(0, MAX_ARGUMENT_SHOWN - 1)}…` : text;
    const typed = `/magicspec ${invocation.command}${argument ? ` ${argument}` : ''}`;
    return `${typed} interrupted at ${invocation.last_step} (${formatAge(invocation.age_minutes)} ago)`;
}

/**
 * @param {number} minutes - Whole minutes since the last checkpoint.
 * @returns {string}
 */
function formatAge(minutes) {
    if (minutes < 1) return 'under a minute';
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h`;
    return `${Math.floor(minutes / (24 * 60))} d`;
}

/**
 * The tasks and goal of a 3.x workspace. A task in flight is resumed where it stopped, so its
 * next action is named; a goal alone is continued by its command, unless an interrupted command
 * comes first.
 *
 * @param {NonNullable<ReturnType<typeof inspectWorkspace>>} summary
 * @returns {string|null} `null` when neither is recorded.
 */
function ledgerBody(summary) {
    const parts = [];
    if (summary.tasks.length > 0) {
        const named = summary.tasks
            .slice(0, MAX_TASKS_PER_WORKSPACE)
            .map((task) => `${task.id} ${task.title}`.trim());
        const extra = summary.tasks.length - named.length;
        parts.push(
            `${named.join('; ')}${extra > 0 ? ` +${extra} more` : ''} in flight` +
                ` — ${summary.attempts} dead end(s) recorded` +
                `${summary.changedFiles === null ? '' : `, ${summary.changedFiles} file(s) modified`}`,
        );
    }
    if (summary.goal !== null) parts.push(describeGoal(summary.goal));
    if (parts.length === 0) return null;
    const goalNext = summary.invocation === null ? '/magicspec goal' : null;
    const next = summary.tasks.length > 0 ? summary.nextAction : goalNext;
    return `${parts.join('; ')}.${next ? ` Next: ${next}` : ''}`;
}

/**
 * What a 4.0 workspace records. A task being built is resumed where it stopped, with the goal
 * named beside it; with none, a recorded goal is continued by its command.
 *
 * @param {NonNullable<ReturnType<typeof inspectWorkspace>>} summary - Of a 4.0 workspace.
 * @returns {string|null} `null` when nothing of the set is recorded.
 */
function docSetBody(summary) {
    const goal = summary.goal === null ? null : describeGoal(summary.goal, '4');
    if (summary.now === null && goal !== null) {
        const open = summary.open > 0 ? `Open ${summary.open}; ` : '';
        const next = summary.invocation === null ? '. Next: /magicspec goal' : '';
        return `${open}${goal}${next}`;
    }
    if (summary.now === null && summary.open === 0) return null;
    const line = `Now ${summary.now ?? '—'} · Next ${summary.nextAction ?? '—'} · Open ${summary.open}`;
    return goal === null ? line : `${line}; ${goal}`;
}

/**
 * Describes a recorded goal for the resume line: its scope and the criteria counts,
 * with the consents queued when there are any.
 *
 * @param {NonNullable<ReturnType<typeof parseGoalSection>>} goal - The recorded goal.
 * @param {string|null} [format] - The workspace's format, `'4'` for a document set.
 * @returns {string}
 */
function describeGoal(goal, format = null) {
    const { met, open, blocked } = countCriteria(goal);
    const queued = goal.consents.length > 0 ? `, ${goal.consents.length} consent(s) queued` : '';
    return `goal ${describeScope(goal, format)} — ${met} met, ${open} open, ${blocked} blocked${queued}`;
}

/**
 * The machine-readable form of a recorded goal: the same facts the line states, unbounded.
 *
 * @param {NonNullable<ReturnType<typeof parseGoalSection>>} goal - The recorded goal.
 * @param {string|null} format - The workspace's format, `'4'` for a document set.
 * @returns {Object}
 */
function goalJson(goal, format) {
    return {
        scope: describeScope(goal, format),
        statement: goal.statement,
        phase: goal.phase,
        phase_to: goal.phaseTo,
        task_limit: goal.taskLimit,
        bound: goal.bound,
        criteria: countCriteria(goal),
        consents: goal.consents.length,
        without_progress: goal.withoutProgress,
        tasks_done: goal.tasksDone,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Entry point. Prints nothing when nothing is in flight; never throws and
 * always exits 0.
 *
 * @returns {void}
 */
function main() {
    const { values, flags, errors } = parseFlags(process.argv.slice(2), {
        valueFlags: [
            '--workspace',
        ],
        boolFlags: [
            '--all',
            '--json',
        ],
    });
    // A malformed invocation is silence, not a halt: this script is called from
    // rules and workflow bodies that treat a fault here as "nothing to report".
    if (errors.length > 0) return;

    const { designAbs } = resolveDesignRoot(projectRoot);
    const summaries = listWorkspaces(designAbs, {
        all: Boolean(flags['--all']),
        workspace: values['--workspace'] || null,
    })
        .map(inspectWorkspace)
        .filter(Boolean);

    if (summaries.length > 0) {
        const modified = countModifiedFiles();
        for (const summary of summaries) summary.changedFiles = modified;
    }

    if (flags['--json']) {
        // Machine-readable and unbounded: the caps below are for a human line.
        console.log(
            JSON.stringify({
                in_flight: summaries.some((summary) => summary.tasks.length > 0 || summary.now),
                workspaces: summaries.map((summary) => ({
                    workspace: summary.workspace,
                    source: summary.source,
                    tasks: summary.tasks,
                    ...(summary.source === 'memory'
                        ? {
                              now: summary.now,
                              open: summary.open,
                          }
                        : {}),
                    changed_files: summary.changedFiles,
                    next_action: summary.nextAction,
                    ...(summary.invocation === null
                        ? {}
                        : {
                              invocation: summary.invocation,
                          }),
                    ...(summary.goal === null
                        ? {}
                        : {
                              goal: goalJson(
                                  summary.goal,
                                  summary.source === 'memory' ? '4' : null,
                              ),
                          }),
                })),
            }),
        );
        return;
    }
    if (summaries.length === 0) return;

    const lines = summaries.slice(0, MAX_WORKSPACES).map(formatLine);
    const extra = summaries.length - lines.length;
    if (extra > 0) lines.push(`▶ Resume: +${extra} more workspace(s) with work in flight`);
    console.log(lines.join('\n'));
}

if (require.main === module) {
    try {
        main();
    } catch {
        // Fail open: see the module header.
    }
}

module.exports = {
    listWorkspaces,
    inspectWorkspace,
    formatLine,
};
