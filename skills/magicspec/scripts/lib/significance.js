#!/usr/bin/env node
// @ts-check
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');
const { hashFileSafe, normalizePath, STATE_DIR_NAME } = require('../utils');
const { QUIET, fileStatus, fileNumstat: gitFileNumstat } = require('./git-utils');

// ═══════════════════════════════════════════════════════════════════════════
// SIGNIFICANCE DETECTOR (Whitelist × Git Diff)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Decides whether a workflow's outcome is "significant" enough to trigger
 * a project-version bump and CHANGELOG entry. Significance is a hard
 * whitelist of artifact patterns per workflow — no fuzzy heuristics, no
 * full-workspace digest. Two changes that touch the same whitelist
 * pattern are equally significant; everything else is ignored.
 *
 * Detection is git-first: `git diff --name-only HEAD` ∪ untracked files.
 * Fallback (no git, broken repo, etc.): SHA snapshot from caller-supplied
 * state. This keeps the script usable in non-git contexts (rare but real).
 */

// ───────────────────────────────────────────────────────────────────────────
// Whitelist
// ───────────────────────────────────────────────────────────────────────────

/**
 * The documents of a document set (4.0) a workflow writes, as patterns inside the workspace folder.
 *
 * @param {...string} documents - Paths relative to the workspace folder.
 * @returns {string[]}
 */
const setDocuments = (...documents) =>
    documents.map((d) => {
        const pattern = `${STATE_DIR_NAME}/{ws}/${d}`;
        SET_PATTERNS.add(pattern);
        return pattern;
    });

/** The patterns that belong to the document set layout, to tell them from the 3.x ones. */
const SET_PATTERNS = new Set();

/** The patterns a workflow writes in both layouts: the line that names what was checked keeps them for either. */
const SHARED_PATTERNS = new Set();

/**
 * A pattern a workflow writes alike in a 3.x workspace and in a document set.
 *
 * @param {string} pattern - The pattern, with `{ws}` for the workspace.
 * @returns {string}
 */
const sharedPattern = (pattern) => {
    SHARED_PATTERNS.add(pattern);
    return pattern;
};

/**
 * The patterns of a whitelist that belong to the format of a workspace, for the line that names
 * what was checked: a document set is told only its own documents, and a 3.x workspace only its own.
 *
 * @param {string[]} patterns - Resolved patterns.
 * @param {boolean} inSet - Whether the workspace is in the document set format.
 * @param {string} workspace - The workspace the patterns were resolved for.
 * @returns {string[]}
 */
function patternsOfFormat(patterns, inSet, workspace) {
    const resolve = (/** @type {Set<string>} */ s) =>
        new Set(
            [
                ...s,
            ].map((p) => p.replace(/\{ws\}/g, workspace)),
        );
    const set = resolve(SET_PATTERNS);
    const shared = resolve(SHARED_PATTERNS);
    return patterns.filter((p) => shared.has(p) || set.has(p) === inSet);
}

/**
 * Workflow → list of glob patterns that count as significant: the paths of a 3.x workspace, then the
 * documents of a document set the workflow writes.
 * `{ws}` is replaced with the resolved workspace name at match-time.
 * `.magicspec/` paths are workspace-rooted; `.magicspec/RULES.md` is global.
 */
