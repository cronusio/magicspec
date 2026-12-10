// @ts-check
'use strict';

const fs = require('fs');
const path = require('path');

// ═══════════════════════════════════════════════════════════════════════════
// WORK IN FLIGHT (Shared Library)
// ═══════════════════════════════════════════════════════════════════════════
//
// The one predicate for "work is in flight": a workspace records the task being built on the
// `- Now:` line of its `memory/state.md`. Two scripts ask the question — `resume-state.js` (what
// would a session be resuming?) and `resolve-workspace.js` (which workspace has work open?) —
// and one implementation means they cannot come to disagree.

/**
 * The task a workspace records as being built, from the `- Now:` line of its `memory/state.md`.
 *
 * @param {string} wsDir - Absolute workspace design directory.
 * @returns {string|null} The recorded value, or null when the line is absent or says nothing.
 */
function setNow(wsDir) {
    let text;
    try {
        text = fs.readFileSync(path.join(wsDir, 'memory', 'state.md'), 'utf8');
    } catch {
        return null;
    }
    const value = /^- Now:[ \t]*(.*)$/m.exec(text)?.[1].trim() ?? '';
    return /^(—|-|none|)$/i.test(value) ? null : value;
}

/**
 * Whether a workspace has work in flight.
 *
 * @param {string} wsDir - Absolute workspace design directory.
 * @returns {boolean}
 */
function hasWorkInFlight(wsDir) {
    return setNow(wsDir) !== null;
}

module.exports = {
    hasWorkInFlight,
};
