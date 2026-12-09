#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('diff-spec-graph', module);

const fs = require('fs');
const path = require('path');

// ═══════════════════════════════════════════════════════════════════════════
// GRAPH DIFF — Retrospective Structural Change Analysis
// ═══════════════════════════════════════════════════════════════════════════
//
// Compares two SDD graph snapshots (produced by build-spec-graph --json) and
// surfaces structural changes: new/removed nodes and edges, coverage shifts,
// god node evolution, orphan and convention drift between iterations.
//
// Usage:
//   node skills/magicspec/scripts/executor.js diff-spec-graph <before.json> <after.json>
//
// Typical workflow:
//   # Save snapshot before a sprint
//   node skills/magicspec/scripts/executor.js build-spec-graph --json > .magicspec/.graph/before.json
//
//   # ... implement tasks ...
//
//   # Save snapshot after the sprint
//   node skills/magicspec/scripts/executor.js build-spec-graph --json > .magicspec/.graph/snapshot.json
//
//   # Compare
//   node skills/magicspec/scripts/executor.js diff-spec-graph .magicspec/.graph/before.json .magicspec/.graph/snapshot.json

// ═══════════════════════════════════════════════════════════════════════════
// INPUT PARSING
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const JSON_OUTPUT = process.argv.includes('--json');

const [beforePath, afterPath] = args;

if (!beforePath || !afterPath) {
    console.error('Usage: diff-spec-graph <before.json> <after.json> [--json]');
    process.exit(1);
}

/**
 * Loads and validates a graph snapshot JSON file.
 *
 * @param {string} filePath - Path to the snapshot JSON.
 * @returns {{nodes: object[], edges: object[], analysis: object}}
 */
