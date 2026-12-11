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
    loadGitignore,
    isSkippedDir,
    compilePathSet,
    STATE_DIR_NAME,
    BUILD_NOISE_DIRS,
} = require('./utils');
const { isRegisteredWorkspace } = require('./lib/doc-set-state');
const { docSetGraph } = require('./lib/doc-set-graph');
const { compareMap, projectFiles } = require('./lib/doc-set-coverage');

// ═══════════════════════════════════════════════════════════════════════════
// SPECIFICATION KNOWLEDGE GRAPH — BUILD & EXPORT
// ═══════════════════════════════════════════════════════════════════════════
//
// Builds an interactive knowledge graph from the document sets of the registered workspaces.
// Pipeline: extract → build → analyze → export (JSON / HTML / summary).
//
// Usage:
//   node skills/magicspec/scripts/executor.js build-spec-graph [--json [--out [path]]] [--html [path]]
//
// `--json` prints the whole graph to stdout (tens of thousands of tokens on a large
// set). `--json --out` writes it to a file instead (default: graph/query.json in
// the state folder) and prints one line, so an agent reads only the part it needs.
//
// Environment:
//   MAGIC_WORKSPACE_DIR — workspace design directory (default: .magicspec)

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

const rootDir = resolveProjectRoot();

const { designDir, designAbs } = resolveDesignRoot(rootDir);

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
 * @param {object} [extra={}] - Additional properties (workspace, form, layer, file).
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
 * every top-level entry of the project rather than nothing.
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
// EXTRACTION — DOCUMENT SETS (workspaces)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Adds the units of a workspace's document set as nodes, each contained in its workspace, and
 * the references between them as edges. A folder that is no registered workspace contributes none.
 *
 * @param {string} wsName - Workspace name.
 */
