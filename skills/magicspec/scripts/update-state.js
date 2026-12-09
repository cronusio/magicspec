#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('update-state', module);

// ═══════════════════════════════════════════════════════════════════════════
// UPDATE-STATE — STATE.md update utility
// ═══════════════════════════════════════════════════════════════════════════

const fs = require('fs');
const path = require('path');
const {
    parseFlags,
    resolveProjectRoot,
    engineRoot,
    normalizePath,
    executorHint,
    STATE_DIR_NAME,
    unregisteredWorkspaceMessage,
} = require('./utils');
const { stripQuoted } = require('./lib/scan-hygiene');
const { countItems } = require('./lib/checklist');
const diagnostics = require('./lib/diagnostics');
const { isDocSetWorkspace, nothingWritten } = require('./lib/doc-set-state');
const { withFileLock } = require('./lib/file-lock');
const {
    GoalError,
    GOAL_FILE,
    GOAL_FILE_HEADING,
    normalizeGoal,
    renderGoalSection,
} = require('./lib/goal-block');

/**
 * Groups a Markdown list section into logical entries, keeping each entry's
 * wrapped continuation lines attached to it, and returns where each one sits.
 * An entry starts at a line matching `startRe`; every following non-blank line
 * that does not itself start a new entry is a continuation of it (how a
 * wrapped Recent Decisions or Blocking Constraints line looks on disk — marker
 * line, then indented continuation lines). Filtering lines by `startRe` alone,
 * as the section rebuilds below used to, keeps only each entry's first line and
 * silently drops the continuations on every rebuild (field report, engine
 * v2.1.93).
 *
 * This is the one place the grouping rule lives: `collectEntries` reads the
 * entries' text through it, and the line-cap prune removes an entry by these
 * offsets instead of looking its text up again in the file — a lookup that
 * never matched a CRLF file or a last entry with no trailing newline, yet was
 * reported as a prune.
 *
 * @param {string} block    Section text (heading through the line before the next heading).
 * @param {RegExp} startRe  Pattern matching an entry's first line.
 * @returns {{start: number, end: number}[]} Offsets into `block`, in file order;
 *   `end` is exclusive and includes the entry's last line terminator when it has one.
 */
function entryRanges(block, startRe) {
    const ranges = [];
    let current = null;
    let offset = 0;
    for (const raw of block.split(/(?<=\n)/)) {
        const line = raw.replace(/\r?\n$/, '');
        if (startRe.test(line)) {
            if (current) ranges.push(current);
            current = {
                start: offset,
                end: offset + raw.length,
            };
        } else if (current) {
            if (line.trim() === '') {
                ranges.push(current);
                current = null;
            } else {
                current.end = offset + raw.length;
            }
        }
        offset += raw.length;
    }
    if (current) ranges.push(current);
    return ranges;
}

/**
 * Reads a section's entries as text — each one string, its lines joined with
 * `\n` whatever the file's own line endings are, ready to be re-emitted by a
 * rebuild.
 *
 * @param {string} block    Section text (heading through the line before the next heading).
 * @param {RegExp} startRe  Pattern matching an entry's first line.
 * @returns {string[]} One string per entry; multi-line entries keep internal `\n`.
 */
function collectEntries(block, startRe) {
    return entryRanges(block, startRe).map(({ start, end }) =>
        block
            .slice(start, end)
            .replace(/\r?\n$/, '')
            .split(/\r?\n/)
            .join('\n'),
    );
}

/**
 * Widens a single-line field pattern to the field's whole logical entry: its
 * marker line plus the wrapped continuation lines hanging beneath it. A field
 * value an agent hand-wrapped over several lines is one entry, and a pattern
 * that matches only its first physical line replaces that line alone — the new
 * text lands on the marker line and the old continuation stays behind as
 * orphaned prose under text it no longer belongs to (field report, engine
 * v2.1.95 — the scalar-field sibling of the section-rebuild defect
 * `collectEntries` closes).
 *
 * What counts as a continuation is narrower than the "every following
 * non-blank line" rule `collectEntries` applies, on purpose: inside an
 * engine-owned list section nothing but entries can follow an entry, but field
 * lines sit directly against their neighbours (`**Phase:**` / `**Status:**`,
 * the three `- **X:**` bullets) with no blank line between them, so the broad
 * rule would swallow the next field. Two rules stand in for it:
 *
 * - An indented, non-blank line continues the entry above it, for every field.
 * - For a field written as a list item (`- **Task:** ...`) an unindented line
 *   continues it too — CommonMark's lazy continuation, which renders exactly
 *   like the indented wrap — unless it opens a new block: a line starting with
 *   `-`, `+` or `*` (a bullet, a `**Label:**` field, a thematic break), an
 *   ordered-list marker, `#`, `>`, `|`, `<` (heading, quote, table row, HTML or
 *   comment) or a code fence. The set errs toward stopping: a line outside it
 *   is consumed, so an incomplete set fails by deleting, whereas a line that
 *   stops early leaves only the orphan this function exists to remove — the
 *   milder failure. Header fields get no lazy rule: with no list structure to
 *   anchor "continues" to, an unindented line under `**Phase:**` is as likely
 *   to be a neighbouring field or a stray note as its wrap.
 *
 * A blank line ends every entry. Line breaks match as `\r?\n` so a CRLF
 * checkout works, and the terminator of the last matched line stays in place,
 * so the replacement never disturbs line endings.
 *
 * @param {RegExp} lineRe       Pattern matching the field's first physical line (ends in `.*`).
 * @param {boolean} isListItem  True when the field is written as a Markdown list item.
 * @returns {RegExp} `lineRe` extended over the entry's continuation lines.
 */
