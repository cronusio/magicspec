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
// surfaces structural changes: new and removed nodes and edges, and the
// evolution of the most connected nodes between iterations.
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
 * @typedef {{id: string, label: string, type: string, degree?: number, layer?: string, workspace?: string}} GraphNode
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
            'layer',
            'degree',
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
// HOTSPOT DIFF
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
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════

function main() {
    const before = loadSnapshot(beforePath);
    const after = loadSnapshot(afterPath);

    const nodeDiff = diffNodes(before.nodes, after.nodes);
    const edgeDiff = diffEdges(before.edges, after.edges);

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
