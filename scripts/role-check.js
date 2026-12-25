#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or runs anything.
require('./lib/commands').guardArgv('role-check', module);

const fs = require('fs');
const path = require('path');
const { engineRoot } = require('./utils');
const { namedFiles, checkName } = require('./lib/role-tables');

// ═══════════════════════════════════════════════════════════════════════════
// CHECKS OF THE ROLE CARDS
// ═══════════════════════════════════════════════════════════════════════════
//
// A check computes one figure a gate of a card rests on. It is a CommonJS module that exports
// `run(values)` and answers `{lines, ok}`, or throws an error that names the value it cannot
// read. Only a check that its card's table names and the card's folder holds is started, so no
// name given on the command line becomes a path.

const ROLES = path.join(engineRoot(), 'roles');

/**
 * The checks of every card that has one.
 *
 * @returns {Map<string, Map<string, string>>} By card, the absolute path of each check by its name.
 */
function checksByCard() {
    const cards = new Map();
    for (const file of fs.readdirSync(ROLES).filter((name) => name.endsWith('.md'))) {
        const card = file.slice(0, -'.md'.length);
        const checks = new Map();
        for (const rel of namedFiles(fs.readFileSync(path.join(ROLES, file), 'utf8'), card)
            .checks) {
            const name = checkName(rel, card);
            const target = path.join(ROLES, rel);
            if (name !== null && fs.existsSync(target)) checks.set(name, target);
        }
        if (checks.size > 0) cards.set(card, checks);
    }
    return cards;
}

/**
 * Ends the command in failure with one line.
 *
 * @param {string} line - What was refused and what there is instead.
 * @returns {void}
 */
function refuse(line) {
    console.error(`[role-check] ${line}`);
    process.exitCode = 1;
}

/**
 * @param {Iterable<string>} names - What there is.
 * @returns {string} The names in one phrase; `none` when there is none.
 */
function listed(names) {
    return Array.from(names).join(', ') || 'none';
}

/**
 * Starts one check and prints its answer.
 *
 * @param {string} name - The card and the check, as a refusal names them.
 * @param {string} file - The absolute path of the check.
 * @param {string[]} values - What the check is given.
 * @returns {void}
 */
function start(name, file, values) {
    try {
        const { lines, ok } = require(file).run(values);
        for (const line of lines) console.log(line);
        if (!ok) process.exitCode = 1;
    } catch (error) {
        refuse(`${name}: ${error.message}`);
    }
}

/**
 * Lists the checks there are, or starts the one the arguments name.
 *
 * @param {string[]} argv - The card, the check and its values.
 * @returns {void}
 */
function main(argv) {
    const [card, check, ...values] = argv;
    const cards = checksByCard();
    if (card === undefined) {
        for (const [name, checks] of cards)
            for (const id of checks.keys()) console.log(`${name} ${id}`);
        return;
    }
    const checks = cards.get(card);
    if (!checks) {
        refuse(`'${card}' is no card with a check. Cards with one: ${listed(cards.keys())}.`);
        return;
    }
    if (check === undefined) {
        for (const id of checks.keys()) console.log(`${card} ${id}`);
        return;
    }
    const file = checks.get(check);
    if (file) start(`${card} ${check}`, file, values);
    else refuse(`'${card}' has no check '${check}'. It has: ${listed(checks.keys())}.`);
}

main(process.argv.slice(2));
