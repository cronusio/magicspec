#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('settings', module);

const { resolveProjectRoot, runMain, parseFlags } = require('./utils');
const { readSettings, shownFile } = require('./lib/settings');

// ═══════════════════════════════════════════════════════════════════════════
// SETTINGS (Every Setting in Force, Its Value and Where It Came From)
// ═══════════════════════════════════════════════════════════════════════════
//
// A report: it reads the settings file and the environment, and
// writes nothing.

/**
 * @param {unknown} value
 * @returns {string} The value as a person writes it in the file.
 */
function shownValue(value) {
    return value === null ? 'null' : JSON.stringify(value);
}

/**
 * @param {ReturnType<typeof readSettings>} held
 * @param {string} file - The settings file, as named in a message.
 * @returns {string[]} The report, one line per setting, then the problems.
 */
function reportLines(held, file) {
    const width = Math.max(...Object.keys(held.values).map((key) => key.length));
    const lines = Object.entries(held.values).map(
        ([key, { value, source }]) => `${key.padEnd(width)}  ${shownValue(value)}  (${source})`,
    );
    if (held.broken) lines.push(`! ${file} is not a JSON object; the defaults stand`);
    for (const key of held.unknown) lines.push(`! ${key}: not a setting the engine knows`);
    for (const { key, expected } of held.invalid)
        lines.push(`! ${key}: expected ${expected}; the default stands`);
    return lines;
}

/** @returns {number} Exit status. */
function main() {
    const { flags } = parseFlags(process.argv.slice(2), {
        valueFlags: [],
        boolFlags: [
            '--json',
        ],
    });
    const root = resolveProjectRoot();
    const held = readSettings(root);
    if (flags['--json']) {
        console.log(
            JSON.stringify(
                {
                    ...held,
                    file: shownFile(root),
                },
                null,
                2,
            ),
        );
        return 0;
    }
    console.log(reportLines(held, shownFile(root)).join('\n'));
    return 0;
}

if (require.main === module) runMain('settings', main);

module.exports = {
    reportLines,
};
