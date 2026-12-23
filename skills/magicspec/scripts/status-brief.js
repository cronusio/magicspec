#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads anything.
require('./lib/commands').guardArgv('status-brief', module);

const fs = require('node:fs');
const path = require('node:path');
const { readTextIfPresent } = require('./utils');

// ═══════════════════════════════════════════════════════════════════════════
// STATUS BRIEF (the briefing of the status command, computed)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Prints the seven sections of the status briefing for one workspace, in their fixed order: the
 * workspace, the position, the progress, the blockers, the recent decisions, the engine line and
 * the next step. The next step is the one finalization computes for the same state
 * (`lib/next-action.js`), after a goal still open and a `Next` note in the owner's words. It
 * writes nothing; a section whose source cannot be read prints `{section}: unavailable ({reason})`
 * and the others print.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js status-brief [--workspace <name>]
 */

/** How many of the last decisions the briefing shows. */
const RECENT_DECISIONS = 3;

// ───────────────────────────────────────────────────────────────────────────
// Sources
// ───────────────────────────────────────────────────────────────────────────

/**
 * Prints one section; a failure prints the section as unavailable and leaves the others to print.
 *
 * @param {string} name - The section, as its unavailable line names it.
 * @param {() => string[]} body - The lines of the section.
 * @returns {void}
 */
function section(name, body) {
    let lines;
    try {
        lines = body();
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        lines = [
            `${name}: unavailable (${reason.split('\n')[0]})`,
        ];
    }
    for (const line of lines) console.log(line);
}

/**
 * Lazily loads what more than one section reads, once: a failure is thrown to each section that
 * asks for it.
 *
 * @template T
 * @param {() => T} load
 * @returns {() => T}
 */
