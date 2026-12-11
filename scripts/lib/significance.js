#!/usr/bin/env node
// @ts-check
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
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
 * Patterns relative to the workspace folder, as full project-relative patterns.
 *
 * @param {...string} documents - Paths relative to the workspace folder.
 * @returns {string[]}
 */
const inWorkspace = (...documents) => documents.map((d) => `${STATE_DIR_NAME}/{ws}/${d}`);

/**
 * Workflow → list of glob patterns that count as significant: the documents of the set the workflow
 * writes. `{ws}` is replaced with the resolved workspace name at match-time.
 */
const WHITELIST = {
    'magic.spec': inWorkspace(
        'product.md',
        'rules.md',
        'spec/**/*.md',
        'stack/**/*.md',
        'changes.md',
    ),
    'magic.plan': inWorkspace('plan.md', 'changes.md'),
    'magic.task': inWorkspace('stack/*/tasks/*.md'),
    'magic.run': inWorkspace('memory/**/*.md', 'plan.md', 'changes.md'),
    // A repair is recorded like a run, and may amend a specification.
    'magic.fix': inWorkspace(
        'memory/**/*.md',
        'plan.md',
        'changes.md',
        'spec/**/*.md',
        'stack/**/*.md',
    ),
    'magic.rule': inWorkspace('rules.md', 'stack/*/rules.md'),
    // A simulation writes the `Last run` record of the scenario files and nothing else.
    'magic.simulate': inWorkspace('simulations/**/*.md'),
    // A review writes its records `reviews/R{n}.md`.
    'magic.review': inWorkspace('reviews/**/*.md'),
    // A measurement writes its reports `measures/{kind}.md` and the debt register.
    'magic.measure': inWorkspace('measures/**/*.md'),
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
    // Every file the whitelist names: the literal paths and the files of the state folder that a
    // pattern with a wildcard matches. The next run without git compares against exactly this set.
    const named = () =>
        snapshotHashes(cwd, [
            ...new Set([
                ...patterns.filter((p) => !p.includes('*')),
                ...stateFolderFiles(cwd).filter((p) => matchAny(p, compiled)),
            ]),
        ]);
    const nextSnapshot = named();
    const candidates = probe.available
        ? probe.paths.filter((p) => matchAny(p, compiled))
        : diffSnapshots(lastSnapshot || {}, nextSnapshot);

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
    DEFAULT_CATEGORIES,
    compileGlob,
    matchAny,
    resolveWhitelist,
    gitChangedPaths,
    gitFileStatus,
    gitFileNumstat,
    snapshotHashes,
    diffSnapshots,
    computeSignificance,
};
