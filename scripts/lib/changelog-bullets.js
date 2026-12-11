#!/usr/bin/env node
// @ts-check
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// CHANGELOG BULLET COMPOSER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Composes the short, machine-generated bullet `finalize.js` appends to the
 * product's root `CHANGELOG.md`, plus the category it belongs under.
 */

/**
 * Derives the CHANGELOG category for a workflow + file set. Can be
 * overridden by the spec frontmatter (`type: bugfix` → `Fixed`), but
 * finalize.js does not parse frontmatter in Phase 3 — the heuristic here
 * is based on git status only.
 *
 * @param {string} workflow
 * @param {Array<{path: string, status: string}>} files
 * @returns {string} One of: Added | Changed | Fixed | Removed
 */
function deriveChangelogCategory(workflow, files) {
    switch (workflow) {
        case 'spec': {
            if (files.every((f) => f.status === 'added')) return 'Added';
            if (files.every((f) => f.status === 'deleted')) return 'Removed';
            return 'Changed';
        }
        case 'fix':
            return 'Fixed';
        case 'plan':
        case 'task':
        case 'run':
        case 'rule':
            return 'Changed';
        default:
            return 'Changed';
    }
}

/**
 * Builds a short human-readable CHANGELOG bullet summarising the workflow outcome.
 *
 * @param {string} workflow
 * @param {string} workspace
 * @param {Array<{path: string, status: string}>} files
 * @returns {string}
 */
function buildChangelogBullet(workflow, workspace, files) {
    switch (workflow) {
        case 'spec':
            return specBullet(workspace, files);
        case 'plan':
            return `Updated implementation plan (${workspace})`;
        case 'task':
            return `Updated task files (${workspace})`;
        case 'run':
            return `Updated task execution state (${workspace})`;
        case 'fix':
            return fixBullet(workspace, files);
        case 'simulate':
            return simulationBullet(workspace, files);
        case 'rule':
            return `Updated workspace rules (${workspace})`;
        case 'review':
            return reviewBullet(workspace, files);
        case 'measure':
            return measureBullet(workspace, files);
        case 'ship':
            return `Carried finished work out (${workspace})`;
        case 'docs':
            return `Updated the documentation (${workspace})`;
        default:
            return `Updated ${workspace} workspace`;
    }
}

/**
 * @param {string} workspace
 * @param {Array<{path: string, status: string}>} files
 * @returns {string}
 */
function specBullet(workspace, files) {
    const specs = files.filter((f) => /\/spec\/[^/]+\.md$/.test(f.path));
    if (specs.length === 0) {
        // A rule captured during a spec session changes a rules file and nothing else.
        if (files.length > 0 && files.every((f) => /(^|\/)rules\.md$/.test(f.path))) {
            return `Updated workspace rules (${workspace})`;
        }
        // What changed is the product, the stack layer or the change records.
        return `Updated the specification set (${workspace})`;
    }
    const verb = specs.every((f) => f.status === 'added') ? 'Added' : 'Updated';
    // Changelog text is user-facing; keep specification identifiers out of it.
    return specs.length === 1
        ? `${verb} a specification (${workspace})`
        : `${verb} ${specs.length} specifications (${workspace})`;
}

/**
 * @param {string} workspace
 * @param {Array<{path: string, status: string}>} files
 * @returns {string}
 */
function fixBullet(workspace, files) {
    const tasks = files.filter((f) => f.path.includes('/tasks/'));
    return tasks.length > 1
        ? `Repaired ${tasks.length} reported defects (${workspace})`
        : `Repaired a reported defect (${workspace})`;
}

/**
 * @param {string} workspace
 * @param {Array<{path: string, status: string}>} files
 * @returns {string}
 */
function simulationBullet(workspace, files) {
    const areas = files.filter((f) => f.path.includes('/simulations/'));
    return areas.length > 1
        ? `Ran the user scenarios of ${areas.length} areas (${workspace})`
        : `Ran the user scenarios (${workspace})`;
}

/**
 * @param {string} workspace
 * @param {Array<{path: string, status: string}>} files
 * @returns {string}
 */
function reviewBullet(workspace, files) {
    const records = files.filter((f) => f.path.includes('/reviews/'));
    return records.length > 1
        ? `Recorded ${records.length} reviews (${workspace})`
        : `Recorded a review (${workspace})`;
}

/**
 * Names the kinds a measurement reported (`measures/{kind}.md`); the debt register is no kind.
 *
 * @param {string} workspace
 * @param {Array<{path: string, status: string}>} files
 * @returns {string}
 */
function measureBullet(workspace, files) {
    const kinds = files
        .map((f) => /\/measures\/([^/]+)\.md$/.exec(f.path)?.[1])
        .filter((kind) => kind && kind !== 'debt');
    return `Measured ${
        kinds.length
            ? [
                  ...new Set(kinds),
              ].join(', ')
            : 'the project'
    } (${workspace})`;
}

module.exports = {
    deriveChangelogCategory,
    buildChangelogBullet,
};
