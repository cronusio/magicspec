#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('review-scope', module);

const fs = require('node:fs');
const path = require('node:path');
const git = require('./lib/git-utils');
const { closeReview, newestVerdict, openReview } = require('./lib/review-scope');
const { resolveProjectRoot } = require('./utils');

// ═══════════════════════════════════════════════════════════════════════════
// REVIEW SCOPE (what a review of a diff has to read)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * `review-scope` names the files of a diff that no review has judged as they are now, and how the
 * newest review of a diff ended. `review-scope --record R{n}` after the record is written keeps
 * those files as judged, so that the next review leaves them out until they change.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js review-scope [--base <ref or range>] [--whole] [--workspace <name>]
 *   node skills/magicspec/scripts/executor.js review-scope --record R{n} [--workspace <name>]
 */

/**
 * @param {string} message
 * @returns {number} The exit code of a refusal.
 */
function refuse(message) {
    console.error(`HALT: ${message}`);
    return 1;
}

/**
 * Keeps what the review judged under its record.
 *
 * @param {string} wsDir
 * @param {string} record
 * @returns {number} The exit code.
 */
function keep(wsDir, record) {
    if (!/^R\d+$/.test(record) || !fs.existsSync(path.join(wsDir, 'reviews', `${record}.md`)))
        return refuse(`no review record ${record}`);
    const count = closeReview(wsDir, record);
    if (count === null) return refuse('no review was opened: run review-scope before the review');
    console.log(`review-scope: ${count} file(s) kept as judged by ${record}`);
    return 0;
}

/**
 * @param {import('./lib/review-scope').Scope} scope
 * @returns {string} The line that says what there is to judge.
 */
function judgeLine({ judge, standing, records, own }) {
    if (judge.length > 0) return `Judge: ${judge.length} file(s)`;
    if (standing.length > 0)
        return `Judge: nothing — every changed file stands as ${records.join(', ')} judged it`;
    if (own > 0) return 'Judge: nothing — the diff holds the records of the engine alone';
    return 'Judge: nothing — the diff is empty';
}

/**
 * Entry point.
 *
 * @returns {number} The exit code: 1 outside a repository, for a reference that names no commit, a
 *   record that is not there, or when no workspace can be chosen.
 */
function main() {
    const chosen = require('./resolve-workspace').scriptWorkspace(
        'review',
        [
            '--whole',
        ],
        [
            '--base',
            '--record',
        ],
    );
    if (chosen === null) return 1;
    const { workspace, designAbs, flags, values } = chosen;
    const wsDir = path.join(designAbs, workspace);
    if (values['--record']) return keep(wsDir, values['--record']);

    const projectRoot = resolveProjectRoot();
    if (!git.isGitRepo(projectRoot))
        return refuse('no diff here: the project is no git repository');
    const diff = git.reviewedDiff(projectRoot, values['--base'] ?? null);
    if (diff === null) return refuse(`${values['--base']} names no commit`);
    const scope = openReview({
        projectRoot,
        wsDir,
        files: diff.files,
        base: diff.base,
        head: diff.head,
        whole: flags['--whole'] === true,
    });
    console.log(
        `Base: ${diff.base ?? 'none, no commit yet'} (${diff.against}) against ${diff.head ?? 'the working tree'}`,
    );
    console.log(judgeLine(scope));
    for (const rel of scope.judge) console.log(`  ${rel}`);
    if (scope.judge.length > 0 && scope.standing.length > 0)
        console.log(
            `Standing: ${scope.standing.length} file(s) as ${scope.records.join(', ')} judged them`,
        );
    const newest = newestVerdict(wsDir);
    if (newest) console.log(`Newest: ${newest.record} — ${newest.verdict ?? 'no verdict'}`);
    return 0;
}

if (require.main === module) process.exit(main());
