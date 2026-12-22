// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { statePath, STATE_DIR_NAME } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// SETTINGS (The One File a Project Changes to Fit the Engine)
// ═══════════════════════════════════════════════════════════════════════════
//
// `.magicspec/settings.json` holds every setting a person may change. A key that is absent
// takes its default, and the environment variable of a setting, where it has one, outranks the
// file for one session.

const SETTINGS_FILE = 'settings.json';

// Keys an earlier version wrote into the file. They change nothing and are no unknown key.
const RETIRED = new Set([
    'finalization.autoChangelog',
]);

/**
 * @typedef {object} Setting
 * @property {'boolean' | 'number' | 'string' | 'choice' | 'object'} kind
 * @property {unknown} value - The default.
 * @property {string} [env] - The environment variable that outranks the file.
 * @property {readonly string[]} [choices] - The values of a `choice`.
 */

/**
 * @param {boolean} value
 * @param {string} [env]
 * @returns {Setting}
 */
function flag(value, env) {
    return {
        kind: 'boolean',
        value,
        ...(env
            ? {
                  env,
              }
            : {}),
    };
}

/**
 * @param {number} value
 * @returns {Setting}
 */
function count(value) {
    return {
        kind: 'number',
        value,
    };
}

/** @type {Readonly<Record<string, Setting>>} */
const SETTINGS = Object.freeze({
    'finalization.enabled': flag(true, 'MAGIC_FINALIZE'),
    'finalization.autoBump': flag(true),
    'finalization.versionPath': {
        kind: 'string',
        value: `${STATE_DIR_NAME}/.version`,
    },
    'finalization.changelogPath': {
        kind: 'string',
        value: 'CHANGELOG.md',
    },
    'feedback.channel': {
        kind: 'choice',
        value: 'full',
        choices: Object.freeze([
            'full',
            'draft',
            'off',
        ]),
    },
    'memory.embeddings': {
        kind: 'object',
        value: null,
    },
    'bloat.spec.soft': count(300),
    'bloat.spec.hard': count(500),
    'bloat.task.soft': count(250),
    'bloat.task.hard': count(400),
    'bloat.doc.soft': count(30),
    'bloat.doc.hard': count(60),
    'checks.drift': flag(true, 'MAGIC_DRIFT_CHECK'),
    'checks.resume': flag(true, 'MAGIC_RESUME_CHECK'),
    'checks.decisionAutonomy': flag(true, 'MAGIC_DECISION_AUTONOMY'),
    'checks.replan': flag(true, 'MAGIC_POST_TASK_REPLAN'),
    'checkpoints.enabled': flag(true),
    'graph.autoRefresh': flag(true),
    'nextSteps.beside': flag(true),
    'nextSteps.session': flag(true),
    'nextSteps.freshAbove': count(150),
    'nextSteps.models': {
        kind: 'object',
        value: null,
    },
    'run.builder': {
        kind: 'choice',
        value: 'auto',
        choices: Object.freeze([
            'auto',
            'subagent',
            'session',
        ]),
    },
});

// ───────────────────────────────────────────────────────────────────────────
// Reading
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {string} file
 * @returns {{ data: Record<string, unknown> | null, broken: boolean }} `broken` when the file is
 *   there and is not a JSON object.
 */
function readObject(file) {
    let text;
    try {
        text = fs.readFileSync(file, 'utf8');
    } catch {
        return {
            data: null,
            broken: false,
        };
    }
    try {
        const data = JSON.parse(text);
        if (isPlainObject(data))
            return {
                data,
                broken: false,
            };
    } catch {
        // Reported below: the defaults stand.
    }
    return {
        data: null,
        broken: true,
    };
}

/**
 * @param {Setting} setting
 * @param {unknown} value
 * @returns {boolean} Whether the value is of the kind the setting takes.
 */
function fits(setting, value) {
    switch (setting.kind) {
        case 'boolean':
            return typeof value === 'boolean';
        case 'number':
            return typeof value === 'number' && Number.isFinite(value) && value >= 0;
        case 'string':
            return typeof value === 'string' && value.trim() !== '';
        case 'choice':
            return typeof value === 'string' && Boolean(setting.choices?.includes(value));
        default:
            // The shape of an object setting is checked by the step that reads it.
            return true;
    }
}

/**
 * @param {Setting} setting
 * @returns {string} What the setting takes, in words.
 */
function expected(setting) {
    if (setting.kind === 'choice') return `one of ${setting.choices?.join(', ')}`;
    if (setting.kind === 'number') return 'a number from 0';
    if (setting.kind === 'string') return 'a text';
    return 'true or false';
}

