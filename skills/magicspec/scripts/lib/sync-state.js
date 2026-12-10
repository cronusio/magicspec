#!/usr/bin/env node
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// SYNC — STATE AREA
// ═══════════════════════════════════════════════════════════════════════════
//
// Recomputes the `Next` line of each set's live state and lists the checker's
// findings with the stage that owns each (SY-1, SY-2).

const { isRegisteredWorkspace } = require('./doc-set-state');
const { syncDocSet } = require('./doc-set-sync');

/**
 * Runs the `state` area for the sets in scope.
 *
 * @param {{report: ReturnType<import('./sync-report').createReport>, workspaces: {name: string, dir: string}[]}} ctx
 */
function syncState(ctx) {
    for (const workspace of ctx.workspaces) {
        if (isRegisteredWorkspace(workspace.dir, workspace.name)) syncDocSet(workspace, ctx.report);
    }
}

module.exports = {
    syncState,
};
