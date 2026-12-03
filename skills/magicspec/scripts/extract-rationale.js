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
    PATH_PATTERN_CHARS,
    isSkippedDir,
    readOptionValue,
    STATE_DIR_NAME,
    BUILD_NOISE_DIRS,
} = require('./utils');
const { parseCanonicalRefs } = require('./lib/canonical-refs');

// Every path below is relative to the project root: run from there whatever directory the caller is in.
process.chdir(resolveProjectRoot());

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION & ARGUMENTS
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const jsonOutput = args.includes('--json');

const scopeOverride = readOptionValue(args, '--scope');

const designDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;

// ───────────────────────────────────────────────────────────────────────────
// Constants
// ───────────────────────────────────────────────────────────────────────────

/**
 * Shared build-noise floor plus this scanner's domain excludes.
 * The SDD layer (`.magicspec`), the read-only engine folder, and agent-host
 * directories are not user product code: a marker found there is never
 * "shadow logic" the user should formalize into a specification, so they are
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
 * and anything matched by the project's `.gitignore` (Invariant 7).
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
 * Parse all specification files in the design directory and extract
 * Canonical Reference paths.
 *
 * Specifications live under `{designDir}/specifications/*.md`.
 * Each spec may contain a "## Canonical References" section with a
 * markdown table whose first column holds file/directory paths.
 *
 * @param {string} baseDesignDir - The design directory (e.g., `.magicspec/{workspace}`).
 * @returns {Map<string, string>} Map from normalized file path to spec filename.
 */
function loadCanonicalReferences(baseDesignDir) {
    /** @type {Map<string, string>} */
    const refMap = new Map();

    // Collect spec dirs to search — workspace-specific + root .magicspec/
    const specDirs = [
        path.join(baseDesignDir, 'specifications'),
    ];

    // Also search root .magicspec/ specifications when workspace is nested
    if (baseDesignDir !== STATE_DIR_NAME) {
        addRootAndSiblingSpecDirs(specDirs);
    }

    for (const specDir of specDirs) collectSpecReferences(specDir, refMap);

    return refMap;
}

/**
 * Adds root specifications and sibling workspace specification directories to a search list.
 *
 * @param {string[]} specDirs - Specification directories in search order.
 * @returns {void}
 */
function addRootAndSiblingSpecDirs(specDirs) {
    specDirs.push(path.join(STATE_DIR_NAME, 'specifications'));

    // Search sibling workspaces listed in workspace.json.
    const wsJsonPath = path.join(STATE_DIR_NAME, 'workspace.json');
    if (!fs.existsSync(wsJsonPath)) return;
    try {
        const wsConfig = JSON.parse(fs.readFileSync(wsJsonPath, 'utf8'));
        const workspaces = wsConfig.workspaces || {};
        for (const wsName of Object.keys(workspaces)) {
            const wsSpecDir = path.join(STATE_DIR_NAME, wsName, 'specifications');
            if (!specDirs.includes(wsSpecDir)) specDirs.push(wsSpecDir);
        }
    } catch {
        // Ignore parse errors.
    }
}

/**
 * Reads markdown specification files in one directory and adds their canonical references.
 *
 * @param {string} specDir - Directory containing specification files.
 * @param {Map<string, string>} refMap - Reference path to specification filename.
 * @returns {void}
 */
function collectSpecReferences(specDir, refMap) {
    if (!fs.existsSync(specDir)) return;
    let files;
    try {
        files = fs.readdirSync(specDir).filter((file) => file.endsWith('.md'));
    } catch {
        return;
    }
    for (const file of files) {
        const content = fs.readFileSync(path.join(specDir, file), 'utf8');
        for (const ref of extractReferencePaths(content)) {
            refMap.set(normalizePath(ref), file);
        }
    }
}

/**
 * Extract file/directory paths from a Canonical References markdown table.
 *
 * The same reader as `analyze-coverage` and `build-spec-graph` (`lib/canonical-refs.js`):
 * the `Path` column found by its header, every code span of a cell its own reference.
 *
 * @param {string} content - Full markdown content of a spec file.
 * @returns {string[]} Array of extracted paths.
 */
function extractReferencePaths(content) {
    return parseCanonicalRefs(content);
}

/** @type {Map<string, ReturnType<typeof compilePathEntry>>} Compiled pattern references, by text. */
const patternCache = new Map();

/**
 * @param {string} refPath - A Canonical Reference that holds a wildcard.
 * @returns {ReturnType<typeof compilePathEntry>} Its compiled matcher.
 */
function patternFor(refPath) {
    if (!patternCache.has(refPath)) patternCache.set(refPath, compilePathEntry(refPath));
    return patternCache.get(refPath);
}

