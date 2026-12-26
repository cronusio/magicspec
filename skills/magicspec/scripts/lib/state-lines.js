// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// STATE LINES (the lines of memory/state.md a run writes)
// ═══════════════════════════════════════════════════════════════════════════
//
// Each function takes the text of `memory/state.md` and returns the new text, keeping every line it
// does not own and the line ending the file uses. `update-state` applies them under the lock of the
// workspace's live memory; the readers (`resume-state`, `finalize`, `resolve-workspace`, the hosts'
// guard hooks) parse the shapes written here.

const { addressOf } = require('./doc-set-state');

/** The most dead ends kept for one task; the oldest goes first. */
const MAX_DEAD_ENDS = 5;

/** A list line of the state and its label. */
const LABELLED = /^- (Now|Done|Next|Open|Guard):/;

// ───────────────────────────────────────────────────────────────────────────
// Lines
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} text
 * @returns {{ lines: string[], eol: string }} The lines without their endings, the final empty
 *   line of a text that ends with a line ending dropped.
 */
function split(text) {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const lines = text.split(/\r?\n/);
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    return {
        lines,
        eol,
    };
}

/**
 * @param {string[]} lines
 * @param {string} eol
 * @returns {string}
 */
function join(lines, eol) {
    return `${lines.join(eol)}${eol}`;
}

/**
 * The text a missing state starts from.
 *
 * @param {string} text - The state, or `''` when the file does not exist.
 * @returns {string}
 */
function orEmpty(text) {
    return text.trim() === '' ? '# State\n\n' : text;
}

/**
 * @param {string[]} lines
 * @param {(line: string) => boolean} test
 * @returns {number} The index of the last line that passes, or -1.
 */
function lastIndex(lines, test) {
    for (let i = lines.length - 1; i >= 0; i--) if (test(lines[i])) return i;
    return -1;
}

/**
 * Inserts a line after the last line of a label, else before the first guard line, else after
 * the last labelled line, else at the end.
 *
 * @param {string[]} lines
 * @param {string} line
 * @param {string} label - `Now`, `Done` or `Open`.
 * @returns {string[]}
 */
function placed(lines, line, label) {
    const same = lastIndex(lines, (l) => l.startsWith(`- ${label}:`));
    const guard = lines.findIndex((l) => l.startsWith('- Guard:'));
    const list = lastIndex(lines, (l) => LABELLED.test(l));
    const at = same >= 0 ? same + 1 : guard >= 0 ? guard : list >= 0 ? list + 1 : lines.length;
    return [
        ...lines.slice(0, at),
        line,
        ...lines.slice(at),
    ];
}

/**
 * Whether a line of a label names an address: the address, then the end of the line or the dash that
 * opens its text, or the address its readers take from it (`addressOf`), which a line edited by hand
 * may end with another mark. The title of a chore is compared whole, since it holds spaces.
 *
 * @param {string} line
 * @param {string} label
 * @param {string} address
 * @returns {boolean}
 */
function names(line, label, address) {
    const head = `- ${label}: `;
    if (!line.startsWith(head)) return false;
    const named = line.slice(head.length);
    return named === address || named.startsWith(`${address} — `) || addressOf(named) === address;
}

/**
 * @param {string} value - One argument.
 * @param {string} what - Its name, for the refusal.
 * @returns {string} The value, trimmed.
 * @throws {Error} When it is empty or spans lines.
 */
function oneLine(value, what) {
    const trimmed = value.trim();
    if (trimmed === '') throw new Error(`${what} is empty`);
    if (/[\r\n]/.test(trimmed)) throw new Error(`${what} spans more than one line`);
    return trimmed;
}

// ───────────────────────────────────────────────────────────────────────────
// The Writers
// ───────────────────────────────────────────────────────────────────────────

/**
 * Records a task in flight; several may stand at once, and the same one stands once.
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} task
 * @returns {string}
 */
function setNow(text, task) {
    const at = oneLine(task, 'the task');
    const { lines, eol } = split(orEmpty(text));
    if (lines.some((l) => names(l, 'Now', at))) return join(lines, eol);
    return join(placed(lines, `- Now: ${at}`, 'Now'), eol);
}

/**
 * Replaces the `Now` line of an address with its `Done` line and removes the `Open` lines that
 * name it; with no `Now` line the `Done` line goes after the last one.
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} address
 * @param {string} outcome
 * @returns {string}
 */
function setDone(text, address, outcome) {
    const at = oneLine(address, 'the address');
    const line = `- Done: ${at} — ${oneLine(outcome, 'the outcome')}`;
    const { lines, eol } = split(orEmpty(text));
    const now = lines.findIndex((l) => names(l, 'Now', at));
    /** @type {string[]} */
    const out = [];
    lines.forEach((l, i) => {
        if (i === now) out.push(line);
        else if (!(names(l, 'Now', at) || names(l, 'Open', at))) out.push(l);
    });
    return join(now >= 0 ? out : placed(out, line, 'Done'), eol);
}

/**
 * Replaces the outcome of the one `Done` line an address has, where the line stands.
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} address
 * @param {string} outcome
 * @returns {string}
 * @throws {Error} When the address has a `Now` line, no `Done` line or more than one, or a value is
 *   empty or spans lines.
 */
function correctDone(text, address, outcome) {
    const at = oneLine(address, 'the address');
    const line = `- Done: ${at} — ${oneLine(outcome, 'the outcome')}`;
    const { lines, eol } = split(text);
    if (lines.some((l) => names(l, 'Now', at)))
        throw new Error(`${at} has a Now line: record its outcome with --done alone`);
    const done = lines.filter((l) => names(l, 'Done', at));
    if (done.length === 0) throw new Error(`${at} has no Done line to correct`);
    if (done.length > 1)
        throw new Error(`${at} has ${done.length} Done lines: which one is wrong is not known`);
    return join(
        lines.map((l) => (l === done[0] ? line : l)),
        eol,
    );
}

