// @ts-check
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

// ═══════════════════════════════════════════════════════════════════════════
// HOST SESSION (What the Host Recorded of the Session)
// ═══════════════════════════════════════════════════════════════════════════

/** The end of a session log that is read: the last answers stand there. */
const LOG_TAIL_BYTES = 1 << 20;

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
 * The size and model of the session this process runs in, as Claude Code recorded them; no other
 * host keeps a record the engine reads. Nothing else of the log is kept, and every fault reads as
 * "not recorded": a missing figure never stops a command.
 *
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{tokens: number, model: string}|null}
 */
function recordedSession(env = process.env) {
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

module.exports = {
    recordedSession,
};
