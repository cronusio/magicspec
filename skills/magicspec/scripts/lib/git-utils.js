#!/usr/bin/env node
// @ts-check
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
 * The text one git command prints, read by argument list (no shell). Throws when git fails.
 *
 * @param {string} cwd
 * @param {string[]} args
 * @returns {string}
 */
function output(cwd, args) {
    return execFileSync('git', args, {
        cwd,
        ...QUIET,
        maxBuffer: 256 * 1024 * 1024,
    });
}

/**
 * The records of a command run with `-z`: git quotes no path in them.
 *
 * @param {string} cwd
 * @param {string[]} args
 * @returns {string[]} Empty when git fails.
 */
function records(cwd, args) {
    try {
        return output(cwd, args).split('\0').filter(Boolean);
    } catch {
        return [];
    }
}

/**
 * Returns POSIX-style paths, relative to `cwd`, of files under it changed since a commit (staged +
 * unstaged), plus untracked files. A moved file is listed under both names. Deduped.
 *
 * @param {string} cwd
 * @param {string} [base] - The commit; the last one when none is named.
 * @returns {string[]}
 */
function changedPaths(cwd, base = 'HEAD') {
    let tracked;
    try {
        tracked = output(cwd, [
            'diff',
            '--name-only',
            '-z',
            '--no-renames',
            '--relative',
            base,
        ])
            .split('\0')
            .filter(Boolean);
    } catch {
        // No commit yet: every tracked file is a changed one.
        tracked = records(cwd, [
            'ls-files',
            '-z',
        ]);
    }
    const untracked = records(cwd, [
        'ls-files',
        '-z',
        '--others',
        '--exclude-standard',
    ]);
    return Array.from(
        new Set(
            [
                ...tracked,
                ...untracked,
            ].map(normalizePath),
        ),
    );
}

/**
 * @param {string} code - The two letters of a porcelain status record.
 * @returns {'added'|'modified'|'deleted'}
 */
function statusOf(code) {
    if (code === '??' || code.includes('A')) return 'added';
    return code.includes('D') ? 'deleted' : 'modified';
}

/**
 * The status and the line counts of several files against HEAD, from one `git status` and one
 * `git diff --numstat` however many files are named. Renames are not detected, so each file reads
 * as it does alone. A file git reports nothing for is `unknown`; an untracked one has no counts.
 *
 * @param {string} cwd
 * @param {string[]} relPaths - Files, relative to `cwd`.
 * @returns {Array<{path: string, status: string, added: number, deleted: number}>}
 */
