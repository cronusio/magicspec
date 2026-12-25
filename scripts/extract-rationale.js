#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('extract-rationale', module);

const fs = require('fs');
const path = require('path');
const {
    normalizePath,
    loadGitignore,
    resolveProjectRoot,
    engineRoot,
    compilePathEntry,
    isSkippedDir,
    readOptionValue,
    STATE_DIR_NAME,
    BUILD_NOISE_DIRS,
} = require('./utils');
const { isRegisteredWorkspace } = require('./lib/doc-set-state');
const { holdingRow, mapPathsOf } = require('./lib/doc-set-coverage');

// Every path below is relative to the project root: run from there whatever directory the caller is in.
process.chdir(resolveProjectRoot());

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION & ARGUMENTS
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const jsonOutput = args.includes('--json');

const scopeOverride = readOptionValue(args, '--scope');

// ───────────────────────────────────────────────────────────────────────────
// Constants
// ───────────────────────────────────────────────────────────────────────────

/**
 * Shared build-noise floor plus this scanner's domain excludes.
 * The SDD layer (`.magicspec`), the read-only engine folder, and agent-host
 * directories are not user product code: a marker found there is never
 * "shadow logic" the user should record in the document set, so they are
 * excluded from the rationale scan by design.
 */
const SKIP_DIRS = new Set([
    ...BUILD_NOISE_DIRS,
    STATE_DIR_NAME,
    '.references',
    '.agents',
    '.claude',
    '.gemini',
    '.codex',
    '.qwen',
    '.kilocode',
    '.lingma',
]);

/**
 * The engine folder is read-only to the project and is not its source, wherever it
 * lies: by its real location and by the path it was started through (a link).
 */
const ENGINE_DIRS = new Set(
    [
        engineRoot(),
        process.env.MAGIC_ENGINE_DIR,
    ]
        .filter(Boolean)
        .map((d) => path.resolve(d)),
);

/** Supported source file extensions for rationale extraction. */
const SOURCE_EXTENSIONS = new Set([
    '.js',
    '.ts',
    '.py',
    '.go',
    '.rs',
    '.java',
    '.c',
    '.cpp',
    '.rb',
    '.sh',
    '.ps1',
]);

/** Rationale marker keywords (upper-case canonical form). */
const MARKERS = [
    'NOTE',
    'WHY',
    'HACK',
    'IMPORTANT',
    'TODO',
    'FIXME',
    'SAFETY',
    'WARN',
    'PERF',
];

/**
 * Extensions that use hash-prefixed comments (`# MARKER:`).
 * All others use double-slash comments (`// MARKER:`).
 */
const HASH_COMMENT_EXTENSIONS = new Set([
    '.py',
    '.sh',
    '.ps1',
    '.rb',
]);

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Build a RegExp that matches rationale markers for a given file extension.
 *
 * For hash-comment languages: `# NOTE: ...`, `# WHY: ...`, etc.
 * For slash-comment languages: `// NOTE: ...`, `// WHY: ...`, etc.
 *
 * The regex is case-insensitive for the marker keyword and captures:
 *   group 1 — the marker keyword
 *   group 2 — the text after the marker
 *
 * @param {string} ext - File extension (e.g., `.js`, `.py`).
 * @returns {RegExp} Compiled regular expression.
 */
function buildPattern(ext) {
    const prefix = HASH_COMMENT_EXTENSIONS.has(ext) ? '#' : '\\/\\/';
    const markerGroup = MARKERS.join('|');
    return new RegExp(`${prefix}\\s*(${markerGroup}):\\s*(.+)`, 'i');
}

/**
 * Recursively collect source files from a directory, skipping excluded dirs
 * and anything matched by the project's `.gitignore` (Gitignore Safety).
 *
 * Ignored directories are pruned rather than filtered after the fact, so large
 * build trees (rustdoc `target/doc/`, `node_modules/`) are never descended into.
 *
 * @param {string} dir - Root directory to scan.
 * @param {function(string): boolean} isIgnored - Gitignore predicate over root-relative paths.
 * @param {string[]} [results=[]] - Accumulator for recursive calls.
 * @returns {string[]} Array of absolute file paths.
 */