/**
 * Check if a file path is covered by any Canonical Reference.
 *
 * A file is considered covered if its normalized path starts with any
 * registered reference path (supporting both file and directory references).
 *
 * @param {string} filePath - Normalized relative file path.
 * @param {Map<string, string>} refMap - Map of reference path to spec name.
 * @returns {{ covered: boolean, spec: string|null }} Coverage result.
 */
function checkCoverage(filePath, refMap) {
    const normalized = normalizePath(filePath);

    // Direct match
    if (refMap.has(normalized)) {
        return {
            covered: true,
            spec: refMap.get(normalized),
        };
    }

    for (const [refPath, specFile] of refMap) {
        const match = matchCanonicalReference(refPath, normalized, specFile);
        if (match) return match;
    }

    return {
        covered: false,
        spec: null,
    };
}

/**
 * Checks one canonical reference against a normalized project path.
 *
 * @param {string} refPath - Canonical reference path or pattern.
 * @param {string} normalized - Normalized file path being checked.
 * @param {string} specFile - Specification filename owning the reference.
 * @returns {{covered: true, spec: string}|null} Matching coverage result, or null.
 */
function matchCanonicalReference(refPath, normalized, specFile) {
    if (PATH_PATTERN_CHARS.test(refPath)) {
        return patternFor(refPath).test(normalized) ? coveredBySpec(specFile) : null;
    }
    if (refPath.endsWith('/') && normalized.startsWith(refPath)) return coveredBySpec(specFile);
    if (!isExtensionlessDirectoryPrefix(refPath, normalized)) return null;
    return isExistingDirectoryReference(refPath) ? coveredBySpec(specFile) : null;
}

/**
 * Creates the result for a path covered by a specification.
 *
 * @param {string} specFile - Specification filename owning the reference.
 * @returns {{covered: true, spec: string}} Coverage result.
 */
function coveredBySpec(specFile) {
    return {
        covered: true,
        spec: specFile,
    };
}

/**
 * Checks whether an extensionless reference prefixes a descendant path.
 *
 * @param {string} refPath - Canonical reference path.
 * @param {string} normalized - Normalized file path being checked.
 * @returns {boolean} Whether the reference could identify a directory.
 */
function isExtensionlessDirectoryPrefix(refPath, normalized) {
    return !refPath.endsWith('/') && !path.extname(refPath) && normalized.startsWith(refPath + '/');
}

/**
 * Checks whether an extensionless path currently exists as a directory.
 *
 * @param {string} refPath - Candidate directory path.
 * @returns {boolean} Whether the existing path is a directory.
 */
function isExistingDirectoryReference(refPath) {
    try {
        return fs.existsSync(refPath) && fs.statSync(refPath).isDirectory();
    } catch {
        // The path disappeared or stat failed; do not infer directory coverage.
        return false;
    }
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
 * @param {Map<string, string>} refMap - Canonical reference map.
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
    refMap,
    rationale,
    filesWithRationale,
    markerDist,
    shadowFiles,
) {
    const { covered, spec } = checkCoverage(relPath, refMap);
    rationale.push({
        file: relPath,
        line,
        marker,
        text,
        covered,
        spec,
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
 * @param {Map<string, string>} refMap - Canonical reference map.
 * @param {object[]} rationale - Findings to extend.
 * @param {Set<string>} filesWithRationale - Source files with findings.
 * @param {Map<string, number>} markerDist - Marker counts.
 * @param {Map<string, {count: number, markers: Set<string>}>} shadowFiles - Uncovered findings by file.
 * @returns {void}
 */
function scanSourceFile(absPath, refMap, rationale, filesWithRationale, markerDist, shadowFiles) {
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
            refMap,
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
            suggestion: 'Consider creating a specification to formalize these design decisions',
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
 * @param {Map<string, string>} refMap - Canonical reference map.
 * @returns {{ rationale: object[], shadow_logic: object[], summary: object, warnings: object[] }}
 */
function scan(scanDirs, refMap) {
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
        scanSourceFile(absPath, refMap, rationale, filesWithRationale, markerDist, shadowFiles);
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
    console.log(`Covered by specs         : ${summary.covered_rationale}`);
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
        console.log('\n  These files contain design decisions not captured in any specification.');
        console.log('  Consider running /magicspec spec to formalize them.');
    }

    // Covered rationale details
    const covered = rationale.filter((r) => r.covered);
    if (covered.length > 0) {
        console.log('\nCovered Rationale:');
        for (const r of covered) {
            console.log(`  ${r.file}:${r.line} [${r.marker}] ${r.text}`);
            console.log(`    -> spec: ${r.spec}`);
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
const refMap = loadCanonicalReferences(designDir);
const result = scan(scanDirs, refMap);

if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
} else {
    printHumanReadable(result);
}

process.exit(0);
