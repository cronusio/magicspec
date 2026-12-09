#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { mkdirSafe, appendFileSafe, resolveProjectRoot, statePath } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// DIAGNOSTICS COLLECTOR (Engine Findings Sink)
// ═══════════════════════════════════════════════════════════════════════════
//
// Implements DG-1..DG-9: every non-fatal finding an
// engine script produces is recorded here, in addition to whatever it prints
// at the point of occurrence. `CONSTITUTION.md` §3 binds the agent to relay
// finalize's **stdout** verbatim; every `console.warn`/`console.error` in the
// engine writes to stderr, so a finding recorded only there is unreachable by
// that contract. finalize.js drains this sink and renders one digest instead.

// Resolved when the module loads, before any argument is parsed, and never allowed to
// throw: a finding that cannot be recorded must not become a second failure.
const projectRoot = (() => {
    try {
        return resolveProjectRoot();
    } catch {
        return process.cwd();
    }
})();
const sinkPath = statePath(projectRoot, '.cache', 'diagnostics.jsonl');

const SEVERITIES = new Set([
    'error',
    'warning',
    'fix',
]);
const SEVERITY_RANK = {
    error: 0,
    warning: 1,
    fix: 2,
};
const SEVERITY_GLYPH = {
    error: '❌',
    warning: '⚠️',
    fix: '🔧',
};

/** Sink retention ceiling (DG-4.5 / §4.5) — independent of the render cap below. */
const MAX_SINK_ENTRIES = 200;
const OVERFLOW_CODE = 'DIAGNOSTICS_SINK_OVERFLOW';

/** Render cap (DG-4), matching finalize.js's existing MAX_LISTED_FILES convention. */
const MAX_RENDERED_FINDINGS = 15;

/** DG-10: same path-traversal guard executor.js applies to a user-supplied script name — `recheck.script` reaches a spawn too. */
const SCRIPT_NAME_RE = /^[a-z][a-z0-9-]*$/;

/**
 * DG-10: a recheck may name only a read-only checker. A finding is read back from a file in the
 * project, so `recheck.script` is data: a name that merely exists beside this file would let a
 * planted finding run `remove`, `migrate` or `init`. The only script production code records is
 * `check-prerequisites`; the set is exported so a harness can admit a fixture of its own.
 */
const RECHECK_SCRIPTS = new Set([
    'check-prerequisites',
]);

/**
 * DG-10: a recheck may set only the engine's own variables, by exact name. A finding is read back
 * from a file in the project; it is data, not a place to put `NODE_OPTIONS`, `PATH`, `MAGIC_ROOT`
 * or a loader that a spawned `node` would obey. The only key production code records is
 * `MAGIC_WORKSPACE_DIR`.
 */
const RECHECK_ENV_KEYS = new Set([
    'MAGIC_WORKSPACE_DIR',
]);

/** A finding recorded before 4.0 names the workspace folder by the variable's former name. */
const RENAMED_RECHECK_KEYS = new Map([
    [
        'MAGIC_DESIGN_DIR',
        'MAGIC_WORKSPACE_DIR',
    ],
]);

/**
 * @param {string} key - Variable name.
 * @param {string} value - Proposed value.
 * @returns {boolean} False for a state-folder path that is absolute or climbs out of the project.
 */
function isSafeRecheckValue(key, value) {
    if (key !== 'MAGIC_WORKSPACE_DIR') return true;
    const posix = value.replace(/\\/g, '/');
    return !path.isAbsolute(value) && !/^[A-Za-z]:/.test(posix) && !posix.split('/').includes('..');
}

/**
 * Keeps the entries of a recheck environment the engine would set itself.
 *
 * @param {unknown} env - The environment as recorded or as read back.
 * @returns {Object<string,string>} Allowed keys with string values, nothing else.
 */
function safeRecheckEnv(env) {
    const out = {};
    if (!env || typeof env !== 'object') return out;
    for (const [recorded, value] of Object.entries(env)) {
        const key = RENAMED_RECHECK_KEYS.get(recorded) || recorded;
        if (
            RECHECK_ENV_KEYS.has(key) &&
            typeof value === 'string' &&
            value.length <= 4096 &&
            !value.includes('\0') &&
            isSafeRecheckValue(key, value)
        ) {
            out[key] = value;
        }
    }
    return out;
}

