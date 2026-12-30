#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('pack', module);

const fs = require('node:fs');
const path = require('node:path');
const { loadDocSet, computePack, locateSet, notSetLine, DEFAULT_BUDGET } = require('./check-docs');
const { builderLine } = require('./lib/builder-choice');
const { countTokens } = require('./lib/count-tokens');
const { fileNamesIn } = require('./lib/created-files');
const { STATE_DIR_NAME, resolveProjectRoot, resolveDesignRoot, runMain } = require('./utils');

// ═══════════════════════════════════════════════════════════════════════════
// PACK (The Computed Context of One Task)
// ═══════════════════════════════════════════════════════════════════════════
//
// Assembles the pack of one task of a workspace: one
// line that keeps the documents out of what the task creates, then the tools of the task's stack
// as its profile states them, then the task, then the preamble of the component it builds, the
// units of its Consumes and Context, the units they reference or whose names they use, each
// verbatim; then **Done before this task**, the files the tasks it is After created, as built,
// read from the project, whole while they fit in a budget of their own and by path and size beyond
// it, since the chain of After grows as long as the project lives; and last the task's **Done when** line again, because the end of a long
// text is read with the beginning and the middle is not, and the check is what the builder works toward.
//
// The pack is written to `.magicspec/.cache/packs/{workspace}/{task}.md`, a rebuildable cache
// that `clean-cache` removes, and the line printed gives its size against the budget. The budget
// counts the computed units only, without the task, the stack's tools and Done before this task;
// a pack over the budget is written all the same and says so, because the checker, not this
// script, is the gate. The last line printed names who builds the task (lib/builder-choice.js).
//
// Usage:
//   node skills/magicspec/scripts/executor.js pack <task> [--include <file>]...

/** Opens every pack, outside the computed units: the documents stay out of the product, component keys
 *  excepted where the bindings use them as names. */
const CONTAINMENT_LINE = `No address or path of these documents is written into anything this task creates outside \`${STATE_DIR_NAME}/\`; a component key is written only where the bindings use it as a name.`;

// ───────────────────────────────────────────────────────────────────────────
// Done Before This Task
// ───────────────────────────────────────────────────────────────────────────

/**
 * The tasks a task is After, directly or not, in the order of the task list, each with its
 * distance: 1 for a task it names itself, 2 for one that such a task names.
 *
 * @param {{ address: string, after: string[] }[]} tasks - Every task of the set.
 * @param {string} address - The task.
 * @returns {Map<string, number>} The distance by address.
 */
function afterClosure(tasks, address) {
    const byAddress = new Map(
        tasks.map((t) => [
            t.address,
            t,
        ]),
    );
    /** @type {Map<string, number>} */
    const distance = new Map();
    let level = byAddress.get(address)?.after ?? [];
    for (let far = 1; level.length; far++) {
        const fresh = level.filter((a) => !distance.has(a));
        for (const a of fresh) distance.set(a, far);
        level = fresh.flatMap((a) => byAddress.get(a)?.after ?? []);
    }
    return new Map(
        tasks.flatMap((t) => {
            const far = distance.get(t.address);
            return far === undefined
                ? []
                : [
                      [
                          t.address,
                          far,
                      ],
                  ];
        }),
    );
}

/**
 * The files of a map entry that hold a component's interface: its API files under its path, or
 * the path itself when it names a file.
 *
 * @param {string | null} mapText - The text of `memory/map.md`.
 * @param {string} key - The component.
 * @returns {string[]} Paths relative to the project.
 */
