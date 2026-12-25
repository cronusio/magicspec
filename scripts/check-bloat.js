#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('check-bloat', module);

const fs = require('fs');
const path = require('path');
const { resolveProjectRoot, runMain, STATE_DIR_NAME } = require('./utils');
const { settingGroup } = require('./lib/settings');

// ═══════════════════════════════════════════════════════════════════════════
// CHECK BLOAT (Context-Economy Advisory)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Scans the component files (`spec/`), the task files and the working documents of a workspace
 * (product, rules, plan, changes, live state) for excessive size. Emits advisory signals
 * (non-halting) to guide decomposition before token overhead accumulates in agent context
 * windows.
 *
 * Default thresholds:
 *   Spec:  > 300 lines → SPEC_BLOAT   | > 500 lines → SPEC_DECOMPOSE
 *   Task:  > 250 lines → TASK_BLOAT   | > 400 lines → TASK_DECOMPOSE
 *   Doc:   > 30 KB     → DOC_BLOAT    | > 60 KB     → DOC_DECOMPOSE
 *
 * A project may change them in `.magicspec/settings.json`:
 *   { "bloat": { "spec": { "soft": 300, "hard": 500 }, "task": { "soft": 250, "hard": 400 },
 *                "doc": { "soft": 30, "hard": 60 } } }
 * An omitted key keeps its default, and a threshold of 0 turns that signal off.
 * Component files are scanned in every subdirectory of `spec/`, task files in every
 * `stack/{stack}/tasks/`. The doc limits are kilobytes, because a document read whole costs its
 * size, not its line count.
 *
 * Environment:
 *   MAGIC_WORKSPACE_DIR   Set by executor.js; determines the active workspace dir.
 *
 * Flags:
 *   --json   Emit JSON instead of human-readable text.
 */

/**
 * The working documents of a workspace, and what shrinks each. No remedy takes an entry out: the
 * tasks and units cite each change, and a `Done` line is the only record of finished work.
 */
const WORKING_DOCS = [
    {
        name: 'product.md',
        remedy: '/magicspec spec amend to move detail into the component files',
    },
    {
        name: 'rules.md',
        remedy: '/magicspec rule to consolidate overlapping rules',
    },
    {
        name: 'plan.md',
        remedy: '/magicspec plan to shorten the lines of the finished milestones',
    },
    {
        name: 'changes.md',
        remedy: '/magicspec spec amend to shorten the text of the built changes; every entry stays, because tasks and units cite it',
    },
    {
        name: 'memory/state.md',
        remedy: 'update-state --done {address} --outcome "{shorter text}" --correct for the longest outcomes; every Done line stays, because it is the record of finished work',
    },
];

// ───────────────────────────────────────────────────────────────────────────
// Helpers
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} filePath
 * @returns {number} Line count.
 */
function countLines(filePath) {
    return fs.readFileSync(filePath, 'utf8').split('\n').length;
}

/**
 * @returns {{ json: boolean }}
 */
function parseArgs() {
    return {
        json: process.argv.includes('--json'),
    };
}

/**
 * Reads the thresholds: the defaults, with whatever the settings set under `bloat`.
 *
 * @param {string} projectRoot - Absolute path of the project root.
 * @returns {{ spec: { soft: number, hard: number }, task: { soft: number, hard: number }, doc: { soft: number, hard: number } }}
 */