/** The form of a finding's code: capital letters, digits and underscores, beginning with a letter. */
const CODE_RE = /^[A-Z][A-Z0-9_]*$/;

/** The longest message a finding keeps; a longer one is cut and ends with an ellipsis. */
const MESSAGE_MAX_CHARS = 500;

/** DG-10: upper bound on one recheck spawn — a hung check must not hang the digest it is trying to render. */
const RECHECK_TIMEOUT_MS = 5000;

// ───────────────────────────────────────────────────────────────────────────
// Validation
// ───────────────────────────────────────────────────────────────────────────

/**
 * Keeps a message to its longest form.
 *
 * @param {string} message - A message on one line.
 * @returns {string} The message, cut with an ellipsis when it passes the limit.
 */
function cutMessage(message) {
    return message.length > MESSAGE_MAX_CHARS
        ? `${message.slice(0, MESSAGE_MAX_CHARS - 1)}…`
        : message;
}

/**
 * Why a finding cannot be recorded, or null when its required fields hold.
 *
 * @param {any} finding
 * @returns {string|null}
 */
function refusalOf(finding) {
    if (!finding || typeof finding !== 'object') return 'finding must be an object';
    const { severity, source, code, message } = finding;
    if (!SEVERITIES.has(severity)) return `invalid severity '${severity}'`;
    if (!source || typeof source !== 'string') return 'missing source';
    if (!code || typeof code !== 'string') return 'missing code';
    if (!CODE_RE.test(code.trim()))
        return `code '${code.slice(0, 40)}' is not capital letters, digits and underscores beginning with a letter`;
    if (!message || typeof message !== 'string') return 'missing message';
    return null;
}

/**
 * Validates and normalizes a finding per DG-2/DG-3. Total and silent-by-
 * degradation: a malformed finding must never become a second defect, so
 * callers never see a thrown error here — only a boolean via {@link record}.
 *
 * @param {Object} finding
 * @returns {{ok: true, value: Object}|{ok: false, reason: string}}
 */
