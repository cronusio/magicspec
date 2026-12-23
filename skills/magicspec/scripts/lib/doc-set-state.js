// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { STATE_DIR_NAME } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// DOC SET STATE (the recorded state of a workspace, memory/state.md)
// ═══════════════════════════════════════════════════════════════════════════
//
// A workspace keeps its state in `memory/state.md` (`Now`, `Done`, `Next`, `Open`). The scripts
// that read or write recorded state — `resume-state`, `finalize` — compute the next ready task
// from here.

/** The order of priorities, highest first. */
const PRIORITY = [
    'must',
    'should',
    'could',
];

/**
 * Whether a folder is a workspace of the project: `workspace.json` beside it registers its name.
 *
 * @param {string} dir - The folder of the workspace (`.magicspec/{name}`).
 * @param {string} [name] - Its name; the folder's own name by default.
 * @returns {boolean}
 */
function isRegisteredWorkspace(dir, name = path.basename(dir)) {
    try {
        const registry = JSON.parse(
            fs.readFileSync(path.join(path.dirname(dir), 'workspace.json'), 'utf8'),
        );
        return Boolean(registry?.workspaces?.[name]);
    } catch {
        return false;
    }
}

/**
 * The line a command prints when asked to report on a workspace the project does not register.
 *
 * @param {string} tag - The command's name.
 * @param {string | null} name - The workspace, when one was resolved.
 * @returns {string}
 */
function notSetLine(tag, name) {
    return `[${tag}] ${name ?? 'the project'} is not a registered workspace of ${STATE_DIR_NAME}/workspace.json.`;
}

/**
 * The line of a script that is asked to write a file a workspace does not keep.
 *
 * @param {string} tag - The script's name in its messages.
 * @param {string} dir - The folder of the workspace.
 * @param {string} instead - What takes the place of the file.
 * @returns {string}
 */
function nothingWritten(tag, dir, instead) {
    return `[${tag}] ${path.basename(dir)}: ${instead}; nothing written.`;
}

/**
 * The address a line of `memory/state.md` names, from the text behind its label. The address of a
 * milestone or a task ends with its last digit, whatever mark a person put after it; a letter, a
 * hyphen, or a point with one of them or a digit behind it makes another word of it, and any other
 * first word is given back as it is.
 *
 * @param {string} text - What follows `- Now: `, `- Done: ` or `- Open: `.
 * @returns {string}
 */
function addressOf(text) {
    const recorded = /^M\d+(?:\.T\d+)?(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}_-])/u.exec(text);
    return recorded?.[0] ?? /^\S*/.exec(text)?.[0] ?? '';
}

/**
 * The addresses `memory/state.md` records as done.
 *
 * @param {string} text - `memory/state.md`.
 * @returns {Set<string>}
 */
function doneAddresses(text) {
    return new Set(
        [
            ...text.matchAll(/^- Done: (\S+)/gm),
        ].map((m) => addressOf(m[1])),
    );
}

/**
 * Of the items given in file order, the first of the highest priority; an unknown priority ranks
 * below `could`.
 *
 * @template {{ priority: string | null }} T
 * @param {T[]} items - In file order.
 * @returns {T | null}
 */
function firstOfHighestPriority(items) {
    const rank = (/** @type {string | null} */ p) => {
        const at = PRIORITY.indexOf((p ?? '').trim());
        return at === -1 ? PRIORITY.length : at;
    };
    let best = null;
    for (const item of items)
        if (best === null || rank(item.priority) < rank(best.priority)) best = item;
    return best;
}

/**
 * The next ready task: of the tasks not done whose After are all done, the first in file order
 * of the highest priority.
 *
 * @param {{ address: string, priority: string | null, after: string[] }[]} tasks - In file order.
 * @param {Set<string>} done
 * @param {Set<string>} [held] - The addresses an Open line holds (`heldAddresses`): not ready.
 * @returns {string | null}
 */
function nextReadyTask(tasks, done, held = new Set()) {
    const ready = tasks.filter(
        (t) => !done.has(t.address) && !held.has(t.address) && t.after.every((a) => done.has(a)),
    );
    return firstOfHighestPriority(ready)?.address ?? null;
}

// ───────────────────────────────────────────────────────────────────────────
// Open Lines
// ───────────────────────────────────────────────────────────────────────────

/** The stage after each stage whose finalization answers an Open line; after any other, `run`. */
const FOLLOWING_STAGE = {
    spec: 'plan',
    plan: 'task',
};