function loadThresholds(projectRoot) {
    const held = settingGroup(projectRoot, 'bloat');
    /** @param {string} kind */
    const pair = (kind) => ({
        soft: held[`${kind}.soft`],
        hard: held[`${kind}.hard`],
    });
    return {
        spec: pair('spec'),
        task: pair('task'),
        doc: pair('doc'),
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Scan
// ───────────────────────────────────────────────────────────────────────────

/**
 * Lists the files of a directory whose names match a pattern, as paths relative
 * to it, optionally descending into subdirectories.
 *
 * @param {string} dir - Directory to list.
 * @param {RegExp} pattern - Filename pattern filter.
 * @param {boolean} recursive - Whether to descend into subdirectories.
 * @returns {string[]} Relative paths with forward slashes, sorted.
 */
function listFiles(dir, pattern, recursive) {
    const found = [];
    for (const entry of fs.readdirSync(dir, {
        withFileTypes: true,
    })) {
        if (entry.isDirectory()) {
            if (!recursive) continue;
            for (const nested of listFiles(path.join(dir, entry.name), pattern, true)) {
                found.push(`${entry.name}/${nested}`);
            }
        } else if (pattern.test(entry.name)) {
            found.push(entry.name);
        }
    }
    return found.sort();
}

/**
 * Scans a directory for files matching a pattern and records threshold violations.
 * A threshold of 0 turns its signal off.
 *
 * @param {string} dir - Directory to scan.
 * @param {RegExp} pattern - Filename pattern filter.
 * @param {'spec'|'task'} kind - Which threshold set to apply.
 * @param {string} relPrefix - Prefix for relative paths in the report.
 * @param {Array} issues - Accumulator for found issues.
 * @param {{ soft: number, hard: number }} limits - Thresholds for this kind.
 * @param {boolean} [recursive] - Whether to descend into subdirectories.
 */
function scanDir(dir, pattern, kind, relPrefix, issues, limits, recursive = false) {
    if (!fs.existsSync(dir)) return;

    for (const file of listFiles(dir, pattern, recursive)) {
        const filePath = path.join(dir, file);
        const lines = countLines(filePath);
        const relPath = `${relPrefix}/${file}`;

        if (limits.hard > 0 && lines > limits.hard) {
            issues.push({
                type: `${kind.toUpperCase()}_DECOMPOSE`,
                file: relPath,
                lines,
                limit: limits.hard,
            });
        } else if (limits.soft > 0 && lines > limits.soft) {
            issues.push({
                type: `${kind.toUpperCase()}_BLOAT`,
                file: relPath,
                lines,
                limit: limits.soft,
            });
        }
    }
}

/**
 * Builds a size finding for a working document when it exceeds a configured threshold.
 *
 * @param {{ name: string, remedy: string }} doc - A working-document descriptor.
 * @param {string} wsDir - Active workspace directory.
 * @param {string} designDir - Workspace path used in the report.
 * @param {{soft: number, hard: number}} limits - Size limits in kilobytes.
 * @returns {object|null} The finding, or null when the document is absent or within limits.
 */
function documentSizeIssue(doc, wsDir, designDir, limits) {
    const filePath = path.join(wsDir, doc.name);
    if (!fs.existsSync(filePath)) return null;

    const bytes = fs.statSync(filePath).size;
    const kb = bytes / 1024;
    const tier =
        limits.hard > 0 && kb > limits.hard
            ? {
                  type: 'DOC_DECOMPOSE',
                  limit: limits.hard,
              }
            : limits.soft > 0 && kb > limits.soft
              ? {
                    type: 'DOC_BLOAT',
                    limit: limits.soft,
                }
              : null;
    if (!tier) return null;
    return {
        ...tier,
        file: `${designDir}/${doc.name}`,
        bytes,
        tokens: Math.round(bytes / 3.5),
        remedy: doc.remedy,
    };
}

/**
 * Records the working documents whose size passes the doc thresholds (kilobytes).
 * A threshold of 0 turns its signal off. A document that does not exist is skipped.
 *
 * @param {string} wsDir - Absolute path of the active workspace folder.
 * @param {string} designDir - Workspace folder as the report names it.
 * @param {Array} issues - Accumulator for found issues.
 * @param {{ soft: number, hard: number }} limits - Thresholds in kilobytes.
 */
function scanDocuments(wsDir, designDir, issues, limits) {
    for (const doc of WORKING_DOCS) {
        const issue = documentSizeIssue(doc, wsDir, designDir, limits);
        if (issue) issues.push(issue);
    }
}

/**
 * @param {string} wsDir - Absolute path of the active workspace folder.
 * @returns {string[]} The task folders of its stacks, relative to the workspace.
 */
function taskFolders(wsDir) {
    try {
        return fs
            .readdirSync(path.join(wsDir, 'stack'), {
                withFileTypes: true,
            })
            .filter((entry) => entry.isDirectory())
            .map((entry) => `stack/${entry.name}/tasks`)
            .sort();
    } catch {
        return [];
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

function main() {
    const opts = parseArgs();
    const projectRoot = resolveProjectRoot();
    const designDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
    const wsDir = path.resolve(projectRoot, designDir);

    const issues = [];
    const limits = loadThresholds(projectRoot);

    scanDir(path.join(wsDir, 'spec'), /\.md$/, 'spec', 'spec', issues, limits.spec, true);
    for (const folder of taskFolders(wsDir))
        scanDir(path.join(wsDir, folder), /\.md$/, 'task', folder, issues, limits.task);
    scanDocuments(wsDir, designDir, issues, limits.doc);

    if (opts.json) {
        process.stdout.write(
            JSON.stringify(
                {
                    workspace: designDir,
                    issues,
                },
                null,
                2,
            ) + '\n',
        );
        return 0;
    }

    if (issues.length === 0) {
        console.log('✅ No bloat detected. All component and task files are within size limits.');
        return 0;
    }

    console.log(`⚠ Bloat Report — ${issues.length} issue(s) in ${designDir}:\n`);
    for (const issue of issues) {
        const icon = issue.type.endsWith('_DECOMPOSE') ? '🔴' : '🟡';
        if (issue.type.startsWith('DOC_')) {
            console.log(
                `  ${icon} [${issue.type}] ${issue.file} — ${(issue.bytes / 1024).toFixed(0)} KB, ~${issue.tokens} tokens per read (limit: ${issue.limit} KB)`,
            );
            console.log(`     → ${issue.remedy}`);
            continue;
        }
        console.log(
            `  ${icon} [${issue.type}] ${issue.file} — ${issue.lines} lines (limit: ${issue.limit})`,
        );
        if (issue.type.startsWith('SPEC_')) {
            console.log(
                `     → /magicspec spec amend ${path.basename(issue.file, '.md')} to split the component`,
            );
        } else {
            console.log(
                `     → /magicspec plan to split milestone ${path.basename(issue.file, '.md')}`,
            );
        }
    }
    console.log('');

    return 0;
}

runMain('check-bloat', main);
