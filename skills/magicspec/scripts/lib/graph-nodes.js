'use strict';

/** @typedef {{id: string, degree?: number, [key: string]: unknown}} GraphNode */

/**
 * Returns the nodes with numeric degree, ordered from highest to lowest degree.
 *
 * @param {Map<string, GraphNode>} nodes - Graph nodes keyed by ID.
 * @param {number} limit - Maximum number of nodes to return.
 * @returns {GraphNode[]} The highest-degree nodes, with their original fields.
 */
function topNodesByDegree(nodes, limit) {
    return [
        ...nodes.values(),
    ]
        .filter((node) => typeof node.degree === 'number')
        .sort((left, right) => right.degree - left.degree)
        .slice(0, limit);
}

module.exports = {
    topNodesByDegree,
};
