#!/usr/bin/env node
// @ts-check
'use strict';

const fs = require('fs');
const path = require('path');
const { repoRoot } = require('../engine-path');

// ═══════════════════════════════════════════════════════════════════════════
// MAINTENANCE SKILL PROJECTION
// ═══════════════════════════════════════════════════════════════════════════
//
// Makes the maintenance skill reachable the way `init --host` makes the engine skill
// reachable: a directory link from the shared skills folder, and one command entry per
// maintenance command in a `magicspec-dev/` subfolder of the command folder (the
// subfolder is the colon namespace, so the entry for `test` is `/magicspec-dev:test`).
// The engine's own generator does not do this: the maintenance skill is not part of
// the engine archive. Every entry carries a marker, and a file without one is left alone.
// The marked entry of a command the router no longer lists is removed.

const SKILL_REL = path.join('skills', 'magicspec-dev');
const LINK_REL = path.join('.agents', 'skills', 'magicspec-dev');
const COMMANDS_REL = path.join('.agents', 'workflows', 'magicspec-dev');
const MARKER = (name) => `<!-- magicspec-dev-command ${name} -->`;

/**
 * Reads the command table of the maintenance router.
 *
 * @param {string} root - Repository root.
 * @returns {{name: string, summary: string}[]} The commands, in table order.
 */
function readCommands(root) {
    const text = fs.readFileSync(path.join(root, SKILL_REL, 'SKILL.md'), 'utf8');
    const commands = [];
    for (const line of text.split(/\r?\n/)) {
        const row = /^\| `([a-z][a-z-]*)` \| (.+?) \| `workflows\/[a-z-]+\.md` \|$/.exec(line);
        if (row)
            commands.push({
                name: row[1],
                summary: row[2],
            });
    }
    if (commands.length === 0) throw new Error('No command rows in the maintenance router.');
    return commands;
}

/**
 * Removes the entries this tool wrote for commands the router no longer lists.
 *
 * @param {string} root - Repository root.
 * @param {Set<string>} present - The names of the commands the router lists.
 * @returns {string[]} One line per entry removed.
 */
function removeStaleEntries(root, present) {
    const folder = path.join(root, COMMANDS_REL);
    const report = [];
    for (const name of fs.readdirSync(folder).sort()) {
        const command = path.basename(name, '.md');
        if (!name.endsWith('.md') || present.has(command)) continue;
        const file = path.join(folder, name);
        if (!fs.statSync(file).isFile()) continue;
        if (!fs.readFileSync(file, 'utf8').includes(MARKER(command))) continue;
        fs.unlinkSync(file);
        report.push(`removed ${path.relative(root, file).split(path.sep).join('/')}`);
    }
    return report;
}

/**
 * Links the skill folder into the shared skills folder and writes the command entries.
 *
 * @param {string} root - Repository root.
 * @returns {string[]} One line per file or link touched.
 */
function project(root) {
    const report = [];
    // The native form spells the drive letter as the disk does, so a root typed in another case
    // still matches the link made earlier.
    const target = fs.realpathSync.native(path.join(root, SKILL_REL));
    const link = path.join(root, LINK_REL);
    let existing = null;
    try {
        existing = fs.realpathSync.native(link);
    } catch {
        /* absent */
    }
    if (existing === null) {
        fs.mkdirSync(path.dirname(link), {
            recursive: true,
        });
        fs.symlinkSync(target, link, 'junction');
        report.push(`linked ${LINK_REL.split(path.sep).join('/')}`);
    } else if (existing !== target) {
        report.push(`conflict: ${LINK_REL.split(path.sep).join('/')} leads elsewhere`);
    }

    const commands = readCommands(root);
    for (const command of commands) {
        const file = path.join(root, COMMANDS_REL, `${command.name}.md`);
        const content = [
            '---',
            `description: ${command.summary.replace(/\s+/g, ' ').trim()}`,
            '---',
            MARKER(command.name),
            `Run the magicspec-dev command \`${command.name}\`: load the \`magicspec-dev\` skill, read its \`workflows/${command.name}.md\` and follow it.`,
            'Arguments: $ARGUMENTS',
            '',
        ].join('\n');
        if (
            fs.existsSync(file) &&
            !fs.readFileSync(file, 'utf8').includes('<!-- magicspec-dev-command ')
        ) {
            report.push(`left alone: ${path.relative(root, file).split(path.sep).join('/')}`);
            continue;
        }
        fs.mkdirSync(path.dirname(file), {
            recursive: true,
        });
        if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) {
            fs.writeFileSync(file, content);
            report.push(`wrote ${path.relative(root, file).split(path.sep).join('/')}`);
        }
    }
    report.push(...removeStaleEntries(root, new Set(commands.map((command) => command.name))));
    return report;
}

if (require.main === module) {
    for (const line of project(repoRoot())) console.log(`   ${line}`);
}

module.exports = {
    project,
    readCommands,
};