function wholeEntryRe(lineRe, isListItem) {
    const indented = '[ \\t]+\\S';
    const lazy = '(?![-+*#>|<]|```|~~~|\\d+[.)][ \\t])\\S';
    const continuation = isListItem ? `(?:${indented}|${lazy})` : indented;
    return new RegExp(`${lineRe.source}(?:\\r?\\n${continuation}.*)*`, lineRe.flags);
}

// ───────────────────────────────────────────────────────────────────────────
// Section Location
// ───────────────────────────────────────────────────────────────────────────

/**
 * STATE.md's `## ` sections in template order (`templates/state.md`). A section
 * the file lacks is created at its slot in this order — before the earliest
 * present section that follows it — so a repaired file reads the way a freshly
 * bootstrapped one does.
 */
const SECTION_ORDER = [
    '## Current Position',
    '## Goal',
    '## Progress',
    '## Recent Decisions',
    '## Blockers',
    '## Blocking Constraints',
    '## Session Continuity',
];

/**
 * Builds the pattern that recognises a section heading: the marker at the
 * *start of a line*, then a word boundary. It is a heading test, not a
 * substring search: `content.indexOf('## Recent Decisions')` also hits a line
 * that merely quotes the heading — a constraint naming the section, say — and a
 * rebuild spliced at that offset lands mid-line, destroying the quoting line's
 * tail and creating the section inside the wrong one. A word boundary, not end-of-line,
 * follows the marker so a hand-suffixed heading (`## Recent Decisions (last 5)`)
 * is still the section. Markers are the engine's own literal constants, so they
 * need no regex escaping.
 *
 * @param {string} marker  Section heading, e.g. `## Recent Decisions`.
 * @returns {RegExp} A fresh multiline pattern (no `lastIndex` state is shared).
 */
function headingRe(marker) {
    return new RegExp(`^${marker}\\b`, 'm');
}

/**
 * Locates a `## ` section: from its heading up to the line break that precedes
 * the next level-2 heading, or to the end of the file for the last section.
 *
 * @param {string} content  STATE.md text.
 * @param {string} marker   Section heading, e.g. `## Recent Decisions`.
 * @returns {{start: number, end: number}|null} Bounds, or null when the file has no such heading.
 */
function locateSection(content, marker) {
    const heading = headingRe(marker).exec(content);
    if (!heading) return null;
    const next = content.indexOf('\n## ', heading.index + 1);
    return {
        start: heading.index,
        end: next !== -1 ? next : content.length,
    };
}

/**
 * Locates a `## ` section, first creating an empty one when the file has none.
 * The two list-section writers (`addDecision`, `addConstraint`) used to guard
 * their whole rebuild with `if (secStart !== -1)` and no alternative, so a
 * STATE.md without the heading — routine for a file agents maintain by hand —
 * took the request, wrote nothing, and still printed `STATE.md updated`.
 * Creating the section is safe
 * because both are wholly engine-owned: the caller's deterministic rebuild
 * fills it exactly as it fills one that was always there, and there is no
 * hand-authored content to protect. The heading goes before the earliest
 * present section that follows it in SECTION_ORDER, else at the end of the
 * file, set off by one blank line on each side. The repair is announced on
 * stderr and recorded as a `fix` diagnostic so it cannot pass unnoticed. The
 * same step creates the container a missing field belongs in (`ensureField`)
 * and a missing `## Progress`.
 *
 * @param {string} content    STATE.md text.
 * @param {string} marker     Section heading; must be one of SECTION_ORDER.
 * @param {string} statePath  Path of STATE.md, for the diagnostic's locus.
 * @returns {{content: string, start: number, end: number}} STATE.md text (with
 *   the section added when it was missing) and the section's bounds within it.
 */