/**
 * The `- Open:` lines of `memory/state.md`: the address each names first, the whole line, and the
 * command it ends with (`…; /magicspec {command} …`), or null for a line that names none, such as
 * a wait for consent.
 *
 * @param {string} stateText - `memory/state.md`.
 * @returns {{ address: string, text: string, command: string | null }[]} In file order.
 */
function openLines(stateText) {
    return [
        ...stateText.matchAll(/^- Open: (\S+).*$/gm),
    ].map((m) => {
        const text = m[0].trimEnd();
        return {
            address: addressOf(m[1]),
            text,
            command: /;\s*(\/magicspec [^;]*?)$/.exec(text)?.[1] ?? null,
        };
    });
}

/**
 * The addresses an Open line holds: those of the lines that end with a command and are not done.
 *
 * @param {{ address: string, command: string | null }[]} open - `openLines` of the state.
 * @param {Set<string>} done
 * @returns {Set<string>}
 */
function heldAddresses(open, done) {
    return new Set(open.filter((o) => o.command && !done.has(o.address)).map((o) => o.address));
}

/**
 * Of the Open lines that end with a command, the one whose command is the step. A line that ends
 * with `run`, such as a dead end, waits for nothing else: it is first while no other line of its
 * address names another command, and gives way to that line when one does.
 *
 * @param {{ address: string, command: string | null }[]} lines - In file order.
 * @returns {{ address: string, command: string | null } | undefined}
 */
function blockingLine(lines) {
    const elsewhere = lines.filter((o) => o.command && !o.command.startsWith('/magicspec run'));
    const waiting = new Set(elsewhere.map((o) => o.address));
    return lines.find((o) => o.command && !waiting.has(o.address)) ?? elsewhere[0];
}

/**
 * The state text with the Open lines a finalized workflow answered moved on: a line whose command
 * is that workflow's takes the command of the stage that follows — `plan` after `spec`, `task`
 * after `plan`, `run` after any other — for the workspace, the rest of the line kept.
 *
 * @param {string} stateText - `memory/state.md`.
 * @param {string} workflow - The workflow being finalized.
 * @param {string} workspace
 * @returns {string}
 */
function answerOpenLines(stateText, workflow, workspace) {
    let after = stateText;
    for (const line of openLines(stateText)) {
        if (!line.command || line.command.split(' ')[1] !== workflow) continue;
        const kept = line.text.slice(0, line.text.length - line.command.length);
        const stage = FOLLOWING_STAGE[/** @type {'spec' | 'plan'} */ (workflow)] ?? 'run';
        after = after.replace(line.text, () => `${kept}/magicspec ${stage} ${workspace}`);
    }
    return after;
}

/**
 * The step a placed change still waits for: the plan while no milestone builds it, the tasks
 * while the milestone that builds it has none. A clarification builds nothing and waits for neither.
 *
 * @param {{ kind: string | null, status: string | null, builtBy: string[] }[]} changes
 * @param {(milestone: string) => boolean} waitsForTasks
 * @param {string} workspace
 * @returns {string | null}
 */
function changeStep(changes, waitsForTasks, workspace) {
    const placed = changes.filter((c) => c.status === 'placed' && c.kind !== 'clarification');
    if (placed.some((c) => c.builtBy.length === 0))
        return `Run /magicspec plan ${workspace} to add the milestones of the placed changes`;
    const milestone = placed.flatMap((c) => c.builtBy).find(waitsForTasks);
    return milestone ? `Run /magicspec task ${workspace} to write the tasks of ${milestone}` : null;
}

/**
 * The step a workspace waits for, in the order of the pipeline: the plan while a set with its
 * stack layer has no milestone; what a placed change waits for; the next ready task; the command
 * an Open line on a milestone or task not done ends with, so a step never repeats an observation
 * recorded as not holding; the tasks of the milestone the task stage selects — not done, its
 * `Needs` done, of the highest priority, ties to the plan order; else the observation of the
 * first milestone not done whose tasks are written. It names the `spec` command as the command of an Open line, for a set
 * without `product.md`, whose first version it writes, and for a set whose stack layer is not
 * written, which `spec` decides and writes; a finished plan names no command.
 *
 * @param {object} set - The parts of the loaded set it reads.
 * @param {{ address: string, priority: string | null, needs: string[] }[]} set.milestones
 * @param {{ address: string }[]} set.tasks
 * @param {{ kind: string | null, status: string | null, builtBy: string[] }[]} set.changes
 * @param {Set<string>} done
 * @param {{ next: string | null, hasStack: boolean, hasProduct?: boolean, workspace: string,
 *   lines?: { address: string, command: string | null }[], rerun?: boolean }} at - `hasProduct` says
 *   the set holds `product.md`, `next` is the next ready task that no Open line holds, `lines` the Open lines of the state (`openLines`), `rerun`
 *   that a scenario step still recorded as failing has its repair built, so the scenarios run again.
 * @returns {string} The `Next Action` text.
 */
