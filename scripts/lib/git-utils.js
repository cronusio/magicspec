#!/usr/bin/env node
'use strict';

const { execSync, execFileSync } = require('child_process');
const { normalizePath } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// GIT UTILITIES (Read-Only)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Thin read-only wrappers around git porcelain commands. This module NEVER
 * calls git write operations (commit, add, rm, push, tag, stash, etc.).
 * Any caller that needs to mutate the repo must do so outside this module.
 */

/**
 * Options for every probe below: stdout captured, stderr discarded. A probe that
 * fails says so through its return value; git's own diagnostics (`fatal:` on a
 * repository with no commit yet, line-ending warnings) are not engine findings,
 * and would otherwise surface in the output of a script that must stay silent
 * when there is nothing to report. The probes of `significance.js` take these too.
 *
 * @type {{ encoding: 'utf8', stdio: import('child_process').StdioOptions }}
 */
const QUIET = {
    encoding: 'utf8',
    stdio: [
        'ignore',
        'pipe',
        'ignore',
    ],
};

// ───────────────────────────────────────────────────────────────────────────
// Repo Detection
// ───────────────────────────────────────────────────────────────────────────

/**
 * Returns true when `cwd` is inside a git repository.
 *
 * @param {string} cwd
 * @returns {boolean}
 */
function isGitRepo(cwd) {
    try {
        execSync('git rev-parse --is-inside-work-tree', {
            cwd,
            stdio: 'ignore',
        });
        return true;
    } catch {
        return false;
    }
}

/**
 * Returns the current HEAD SHA (short 8-char), or null when unavailable.
 *
 * @param {string} cwd
 * @returns {string|null}
 */
function headSha(cwd) {
    try {
        return execSync('git rev-parse --short=8 HEAD', {
            cwd,
            ...QUIET,
        }).trim();
    } catch {
        return null;
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Changed File Lists
// ───────────────────────────────────────────────────────────────────────────

/**
 * Returns POSIX-style paths of files changed since HEAD (staged + unstaged),
 * plus untracked files. Deduped.
 *
 * @param {string} cwd
 * @returns {string[]}
 */
function changedPaths(cwd) {
    let tracked = '';
    try {
        tracked = execSync('git diff --name-only HEAD', {
            cwd,
            ...QUIET,
        });
    } catch {
        try {
            tracked = execSync('git ls-files', {
                cwd,
                ...QUIET,
            });
        } catch {
            tracked = '';
        }
    }
    let untracked = '';
    try {
        untracked = execSync('git ls-files --others --exclude-standard', {
            cwd,
            ...QUIET,
        });
    } catch {
        untracked = '';
    }
    const all = (tracked + '\n' + untracked)
        .split(/\r?\n/)
        .map((s) => normalizePath(s.trim()))
        .filter(Boolean);
    return Array.from(new Set(all));
}

/**
 * Returns stat info (additions/deletions) for a single file vs HEAD.
 *
 * @param {string} cwd
 * @param {string} relPath
 * @returns {{added: number, deleted: number}}
 */
function fileNumstat(cwd, relPath) {
    try {
        const out = execFileSync(
            'git',
            [
                'diff',
                '--numstat',
                'HEAD',
                '--',
                relPath,
            ],
            {
                cwd,
                ...QUIET,
            },
        ).trim();
        if (!out)
            return {
                added: 0,
                deleted: 0,
            };
        const [a, d] = out.split(/\s+/);
        return {
            added: parseInt(a, 10) || 0,
            deleted: parseInt(d, 10) || 0,
        };
    } catch {
        return {
            added: 0,
            deleted: 0,
        };
    }
}

/**
 * Returns the porcelain status code for a single file.
 * Values: 'added' | 'modified' | 'deleted' | 'renamed' | 'unknown'.
 *
 * @param {string} cwd
 * @param {string} relPath
 * @returns {string}
 */
function fileStatus(cwd, relPath) {
    try {
        const out = execFileSync(
            'git',
            [
                'status',
                '--porcelain',
                '--',
                relPath,
            ],
            {
                cwd,
                ...QUIET,
            },
        ).trim();
        if (!out) return 'unknown';
        const code = out.slice(0, 2);
        if (code === '??' || code.includes('A')) return 'added';
        if (code.includes('D')) return 'deleted';
        if (code.includes('R')) return 'renamed';
        return 'modified';
    } catch {
        return 'unknown';
    }
}

/**
 * Returns true when a file is new (untracked or staged as added vs HEAD).
 *
 * @param {string} cwd
 * @param {string} relPath
 * @returns {boolean}
 */
function isNewFile(cwd, relPath) {
    return fileStatus(cwd, relPath) === 'added';
}

/**
 * Every committed version of one file, oldest first, read by argument list (no shell). A file
 * git does not track, or a folder outside a repository, gives an empty list.
 *
 * @param {string} cwd
 * @param {string} relPath - The file, relative to `cwd`.
 * @returns {string[]}
 */
function fileVersions(cwd, relPath) {
    try {
        const hashes = execFileSync(
            'git',
            [
                'log',
                '--reverse',
                '--format=%H',
                '--',
                relPath,
            ],
            {
                cwd,
                ...QUIET,
            },
        )
            .split('\n')
            .filter(Boolean);
        return hashes.map((h) =>
            execFileSync(
                'git',
                [
                    'show',
                    `${h}:./${relPath}`,
                ],
                {
                    cwd,
                    ...QUIET,
                },
            ),
        );
    } catch {
        return [];
    }
}

// ───────────────────────────────────────────────────────────────────────────
// History
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} cwd
 * @param {string} relPath - Project-relative, forward slashes.
 * @returns {string|null} The file as the last commit holds it, or null when it holds none.
 */
function headText(cwd, relPath) {
    try {
        return execFileSync(
            'git',
            [
                'show',
                `HEAD:./${relPath}`,
            ],
            {
                cwd,
                ...QUIET,
                maxBuffer: 64 * 1024 * 1024,
            },
        );
    } catch {
        return null;
    }
}

/**
 * @param {string} cwd
 * @param {string} relPath - Project-relative, forward slashes.
 * @param {string} needle - Text of a line.
 * @returns {string|null} The day (YYYY-MM-DD) of the first commit that added the text to the
 *   file, or null when no commit holds it.
 */
function firstAdded(cwd, relPath, needle) {
    try {
        const days = execFileSync(
            'git',
            [
                'log',
                '--reverse',
                '--format=%cs',
                `-S${needle}`,
                '--',
                relPath,
            ],
            {
                cwd,
                ...QUIET,
            },
        );
        return days.split('\n').filter(Boolean)[0] || null;
    } catch {
        return null;
    }
}

module.exports = {
    QUIET,
    headText,
    firstAdded,
    isGitRepo,
    headSha,
    changedPaths,
    fileNumstat,
    fileStatus,
    isNewFile,
    fileVersions,
};