function collectSourceFiles(dir, isIgnored, results = []) {
    let entries;
    try {
        entries = fs.readdirSync(dir, {
            withFileTypes: true,
        });
    } catch {
        return results;
    }

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        const relPath = normalizePath(path.relative('.', fullPath));

        if (isIgnored(relPath)) continue;

        if (entry.isDirectory()) {
            if (
                isSkippedDir(SKIP_DIRS, entry.name, relPath) ||
                ENGINE_DIRS.has(path.resolve(fullPath))
            )
                continue;
            collectSourceFiles(fullPath, isIgnored, results);
        } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (SOURCE_EXTENSIONS.has(ext)) {
                results.push(fullPath);
            }
        }
    }

    return results;
}

/**
 * The map rows of every registered document set: a file one of them holds is covered.
 *
 * @returns {import('./lib/doc-set-coverage').MapRow[]}
 */
function loadMapRows() {
    let workspaces;
    try {
        const registry = fs.readFileSync(path.join(STATE_DIR_NAME, 'workspace.json'), 'utf8');
        workspaces = JSON.parse(registry).workspaces ?? {};
    } catch {
        return [];
    }
    return Object.keys(workspaces)
        .map((name) => path.join(STATE_DIR_NAME, name))
        .filter((dir) => isRegisteredWorkspace(dir))
        .flatMap((dir) => mapPathsOf(dir, process.cwd()));
}

// ═══════════════════════════════════════════════════════════════════════════
// SCANNING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Determine the list of directories to scan based on scope configuration.
 *
 * Priority: --scope flag > MAGIC_WORKSPACE_SCOPE env var > project root.
 *
 * @returns {string[]} Array of directory paths to scan.
 */
function resolveScanDirs() {
    if (scopeOverride) {
        return scopeOverride
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }

    const envScope = process.env.MAGIC_WORKSPACE_SCOPE;
    if (envScope) {
        return envScope
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }

    return [
        '.',
    ];
}

/**
 * Collects source files selected by the configured paths and records unmatched patterns.
 *
 * @param {string[]} scanDirs - Directories or patterns to scan.
 * @param {function(string): boolean} isIgnored - Gitignore predicate.
 * @param {Array<{type: string, message: string, fix: string}>} warnings - Warnings to extend.
 * @returns {string[]} Unique absolute file paths in scope order.
 */
function collectScopedFiles(scanDirs, isIgnored, warnings) {
    const collected = new Set();
    /** The project is walked once only when a scope entry is not a plain existing path. */
    let wholeProject = null;
    for (const dir of scanDirs) {
        const entry = compilePathEntry(dir);
        if (addExistingScopeFiles(dir, entry, isIgnored, collected)) continue;

        wholeProject = wholeProject || collectSourceFiles('.', isIgnored, []);
        const hits = wholeProject.filter((absolutePath) =>
            entry.test(normalizePath(path.relative('.', absolutePath))),
        );
        if (hits.length === 0) {
            warnings.push({
                type: 'SCOPE_NO_MATCH',
                message: `Scope entry '${dir}' matches no source file in the project.`,
                fix: 'Correct the entry in workspace.json (a folder, a file, or a pattern with * and **).',
            });
        }
        for (const file of hits) collected.add(file);
    }
    return [
        ...collected,
    ];
}

/**
 * Adds files from an existing literal scope entry, if it is not a pattern.
 *
 * @param {string} dir - Scope entry.
 * @param {ReturnType<typeof compilePathEntry>} entry - Compiled scope entry.
 * @param {function(string): boolean} isIgnored - Gitignore predicate.
 * @param {Set<string>} collected - File paths to extend.
 * @returns {boolean} Whether the literal entry was handled.
 */