const WHITELIST = {
    'magic.spec': [
        `${STATE_DIR_NAME}/{ws}/specifications/**/*.md`,
        `${STATE_DIR_NAME}/{ws}/INDEX.md`,
        `${STATE_DIR_NAME}/RULES.md`,
        `${STATE_DIR_NAME}/{ws}/RULES.md`,
        ...setDocuments('product.md', 'rules.md', 'spec/**/*.md', 'stack/**/*.md', 'changes.md'),
    ],
    'magic.plan': [
        `${STATE_DIR_NAME}/{ws}/PLAN.md`,
        ...setDocuments('plan.md', 'changes.md'),
    ],
    'magic.task': [
        `${STATE_DIR_NAME}/{ws}/TASKS.md`,
        `${STATE_DIR_NAME}/{ws}/tasks/**/*.md`,
        ...setDocuments('stack/*/tasks/*.md'),
    ],
    'magic.run': [
        `${STATE_DIR_NAME}/{ws}/TASKS.md`,
        `${STATE_DIR_NAME}/{ws}/STATE.md`,
        `${STATE_DIR_NAME}/{ws}/archives/**/*`,
        `${STATE_DIR_NAME}/{ws}/tasks/**/*.md`,
        ...setDocuments('memory/**/*.md', 'plan.md', 'changes.md'),
    ],
    // A repair is recorded like a run, and may amend a specification or open a maintenance phase.
    'magic.fix': [
        `${STATE_DIR_NAME}/{ws}/TASKS.md`,
        `${STATE_DIR_NAME}/{ws}/STATE.md`,
        `${STATE_DIR_NAME}/{ws}/PLAN.md`,
        `${STATE_DIR_NAME}/{ws}/archives/**/*`,
        `${STATE_DIR_NAME}/{ws}/tasks/**/*.md`,
        `${STATE_DIR_NAME}/{ws}/specifications/**/*.md`,
        `${STATE_DIR_NAME}/{ws}/INDEX.md`,
        ...setDocuments('memory/**/*.md', 'plan.md', 'changes.md', 'spec/**/*.md', 'stack/**/*.md'),
    ],
    'magic.rule': [
        `${STATE_DIR_NAME}/RULES.md`,
        `${STATE_DIR_NAME}/{ws}/RULES.md`,
        ...setDocuments('rules.md', 'stack/*/rules.md'),
    ],
    // A simulation writes the `Last run` record of the scenario files and nothing else.
    'magic.simulate': [
        sharedPattern(`${STATE_DIR_NAME}/{ws}/simulations/**/*.md`),
    ],
    // A review writes its records `reviews/R{n}.md`, in a 3.x workspace and in a document set alike.
    'magic.review': [
        sharedPattern(`${STATE_DIR_NAME}/{ws}/reviews/**/*.md`),
    ],
    // A measurement writes its reports `measures/{kind}.md` and the debt register, in both layouts.
    'magic.measure': [
        sharedPattern(`${STATE_DIR_NAME}/{ws}/measures/**/*.md`),
    ],
    // A delivery stage writes nothing under the workspace folder: what it carries is committed, pushed
    // or released, never left as a change in the working tree, so no path of it can count.
    'magic.ship': [],
    // A page is a product file in a place the project chooses, so no fixed path can name it, and no
    // document of a set is one a docs run writes: its run is finalized for the state and the next step.
    'magic.docs': [],
};

/**
 * Workflow categories for downstream consumers (changelog/commit). The
 * actual category may be overridden per-file (e.g. spec → Added vs Changed
 * depending on whether the file is new).
 */
const DEFAULT_CATEGORIES = {
    'magic.spec': 'Changed', // promoted to 'Added' if all matched files are new
    'magic.plan': 'Changed',
    'magic.task': 'Changed',
    'magic.run': 'Changed',
    'magic.fix': 'Fixed',
    'magic.rule': 'Changed',
    'magic.simulate': 'Changed',
    'magic.review': 'Changed',
    'magic.measure': 'Changed',
    'magic.ship': 'Changed',
    'magic.docs': 'Changed',
};

// ───────────────────────────────────────────────────────────────────────────
// Glob Matcher (Minimal, Dependency-Free)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Compiles a simple POSIX-glob into a RegExp. Supports `**`, `*`, `?`.
 * Sufficient for our whitelist; no brace expansion or character classes.
 *
 * @param {string} pattern - Glob string (POSIX-style separators).
 * @returns {RegExp}
 */
function compileGlob(pattern) {
    let re = '';
    for (let i = 0; i < pattern.length; i++) {
        const c = pattern[i];
        if (c === '*') {
            if (pattern[i + 1] === '*') {
                re += '.*';
                i++;
                if (pattern[i + 1] === '/') i++; // consume trailing slash of `**/`
            } else {
                re += '[^/]*';
            }
        } else if (c === '?') {
            re += '[^/]';
        } else if ('.+^$(){}|\\'.includes(c)) {
            re += '\\' + c;
        } else {
            re += c;
        }
    }
    return new RegExp('^' + re + '$');
}

/**
 * Tests a single path against a list of compiled patterns.
 *
 * @param {string} relPath - POSIX-style relative path.
 * @param {RegExp[]} compiled - Pre-compiled glob patterns.
 * @returns {boolean}
 */
function matchAny(relPath, compiled) {
    return compiled.some((re) => re.test(relPath));
}

/**
 * Resolves whitelist patterns for a workflow against a workspace name.
 *
 * @param {string} workflow - One of `/magicspec spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs`.
 * @param {string} workspace - Workspace name (no leading slash).
 * @returns {{patterns: string[], compiled: RegExp[]}}
 */