function nextStep(
    { milestones, tasks, changes },
    done,
    { next, hasStack, hasProduct = true, workspace, lines = [], rerun = false },
) {
    if (milestones.length === 0) {
        if (!hasProduct) return `Run /magicspec spec ${workspace} to write the first version`;
        return hasStack
            ? `Run /magicspec plan ${workspace} to write the milestones`
            : `Run /magicspec spec ${workspace} to write the stack layer`;
    }
    const open = milestones.map((m) => m.address).filter((m) => !done.has(m));
    const untasked = (/** @type {string} */ m) =>
        open.includes(m) && !tasks.some((t) => t.address.startsWith(`${m}.`));
    const waiting = changeStep(changes, untasked, workspace);
    if (waiting) return waiting;
    if (next) return `Execute ${next} via /magicspec run ${workspace}`;
    const blocker = blockingLine(
        lines.filter(
            (o) =>
                !done.has(o.address) &&
                (open.includes(o.address) || tasks.some((t) => t.address === o.address)),
        ),
    );
    if (blocker) return `Resolve the Open line of ${blocker.address} with ${blocker.command}`;
    const milestone = firstOfHighestPriority(
        milestones.filter((m) => untasked(m.address) && m.needs.every((n) => done.has(n))),
    )?.address;
    if (milestone) return `Run /magicspec task ${workspace} to write the tasks of ${milestone}`;
    if (open.length) {
        const observed = open.find((m) => !untasked(m)) ?? open[0];
        return `Run /magicspec run ${workspace} to observe ${observed} and record it built`;
    }
    return rerun
        ? `Run /magicspec simulate ${workspace} to run the scenarios of the repairs again`
        : 'All milestones are done — nothing pending';
}

/**
 * The state text with its `Next` line set (replaced, or added at the end).
 *
 * @param {string} text - `memory/state.md`.
 * @param {string | null} next - The next ready task, or null for none.
 * @returns {string}
 */
function withNextLine(text, next) {
    const line = `- Next: ${next ?? 'none'}`;
    if (/^- Next:.*$/m.test(text)) return text.replace(/^- Next:.*$/m, () => line);
    return `${text.trimEnd()}\n${line}\n`;
}

// ───────────────────────────────────────────────────────────────────────────
// A new workspace
// ───────────────────────────────────────────────────────────────────────────

/**
 * The text a new workspace's `memory/state.md` starts as: the title of its form and the one line
 * `- Next: none`, which keeps version control from dropping the folder.
 *
 * @param {string} templatesDir - The engine's `templates` folder.
 * @returns {string}
 */
function liveStateText(templatesDir) {
    let form = '';
    try {
        form = fs.readFileSync(path.join(templatesDir, 'set', 'state.md'), 'utf8');
    } catch {
        /* the form is missing: the title below stands in for it */
    }
    const title = /^# .+$/m.exec(form)?.[0] ?? '# State';
    return `${title}\n\n- Next: none\n`;
}

/**
 * Gives a workspace folder its live state, `memory/state.md`, and nothing else. A file that is
 * already there is left as it is.
 *
 * @param {string} dir - The folder of the workspace (`.magicspec/{name}`).
 * @param {string} templatesDir - The engine's `templates` folder.
 * @returns {string | null} The path written, or null when the file was already there.
 */
function writeLiveState(dir, templatesDir) {
    const file = path.join(dir, 'memory', 'state.md');
    if (fs.existsSync(file)) return null;
    fs.mkdirSync(path.dirname(file), {
        recursive: true,
    });
    fs.writeFileSync(file, liveStateText(templatesDir));
    return file;
}

module.exports = {
    isRegisteredWorkspace,
    notSetLine,
    nothingWritten,
    addressOf,
    doneAddresses,
    nextReadyTask,
    openLines,
    heldAddresses,
    answerOpenLines,
    nextStep,
    withNextLine,
    writeLiveState,
};
