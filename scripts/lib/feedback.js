'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { COMMANDS } = require('./commands');
const { read: readFindings } = require('./diagnostics');
const { timeInName } = require('./project-version');
const { readSettings } = require('./settings');
const {
    engineRoot,
    executorHint,
    hasEngineWriteTooling,
    mkdirSafe,
    resolveProjectRoot,
    statePath,
    writeFileSafe,
    patiently,
    readTextIfPresent,
} = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// FEEDBACK NOTES (Engine Feedback Channel)
// ═══════════════════════════════════════════════════════════════════════════
//
// What an agent learns about the engine while it works — a bug, a missing
// capability, an improvement, misleading documentation — is kept as a note in
// the project's local runtime state until it is drafted and delivered or
// discarded. A note outlives the session and any compaction; draining the
// diagnostics digest removes none. Nothing here contacts a remote
// service, and nothing here can fail a workflow: the callers catch
// every fault and report it as one line.

/** The closed set of note kinds. */
const KINDS = Object.freeze([
    'bug',
    'missing-capability',
    'improvement',
    'docs',
]);

/** The impact an author may state (the report's Impact section). */
const IMPACTS = Object.freeze([
    'blocked',
    'workaround',
    'minor',
]);

/** The commands a note may name as the workflow it was recorded in: every command of the router, and the graph mode of `analyze`. */
const WORKFLOWS = Object.freeze([
    'spec',
    'plan',
    'task',
    'run',
    'goal',
    'resume',
    'fix',
    'simulate',
    'review',
    'measure',
    'guard',
    'ship',
    'docs',
    'analyze',
    'graph',
    'rule',
    'status',
    'sync',
    'update',
    'help',
]);

/** Who a note's text comes from: the agent that met the problem, or the person who asked for the report. The default is the first. */
const ORIGINS = Object.freeze([
    'agent',
    'person',
]);

/** The channel settings. The default is the first. */
const CHANNELS = Object.freeze([
    'full',
    'draft',
    'off',
]);

/**
 * The fixed bounds of the channel. A text over its limit is rejected and the
 * limit is named; the store as a whole gives way oldest evidence first.
 */
const LIMITS = Object.freeze({
    summary: 120,
    tried: 600,
    happened: 1200,
    expected: 600,
    suggestion: 600,
    engineFile: 200,
    code: 60,
    notes: 40,
    drafts: 20,
    answered: 50,
    storeBytes: 65536,
});

/** The most finding codes kept as evidence on one note. */
const MAX_EVIDENCE_CODES = 10;

const STORE_VERSION = 1;
const STORE_FILE = 'feedback.json';
const CODE_PATTERN = /^[A-Z][A-Z0-9_]*$/;
const ENGINE_FILE_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_./-]*$/;

// ───────────────────────────────────────────────────────────────────────────
// Channel Setting
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reads the channel setting (`feedback.channel`). A value that is not a channel, or a settings
 * file that cannot be read, gives `draft` and a warning: it never widens the channel.
 *
 * @param {string} [root] - Project root (default: found from the working directory).
 * @returns {{channel: string, warning: string|null}} The effective channel.
 */