function mapFiles(mapText, key) {
    const rows = (mapText ?? '').split(/\r?\n/).map((line) => line.split('|').map((c) => c.trim()));
    const header = rows.find((cells) => cells.some((c) => /^API/.test(c))) ?? [];
    const row = rows.find((cells) => cells[1]?.replace(/`/g, '') === `map:${key}`);
    if (!row) return [];
    const where = (row[2] ?? '').replace(/`/g, '');
    const base = /^[\w./-]+$/.test(where) ? where : '';
    const api = header.findIndex((c) => /^API/.test(c));
    const listed = api === -1 ? [] : fileNamesIn(row[api] ?? '');
    return listed.length
        ? listed.map((f) => path.posix.join(base, f))
        : [
              base,
          ].filter(Boolean);
}

/**
 * A file of the project as a section of the pack, or null when it is not a file inside the project.
 *
 * @param {string} projectRoot
 * @param {string} name - A path relative to the project, or absolute.
 * @returns {{ name: string, text: string } | null}
 */
function readBuilt(projectRoot, name) {
    const full = path.resolve(projectRoot, name);
    const inside = path.relative(projectRoot, full);
    if (inside.startsWith('..') || path.isAbsolute(inside)) return null;
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
    const text = fs.readFileSync(full, 'utf8').split('\r\n').join('\n').trimEnd();
    return {
        name: inside.split(path.sep).join('/'),
        text,
    };
}

/**
 * The fence that keeps a file whole: one backtick longer than the longest run of backticks in
 * it, and never shorter than three, so a fenced block inside the file cannot close it.
 *
 * @param {string} text - The file's text.
 * @returns {string}
 */
function fenceFor(text) {
    const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
    return '`'.repeat(Math.max(3, longest + 1));
}

/**
 * A file of Done before this task: its rank says how soon it takes its share of the budget.
 *
 * @typedef {{ name: string, rank: number }} Earlier
 */

/** The rank of a file the caller added: shown whole, whatever is left. */
const ALWAYS = -1;

/**
 * Done before this task: each file as built, in a fenced block under its name, in the order given.
 * The files take the budget by their rank; one that no longer fits is named with its size, to be
 * read in the project.
 *
 * @param {string} projectRoot
 * @param {Earlier[]} files - In the order they are shown; a file named twice is shown once.
 * @param {number} budget - In tokens.
 * @returns {{ text: string, shown: number, named: number }}
 */
function doneBefore(projectRoot, files, budget) {
    /** @type {Map<string, { name: string, rank: number, block: string, size: number }>} */
    const found = new Map();
    for (const { name, rank } of files) {
        const built = readBuilt(projectRoot, name);
        if (!built) continue;
        const earlier = found.get(built.name);
        if (earlier) {
            earlier.rank = Math.min(earlier.rank, rank);
            continue;
        }
        const lang = path.extname(built.name).slice(1);
        const fence = fenceFor(built.text);
        const block = `## As built: \`${built.name}\`\n\n${fence}${lang}\n${built.text}\n${fence}`;
        found.set(built.name, {
            name: built.name,
            rank,
            block,
            size: countTokens(block),
        });
    }
    let left = budget;
    const whole = new Set();
    for (const file of [
        ...found.values(),
    ].sort((a, b) => a.rank - b.rank)) {
        if (file.rank !== ALWAYS && file.size > left) continue;
        whole.add(file.name);
        left -= file.size;
    }
    const all = [
        ...found.values(),
    ];
    const named = all.filter((f) => !whole.has(f.name));
    const parts = all.filter((f) => whole.has(f.name)).map((f) => f.block);
    if (named.length)
        parts.push(
            [
                '## Built and not shown: read in the project what the task needs',
                '',
                ...named.map((f) => `- \`${f.name}\` (${f.size} tokens)`),
            ].join('\n'),
        );
    return {
        text: parts.join('\n\n'),
        shown: whole.size,
        named: named.length,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Assembling
// ───────────────────────────────────────────────────────────────────────────

/**
 * The files built before the task: those of the component a revising or extending milestone
 * changes, the ones the earlier tasks created, and the ones the caller added. The files the task
 * itself writes rank first, then those of the tasks it names under After, then the component's,
 * then the rest by their distance.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {import('./check-docs').Task} task
 * @param {string[]} included
 * @returns {Earlier[]}
 */
function builtFiles(set, task, included) {
    const milestone = set.milestones.find((m) => m.address === task.address.split('.')[0]);
    const builds = task.builds ?? '';
    const revising =
        milestone &&
        [
            ...milestone.extends,
            ...milestone.revises,
        ].includes(builds);
    const component = revising ? mapFiles(set.read('memory/map.md'), builds) : [];
    const before = afterClosure(set.tasks, task.address);
    const own = new Set(fileNamesIn(task.creates ?? ''));
    const earlier = (/** @type {string} */ name, /** @type {number} */ rank) => ({
        name,
        rank: own.has(name) ? 0 : rank,
    });
    return [
        ...component.map((name) => earlier(name, 2)),
        ...set.tasks.flatMap((t) => {
            const far = before.get(t.address);
            if (far === undefined) return [];
            const rank = far === 1 ? 1 : far + 1;
            return fileNamesIn(t.creates ?? '').map((name) => earlier(name, rank));
        }),
        ...included.map((name) => ({
            name,
            rank: ALWAYS,
        })),
    ];
}

/**
 * The pack file: the stack's tools, the task, the units of its context, Done before this task and the
 * task's Done when line once more at the end.
 *
 * @param {string} address - The task.
 * @param {string} tools - The body of the Tools section of the task's stack, or empty.
 * @param {string} taskText
 * @param {{ address: string, text: string, pulled: boolean }[]} parts
 * @param {string} done - The text of Done before this task.
 * @returns {string}
 */
function packFile(address, tools, taskText, parts, done) {
    const check = /^- Done when:.*$/m.exec(taskText)?.[0];
    return [
        CONTAINMENT_LINE,
        '',
        ...(tools
            ? [
                  '# Tools of the stack',
                  '',
                  tools,
                  '',
              ]
            : []),
        `# Task ${address}`,
        '',
        taskText,
        '',
        '# Context',
        '',
        ...parts.flatMap((p) => [
            `<!-- unit ${p.address}${p.pulled ? ' (referenced)' : ''} -->`,
            '',
            p.text,
            '',
        ]),
        ...(done
            ? [
                  '# Done before this task',
                  '',
                  done,
                  '',
              ]
            : []),
        ...(check
            ? [
                  '# The check to pass',
                  '',
                  check,
                  '',
              ]
            : []),
    ].join('\n');
}

/**
 * Builds the pack of a task and writes it.
 *
 * @param {string} workspaceDir - The folder of the workspace.
 * @param {string} workspace - Its name.
 * @param {string} address - The task.
 * @param {string[]} included - Files the caller adds as built.
 * @returns {number} Exit code.
 */
function buildPack(workspaceDir, workspace, address, included) {
    const set = loadDocSet(workspaceDir);
    const task = set.tasks.find((t) => t.address === address);
    if (!task) {
        console.error(`[pack] Task ${address} not found in ${workspace}.`);
        return 1;
    }
    const projectRoot = resolveProjectRoot();
    const missing = included.find((name) => !readBuilt(projectRoot, name));
    if (missing) {
        console.error(`[pack] --include ${missing}: not a file inside the project.`);
        return 1;
    }
    const explicit = new Set([
        task.builds,
        ...task.consumes,
        ...task.context,
    ]);
    const parts = computePack(set, address).map((a) => ({
        address: a,
        text: set.packText(a, task.stack),
        pulled: !explicit.has(a),
    }));
    const done = doneBefore(projectRoot, builtFiles(set, task, included), DEFAULT_BUDGET);
    const body = packFile(
        address,
        set.stackTools(task.stack),
        set.packText(address),
        parts,
        done.text,
    );
    const { designAbs } = resolveDesignRoot(projectRoot);
    const out = path.join(designAbs, '.cache', 'packs', workspace, `${address}.md`);
    fs.mkdirSync(path.dirname(out), {
        recursive: true,
    });
    fs.writeFileSync(out, body);
    const size = parts.reduce((sum, p) => sum + countTokens(p.text), 0);
    const pulled = parts.filter((p) => p.pulled).length;
    const verdict = size > DEFAULT_BUDGET ? ` — over the budget by ${size - DEFAULT_BUDGET}` : '';
    console.log(
        `${address}: pack ${size} / ${DEFAULT_BUDGET} tokens (${parts.length} units, ${pulled} by reference)${verdict}; done before ${countTokens(done.text)} tokens${done.named ? ` (${done.shown} files shown, ${done.named} named)` : ''}; file ${countTokens(body)} tokens`,
    );
    console.log(`  written to ${path.relative(projectRoot, out).split(path.sep).join('/')}`);
    console.log(builderLine(projectRoot));
    return 0;
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reads the task and the `--include` files from the arguments.
 *
 * @param {string[]} argv - The arguments after the command.
 * @returns {{ task: string | null, included: string[], error: string | null }}
 */
function parseArgs(argv) {
    /** @type {string[]} */
    const included = [];
    /** @type {string[]} */
    const rest = [];
    for (let i = 0; i < argv.length; i++) {
        const token = argv[i];
        if (token === '--include') included.push(argv[++i] ?? '');
        else if (token.startsWith('--include=')) included.push(token.slice('--include='.length));
        else rest.push(token);
    }
    const missing = included.some((f) => !f);
    return {
        task: rest[0] ?? null,
        included,
        error: missing ? '--include needs a file.' : null,
    };
}

/**
 * Entry point.
 *
 * @returns {number} Exit code: 0 when the pack was written or the workspace is not registered, else 1.
 */
function main() {
    const where = locateSet();
    if (!where.isSet || !where.dir || !where.name) {
        console.log(notSetLine('pack', where.name));
        return 0;
    }
    const { task, included, error } = parseArgs(process.argv.slice(2));
    if (error || !task) {
        console.error(`[pack] ${error ?? 'Usage: pack <task> [--include <file>]...'}`);
        return 1;
    }
    return buildPack(where.dir, where.name, task, included);
}

runMain('pack', main);
