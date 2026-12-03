#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('archive-phases', module);

const path = require('path');
const {
    resolveProjectRoot,
    executorHint,
    runMain,
    STATE_DIR_NAME,
    unregisteredWorkspaceMessage,
} = require('./utils');
const { findArchiveCandidates, archiveCompletedPhases } = require('./lib/phase-archiver');
const { isDocSetWorkspace, nothingWritten } = require('./lib/doc-set-state');

// ═══════════════════════════════════════════════════════════════════════════
// ARCHIVE PHASES (CLI Entry Point)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * CLI wrapper for phase archival.
 *
 * Scans the active workspace tasks/ directory for completed phase workbooks
 * (status: Done + all checkboxes checked) and moves them to archives/tasks/.
 * Updates TASKS.md link references accordingly.
 *
 * A workbook is recognized by name as `phase-{N}[{track}].md` (phase-files.js).
 * Markdown files in tasks/ that do not take that shape are listed on the way
 * out instead of being dropped without comment: the question this command
 * answers when it archives nothing is "why not?", and "I never looked at that
 * file" is a different answer from "I read it and it was not eligible".
 *
 * Flags:
 *   --dry-run   Preview operations without writing anything.
 *   --check     Exit 1 (with advisory message) if unarchived completed phases
 *               exist. Intended for use in pre-commit hooks — non-blocking
 *               (exits 0 even when candidates are found, only prints a notice).
 *
 * Environment:
 *   MAGIC_WORKSPACE_DIR   Set by executor.js; determines the active workspace dir.
 *   MAGIC_DRY_RUN=1    Alternative dry-run activation.
 */

// ───────────────────────────────────────────────────────────────────────────
// Argument Parsing
// ───────────────────────────────────────────────────────────────────────────

/**
 * @returns {{ dryRun: boolean, check: boolean }}
 */
function parseArgs() {
    const args = process.argv.slice(2);
    return {
        dryRun: args.includes('--dry-run'),
        check: args.includes('--check'),
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Reporting
// ───────────────────────────────────────────────────────────────────────────

/**
 * Names the Markdown files in tasks/ that are not phase workbooks.
 *
 * Advisory only — these files are never archived and nothing here fails. The
 * point is that the scanner accounts for every file it saw. Deliberately not
 * emitted on the `--check` path: that runs in the pre-commit hook, whose job
 * is to nag about pending archival, not to lint naming on every commit.
 *
 * @param {string[]} unrecognized - Filenames that matched no phase shape.
 */
function reportUnrecognized(unrecognized) {
    if (!unrecognized || unrecognized.length === 0) return;
    console.log(
        '[Archive] Not phase workbooks, so not considered (expected phase-{N}[{track}].md):',
    );
    for (const file of unrecognized) {
        console.log(`  ↷ ${file}`);
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Folders With Nothing To Archive
// ───────────────────────────────────────────────────────────────────────────

/**
 * The exit code of a run that archives nothing because of what the folder is: an unregistered
 * workspace ends it with 1; a set, which keeps its done milestones in plan.md, with 0 — its
 * pre-commit check says nothing, since nothing of it is ever pending.
 *
 * @param {string} wsDir - The folder of the workspace.
 * @param {boolean} quiet - Whether this is the check the pre-commit hook runs.
 * @returns {number|null} The exit code, or null for a 3.x workspace to archive.
 */
function nothingToArchive(wsDir, quiet) {
    const unregistered = unregisteredWorkspaceMessage(wsDir);
    if (unregistered) {
        console.error(`HALT: ${unregistered}`);
        return 1;
    }
    if (!isDocSetWorkspace(wsDir)) return null;
    if (!quiet) console.log(nothingWritten('Archive', wsDir, 'done milestones stay in plan.md'));
    return 0;
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Prints the pending archival notice used by the pre-commit check.
 *
 * @param {string} wsDir - Workspace directory.
 * @returns {number} The check mode exit code.
 */
function runCheck(wsDir) {
    const candidates = findArchiveCandidates(wsDir);
    if (candidates.length > 0) {
        console.log(
            `[Archive] Notice: ${candidates.length} completed phase(s) pending archival: ` +
                candidates.map((c) => c.file).join(', '),
        );
        console.log(`[Archive] Run /magicspec run or: ${executorHint()} archive-phases`);
    }
    return 0;
}

/**
 * Prints the archive operation result in its established order.
 *
 * @param {{archived: Array<{file: string, name?: string}>, skipped: string[], unrecognized: string[]}} result
 * @returns {void}
 */
function reportArchiveResult({ archived, skipped, unrecognized }) {
    if (archived.length === 0 && skipped.length === 0) {
        console.log('[Archive] No completed phases to archive.');
        reportUnrecognized(unrecognized);
        return;
    }

    if (archived.length > 0) {
        console.log(`[Archive] Archived ${archived.length} phase(s):`);
        for (const { file, name } of archived) {
            console.log(`  ✅ ${file}${name ? ` — ${name}` : ''}`);
        }
    }

    if (skipped.length > 0) {
        console.log(`[Archive] Skipped ${skipped.length} (already in archives/):`);
        for (const file of skipped) {
            console.log(`  ⚠ ${file}`);
        }
    }

    reportUnrecognized(unrecognized);
}

/**
 * Entry point.
 *
 * @returns {number} Exit code.
 */
function main() {
    const opts = parseArgs();
    if (opts.dryRun) process.env.MAGIC_DRY_RUN = '1';

    const projectRoot = resolveProjectRoot();
    const designDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
    const wsDir = path.resolve(projectRoot, designDir);

    const stop = nothingToArchive(wsDir, opts.check);
    if (stop !== null) return stop;
    if (opts.check) return runCheck(wsDir);

    const result = archiveCompletedPhases(wsDir, {
        dryRun: opts.dryRun,
    });
    reportArchiveResult(result);

    return 0;
}

runMain('archive-phases', main);