function readChannel(root) {
    const held = readSettings(root || resolveProjectRoot());
    const wrong = held.invalid.find((problem) => problem.key === 'feedback.channel');
    if (!wrong && !held.broken)
        return {
            channel: /** @type {string} */ (held.values['feedback.channel'].value),
            warning: null,
        };
    return {
        channel: 'draft',
        warning: `${wrong ? `feedback.channel '${String(wrong.found).slice(0, 40)}' is not one of ${CHANNELS.join(', ')}` : 'the settings file is not valid JSON'}; the channel is 'draft' (text and link only).`,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Store
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} [root] - Project root.
 * @returns {string} Absolute path of the notes store, under the state folder's runtime cache.
 */
function storePath(root) {
    return statePath(root || resolveProjectRoot(), '.cache', STORE_FILE);
}

/** @returns {{version: number, nextId: number, nextDraftId: number, notes: Object[], drafts: Object[], answered: Object[]}} An empty store. */
function emptyStore() {
    return {
        version: STORE_VERSION,
        nextId: 1,
        nextDraftId: 1,
        notes: [],
        drafts: [],
        answered: [],
    };
}

/**
 * Loads the store. An absent file is an empty store; one whose content is damaged is set aside as
 * `feedback.json.corrupt-{time}` (so neither a later write nor a later copy can erase what could be
 * recovered) and reported once. A store written before the answered matters were kept has none of them.
 *
 * @param {string} [root] - Project root.
 * @returns {{version: number, nextId: number, nextDraftId: number, notes: Object[], drafts: Object[], answered: Object[]}}
 * @throws {Error} When the store is there and the system does not let it be read, or it is damaged
 *   and cannot be set aside, so that no empty store is written over what it holds.
 */
function loadStore(root) {
    const file = storePath(root);
    const text = readTextIfPresent(file);
    if (text === null) return emptyStore();
    try {
        const data = JSON.parse(text);
        if (!data || !Array.isArray(data.notes)) throw new Error('not a notes store');
        return {
            version: STORE_VERSION,
            nextId:
                Number.isInteger(data.nextId) && data.nextId > 0
                    ? data.nextId
                    : data.notes.length + 1,
            nextDraftId:
                Number.isInteger(data.nextDraftId) && data.nextDraftId > 0 ? data.nextDraftId : 1,
            notes: data.notes,
            drafts: Array.isArray(data.drafts) ? data.drafts : [],
            answered: Array.isArray(data.answered) ? data.answered : [],
        };
    } catch (e) {
        const copy = `${STORE_FILE}.corrupt-${timeInName()}`;
        try {
            patiently(() => fs.renameSync(file, path.join(path.dirname(file), copy)));
        } catch (held) {
            throw new Error(
                `the notes store cannot be parsed (${e.message}) nor set aside as ${copy} (${held.message})`,
            );
        }
        console.warn(
            `[feedback] The notes store could not be read (${e.message}); it was set aside as ${copy}.`,
        );
        return emptyStore();
    }
}

/**
 * Writes the store. When it exceeds its byte bound the evidence of the oldest notes gives way
 * first, one note at a time; a store still over the bound is refused.
 *
 * @param {{version: number, nextId: number, notes: Object[], drafts: Object[], answered: Object[]}} store - The store.
 * @param {string} [root] - Project root.
 * @returns {{saved: boolean, trimmed: number}} Whether it was written (false under a dry run) and how many notes lost their evidence.
 * @throws {Error} When the store is over its bound with no evidence left to drop.
 */
function saveStore(store, root) {
    let trimmed = 0;
    let json = JSON.stringify(store);
    for (const note of store.notes) {
        if (Buffer.byteLength(json) <= LIMITS.storeBytes) break;
        if (note.evidence) {
            note.evidence = null;
            trimmed++;
            json = JSON.stringify(store);
        }
    }
    if (Buffer.byteLength(json) > LIMITS.storeBytes) {
        throw new Error(
            `the notes store would exceed ${LIMITS.storeBytes} bytes; discard a note first.`,
        );
    }
    const file = storePath(root);
    mkdirSafe(path.dirname(file));
    const tmp = `${file}.tmp`;
    const wrote = writeFileSafe(tmp, `${JSON.stringify(store, null, 2)}\n`);
    if (wrote) patiently(() => fs.renameSync(tmp, file));
    return {
        saved: wrote,
        trimmed,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Validation
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} name - A field name.
 * @param {string|undefined} value - Its value.
 * @param {number} limit - Its character limit.
 * @returns {string|null} A rejection naming the limit, or null when the value fits.
 */
function overLimit(name, value, limit) {
    return value !== undefined && value.length > limit
        ? `${name} is ${value.length} characters; the limit is ${limit}.`
        : null;
}

/**
 * Checks a note against the closed kinds, the required fields and the limits.
 *
 * @param {Object<string, string|undefined>} fields - The note as the caller gave it.
 * @returns {{ok: true, note: Object}|{ok: false, error: string}} The cleaned note, or the first rejection.
 */
function validateNote(fields) {
    const kindError = validateKind(fields);
    if (kindError) return invalidNote(kindError);
    const requiredError = validateRequiredFields(fields);
    if (requiredError) return invalidNote(requiredError);

    const note = createNote(fields);
    const limitError = firstNoteLimitError(note);
    if (limitError) return invalidNote(limitError);

    const metadataError = applyNoteMetadata(fields, note);
    if (metadataError) return invalidNote(metadataError);
    return {
        ok: true,
        note,
    };
}

/**
 * @param {Object<string, string|undefined>} fields
 * @returns {string|null}
 */
function validateKind(fields) {
    return KINDS.includes(fields.kind) ? null : `kind must be one of ${KINDS.join(', ')}.`;
}

/**
 * @param {Object<string, string|undefined>} fields
 * @returns {string|null}
 */
function validateRequiredFields(fields) {
    for (const required of [
        'summary',
        'tried',
        'happened',
    ]) {
        if (!fields[required] || !String(fields[required]).trim()) {
            return `${required} is required: a note states what was tried and what happened.`;
        }
    }
    return null;
}

/**
 * @param {Object<string, string|undefined>} fields
 * @returns {Object<string, string|undefined>}
 */
function createNote(fields) {
    const note = {
        kind: fields.kind,
        summary: String(fields.summary).trim(),
        tried: String(fields.tried).trim(),
        happened: String(fields.happened).trim(),
    };
    for (const optional of [
        'expected',
        'suggestion',
    ]) {
        if (fields[optional]) note[optional] = String(fields[optional]).trim();
    }
    return note;
}

/**
 * @param {Object<string, string|undefined>} note
 * @returns {string|null}
 */
function firstNoteLimitError(note) {
    const limits = [
        overLimit('summary', note.summary, LIMITS.summary),
        overLimit('tried', note.tried, LIMITS.tried),
        overLimit('happened', note.happened, LIMITS.happened),
        overLimit('expected', note.expected, LIMITS.expected),
        overLimit('suggestion', note.suggestion, LIMITS.suggestion),
    ].filter(Boolean);
    return limits.length > 0 ? limits[0] : null;
}

/**
 * The optional fields whose value comes from a closed list, each with its list.
 *
 * @type {ReadonlyArray<readonly [string, ReadonlyArray<string>]>}
 */
const CLOSED_FIELDS = Object.freeze([
    [
        'from',
        ORIGINS,
    ],
    [
        'impact',
        IMPACTS,
    ],
    [
        'workflow',
        WORKFLOWS,
    ],
]);

/**
 * Copies the closed-list fields that are given onto the note.
 *
 * @param {Object<string, string|undefined>} fields - The note as the caller gave it.
 * @param {Object<string, string|undefined>} note - The note being built.
 * @returns {string|null} A rejection naming the list, or null when every given value is in its list.
 */
function applyClosedFields(fields, note) {
    for (const [name, values] of CLOSED_FIELDS) {
        const value = fields[name];
        if (!value) continue;
        if (!values.includes(value)) return `${name} must be one of ${values.join(', ')}.`;
        note[name] = value;
    }
    return null;
}

/**
 * @param {Object<string, string|undefined>} fields - The note as the caller gave it.
 * @param {Object<string, string|undefined>} note - The note being built.
 * @returns {string|null} A rejection of the finding code, or null.
 */
function applyCode(fields, note) {
    if (!fields.code) return null;
    if (!CODE_PATTERN.test(fields.code) || fields.code.length > LIMITS.code) {
        return `code must be UPPER_SNAKE_CASE, at most ${LIMITS.code} characters.`;
    }
    note.code = fields.code;
    return null;
}

/**
 * @param {Object<string, string|undefined>} fields - The note as the caller gave it.
 * @param {Object<string, string|undefined>} note - The note being built.
 * @returns {string|null} A rejection of the engine file, or null.
 */
function applyEngineFile(fields, note) {
    if (!fields.engineFile) return null;
    const file = String(fields.engineFile).replace(/\\/g, '/');
    const outside =
        path.isAbsolute(file) || /^[A-Za-z]:/.test(file) || file.split('/').includes('..');
    if (outside || !ENGINE_FILE_PATTERN.test(file) || file.length > LIMITS.engineFile) {
        return `engine-file must be a path inside the skill folder (no absolute path, no '..'), at most ${LIMITS.engineFile} characters.`;
    }
    note.engineFile = file;
    return null;
}

/**
 * @param {Object<string, string|undefined>} fields - The note as the caller gave it.
 * @param {Object<string, string|undefined>} note - The note being built.
 * @returns {string|null} The first rejection of an optional field, or null.
 */
function applyNoteMetadata(fields, note) {
    return (
        applyClosedFields(fields, note) || applyCode(fields, note) || applyEngineFile(fields, note)
    );
}

/**
 * @param {string} error
 * @returns {{ok: false, error: string}}
 */
function invalidNote(error) {
    return {
        ok: false,
        error,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Evidence (what the engine observed)
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string} The host the agent runs in, as far as its environment says; `unknown` otherwise.
 */
function detectHost(env = process.env) {
    if (env.CLAUDECODE) return 'claude-code';
    if (env.GEMINI_CLI) return 'gemini-cli';
    if (env.CODEX_HOME || env.CODEX_SANDBOX) return 'codex';
    if (env.QWEN_CODE) return 'qwen-code';
    return 'unknown';
}

/**
 * Collects the context the engine itself observes: its version, the finding codes recorded in
 * the diagnostics sink, the operating system, the runtime and the host. A failing script is
 * named only when it is a command of the executor, and its exit status only as an integer.
 *
 * @param {{script?: string, exitStatus?: string}} [observed] - What the caller saw fail.
 * @returns {Object} The evidence block of a note.
 */
function collectEvidence(observed = {}) {
    let engineVersion = 'unknown';
    try {
        engineVersion =
            fs.readFileSync(path.join(engineRoot(), '.version'), 'utf8').trim() || 'unknown';
    } catch {
        /* an unreadable version is reported as unknown */
    }
    const codes = [];
    for (const finding of readFindings()) {
        if (finding && typeof finding.code === 'string' && !codes.includes(finding.code))
            codes.push(finding.code);
        if (codes.length >= MAX_EVIDENCE_CODES) break;
    }
    const evidence = {
        engineVersion,
        findingCodes: codes,
        os: `${process.platform} ${os.release()}`,
        runtime: process.version,
        host: detectHost(),
    };
    if (observed.script && Object.hasOwn(COMMANDS, observed.script))
        evidence.failingScript = observed.script;
    if (observed.exitStatus !== undefined && /^\d{1,3}$/.test(String(observed.exitStatus)))
        evidence.exitStatus = Number(observed.exitStatus);
    return evidence;
}

// ───────────────────────────────────────────────────────────────────────────
// Matters (Fingerprint, Answered, Held)
// ───────────────────────────────────────────────────────────────────────────

/**
 * The fingerprint of a note's problem: derived from the facts that stay put — kind, engine
 * file, finding code and workflow — never from wording. A note that states none of the three
 * facts has no problem to be recognized by and stands alone.
 *
 * @param {Object} note - A pending note.
 * @returns {string} Twelve hexadecimal characters.
 */
function fingerprint(note) {
    const facts = [
        note.kind,
        note.engineFile || '',
        note.code || '',
        note.workflow || '',
    ];
    if (!facts[1] && !facts[2] && !facts[3]) facts.push(note.id);
    return crypto
        .createHash('sha256')
        .update(facts.join('|').toLowerCase())
        .digest('hex')
        .slice(0, 12);
}

/**
 * Remembers that the person has answered a matter, the latest {@link LIMITS}.answered of them. The
 * notes are of one matter; one without a code names no matter to recognize again and leaves no entry.
 *
 * @param {{answered: Object[]}} store - The loaded store, changed in place.
 * @param {Object[]} notes - The notes of the matter, as they leave the store.
 * @param {string} answer - What the person chose: `submitted`, `kept as text` or `discarded`.
 * @returns {void}
 */
function rememberAnswer(store, notes, answer) {
    const named = notes.find((note) => note.code);
    if (!named) return;
    const print = fingerprint(named);
    store.answered = [
        ...store.answered.filter((entry) => entry.fingerprint !== print),
        {
            fingerprint: print,
            kind: named.kind,
            code: named.code,
            summary: named.summary,
            answer,
            answeredAt: new Date().toISOString(),
        },
    ].slice(-LIMITS.answered);
}

/**
 * Says why a note the agent records on its own is not taken: its matter was answered, or a pending
 * note or a draft holds it. What the person asks for and a note without a code are always taken.
 *
 * @param {{notes: Object[], answered: Object[]}} store - The loaded store.
 * @param {Object} note - The checked note.
 * @returns {string|null} The reason, one line, or null when the note is taken.
 */
function settledMatter(store, note) {
    if (!note.code || note.from === 'person') return null;
    const print = fingerprint(note);
    const held = store.notes.find((entry) => fingerprint(entry) === print);
    if (held)
        return `the matter ${note.code} is already held by ${held.draftId ? `draft ${held.draftId}` : `note ${held.id}`}.`;
    const answered = store.answered.find((entry) => entry.fingerprint === print);
    return answered
        ? `the matter ${note.code} was already answered (${answered.answer} on ${String(answered.answeredAt).slice(0, 10)}); it is not offered again.`
        : null;
}

// ───────────────────────────────────────────────────────────────────────────
// Actions
// ───────────────────────────────────────────────────────────────────────────

/**
 * Records one note: the channel is read first (`off` records nothing), the note is validated, a
 * matter already held or answered is not taken from the agent again, the engine's evidence is
 * attached and the store is written.
 *
 * @param {Object<string, string|undefined>} fields - The note's fields (kind, summary, tried, happened, …).
 * @param {{script?: string, exitStatus?: string}} [observed] - What the caller saw fail.
 * @param {string} [root] - Project root.
 * @returns {{recorded: boolean, id?: string, message: string}} The outcome, always a single line.
 */
function addNote(fields, observed = {}, root) {
    const { channel, warning } = readChannel(root);
    if (warning) console.warn(`[feedback] ${warning}`);
    if (channel === 'off')
        return {
            recorded: false,
            message: 'The feedback channel is off (feedback.channel); no note was recorded.',
        };

    const checked = validateNote(fields);
    if (!checked.ok)
        return {
            recorded: false,
            message: `Note rejected: ${checked.error}`,
        };

    const store = loadStore(root);
    const settled = settledMatter(store, checked.note);
    if (settled)
        return {
            recorded: false,
            message: `Note not recorded: ${settled}`,
        };
    if (store.notes.length >= LIMITS.notes) {
        return {
            recorded: false,
            message: `Note rejected: the store holds ${LIMITS.notes} notes, the limit; discard or deliver one first.`,
        };
    }
    const id = `n${store.nextId}`;
    store.nextId += 1;
    store.notes.push({
        id,
        ...checked.note,
        recordedAt: new Date().toISOString(),
        evidence: collectEvidence(observed),
    });
    const { saved, trimmed } = saveStore(store, root);
    const trimNote =
        trimmed > 0
            ? ` The evidence of ${trimmed} older note${trimmed === 1 ? '' : 's'} was dropped to keep the store within its bound.`
            : '';
    return {
        recorded: saved,
        id,
        message: saved
            ? `Recorded ${checked.note.kind} note ${id}.${trimNote}`
            : `Note ${id} not written (dry run).`,
    };
}

/**
 * @param {string} [root] - Project root.
 * @returns {Object[]} The notes still held, oldest first.
 */
function listNotes(root) {
    return loadStore(root).notes;
}

/**
 * Renders the held notes as short lines: the identifier, the kind and the summary.
 *
 * @param {Object[]} notes - Notes as {@link listNotes} returns them.
 * @returns {string} A listing, or one line saying there is nothing.
 */
function formatNotes(notes) {
    if (notes.length === 0) return 'No feedback notes are pending.';
    return notes.map((note) => `${note.id}  ${note.kind}  ${note.summary}`).join('\n');
}

/**
 * Renders the matters the person has answered, the latest first, each with its code and its answer.
 *
 * @param {string} [root] - Project root.
 * @returns {string} One line per matter after a heading, or an empty string when there are none.
 */
function formatAnswered(root) {
    const { answered } = loadStore(root);
    if (answered.length === 0) return '';
    const lines = answered
        .map((entry) => `${entry.code}  ${entry.kind}  ${entry.answer}  ${entry.summary}`)
        .reverse();
    return `Answered matters (settled, not offered again):\n${lines.join('\n')}`;
}

/**
 * Renders the findings the diagnostics sink holds that no digest has shown yet, read without draining them.
 *
 * @returns {string} One line per finding after a heading, or an empty string when there are none.
 */
function formatOpenFindings() {
    const findings = readFindings().filter(
        (finding) => finding && typeof finding.code === 'string',
    );
    if (findings.length === 0) return '';
    const lines = findings.map(
        (finding) =>
            `${finding.severity || 'warning'}  ${finding.code}  ${String(finding.message || '').slice(0, 120)}`,
    );
    return `Open findings (no digest has shown them yet):\n${lines.join('\n')}`;
}

/**
 * Removes one note from the store. The person's discard is an answer and is remembered; in the
 * engine's own repository a note leaves the list because a repair recorded it, which is none.
 *
 * @param {string} id - A note identifier (`n3`).
 * @param {string} [root] - Project root.
 * @returns {{removed: boolean, message: string}} The outcome, one line.
 */
function discardNote(id, root) {
    const store = loadStore(root);
    const index = store.notes.findIndex((note) => note.id === id);
    if (index === -1)
        return {
            removed: false,
            message: `No note ${id || '(none given)'} is pending.`,
        };
    const [removed] = store.notes.splice(index, 1);
    if (removed.draftId) {
        const draft = store.drafts.find((entry) => entry.id === removed.draftId);
        if (draft) draft.noteIds = draft.noteIds.filter((noteId) => noteId !== id);
        store.drafts = store.drafts.filter((entry) => entry.noteIds.length > 0);
    }
    if (!hasEngineWriteTooling())
        rememberAnswer(
            store,
            [
                removed,
            ],
            'discarded',
        );
    const { saved } = saveStore(store, root);
    return {
        removed: saved,
        message: saved ? `Discarded note ${id}.` : `Note ${id} not removed (dry run).`,
    };
}

/**
 * @param {string} [root] - Project root.
 * @returns {number} How many notes wait, for the offer or the work queue; 0 when the channel is off.
 */
function pendingCount(root) {
    if (readChannel(root).channel === 'off') return 0;
    return loadStore(root).notes.length;
}

/**
 * Composes the block `finalize` prints for the notes still pending.
 *
 * Where the developer-repository predicate holds the notes are work items: they are listed as fix
 * candidates and nothing is drafted or offered for submission. Elsewhere each draft is offered
 * once — the first listing offers it and records that it was offered; a later listing names it
 * as already offered and does not ask again. The channel `off` prints nothing.
 *
 * @param {{developer: boolean, dryRun?: boolean, root?: string}} options - `developer` is the developer-repository predicate; a dry run records nothing.
 * @returns {string|null} The block, or null when there is nothing to say.
 */
function pendingBlock({ developer, dryRun = false, root }) {
    const { channel } = readChannel(root);
    if (channel === 'off') return null;
    const store = loadStore(root);
    if (store.notes.length === 0) return null;
    const line = (note) => `- ${note.id}  ${note.kind}  ${note.summary}`;
    const plural = (count) => `${count} note${count === 1 ? '' : 's'}`;

    if (developer) {
        return [
            '### Feedback notes — fix candidates',
            '',
            `${plural(store.notes.length)} recorded about the engine are work items in this repository, not reports: nothing is drafted or offered for submission.`,
            ...store.notes.map(line),
        ].join('\n');
    }

    const fresh = store.notes.filter((note) => !note.offeredAt && !note.draftId);
    const freshDrafts = store.drafts.filter((draft) => !draft.offeredAt);
    // Each list puts its own blank line in front of itself, so the heading ends with none.
    const lines = [
        '### Feedback notes',
    ];
    if (fresh.length + freshDrafts.length > 0) {
        const answers =
            channel === 'draft'
                ? 'keep as text, or discard (the channel is draft: the agent cannot publish)'
                : 'submit, keep as text, or discard';
        lines.push(
            '',
            `${plural(store.notes.length)} pending. Offer each draft once: run \`${executorHint()} feedback draft\`, show the person the complete report it prints and ask: ${answers}.`,
            ...fresh.map(line),
            ...freshDrafts.map(
                (draft) =>
                    `- ${draft.id}  draft of ${plural(draft.noteIds.length)}  ${draft.title}`,
            ),
        );
    }
    const offered = store.notes.filter((note) => note.offeredAt && !note.draftId);
    const offeredDrafts = store.drafts.filter((draft) => draft.offeredAt);
    if (offered.length + offeredDrafts.length > 0) {
        lines.push(
            '',
            'Offered before and not answered (listed again, not asked again):',
            ...offered.map(line),
            ...offeredDrafts.map(
                (draft) =>
                    `- ${draft.id}  draft of ${plural(draft.noteIds.length)}  ${draft.title}`,
            ),
        );
    }
    if (!dryRun && (fresh.length > 0 || freshDrafts.length > 0)) {
        const now = new Date().toISOString();
        for (const note of fresh) note.offeredAt = now;
        for (const draft of freshDrafts) draft.offeredAt = now;
        saveStore(store, root);
    }
    return lines.join('\n');
}

module.exports = {
    detectHost,
    KINDS,
    IMPACTS,
    WORKFLOWS,
    ORIGINS,
    CHANNELS,
    LIMITS,
    readChannel,
    storePath,
    loadStore,
    saveStore,
    validateNote,
    collectEvidence,
    fingerprint,
    rememberAnswer,
    addNote,
    listNotes,
    formatNotes,
    formatAnswered,
    formatOpenFindings,
    discardNote,
    pendingCount,
    pendingBlock,
};