function addExistingScopeFiles(dir, entry, isIgnored, collected) {
    if (entry.isPattern || !fs.existsSync(dir)) return false;
    if (fs.statSync(dir).isDirectory()) {
        for (const file of collectSourceFiles(dir, isIgnored, [])) collected.add(file);
    } else if (SOURCE_EXTENSIONS.has(path.extname(dir).toLowerCase())) {
        collected.add(path.resolve(dir));
    }
    return true;
}

/**
 * Records one rationale marker and its coverage side effects.
 *
 * @param {string} relPath - Project-relative source path.
 * @param {number} line - One-based source line.
 * @param {string} marker - Upper-case marker name.
 * @param {string} text - Marker text.
 * @param {import('./lib/doc-set-coverage').MapRow[]} rows - The map rows of the sets.
 * @param {object[]} rationale - Findings to extend.
 * @param {Set<string>} filesWithRationale - Source files with findings.
 * @param {Map<string, number>} markerDist - Marker counts.
 * @param {Map<string, {count: number, markers: Set<string>}>} shadowFiles - Uncovered findings by file.
 * @returns {void}
 */
function recordRationaleMarker(
    relPath,
    line,
    marker,
    text,
    rows,
    rationale,
    filesWithRationale,
    markerDist,
    shadowFiles,
) {
    const unit = holdingRow(rows, relPath)?.address ?? null;
    const covered = unit !== null;
    rationale.push({
        file: relPath,
        line,
        marker,
        text,
        covered,
        unit,
    });
    filesWithRationale.add(relPath);
    markerDist.set(marker, (markerDist.get(marker) || 0) + 1);
    if (covered) return;
    if (!shadowFiles.has(relPath)) {
        shadowFiles.set(relPath, {
            count: 0,
            markers: new Set(),
        });
    }
    const entry = shadowFiles.get(relPath);
    entry.count++;
    entry.markers.add(marker);
}

/**
 * Reads and scans one source file for rationale marker comments.
 *
 * @param {string} absPath - Absolute source path.
 * @param {import('./lib/doc-set-coverage').MapRow[]} rows - The map rows of the sets.
 * @param {object[]} rationale - Findings to extend.
 * @param {Set<string>} filesWithRationale - Source files with findings.
 * @param {Map<string, number>} markerDist - Marker counts.
 * @param {Map<string, {count: number, markers: Set<string>}>} shadowFiles - Uncovered findings by file.
 * @returns {void}
 */
function scanSourceFile(absPath, rows, rationale, filesWithRationale, markerDist, shadowFiles) {
    let content;
    try {
        content = fs.readFileSync(absPath, 'utf8');
    } catch {
        return;
    }

    const relPath = normalizePath(path.relative('.', absPath));
    const pattern = buildPattern(path.extname(absPath).toLowerCase());
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(pattern);
        if (!match) continue;
        recordRationaleMarker(
            relPath,
            i + 1,
            match[1].toUpperCase(),
            match[2].trim(),
            rows,
            rationale,
            filesWithRationale,
            markerDist,
            shadowFiles,
        );
    }
}

/**
 * Builds the uncovered-file summary in first-seen order.
 *
 * @param {Map<string, {count: number, markers: Set<string>}>} shadowFiles - Uncovered findings by file.
 * @returns {object[]} Shadow-logic entries.
 */
function buildShadowLogic(shadowFiles) {
    const shadowLogic = [];
    for (const [file, info] of shadowFiles) {
        shadowLogic.push({
            file,
            count: info.count,
            markers: [
                ...info.markers,
            ],
            suggestion: 'Record these design decisions in a binding unit and its map row',
        });
    }
    return shadowLogic;
}

/**
 * Builds the rationale totals and marker distribution.
 *
 * @param {object[]} rationale - All rationale findings.
 * @param {Set<string>} filesWithRationale - Source files with findings.
 * @param {Map<string, {count: number, markers: Set<string>}>} shadowFiles - Uncovered findings by file.
 * @param {Map<string, number>} markerDist - Marker counts.
 * @returns {object} Summary values for the report.
 */