function ensureSection(content, marker, statePath) {
    const found = locateSection(content, marker);
    if (found)
        return {
            content,
            ...found,
        };

    let at = content.length;
    for (const following of SECTION_ORDER.slice(SECTION_ORDER.indexOf(marker) + 1)) {
        const heading = headingRe(following).exec(content);
        if (heading && heading.index < at) at = heading.index;
    }
    // Normalise the gap on the near side to exactly one blank line; the far
    // side gets its blank line from the rest of the file (or none, at the end).
    // The separators follow the file's own line ending.
    const eol = lineEnding(content);
    const head = content.slice(0, at).trimEnd();
    const rest = content.slice(at);
    const created = `${head ? `${head}${eol}${eol}` : ''}${marker}${eol}${rest ? `${eol}${rest}` : ''}`;

    const message = `STATE.md had no "${marker}" section; created it so the requested write could be recorded.`;
    console.warn(`[update-state] ${message}`);
    diagnostics.record({
        severity: 'fix',
        source: 'update-state',
        code: 'STATE_SECTION_CREATED',
        message,
        locus: statePath,
    });
    return {
        content: created,
        ...locateSection(created, marker),
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Goal Section
// ───────────────────────────────────────────────────────────────────────────

/**
 * Writes the goal section: replaces the one the file holds, else places it at
 * its slot in SECTION_ORDER — before the earliest present section that follows it,
 * else at the end of the file. Unlike `ensureSection`, creating it is the
 * request and not a repair, so it is neither announced nor recorded as a finding.
 *
 * @param {string} content  STATE.md text.
 * @param {string} text     The rendered section, ending in one line break.
 * @returns {string} STATE.md text with the section written.
 */
function writeGoalSection(content, text) {
    const eol = lineEnding(content);
    const section = text.replace(/\n/g, eol);
    const found = locateSection(content, '## Goal');
    if (found) return content.slice(0, found.start) + section + content.slice(found.end);

    let at = content.length;
    for (const following of SECTION_ORDER.slice(SECTION_ORDER.indexOf('## Goal') + 1)) {
        const heading = headingRe(following).exec(content);
        if (heading && heading.index < at) at = heading.index;
    }
    if (at === content.length) return `${content.trimEnd()}${eol}${eol}${section}`;
    return `${content.slice(0, at)}${section}${eol}${content.slice(at)}`;
}

/**
 * Removes the goal section and the blank line that set it off, leaving the
 * rest of the file as it was. A file with no such section is returned as is.
 *
 * @param {string} content  STATE.md text.
 * @returns {string} STATE.md text without the goal section.
 */
function removeGoalSection(content) {
    const found = locateSection(content, '## Goal');
    if (!found) return content;
    if (found.end >= content.length) {
        return `${content.slice(0, found.start).trimEnd()}${lineEnding(content)}`;
    }
    const separator = content.startsWith('\r\n', found.end) ? 2 : 1;
    return content.slice(0, found.start) + content.slice(found.end + separator);
}

// ───────────────────────────────────────────────────────────────────────────
// Field Location
// ───────────────────────────────────────────────────────────────────────────

/**
 * The scalar fields `update-state` patches: a line-anchored pattern for each
 * field's first physical line, and the prefix a line is (re)written with. The
 * anchor matters for the reason a heading's does (`headingRe`): a pattern that
 * matches anywhere in a line takes a label merely quoted mid-line for the field
 * and rewrites the quoting line from there on, destroying its tail. The
 * `- ` prefix marks the three
 * fields written as Markdown list items (see `wholeEntryRe`).
 */
const FIELD_MAP = {
    workspace: {
        re: /^\*\*Workspace:\*\* .*/m,
        prefix: '**Workspace:** ',
    },
    updated: {
        re: /^\*\*Updated:\*\* .*/m,
        prefix: '**Updated:** ',
    },
    phase: {
        re: /^\*\*Phase:\*\* .*/m,
        prefix: '**Phase:** ',
    },
    status: {
        re: /^\*\*Status:\*\* .*/m,
        prefix: '**Status:** ',
    },
    task: {
        re: /^- \*\*Task:\*\* .*/m,
        prefix: '- **Task:** ',
    },
    spec: {
        re: /^- \*\*Spec:\*\* .*/m,
        prefix: '- **Spec:** ',
    },
    nextAction: {
        re: /^- \*\*Next Action:\*\* .*/m,
        prefix: '- **Next Action:** ',
    },
    bootstrap: {
        re: /^\*\*Bootstrap Mode:\*\* .*/m,
        prefix: '**Bootstrap Mode:** ',
    },
};

/**
 * Where each patchable field lives and the order the template lists them in:
 * the header block (the text before the first level-2 heading) or a `## `
 * section. `ensureField` places a missing line by this.
 */
const FIELD_CONTAINERS = [
    {
        section: null,
        keys: [
            'workspace',
            'updated',
            'phase',
            'status',
        ],
    },
    {
        section: '## Current Position',
        keys: [
            'task',
            'spec',
            'nextAction',
        ],
    },
    {
        section: '## Session Continuity',
        keys: [
            'bootstrap',
        ],
    },
];

/** A line that is itself a field: `**Label:** …` or `- **Label:** …`. */
const FIELD_LINE_RE = /^(?:- )?\*\*[^*\n]+:\*\*/;

/**
 * The line ending a file uses, for text the engine inserts into it: CRLF when
 * the file has any, else LF.
 *
 * @param {string} content  File text.
 * @returns {string} `\r\n` or `\n`.
 */
function lineEnding(content) {
    return content.includes('\r\n') ? '\r\n' : '\n';
}

/**
 * Adds a field line that the file lacks. The scalar-field loop used to patch a
 * field only when its line was found and to do nothing otherwise, so on a
 * hand-trimmed file a `--next-action` or `--status` was accepted
 * and dropped while `STATE.md updated` was still printed. The line goes before the
 * earliest present field that follows it in template order within its
 * container, else after the container's last non-blank line; a container
 * section the file lacks is created first (`ensureSection`). Field lines stay
 * adjacent to one another, and a field that follows a heading or prose is set
 * off by one blank line. Separators and the line's own terminator use the
 * file's line ending, so a CRLF file gains no bare LF from this step.
 *
 * @param {string} content    STATE.md text.
 * @param {string} key        A key of FIELD_MAP.
 * @param {string} line       The complete line to add (prefix and value).
 * @param {string} statePath  Path of STATE.md, for a created section's diagnostic.
 * @returns {string} STATE.md text with the line added.
 */
function ensureField(content, key, line, statePath) {
    const container = FIELD_CONTAINERS.find((c) => c.keys.includes(key));
    let start = 0;
    let end = content.length;
    if (container.section) {
        const section = ensureSection(content, container.section, statePath);
        ({ content, start, end } = section);
    } else {
        const firstHeading = content.search(/^## /m);
        if (firstHeading !== -1) end = firstHeading;
    }
    const block = content.slice(start, end);
    const eol = lineEnding(content);

    let at = -1;
    for (const following of container.keys.slice(container.keys.indexOf(key) + 1)) {
        const found = FIELD_MAP[following].re.exec(block);
        if (found && (at === -1 || found.index < at)) at = found.index;
    }

    let updated;
    if (at !== -1) {
        updated = `${block.slice(0, at)}${line}${eol}${block.slice(at)}`;
    } else {
        const body = block.trimEnd();
        const lastLine = body.slice(body.lastIndexOf('\n') + 1);
        const gap = FIELD_LINE_RE.test(lastLine) ? eol : `${eol}${eol}`;
        updated = `${body}${gap}${line}${block.slice(body.length)}`;
    }
    return `${content.slice(0, start)}${updated}${content.slice(end)}`;
}

// ───────────────────────────────────────────────────────────────────────────
// Template Instantiation
// ───────────────────────────────────────────────────────────────────────────

/**
 * What a STATE.md created from the template holds before any caller patches
 * it: one entry per placeholder line of `templates/state.md`. Copying the
 * template verbatim left every `{…}` in place — a workspace called
 * `{workspace-name}`, a task `[{T-ID}]`, two example decisions — which the
 * briefing then replayed as live memory. A field no caller patches keeps its
 * default, so the defaults say "nothing yet" in the same words the minimal
 * fallback file uses.
 */
const TEMPLATE_DEFAULTS = [
    {
        re: /^\*\*Phase:\*\* .*/m,
        line: '**Phase:** 0',
    },
    {
        re: /^\*\*Status:\*\* .*/m,
        line: '**Status:** Active',
    },
    {
        re: /^- \*\*Task:\*\* .*/m,
        line: '- **Task:** none',
    },
    {
        re: /^- \*\*Spec:\*\* .*/m,
        line: '- **Spec:** none',
    },
    {
        re: /^- \*\*Next Action:\*\* .*/m,
        line: '- **Next Action:** Initialize project',
    },
    {
        re: /^\*\*Bootstrap Mode:\*\* .*/m,
        line: '**Bootstrap Mode:** false',
    },
];

/**
 * Turns the STATE.md template into the file a fresh workspace starts with:
 * the workspace name is filled in, every other scalar placeholder takes its
 * default (`TEMPLATE_DEFAULTS`), and the illustrative lines — the example
 * decision entries and the example progress counters — are removed. The
 * progress block keeps its fence, with one blank line inside, because the
 * recompute (`autoProgress`) recognises a block by an opening fence, a body
 * and a closing fence on its own line; an empty one would not match.
 *
 * Replacements use the function form so a value is spliced in verbatim.
 *
 * @param {string} template   Text of `templates/state.md`.
 * @param {string} workspace  Workspace name for the `**Workspace:**` field.
 * @returns {string} STATE.md text without template placeholders.
 */
function instantiateStateTemplate(template, workspace) {
    let content = template.replace(/^\*\*Workspace:\*\* .*/m, () => `**Workspace:** ${workspace}`);
    for (const { re, line } of TEMPLATE_DEFAULTS) content = content.replace(re, () => line);
    content = content.replace(
        /(^## Progress\s*\n+```\r?\n)[\s\S]*?(\r?\n```)/m,
        (_match, open, close) => `${open}${close}`,
    );
    // The blank line that set the examples off goes with them, so the section
    // does not end in a double blank (markdownlint MD012).
    content = content.replace(/(\r?\n)\r?\n(?:- \{YYYY-MM-DD\} .*\r?\n?)+/g, (_match, eol) => eol);
    // A fresh file records no goal: the template shows the section's layout, and the
    // section itself appears only when a goal is written.
    return removeGoalSection(content);
}

/**
 * Names the workspace a design directory belongs to: its last path segment. A
 * root-level `.magicspec` (the single-workspace layout) or any dot-name is not a
 * workspace name, so those read `unknown`, as the minimal fallback file does.
 *
 * @param {string} designDir  Path to the `.magicspec/{workspace}` directory.
 * @returns {string}
 */
function workspaceNameOf(designDir) {
    const name = path.basename(path.resolve(designDir));
    return name.startsWith('.') ? 'unknown' : name;
}

/**
 * Names the lock one workspace's live memory is written under. It lives in the state folder's
 * cache, which projects keep out of version control.
 *
 * @param {string} designDir - Path to .magicspec/{workspace} directory, or the state folder.
 * @returns {string} The path of the lock file.
 */
function stateLockPath(designDir) {
    const stateRoot =
        path.basename(designDir) === STATE_DIR_NAME ? designDir : path.dirname(designDir);
    return path.join(stateRoot, '.cache', `state-${workspaceNameOf(designDir)}.lock`);
}

/**
 * Updates STATE.md with provided key-value patches.
 * Reads the existing state file, applies changes, and writes back.
 * Never exceeds 100 lines — prunes old Decisions if needed.
 *
 * The read-modify-write runs under a lock: parallel tracks of one run report to the same file,
 * and without it two reports at once keep only the later write.
 *
 * @param {string} designDir   Path to .magicspec/{workspace} directory.
 * @param {object} patch       Key-value pairs to apply.
 * @param {object} [options]   Optional flags.
 * @param {boolean} [options.addDecision]   If true, prepend a decision entry.
 * @param {boolean} [options.addConstraint] If true, prepend a constraint entry.
 * @returns {void}
 * @throws {GoalError} When `patch.goal` is a goal the section cannot hold; nothing is written.
 */
function updateState(designDir, patch, options = {}) {
    // Before the lock file, which is itself a write: a folder the registry does not hold gets nothing.
    const unregistered = unregisteredWorkspaceMessage(designDir);
    if (unregistered) throw new Error(unregistered);
    // `patch.goal` is a goal object to record, `null` to clear the block, or absent to leave it.
    // A goal is checked and rendered here, ahead of every write, so a refusal changes nothing.
    if (patch.goal !== undefined && patch.goal !== null) {
        patch = {
            ...patch,
            goal: renderGoalSection(normalizeGoal(patch.goal)),
        };
    }
    return withFileLock(stateLockPath(designDir), () =>
        applyStateUpdate(designDir, patch, options),
    );
}

/**
 * The read-modify-write itself; call `updateState`, which holds the lock around it.
 *
 * @param {string} designDir   Path to .magicspec/{workspace} directory.
 * @param {object} patch       Key-value pairs to apply.
 * @param {object} options     Optional flags (see `updateState`).
 * @returns {void}
 */
function applyStateUpdate(designDir, patch, options) {
    const statePath = path.join(designDir, 'STATE.md');
    const templatePath = path.join(engineRoot(), 'templates', 'state.md');
    createStateFileIfMissing(designDir, statePath, templatePath);

    let content = fs.readFileSync(statePath, 'utf8');
    const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
    patch.updated = now;
    content = applyFieldPatches(content, patch, statePath);
    content = applyGoalPatch(content, patch);
    if (options.addDecision && patch.decision) {
        content = prependDecision(content, patch.decision, now, statePath);
    }
    if (options.addConstraint && patch.constraint) {
        content = prependConstraint(content, patch.constraint, statePath);
    }
    if (options.autoProgress) content = recomputeProgress(designDir, content, statePath);
    content = enforceStateLineLimit(content, statePath);

    fs.writeFileSync(statePath, content, 'utf8');
    // Project-relative with forward slashes when the file lies inside the working directory.
    const relState = normalizePath(path.relative(process.cwd(), statePath));
    console.log(
        `[update-state] STATE.md updated: ${relState.startsWith('..') ? normalizePath(statePath) : relState}`,
    );
}

/**
 * Creates STATE.md from the engine template or the minimal fallback when absent.
 *
 * @param {string} designDir
 * @param {string} statePath
 * @param {string} templatePath
 * @returns {void}
 */
function createStateFileIfMissing(designDir, statePath, templatePath) {
    if (fs.existsSync(statePath)) return;
    if (fs.existsSync(templatePath)) {
        fs.mkdirSync(path.dirname(statePath), {
            recursive: true,
        });
        fs.writeFileSync(
            statePath,
            instantiateStateTemplate(
                fs.readFileSync(templatePath, 'utf8'),
                workspaceNameOf(designDir),
            ),
            'utf8',
        );
        return;
    }
    console.error('[update-state] Template not found, creating minimal STATE.md');
    diagnostics.record({
        severity: 'fix',
        source: 'update-state',
        code: 'STATE_TEMPLATE_MISSING',
        message: 'templates/state.md not found; created a minimal STATE.md instead.',
        locus: statePath,
    });
    const minimal = [
        '# Project State',
        '',
        `**Workspace:** unknown`,
        `**Updated:** ${new Date().toISOString().replace('T', ' ').slice(0, 16)}`,
        '**Phase:** 0',
        '**Status:** Active',
        '',
        '## Current Position',
        '',
        '- **Next Action:** Initialize project',
        '',
    ].join('\n');
    fs.mkdirSync(path.dirname(statePath), {
        recursive: true,
    });
    fs.writeFileSync(statePath, minimal, 'utf8');
}

/**
 * Applies the scalar fields that have values in a patch.
 *
 * @param {string} content
 * @param {Object} patch
 * @param {string} statePath
 * @returns {string}
 */
function applyFieldPatches(content, patch, statePath) {
    const createdFields = [];
    for (const [key, { re, prefix }] of Object.entries(FIELD_MAP)) {
        if (patch[key] === undefined) continue;
        const entryRe = wholeEntryRe(re, prefix.startsWith('- '));
        const line = `${prefix}${patch[key]}`;
        if (entryRe.test(content)) {
            // Function-form replacement keeps user text containing `$'`, `$&` or `$1` verbatim.
            content = content.replace(entryRe, () => line);
            continue;
        }
        if (key === 'updated') continue;
        content = ensureField(content, key, line, statePath);
        createdFields.push(prefix.replace(/^- /, '').trim());
    }
    reportCreatedFields(createdFields, statePath);
    return content;
}

/**
 * @param {string[]} fields
 * @param {string} statePath
 * @returns {void}
 */
function reportCreatedFields(fields, statePath) {
    if (fields.length === 0) return;
    const message =
        `STATE.md lacked the field line(s) ${fields.join(', ')}; ` +
        'created so the requested update could be recorded.';
    console.warn(`[update-state] ${message}`);
    diagnostics.record({
        severity: 'fix',
        source: 'update-state',
        code: 'STATE_FIELD_CREATED',
        message,
        locus: statePath,
    });
}

/**
 * @param {string} content
 * @param {Object} patch
 * @returns {string}
 */
function applyGoalPatch(content, patch) {
    if (patch.goal === null) return removeGoalSection(content);
    if (typeof patch.goal === 'string') return writeGoalSection(content, patch.goal);
    return content;
}

/**
 * Prepends a decision entry and keeps the five newest entries.
 *
 * @param {string} content
 * @param {string} decision
 * @param {string} now
 * @param {string} statePath
 * @returns {string}
 */
function prependDecision(content, decision, now, statePath) {
    const marker = '## Recent Decisions';
    const section = ensureSection(content, marker, statePath);
    const block = section.content.slice(section.start, section.end);
    const existingEntries = collectEntries(block, /^- \d{4}-\d{2}-\d{2}/);
    const decisionEntries = [
        `- ${now.slice(0, 10)} **Decision:** ${decision}`,
        ...existingEntries,
    ].slice(0, 5);
    const rebuilt = [
        marker,
        '',
        '<!-- Last 3-5 locked decisions. Older entries are dropped (not archived) — see PLAN.md / CHANGELOG.md for phase history. -->',
        '',
        ...decisionEntries,
        '',
    ].join('\n');
    return section.content.slice(0, section.start) + rebuilt + section.content.slice(section.end);
}

/**
 * Prepends a blocking constraint with the next local identifier.
 *
 * @param {string} content
 * @param {{title: string, desc: string}} constraint
 * @param {string} statePath
 * @returns {string}
 */
function prependConstraint(content, constraint, statePath) {
    const marker = '## Blocking Constraints';
    const section = ensureSection(content, marker, statePath);
    const block = section.content.slice(section.start, section.end);
    const existingEntries = collectEntries(block, /^- \[C-\d{3}\]/);
    const id = `C-${String(existingEntries.length + 1).padStart(3, '0')}`;
    const constraintEntries = [
        `- [${id}] **${constraint.title}**: ${constraint.desc}`,
        ...existingEntries,
    ];
    const rebuilt = [
        marker,
        '',
        '<!-- Anti-patterns discovered through real failures. MANDATORY reading. -->',
        '<!-- Agent MUST explicitly acknowledge each constraint before working. -->',
        '',
        ...constraintEntries,
        '',
    ].join('\n');
    return section.content.slice(0, section.start) + rebuilt + section.content.slice(section.end);
}

/**
 * Recomputes progress without allowing an unreadable task ledger to block the state update.
 *
 * @param {string} designDir
 * @param {string} content
 * @param {string} statePath
 * @returns {string}
 */
function recomputeProgress(designDir, content, statePath) {
    try {
        const progress = computeProgress(designDir, content);
        if (!progress) return content;
        const progressRe = /(^## Progress\s*\n+```\r?\n)([\s\S]*?)(\r?\n```)/m;
        const existing = content.match(progressRe);
        if (!existing && !locateSection(content, '## Progress')) {
            return createProgressSection(content, progress, statePath);
        }
        if (!existing) {
            reportUnrecognizedProgress(statePath);
            return content;
        }
        return mergeProgress(content, progress, progressRe, existing);
    } catch (error) {
        console.warn(`[update-state] Progress recompute skipped: ${error.message}`);
        diagnostics.record({
            severity: 'error',
            source: 'update-state',
            code: 'PROGRESS_RECOMPUTE_SKIPPED',
            message: `Progress recompute skipped: ${error.message}`,
            locus: statePath,
        });
        return content;
    }
}

/**
 * @param {string} content
 * @param {string} progress
 * @param {string} statePath
 * @returns {string}
 */
function createProgressSection(content, progress, statePath) {
    const section = ensureSection(content, '## Progress', statePath);
    return (
        section.content.slice(0, section.start) +
        `## Progress\n\n\`\`\`\n${progress}\n\`\`\`\n` +
        section.content.slice(section.end)
    );
}

/**
 * @param {string} statePath
 * @returns {void}
 */
function reportUnrecognizedProgress(statePath) {
    const message =
        'STATE.md has a "## Progress" heading with no counter block under it that ' +
        'the recompute recognises; left it untouched.';
    console.warn(`[update-state] ${message}`);
    diagnostics.record({
        severity: 'warning',
        source: 'update-state',
        code: 'PROGRESS_BLOCK_UNRECOGNISED',
        message,
        locus: statePath,
        remedy: 'Put the counters in a fenced block directly under the heading, or delete the section and let the recompute recreate it.',
    });
}

/**
 * @param {string} content
 * @param {string} progress
 * @param {RegExp} progressRe
 * @param {RegExpMatchArray} existing
 * @returns {string}
 */
function mergeProgress(content, progress, progressRe, existing) {
    const counterRe =
        /^(?:Overall|Phase (?:\d+|\{[^}]*\})):\s+\[(?:\d+\/\d+|\{[^}]*\}\/\{[^}]*\})\]/;
    const preserved = existing[2]
        .split(/\r?\n/)
        .filter((line) => line.trim() !== '' && !counterRe.test(line));
    const body = preserved.length > 0 ? `${progress}\n${preserved.join('\n')}` : progress;
    return content.replace(progressRe, (_match, open, _oldBody, close) => `${open}${body}${close}`);
}

/**
 * Prunes the oldest decision when STATE.md exceeds the line cap, or reports when no pruning is safe.
 *
 * @param {string} content
 * @param {string} statePath
 * @returns {string}
 */
function enforceStateLineLimit(content, statePath) {
    const lines = content.split('\n');
    if (lines.length <= 100) return content;
    const section = locateSection(content, '## Recent Decisions');
    const ranges = section
        ? entryRanges(content.slice(section.start, section.end), /^- \d{4}-\d{2}-\d{2}/)
        : [];
    if (ranges.length > 1) {
        const oldest = ranges[ranges.length - 1];
        content =
            content.slice(0, section.start + oldest.start) +
            content.slice(section.start + oldest.end);
        reportPrunedDecision(lines.length, statePath);
        return content;
    }
    reportStateCapExhausted(lines.length, statePath);
    return content;
}

/**
 * @param {number} lineCount
 * @param {string} statePath
 * @returns {void}
 */
function reportPrunedDecision(lineCount, statePath) {
    console.warn(
        `[update-state] STATE.md exceeds 100 lines (${lineCount}). Pruned oldest decision.`,
    );
    diagnostics.record({
        severity: 'fix',
        source: 'update-state',
        code: 'STATE_DECISION_PRUNED',
        message: `STATE.md exceeded 100 lines (${lineCount}); pruned the oldest Recent Decisions entry.`,
        locus: statePath,
    });
}

/**
 * @param {number} lineCount
 * @param {string} statePath
 * @returns {void}
 */
function reportStateCapExhausted(lineCount, statePath) {
    console.warn(
        `[update-state] STATE.md exceeds 100 lines (${lineCount}) and ## Recent Decisions ` +
            'is already at its floor — nothing was pruned. ' +
            'Review ## Blocking Constraints and archive stale entries.',
    );
    diagnostics.record({
        severity: 'warning',
        source: 'update-state',
        code: 'STATE_CAP_EXHAUSTED',
        message: `STATE.md exceeds 100 lines (${lineCount}); Recent Decisions is at its floor, nothing was pruned.`,
        locus: statePath,
        remedy: 'Review ## Blocking Constraints and archive stale entries.',
    });
}

// ───────────────────────────────────────────────────────────────────────────
// Progress Recompute Helpers
// ───────────────────────────────────────────────────────────────────────────

/**
 * Renders one progress line with an 8-segment bar.
 *
 * @param {string} label  Line label (e.g. `Phase 8`, `Overall`).
 * @param {number} done   Completed item count.
 * @param {number} total  Total item count (must be > 0).
 * @returns {string}
 */
function progressLine(label, done, total) {
    const pct = Math.round((done / total) * 100);
    const filled = Math.min(8, Math.round((pct / 100) * 8));
    const bar = '█'.repeat(filled) + '░'.repeat(8 - filled);
    return `${label}: [${done}/${total}] ${bar} ${pct}%`;
}

/**
 * Reads the active phase's checklist from the canonical two-level task layout
 * (`tasks/phase-{N}.md`), for workspaces whose TASKS.md carries no inline
 * `### Phase {N} Checklist` heading.
 *
 * Fenced blocks and inline code-spans are stripped first: these files routinely
 * quote checkbox syntax while discussing it, and counting those quotations would
 * inflate the total — the same false-positive class that once suppressed
 * archival eligibility.
 *
 * @param {string} designDir  Path to .magicspec/{workspace} directory.
 * @param {string} n          Active phase number.
 * @returns {string|null} Checklist source text, or null when no such file exists.
 */
function readPhaseChecklist(designDir, n) {
    const phasePath = path.join(designDir, 'tasks', `phase-${n}.md`);
    if (!fs.existsSync(phasePath)) return null;
    return stripQuoted(fs.readFileSync(phasePath, 'utf8'));
}

/**
 * Recomputes the STATE.md Progress block from TASKS.md. Best-effort: any
 * unparsable structure yields `null` and the existing block is preserved.
 *
 * Sources:
 * - Active-phase line: `### Phase {N} Checklist` items in TASKS.md (legacy
 *   single-file layout), falling back to `tasks/phase-{N}.md` (canonical
 *   two-level layout). `{N}` is taken from the STATE.md `**Phase:**` field.
 * - Overall line: `| [Phase {N}](...)` registry rows in TASKS.md; a row
 *   counts as done when it contains the `Done` status keyword.
 *
 * @param {string} designDir     Path to .magicspec/{workspace} directory.
 * @param {string} stateContent  Current STATE.md content (for phase number).
 * @returns {string|null} Replacement block body, or null to skip.
 */
function computeProgress(designDir, stateContent) {
    const tasksPath = path.join(designDir, 'TASKS.md');
    if (!fs.existsSync(tasksPath)) return null;
    const tasks = fs.readFileSync(tasksPath, 'utf8');

    const lines = [];

    const phaseMatch = stateContent.match(/\*\*Phase:\*\* (\d+)/);
    if (phaseMatch) {
        const n = phaseMatch[1];
        const section = tasks.match(
            new RegExp(`### Phase ${n} Checklist\\n([\\s\\S]*?)(?=\\n#|$)`),
        );
        // The inline heading exists only in the legacy single-file layout. On the
        // canonical two-level layout the checklist lives in tasks/phase-{N}.md,
        // so without the fallback no phase line is ever produced there and the
        // block silently degrades to the aggregate `Overall` counter alone.
        const checklist = section ? section[1] : readPhaseChecklist(designDir, n);
        if (checklist) {
            // A blocked item is unfinished work: leaving it out of the total
            // would read 100% over a phase that still holds one.
            const { done, open, blocked } = countItems(checklist);
            const total = done + open + blocked;
            if (total > 0) lines.push(progressLine(`Phase ${n}`, done, total));
        }
    }

    const phaseRows = tasks.match(/^\| \[Phase \d+\]\([^)]*\)[^\n]*$/gm) || [];
    if (phaseRows.length > 0) {
        const phasesDone = phaseRows.filter((r) => /\bDone\b/.test(r)).length;
        lines.push(progressLine('Overall', phasesDone, phaseRows.length));
    }

    return lines.length > 0 ? lines.join('\n') : null;
}

// ═══════════════════════════════════════════════════════════════════════════
// CLI ENTRYPOINT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parses CLI arguments and applies the requested STATE.md patch.
 *
 * @returns {void}
 */
function runCli() {
    const args = process.argv.slice(2);
    if (args.length === 0) printRunCliUsage();
    const cli = parseRunCliArguments(args);
    validateRunCliArguments(cli);
    reportUnknownRunCliArguments(cli.rest);
    const { parsed, opts } = buildRunCliPatch(cli.values, cli.flags);
    executeRunCliPatch(cli.values, parsed, opts);
}

/**
 * Prints the command usage and exits when no arguments were supplied.
 *
 * @returns {void}
 */
function printRunCliUsage() {
    console.error(
        `Usage: ${executorHint()} update-state --workspace=<dir> ` +
            '[--task=<id>] [--status=<s>] [--phase=<n>] ' +
            '[--next-action=<text>] [--decision=<text>] ' +
            '[--constraint-title=<t>] [--constraint-desc=<d>] ' +
            '[--bootstrap=<true|false>] [--goal-file=<json>|--goal-clear]',
    );
    process.exit(1);
}

/**
 * Parses arguments with the shared value and boolean flag grammar.
 *
 * @param {string[]} args
 * @returns {{values: Object, flags: Object, rest: string[], errors: string[]}}
 */
function parseRunCliArguments(args) {
    // One shared grammar (utils.parseFlags): `--flag=value` and `--flag value`
    // are equivalent, and a valueless value-flag is an error. Previously a bare
    // `--workspace` yielded an empty value that fell through to `.magicspec/`,
    // writing STATE.md into the global registry root instead of a workspace.
    return parseFlags(args, {
        valueFlags: [
            '--workspace',
            '--task',
            '--status',
            '--phase',
            '--next-action',
            '--bootstrap',
            '--decision',
            '--constraint-title',
            '--constraint-desc',
            '--goal-file',
        ],
        boolFlags: [
            '--auto-progress',
            '--goal-clear',
        ],
    });
}

/**
 * Rejects malformed or conflicting goal arguments.
 *
 * @param {{values: Object, flags: Object, errors: string[]}} cli
 * @returns {void}
 */
function validateRunCliArguments(cli) {
    if (cli.errors.length > 0) {
        console.error(`[update-state] HALT: ${cli.errors[0]}`);
        process.exit(1);
    }
    if (cli.values['--goal-file'] !== undefined && cli.flags['--goal-clear']) {
        refuseGoal('--goal-file and --goal-clear cannot be given together.');
    }
}

/**
 * Warns and records each argument ignored by the shared parser.
 *
 * @param {string[]} rest
 * @returns {void}
 */
function reportUnknownRunCliArguments(rest) {
    for (const unknown of rest) {
        console.warn(`[update-state] Unknown argument: ${unknown}`);
        diagnostics.record({
            severity: 'warning',
            source: 'update-state',
            code: 'UNKNOWN_ARGUMENT',
            message: `Unknown argument ignored: ${unknown}`,
        });
    }
}

/**
 * Converts parsed CLI values to the state patch and update options.
 *
 * @param {Object} values
 * @param {Object} flags
 * @returns {{parsed: Object, opts: Object}}
 */
function buildRunCliPatch(values, flags) {
    const parsed = {};
    const opts = {};
    if (values['--task'] !== undefined) parsed.task = values['--task'];
    if (values['--status'] !== undefined) parsed.status = values['--status'];
    if (values['--phase'] !== undefined) parsed.phase = values['--phase'];
    if (values['--next-action'] !== undefined) parsed.nextAction = values['--next-action'];
    if (values['--bootstrap'] !== undefined) parsed.bootstrap = values['--bootstrap'];
    if (flags['--auto-progress']) opts.autoProgress = true;

    if (values['--decision'] !== undefined) {
        parsed.decision = values['--decision'];
        opts.addDecision = true;
    }
    if (values['--constraint-title'] !== undefined) {
        parsed.constraint = parsed.constraint || {};
        parsed.constraint.title = values['--constraint-title'];
        opts.addConstraint = true;
    }
    if (values['--constraint-desc'] !== undefined) {
        parsed.constraint = parsed.constraint || {};
        parsed.constraint.desc = values['--constraint-desc'];
        opts.addConstraint = true;
    }
    if (flags['--goal-clear']) parsed.goal = null;
    return {
        parsed,
        opts,
    };
}

/**
 * Resolves the workspace and applies the patch with goal errors handled at the CLI boundary.
 *
 * @param {Object} values
 * @param {Object} parsed
 * @param {Object} opts
 * @returns {void}
 */
function executeRunCliPatch(values, parsed, opts) {
    // `--workspace` here is a design *directory* (may contain separators), not
    // the bare workspace name that executor.js validates. Absent → ambient env.
    // Relative design directories are relative to the project root, wherever the caller stands.
    process.chdir(resolveProjectRoot());
    const workspaceArg = values['--workspace'] || process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
    const wsDir = registeredWorkspaceDir(workspaceArg);
    const write = isDocSetWorkspace(wsDir) ? updateDocSet : updateState;
    try {
        if (values['--goal-file'] !== undefined) parsed.goal = readGoalFile(values['--goal-file']);
        write(workspaceArg, parsed, opts);
    } catch (error) {
        if (!(error instanceof GoalError)) throw error;
        refuseGoal(error.message);
    }
}

/**
 * Names the folder live memory goes to; an unregistered workspace ends the run.
 *
 * @param {string} workspaceArg - The design directory.
 * @returns {string} The folder of the workspace, absolute.
 */
function registeredWorkspaceDir(workspaceArg) {
    const unregistered = unregisteredWorkspaceMessage(workspaceArg);
    if (unregistered) {
        console.error(`[update-state] HALT: ${unregistered}`);
        process.exit(1);
    }
    return path.resolve(workspaceArg);
}

/**
 * Applies a patch to a 4.0 workspace. Its state is `memory/state.md`, which the workflows
 * write, so the only thing recorded here is the goal; any other patch, and a call that names
 * none, is answered with one line and writes nothing.
 *
 * @param {string} designDir - Path to the workspace's design directory.
 * @param {Record<string, unknown>} patch - The parsed patch; `goal` is an object to record, `null`
 *   to clear, or absent.
 * @param {{ autoProgress?: boolean }} options - The parsed options.
 * @returns {void}
 * @throws {GoalError} When the goal is one the section cannot hold; nothing is written.
 */
function updateDocSet(designDir, patch, options) {
    const wsDir = path.resolve(designDir);
    const { goal, ...others } = patch;
    if (goal !== undefined) recordGoalFile(wsDir, goal);
    const ignored = Object.keys(others).length > 0 || Boolean(options.autoProgress);
    if (ignored || goal === undefined) {
        console.log(nothingWritten('update-state', wsDir, 'its state is memory/state.md'));
    }
}

/**
 * Writes the goal file of a 4.0 workspace, or removes it. The file holds the section a 3.x
 * `STATE.md` holds, so one reader parses both.
 *
 * @param {string} wsDir - The folder of the workspace.
 * @param {unknown} goal - A goal object to record, or `null` to remove the record.
 * @returns {void}
 * @throws {GoalError} When the goal is one the section cannot hold; nothing is written.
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
 * Reads the goal object a `--goal-file` names. Relative to the project root, which
 * the CLI has already made the working directory.
 *
 * @param {string} file  Path of a JSON file holding one goal object.
 * @returns {unknown} The parsed JSON, to be checked by `updateState`.
 * @throws {GoalError} When the file cannot be read or is not JSON.
 */
function readGoalFile(file) {
    try {
        return JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
    } catch (error) {
        throw new GoalError(`The goal file '${file}' could not be read as JSON: ${error.message}`);
    }
}

/**
 * Ends the run for a goal that cannot be recorded: one error line, one recorded
 * finding, exit 1. Called before anything is written, so STATE.md is as it was.
 *
 * @param {string} message  What is wrong with the goal.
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

module.exports = {
    updateState,
    computeProgress,
};

if (require.main === module) {
    runCli();
}