function once(load) {
    /** @type {{ value: T } | { error: unknown } | null} */
    let held = null;
    return () => {
        if (held === null) {
            try {
                held = {
                    value: load(),
                };
            } catch (error) {
                held = {
                    error,
                };
            }
        }
        if ('error' in held) throw held.error;
        return held.value;
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Sections
// ───────────────────────────────────────────────────────────────────────────

/**
 * The goal line of the position, or null when no goal is recorded.
 *
 * @param {string} dir - The workspace folder.
 * @returns {{ line: string, open: boolean } | null}
 */
function goalOf(dir) {
    const {
        GOAL_FILE,
        parseGoalSection,
        countCriteria,
        describeScope,
    } = require('./lib/goal-block');
    const text = readTextIfPresent(path.join(dir, ...GOAL_FILE));
    const goal = text === null ? null : parseGoalSection(text);
    if (goal === null) return null;
    const counts = countCriteria(goal);
    const scope = describeScope(goal);
    const done = goal.criteria.length > 0 && counts.met === goal.criteria.length;
    if (done)
        return {
            line: `Goal: ${scope} — done`,
            open: false,
        };
    const queued = goal.consents.length;
    const consents = queued === 0 ? '' : `, ${queued} consent${queued === 1 ? '' : 's'} queued`;
    return {
        line: `Goal: ${scope} — ${counts.met} met, ${counts.open} open, ${counts.blocked} blocked${consents}`,
        open: true,
    };
}

/**
 * The position: the `Now` and `Next` lines, the `Now` line first and `none` for one the live state
 * does not hold, so nobody who relays it has a gap to fill; then the resume line and the goal line.
 *
 * @param {string} workspace
 * @param {string} dir - The workspace folder.
 * @param {string} stateText - `memory/state.md`, empty when it is missing.
 * @returns {string[]}
 */
function positionLines(workspace, dir, stateText) {
    const held = stateText.split(/\r?\n/);
    const lines = [
        'Now',
        'Next',
    ].flatMap((label) => {
        const found = held
            .filter((line) => line.startsWith(`- ${label}:`))
            .map((line) => line.slice(2).trimEnd());
        return found.length > 0
            ? found
            : [
                  `${label}: none`,
              ];
    });
    const {
        inspectWorkspace,
        hasResumeLine,
        formatLine,
        countModifiedFiles,
    } = require('./resume-state');
    const summary = inspectWorkspace({
        name: workspace,
        dir,
    });
    if (summary !== null && hasResumeLine(summary)) {
        summary.changedFiles = countModifiedFiles();
        lines.push(formatLine(summary));
    }
    const goal = goalOf(dir);
    if (goal !== null) lines.push(goal.line);
    return lines;
}

/**
 * The last decisions of `memory/decisions.md`, by their headings.
 *
 * @param {string} dir - The workspace folder.
 * @returns {string[]}
 */
function decisionLines(dir) {
    const text = readTextIfPresent(path.join(dir, 'memory', 'decisions.md'));
    const headings = [
        ...(text ?? '').matchAll(/^## (D\d+ — .+)$/gm),
    ].map((m) => `- ${m[1].trimEnd()}`);
    if (headings.length === 0)
        return [
            'Decisions: none recorded',
        ];
    return [
        'Decisions:',
        ...headings.slice(-RECENT_DECISIONS),
    ];
}

/**
 * The engine line: the engine's `.version` against the snapshot the registry keeps.
 *
 * @param {Record<string, any> | null} registry - The parsed `workspace.json`.
 * @returns {string}
 */
function engineLine(registry) {
    const local = fs.readFileSync(path.join(__dirname, '..', '.version'), 'utf8').trim();
    const snapshot = registry?.engineVersion;
    if (typeof snapshot !== 'string' || snapshot === '')
        return `Engine: ${local} (no snapshot yet; the first /magicspec analyze records it)`;
    if (snapshot === local) return `Engine: ${local} (in sync)`;
    return `Engine: ${local} (snapshot ${snapshot} — drift; /magicspec analyze revalidates)`;
}

/**
 * The next step: the goal while it is open, then a `Next` note in the owner's words, verbatim,
 * then the step finalization computes for the same state.
 *
 * @param {object} at
 * @param {string} at.workspace
 * @param {string} at.dir - The workspace folder.
 * @param {string} at.stateText - `memory/state.md`, empty when it is missing.
 * @param {{ address: string }[]} at.tasks - The tasks of the set.
 * @returns {string}
 */
function nextLine({ workspace, dir, stateText, tasks }) {
    if (goalOf(dir)?.open) return `Next: Run /magicspec goal ${workspace} to continue the goal`;
    const note = /^- Next: (.+)$/m.exec(stateText)?.[1].trim();
    const namesTask = (/** @type {string} */ text) =>
        tasks.some((t) => new RegExp(`(^|[^\\w.])${t.address}(?![\\w.])`).test(text));
    if (note && !/^none\b/i.test(note) && !namesTask(note)) return `Next: ${note}`;
    const { computeNextAction } = require('./lib/next-action');
    return `Next: ${
        computeNextAction({
            workflow: 'status',
            workspace,
            wsDir: dir,
            stateText,
        }).nextAction
    }`;
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Entry point.
 *
 * @returns {number} The exit code: 1 when no workspace can be chosen, else 0.
 */
function main() {
    const chosen = require('./resolve-workspace').scriptWorkspace('status');
    if (chosen === null) return 1;
    const { workspace, designAbs } = chosen;
    const dir = path.join(designAbs, workspace);
    /** @type {Record<string, any> | null} */
    let registry = null;
    try {
        registry = JSON.parse(fs.readFileSync(path.join(designAbs, 'workspace.json'), 'utf8'));
    } catch {
        // No registry: the engine line says no snapshot was recorded.
    }
    const stateText = () => readTextIfPresent(path.join(dir, 'memory', 'state.md')) ?? '';
    const docSet = once(() => require('./check-docs').loadDocSet(dir));
    const { doneAddresses, openLines } = require('./lib/doc-set-state');

    section('Workspace', () => [
        `Workspace: ${workspace}`,
    ]);
    section('Position', () => positionLines(workspace, dir, stateText()));
    section('Progress', () => {
        const done = doneAddresses(stateText());
        const { milestones } = docSet();
        const count = milestones.filter((m) => done.has(m.address)).length;
        return [
            `Progress: ${count} of ${milestones.length} milestones done`,
        ];
    });
    section('Blockers', () => {
        const { checkDocSet } = require('./check-docs');
        const { ownerOf } = require('./lib/doc-set-sync');
        const open = openLines(stateText())
            .filter((o) => o.address !== '—')
            .map((o) => `- ${o.text.slice(2)}`);
        const findings = checkDocSet(docSet()).findings.map(
            (/** @type {string} */ finding) =>
                `- ${finding} → /magicspec ${ownerOf(finding)} ${workspace}`,
        );
        const all = [
            ...open,
            ...findings,
        ];
        return all.length === 0
            ? [
                  'Blockers: none',
              ]
            : [
                  'Blockers:',
                  ...all,
              ];
    });
    section('Decisions', () => decisionLines(dir));
    section('Engine', () => [
        engineLine(registry),
    ]);
    section('Next', () => [
        nextLine({
            workspace,
            dir,
            stateText: stateText(),
            tasks: docSet().tasks,
        }),
    ]);
    return 0;
}

if (require.main === module) process.exit(main());
