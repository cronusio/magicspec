#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('export-wiki', module);

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const diagnostics = require('./lib/diagnostics');
const { reportUnavailable } = require('./lib/memory-refresh');
const {
    normalizePath,
    resolveDesignRoot,
    resolveProjectRoot,
    executorHint,
    graphPaths,
} = require('./utils');
const { slugify, joinMarkdown } = require('./lib/wiki-text');
const {
    documentsOf,
    unitLink,
    documentSlug,
    renderDocumentArticle,
    renderSetWorkspaceArticle,
} = require('./lib/doc-set-wiki');

// ═══════════════════════════════════════════════════════════════════════════
// SPEC GRAPH WIKI EXPORT
// ═══════════════════════════════════════════════════════════════════════════
//
// Generates a Wikipedia-style, agent-navigable Markdown wiki from the
// Specification Knowledge Graph.
//
// Exports the graph of the document sets as a navigable wiki.
//
// Outputs (under $designDir/.graph/wiki/):
//   index.md                                 — entry point
//   workspace__{name}.md                     — per-workspace overview
//   doc__{workspace}__{document}.md          — per-document article
//
// Usage:
//   node skills/magicspec/scripts/executor.js export-wiki
//   node skills/magicspec/scripts/executor.js export-wiki --from-file <graph.json>
//   node skills/magicspec/scripts/executor.js export-wiki --out <wiki-dir>
//
// Environment:
//   MAGIC_WORKSPACE_DIR — workspace design directory (default: .magicspec)

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const rootDir = resolveProjectRoot();
const { designAbs } = resolveDesignRoot(rootDir);

/** Optional pre-built graph.json path (skip running build-spec-graph). */
const fromFileIdx = args.indexOf('--from-file');
const fromFile = fromFileIdx !== -1 ? args[fromFileIdx + 1] : null;

/** Optional wiki output directory override. */
const outIdx = args.indexOf('--out');
const outDir = outIdx !== -1 ? path.resolve(args[outIdx + 1]) : graphPaths(designAbs).wiki;

// ═══════════════════════════════════════════════════════════════════════════
// GRAPH LOADING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Loads the spec graph either from a pre-built JSON file or by invoking
 * `build-spec-graph --json` via the executor.
 *
 * @returns {{nodes: object[], edges: object[], analysis: object}}
 */
function loadGraph() {
    if (fromFile) {
        const abs = path.resolve(fromFile);
        if (!fs.existsSync(abs)) {
            console.error(`HALT: --from-file path does not exist: ${abs}`);
            process.exit(1);
        }
        try {
            return JSON.parse(fs.readFileSync(abs, 'utf8'));
        } catch (err) {
            console.error(`HALT: --from-file is not valid JSON (${err.message}): ${abs}`);
            process.exit(1);
        }
    }

    const executorPath = path.join(__dirname, 'executor.js');
    const stdout = execFileSync(
        process.execPath,
        [
            executorPath,
            'build-spec-graph',
            '--json',
        ],
        {
            cwd: rootDir,
            env: process.env,
            timeout: 60000,
            // The graph arrives on stdout; the default 1 MiB buffer ends the run with a stack trace
            // on a large set.
            maxBuffer: 256 * 1024 * 1024,
        },
    );
    return JSON.parse(stdout.toString('utf8'));
}

// ═══════════════════════════════════════════════════════════════════════════
// INDEXING HELPERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Returns the wiki filename (without extension) for a workspace node.
 *
 * @param {object} node
 * @returns {string}
 */
function workspaceSlug(node) {
    return `workspace__${slugify(node.label)}`;
}

// ═══════════════════════════════════════════════════════════════════════════
// ARTICLE RENDERERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * The counts under the index title.
 *
 * @param {object[]} workspaces
 * @param {Map<string, Map<string, object[]>>} documents
 * @returns {string}
 */
function headline(workspaces, documents) {
    const files = [
        ...documents.values(),
    ].reduce((sum, set) => sum + set.size, 0);
    return `${workspaces.length} workspaces · ${files} documents`;
}

/**
 * One index line per workspace, with the documents it holds.
 *
 * @param {object[]} workspaces
 * @param {Map<string, Map<string, object[]>>} documents
 * @returns {string[]}
 */
function workspaceLines(workspaces, documents) {
    return workspaces
        .sort((a, b) => a.label.localeCompare(b.label))
        .map(
            (ws) =>
                `- [[${workspaceSlug(ws)}|${ws.label}]] — ${documents.get(ws.label)?.size ?? 0} documents`,
        );
}

/**
 * The name of a most connected node: a unit links to its article.
 *
 * @param {object} node - A god node of the analysis.
 * @param {Map<string, object>} byId
 * @returns {string}
 */
function godNodeName(node, byId) {
    const unit = node.type === 'unit' ? byId.get(node.id) : undefined;
    return unit ? unitLink(unit) : node.label;
}

/**
 * The most connected nodes of the index, or nothing when the analysis names none.
 *
 * @param {object} analysis
 * @param {Map<string, object>} byId
 * @returns {string[]}
 */
function godNodeLines(analysis, byId) {
    const nodes = analysis?.god_nodes;
    if (!Array.isArray(nodes) || nodes.length === 0) return [];
    return [
        '## God Nodes',
        '',
        '_Most connected nodes — the load-bearing abstractions._',
        '',
        ...nodes.map((g) => `- ${godNodeName(g, byId)} — ${g.degree} edges (${g.type})`),
        '',
    ];
}

/**
 * Renders the top-level index article.
 *
 * @param {object[]} workspaces
 * @param {object} analysis
 * @param {Map<string, Map<string, object[]>>} documents
 * @param {Map<string, object>} byId
 * @returns {string}
 */
