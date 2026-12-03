#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('generate-context', module);

const fs = require('fs');
const path = require('path');
const {
    normalizePath,
    loadGitignore,
    resolveProjectRoot,
    engineRel,
    compilePathSet,
    isSkippedDir,
    STATE_DIR_NAME,
    BUILD_NOISE_DIRS,
    unregisteredWorkspaceMessage,
} = require('./utils');
const { isDocSetWorkspace, nothingWritten } = require('./lib/doc-set-state');

// Every path below is relative to the project root: run from there whatever directory the caller is in.
process.chdir(resolveProjectRoot());

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION AND PATHS
// ═══════════════════════════════════════════════════════════════════════════

const designDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
const changelogPath = path.join(designDir, 'CHANGELOG.md');
const contextPath = path.join(designDir, 'CONTEXT.md');

// ───────────────────────────────────────────────────────────────────────────
// Directory Check
// ───────────────────────────────────────────────────────────────────────────

const unregistered = unregisteredWorkspaceMessage(designDir);
if (unregistered) {
    console.error(`HALT: ${unregistered}`);
    process.exit(1);
}

if (!fs.existsSync(designDir) || !fs.statSync(designDir).isDirectory()) {
    console.error(`Error: ${designDir} directory not found`);
    process.exit(1);
}

// The documents of a 4.0 workspace are its own map: no context file is written into it.
if (isDocSetWorkspace(path.resolve(designDir))) {
    console.log(nothingWritten('generate-context', designDir, 'its documents are the set itself'));
    process.exit(0);
}

// ═══════════════════════════════════════════════════════════════════════════
// CONTEXT DOCUMENT GENERATION
// ═══════════════════════════════════════════════════════════════════════════

const date = new Date().toISOString().split('T')[0];
let contextContent = `# Project Context\n\n**Generated:** ${date}\n\n## Active Technologies\n\n`;

// ───────────────────────────────────────────────────────────────────────────
// 1. Technology Discovery
// ───────────────────────────────────────────────────────────────────────────

let techList = '';
if (fs.existsSync('package.json')) techList += '- Node.js\n';
if (fs.existsSync('pyproject.toml')) techList += '- Python (uv/poetry/hatch)\n';
if (fs.existsSync('requirements.txt')) techList += '- Python\n';
if (fs.existsSync('Cargo.toml')) techList += '- Rust\n';
if (fs.existsSync('go.mod')) techList += '- Go\n';
if (fs.existsSync('Makefile')) techList += '- Make\n';

if (!techList) {
    contextContent += '- Unknown (no manifest detected)\n';
} else {
    contextContent += techList;
}

// ───────────────────────────────────────────────────────────────────────────
// 2. Project Tree Generation
// ───────────────────────────────────────────────────────────────────────────

contextContent += '\n## Core Project Structure\n\n```plaintext\n';

/**
 * Recursively builds a directory tree representation.
 *
 * @param {string} dir Source directory path.
 * @param {string} prefix Line prefix for indentation.
 * @param {number} currentDepth Current recursion level.
 * @param {number} maxDepth Maximum depth to traverse.
 * @param {string[]} ignores List of folder/file names to skip.
 * @param {string[]|null} [validScopes] Allowed top-level directories, or null for all.
 * @param {function(string): boolean} [isIgnored] Gitignore predicate over root-relative paths.
 * @returns {string} Markdown-formatted directory tree.
 */
function buildTree(
    dir,
    prefix,
    currentDepth,
    maxDepth,
    ignores,
    validScopes = null,
    isIgnored = () => false,
) {
    if (currentDepth > maxDepth) return '';
    const files = readTreeEntries(dir, currentDepth, ignores, validScopes, isIgnored);
    return renderTreeEntries(
        files,
        dir,
        prefix,
        currentDepth,
        maxDepth,
        ignores,
        validScopes,
        isIgnored,
    );
}

/**
 * Reads and filters the entries of one tree directory.
 *
 * @param {string} dir - Directory to scan.
 * @param {number} currentDepth - Current recursion level.
 * @param {string[]} ignores - Names and paths excluded from the tree.
 * @param {string[]|null} validScopes - Allowed top-level paths, or null for all.
 * @param {function(string): boolean} isIgnored - Gitignore predicate for root-relative paths.
 * @returns {string[]} Sorted directory entries, or an empty array when the directory cannot be read.
 */