function normalize(finding) {
    const reason = refusalOf(finding);
    if (reason)
        return {
            ok: false,
            reason,
        };
    const { severity, source, code, message, locus, remedy, recheck } = finding;

    // A finding is one JSONL line — an embedded newline would corrupt the
    // format the sink's append-safety and bounded-corruption guarantees rest on.
    const oneLine = (s) =>
        String(s)
            .replace(/[\r\n]+/g, ' ')
            .trim();

    const value = {
        ts: new Date().toISOString(),
        severity,
        source: oneLine(source),
        code: oneLine(code),
        message: cutMessage(oneLine(message)),
    };
    if (locus) value.locus = oneLine(locus);
    if (remedy) value.remedy = oneLine(remedy);
    // DG-10: a malformed recheck degrades to no revalidation for this finding
    // (rendered as recorded, same as before DG-10 existed) rather than
    // rejecting the finding outright — a construction bug in optional
    // metadata must not cost the finding itself its visibility.
    if (recheck && typeof recheck === 'object' && typeof recheck.script === 'string') {
        value.recheck = {
            script: oneLine(recheck.script),
            args: Array.isArray(recheck.args) ? recheck.args.map(String) : [],
            env: safeRecheckEnv(recheck.env),
        };
    }
    return {
        ok: true,
        value,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Sink I/O
// ───────────────────────────────────────────────────────────────────────────

/**
 * @returns {string[]} Raw non-empty lines of the sink, or `[]` if absent.
 */
function readSinkLines() {
    if (!fs.existsSync(sinkPath)) return [];
    return fs
        .readFileSync(sinkPath, 'utf8')
        .split(/\r?\n/)
        .filter((l) => l.trim() !== '');
}

/**
 * Records one finding to the sink, alongside — never instead of — whatever
 * the caller already prints at the point of occurrence (DG-1). Honors
 * MAGIC_DRY_RUN via the shared `appendFileSafe`/`mkdirSafe` helpers, matching
 * every other mutation in the engine. Never throws (DG-9): a malformed
 * finding, an unwritable sink, or a full sink degrade to a warning and a
 * `false` return rather than propagating.
 *
 * Self-reference guard (DG-10): when `MAGIC_DIAGNOSTICS_SUPPRESS` is set,
 * returns `false` immediately without touching the sink. `revalidate()`
 * spawns a recheck under this flag so the recheck's own findings — which
 * would otherwise describe the very condition already being asked about —
 * are never recorded back into the sink revalidation is reading from.
 *
 * @param {{severity: 'error'|'warning'|'fix', source: string, code: string,
 *   message: string, locus?: string, remedy?: string}} finding
 * @returns {boolean} True when the entry physically reached the sink.
 */
function record(finding) {
    if (process.env.MAGIC_DIAGNOSTICS_SUPPRESS) return false;
    try {
        const result = normalize(finding);
        if (!result.ok) {
            console.warn(`[diagnostics] Dropped malformed finding: ${result.reason}`);
            return false;
        }

        mkdirSafe(path.dirname(sinkPath));
        const lines = readSinkLines();

        if (lines.length >= MAX_SINK_ENTRIES) {
            // One overflow marker, not one per subsequent record() call — the
            // marker's own presence is the last line once the cap holds, so a
            // repeat check is exactly "is the sink already saying this".
            const alreadyMarked =
                lines.length > 0 && lines[lines.length - 1].includes(OVERFLOW_CODE);
            if (!alreadyMarked) {
                const marker = normalize({
                    severity: 'warning',
                    source: 'diagnostics',
                    code: OVERFLOW_CODE,
                    message: `Sink reached ${MAX_SINK_ENTRIES} entries; further findings are suppressed until the next drain.`,
                }).value;
                appendFileSafe(sinkPath, JSON.stringify(marker) + '\n');
            }
            return false;
        }

        return appendFileSafe(sinkPath, JSON.stringify(result.value) + '\n');
    } catch (e) {
        console.warn(`[diagnostics] record() failed (non-blocking): ${e.message}`);
        return false;
    }
}

/**
 * Parses the sink and returns findings in append order, leaving the sink in
 * place. Unparseable lines are discarded silently so one truncated entry
 * costs only itself, not the rest of the file (DG-9 corollary). Never throws.
 *
 * @returns {Object[]}
 */
function read() {
    try {
        const findings = [];
        for (const line of readSinkLines()) {
            try {
                findings.push(JSON.parse(line));
            } catch {
                // Truncated/corrupt line — skip, keep draining the rest.
            }
        }
        return findings;
    } catch (e) {
        console.warn(`[diagnostics] read() failed (non-blocking): ${e.message}`);
        return [];
    }
}

/**
 * {@link read}s the sink, then clears it — the only consuming entry point.
 * Reserved to the mutating finalization path; a preview (`--dry-run`) must
 * call {@link read} instead, so a rehearsal never consumes what the real
 * invocation was to report (DG-4.1). Never throws.
 *
 * @returns {Object[]}
 */
function drain() {
    const findings = read();
    try {
        if (fs.existsSync(sinkPath)) fs.unlinkSync(sinkPath);
    } catch (e) {
        console.warn(`[diagnostics] drain() could not clear the sink (non-blocking): ${e.message}`);
    }
    return findings;
}

// ───────────────────────────────────────────────────────────────────────────
// Revalidation (DG-10)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Runs one recheck out-of-process and returns the set of finding codes it
 * still reports, or `null` on any failure — missing script, invalid name,
 * non-zero exit, timeout, or unparseable stdout — so the caller degrades to
 * rendering the finding as recorded (DG-9 extends: fail toward showing more,
 * never less). Spawns the L1 script directly, never through `executor.js`
 * (`executor.js` re-resolves
 * `MAGIC_WORKSPACE_DIR` from ambient `--workspace`/`workspace.json`, which can
 * diverge from the workspace `recheck.env` captured at record time). Forces
 * `MAGIC_DIAGNOSTICS_SUPPRESS=1` on the child so its own findings are never
 * recorded back into the sink revalidation is reading (DG-10 self-reference
 * guard). Never throws.
 *
 * @param {{script: string, args?: string[], env?: Object}} recheck
 * @returns {Set<string>|null}
 */
function runRecheck(recheck) {
    try {
        if (
            !recheck ||
            !SCRIPT_NAME_RE.test(recheck.script || '') ||
            !RECHECK_SCRIPTS.has(recheck.script)
        )
            return null;
        const scriptPath = path.join(__dirname, '..', `${recheck.script}.js`);
        if (!fs.existsSync(scriptPath)) return null;

        const args = Array.isArray(recheck.args) ? recheck.args.slice() : [];
        if (!args.includes('--json')) args.push('--json');
        const env = Object.assign({}, process.env, safeRecheckEnv(recheck.env), {
            MAGIC_DIAGNOSTICS_SUPPRESS: '1',
        });

        const stdout = execFileSync(
            process.execPath,
            [
                scriptPath,
                ...args,
            ],
            {
                cwd: projectRoot,
                env,
                encoding: 'utf8',
                timeout: RECHECK_TIMEOUT_MS,
            },
        );
        const parsed = JSON.parse(stdout);
        const warnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
        return new Set(warnings.map((w) => w.type));
    } catch {
        return null;
    }
}

/**
 * Groups recheck-bearing findings by their captured execution context.
 *
 * @param {Object[]} findings - Findings to partition.
 * @param {Object[]} passthrough - Findings without rechecks, extended in input order.
 * @returns {Map<string, {recheck: Object, items: Object[]}>} Findings grouped by recheck context.
 */
function groupRecheckFindings(findings, passthrough) {
    const groups = new Map();
    for (const finding of findings) {
        if (!finding?.recheck || typeof finding.recheck !== 'object') {
            passthrough.push(finding);
            continue;
        }
        const key = JSON.stringify({
            script: finding.recheck.script,
            args: finding.recheck.args || [],
            env: finding.recheck.env || {},
        });
        if (!groups.has(key)) {
            groups.set(key, {
                recheck: finding.recheck,
                items: [],
            });
        }
        groups.get(key).items.push(finding);
    }
    return groups;
}

/**
 * Adds the findings from one recheck group that still reproduce.
 *
 * @param {Object[]} survivors - Findings retained for the digest.
 * @param {Object} recheck - Shared recheck context.
 * @param {Object[]} items - Findings belonging to that context.
 * @returns {void}
 */
function appendRecheckedSurvivors(survivors, recheck, items) {
    const reproducedCodes = runRecheck(recheck);
    if (reproducedCodes === null) {
        survivors.push(...items); // Spawn/parse failure — fail open (DG-9).
        return;
    }
    for (const finding of items) {
        if (reproducedCodes.has(finding.code)) survivors.push(finding);
    }
}

/**
 * Reverifies findings that declare a `recheck` (DG-10) and drops any whose
 * condition no longer reproduces. A filter over its input, never a source of
 * new findings — a finding the recheck surfaces that was not already among
 * the input `code`s never enters the returned array. Findings with no
 * `recheck` pass through unchanged, in their original relative order;
 * survivors are appended after (order is not otherwise guaranteed — callers
 * feed the result into {@link dedupe} next, which is already order-tolerant).
 *
 * Groups recheck-bearing findings by signature (`script` + serialized `args`
 * + serialized `env`) so N findings sharing one recheck context spawn one
 * process, not N. Never throws.
 *
 * @param {Object[]} findings
 * @returns {Object[]}
 */
function revalidate(findings) {
    if (!Array.isArray(findings) || findings.length === 0) return findings;

    const passthrough = [];
    const groups = groupRecheckFindings(findings, passthrough);

    const survivors = passthrough;
    for (const group of groups.values()) {
        appendRecheckedSurvivors(survivors, group.recheck, group.items);
    }
    return survivors;
}

// ───────────────────────────────────────────────────────────────────────────
// Aggregation & Rendering
// ───────────────────────────────────────────────────────────────────────────

/**
 * Groups findings by `(severity, source, code)` — deliberately excluding
 * `message`, which carries per-occurrence instance detail (a line count, a
 * filename) that would otherwise defeat the collapse — and sorts by severity
 * (error → warning → fix), then source, then first-occurrence timestamp.
 * Tolerant of partially-malformed entries (e.g. a truncated drained line):
 * anything missing a grouping field is skipped rather than crashing the digest.
 *
 * @param {Object[]} findings
 * @returns {Array<Object & {count: number}>}
 */
function dedupe(findings) {
    if (!Array.isArray(findings) || findings.length === 0) return [];

    const groups = new Map();
    for (const f of findings) {
        if (!f || !SEVERITIES.has(f.severity) || !f.source || !f.code || !f.message) continue;
        const key = `${f.severity}\0${f.source}\0${f.code}`;
        const existing = groups.get(key);
        if (existing) {
            existing.count += 1;
        } else {
            groups.set(key, {
                ...f,
                count: 1,
            });
        }
    }

    return [
        ...groups.values(),
    ].sort((a, b) => {
        const rankDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
        if (rankDiff !== 0) return rankDiff;
        if (a.source !== b.source) return a.source < b.source ? -1 : 1;
        return (a.ts || '') < (b.ts || '') ? -1 : 1;
    });
}

/**
 * Severity counts over the deduplicated finding set — the same grouping
 * {@link formatDigest} renders, so the summary table row and the digest body
 * always agree on "how many distinct issues", not raw occurrence counts.
 *
 * @param {Object[]} findings
 * @returns {{error: number, warning: number, fix: number, total: number}}
 */
function summarize(findings) {
    const groups = dedupe(findings);
    const counts = {
        error: 0,
        warning: 0,
        fix: 0,
        total: groups.length,
    };
    for (const g of groups) counts[g.severity] += 1;
    return counts;
}

/**
 * Counts findings by severity for digest rendering.
 *
 * @param {Array<Object & {severity: string}>} groups - Deduplicated finding groups.
 * @returns {{error: number, warning: number, fix: number}} Counts by severity.
 */
function digestSeverityCounts(groups) {
    const counts = {
        error: 0,
        warning: 0,
        fix: 0,
    };
    for (const group of groups) counts[group.severity] += 1;
    return counts;
}

/**
 * Formats the nonzero severity counts as the digest summary text.
 *
 * @param {{error: number, warning: number, fix: number}} counts - Severity counts.
 * @returns {string[]} Summary phrases in severity order.
 */
function digestSummaryParts(counts) {
    const summaryParts = [];
    if (counts.error > 0)
        summaryParts.push(`${counts.error} error${counts.error !== 1 ? 's' : ''}`);
    if (counts.warning > 0)
        summaryParts.push(`${counts.warning} warning${counts.warning !== 1 ? 's' : ''}`);
    if (counts.fix > 0) summaryParts.push(`${counts.fix} fix${counts.fix !== 1 ? 'es' : ''}`);
    return summaryParts;
}

/**
 * Appends the capped finding list and omitted-count line to a digest.
 *
 * @param {string[]} lines - Digest lines to extend.
 * @param {Array<Object & {severity: string, code: string, source: string, message: string, count: number}>} groups - Sorted finding groups.
 * @returns {void}
 */
function appendDigestFindings(lines, groups) {
    const capped = groups.slice(0, MAX_RENDERED_FINDINGS);
    const omitted = groups.length - capped.length;
    for (const group of capped) {
        const glyph = SEVERITY_GLYPH[group.severity] || '•';
        const countSuffix = group.count > 1 ? ` (×${group.count})` : '';
        lines.push(
            `- ${glyph} \`${group.code}\` (${group.source}) — ${group.message}${countSuffix}`,
        );
        if (group.remedy) lines.push(`  → ${group.remedy}`);
    }
    if (omitted > 0) {
        lines.push(`- _(+${omitted} more finding${omitted !== 1 ? 's' : ''} not listed)_`);
    }
}

/**
 * Renders the full digest section — heading, severity summary line, and
 * capped bullet list with remedy sub-lines — as an array of stdout lines.
 * Pure: no I/O. Returns `[]` for empty input (DG-7): the caller must be able
 * to render "no section at all" by simply not pushing anything, rather than
 * suppressing a heading it already emitted.
 *
 * @param {Object[]} findings
 * @returns {string[]}
 */
function formatDigest(findings) {
    const groups = dedupe(findings);
    if (groups.length === 0) return [];

    const summaryParts = digestSummaryParts(digestSeverityCounts(groups));

    const lines = [
        '### Engine diagnostics',
        '',
        `**${summaryParts.join(' · ')}**`,
        '',
    ];

    appendDigestFindings(lines, groups);

    return lines;
}

module.exports = {
    SEVERITIES,
    MAX_SINK_ENTRIES,
    MAX_RENDERED_FINDINGS,
    RECHECK_SCRIPTS,
    RECHECK_ENV_KEYS,
    record,
    read,
    drain,
    revalidate,
    summarize,
    formatDigest,
};
