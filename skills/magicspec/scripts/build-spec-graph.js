#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('build-spec-graph', module);

const fs = require('fs');
const path = require('path');
const {
    normalizePath,
    writeFileSafe,
    mkdirSafe,
    resolveDesignRoot,
    resolveProjectRoot,
    graphPaths,
    retireLegacyGraph,
    compilePathSet,
    loadGitignore,
    isSkippedDir,
    listMarkdownFiles,
    STATE_DIR_NAME,
    BUILD_NOISE_DIRS,
} = require('./utils');
const { parseCanonicalRefs } = require('./lib/canonical-refs');
const graphCache = require('./graph-cache');
const { isDocSetWorkspace, moveInFlight } = require('./lib/doc-set-state');
const { docSetGraph } = require('./lib/doc-set-graph');

// ═══════════════════════════════════════════════════════════════════════════
// SPECIFICATION KNOWLEDGE GRAPH — BUILD & EXPORT
// ═══════════════════════════════════════════════════════════════════════════
//
// Builds an interactive knowledge graph from .magicspec/ SDD artifacts.
// Pipeline: extract → build → analyze → export (JSON / HTML / summary).
//
// Usage:
//   node skills/magicspec/scripts/executor.js build-spec-graph [--json [--out [path]]] [--html [path]] [--no-cache]
//
// `--json` prints the whole graph to stdout (tens of thousands of tokens on a large
// registry). `--json --out` writes it to a file instead (default: graph/query.json in
// the state folder) and prints one line, so an agent reads only the part it needs.
//
// Environment:
//   MAGIC_DESIGN_DIR — workspace design directory (default: .magicspec)

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION & ARGUMENTS
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const jsonFlag = args.includes('--json');
const outIdx = args.indexOf('--out');
const outFlag = outIdx !== -1;
const outPath =
    outFlag && args[outIdx + 1] && !args[outIdx + 1].startsWith('--') ? args[outIdx + 1] : null;
const htmlIdx = args.indexOf('--html');
const htmlFlag = htmlIdx !== -1;
const htmlPath =
    htmlFlag && args[htmlIdx + 1] && !args[htmlIdx + 1].startsWith('--') ? args[htmlIdx + 1] : null;

/** When true, per-file extraction cache is bypassed (see l2-spec-graph-memory §4.1). */
const noCacheFlag = args.includes('--no-cache');

const rootDir = resolveProjectRoot();

const { designDir, designAbs } = resolveDesignRoot(rootDir);

/** Per-run cache hit/miss counter — surfaced in summary output on non-JSON runs. */
const cacheStats = {
    hits: 0,
    misses: 0,
};

/** Default HTML output path relative to project root. */
const DEFAULT_HTML_PATH = path.relative(rootDir, graphPaths(designAbs).html);

// ═══════════════════════════════════════════════════════════════════════════
// DATA MODEL
// ═══════════════════════════════════════════════════════════════════════════

/** @type {Map<string, object>} id → node object */
const nodes = new Map();

/** @type {Array<{from: string, to: string, relation: string}>} */
const edges = [];

/**
 * Registers a node in the graph. Deduplicates by id.
 *
 * @param {string} id - Unique node identifier.
 * @param {string} label - Human-readable label.
 * @param {string} type - One of NODE_TYPES keys.
 * @param {object} [extra={}] - Additional properties (workspace, status, layer, version).
 */
function addNode(id, label, type, extra = {}) {
    if (nodes.has(id)) return;
    nodes.set(id, {
        id,
        label,
        type,
        group: type,
        ...extra,
    });
}

/**
 * Registers an edge in the graph.
 *
 * @param {string} from - Source node id.
 * @param {string} to - Target node id.
 * @param {string} relation - One of EDGE_RELATIONS.
 */