function buildRationaleSummary(rationale, filesWithRationale, shadowFiles, markerDist) {
    const coveredCount = rationale.filter((finding) => finding.covered).length;
    return {
        total_rationale: rationale.length,
        covered_rationale: coveredCount,
        shadow_rationale: rationale.length - coveredCount,
        files_with_rationale: filesWithRationale.size,
        shadow_files: shadowFiles.size,
        marker_distribution: Object.fromEntries(
            [
                ...markerDist.entries(),
            ].sort((a, b) => b[1] - a[1]),
        ),
    };
}

/**
 * Scan source files for rationale-bearing comments.
 *
 * @param {string[]} scanDirs - Directories to scan.
 * @param {import('./lib/doc-set-coverage').MapRow[]} rows - The map rows of the sets.
 * @returns {{ rationale: object[], shadow_logic: object[], summary: object, warnings: object[] }}
 */
function scan(scanDirs, rows) {
    /** @type {object[]} */
    const rationale = [];
    /** @type {Map<string, { count: number, markers: Set<string> }>} */
    const shadowFiles = new Map();
    /** @type {Map<string, number>} */
    const markerDist = new Map();
    const filesWithRationale = new Set();
    const isIgnored = loadGitignore('.');
    /** @type {Array<{type: string, message: string, fix: string}>} */
    const warnings = [];
    const files = collectScopedFiles(scanDirs, isIgnored, warnings);
    for (const absPath of files) {
        scanSourceFile(absPath, rows, rationale, filesWithRationale, markerDist, shadowFiles);
    }
    const shadow_logic = buildShadowLogic(shadowFiles);
    const summary = buildRationaleSummary(rationale, filesWithRationale, shadowFiles, markerDist);

    return {
        rationale,
        shadow_logic,
        summary,
        warnings,
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// OUTPUT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Print a human-readable summary of rationale extraction results.
 *
 * @param {{ rationale: object[], shadow_logic: object[], summary: object, warnings: object[] }} result
 */
function printHumanReadable(result) {
    const { summary, shadow_logic, rationale, warnings } = result;

    console.log('Rationale Extraction Report');
    console.log('===========================\n');

    for (const w of warnings || []) console.log(`WARNING ${w.type}: ${w.message}`);
    if (warnings && warnings.length > 0) console.log('');

    console.log(`Total rationale comments : ${summary.total_rationale}`);
    console.log(`Covered by map rows      : ${summary.covered_rationale}`);
    console.log(`Shadow logic (uncovered) : ${summary.shadow_rationale}`);
    console.log(`Files with rationale     : ${summary.files_with_rationale}`);
    console.log(`Shadow files             : ${summary.shadow_files}`);

    // Marker distribution
    const dist = summary.marker_distribution;
    if (Object.keys(dist).length > 0) {
        console.log('\nMarker Distribution:');
        for (const [marker, count] of Object.entries(dist)) {
            console.log(`  ${marker.padEnd(12)} ${count}`);
        }
    }

    // Shadow logic details
    if (shadow_logic.length > 0) {
        console.log('\nShadow Logic (uncovered files):');
        for (const entry of shadow_logic) {
            console.log(`  ${entry.file} (${entry.count} comments: ${entry.markers.join(', ')})`);
        }
        console.log('\n  These files contain design decisions no map row holds.');
        console.log('  Consider running /magicspec spec to record them.');
    }

    // Covered rationale details
    const covered = rationale.filter((r) => r.covered);
    if (covered.length > 0) {
        console.log('\nCovered Rationale:');
        for (const r of covered) {
            console.log(`  ${r.file}:${r.line} [${r.marker}] ${r.text}`);
            console.log(`    -> map: ${r.unit}`);
        }
    }

    if (summary.total_rationale === 0) {
        console.log('\nNo rationale comments found in scanned files.');
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// EXECUTION
// ═══════════════════════════════════════════════════════════════════════════

const scanDirs = resolveScanDirs();
const result = scan(scanDirs, loadMapRows());

if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
} else {
    printHumanReadable(result);
}

process.exit(0);