/**
 * @param {Record<string, unknown>} data
 * @param {string} key - Dotted.
 * @returns {unknown} The value, or undefined when a segment is absent.
 */
function lookUp(data, key) {
    let at = /** @type {unknown} */ (data);
    for (const part of key.split('.')) {
        if (!isPlainObject(at) || !Object.hasOwn(at, part)) return undefined;
        at = at[part];
    }
    return at;
}

/**
 * @typedef {object} Wrong
 * @property {string} key
 * @property {string} expected - What the setting takes, in words.
 * @property {unknown} found - The value given.
 */

/**
 * Collects the keys of a settings object the engine does not know, and the groups given as
 * something that is not an object.
 *
 * @param {Record<string, unknown>} data
 * @param {string} prefix
 * @param {{ unknown: string[], invalid: Wrong[] }} out
 * @returns {void}
 */
function checkKeys(data, prefix, out) {
    for (const [name, value] of Object.entries(data)) {
        const key = prefix ? `${prefix}.${name}` : name;
        if (Object.hasOwn(SETTINGS, key) || RETIRED.has(key)) continue;
        if (!Object.keys(SETTINGS).some((known) => known.startsWith(`${key}.`))) {
            out.unknown.push(key);
            continue;
        }
        if (isPlainObject(value)) checkKeys(value, key, out);
        else
            out.invalid.push({
                key,
                expected: 'an object',
                found: value,
            });
    }
}

/**
 * @param {Setting} setting
 * @returns {boolean | undefined} What the environment says, or undefined when it says nothing.
 */
function fromEnvironment(setting) {
    const value = setting.env ? process.env[setting.env] : undefined;
    if (value === '0' || value === 'false') return false;
    if (value === '1' || value === 'true') return true;
    return undefined;
}

/**
 * @typedef {object} Held
 * @property {unknown} value - The value in force.
 * @property {'environment' | 'file' | 'default'} source
 */

/**
 * Reads every setting of a project.
 *
 * @param {string} projectRoot - Absolute path of the project root.
 * @returns {{
 *   file: string,
 *   values: Record<string, Held>,
 *   unknown: string[],
 *   invalid: Wrong[],
 *   broken: boolean,
 * }}
 */
function readSettings(projectRoot) {
    const file = statePath(projectRoot, SETTINGS_FILE);
    const { data, broken } = readObject(file);
    const problems = {
        unknown: /** @type {string[]} */ ([]),
        invalid: /** @type {Wrong[]} */ ([]),
    };
    if (data) checkKeys(data, '', problems);

    /** @type {Record<string, Held>} */
    const values = {};
    for (const [key, setting] of Object.entries(SETTINGS)) {
        values[key] = resolve(key, setting, data, problems);
    }
    return {
        file,
        values,
        ...problems,
        broken,
    };
}

/**
 * @param {string} key
 * @param {Setting} setting
 * @param {Record<string, unknown> | null} data - The settings file.
 * @param {{ invalid: Wrong[] }} problems - A value of the wrong kind
 *   is added.
 * @returns {Held}
 */
function resolve(key, setting, data, problems) {
    const env = fromEnvironment(setting);
    if (env !== undefined)
        return {
            value: env,
            source: 'environment',
        };
    const value = data ? lookUp(data, key) : undefined;
    if (value !== undefined) {
        if (fits(setting, value))
            return {
                value,
                source: 'file',
            };
        problems.invalid.push({
            key,
            expected: expected(setting),
            found: value,
        });
    }
    return {
        value: setting.value,
        source: 'default',
    };
}

/**
 * @param {string} projectRoot - Absolute path of the project root.
 * @param {string} key - A key of `SETTINGS`.
 * @returns {any} The value in force.
 */
function setting(projectRoot, key) {
    return readSettings(projectRoot).values[key].value;
}

/**
 * @param {string} projectRoot - Absolute path of the project root.
 * @param {string} group - A group of keys, such as `finalization`.
 * @returns {Record<string, any>} The values in force of the group, keyed by the rest of the name.
 */
function settingGroup(projectRoot, group) {
    const { values } = readSettings(projectRoot);
    return Object.fromEntries(
        Object.entries(values)
            .filter(([key]) => key.startsWith(`${group}.`))
            .map(([key, held]) => [
                key.slice(group.length + 1),
                held.value,
            ]),
    );
}

/**
 * @param {string} projectRoot
 * @returns {string} The settings file as it is named in a message.
 */
function shownFile(projectRoot) {
    return path.relative(projectRoot, statePath(projectRoot, SETTINGS_FILE)).replace(/\\/g, '/');
}

module.exports = {
    SETTINGS_FILE,
    SETTINGS,
    readSettings,
    setting,
    settingGroup,
    shownFile,
};
