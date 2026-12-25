'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const feedback = require('./feedback');
const { engineRoot, resolveProjectRoot } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// FEEDBACK DRAFTS (Scrubbing, Fingerprint, Report, Link)
// ═══════════════════════════════════════════════════════════════════════════
//
// A draft is one report assembled from the pending notes that share a problem. Every piece of
// text that enters it is scrubbed first: the person's review of the complete text is the
// real gate, and the scrubbing is what makes that review safe to rely on. A draft is
// always available as text; a prefilled new-issue link is added only when it fits.

/** The version of the report layout, stated in every report. */
const REPORT_FORMAT = 1;

/** The most characters a report may hold; a longer one is cut and says by how much. */
const REPORT_MAX = 12000;

/**
 * The longest prefilled link offered. A new-issue link carries only a title and a body and fails
 * without a published limit when it is too long; common servers refuse a request line over
 * 8 KB, so the budget sits well below that.
 */
const LINK_MAX = 6000;

/** Names that say nothing about a project and are left as they are. */
const GENERIC_NAMES = new Set([
    'src',
    'lib',
    'bin',
    'app',
    'apps',
    'docs',
    'test',
    'tests',
    'scripts',
    'skills',
    'build',
    'dist',
    'packages',
    'public',
    'assets',
    'config',
    'node_modules',
    'magicspec',
]);

const CREDENTIAL = '[redacted: credential]';
const IMPACT_RANK = {
    minor: 0,
    workaround: 1,
    blocked: 2,
};

/** The sections of a report, in order: the issue form of the repository carries the same labels. */
const SECTIONS = Object.freeze([
    'Summary',
    'What happened',
    'Expected / suggestion',
    'Impact',
    'Environment',
    'Engine-observed context',
    'Report details',
]);

// ───────────────────────────────────────────────────────────────────────────
// Scrubbing
// ───────────────────────────────────────────────────────────────────────────

/**
 * A password, token or key told by its name. The name may end a longer one (`DB_PASSWORD`,
 * `apiToken`), stand in quotes or Markdown marks, or have a tag around it; a sign gives it its
 * value, which may be quoted or marked up with spaces inside. `tokens: 4096` and `40 tokens:`
 * count and tell nothing. The first group is the name, the second what lies between it and the
 * value.
 */
