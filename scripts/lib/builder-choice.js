// @ts-check
'use strict';

const { setting } = require('./settings');
const { recordedSession } = require('./host-session');

// ═══════════════════════════════════════════════════════════════════════════
// BUILDER CHOICE (Who Builds a Task: the Session or a Subagent)
// ═══════════════════════════════════════════════════════════════════════════
//
// A subagent starts cold, which costs once; a session reads its whole context again at each call
// of the build. So a subagent pays where the session has grown large, and only the host knows
// that size. The line says who builds and why; it starts nothing.

/**
 * @param {string} projectRoot
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ subagent: boolean, reason: string }}
 */
function chooseBuilder(projectRoot, env) {
    const asked = setting(projectRoot, 'run.builder');
    if (asked !== 'auto')
        return {
            subagent: asked === 'subagent',
            reason: 'the setting run.builder says so',
        };
    const limit = Number(setting(projectRoot, 'nextSteps.freshAbove'));
    if (!(limit > 0))
        return {
            subagent: false,
            reason: 'the limit nextSteps.freshAbove is off',
        };
    const recorded = recordedSession(env);
    if (!recorded)
        return {
            subagent: false,
            reason: 'the host records no size of the session',
        };
    const thousands = Math.round(recorded.tokens / 1000);
    return thousands > limit
        ? {
              subagent: true,
              reason: `this session holds ${thousands}k tokens, read again at every call of the build`,
          }
        : {
              subagent: false,
              reason: `it holds ${thousands}k tokens, within the limit of ${limit}k`,
          };
}

/**
 * The line `pack` prints after the size of a pack.
 *
 * @param {string} projectRoot
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string}
 */
function builderLine(projectRoot, env = process.env) {
    const { subagent, reason } = chooseBuilder(projectRoot, env);
    return `Builder: ${subagent ? 'a subagent' : 'this session'} — ${reason}`;
}

module.exports = {
    builderLine,
};