function extractDocSet(wsName) {
    const dir = path.join(designAbs, wsName);
    if (!isRegisteredWorkspace(dir, wsName)) return;
    const graph = docSetGraph(dir, wsName);
    for (const node of graph.nodes) {
        addNode(node.id, node.label, 'unit', node.extra);
        addEdge(`ws:${wsName}`, node.id, 'contains');
    }
    for (const edge of graph.edges) addEdge(edge.from, edge.to, 'references');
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
 * Coverage of each document set from its map: the share of the files of the workspace's scope
 * that a map row holds, and the files none holds. A set without a map has no figure.
 *
 * @param {Record<string, string[]>} scopes - Workspace name → scope entries.
 * @returns {Record<string, {files_covered: number, total_scope: number, coverage_pct: number, unmapped: string[]}>}
 */
function mapCoverage(scopes) {
    const files = projectFiles(rootDir);
    const coverage = {};
    for (const [name, scope] of Object.entries(scopes)) {
        const dir = path.join(designAbs, name);
        if (!isRegisteredWorkspace(dir, name)) continue;
        const inScope = compilePathSet(scope);
        const compared = compareMap(dir, rootDir, files.filter(inScope.matches));
        if (compared === null) continue;
        const held = compared.total - compared.unmapped.length;
        coverage[name] = {
            files_covered: held,
            total_scope: compared.total,
            coverage_pct: compared.total ? Math.round((held / compared.total) * 1000) / 10 : 0,
            unmapped: compared.unmapped,
        };
    }
    return coverage;
}

/**
 * Runs the analysis of the constructed graph.
 *
 * @param {Map<string, number>} degrees - Pre-computed degree map.
 * @param {Record<string, string[]>} scopes - Workspace name → scope entries.
 * @returns {object} Complete analysis results.
 */
function runAnalysis(degrees, scopes) {
    const typeCounts = {
        workspaces: 0,
        units: 0,
        files: 0,
    };
    for (const node of nodes.values()) {
        if (node.type === 'workspace') typeCounts.workspaces++;
        else if (node.type === 'unit') typeCounts.units++;
        else if (node.type === 'file') typeCounts.files++;
    }

    return {
        god_nodes: findGodNodes(degrees),
        coverage: mapCoverage(scopes),
        summary: {
            total_nodes: nodes.size,
            total_edges: edges.length,
            ...typeCounts,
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
  <div class="legend-item"><div class="legend-dot shape-dot" style="background:#50C878"></div> Unit</div>
  <div class="legend-item"><div class="legend-dot shape-square" style="background:#A0A0A0"></div> File</div>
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
  statsHtml += '<div class="stat-row"><span class="stat-label">Units</span><span class="stat-value">' + s.units + '</span></div>';
  statsHtml += '<div class="stat-row"><span class="stat-label">Files</span><span class="stat-value">' + s.files + '</span></div>';

  if (analysis.god_nodes && analysis.god_nodes.length) {
    statsHtml += '<div class="finding"><h4>God Nodes (top by degree)</h4><ul>';
    analysis.god_nodes.forEach(function(g) {
      statsHtml += '<li>' + esc(g.label) + ' (' + esc(g.type) + ', degree ' + esc(g.degree) + ')</li>';
    });
    statsHtml += '</ul></div>';
  }

  var covered = Object.keys(analysis.coverage || {});
  if (covered.length) {
    statsHtml += '<div class="finding"><h4>Coverage (files a map row holds)</h4><ul>';
    covered.forEach(function(name) {
      var c = analysis.coverage[name];
      statsHtml += '<li>' + esc(name) + ': ' + esc(c.coverage_pct) + '% (' + esc(c.files_covered) + ' of ' + esc(c.total_scope) + ')</li>';
    });
    statsHtml += '</ul></div>';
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

  var TYPE_COLORS = { workspace: '#4A90D9', unit: '#50C878', file: '#A0A0A0' };
  var TYPE_SHAPES = { workspace: 'diamond', unit: 'dot', file: 'square' };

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
    references: { color: '#50C878', dashes: [8, 4], width: 1.5, arrows: 'to' },
    scopes:     { color: '#333', dashes: false, width: 0.5 }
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
    if (r.form) html += '<div class="prop"><span class="prop-key">Form: </span><span class="prop-val">' + esc(r.form) + '</span></div>';
    if (r.layer !== undefined) html += '<div class="prop"><span class="prop-key">Layer: </span><span class="prop-val">' + esc(r.layer) + '</span></div>';
    if (r.file) html += '<div class="prop"><span class="prop-key">File: </span><span class="prop-val">' + esc(r.file) + '</span></div>';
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
    console.log(`  Units       ${String(s.units).padStart(7)}`);
    console.log(`  Files       ${String(s.files).padStart(7)}`);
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
    console.log('');

    printTypeCounts(s);
    console.log('');
    printGodNodeSummary(analysis.god_nodes);
    printCoverageSummary(analysis.coverage);
}

/**
 * Prints the coverage of each set that has a map.
 *
 * @param {ReturnType<typeof mapCoverage>} coverage
 * @returns {void}
 */
function printCoverageSummary(coverage) {
    const rows = Object.entries(coverage);
    if (!rows.length) return;
    console.log('COVERAGE (files of the scope that a map row holds):');
    console.log('───────────────────────────────────────────────────────────────');
    for (const [name, c] of rows)
        console.log(`  ${name}: ${c.coverage_pct}% (${c.files_covered} of ${c.total_scope} files)`);
    console.log('');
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

// ═══════════════════════════════════════════════════════════════════════════
// MAIN PIPELINE: extract → build → analyze → export
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Runs the pipeline and writes the output the flags ask for.
 *
 * @returns {void}
 */
function main() {
    // 1. Workspaces and their scopes
    const scopes = extractWorkspaces();

    // 2. The units of each document set
    for (const wsName of Object.keys(scopes)) extractDocSet(wsName);

    // 3. Degrees and analysis
    const analysis = runAnalysis(computeDegrees(), scopes);

    // 4. Export
    if (jsonFlag) {
        const json = toJSON(analysis);
        if (!outFlag) {
            console.log(json);
            return;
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
        return;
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
        }
        const relPath = path.relative(rootDir, absPath);
        console.log(`Spec graph written to: ${normalizePath(relPath)}`);
        console.log(
            `  ${analysis.summary.total_nodes} nodes, ${analysis.summary.total_edges} edges`,
        );
        return;
    }

    printSummary(analysis);
}

main();