function renderIndex(workspaces, analysis, documents, byId) {
    const lines = [];
    lines.push('# Specification Knowledge Graph — Wiki Index', '');
    lines.push(
        '> Auto-generated by `export-wiki`. Start here — read a workspace page for a map, then drill into the document pages for detail.',
        '',
    );
    lines.push(headline(workspaces, documents), '');

    lines.push('## Workspaces', '');
    lines.push(...workspaceLines(workspaces, documents), '');
    lines.push(...godNodeLines(analysis, byId));

    lines.push(`> Regenerate with \`${executorHint()} export-wiki\`.`);
    return joinMarkdown(lines);
}

// ═══════════════════════════════════════════════════════════════════════════
// WRITE LAYER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Overwrites a file atomically via temp + rename.
 *
 * @param {string} absPath
 * @param {string} content
 */
function writeAtomic(absPath, content) {
    fs.mkdirSync(path.dirname(absPath), {
        recursive: true,
    });
    const tmp = `${absPath}.tmp`;
    fs.writeFileSync(tmp, content, 'utf8');
    try {
        fs.renameSync(tmp, absPath);
    } catch (err) {
        if (err.code === 'EPERM' || err.code === 'EBUSY') {
            fs.copyFileSync(tmp, absPath);
            try {
                fs.unlinkSync(tmp);
            } catch (_) {}
        } else {
            throw err;
        }
    }
}

/**
 * Removes every page inside the wiki directory (keeps the directory): the `.md` files, and the
 * `.md.tmp` a write that was interrupted left behind, which no later write would ever replace.
 *
 * @param {string} dir
 */
function pruneWiki(dir) {
    if (!fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
        if (name.endsWith('.md') || name.endsWith('.md.tmp')) {
            try {
                fs.unlinkSync(path.join(dir, name));
            } catch (_) {}
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// ARTIFACT INDEX
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Refreshes the artifact index after the wiki, so one refresh keeps graph, wiki and index
 * current (AM-5). The indexer runs as its own command through the executor, which gives it
 * the runtime flag that keeps the SQLite module's warning out of this output. It can never
 * fail the refresh (AM-8): a failure to start or finish it is recorded and reported in one
 * line, and the wiki that was just written stands.
 *
 * @returns {void}
 */
function refreshArtifactIndex() {
    try {
        const out = execFileSync(
            process.execPath,
            [
                path.join(__dirname, 'executor.js'),
                'memory-index',
            ],
            {
                cwd: rootDir,
                env: process.env,
                encoding: 'utf8',
                stdio: [
                    'ignore',
                    'pipe',
                    'pipe',
                ],
                timeout: 300000,
                maxBuffer: 16 * 1024 * 1024,
            },
        );
        for (const line of out.split('\n')) {
            if (line.startsWith('[memory-index]'))
                console.log(line.replace('[memory-index]', 'Artifact index:'));
        }
    } catch (err) {
        const reason = reportUnavailable('export-wiki', err, diagnostics.record);
        console.log(
            `[Index-Refresh] The artifact index was not refreshed: ${reason}. Search the text with grep instead.`,
        );
    }
}

/**
 * Writes the article of every document of every workspace.
 *
 * @param {ReturnType<typeof documentsOf>} documents
 * @param {object[]} edges
 * @param {Map<string, object>} byId
 * @returns {{files: number, units: number}} How many documents and units were written.
 */
function writeDocumentArticles(documents, edges, byId) {
    const count = {
        files: 0,
        units: 0,
    };
    for (const [workspace, files] of documents) {
        for (const [file, units] of files) {
            const article = renderDocumentArticle(workspace, file, units, edges, byId);
            writeAtomic(path.join(outDir, `${documentSlug(workspace, file)}.md`), article);
            count.files++;
            count.units += units.length;
        }
    }
    return count;
}

/**
 * Writes the article of every workspace, listing the documents of its set.
 *
 * @param {object[]} workspaces
 * @param {ReturnType<typeof documentsOf>} documents
 */
function writeWorkspaceArticles(workspaces, documents) {
    for (const ws of workspaces) {
        const article = renderSetWorkspaceArticle(ws.label, documents.get(ws.label) ?? new Map());
        writeAtomic(path.join(outDir, `${workspaceSlug(ws)}.md`), article);
    }
}

/**
 * Says where the wiki went and what it holds.
 *
 * @param {object[]} workspaces
 * @param {{files: number, units: number}} set - The documents and units written.
 */
function printExported(workspaces, set) {
    console.log(`Wiki exported → ${normalizePath(path.relative(rootDir, outDir) || outDir)}`);
    console.log(
        `  ${workspaces.length} workspaces · ${set.files} documents · ${set.units} units · 1 index`,
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Loads the graph and writes the wiki index and generated article pages.
 *
 * @returns {void}
 */
function main() {
    const graph = loadGraph();
    const nodes = graph.nodes || [];
    const edges = graph.edges || [];
    const analysis = graph.analysis || {};

    const byId = new Map(
        nodes.map((n) => [
            n.id,
            n,
        ]),
    );
    const workspaces = nodes.filter((n) => n.type === 'workspace');

    fs.mkdirSync(outDir, {
        recursive: true,
    });
    pruneWiki(outDir);

    // Index
    const documents = documentsOf(nodes);
    writeAtomic(path.join(outDir, 'index.md'), renderIndex(workspaces, analysis, documents, byId));

    // Workspaces
    writeWorkspaceArticles(workspaces, documents);

    printExported(workspaces, writeDocumentArticles(documents, edges, byId));

    if (outIdx === -1) {
        // The index belongs to the project's state folder: a wiki written elsewhere, or from a
        // graph file, is not the project's refresh.
        if (!fromFile) refreshArtifactIndex();
    }
}

main();