function addEdge(from, to, relation) {
    edges.push({
        from,
        to,
        relation,
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// EXTRACTION — WORKSPACES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The scope of a workspace that declares none: the whole project, as the top-level files and
 * folders a scan would enter (the state folder, build noise and `.gitignore`d paths left out).
 * Each entry stands for everything beneath it, as an entry of a declared scope does.
 *
 * @returns {string[]} Sorted top-level entry names.
 */
function wholeProjectScope() {
    const isIgnored = loadGitignore(rootDir);
    const skip = new Set([
        ...BUILD_NOISE_DIRS,
        '.references',
        STATE_DIR_NAME,
    ]);
    let entries;
    try {
        entries = fs.readdirSync(rootDir, {
            withFileTypes: true,
        });
    } catch (_) {
        return [];
    }
    return entries
        .filter((e) => !e.isSymbolicLink())
        .filter((e) => !isSkippedDir(skip, e.name, e.name) && !isIgnored(e.name))
        .map((e) => e.name)
        .sort();
}

/**
 * Parses .magicspec/workspace.json and creates workspace nodes + scope edges.
 * A workspace without a `scope` covers the whole project (`context.md`), so its scope is
 * every top-level entry of the project rather than nothing. A workspace whose move to 4.0 is
 * unfinished gets no node and no edge.
 *
 * @returns {Record<string, string[]>} Map of workspace name → scope array.
 */
function extractWorkspaces() {
    const wsPath = path.join(designAbs, 'workspace.json');
    if (!fs.existsSync(wsPath)) return {};

    const raw = JSON.parse(fs.readFileSync(wsPath, 'utf8'));
    const workspaces = raw.workspaces || {};
    const result = {};

    for (const [name, config] of Object.entries(workspaces)) {
        // A workspace half way to 4.0 holds two layouts at once: the graph leaves it out whole.
        if (moveInFlight(path.join(designAbs, name), name)) continue;
        const wsId = `ws:${name}`;
        addNode(wsId, name, 'workspace', {
            workspace: name,
        });

        const declared = Array.isArray(config.scope) ? config.scope : [];
        const scope = declared.length ? declared : wholeProjectScope();
        result[name] = scope;

        for (const s of scope) {
            const fileId = `file:${normalizePath(s)}`;
            addNode(fileId, normalizePath(s), 'file', {
                workspace: name,
            });
            addEdge(wsId, fileId, 'scopes');
        }
    }

    return result;
}

// ═══════════════════════════════════════════════════════════════════════════
// EXTRACTION — SPEC REGISTRY (INDEX.md)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parses one specification row from an INDEX.md table.
 *
 * @param {string} line - Markdown table row.
 * @returns {{file: string, description: string, status: string, layer: number, version: string}|null}
 */
function parseSpecRegistryRow(line) {
    if (/^[\s|:-]+$/.test(line)) return null;
    const cells = line
        .split('|')
        .map((cell) => cell.trim())
        .filter(Boolean);
    if (cells.length < 5) return null;

    const fileMatch = cells[0].match(/\[([^\]]+)\]\([^)]+\)/);
    return {
        file: fileMatch ? fileMatch[1] : cells[0].replace(/`/g, ''),
        description: cells[1],
        status: cells[2],
        layer: parseInt(cells[3], 10) || 0,
        version: cells[4],
    };
}

/**
 * Adds one parsed registry row to the graph and returns it for the workspace list.
 *
 * @param {string} wsName - Workspace name.
 * @param {{file: string, description: string, status: string, layer: number, version: string}} spec
 * @returns {{file: string, description: string, status: string, layer: number, version: string}}
 */
function registerSpecRow(wsName, spec) {
    const specId = `spec:${wsName}/${spec.file.replace(/\.md$/, '')}`;
    addNode(specId, spec.file, 'spec', {
        workspace: wsName,
        status: spec.status,
        layer: spec.layer,
        version: spec.version,
    });
    addEdge(`ws:${wsName}`, specId, 'contains');
    return spec;
}

/**
 * Parses a workspace INDEX.md and extracts spec table rows.
 * Expected table format: | File | Description | Status | Layer | Version |
 *
 * @param {string} wsName - Workspace name.
 * @returns {Array<{file: string, description: string, status: string, layer: number, version: string}>}
 */
function extractSpecRegistry(wsName) {
    const indexPath = path.join(designAbs, wsName, 'INDEX.md');
    if (!fs.existsSync(indexPath)) return [];

    const content = fs.readFileSync(indexPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const specs = [];

    let inTable = false;
    let headerParsed = false;

    for (const line of lines) {
        // Detect "Domain Specifications" section or any table with File column
        if (/^##\s+Domain Specifications/i.test(line)) {
            inTable = true;
            headerParsed = false;
            continue;
        }

        if (inTable && /^##\s+/.test(line)) break;
        if (!inTable) continue;

        // Skip header row
        if (!headerParsed) {
            headerParsed = line.split('|').some((cell) => /^\s*File\s*$/i.test(cell));
            continue;
        }

        const spec = parseSpecRegistryRow(line);
        if (spec) specs.push(registerSpecRow(wsName, spec));
    }

    return specs;
}

// ═══════════════════════════════════════════════════════════════════════════
// EXTRACTION — SPEC DETAILS (Canonical Refs, Implements, Conventions)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Reads a spec file once and extracts all graph-relevant fields.
 *
 * @param {string} specPath - Absolute path to the spec .md file.
 * @returns {{refs: string[], parent: string|null, conventions: number[]}}
 */
function parseSpecBody(specPath) {
    let content;
    try {
        content = fs.readFileSync(specPath, 'utf8');
    } catch (_) {
        return {
            refs: [],
            parent: null,
            conventions: [],
        };
    }

    const refs = parseCanonicalRefs(content);

    const linkMatch = content.match(/\*\*Implements:\*\*\s*\[([^\]]*)\]\(([^)]+)\)/);
    const parent = linkMatch
        ? path.basename(linkMatch[2])
        : (content.match(/\*\*Implements:\*\*\s*`?([a-z0-9][\w-]*\.md)`?/i) || [])[1] || null;

    const found = new Set();
    for (const m of content.matchAll(/\bC(\d+)\b/g)) {
        const num = parseInt(m[1], 10);
        if (num >= 1 && num <= 99) found.add(num);
    }

    return {
        refs,
        parent,
        conventions: [
            ...found,
        ].sort((a, b) => a - b),
    };
}

/**
 * Processes all spec files in a workspace's specifications/ directory.
 * Creates file nodes, covers edges, implements edges, and enforces edges.
 *
 * @param {string} wsName - Workspace name.
 */
function extractSpecDetails(wsName) {
    const specsDir = path.join(designAbs, wsName, 'specifications');
    if (!fs.existsSync(specsDir)) return;

    const specFiles = listMarkdownFiles(specsDir);

    for (const specFile of specFiles) {
        const specPath = path.join(specsDir, specFile);
        const specId = `spec:${wsName}/${specFile.replace(/\.md$/, '')}`;

        // Ensure spec node exists (may have been created from INDEX.md)
        if (!nodes.has(specId)) {
            addNode(specId, specFile, 'spec', {
                workspace: wsName,
            });
            addEdge(`ws:${wsName}`, specId, 'contains');
        }

        addSpecDetailEdges(wsName, specId, readCachedSpecBody(specPath));
    }
}

/**
 * Loads one parsed spec body, updating the per-run cache counters and best-effort cache.
 *
 * @param {string} specPath - Absolute path to the specification.
 * @returns {{refs: string[], parent: string|null, conventions: number[]}}
 */
function readCachedSpecBody(specPath) {
    let parsed = noCacheFlag ? null : graphCache.loadCached(specPath, designAbs, rootDir);
    if (parsed) {
        cacheStats.hits += 1;
        return parsed;
    }

    parsed = parseSpecBody(specPath);
    cacheStats.misses += 1;
    if (!noCacheFlag) {
        try {
            graphCache.saveCached(specPath, parsed, designAbs, rootDir);
        } catch (_) {
            /* cache write failures must not break a build */
        }
    }
    return parsed;
}

/**
 * Adds the graph edges described by one parsed spec body.
 *
 * @param {string} wsName - Workspace name.
 * @param {string} specId - Specification node id.
 * @param {{refs: string[], parent: string|null, conventions: number[]}} parsed
 * @returns {void}
 */
function addSpecDetailEdges(wsName, specId, { refs, parent, conventions }) {
    for (const ref of refs) {
        const fileId = `file:${ref}`;
        addNode(fileId, ref, 'file');
        addEdge(specId, fileId, 'covers');
    }
    if (parent) addEdge(specId, `spec:${wsName}/${parent.replace(/\.md$/, '')}`, 'implements');
    for (const num of conventions) addEdge(specId, `conv:C${num}`, 'enforces');
}

// ═══════════════════════════════════════════════════════════════════════════
// EXTRACTION — CONVENTIONS (RULES.md §7)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parses .magicspec/RULES.md and extracts convention headings.
 * Expected format: ### C{N} — Name
 *
 * @returns {Array<{num: number, name: string}>}
 */
function extractConventions() {
    const rulesPath = path.join(designAbs, 'RULES.md');
    if (!fs.existsSync(rulesPath)) return [];

    const content = fs.readFileSync(rulesPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const conventions = [];

    for (const line of lines) {
        const match = line.match(/^###\s+C(\d+)\s*[—–-]\s*(.+)$/);
        if (match) {
            const num = parseInt(match[1], 10);
            const name = match[2].trim();
            conventions.push({
                num,
                name,
            });

            const convId = `conv:C${num}`;
            addNode(convId, `C${num} — ${name}`, 'convention', {
                num,
            });
        }
    }

    return conventions;
}

// ═══════════════════════════════════════════════════════════════════════════
// EXTRACTION — TASK PHASES (TASKS.md & PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parses TASKS.md for a workspace and creates phase nodes.
 * Expected table: | Phase N | [name](tasks/phase-N.md) | Status |
 * Also parses archived phases table if present.
 *
 * @param {string} wsName - Workspace name.
 * @returns {Array<{phaseNum: number, description: string, status: string}>}
 */
function extractPhases(wsName) {
    const tasksPath = path.join(designAbs, wsName, 'TASKS.md');
    if (!fs.existsSync(tasksPath)) return [];

    const content = fs.readFileSync(tasksPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const phases = [];

    for (const line of lines) {
        // Match: | Phase N | or | [Phase N](path) | patterns
        const match = line.match(
            /\|\s*(?:\[)?\s*Phase\s+(\d+)\s*(?:\])?\s*(?:\([^)]*\))?\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|/i,
        );
        if (!match) continue;

        const phaseNum = parseInt(match[1], 10);
        // Extract description from markdown link if present
        const descRaw = match[2].trim();
        const linkMatch = descRaw.match(/\[([^\]]+)\]\([^)]+\)/);
        const description = linkMatch ? linkMatch[1] : descRaw;
        const status = match[3].replace(/`/g, '').trim();

        const phaseId = `phase:${wsName}/phase-${phaseNum}`;
        addNode(phaseId, `Phase ${phaseNum}: ${description}`, 'phase', {
            workspace: wsName,
            status,
        });
        addEdge(`ws:${wsName}`, phaseId, 'contains');

        phases.push({
            phaseNum,
            description,
            status,
        });
    }

    return phases;
}

// ═══════════════════════════════════════════════════════════════════════════
// EXTRACTION — DOCUMENT SETS (workspaces in the 4.0 format)
// ═══════════════════════════════════════════════════════════════════════════

/** The workspaces of this build that are in the 4.0 format: no coverage is computed for them. */
const docSets = new Set();

/**
 * Adds the units of a 4.0 workspace as nodes, each contained in its workspace, and the
 * references between them as edges.
 *
 * @param {string} wsName - Workspace name.
 */
function extractDocSet(wsName) {
    docSets.add(wsName);
    const graph = docSetGraph(path.join(designAbs, wsName), wsName);
    for (const node of graph.nodes) {
        addNode(node.id, node.label, 'unit', node.extra);
        addEdge(`ws:${wsName}`, node.id, 'contains');
    }
    for (const edge of graph.edges) addEdge(edge.from, edge.to, 'references');
}

/**
 * Adds what a workspace holds: the units of a set, or the specifications and phases else.
 *
 * @param {string} wsName - Workspace name.
 */
function extractWorkspaceContent(wsName) {
    if (isDocSetWorkspace(path.join(designAbs, wsName), wsName)) {
        extractDocSet(wsName);
        return;
    }
    extractSpecRegistry(wsName);
    extractSpecDetails(wsName);
    extractPhases(wsName);
}

/**
 * Whether coverage is computed for a node: a workspace that is not a set.
 *
 * @param {{type: string, label: string}} node
 * @returns {boolean}
 */
function isCoveredWorkspace(node) {
    return node.type === 'workspace' && !docSets.has(node.label);
}

// ═══════════════════════════════════════════════════════════════════════════
// GRAPH ANALYSIS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Computes degree (number of connections) for every node.
 *
 * @returns {Map<string, number>} Node id → degree count.
 */
function computeDegrees() {
    /** @type {Map<string, number>} */
    const degrees = new Map();

    for (const id of nodes.keys()) {
        degrees.set(id, 0);
    }

    for (const edge of edges) {
        degrees.set(edge.from, (degrees.get(edge.from) || 0) + 1);
        degrees.set(edge.to, (degrees.get(edge.to) || 0) + 1);
    }

    // Write degree back to node objects
    for (const [id, deg] of degrees) {
        const node = nodes.get(id);
        if (node) node.degree = deg;
    }

    return degrees;
}

/**
 * Identifies the top N nodes by degree (god nodes).
 *
 * @param {Map<string, number>} degrees - Node degree map.
 * @param {number} [topN=5] - Number of top nodes to return.
 * @returns {Array<{id: string, label: string, type: string, degree: number}>}
 */
function findGodNodes(degrees, topN = 5) {
    return [
        ...degrees.entries(),
    ]
        .sort((a, b) => b[1] - a[1])
        .slice(0, topN)
        .map(([id, degree]) => {
            const node = nodes.get(id);
            return {
                id,
                label: node ? node.label : id,
                type: node ? node.type : 'unknown',
                degree,
            };
        });
}

/**
 * Finds files that appear in workspace scope (scopes edges) but are not
 * covered by any spec's Canonical References (covers edges).
 *
 * @returns {string[]} Array of orphaned file ids.
 */
function findOrphanedFiles() {
    const scopedFiles = new Set();
    const coveredFiles = new Set();

    for (const edge of edges) {
        if (edge.relation === 'scopes' && !docSets.has(edge.from.slice('ws:'.length)))
            scopedFiles.add(edge.to);
        if (edge.relation === 'covers') coveredFiles.add(edge.to);
    }

    return [
        ...scopedFiles,
    ].filter((scopedId) => {
        const scopedPath = scopedId.replace(/^file:/, '');
        for (const coveredId of coveredFiles) {
            const coveredPath = coveredId.replace(/^file:/, '');
            if (coveredPath === scopedPath || coveredPath.startsWith(scopedPath + '/')) {
                return false;
            }
        }
        return true;
    });
}

/**
 * Finds L2 specs (layer >= 2) that have no explicit Implements edge.
 *
 * @returns {Array<{id: string, label: string, workspace: string}>}
 */
function findMissingImplements() {
    const implementsSources = new Set(
        edges.filter((e) => e.relation === 'implements').map((e) => e.from),
    );

    const missing = [];
    for (const [id, node] of nodes) {
        if (node.type === 'spec' && node.layer >= 2 && !implementsSources.has(id)) {
            missing.push({
                id,
                label: node.label,
                workspace: node.workspace || '',
            });
        }
    }

    return missing;
}

/**
 * Analyzes which conventions are enforced by at least one spec and which are orphaned.
 *
 * @returns {{enforced: string[], orphaned: string[]}}
 */
function analyzeConventionCoverage() {
    const enforcedConvs = new Set(edges.filter((e) => e.relation === 'enforces').map((e) => e.to));

    const enforced = [];
    const orphaned = [];

    for (const [id, node] of nodes) {
        if (node.type === 'convention') {
            if (enforcedConvs.has(id)) {
                enforced.push(id);
            } else {
                orphaned.push(id);
            }
        }
    }

    return {
        enforced,
        orphaned,
    };
}

/**
 * Finds specs that reference files across multiple workspaces.
 *
 * @param {Record<string, string[]>} workspaceScopes - Workspace → scope arrays.
 * @returns {Array<{id: string, label: string, workspaces: string[]}>}
 */
function findBridgeSpecs(workspaceScopes) {
    const specCoveredFiles = coveredFilesBySpec();

    /** Compiled scope of each workspace, built once (the matcher compiles patterns to regular expressions). */
    const scopeSets = Object.fromEntries(
        Object.entries(workspaceScopes).map(([ws, scope]) => [
            ws,
            compilePathSet(scope),
        ]),
    );

    const bridges = [];
    for (const [specId, fileIds] of specCoveredFiles) {
        const wsSet = new Set();
        for (const fid of fileIds) {
            for (const ws of workspacesForFile(fid, scopeSets)) {
                wsSet.add(ws);
            }
        }
        if (wsSet.size > 1) {
            const node = nodes.get(specId);
            bridges.push({
                id: specId,
                label: node ? node.label : specId,
                workspaces: [
                    ...wsSet,
                ],
            });
        }
    }

    return bridges;
}

/**
 * Groups covered file node ids by the specification that covers them.
 *
 * @returns {Map<string, string[]>} Specification id to covered file ids.
 */
function coveredFilesBySpec() {
    const grouped = new Map();
    for (const edge of edges) {
        if (edge.relation !== 'covers') continue;
        if (!grouped.has(edge.from)) grouped.set(edge.from, []);
        grouped.get(edge.from).push(edge.to);
    }
    return grouped;
}

/**
 * Returns the workspaces whose compiled scopes match a covered file.
 *
 * @param {string} fileId - File node id.
 * @param {Record<string, ReturnType<typeof compilePathSet>>} scopeSets - Compiled workspace scopes.
 * @returns {string[]} Matching workspace names in registry order.
 */
function workspacesForFile(fileId, scopeSets) {
    const filePath = fileId.replace(/^file:/, '');
    const matched = [];
    for (const [ws, scopeSet] of Object.entries(scopeSets)) {
        if (scopeSet.matches(filePath)) matched.push(ws);
    }
    return matched;
}

/**
 * Computes per-workspace coverage statistics.
 *
 * @returns {Record<string, {specs: number, files_covered: number, total_scope: number, coverage_pct: number}>}
 */
function computeCoverageStats() {
    const stats = {};

    for (const [id, node] of nodes) {
        if (!isCoveredWorkspace(node)) continue;
        const ws = node.label;
        const wsSpecs = specsOfWorkspace(id);
        const coveredFiles = coveredFilesOfSpecs(wsSpecs);
        const scopeFiles = scopedFilesOfWorkspace(id);
        const coveredInScope = coveredScopeFiles(scopeFiles, coveredFiles);

        const totalScope = scopeFiles.length;
        const pct = totalScope > 0 ? Math.round((coveredInScope.size / totalScope) * 1000) / 10 : 0;

        stats[ws] = {
            specs: wsSpecs.length,
            files_covered: coveredInScope.size,
            total_scope: totalScope,
            coverage_pct: pct,
        };
    }

    return stats;
}

/**
 * Lists specification node ids contained by a workspace.
 *
 * @param {string} workspaceId - Workspace node id.
 * @returns {string[]} Specification node ids in edge order.
 */
function specsOfWorkspace(workspaceId) {
    return edges
        .filter((edge) => edge.from === workspaceId && edge.relation === 'contains')
        .map((edge) => edge.to)
        .filter((id) => nodes.get(id)?.type === 'spec');
}

/**
 * Collects files covered by a workspace's specifications.
 *
 * @param {string[]} specIds - Specification node ids.
 * @returns {Set<string>} Covered file node ids.
 */
function coveredFilesOfSpecs(specIds) {
    const covered = new Set();
    for (const specId of specIds) {
        for (const edge of edges) {
            if (edge.from === specId && edge.relation === 'covers') covered.add(edge.to);
        }
    }
    return covered;
}

/**
 * Lists file node ids in a workspace scope.
 *
 * @param {string} workspaceId - Workspace node id.
 * @returns {string[]} Scoped file node ids in edge order.
 */
function scopedFilesOfWorkspace(workspaceId) {
    return edges
        .filter((edge) => edge.from === workspaceId && edge.relation === 'scopes')
        .map((edge) => edge.to);
}

/**
 * Returns the scoped files matched by at least one covered path or descendant path.
 *
 * @param {string[]} scopeFiles - Workspace scope file node ids.
 * @param {Set<string>} coveredFiles - Covered file node ids.
 * @returns {Set<string>} Covered scope node ids.
 */
function coveredScopeFiles(scopeFiles, coveredFiles) {
    const coveredInScope = new Set();
    for (const scopedId of scopeFiles) {
        const scopedPath = scopedId.replace(/^file:/, '');
        for (const coveredId of coveredFiles) {
            const coveredPath = coveredId.replace(/^file:/, '');
            if (coveredPath === scopedPath || coveredPath.startsWith(`${scopedPath}/`)) {
                coveredInScope.add(scopedId);
                break;
            }
        }
    }
    return coveredInScope;
}

/**
 * Runs the full analysis suite on the constructed graph.
 *
 * @param {Map<string, number>} degrees - Pre-computed degree map.
 * @param {Record<string, string[]>} workspaceScopes - Workspace scope arrays.
 * @returns {object} Complete analysis results.
 */
function runAnalysis(degrees, workspaceScopes) {
    const godNodes = findGodNodes(degrees);
    const orphanedFiles = findOrphanedFiles();
    const missingImplements = findMissingImplements();
    const conventionCoverage = analyzeConventionCoverage();
    const bridgeSpecs = findBridgeSpecs(workspaceScopes);
    const coverageStats = computeCoverageStats();

    // Count by type
    const typeCounts = {
        workspaces: 0,
        specs: 0,
        files: 0,
        conventions: 0,
        phases: 0,
    };
    for (const node of nodes.values()) {
        if (node.type === 'workspace') typeCounts.workspaces++;
        else if (node.type === 'spec') typeCounts.specs++;
        else if (node.type === 'file') typeCounts.files++;
        else if (node.type === 'convention') typeCounts.conventions++;
        else if (node.type === 'phase') typeCounts.phases++;
    }

    // The units of 4.0 workspaces are counted only where there are any, so a 3.x graph is unchanged.
    const units = [
        ...nodes.values(),
    ].filter((n) => n.type === 'unit').length;

    return {
        god_nodes: godNodes,
        orphaned_files: orphanedFiles,
        missing_implements: missingImplements,
        convention_coverage: conventionCoverage,
        bridge_specs: bridgeSpecs,
        coverage_stats: coverageStats,
        summary: {
            total_nodes: nodes.size,
            total_edges: edges.length,
            ...typeCounts,
            ...(units > 0
                ? {
                      units,
                  }
                : {}),
        },
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// OUTPUT — JSON
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Serializes the graph to the JSON output schema.
 *
 * @param {object} analysis - Analysis results from runAnalysis.
 * @returns {string} Pretty-printed JSON string.
 */
function toJSON(analysis) {
    return JSON.stringify(
        {
            nodes: [
                ...nodes.values(),
            ],
            edges,
            analysis,
        },
        null,
        2,
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// OUTPUT — INTERACTIVE HTML (vis.js)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The graph library the page loads, pinned to one release with its Subresource Integrity hash:
 * the page embeds the project's specification graph, so what runs beside it must be the bytes
 * that were reviewed. A change of version is a change of both constants (the hash is the
 * `sha384-` digest, base64, of the file at the URL).
 */
const VIS_NETWORK_VERSION = '10.1.2';
const VIS_NETWORK_INTEGRITY =
    'sha384-RDdG1CLOxjNlTHh4JYx/rnAueaMHbkBHmeHwrEyljMQw3LF0it4SkuNotIY/FPxD';

/**
 * Generates a self-contained HTML file with an interactive vis.js graph.
 *
 * @param {object} analysis - Analysis results from runAnalysis.
 * @returns {string} Complete HTML document string.
 */
function toHTML(analysis) {
    const nodeArray = [
        ...nodes.values(),
    ];
    // The data sits inside a <script>: a label such as `</script>` must not end it.
    const embed = (value) =>
        JSON.stringify(value)
            .replace(/</g, '\\u003c')
            .replace(/>/g, '\\u003e')
            .replace(/&/g, '\\u0026')
            .replace(/\u2028/g, '\\u2028')
            .replace(/\u2029/g, '\\u2029');
    const nodesJSON = embed(nodeArray);
    const edgesJSON = embed(edges);
    const analysisJSON = embed(analysis);

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Specification Knowledge Graph</title>
<script src="https://unpkg.com/vis-network@${VIS_NETWORK_VERSION}/standalone/umd/vis-network.min.js" integrity="${VIS_NETWORK_INTEGRITY}" crossorigin="anonymous"></script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #1a1a2e; color: #e0e0e0; font-family: 'Segoe UI', system-ui, sans-serif; overflow: hidden; }
  #graph { width: 100vw; height: 100vh; }
  .graph-error { max-width: 520px; margin: 30vh auto 0; padding: 16px; border: 1px solid #F5A623; border-radius: 8px; background: rgba(22, 22, 42, 0.95); font-size: 14px; line-height: 1.5; }
  .graph-error code { color: #F5A623; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

  .panel { position: fixed; background: rgba(22, 22, 42, 0.95); border: 1px solid #333; border-radius: 8px; padding: 14px; font-size: 13px; z-index: 10; }
  .muted { color: #9a9ab0; }

  #legend { top: 14px; left: 14px; }
  #legend h3 { margin-bottom: 8px; font-size: 14px; color: #aaa; }
  .legend-item { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
  .legend-dot { width: 14px; height: 14px; flex-shrink: 0; }
  .shape-dot { border-radius: 50%; }
  .shape-square { border-radius: 2px; }
  .shape-diamond { clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); }
  .shape-triangle { clip-path: polygon(50% 0, 100% 100%, 0 100%); }
  .shape-star { clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }

  #search-box { top: 14px; right: 320px; display: flex; align-items: center; gap: 8px; }
  #search-box input { background: #222; border: 1px solid #555; color: #e0e0e0; padding: 6px 10px; border-radius: 4px; width: 200px; font-size: 13px; }
  #search-box button { background: #2a2a44; border: 1px solid #555; color: #e0e0e0; padding: 6px 10px; border-radius: 4px; font-size: 13px; cursor: pointer; }

  #inspector { top: 14px; right: 14px; width: 290px; max-height: calc(100vh - 28px); overflow-y: auto; }
  #inspector h3 { margin-bottom: 8px; font-size: 14px; color: #ccc; border-bottom: 1px solid #444; padding-bottom: 6px; }
  .prop { margin: 3px 0; }
  .prop-key { color: #9a9ab0; }
  .prop-val { color: #e0e0e0; }
  .conn-group { margin-top: 10px; }
  .conn-group h4 { color: #aaa; font-size: 12px; margin-bottom: 4px; }
  .conn-group li { margin-left: 12px; font-size: 12px; color: #ccc; list-style: disc; }

  #stats { position: fixed; bottom: 14px; left: 14px; background: rgba(22, 22, 42, 0.95); border: 1px solid #333; border-radius: 8px; padding: 14px; font-size: 12px; max-width: 420px; max-height: 50vh; overflow-y: auto; z-index: 10; }
  body.hide-stats #stats { display: none; }
  #stats h3 { margin-bottom: 6px; font-size: 14px; color: #aaa; }
  .stat-row { display: flex; justify-content: space-between; margin: 2px 0; }
  .stat-label { color: #9a9ab0; }
  .stat-value { color: #e0e0e0; font-weight: 600; }
  .finding { margin-top: 8px; }
  .finding h4 { color: #F5A623; font-size: 12px; margin-bottom: 3px; }
  .finding li { margin-left: 12px; font-size: 11px; color: #ccc; list-style: disc; }
  .finding .ok { color: #50C878; }

  /* Narrow screens: search on top, legend under it, the inspector (or the summary) as a sheet at the bottom. */
  @media (max-width: 700px) {
    #search-box { top: 8px; left: 8px; right: 8px; padding: 8px; }
    #search-box input { flex: 1; width: auto; min-width: 0; }
    #legend { top: 64px; left: 8px; padding: 8px; font-size: 12px; }
    #legend h3 { display: none; }
    #inspector { top: auto; left: 8px; right: 8px; bottom: 8px; width: auto; max-height: 38vh; }
    #stats { left: 8px; right: 8px; bottom: 8px; max-width: none; max-height: 60vh; z-index: 11; }
  }
</style>
</head>
<body>
<div id="graph" role="region" aria-label="Specification knowledge graph"></div>

<div id="legend" class="panel" role="complementary" aria-label="Legend">
  <h3>Node Types</h3>
  <div class="legend-item"><div class="legend-dot shape-diamond" style="background:#4A90D9"></div> Workspace</div>
  <div class="legend-item"><div class="legend-dot shape-dot" style="background:#50C878"></div> Specification</div>
  <div class="legend-item"><div class="legend-dot shape-square" style="background:#A0A0A0"></div> File</div>
  <div class="legend-item"><div class="legend-dot shape-triangle" style="background:#F5A623"></div> Convention</div>
  <div class="legend-item"><div class="legend-dot shape-star" style="background:#9B59B6"></div> Phase</div>
</div>

<div id="search-box" class="panel" role="search">
  <label for="search" class="sr-only">Search nodes</label>
  <input type="text" id="search" placeholder="Search nodes..." />
  <button type="button" id="summary-toggle" aria-controls="stats" aria-expanded="true">Summary</button>
</div>

<div id="inspector" class="panel" role="complementary" aria-label="Inspector" aria-live="polite">
  <h3>Inspector</h3>
  <div id="inspector-content"><p class="muted">Click a node to inspect</p></div>
</div>

<div id="stats" class="panel" role="complementary" aria-label="Summary">
  <h3>Summary</h3>
  <div id="stats-content"></div>
  <p class="muted" style="margin-top:8px">The same content as text: <code>wiki/index.md</code> next to this page (made by <code>export-wiki</code>).</p>
</div>

<script>
(function() {
  var rawNodes = ${nodesJSON};
  var rawEdges = ${edgesJSON};
  var analysis = ${analysisJSON};

  // Every value taken from the data is escaped before it becomes markup.
  function esc(v) {
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Summary: needs no library, so it is shown whether or not the graph can be drawn.
  var s = analysis.summary;
  var statsHtml = '';
  statsHtml += '<div class="stat-row"><span class="stat-label">Nodes</span><span class="stat-value">' + s.total_nodes + '</span></div>';
  statsHtml += '<div class="stat-row"><span class="stat-label">Edges</span><span class="stat-value">' + s.total_edges + '</span></div>';
  statsHtml += '<div class="stat-row"><span class="stat-label">Workspaces</span><span class="stat-value">' + s.workspaces + '</span></div>';
  statsHtml += '<div class="stat-row"><span class="stat-label">Specs</span><span class="stat-value">' + s.specs + '</span></div>';
  statsHtml += '<div class="stat-row"><span class="stat-label">Files</span><span class="stat-value">' + s.files + '</span></div>';
  statsHtml += '<div class="stat-row"><span class="stat-label">Conventions</span><span class="stat-value">' + s.conventions + '</span></div>';
  statsHtml += '<div class="stat-row"><span class="stat-label">Phases</span><span class="stat-value">' + s.phases + '</span></div>';

  if (analysis.god_nodes && analysis.god_nodes.length) {
    statsHtml += '<div class="finding"><h4>God Nodes (top by degree)</h4><ul>';
    analysis.god_nodes.forEach(function(g) {
      statsHtml += '<li>' + esc(g.label) + ' (' + esc(g.type) + ', degree ' + esc(g.degree) + ')</li>';
    });
    statsHtml += '</ul></div>';
  }

  if (analysis.orphaned_files && analysis.orphaned_files.length) {
    statsHtml += '<div class="finding"><h4>Orphaned Files (scoped but uncovered)</h4><ul>';
    analysis.orphaned_files.forEach(function(f) {
      statsHtml += '<li>' + esc(f.replace('file:', '')) + '</li>';
    });
    statsHtml += '</ul></div>';
  } else {
    statsHtml += '<div class="finding"><h4 class="ok">No orphaned files</h4></div>';
  }

  if (analysis.missing_implements && analysis.missing_implements.length) {
    statsHtml += '<div class="finding"><h4>Missing Implements (L2 without parent)</h4><ul>';
    analysis.missing_implements.forEach(function(m) {
      statsHtml += '<li>' + esc(m.label) + ' (' + esc(m.workspace) + ')</li>';
    });
    statsHtml += '</ul></div>';
  } else {
    statsHtml += '<div class="finding"><h4 class="ok">All L2 specs declare Implements</h4></div>';
  }

  if (analysis.convention_coverage) {
    var cc = analysis.convention_coverage;
    statsHtml += '<div class="finding"><h4>Convention Coverage</h4>';
    statsHtml += '<div class="stat-row"><span class="stat-label">Enforced</span><span class="stat-value">' + cc.enforced.length + '</span></div>';
    statsHtml += '<div class="stat-row"><span class="stat-label">Orphaned</span><span class="stat-value">' + cc.orphaned.length + '</span></div>';
    if (cc.orphaned.length) {
      statsHtml += '<ul>';
      cc.orphaned.forEach(function(o) { statsHtml += '<li>' + esc(o) + '</li>'; });
      statsHtml += '</ul>';
    }
    statsHtml += '</div>';
  }

  document.getElementById('stats-content').innerHTML = statsHtml;

  // The summary can be hidden to free the canvas; on a narrow screen it starts hidden.
  var toggle = document.getElementById('summary-toggle');
  function showStats(on) {
    document.body.classList.toggle('hide-stats', !on);
    toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  showStats(!(window.matchMedia && window.matchMedia('(max-width: 700px)').matches));
  toggle.addEventListener('click', function() { showStats(document.body.classList.contains('hide-stats')); });

  // The library comes from a CDN: when it cannot be loaded (offline, blocked, or its integrity
  // hash does not match) say so instead of leaving an empty canvas.
  if (typeof vis === 'undefined') {
    document.getElementById('graph').innerHTML =
      '<div class="graph-error" role="alert"><strong>The graph cannot be drawn.</strong><br>' +
      'Its library (<code>vis-network</code>) did not load. It is fetched from unpkg.com, so this page needs ' +
      'network access to draw the graph. The summary is complete; the same content as text is ' +
      '<code>wiki/index.md</code>, made by <code>export-wiki</code>.</div>';
    return;
  }

  var TYPE_COLORS = {
    workspace: '#4A90D9', spec: '#50C878', file: '#A0A0A0',
    convention: '#F5A623', phase: '#9B59B6'
  };
  var TYPE_SHAPES = {
    workspace: 'diamond', spec: 'dot', file: 'square',
    convention: 'triangle', phase: 'star'
  };

  var maxDeg = 1;
  rawNodes.forEach(function(n) { if ((n.degree || 0) > maxDeg) maxDeg = n.degree; });

  var visNodes = rawNodes.map(function(n) {
    var deg = n.degree || 0;
    var size = 15 + (deg / maxDeg) * 35;
    return {
      id: n.id, label: n.label, group: n.type, title: n.id,
      color: { background: TYPE_COLORS[n.type] || '#888', border: '#444',
               highlight: { background: '#fff', border: TYPE_COLORS[n.type] || '#888' } },
      shape: TYPE_SHAPES[n.type] || 'dot',
      size: size,
      font: { color: '#ccc', size: 11 },
      _raw: n
    };
  });

  var EDGE_STYLES = {
    contains:   { color: '#555', dashes: false, width: 1.5 },
    covers:     { color: '#444', dashes: false, width: 1 },
    implements: { color: '#50C878', dashes: [8, 4], width: 2, arrows: 'to' },
    enforces:   { color: '#F5A623', dashes: [3, 3], width: 1.5 },
    scopes:     { color: '#333', dashes: false, width: 0.5 },
    plans:      { color: '#9B59B6', dashes: [6, 3], width: 1.5, arrows: 'to' }
  };

  var visEdges = rawEdges.map(function(e, i) {
    var s = EDGE_STYLES[e.relation] || { color: '#555', dashes: false, width: 1 };
    return {
      id: i, from: e.from, to: e.to,
      color: { color: s.color, highlight: '#fff' },
      dashes: s.dashes, width: s.width,
      arrows: s.arrows ? { to: { enabled: true, scaleFactor: 0.6 } } : undefined,
      title: e.relation,
      _relation: e.relation
    };
  });

  var container = document.getElementById('graph');
  var data = { nodes: new vis.DataSet(visNodes), edges: new vis.DataSet(visEdges) };
  var options = {
    // The improved layout clusters a large graph first and, on the way, re-applies the group
    // defaults over each node's own colours: most nodes lose the palette the legend shows.
    layout: { improvedLayout: false },
    physics: {
      solver: 'barnesHut',
      barnesHut: { gravitationalConstant: -3000, centralGravity: 0.15, springLength: 120, springConstant: 0.02, damping: 0.15 },
      stabilization: { iterations: 200 }
    },
    interaction: { hover: true, tooltipDelay: 200, navigationButtons: false, keyboard: true },
    edges: { smooth: { type: 'continuous' } }
  };
  var network = new vis.Network(container, data, options);

  // Search
  var searchInput = document.getElementById('search');
  searchInput.addEventListener('input', function() {
    var q = this.value.toLowerCase().trim();
    if (!q) {
      data.nodes.forEach(function(n) { data.nodes.update({ id: n.id, opacity: 1, font: { color: '#ccc', size: 11 } }); });
      return;
    }
    data.nodes.forEach(function(n) {
      var match = n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q);
      data.nodes.update({ id: n.id, opacity: match ? 1 : 0.15, font: { color: match ? '#fff' : '#444', size: match ? 13 : 10 } });
    });
  });

  // Inspector
  network.on('click', function(params) {
    var el = document.getElementById('inspector-content');
    if (!params.nodes.length) { el.innerHTML = '<p class="muted">Click a node to inspect</p>'; return; }
    var nodeId = params.nodes[0];
    var node = data.nodes.get(nodeId);
    if (!node || !node._raw) return;
    var r = node._raw;
    var html = '';
    html += '<div class="prop"><span class="prop-key">Type: </span><span class="prop-val">' + esc(r.type || '-') + '</span></div>';
    html += '<div class="prop"><span class="prop-key">Label: </span><span class="prop-val">' + esc(r.label || '-') + '</span></div>';
    if (r.workspace) html += '<div class="prop"><span class="prop-key">Workspace: </span><span class="prop-val">' + esc(r.workspace) + '</span></div>';
    if (r.status) html += '<div class="prop"><span class="prop-key">Status: </span><span class="prop-val">' + esc(r.status) + '</span></div>';
    if (r.layer !== undefined) html += '<div class="prop"><span class="prop-key">Layer: </span><span class="prop-val">' + esc(r.layer) + '</span></div>';
    if (r.version) html += '<div class="prop"><span class="prop-key">Version: </span><span class="prop-val">' + esc(r.version) + '</span></div>';
    html += '<div class="prop"><span class="prop-key">Degree: </span><span class="prop-val">' + esc(r.degree || 0) + '</span></div>';

    var connByType = {};
    rawEdges.forEach(function(e) {
      if (e.from === nodeId) {
        if (!connByType[e.relation]) connByType[e.relation] = [];
        connByType[e.relation].push(e.to);
      }
      if (e.to === nodeId) {
        var inv = e.relation + ' (incoming)';
        if (!connByType[inv]) connByType[inv] = [];
        connByType[inv].push(e.from);
      }
    });

    for (var rel in connByType) {
      html += '<div class="conn-group"><h4>' + esc(rel) + '</h4><ul>';
      connByType[rel].forEach(function(id) {
        var cn = rawNodes.find(function(n) { return n.id === id; });
        html += '<li>' + esc(cn ? cn.label : id) + '</li>';
      });
      html += '</ul></div>';
    }
    el.innerHTML = html;
  });
})();
</script>
</body>
</html>`;
}

// ═══════════════════════════════════════════════════════════════════════════
// OUTPUT — HUMAN-READABLE SUMMARY
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The table of node counts by type; units are listed only where there are any.
 *
 * @param {object} s - The summary of the analysis.
 * @returns {void}
 */
function printTypeCounts(s) {
    console.log('  Type          Count');
    console.log('  ─────────── ───────');
    console.log(`  Workspaces  ${String(s.workspaces).padStart(7)}`);
    console.log(`  Specs       ${String(s.specs).padStart(7)}`);
    console.log(`  Files       ${String(s.files).padStart(7)}`);
    console.log(`  Conventions ${String(s.conventions).padStart(7)}`);
    console.log(`  Phases      ${String(s.phases).padStart(7)}`);
    if (s.units) console.log(`  Units       ${String(s.units).padStart(7)}`);
}

/**
 * Prints a human-readable summary of the graph and analysis to stdout.
 *
 * @param {object} analysis - Analysis results from runAnalysis.
 */
function printSummary(analysis) {
    const s = analysis.summary;

    console.log('');
    console.log('SPECIFICATION KNOWLEDGE GRAPH — Summary');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`Design directory : ${designDir}`);
    console.log(`Total nodes      : ${s.total_nodes}`);
    console.log(`Total edges      : ${s.total_edges}`);
    const cacheTotal = cacheStats.hits + cacheStats.misses;
    if (cacheTotal > 0) {
        const pct = Math.round((cacheStats.hits / cacheTotal) * 100);
        console.log(
            `Extraction cache : ${cacheStats.hits}/${cacheTotal} hits (${pct}%)${noCacheFlag ? ' — bypassed via --no-cache' : ''}`,
        );
    }
    console.log('');

    printTypeCounts(s);
    console.log('');
    printGodNodeSummary(analysis.god_nodes);
    printCoverageSummary(analysis.coverage_stats);
    printOrphanedFileSummary(analysis.orphaned_files);
    printMissingImplementsSummary(analysis.missing_implements);
    printBridgeSpecSummary(analysis.bridge_specs);
    printConventionSummary(analysis.convention_coverage);
}

/**
 * Prints the highest-degree nodes when any exist.
 *
 * @param {object[]} godNodes - Highest-degree graph nodes.
 * @returns {void}
 */
function printGodNodeSummary(godNodes) {
    if (!godNodes.length) return;
    console.log('GOD NODES (top by degree):');
    console.log('───────────────────────────────────────────────────────────────');
    for (const node of godNodes)
        console.log(`  ${node.label} (${node.type}, degree ${node.degree})`);
    console.log('');
}

/**
 * Prints per-workspace coverage statistics when any exist.
 *
 * @param {Record<string, object>} coverageStats - Coverage data keyed by workspace.
 * @returns {void}
 */
function printCoverageSummary(coverageStats) {
    if (!Object.keys(coverageStats).length) return;
    console.log('COVERAGE STATS (per workspace):');
    console.log('───────────────────────────────────────────────────────────────');
    for (const [ws, stat] of Object.entries(coverageStats)) {
        console.log(
            `  ${ws}: ${stat.specs} specs, ${stat.files_covered} files covered / ${stat.total_scope} scope → ${stat.coverage_pct}%`,
        );
    }
    console.log('');
}

/**
 * Prints scoped files that no specification covers.
 *
 * @param {string[]} files - Orphaned file node ids.
 * @returns {void}
 */
function printOrphanedFileSummary(files) {
    if (!files.length) return;
    console.log('ORPHANED FILES (scoped but uncovered by specs):');
    console.log('───────────────────────────────────────────────────────────────');
    for (const file of files) console.log(`  ${file.replace('file:', '')}`);
    console.log('');
}

/**
 * Prints specifications that are missing an Implements edge.
 *
 * @param {object[]} missing - Specifications without a parent.
 * @returns {void}
 */
function printMissingImplementsSummary(missing) {
    if (!missing.length) return;
    console.log('MISSING IMPLEMENTS (L2 specs without parent):');
    console.log('───────────────────────────────────────────────────────────────');
    for (const spec of missing) console.log(`  ${spec.label} (${spec.workspace})`);
    console.log('');
}

/**
 * Prints specifications that reference files across workspaces.
 *
 * @param {object[]} bridges - Cross-workspace specifications.
 * @returns {void}
 */
function printBridgeSpecSummary(bridges) {
    if (!bridges.length) return;
    console.log('BRIDGE SPECS (cross-workspace references):');
    console.log('───────────────────────────────────────────────────────────────');
    for (const bridge of bridges) {
        console.log(`  ${bridge.label} → [${bridge.workspaces.join(', ')}]`);
    }
    console.log('');
}

/**
 * Prints convention coverage and the labels of orphaned conventions.
 *
 * @param {{enforced: string[], orphaned: string[]}} coverage - Convention coverage result.
 * @returns {void}
 */
function printConventionSummary(coverage) {
    console.log('CONVENTION COVERAGE:');
    console.log('───────────────────────────────────────────────────────────────');
    console.log(`  Enforced : ${coverage.enforced.length}`);
    console.log(`  Orphaned : ${coverage.orphaned.length}`);
    if (coverage.orphaned.length) {
        for (const id of coverage.orphaned) {
            const node = nodes.get(id);
            console.log(`    ${node ? node.label : id}`);
        }
    }
    console.log('');
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN PIPELINE: extract → build → analyze → export
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Runs the pipeline and writes the output the flags ask for.
 *
 * @returns {boolean} True when the human-readable summary was printed (the only output that
 *          may carry a line about the cache).
 */
function buildAndExport() {
    // 1. Extract workspaces
    const workspaceScopes = extractWorkspaces();
    const workspaceNames = Object.keys(workspaceScopes);

    // 2. Extract conventions (before specs, so conv nodes exist for edge linking)
    extractConventions();

    // 3. For each workspace: extract spec registry, spec details, phases, plan links
    for (const wsName of workspaceNames) extractWorkspaceContent(wsName);

    // 4. Compute degrees and run analysis
    const degrees = computeDegrees();
    const analysis = runAnalysis(degrees, workspaceScopes);

    // 5. Export
    if (jsonFlag) {
        const json = toJSON(analysis);
        if (!outFlag) {
            console.log(json);
            return false;
        }
        const absOut = outPath
            ? path.resolve(outPath)
            : path.join(graphPaths(designAbs).dir, 'query.json');
        mkdirSafe(path.dirname(absOut));
        writeFileSafe(absOut, json);
        console.log(
            `Spec graph JSON written to: ${normalizePath(path.relative(rootDir, absOut))} ` +
                `(${analysis.summary.total_nodes} nodes, ${analysis.summary.total_edges} edges, ` +
                `~${Math.round(json.length / 3.5)} tokens; read only the part you need)`,
        );
        return false;
    }

    if (htmlFlag) {
        // A path the user typed is relative to where they typed it; the default is the project's.
        const absPath = htmlPath
            ? path.resolve(htmlPath)
            : path.resolve(rootDir, DEFAULT_HTML_PATH);
        const html = toHTML(analysis);
        // The graph folder may not exist yet: nothing else has written into it.
        mkdirSafe(path.dirname(absPath));
        writeFileSafe(absPath, html);
        if (!htmlPath) {
            const retired = retireLegacyGraph(designAbs, rootDir, 'page');
            if (retired.length > 0) console.log(`Retired legacy graph page: ${retired.join(', ')}`);
        }
        const relPath = path.relative(rootDir, absPath);
        console.log(`Spec graph written to: ${normalizePath(relPath)}`);
        console.log(
            `  ${analysis.summary.total_nodes} nodes, ${analysis.summary.total_edges} edges`,
        );
        return false;
    }

    printSummary(analysis);
    return true;
}

/**
 * Entry point. After a build has written its output, the extraction cache is pruned to the files
 * the build used: the entry of a file that changed or disappeared is never asked for again, and
 * nothing else would ever remove it. A build that throws prunes nothing, and neither does one that
 * bypassed the cache (it used no entry, so every entry would look stale).
 *
 * @returns {void}
 */
function main() {
    const printedSummary = buildAndExport();
    if (noCacheFlag) return;
    const removed = graphCache.pruneUnused(designAbs);
    if (printedSummary && removed > 0) {
        console.log(
            `Extraction cache : pruned ${removed} stale ${removed === 1 ? 'file' : 'files'}`,
        );
    }
}

main();
