// @ts-check
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { setting } = require('./settings');
const { readInvocation, reenteredCommand } = require('./invocation');
const { detectHost } = require('./feedback');

// ═══════════════════════════════════════════════════════════════════════════
// SESSION ADVICE (when to start a new session, which model fits the next step)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * What each demand of the router's command table asks for. `plain` holds on every host;
 * `alias` and `fits` are the names Claude Code takes and records.
 *
 * @type {Record<string, {plain: string, effort: string, alias: string, fits: RegExp}>}
 */
const TIERS = {
    deep: {
        plain: 'the strongest model at high reasoning effort',
        effort: 'high',
        alias: 'opus',
        fits: /opus|fable/,
    },
    standard: {
        plain: 'a mid-tier model at medium reasoning effort',
        effort: 'medium',
        alias: 'sonnet',
        fits: /sonnet/,
    },
    light: {
        plain: 'a fast model at low reasoning effort',
        effort: 'low',
        alias: 'haiku',
        fits: /haiku/,
    },
};

/**
 * The commands of each host the engine knows them for: the one that starts a new session, and how
 * the model of a demand is chosen. A host not listed is named no command. `named` is the model
 * the settings give the demand.
 *
 * @typedef {{fresh: string, choose: (tier: typeof TIERS.deep, named: string|null) => string,
 *   record?: (env: NodeJS.ProcessEnv) => {tokens: number, model: string}|null}} Host
 * @type {Record<string, Host>}
 */
const HOSTS = {
    'claude-code': {
        fresh: '/clear',
        choose: (tier, named) =>
            `\`/model ${named || tier.alias}\` with \`/effort ${tier.effort}\``,
        record: claudeSession,
    },
    codex: {
        fresh: '/new',
        choose: chooseInMenu,
    },
    'gemini-cli': {
        fresh: '/clear',
        choose: chooseInMenu,
    },
    'qwen-code': {
        fresh: '/clear',
        choose: chooseInMenu,
    },
};

/**
 * @param {typeof TIERS.deep} tier
 * @param {string|null} named
 * @returns {string}
 */
function chooseInMenu(tier, named) {
    return `\`/model\`: ${named || tier.plain}`;
}

/** The end of a session log that is read: the last answers stand there. */
const LOG_TAIL_BYTES = 1 << 20;

// ───────────────────────────────────────────────────────────────────────────
// What The Host Recorded
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} line - One line of a session log.
 * @returns {{tokens: number, model: string}|null} The context one answer of the main
 *   conversation was given, or `null` for any other line.
 */
function contextOf(line) {
    if (!line.includes('"usage"')) return null;
    let record;
    try {
        record = JSON.parse(line);
    } catch {
        return null; // the first line of the tail is usually cut
    }
    if (record.type !== 'assistant' || record.isSidechain) return null;
    const { usage, model } = record.message || {};
    if (!usage || typeof model !== 'string' || model === '<synthetic>') return null;
    const tokens = [
        usage.input_tokens,
        usage.cache_creation_input_tokens,
        usage.cache_read_input_tokens,
    ].reduce((sum, part) => sum + (Number(part) || 0), 0);
    return tokens > 0
        ? {
              tokens,
              model,
          }
        : null;
}

/**
 * @param {string} file - A session log.
 * @returns {{tokens: number, model: string}|null} The latest context it records.
 */
function latestContext(file) {
    const size = fs.statSync(file).size;
    const tail = Buffer.alloc(Math.min(size, LOG_TAIL_BYTES));
    const handle = fs.openSync(file, 'r');
    try {
        fs.readSync(handle, tail, 0, tail.length, size - tail.length);
    } finally {
        fs.closeSync(handle);
    }
    const lines = tail.toString('utf8').split('\n');
    for (let i = lines.length - 1; i >= 0; i--) {
        const found = contextOf(lines[i]);
        if (found) return found;
    }
    return null;
}

/**
 * The size and model of the session this process runs in, as Claude Code recorded them. Nothing
 * else of the log is kept. Every fault reads as "not recorded": advice never fails a finalization.
 *
 * @param {NodeJS.ProcessEnv} env
 * @returns {{tokens: number, model: string}|null}
 */
function claudeSession(env) {
    const id = env.CLAUDE_CODE_SESSION_ID;
    if (!id || !/^[A-Za-z0-9-]+$/.test(id)) return null;
    const projects = path.join(
        env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'),
        'projects',
    );
    try {
        for (const folder of fs.readdirSync(projects)) {
            const file = path.join(projects, folder, `${id}.jsonl`);
            if (fs.existsSync(file)) return latestContext(file);
        }
    } catch {
        return null;
    }
    return null;
}

// ───────────────────────────────────────────────────────────────────────────
// The Advice
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {object} next
 * @param {number|null} next.thousands - The recorded context, or `null` when none is recorded.
 * @param {boolean} next.fresh - Whether a new session is advised for its size.
 * @param {boolean} next.changes - Whether the next step asks for other reasoning than the last.
 * @param {Host|undefined} next.host
 * @returns {string}
 */
