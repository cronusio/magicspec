#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads anything.
require('./lib/commands').guardArgv('project-scripts', module);

const fs = require('node:fs');
const { STATE_DIR_NAME, readOptionValue, resolveProjectRoot } = require('./utils');
const {
    SCRIPTS_DIR_NAME,
    allowPlace,
    placeInForce,
    readProjectScripts,
    terminalConfirm,
    withdrawPlace,
} = require('./lib/project-scripts');

// ═══════════════════════════════════════════════════════════════════════════
// PROJECT SCRIPTS (the list, for the agent and the person)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Reads one line from standard input, byte by byte, so that nothing after it is consumed.
 *
 * @returns {string} The line without its end; empty at the end of the input.
 */
function readLine() {
    const chunk = Buffer.alloc(1);
    /** @type {number[]} */
    const bytes = [];
    for (;;) {
        let count = 0;
        try {
            count = fs.readSync(0, chunk, 0, 1, null);
        } catch (error) {
            const code = /** @type {NodeJS.ErrnoException} */ (error).code;
            if (code === 'EAGAIN') {
                Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
                continue;
            }
            if (code === 'EOF') break;
            throw error;
        }
        if (count === 0 || chunk[0] === 10) break;
        bytes.push(chunk[0]);
    }
    return Buffer.from(bytes).toString('utf8');
}

/**
 * Allows or withdraws the place of one script, when one of the two options is given. A place is
 * allowed only where a person can answer: standard input and output are both a terminal.
 *
 * @param {string} projectRoot
 * @param {string[]} args
 * @returns {number | null} The exit code, or null when neither option is given.
 */
function changePlace(projectRoot, args) {
    const allow = readOptionValue(args, '--allow');
    const withdraw = readOptionValue(args, '--withdraw');
    if (allow === null && withdraw === null) return null;
    if (allow !== null && withdraw !== null) {
        console.error('HALT: --allow and --withdraw are given together; give one.');
        return 1;
    }
    const result =
        allow !== null
            ? allowPlace(
                  projectRoot,
                  allow,
                  terminalConfirm({
                      isTerminal: Boolean(process.stdin.isTTY && process.stdout.isTTY),
                      write: (text) => console.log(text),
                      readLine,
                  }),
              )
            : withdrawPlace(projectRoot, /** @type {string} */ (withdraw));
    if (!result.ok) {
        console.error(`HALT: ${result.message}`);
        return 1;
    }
    console.log(`[project-scripts] ${result.message}`);
    return 0;
}

/**
 * Prints the scripts of the project's scripts folder with the command line of each, the place a
 * header asks for as allowed or not allowed on this machine, then one finding for each file that
 * is no valid script. It starts no script; only `--allow` and `--withdraw` write, and they write
 * outside the project.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js project-scripts [--json]
 *   node skills/magicspec/scripts/executor.js project-scripts --allow <name> | --withdraw <name>
 *
 * @returns {number} The exit code: 1 when the folder cannot be read or a change is refused, else 0.
 */
function main() {
    const projectRoot = resolveProjectRoot();
    let result;
    try {
        const changed = changePlace(projectRoot, process.argv.slice(2));
        if (changed !== null) return changed;
        result = readProjectScripts(projectRoot);
    } catch (error) {
        console.error(`HALT: ${error instanceof Error ? error.message : String(error)}`);
        return 1;
    }
    const scripts = result.scripts.map((script) => ({
        ...script,
        with: script.with
            ? {
                  ...script.with,
                  allowed: placeInForce(projectRoot, script),
              }
            : null,
    }));
    if (process.argv.includes('--json')) {
        console.log(
            JSON.stringify(
                {
                    scripts,
                    findings: result.findings,
                },
                null,
                2,
            ),
        );
        return 0;
    }
    if (scripts.length + result.findings.length === 0)
        console.log(`No project scripts in ${STATE_DIR_NAME}/${SCRIPTS_DIR_NAME}/.`);
    for (const script of scripts) {
        const place = script.with
            ? ` · with: ${script.with.place} ${script.with.command} (${script.with.allowed ? 'allowed' : 'not allowed'})`
            : '';
        console.log(
            `${script.name} — ${script.does} · use: ${script.use} · changes: ${script.changes} · args: ${script.args}${place} · run: ${script.run}`,
        );
    }
    for (const finding of result.findings) console.log(`- ${finding.file}: ${finding.problem}`);
    return 0;
}

if (require.main === module) process.exit(main());
