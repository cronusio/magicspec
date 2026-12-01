#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('release-changelog', module);

const path = require('path');
const { parseFlags, resolveProjectRoot, statePath, executorHint } = require('./utils');
const { releaseUnreleased } = require('./lib/changelog-writer');
const { readVersion } = require('./lib/project-version');

// ═══════════════════════════════════════════════════════════════════════════
// RELEASE-CHANGELOG (Explicit Opt-In Rotation, R11)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Renames the root CHANGELOG.md's `[Unreleased]` section to a dated version
 * heading and opens a fresh empty one. Deliberately NOT wired into finalize —
 * "what constitutes a release" is a question only the project maintainer can
 * answer (a pushed git tag, an `npm publish`, an App Store submission —
 * magicspec cannot observe any of these), so rotation is an explicit,
 * opt-in action invoked when a real release happens, never a side effect of
 * routine SDD workflow activity.
 */
function runCli() {
    const args = process.argv.slice(2);
    const { values, flags, rest, errors } = parseFlags(args, {
        valueFlags: [
            '--version',
            '--date',
        ],
        boolFlags: [
            '--help',
        ],
    });

    if (flags['--help']) {
        console.log(
            `Usage: ${executorHint()} release-changelog [--version=<version>] [--date=<YYYY-MM-DD>] [--help]`,
        );
        process.exit(0);
    }

    if (errors.length > 0) {
        console.error(`HALT: ${errors[0]}`);
        process.exit(1);
    }

    if (rest.length > 0) {
        console.error(`HALT: Unknown argument '${rest[0]}'.`);
        console.error(
            `Usage: ${executorHint()} release-changelog [--version=<version>] [--date=<YYYY-MM-DD>] [--help]`,
        );
        process.exit(1);
    }

    const projectRoot = resolveProjectRoot();
    const changelogPath = path.join(projectRoot, 'CHANGELOG.md');
    const version = values['--version'] || readVersion(statePath(projectRoot, '.version')).version;
    const date = values['--date'] || new Date().toISOString().slice(0, 10);

    // A malformed value would be written into the changelog heading before anyone saw it.
    if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
        console.error(`HALT: '${version}' is not a version (expected X.Y.Z).`);
        process.exit(1);
    }
    const parsedDate = new Date(`${date}T00:00:00Z`);
    const isCalendarDate =
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === date;
    if (!isCalendarDate) {
        console.error(`HALT: '${date}' is not a calendar date (expected YYYY-MM-DD).`);
        process.exit(1);
    }

    const result = releaseUnreleased(changelogPath, version, date);

    if (!result.hadUnreleased) {
        console.log('[release-changelog] No [Unreleased] section found — nothing to rotate.');
        process.exit(0);
    }
    if (!result.written) {
        console.log(`[release-changelog] No changes written for [${version}] - ${date} (dry-run).`);
        process.exit(0);
    }
    console.log(
        `[release-changelog] Rotated [Unreleased] → [${version}] - ${date}. Fresh [Unreleased] opened.`,
    );
    process.exit(0);
}

if (require.main === module) {
    runCli();
}

module.exports = {
    runCli,
};