/**
 * The `Open` line of an address, ending with the command that resolves it when one does.
 *
 * @param {string} address
 * @param {string} body - The question or the blocker.
 * @param {string} [command] - `/magicspec {command} {workspace}`.
 * @returns {string}
 */
function openLine(address, body, command) {
    const tail = command === undefined ? '' : `; ${oneLine(command, 'the command')}`;
    return `- Open: ${oneLine(address, 'the address')} — ${oneLine(body, 'the text')}${tail}`;
}

/**
 * The lines without the `Now` line of an address that waits for a command. A command other than
 * `run` is waited for: the address is no longer in flight, so that no session takes it for the
 * work to resume.
 *
 * @param {string[]} lines
 * @param {string} address
 * @param {string} [command]
 * @returns {string[]}
 */
function withoutWaiting(lines, address, command) {
    const waits = command !== undefined && !/^\/magicspec run(\s|$)/.test(command.trim());
    return waits ? lines.filter((l) => !names(l, 'Now', address.trim())) : lines;
}

/**
 * Adds an `Open` line of an address (`openLine`) and takes an address that waits for a command
 * out of flight (`withoutWaiting`).
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} address
 * @param {string} body - The question or the blocker.
 * @param {string} [command] - `/magicspec {command} {workspace}`, left out while a consent waits.
 * @returns {string}
 */
function addOpen(text, address, body, command) {
    const line = openLine(address, body, command);
    const { lines: all, eol } = split(orEmpty(text));
    const lines = withoutWaiting(all, address, command);
    if (lines.includes(line)) return join(lines, eol);
    return join(placed(lines, line, 'Open'), eol);
}

/**
 * Replaces one `Open` line of an address where it stands, by the rules of `addOpen`. With several,
 * the words of the one to replace are given, so that no other question is lost.
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} address
 * @param {string} body - The question or the blocker as it stands now.
 * @param {string} [command] - `/magicspec {command} {workspace}`.
 * @param {string} [which] - Words only the line to replace holds.
 * @returns {string}
 * @throws {Error} When the address has no such line or more than one, or a value is empty or spans
 *   lines.
 */
function correctOpen(text, address, body, command, which) {
    const at = oneLine(address, 'the address');
    const line = openLine(address, body, command);
    const words = which === undefined ? '' : oneLine(which, 'the words of --which');
    const { lines, eol } = split(text);
    const open = lines.filter((l) => names(l, 'Open', at));
    if (open.length === 0) throw new Error(`${at} has no Open line to correct`);
    const meant = open.filter((l) => l.includes(words));
    if (meant.length === 0) throw new Error(`no Open line of ${at} holds '${words}'`);
    if (meant.length > 1)
        throw new Error(
            `${at} has ${meant.length} such Open lines: name the one to replace by words only it holds, with --which`,
        );
    const after = lines.map((l) => (l === meant[0] ? line : l));
    return join(withoutWaiting(after, address, command), eol);
}

/**
 * Records an approach a task abandoned, as the `Open` line its builder reads, keeping the newest
 * `MAX_DEAD_ENDS` of that task.
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} task
 * @param {string} body - `{what was tried} → {why it failed}`.
 * @param {string} workspace
 * @returns {string}
 */
function addDeadEnd(text, task, body, workspace) {
    const tried = oneLine(body, 'the text').replace(/^tried\s+/, '');
    const command = `/magicspec run ${oneLine(workspace, 'the workspace')}`;
    const after = split(addOpen(text, task, `tried ${tried}`, command));
    const deadEnd = (/** @type {string} */ l) =>
        names(l, 'Open', task.trim()) && l.includes(' — tried ') && l.endsWith(`; ${command}`);
    let extra = after.lines.filter(deadEnd).length - MAX_DEAD_ENDS;
    const lines = after.lines.filter((l) => !(deadEnd(l) && extra-- > 0));
    return join(lines, after.eol);
}

/**
 * Sets the guard: `careful`, `freeze` with its path (replacing a frozen path), or `off`, which
 * removes both lines. The lines stand after the last `Open` line.
 *
 * @param {string} text - `memory/state.md`.
 * @param {'careful' | 'freeze' | 'off'} mode
 * @param {string} [frozen] - The path of `freeze`.
 * @returns {string}
 */
function setGuard(text, mode, frozen) {
    const { lines, eol } = split(orEmpty(text));
    if (mode === 'off')
        return join(
            lines.filter((l) => !l.startsWith('- Guard:')),
            eol,
        );
    const line =
        mode === 'careful'
            ? '- Guard: careful'
            : `- Guard: freeze ${oneLine(frozen ?? '', 'the path')}`;
    const kept = mode === 'freeze' ? lines.filter((l) => !l.startsWith('- Guard: freeze')) : lines;
    if (kept.includes(line)) return join(kept, eol);
    // The end of the list, which stands after the last Open line.
    const anchor = lastIndex(kept, (l) => LABELLED.test(l));
    const at = anchor >= 0 ? anchor + 1 : kept.length;
    return join(
        [
            ...kept.slice(0, at),
            line,
            ...kept.slice(at),
        ],
        eol,
    );
}

module.exports = {
    setNow,
    setDone,
    correctDone,
    addOpen,
    correctOpen,
    addDeadEnd,
    setGuard,
};