function loadSnapshot(filePath) {
    const abs = path.resolve(process.cwd(), filePath);
    if (!fs.existsSync(abs)) {
        console.error(`Error: file not found — ${filePath}`);
        process.exit(1);
    }
    try {
        const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
        if (!Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
            throw new Error('missing nodes or edges array');
        }
        return raw;
    } catch (err) {
        console.error(`Error: cannot parse ${filePath} — ${err.message}`);
        process.exit(1);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// NODE DIFF
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @typedef {{id: string, label: string, type: string, degree?: number, status?: string, layer?: number, workspace?: string}} GraphNode
 */

/**
 * Computes node-level changes between two snapshots.
 *
 * @param {GraphNode[]} before - Nodes from the before snapshot.
 * @param {GraphNode[]} after  - Nodes from the after snapshot.
 * @returns {{added: GraphNode[], removed: GraphNode[], changed: Array<{id: string, before: object, after: object, delta: object}>}}
 */
function diffNodes(before, after) {
    const beforeMap = new Map(
        before.map((n) => [
            n.id,
            n,
        ]),
    );
    const afterMap = new Map(
        after.map((n) => [
            n.id,
            n,
        ]),
    );

    const added = after.filter((n) => !beforeMap.has(n.id));
    const removed = before.filter((n) => !afterMap.has(n.id));

    const changed = [];
    for (const [id, bNode] of beforeMap) {
        const aNode = afterMap.get(id);
        if (!aNode) continue;

        const delta = {};
        const TRACKED = [
            'status',
            'layer',
            'degree',
            'version',
        ];
        for (const field of TRACKED) {
            if (bNode[field] !== aNode[field]) {
                delta[field] = {
                    from: bNode[field],
                    to: aNode[field],
                };
            }
        }

        if (Object.keys(delta).length) {
            changed.push({
                id,
                before: bNode,
                after: aNode,
                delta,
            });
        }
    }

    return {
        added,
        removed,
        changed,
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// EDGE DIFF
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @typedef {{from: string, to: string, relation: string}} GraphEdge
 */

/**
 * Creates a canonical string key for an edge (order-independent for undirected).
 *
 * @param {GraphEdge} edge
 * @returns {string}
 */
function edgeKey(edge) {
    return `${edge.relation}|${edge.from}|${edge.to}`;
}

/**
 * Computes edge-level changes between two snapshots.
 *
 * @param {GraphEdge[]} before
 * @param {GraphEdge[]} after
 * @returns {{added: GraphEdge[], removed: GraphEdge[]}}
 */
function diffEdges(before, after) {
    const beforeSet = new Set(before.map(edgeKey));
    const afterSet = new Set(after.map(edgeKey));

    return {
        added: after.filter((e) => !beforeSet.has(edgeKey(e))),
        removed: before.filter((e) => !afterSet.has(edgeKey(e))),
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// ANALYSIS DIFF
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Computes degree rankings for nodes and returns top N by degree.
 *
 * @param {GraphNode[]} nodes
 * @param {number} [topN=5]
 * @returns {Array<{id: string, label: string, type: string, degree: number}>}
 */
function topByDegree(nodes, topN = 5) {
    return [
        ...nodes,
    ]
        .filter((n) => typeof n.degree === 'number')
        .sort((a, b) => b.degree - a.degree)
        .slice(0, topN)
        .map((n) => ({
            id: n.id,
            label: n.label,
            type: n.type,
            degree: n.degree,
        }));
}

/**
 * Compares coverage stats between two analysis objects.
 *
 * @param {object} beforeAnalysis
 * @param {object} afterAnalysis
 * @returns {object} Coverage delta per workspace.
 */
function diffCoverage(beforeAnalysis, afterAnalysis) {
    const bStats = beforeAnalysis?.coverage_stats || {};
    const aStats = afterAnalysis?.coverage_stats || {};
    const allWs = new Set([
        ...Object.keys(bStats),
        ...Object.keys(aStats),
    ]);
    const result = {};

    for (const ws of allWs) {
        const b = bStats[ws] || {
            specs: 0,
            files_covered: 0,
            total_scope: 0,
            coverage_pct: 0,
        };
        const a = aStats[ws] || {
            specs: 0,
            files_covered: 0,
            total_scope: 0,
            coverage_pct: 0,
        };

        result[ws] = {
            specs_delta: a.specs - b.specs,
            covered_delta: a.files_covered - b.files_covered,
            scope_delta: a.total_scope - b.total_scope,
            coverage_pct_delta: Math.round((a.coverage_pct - b.coverage_pct) * 10) / 10,
            before: b,
            after: a,
        };
    }

    return result;
}

/**
 * Computes the set difference of two string arrays.
 *
 * @param {string[]} before
 * @param {string[]} after
 * @returns {{gained: string[], lost: string[]}}
 */
function setDiff(before, after) {
    const bSet = new Set(before);
    const aSet = new Set(after);
    return {
        gained: after.filter((x) => !bSet.has(x)),
        lost: before.filter((x) => !aSet.has(x)),
    };
}

/**
 * Computes top-level analysis changes: orphans, missing-implements, conventions.
 *
 * @param {object} ba - Before analysis object.
 * @param {object} aa - After analysis object.
 * @returns {object}
 */
function diffAnalysis(ba, aa) {
    ba = ba || {};
    aa = aa || {};

    const orphanDiff = setDiff(ba.orphaned_files || [], aa.orphaned_files || []);

    const missingImplDiff = setDiff(
        (ba.missing_implements || []).map((m) => m.id || m),
        (aa.missing_implements || []).map((m) => m.id || m),
    );

    const bConvOrphan = ba.convention_coverage?.orphaned || [];
    const aConvOrphan = aa.convention_coverage?.orphaned || [];
    const convDiff = setDiff(bConvOrphan, aConvOrphan);

    return {
        orphanDiff,
        missingImplDiff,
        convDiff,
    };
}

// ═══════════════════════════════════════════════════════════════════════════
// OUTPUT — HUMAN-READABLE REPORT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Formats a numeric delta with a +/- prefix and optional suffix.
 *
 * @param {number} n
 * @param {string} [suffix='']
 * @returns {string}
 */
function fmtDelta(n, suffix = '') {
    if (n === 0) return `±0${suffix}`;
    return n > 0 ? `+${n}${suffix}` : `${n}${suffix}`;
}

/**
 * Prints the opening lines of the graph diff report.
 *
 * @param {object} summary - Snapshot counts and their deltas.
 * @returns {void}
 */
function printReportHeader(summary) {
    console.log('');
    console.log('GRAPH DIFF — Retrospective Structural Change');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`Before : ${summary.before_nodes} nodes, ${summary.before_edges} edges`);
    console.log(`After  : ${summary.after_nodes} nodes, ${summary.after_edges} edges`);
    console.log(
        `Delta  : nodes ${fmtDelta(summary.node_delta)}, edges ${fmtDelta(summary.edge_delta)}`,
    );
    console.log('');
}

/**
 * Prints the added, removed, and changed graph nodes.
 *
 * @param {{added: object[], removed: object[], changed: object[]}} nodes - Node changes.
 * @returns {void}
 */
function printNodeChanges(nodes) {
    console.log('NODE CHANGES:');
    console.log('───────────────────────────────────────────────────────────────');
    printNodeGroup('Added', nodes.added, '+');
    printNodeGroup('Removed', nodes.removed, '-');
    printChangedNodes(nodes.changed);
    console.log('');
}

/**
 * Prints one added or removed node group.
 *
 * @param {string} label - Group heading.
 * @param {object[]} group - Changed nodes.
 * @param {string} marker - Display marker for each node.
 * @returns {void}
 */
function printNodeGroup(label, group, marker) {
    if (!group.length) {
        console.log(`  ${label} : none`);
        return;
    }
    console.log(`  ${label} (${group.length}):`);
    for (const node of group) {
        console.log(`    ${marker} [${node.type}] ${node.label}`);
    }
}

/**
 * Prints nodes whose tracked properties changed.
 *
 * @param {object[]} changed - Nodes with property deltas.
 * @returns {void}
 */
function printChangedNodes(changed) {
    if (!changed.length) return;
    console.log(`  Changed (${changed.length}):`);
    for (const node of changed) {
        const parts = Object.entries(node.delta).map(
            ([key, value]) => `${key}: ${value.from} → ${value.to}`,
        );
        console.log(`    ~ ${node.id} (${parts.join(', ')})`);
    }
}

/**
 * Prints added and removed graph edges, showing at most ten of each.
 *
 * @param {{added: object[], removed: object[]}} edges - Edge changes.
 * @returns {void}
 */
function printEdgeChanges(edges) {
    console.log('EDGE CHANGES:');
    console.log('───────────────────────────────────────────────────────────────');
    printEdgeGroup('Added', edges.added, '+');
    printEdgeGroup('Removed', edges.removed, '-');
    console.log('');
}

/**
 * Prints one edge-change group and its overflow count.
 *
 * @param {string} label - Group heading.
 * @param {object[]} group - Changed edges.
 * @param {string} marker - Display marker for each edge.
 * @returns {void}
 */
function printEdgeGroup(label, group, marker) {
    if (!group.length) {
        console.log(`  ${label} : none`);
        return;
    }
    console.log(`  ${label} (${group.length}):`);
    for (const edge of group.slice(0, 10)) {
        console.log(`    ${marker} ${edge.from} --[${edge.relation}]--> ${edge.to}`);
    }
    if (group.length > 10) console.log(`    ... and ${group.length - 10} more`);
}

/**
 * Prints the five highest-degree nodes before and after the change.
 *
 * @param {{before: object[], after: object[]}} godNodes - Before and after rankings.
 * @param {Map<string, object>} beforeNodesMap - Nodes in the before snapshot by id.
 * @returns {void}
 */
function printGodNodeEvolution(godNodes, beforeNodesMap) {
    console.log('GOD NODE EVOLUTION (top 5 by degree):');
    console.log('───────────────────────────────────────────────────────────────');
    console.log('  Before:');
    for (const node of godNodes.before) {
        console.log(`    ${node.label} [${node.type}] degree=${node.degree}`);
    }
    console.log('  After:');
    for (const node of godNodes.after) {
        const beforeNode = beforeNodesMap.get(node.id);
        const degreeDelta =
            beforeNode && typeof beforeNode.degree === 'number'
                ? ` (${fmtDelta(node.degree - beforeNode.degree)})`
                : ' (new)';
        console.log(`    ${node.label} [${node.type}] degree=${node.degree}${degreeDelta}`);
    }
    console.log('');
}

/**
 * Prints per-workspace coverage changes.
 *
 * @param {Record<string, object>} coverage - Coverage deltas by workspace.
 * @returns {void}
 */
function printCoverageChanges(coverage) {
    console.log('COVERAGE CHANGES (per workspace):');
    console.log('───────────────────────────────────────────────────────────────');
    for (const [workspace, delta] of Object.entries(coverage)) {
        const pct = delta.coverage_pct_delta;
        const trend = pct > 0 ? '↑' : pct < 0 ? '↓' : '=';
        console.log(`  ${workspace}: ${trend} ${fmtDelta(delta.coverage_pct_delta, '%')} coverage`);
        console.log(
            `    specs ${fmtDelta(delta.specs_delta)}, files covered ${fmtDelta(delta.covered_delta)}`,
        );
        console.log(`    ${delta.before.coverage_pct}% → ${delta.after.coverage_pct}%`);
    }
    console.log('');
}

/**
 * Prints orphan, missing-implements, and convention drift.
 *
 * @param {{orphanDiff: object, missingImplDiff: object, convDiff: object}} analysis - Drift deltas.
 * @returns {void}
 */
function printDriftAnalysis(analysis) {
    console.log('DRIFT ANALYSIS:');
    console.log('───────────────────────────────────────────────────────────────');
    console.log('  Orphaned files:');
    printAnalysisDiff('', analysis.orphanDiff);
    console.log('  Missing Implements:');
    printAnalysisDiff('', analysis.missingImplDiff);
    console.log('  Convention orphans:');
    printAnalysisDiff('', analysis.convDiff);
    console.log('');
}

/**
 * Prints the gains and losses in one drift category.
 *
 * @param {string} label - Optional prefix for the unchanged message.
 * @param {{gained: string[], lost: string[]}} diff - Values gained or lost.
 * @returns {void}
 */
function printAnalysisDiff(label, diff) {
    if (!diff.gained.length && !diff.lost.length) {
        console.log(`  ${label}: no change`);
        return;
    }
    if (diff.lost.length)
        diff.lost.forEach((value) => {
            console.log(`    ✓ resolved: ${value}`);
        });
    if (diff.gained.length)
        diff.gained.forEach((value) => {
            console.log(`    ✗ new:      ${value}`);
        });
}

/**
 * Prints a complete human-readable graph diff report to stdout.
 *
 * @param {object} diff - Full diff result object.
 * @returns {void}
 */
function printReport(diff) {
    printReportHeader(diff.summary);
    printNodeChanges(diff.nodes);
    printEdgeChanges(diff.edges);
    printGodNodeEvolution(diff.godNodes, diff.beforeNodesMap);
    printCoverageChanges(diff.coverage);
    printDriftAnalysis(diff.analysis);
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════

function main() {
    const before = loadSnapshot(beforePath);
    const after = loadSnapshot(afterPath);

    const nodeDiff = diffNodes(before.nodes, after.nodes);
    const edgeDiff = diffEdges(before.edges, after.edges);
    const coverage = diffCoverage(before.analysis, after.analysis);
    const analysis = diffAnalysis(before.analysis, after.analysis);

    const beforeNodesMap = new Map(
        before.nodes.map((n) => [
            n.id,
            n,
        ]),
    );

    const diff = {
        summary: {
            before_nodes: before.nodes.length,
            after_nodes: after.nodes.length,
            before_edges: before.edges.length,
            after_edges: after.edges.length,
            node_delta: after.nodes.length - before.nodes.length,
            edge_delta: after.edges.length - before.edges.length,
        },
        nodes: nodeDiff,
        edges: edgeDiff,
        godNodes: {
            before: topByDegree(before.nodes),
            after: topByDegree(after.nodes),
        },
        coverage,
        analysis,
        beforeNodesMap,
    };

    if (JSON_OUTPUT) {
        const { beforeNodesMap: _, ...clean } = diff;
        clean.godNodes.before = [
            ...clean.godNodes.before,
        ];
        clean.godNodes.after = [
            ...clean.godNodes.after,
        ];
        console.log(JSON.stringify(clean, null, 2));
    } else {
        printReport(diff);
    }
}

main();