function readTreeEntries(dir, currentDepth, ignores, validScopes, isIgnored) {
    try {
        const files = fs
            .readdirSync(dir)
            .filter((file) => isTreeEntryIncluded(dir, file, currentDepth, ignores, isIgnored))
            .sort();
        return filterTreeScopes(files, currentDepth, validScopes);
    } catch {
        return [];
    }
}

/**
 * Applies the directory-entry filters before scope filtering.
 *
 * @param {string} dir - Directory being scanned.
 * @param {string} file - Entry name.
 * @param {number} currentDepth - Current recursion level.
 * @param {string[]} ignores - Names and paths excluded from the tree.
 * @param {function(string): boolean} isIgnored - Gitignore predicate for root-relative paths.
 * @returns {boolean} Whether the entry should be included.
 */
function isTreeEntryIncluded(dir, file, currentDepth, ignores, isIgnored) {
    // Landmark roots bypass every hiding mechanism at depth 1, including gitignore rules.
    if (currentDepth === 1 && FORCE_VISIBLE_ROOTS.has(file)) return true;
    const relativePath = normalizePath(path.relative('.', path.join(dir, file)));
    if (isSkippedDir(ignores, file, relativePath)) return false;
    return !isIgnored(relativePath);
}

/**
 * Applies the workspace scope filter to sorted root entries.
 *
 * @param {string[]} files - Sorted directory entries.
 * @param {number} currentDepth - Current recursion level.
 * @param {string[]|null} validScopes - Allowed top-level paths, or null for all.
 * @returns {string[]} Entries allowed by the scope.
 */
function filterTreeScopes(files, currentDepth, validScopes) {
    if (currentDepth !== 1 || !validScopes || validScopes.length === 0) return files;
    // `src`, `src/` and `src/**` all keep the `src` folder.
    const scopeSet = compilePathSet(validScopes);
    return files.filter((file) => FORCE_VISIBLE_ROOTS.has(file) || scopeSet.mayContain(file));
}

/**
 * Renders the sorted entries in one directory.
 *
 * @param {string[]} files - Sorted entries to render.
 * @param {string} dir - Directory being rendered.
 * @param {string} prefix - Current line prefix for indentation.
 * @param {number} currentDepth - Current recursion level.
 * @param {number} maxDepth - Maximum recursion level.
 * @param {string[]} ignores - Names and paths excluded from the tree.
 * @param {string[]|null} validScopes - Allowed top-level paths, or null for all.
 * @param {function(string): boolean} isIgnored - Gitignore predicate for root-relative paths.
 * @returns {string} Markdown-formatted tree entries.
 */
function renderTreeEntries(
    files,
    dir,
    prefix,
    currentDepth,
    maxDepth,
    ignores,
    validScopes,
    isIgnored,
) {
    let result = '';
    for (let i = 0; i < files.length; i++) {
        result += renderTreeEntry(
            files[i],
            i === files.length - 1,
            dir,
            prefix,
            currentDepth,
            maxDepth,
            ignores,
            validScopes,
            isIgnored,
        );
    }
    return result;
}

/**
 * Renders one directory entry and its children when it is a directory.
 *
 * @param {string} file - Entry name.
 * @param {boolean} isLast - Whether this is the final entry in its directory.
 * @param {string} dir - Parent directory.
 * @param {string} prefix - Current line prefix for indentation.
 * @param {number} currentDepth - Current recursion level.
 * @param {number} maxDepth - Maximum recursion level.
 * @param {string[]} ignores - Names and paths excluded from the tree.
 * @param {string[]|null} validScopes - Allowed top-level paths, or null for all.
 * @param {function(string): boolean} isIgnored - Gitignore predicate for root-relative paths.
 * @returns {string} Markdown-formatted entry and descendants.
 */
function renderTreeEntry(
    file,
    isLast,
    dir,
    prefix,
    currentDepth,
    maxDepth,
    ignores,
    validScopes,
    isIgnored,
) {
    const fullPath = path.join(dir, file);
    let stat;
    try {
        stat = fs.statSync(fullPath);
    } catch {
        return '';
    }

    const branch = isLast ? '└── ' : '├── ';
    const name = stat.isDirectory() ? file + '/' : file;
    let result = `${prefix}${branch}${name}\n`;
    if (stat.isDirectory()) {
        const nextPrefix = prefix + (isLast ? '    ' : '│   ');
        result += buildTree(
            fullPath,
            nextPrefix,
            currentDepth + 1,
            maxDepth,
            ignores,
            validScopes,
            isIgnored,
        );
    }
    return result;
}