const ASSIGNMENT = new RegExp(
    [
        // The name.
        /((?:(?:client[_-]?secret|api[_-]?key|access[_-]?key|password|passwd|pwd|secret)s?|token(?:(?<!\d[ \t]*token)s(?![^A-Za-z0-9\n]*\d+(?![A-Za-z0-9])))?)(?:[_-]?(?:key|hash))?)/,
        // What closes around the name, the sign, and what closes after the sign.
        /((?:\[markup removed\]|[*_~`"'\\\])])*\s*(?:[!?+]=+|[:=]+>?)(?:\s*(?:\[markup removed\]|[*_~`"'\\\])]+(?=\s)))*\s*)/,
        // The value; what an earlier redaction left in its place is none.
        /(?!\[(?:path|image|code block) removed\])(?:\[redacted: credential\]|"[^"]*"|'[^']*'|`[^`\r\n]*`|\*\*[^*\r\n]+\*\*|__[^_\r\n]+__|\S+)/,
    ]
        .map((part) => part.source)
        .join(''),
    'gi',
);

/**
 * The redactions applied to every piece of text, in order: content the tracker would fetch or
 * render, credentials, and Markdown that notifies a person or links another issue.
 *
 * @type {ReadonlyArray<readonly [string, RegExp, string]>}
 */
const REDACTIONS = Object.freeze([
    [
        'code block',
        /```[\s\S]*?(?:```|$)/g,
        '[code block removed]',
    ],
    [
        'image',
        /!\[[^\]]*\]\([^)]*\)/g,
        '[image removed]',
    ],
    [
        'markup',
        /<\/?[A-Za-z!][^>]*>/g,
        '[markup removed]',
    ],
    [
        'private key',
        /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
        CREDENTIAL,
    ],
    [
        'token',
        /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|sk-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,})\b/g,
        CREDENTIAL,
    ],
    [
        'jwt',
        /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
        CREDENTIAL,
    ],
    [
        'bearer',
        /(?<![A-Za-z0-9])(Bearer(?:\[markup removed\]|[*_~`"':=])*\s+(?:\[markup removed\]|[*_~`"'])*)[A-Za-z0-9._~+/=-]{16,}/gi,
        `$1${CREDENTIAL}`,
    ],
    [
        'assignment',
        ASSIGNMENT,
        `$1$2${CREDENTIAL}`,
    ],
    [
        'long hex',
        /\b[A-Fa-f0-9]{40,}\b/g,
        CREDENTIAL,
    ],
    [
        'email',
        /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
        '[email removed]',
    ],
    [
        'mention',
        /(^|[^\w@])@[A-Za-z0-9][A-Za-z0-9-]*(?:\/[A-Za-z0-9._-]+)?/g,
        '$1[mention removed]',
    ],
    [
        'issue reference',
        /(?:\b[\w.-]+\/[\w.-]+)?#\d+\b/g,
        '[issue reference removed]',
    ],
]);

/**
 * Where an absolute or home path begins: a file address, a drive, a network share, a root with a
 * second separator, a home folder. Where it ends is decided by {@link pathEnd}, since a folder
 * name may hold spaces.
 */
const PATH_START =
    /\bfile:\/{2,}|\b[A-Za-z]:[\\/]|\\\\(?=[^\s"'`\\]+\\)|(?<![A-Za-z0-9_.:/-])\/\/?(?=[\p{L}\p{N}_.-]+\/)|(?<=:)\/(?=[\p{L}\p{N}_.-]+\/)|~[\\/]/gu;

/** A word that begins a path of its own, or names a web address: the path before it has ended. */
const ANOTHER_PATH = /^(?:[A-Za-z]:[\\/]|\\\\|\/|~[\\/])|:\/\//;

/** A word that ends a clause; an abbreviated name such as `J.` or `Dr.` does not. */
const CLAUSE_END = /[,;:.!?]$/;
const ABBREVIATION = /(?:^|[\\/])\p{Lu}\p{L}{0,2}\.$/u;

/** A word that ends in a file name. */
const FILE_NAME_END = /\.[A-Za-z][A-Za-z0-9]{0,7}(?::\d+)*$/;

/** An engine file named by its path inside the skill folder. */
const ENGINE_WORD = /^(?:scripts|workflows|references|roles|templates)\/[\w./-]+$/;

/** How far a bare path looks for a later separator, and how many words its last name may add. */
const PATH_REACH = 3;

/** The credentials a word tells, not their own shape: a path must not take that word. */
const MARKED_BY_WORD = Object.freeze([
    'private key',
    'bearer',
    'assignment',
]);

/** An engine file under an absolute path: what follows `skills/magicspec/` names it. */
const ENGINE_FILE = /[\\/]skills[\\/]magicspec[\\/]([^\s"'`()<>|]+)/;

/** An engine file under a relative path, which names the project's folders before it. */
const RELATIVE_ENGINE_PATH =
    /(?<![^\s"'`(])(?:[^\s"'`()\\/]+[\\/])*skills[\\/]magicspec[\\/]([^\s"'`)]+)/g;

/**
 * @param {string} line - The line from the start of a path on.
 * @param {string} opener - The character before the path.
 * @returns {number} Where the quote or bracket around the path closes, -1 when none does.
 */
function closingAt(line, opener) {
    const closer = {
        '(': ')',
        '[': ']',
        '{': '}',
    }[opener];
    if (closer) {
        let depth = 0;
        for (let i = 0; i < line.length; i++) {
            if (line[i] === opener) depth++;
            else if (line[i] === closer && depth-- === 0) return i;
        }
        return -1;
    }
    if (opener !== '"' && opener !== "'" && opener !== '`') return -1;
    // An apostrophe inside a name is followed by a letter, or, after an s, by the rest of the
    // path up to the quote that closes it, with no punctuation mark in between.
    const within =
        opener === "'"
            ? "|(?<=s')\\s+(?![A-Za-z]:|[\\\\/~'])(?:(?![.:]\\s)[^'\",;!?])*[\\\\/][^\\s'\",;!?]*'(?![\\p{L}\\p{N}])"
            : '';
    return line.search(new RegExp(`${opener}(?![\\p{L}\\p{N}]${within})`, 'u'));
}

/**
 * @param {string} word - A word of a path.
 * @returns {boolean} Whether a punctuation mark after it ends the path.
 */
function endsClause(word) {
    return CLAUSE_END.test(word) && !ABBREVIATION.test(word);
}

/**
 * A path with nothing around it goes on over a space while one of the next words holds its
 * separator and, unless it then ends in a file name, over a few words more for the rest of its
 * last name. A punctuation mark ends it, and so does the start of another path.
 *
 * @param {string} line - The line from the start of a path to the first character no path holds.
 * @returns {number} Where the path ends.
 */
function unquotedEnd(line) {
    const words = [
        ...line.matchAll(/\S+/g),
    ];
    const cut = words.findIndex((word, i) => i > 0 && ANOTHER_PATH.test(word[0]));
    const run = cut < 0 ? words : words.slice(0, cut);
    const separator = /[\\/]/.exec(line)?.[0] ?? '/';
    let last = 0;
    for (let i = 1; i < run.length && i - last <= PATH_REACH; i++) {
        if (endsClause(run[i - 1][0])) break;
        if (FILE_NAME_END.test(run[last][0]) && ENGINE_WORD.test(run[i][0])) break;
        if (run[i][0].includes(separator)) last = i;
    }
    const limit = Math.min(run.length - 1, last + PATH_REACH);
    while (last < limit && !endsClause(run[last][0]) && !FILE_NAME_END.test(run[last][0])) last++;
    return run[last].index + run[last][0].length;
}

/**
 * @param {string} shadow - The text with the spaces inside redacted names filled.
 * @param {number} start - Where a path begins.
 * @returns {number} Where it ends.
 */
function pathEnd(shadow, start) {
    const [line] = shadow.slice(start).split(/[\r\n]/, 1);
    const closed = closingAt(line, shadow[start - 1]);
    if (closed >= 0) return start + closed;
    const [open] = line.split(/["`<>|]/, 1);
    let path = open.slice(0, unquotedEnd(open)).replace(/[,;:.!?]+$/, '');
    // A parenthesis that the path did not open closes the sentence around it.
    while (path.endsWith(')') && path.split(')').length > path.split('(').length)
        path = path.slice(0, -1);
    return start + path.length;
}

/**
 * A path never ends past the words a credential is told by, or its value would be left unmarked:
 * it stops before the word that holds the first of them, and where that word is joined to the
 * path, right before them.
 *
 * @param {string} path - A path as found.
 * @param {number} at - Where in it the first credential begins, -1 when none does.
 * @returns {number} How much of the path to remove.
 */
function beforeCredential(path, at) {
    if (at < 0) return path.length;
    const before = path.slice(0, at);
    const joint = before.search(/[\s,;&?([{][^\s,;&?([{\\/]*$/);
    return joint < 0 ? at : before.slice(0, joint).trimEnd().length;
}

/**
 * Removes every absolute and home path whole; an engine file keeps its path inside the skill
 * folder.
 *
 * @param {string} text - Text from a note.
 * @param {string[]} names - Names to redact: a space inside one never ends a path.
 * @returns {string} The text without the paths.
 */
function removePaths(text, names) {
    let shadow = text;
    for (const name of names)
        shadow = shadow.replace(wordPattern(name), (found) => found.replace(/\s/g, '_'));
    const credentials = REDACTIONS.filter(([label]) => MARKED_BY_WORD.includes(label))
        .flatMap(([, pattern]) => [
            ...text.matchAll(pattern),
        ])
        .map((match) => match.index)
        .sort((a, b) => a - b);
    let result = '';
    let done = 0;
    for (const { index } of shadow.matchAll(PATH_START)) {
        if (index < done) continue;
        let end = pathEnd(shadow, index);
        const marked = credentials.find((at) => at > index && at < end) ?? index - 1;
        end = index + beforeCredential(text.slice(index, end), marked - index);
        let replacement = '[path removed]';
        const engine = ENGINE_FILE.exec(text.slice(index, end));
        if (engine) {
            const file = engine[1].replace(/[,;:.!?]+$/, '');
            end = index + engine.index + engine[0].length - (engine[1].length - file.length);
            replacement = file.replace(/\\/g, '/');
        }
        result += text.slice(done, index) + replacement;
        done = end;
    }
    return (result + text.slice(done)).replace(RELATIVE_ENGINE_PATH, (_match, rest) =>
        rest.replace(/\\/g, '/'),
    );
}

/**
 * What continues a name. Scripts that write no spaces between words are left out, so that a name
 * before or after them is still found.
 */
const NAME_LETTER = '[\\p{scx=Latin}\\p{scx=Cyrillic}\\p{scx=Greek}\\p{N}_]';

/**
 * @param {string} name - A name to find in text.
 * @returns {RegExp} A case-insensitive whole-word pattern for it.
 */
function wordPattern(name) {
    const literal = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<!${NAME_LETTER})${literal}(?!${NAME_LETTER})`, 'giu');
}

/**
 * The names that must not appear in a report: the project, its top-level directories, the
 * user and the machine. Names under three characters and names that say nothing about a
 * project (`src`, `docs`) are left.
 *
 * @param {string} [root] - Project root.
 * @returns {string[]} The names to redact.
 */
function projectNames(root) {
    const names = new Set();
    try {
        const base = root || resolveProjectRoot();
        names.add(path.basename(base));
        for (const entry of fs.readdirSync(base, {
            withFileTypes: true,
        })) {
            if (entry.isDirectory()) names.add(entry.name);
        }
    } catch {
        /* an unreadable project yields the names found so far */
    }
    try {
        names.add(os.userInfo().username);
    } catch {
        /* no user entry */
    }
    names.add(os.hostname());
    names.add(path.basename(os.homedir()));
    return [
        ...names,
    ].filter(
        (name) =>
            name.length >= 3 && !name.startsWith('.') && !GENERIC_NAMES.has(name.toLowerCase()),
    );
}

/**
 * Scrubs one piece of text.
 *
 * @param {string} text - Text from a note.
 * @param {string[]} [names] - Names to redact (see {@link projectNames}).
 * @returns {string} The text with credentials, absolute paths, the project's names and content the tracker would fetch or notify on removed.
 */
function scrubText(text, names = []) {
    let result = String(text);
    for (const [, pattern, replacement] of REDACTIONS.slice(0, 3))
        result = result.replace(pattern, replacement);
    result = removePaths(result, names);
    for (const [, pattern, replacement] of REDACTIONS.slice(3))
        result = result.replace(pattern, replacement);
    for (const name of names) result = result.replace(wordPattern(name), '[name removed]');
    return result;
}

// ───────────────────────────────────────────────────────────────────────────
// Grouping
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {Object[]} notes - Pending notes.
 * @returns {Map<string, Object[]>} The notes grouped by fingerprint, in the order first seen: one problem, one report.
 */
function groupNotes(notes) {
    const groups = new Map();
    for (const note of notes) {
        const key = feedback.fingerprint(note);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(note);
    }
    return groups;
}

// ───────────────────────────────────────────────────────────────────────────
// Report
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {Object[]} notes - The notes of one problem.
 * @returns {string} The most severe impact the notes state, `minor` when none states one.
 */
function strongestImpact(notes) {
    return notes.reduce(
        (best, note) =>
            note.impact && IMPACT_RANK[note.impact] > IMPACT_RANK[best] ? note.impact : best,
        'minor',
    );
}

/**
 * @param {Object[]} notes - The notes of one problem.
 * @returns {string[]} The lines of the Environment section: what the engine observed on the latest note that has it.
 */
function environmentLines(notes) {
    const evidence = [
        ...notes,
    ]
        .reverse()
        .find((note) => note.evidence)?.evidence;
    if (!evidence)
        return [
            '- Not recorded (the evidence of this note was dropped to keep the store within its bound).',
        ];
    const workflow = notes.find((note) => note.workflow)?.workflow || 'not stated';
    return [
        `- Engine version: ${evidence.engineVersion}`,
        `- Workflow: ${workflow}`,
        `- Operating system: ${evidence.os}`,
        `- Runtime: ${evidence.runtime}`,
        `- Host: ${evidence.host}`,
    ];
}

/**
 * @param {Object[]} notes - The notes of one problem.
 * @returns {string[]} The lines of the Engine-observed context section: finding codes, the failing script and its exit status.
 */
function contextLines(notes) {
    const evidences = notes.map((note) => note.evidence).filter(Boolean);
    const codes = [
        ...new Set(evidences.flatMap((evidence) => evidence.findingCodes || [])),
    ];
    const failing = evidences.find((evidence) => evidence.failingScript);
    return [
        `- Finding codes recorded in the same workflow: ${codes.length > 0 ? codes.join(', ') : 'none'}`,
        `- Failing script: ${failing ? failing.failingScript : 'none'}${failing && failing.exitStatus !== undefined ? ` (exit status ${failing.exitStatus})` : ''}`,
    ];
}

/**
 * Builds the report of one problem. The note text is scrubbed; the rest is the engine's own.
 *
 * @param {Object[]} notes - The notes of one problem (one fingerprint).
 * @param {string[]} names - Names to redact.
 * @returns {{title: string, body: string, fingerprint: string}} The title, the Markdown body and the fingerprint.
 */
function buildReport(notes, names) {
    const clean = (text) => scrubText(text, names);
    const first = notes[0];
    const stated = (note) =>
        [
            note.engineFile ? `file ${note.engineFile}` : '',
            note.code ? `code ${note.code}` : '',
        ]
            .filter(Boolean)
            .join(', ');
    const asked = notes.some((note) => note.from === 'person');
    const written = asked
        ? "_Written by the agent from the person's request._"
        : '_Written by the agent._';
    const observed = '_Observed by the engine._';
    const expected = notes
        .flatMap((note) => [
            note.expected && `- Expected: ${clean(note.expected)}`,
            note.suggestion && `- Suggestion: ${clean(note.suggestion)}`,
        ])
        .filter(Boolean);
    const print = feedback.fingerprint(first);
    const parts = [
        [
            'Summary',
            written,
            notes.map(
                (note) => `- ${clean(note.summary)}${stated(note) ? ` (${stated(note)})` : ''}`,
            ),
        ],
        [
            'What happened',
            written,
            notes.map(
                (note) => `- Tried: ${clean(note.tried)}\n  Happened: ${clean(note.happened)}`,
            ),
        ],
        ...(expected.length > 0
            ? [
                  [
                      'Expected / suggestion',
                      written,
                      expected,
                  ],
              ]
            : []),
        [
            'Impact',
            written,
            [
                `- ${strongestImpact(notes)}`,
            ],
        ],
        [
            'Environment',
            observed,
            environmentLines(notes),
        ],
        [
            'Engine-observed context',
            observed,
            contextLines(notes),
        ],
        [
            'Report details',
            '_Added by the engine._',
            [
                `- Fingerprint: ${print}`,
                `- Report format: ${REPORT_FORMAT}`,
                `- This report was drafted by an AI agent ${asked ? 'at the request of the person using the engine' : 'from notes it recorded while working'}. It will be public on the engine's issue tracker; read it in full before it is sent.`,
            ],
        ],
    ];
    let body = parts
        .map(([title, label, lines]) => `## ${title}\n${label}\n\n${lines.join('\n')}`)
        .join('\n\n');
    if (body.length > REPORT_MAX)
        body = `${body.slice(0, REPORT_MAX)}\n\n[truncated: ${body.length - REPORT_MAX} characters omitted]`;
    return {
        title: `[agent-feedback] ${first.kind}: ${clean(first.summary)}`,
        body,
        fingerprint: print,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Destination and Link
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reads the engine's tracker address, defined once in the skill folder's own metadata:
 * the `repository` field of `scripts/package.json`. Nothing else may name another address.
 *
 * @returns {string|null} The repository address without a trailing `.git`, or null when it is absent or not a GitHub address.
 */
function readRepository() {
    try {
        const meta = JSON.parse(
            fs.readFileSync(path.join(engineRoot(), 'scripts', 'package.json'), 'utf8'),
        );
        const address = String(meta.repository || '').replace(/\.git$/, '');
        return /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(address) ? address : null;
    } catch {
        return null;
    }
}

/**
 * @param {string} title - The report title.
 * @param {string} body - The report body.
 * @returns {string|null} A prefilled new-issue link carrying only the title and the body, or null when it would be too long to work (the text path remains).
 */
function buildLink(title, body) {
    const repository = readRepository();
    if (!repository) return null;
    const link = `${repository}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
    return link.length <= LINK_MAX ? link : null;
}

// ───────────────────────────────────────────────────────────────────────────
// Drafts
// ───────────────────────────────────────────────────────────────────────────

/**
 * Renders a draft for the person: the complete report text, then the link when there is one.
 *
 * @param {Object} draft - A draft of the store.
 * @returns {string} The text to print.
 */
function renderDraft(draft) {
    const link = draft.link
        ? `Link (opens a prefilled new-issue page; nothing is sent until you submit it there): ${draft.link}`
        : 'Link: not available, the report is too long for one — use the text.';
    return [
        `[feedback] Draft ${draft.id} — fingerprint ${draft.fingerprint}, ${draft.noteIds.length} note${draft.noteIds.length === 1 ? '' : 's'}. This is the complete report; it will be public if it is submitted.`,
        '',
        `Title: ${draft.title}`,
        '',
        '~~~~markdown',
        draft.body,
        '~~~~',
        '',
        link,
    ].join('\n');
}

/**
 * Adds the draft of one problem to the store and marks its notes as drafted.
 *
 * @param {{nextDraftId: number, drafts: Object[]}} store - The loaded store.
 * @param {Object[]} group - The notes of one problem (one fingerprint).
 * @param {string[]} names - Names to redact.
 * @returns {Object} The draft, printed in full by the caller and so marked shown.
 */
function addDraft(store, group, names) {
    const report = buildReport(group, names);
    const now = new Date().toISOString();
    const draft = {
        id: `d${store.nextDraftId}`,
        fingerprint: report.fingerprint,
        noteIds: group.map((note) => note.id),
        title: report.title,
        body: report.body,
        link: buildLink(report.title, report.body),
        createdAt: now,
        shownAt: now,
        offeredAt: null,
    };
    store.nextDraftId += 1;
    store.drafts.push(draft);
    for (const note of group) note.draftId = draft.id;
    return draft;
}

/**
 * Turns the pending notes into drafts: one per problem. A note already in a draft is left in it.
 *
 * @param {string} [noteId] - Draft only the problem of this note.
 * @param {string} [root] - Project root.
 * @returns {{drafts: Object[], message: string|null}} The drafts created (each marked shown, as it is printed in full) and a message when none could be.
 */
function createDrafts(noteId, root) {
    const store = feedback.loadStore(root);
    let pending = store.notes.filter((note) => !note.draftId);
    if (noteId) {
        const wanted = pending.find((note) => note.id === noteId);
        if (!wanted)
            return {
                drafts: [],
                message: `No pending note ${noteId}.`,
            };
        const key = feedback.fingerprint(wanted);
        pending = pending.filter((note) => feedback.fingerprint(note) === key);
    }
    if (pending.length === 0)
        return {
            drafts: [],
            message: 'No pending notes to draft.',
        };

    const names = projectNames(root);
    const drafts = [];
    let message = null;
    for (const group of groupNotes(pending).values()) {
        if (store.drafts.length >= feedback.LIMITS.drafts) {
            message = `The store holds ${feedback.LIMITS.drafts} drafts, the limit; deliver or discard one first.`;
            break;
        }
        drafts.push(addDraft(store, group, names));
    }
    if (drafts.length > 0) feedback.saveStore(store, root);
    return {
        drafts,
        message,
    };
}

/**
 * Prints an existing draft again and marks it shown.
 *
 * @param {string} id - A draft identifier (`d1`).
 * @param {string} [root] - Project root.
 * @returns {{draft: Object|null, message: string|null}} The draft, or the reason there is none.
 */
function showDraft(id, root) {
    const store = feedback.loadStore(root);
    const draft = store.drafts.find((entry) => entry.id === id);
    if (!draft)
        return {
            draft: null,
            message: `No draft ${id || '(none given)'}.`,
        };
    draft.shownAt = new Date().toISOString();
    feedback.saveStore(store, root);
    return {
        draft,
        message: null,
    };
}

/**
 * Closes a draft: the draft and the notes it holds leave the store, because they are delivered
 * (kept as text, submitted) or discarded, and the answer is remembered for their matter.
 *
 * @param {string} id - A draft identifier.
 * @param {string} answer - What the person chose: `submitted`, `kept as text` or `discarded`.
 * @param {string} [root] - Project root.
 * @returns {{closed: boolean, draft: Object|null}} Whether it was closed, and the draft as it was.
 */
function closeDraft(id, answer, root) {
    const store = feedback.loadStore(root);
    const index = store.drafts.findIndex((entry) => entry.id === id);
    if (index === -1)
        return {
            closed: false,
            draft: null,
        };
    const [draft] = store.drafts.splice(index, 1);
    feedback.rememberAnswer(
        store,
        store.notes.filter((note) => note.draftId === id),
        answer,
    );
    store.notes = store.notes.filter((note) => note.draftId !== id);
    const { saved } = feedback.saveStore(store, root);
    return {
        closed: saved,
        draft,
    };
}

module.exports = {
    SECTIONS,
    REPORT_MAX,
    LINK_MAX,
    scrubText,
    projectNames,
    groupNotes,
    buildReport,
    buildLink,
    readRepository,
    renderDraft,
    createDrafts,
    showDraft,
    closeDraft,
};