function resolveWhitelist(workflow, workspace) {
    const patterns = (WHITELIST[workflow] || []).map((p) => p.replace(/\{ws\}/g, workspace));
    const compiled = patterns.map(compileGlob);
    return {
        patterns,
        compiled,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Git Probe
// ───────────────────────────────────────────────────────────────────────────

/**
 * Lists changed paths in the working tree (vs HEAD) plus untracked files.
 * Returns POSIX-style relative paths.
 *
 * @param {string} cwd - Project root.
 * @returns {{available: boolean, paths: string[], error?: string}}
 *   `available=false` when git is not usable (no repo, no binary, etc.).
 */
function gitChangedPaths(cwd) {
    try {
        execSync('git rev-parse --is-inside-work-tree', {
            cwd,
            stdio: 'ignore',
        });
    } catch {
        return {
            available: false,
            paths: [],
            error: 'not-a-git-repo',
        };
    }

    let tracked = '';
    let untracked = '';
    try {
        // `git diff --name-only HEAD` covers staged + unstaged vs HEAD; on a
        // brand-new repo without HEAD, this throws — handle below.
        tracked = execSync('git diff --name-only HEAD', {
            cwd,
            ...QUIET,
        });
    } catch {
        // No HEAD yet (initial commit not made) — fall back to all tracked
        // and untracked as "changed".
        try {
            tracked = execSync('git ls-files', {
                cwd,
                ...QUIET,
            });
        } catch (e) {
            return {
                available: false,
                paths: [],
                error: e.message,
            };
        }
    }
    try {
        untracked = execSync('git ls-files --others --exclude-standard', {
            cwd,
            ...QUIET,
        });
    } catch {
        // Non-fatal — proceed with tracked only.
    }

    const all = (tracked + '\n' + untracked)
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map(normalizePath);

    return {
        available: true,
        paths: Array.from(new Set(all)),
    };
}

/**
 * Returns the file's status relative to HEAD: `added`, `modified`, `deleted`,
 * or `unknown`. Uses porcelain status for reliability.
 *
 * @param {string} cwd - Project root.
 * @param {string} relPath - Relative path.
 * @returns {string}
 */
function gitFileStatus(cwd, relPath) {
    const status = fileStatus(cwd, relPath);
    // A renamed file is a modified one here: the changelog has no category of its own for it.
    return status === 'renamed' ? 'modified' : status;
}

/**
 * Reads the unified diff for a single file (workspace vs HEAD), zero context.
 * Empty string if not in git or no diff.
 *
 * @param {string} cwd
 * @param {string} relPath
 * @returns {string}
 */
function gitFileDiff(cwd, relPath) {
    try {
        return execFileSync(
            'git',
            [
                'diff',
                '--unified=0',
                'HEAD',
                '--',
                relPath,
            ],
            {
                cwd,
                ...QUIET,
            },
        );
    } catch {
        return '';
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Snapshot Fallback (No Git)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Computes file hashes for a list of candidate files. Returns a map of
 * relPath → one of: a sha256 hash, `null` (the file does not exist), or the
 * literal string `'UNREADABLE'` (the file exists but `hashFileSafe` could not
 * read it even after its own retries — a directory sitting at the path, a
 * lock, a permissions error). `'UNREADABLE'` is deliberately distinct from
 * `null`: folding an unreadable-but-present file into the same bucket as a
 * genuinely absent one would let a significance diff read "could not tell"
 * as "nothing to see". `hashFileSafe`'s own retry policy is untouched by this
 * function — the catch here only stops its eventual throw from escaping past
 * this one file, so one broken whitelisted path degrades to a single
 * snapshot entry instead of aborting the caller.
 *
 * @param {string} rootDir - Project root.
 * @param {string[]} relPaths - POSIX-style relative paths.
 * @returns {Object.<string, string|null>}
 */
function snapshotHashes(rootDir, relPaths) {
    const out = {};
    for (const rel of relPaths) {
        const abs = path.join(rootDir, rel);
        if (!fs.existsSync(abs)) {
            out[rel] = null;
            continue;
        }
        try {
            out[rel] = hashFileSafe(abs);
        } catch {
            out[rel] = 'UNREADABLE';
        }
    }
    return out;
}

/**
 * The files of the state folder, project-relative with forward slashes, leaving out the folders of
 * the engine's own state (the ones named with a leading full stop).
 *
 * @param {string} rootDir - Project root.
 * @returns {string[]}
 */
function stateFolderFiles(rootDir) {
    const found = [];
    const visit = (/** @type {string} */ rel) => {
        let entries;
        try {
            entries = fs.readdirSync(path.join(rootDir, rel), {
                withFileTypes: true,
            });
        } catch {
            return;
        }
        for (const entry of entries) {
            if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
            const child = `${rel}/${entry.name}`;
            if (entry.isDirectory()) visit(child);
            else found.push(child);
        }
    };
    visit(STATE_DIR_NAME);
    return found;
}

/**
 * Compares two snapshot maps. Returns the list of paths whose hash differs
 * (added, removed, or modified).
 *
 * @param {Object.<string, string|null>} prev
 * @param {Object.<string, string|null>} next
 * @returns {string[]}
 */
function diffSnapshots(prev, next) {
    const keys = new Set([
        ...Object.keys(prev || {}),
        ...Object.keys(next || {}),
    ]);
    const out = [];
    for (const k of keys) {
        // A file that is in neither snapshot (null is a file that is not there) is no change.
        if ((prev?.[k] ?? null) !== (next?.[k] ?? null)) out.push(k);
    }
    return out;
}

// ───────────────────────────────────────────────────────────────────────────
// Run-Specific Heuristic
// ───────────────────────────────────────────────────────────────────────────

/**
 * For `/magicspec run`: a TASKS.md edit is significant only when a task status
 * marker actually flipped (`- [ ]` ↔ `- [x]`, or status keyword changed).
 * Pure wording edits with no status flip are not significant.
 *
 * @param {string} cwd - Project root.
 * @param {string} relPath - TASKS.md relative path.
 * @returns {boolean} True when status lines actually changed.
 */
function tasksStatusActuallyChanged(cwd, relPath) {
    const diff = gitFileDiff(cwd, relPath);
    if (!diff) return false;
    // Match diff lines that look like checklist or status markers:
    //   `+ - [x]`, `- - [ ]`, `+ status: blocked`, etc.
    const statusLine = /^[+-](?!\+\+|--)\s*(?:-\s*\[[x ]\]|status:|Status:)/m;
    return statusLine.test(diff);
}

// ───────────────────────────────────────────────────────────────────────────
// Public API
// ───────────────────────────────────────────────────────────────────────────

/**
 * Computes the significant-changes report for a workflow invocation.
 *
 * @param {Object} opts
 * @param {string} opts.cwd - Project root (typically `process.cwd()`).
 * @param {string} opts.workflow - `/magicspec spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs`.
 * @param {string} opts.workspace - Workspace name.
 * @param {Object.<string, string|null>} [opts.lastSnapshot] - Prior hashes (fallback).
 * @returns {{
 *   significant: boolean,
 *   files: Array<{path: string, status: string, added: number, deleted: number}>,
 *   patterns: string[],
 *   defaultCategory: string,
 *   gitAvailable: boolean,
 *   nextSnapshot: Object.<string, string|null>,
 *   reason?: string
 * }}
 */
function computeSignificance({ cwd, workflow, workspace, lastSnapshot }) {
    const { patterns, compiled } = resolveWhitelist(workflow, workspace);
    const defaultCategory = DEFAULT_CATEGORIES[workflow] || 'Changed';

    const probe = gitChangedPaths(cwd);
    let candidates;

    if (probe.available) {
        candidates = probe.paths.filter((p) => matchAny(p, compiled));
    } else {
        // Fallback: hash every file the whitelist names — the literal paths and the files of the
        // state folder that a pattern with a wildcard matches — and diff against lastSnapshot.
        const literalPaths = patterns.filter((p) => !p.includes('*'));
        const globbed = stateFolderFiles(cwd).filter((p) => matchAny(p, compiled));
        const next = snapshotHashes(cwd, [
            ...new Set([
                ...literalPaths,
                ...globbed,
            ]),
        ]);
        const diffPaths = diffSnapshots(lastSnapshot || {}, next);
        candidates = diffPaths;
    }

    // /magicspec run and /magicspec fix extra filter: TASKS.md must show a real status flip.
    if ((workflow === 'magic.run' || workflow === 'magic.fix') && probe.available) {
        candidates = candidates.filter((p) => {
            const tasksMd = `${STATE_DIR_NAME}/${workspace}/TASKS.md`;
            if (p === tasksMd) return tasksStatusActuallyChanged(cwd, p);
            return true;
        });
    }

    const files = candidates.map((p) => ({
        path: p,
        status: probe.available ? gitFileStatus(cwd, p) : 'unknown',
        ...(probe.available
            ? gitFileNumstat(cwd, p)
            : {
                  added: 0,
                  deleted: 0,
              }),
    }));

    const significant = files.length > 0;

    // Build next snapshot for state file (always — even when not significant,
    // so non-git mode can pick up future changes).
    const nextSnapshot = snapshotHashes(
        cwd,
        patterns.filter((p) => !p.includes('*')),
    );

    return {
        significant,
        files,
        patterns,
        defaultCategory,
        gitAvailable: probe.available,
        nextSnapshot,
        reason: significant
            ? undefined
            : probe.available
              ? 'no-whitelist-matches'
              : 'no-snapshot-diff',
    };
}

module.exports = {
    WHITELIST,
    patternsOfFormat,
    DEFAULT_CATEGORIES,
    compileGlob,
    matchAny,
    resolveWhitelist,
    gitChangedPaths,
    gitFileStatus,
    gitFileDiff,
    gitFileNumstat,
    snapshotHashes,
    diffSnapshots,
    tasksStatusActuallyChanged,
    computeSignificance,
};