function sessionLine({ thousands, fresh, changes, host }) {
    const start = host ? `a new session (\`${host.fresh}\`)` : 'a new session';
    if (fresh) {
        return `  session — ${thousands}k tokens of context, read again at every call: take the next step in ${start}, the position is saved`;
    }
    if (thousands !== null) {
        return `  session — ${thousands}k tokens of context: going on here is fine; after a break of an hour or more, start a new one`;
    }
    if (changes) {
        return `  session — the next step asks for other reasoning than the one just finished: take it in ${start}, the position is saved`;
    }
    return `  session — go on here; start ${start} once this one has grown long or after a break of an hour or more`;
}

/**
 * @param {object} next
 * @param {string} next.demand - `deep`, `standard` or `light`.
 * @param {boolean} next.same - Whether the command just finished asked for the same.
 * @param {string|null} next.named - The model the settings give the demand.
 * @param {{model: string}|null} next.recorded
 * @param {Host|undefined} next.host
 * @param {boolean} next.fresh
 * @param {NodeJS.ProcessEnv} next.env
 * @returns {string|null} The line, or `null` for a demand no tier names.
 */
function modelLine({ demand, same, named, recorded, host, fresh, env }) {
    const tier = TIERS[demand];
    if (!tier) return null;
    const lead = `  model — ${demand} reasoning:`;
    const choice = host ? host.choose(tier, named) : named || tier.plain;
    if (!recorded) {
        return same
            ? `${lead} as for the command just finished, keep the model`
            : `${lead} ${choice}`;
    }
    const effort = env.CLAUDE_EFFORT;
    const now = `${recorded.model}${effort ? `, effort ${effort}` : ''}`;
    const fits = named ? recorded.model.includes(named) : tier.fits.test(recorded.model);
    if (fits && (!effort || effort === tier.effort)) return `${lead} keep ${now}`;
    const when = fresh ? 'set it right after `/clear`' : 'set it now, while the session is small';
    return `${lead} ${choice} (now ${now}); ${when}`;
}

/**
 * The model the project names for a demand: a short name, read as material and never as more.
 *
 * @param {string} projectRoot
 * @param {string|null} demand
 * @returns {string|null}
 */
function namedModel(projectRoot, demand) {
    const models = /** @type {Record<string, unknown>|null} */ (
        setting(projectRoot, 'nextSteps.models')
    );
    const name = demand && models ? models[demand] : null;
    if (typeof name !== 'string') return null;
    return (
        name
            .replace(/[\s`]+/g, ' ')
            .trim()
            .slice(0, 60) || null
    );
}

/**
 * Whether the command being finalized is a step of a recorded goal, which goes on without the
 * person: advice to leave the session would have nobody to take it.
 *
 * @param {string|undefined} designAbs
 * @param {string|undefined} workspace
 * @returns {boolean}
 */
function insideGoal(designAbs, workspace) {
    if (!designAbs || !workspace) return false;
    try {
        const record = readInvocation(designAbs, workspace);
        return Boolean(record) && reenteredCommand(record) === 'goal';
    } catch {
        return false;
    }
}

/**
 * The advice finalization prints for the next step, unless the settings switch it off.
 *
 * @param {object} input
 * @param {string} input.projectRoot
 * @param {string} [input.designAbs] - Absolute path of the state folder.
 * @param {string} [input.workspace]
 * @param {string|null} input.demand - The demand of the next step's command, when it has one.
 * @param {string|null} [input.finished] - The demand of the command just finalized.
 * @param {NodeJS.ProcessEnv} [input.env]
 * @returns {string|null} The block, or `null` when there is nothing to advise.
 */
function sessionAdvice({ projectRoot, designAbs, workspace, demand, finished, env = process.env }) {
    if (!setting(projectRoot, 'nextSteps.session')) return null;
    if (insideGoal(designAbs, workspace)) return null;
    const host = HOSTS[detectHost(env)];
    const recorded = host?.record ? host.record(env) : null;
    const thousands = recorded ? Math.round(recorded.tokens / 1000) : null;
    const limit = Number(setting(projectRoot, 'nextSteps.freshAbove'));
    const fresh = thousands !== null && limit > 0 && thousands > limit;
    // With no next command only a large context is worth a word.
    if (!demand && !fresh) return null;
    const same = Boolean(demand) && demand === finished;
    const changes = Boolean(demand && finished) && !same;
    const model = demand
        ? modelLine({
              demand,
              same,
              named: namedModel(projectRoot, demand),
              recorded,
              host,
              fresh,
              env,
          })
        : null;
    return [
        'Session and model for the next step:',
        sessionLine({
            thousands,
            fresh,
            changes,
            host,
        }),
        ...(model
            ? [
                  model,
              ]
            : []),
    ].join('\n');
}

module.exports = {
    sessionAdvice,
};