function fileChanges(cwd, relPaths) {
    if (relPaths.length === 0) return [];
    // The paths of a porcelain status are relative to the repository, not to `cwd`.
    let prefix = '';
    try {
        prefix = output(cwd, [
            'rev-parse',
            '--show-prefix',
        ]).trim();
    } catch {
        prefix = '';
    }
    const statuses = new Map();
    for (const record of records(cwd, [
        'status',
        '--porcelain',
        '-z',
        '--no-renames',
        '--untracked-files=all',
    ])) {
        const file = record.slice(3);
        if (file.startsWith(prefix))
            statuses.set(file.slice(prefix.length), statusOf(record.slice(0, 2)));
    }
    const counts = new Map();
    for (const record of records(cwd, [
        'diff',
        '--numstat',
        '-z',
        '--no-renames',
        '--relative',
        'HEAD',
    ])) {
        const [added, deleted, ...file] = record.split('\t');
        // A binary file counts as `-`.
        counts.set(file.join('\t'), {
            added: Number.parseInt(added, 10) || 0,
            deleted: Number.parseInt(deleted, 10) || 0,
        });
    }
    return relPaths.map((relPath) => ({
        path: relPath,
        status: statuses.get(relPath) ?? 'unknown',
        ...(counts.get(relPath) ?? {
            added: 0,
            deleted: 0,
        }),
    }));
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
// The Diff a Review Reads
// ───────────────────────────────────────────────────────────────────────────

/** Where the default branch of a project is looked for, in this order. */
const DEFAULT_BRANCHES = [
    'origin/HEAD',
    'origin/main',
    'origin/master',
    'main',
    'master',
];

/**
 * @param {string} cwd
 * @param {string[]} args
 * @returns {string | null} The one line a command prints, null when it fails.
 */
function line(cwd, args) {
    try {
        return output(cwd, args).trim() || null;
    } catch {
        return null;
    }
}

/**
 * @param {string} cwd
 * @param {string} ref
 * @returns {string | null} The short id of the commit a reference names, null when it names none.
 */
function commitOf(cwd, ref) {
    return line(cwd, [
        'rev-parse',
        '--verify',
        '--quiet',
        '--short',
        '--end-of-options',
        `${ref}^{commit}`,
    ]);
}

/**
 * The commit a diff is taken against: where its head left the reference.
 *
 * @param {string} cwd
 * @param {string} [named] - The reference; the default branch when none is given.
 * @param {string} [head]
 * @returns {{ against: string, base: string | null }} The reference taken and the short id of the
 *   commit, null before the first one.
 */
function reviewBase(cwd, named, head = 'HEAD') {
    const against = named ?? DEFAULT_BRANCHES.find((ref) => commitOf(cwd, ref)) ?? 'HEAD';
    const start = commitOf(cwd, against);
    // Two histories with nothing in common have no merge base: the reference itself is the base.
    const base =
        start &&
        (line(cwd, [
            'merge-base',
            start,
            head,
        ])?.slice(0, 12) ??
            start);
    return {
        against,
        base,
    };
}

/**
 * The files of a diff, against the commit where it left its base: up to the working tree with the
 * files not tracked yet, or up to the second end of a range.
 *
 * @param {string} cwd
 * @param {string | null} named - A reference, a range `{base}..{head}`, or null for the default branch.
 * @returns {{ files: string[], base: string | null, head: string | null, against: string } | null}
 *   `base` is null before the first commit and `head` for the working tree, both short; `against`
 *   names the reference taken. Null when a named reference is no commit.
 */
function reviewedDiff(cwd, named) {
    const [from, to] = named?.split(/\.{2,3}/) ?? [];
    const head = to ? commitOf(cwd, to) : null;
    if (named && (!from || !commitOf(cwd, from) || (named.includes('..') && !head))) return null;
    const { against, base } = reviewBase(cwd, from, head ?? undefined);
    const files =
        base && head
            ? records(cwd, [
                  'diff',
                  '--name-only',
                  '-z',
                  '--no-renames',
                  '--relative',
                  base,
                  head,
              ])
            : changedPaths(cwd, base ?? 'HEAD');
    return {
        files,
        base,
        head,
        against,
    };
}

/**
 * The id git gives the content of each file, as a commit of it would: the working tree and a commit
 * that hold the same content give the same id. Nothing is stored.
 *
 * @param {string} cwd
 * @param {string[]} files - Regular files, relative to `cwd`.
 * @returns {Map<string, string>} Without a file whose name holds a line break; empty when git fails.
 */
function fileIds(cwd, files) {
    const asked = files.filter((rel) => !/[\r\n]/.test(rel));
    if (asked.length === 0) return new Map();
    try {
        // The command reads its paths from the top of the repository, wherever it is started.
        const [top, prefix] = output(cwd, [
            'rev-parse',
            '--show-toplevel',
            '--show-prefix',
        ]).split('\n');
        const ids = execFileSync(
            'git',
            [
                'hash-object',
                '--stdin-paths',
            ],
            {
                cwd: top,
                encoding: 'utf8',
                input: asked.map((rel) => `${prefix}${rel}\n`).join(''),
                stdio: [
                    'pipe',
                    'pipe',
                    'ignore',
                ],
                maxBuffer: 256 * 1024 * 1024,
            },
        ).split('\n');
        return new Map(
            asked.map((rel, at) => [
                rel,
                ids[at],
            ]),
        );
    } catch {
        return new Map();
    }
}

/**
 * @param {string} cwd
 * @param {string} commit
 * @returns {Map<string, string>} The id of each file under `cwd` as the commit holds it.
 * @throws {Error} When git cannot list the commit.
 */
function treeIds(cwd, commit) {
    return new Map(
        output(cwd, [
            'ls-tree',
            '-r',
            '-z',
            commit,
        ])
            .split('\0')
            .filter(Boolean)
            .map((record) => {
                const [entry, file] = record.split('\t');
                return [
                    file,
                    entry.split(' ')[2],
                ];
            }),
    );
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
 * The day each line of a file was first added, from one read of its history.
 *
 * @param {string} cwd
 * @param {string} relPath - Project-relative, forward slashes.
 * @returns {Map<string, string>} Line text to day (YYYY-MM-DD), in the order the lines were added;
 *   empty when no commit holds the file.
 */
function addedDays(cwd, relPath) {
    const days = new Map();
    let history = '';
    try {
        history = output(cwd, [
            'log',
            '--reverse',
            '--format=%x00%cs',
            '--patch',
            '--unified=0',
            '--no-color',
            '--no-ext-diff',
            '--no-textconv',
            '--',
            relPath,
        ]);
    } catch {
        return days;
    }
    let day = '';
    for (const line of history.split('\n')) {
        if (line.startsWith('\0')) day = line.slice(1).trim();
        else if (line.startsWith('+') && !line.startsWith('+++ ') && !days.has(line.slice(1)))
            days.set(line.slice(1), day);
    }
    return days;
}

module.exports = {
    QUIET,
    headText,
    addedDays,
    isGitRepo,
    headSha,
    changedPaths,
    fileChanges,
    fileVersions,
    reviewBase,
    reviewedDiff,
    fileIds,
    treeIds,
};
