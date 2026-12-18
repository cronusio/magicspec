#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads anything.
require('./lib/commands').guardArgv('project-scripts', module);

const { STATE_DIR_NAME, resolveProjectRoot } = require('./utils');
const { SCRIPTS_DIR_NAME, readProjectScripts } = require('./lib/project-scripts');

// ═══════════════════════════════════════════════════════════════════════════
// PROJECT SCRIPTS (the list, for the agent and the person)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Prints the scripts of the project's scripts folder with the command line of each, then one
 * finding for each file that is no valid script. It starts no script and writes nothing.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js project-scripts [--json]
 *
 * @returns {number} The exit code: 1 when the folder cannot be read, else 0.
 */
function main() {
    let result;
    try {
        result = readProjectScripts(resolveProjectRoot());
    } catch (error) {
        console.error(`HALT: ${error instanceof Error ? error.message : String(error)}`);
        return 1;
    }
    if (process.argv.includes('--json')) {
        console.log(JSON.stringify(result, null, 2));
        return 0;
    }
    const { scripts, findings } = result;
    if (scripts.length + findings.length === 0)
        console.log(`No project scripts in ${STATE_DIR_NAME}/${SCRIPTS_DIR_NAME}/.`);
    for (const script of scripts) {
        const place = script.with ? ` · with: ${script.with.place} ${script.with.command}` : '';
        console.log(
            `${script.name} — ${script.does} · use: ${script.use} · changes: ${script.changes} · args: ${script.args}${place} · run: ${script.run}`,
        );
    }
    for (const finding of findings) console.log(`- ${finding.file}: ${finding.problem}`);
    return 0;
}

if (require.main === module) process.exit(main());