/** Build directories always hidden from the tree, even when not gitignored. */
const ignoreList = [
    ...BUILD_NOISE_DIRS,
];

/**
 * Root-level directories that must always appear on the map. The tree exists
 * to orient a human, and the SDD root and the engine root are its two fixed
 * landmarks — visible regardless of the ignore list, .gitignore rules, or the
 * workspace-scope filter. Only the top-level segment is forced; their inner
 * entries still obey the normal filters.
 */
const ENGINE_REL = engineRel();
// The engine folder's top-level segment, when the folder lies inside the project.
const ENGINE_ROOT_SEGMENT = /^(\.\.|\/|[A-Za-z]:)/.test(ENGINE_REL)
    ? null
    : ENGINE_REL.split('/')[0];
const FORCE_VISIBLE_ROOTS = new Set(
    [
        normalizePath(designDir).split('/')[0],
        ENGINE_ROOT_SEGMENT,
    ].filter(Boolean),
);

// Invariant 7 (Gitignore Safety) — shared with the other engine scanners.
// Supersedes the former top-level-names-only parser: root-anchored (`/dist`),
// nested (`docs/build/`) and wildcard (`*.log`) patterns are now all honored.
const isGitignored = loadGitignore('.');

let scopes = null;
if (process.env.MAGIC_WORKSPACE_SCOPE) {
    try {
        scopes = JSON.parse(process.env.MAGIC_WORKSPACE_SCOPE);
    } catch {
        scopes = process.env.MAGIC_WORKSPACE_SCOPE.split(',').map((s) => s.trim());
    }
    if (!Array.isArray(scopes))
        scopes = [
            scopes,
        ];
}

try {
    contextContent += '.\n';
    contextContent += buildTree('.', '', 1, 2, ignoreList, scopes, isGitignored);
} catch {
    contextContent += `- Project root\n  - ${designDir}/\n  - ${ENGINE_REL}/\n`;
}

// ───────────────────────────────────────────────────────────────────────────
// 3. Changelog Integration
// ───────────────────────────────────────────────────────────────────────────

contextContent += '```\n\n## Recent Changes\n\n';

/**
 * Nests an embedded Markdown excerpt under the host section.
 *
 * Headings are shifted so the shallowest one lands on `baseLevel` (capped at
 * H6); the excerpt's own `# Title` would otherwise become a second top-level
 * heading in the host document (MD025) and a tail cut can start on any level.
 * Lines inside fenced code blocks are left alone.
 *
 * @param {string[]} lines Excerpt lines.
 * @param {number} baseLevel Heading level the shallowest excerpt heading gets.
 * @returns {string[]} Lines with shifted headings.
 */
function nestHeadings(lines, baseLevel) {
    let fence = null;
    const headingAt = (line) => {
        const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})/);
        if (fenceMatch) {
            if (!fence) fence = fenceMatch[1][0];
            else if (fenceMatch[1][0] === fence) fence = null;
            return null;
        }
        return fence ? null : line.match(/^(#{1,6})(?=\s|$)/);
    };

    const marks = lines.map(headingAt);
    const levels = marks.filter(Boolean).map((m) => m[1].length);
    if (levels.length === 0) return lines;

    const shift = baseLevel - Math.min(...levels);
    return lines.map((line, i) =>
        marks[i]
            ? '#'.repeat(Math.min(6, marks[i][1].length + shift)) + line.slice(marks[i][1].length)
            : line,
    );
}

if (fs.existsSync(changelogPath)) {
    const changelogText = fs.readFileSync(changelogPath, 'utf8');
    const lines = changelogText.trimEnd().split(/\r?\n/);
    // The tail cut can begin on a blank line; the section header already ends
    // with one, so a leading blank would double it (MD012).
    const tail = lines.slice(-15);
    while (tail.length > 0 && tail[0].trim() === '') tail.shift();
    contextContent += nestHeadings(tail, 3).join('\n');
} else {
    contextContent += 'No recent changelog found.';
}

contextContent += '\n';

// ═══════════════════════════════════════════════════════════════════════════
// PERSISTENCE
// ═══════════════════════════════════════════════════════════════════════════

try {
    fs.writeFileSync(contextPath, contextContent);
    console.log(`Context document updated: ${normalizePath(contextPath)}`);
} catch (e) {
    console.error(`Failed to write context document: ${e.message}`);
}
