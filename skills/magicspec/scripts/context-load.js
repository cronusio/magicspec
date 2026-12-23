#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads anything.
require('./lib/commands').guardArgv('context-load', module);

const fs = require('node:fs');
const path = require('node:path');
const { parseFlags, resolveDesignRoot, resolveProjectRoot } = require('./utils');
const { RoutingError } = require('./lib/workspace-routing');
const { FINALIZING_COMMANDS } = require('./lib/commands');

// ═══════════════════════════════════════════════════════════════════════════
// CONTEXT LOAD (what a body does before its first step, in one call)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Chooses the workspace as `resolve-workspace` does and prints, for it, what a body otherwise
 * gathers by separate calls: the engine drift line, the resume line, the live lines of the live
 * state, the project scripts, the findings of the document set checker with the stage
 * that owns each, and the start of the record of a command that records itself. A refused route
 * stops it as it stops `resolve-workspace`; any other part that fails prints one line naming the
 * part, and the rest runs.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js context-load --command <name> [--text <request>]
 *       [--paths a,b] [--argument <as entered>] [--nested] [--workspace <name>]
 */

/** The commands the drift check skips (`CONSTITUTION.md` §1, Exemptions). */
const DRIFT_EXEMPT = new Set([
    'analyze',
    'status',
    'help',
    'sync',
    'update',
]);

/** The commands that record themselves before their first write (context module). */
const RECORDING = new Set([
    'spec',
    'plan',
    'task',
    'run',
    'fix',
    'simulate',
    'rule',
    'goal',
]);

/** How many project scripts are printed before their count stands for the rest. */
const SCRIPTS_SHOWN = 10;

// ───────────────────────────────────────────────────────────────────────────
// The Parts
// ───────────────────────────────────────────────────────────────────────────

/**
 * Runs one part; a failure prints one line naming it and leaves the other parts to run.
 *
 * @param {string} name - The part, as the failure line names it.
 * @param {() => void} body
 * @returns {void}
 */
function part(name, body) {
    try {
        body();
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        console.log(`[context-load] ${name}: ${reason.split('\n')[0]}`);
    }
}

/**
 * The drift line: the engine's `.version` against the snapshot the registry keeps.
 *
 * @param {string} projectRoot
 * @param {Record<string, any> | null} registry - The parsed `workspace.json`.
 * @param {string} command
 * @returns {string | null} `null` when exempt, switched off, fresh or equal.
 */
function driftLine(projectRoot, registry, command) {
    if (DRIFT_EXEMPT.has(command)) return null;
    const { setting } = require('./lib/settings');
    if (!setting(projectRoot, 'checks.drift')) return null;
    const snapshot = registry?.engineVersion;
    if (typeof snapshot !== 'string' || snapshot === '') return null;
    let local;
    try {
        local = fs.readFileSync(path.join(__dirname, '..', '.version'), 'utf8').trim();
    } catch {
        return null;
    }
    if (!local || local === snapshot) return null;
    return `Drift: SDD engine drift: \`${snapshot}\` → \`${local}\`. Recommend /magicspec analyze to revalidate against the new engine — even patch releases may carry workflow-affecting changes. Proceeding with the requested workflow.`;
}

/**
 * The live lines of a workspace's live state — `Now:`, `Next:`, `Open:` and `Guard:` —, as written
 * and in the order of the file. Its `Done:` lines, one per finished task, are left out: they are
 * most of the file and no command needs them to begin.
 *
 * @param {string} dir - The workspace folder.
 * @returns {string[]}
 */
function stateLines(dir) {
    let text;
    try {
        text = fs.readFileSync(path.join(dir, 'memory', 'state.md'), 'utf8');
    } catch (error) {
        if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return [];
        throw error;
    }
    return text
        .split(/\r?\n/)
        .filter((line) => /^- (Now|Next|Open|Guard):/.test(line))
        .map((line) => line.trimEnd());
}

/**
 * The project scripts of a command that finalizes: one line each for the first ten by name, their
 * count when there are more, and for each one whose header asks for a place beside the command
 * either that place, when the person allowed it on this machine, or that it is not run.
 *
 * @param {string} projectRoot
 * @param {string} command
 * @returns {string[]} Empty for any other command and for a project with no script.
 * @throws {Error} When the scripts folder is there and cannot be read.
 */
function scriptLines(projectRoot, command) {
    if (!FINALIZING_COMMANDS.has(command)) return [];
    const { readProjectScripts, placeInForce } = require('./lib/project-scripts');
    const { scripts } = readProjectScripts(projectRoot);
    const lines = scripts
        .slice(0, SCRIPTS_SHOWN)
        .map((script) => `Script: ${script.name} — ${script.use} — ${script.run}`);
    if (scripts.length > SCRIPTS_SHOWN)
        lines.push(
            `Scripts: ${scripts.length} in all; node scripts/executor.js project-scripts lists them`,
        );
    for (const script of scripts) {
        if (script.with?.command !== command) continue;
        lines.push(
            placeInForce(projectRoot, script)
                ? `Script ${script.with.place} ${command}: ${script.run}`
                : `Script not allowed: ${script.name} asks to run ${script.with.place} ${command} — not run; the person allows it at a terminal with project-scripts --allow ${script.name}`,
        );
    }
    return lines;
}

/**
 * The checker's count and each finding with the command whose stage owns it.
 *
 * @param {string} dir - The workspace folder.
 * @param {string} workspace
 * @returns {string[]}
 */
function docSetLines(dir, workspace) {
    const { loadDocSet, checkDocSet } = require('./check-docs');
    const { ownerOf } = require('./lib/doc-set-sync');
    const result = checkDocSet(loadDocSet(dir));
    return [
        `Doc set: ${result.addresses} addresses, ${result.tasks} tasks, ${result.findings.length} findings`,
        ...result.findings.map(
            (/** @type {string} */ finding) =>
                `- ${finding} → /magicspec ${ownerOf(finding)} ${workspace}`,
        ),
    ];
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Entry point.
 *
 * @returns {number} The exit code: 1 when the route is refused, else 0.
 */
function main() {
    const { values, flags, errors } = parseFlags(process.argv.slice(2), {
        valueFlags: [
            '--workspace',
            '--command',
            '--text',
            '--paths',
            '--argument',
        ],
        boolFlags: [
            '--nested',
        ],
    });
    const command = values['--command'];
    if (errors.length > 0 || !command) {
        console.error(`HALT: ${errors[0] ?? '--command is required'}`);
        return 1;
    }

    const projectRoot = resolveProjectRoot();
    const { designAbs } = resolveDesignRoot(projectRoot);
    const { route, renderText } = require('./resolve-workspace');
    let result;
    try {
        result = route({
            workspace: values['--workspace'],
            command,
            text: values['--text'],
            paths: values['--paths'],
        });
    } catch (error) {
        if (!(error instanceof RoutingError)) throw error;
        console.error(`HALT: ${error.message}`);
        return 1;
    }
    for (const line of renderText(result).split('\n'))
        if (/^(Workspace|Narration):/.test(line)) console.log(line);

    /** @type {Record<string, any> | null} */
    let registry = null;
    try {
        registry = JSON.parse(fs.readFileSync(path.join(designAbs, 'workspace.json'), 'utf8'));
    } catch {
        // No registry: no snapshot to drift from and no workspace to load.
    }
    part('drift', () => {
        const line = driftLine(projectRoot, registry, command);
        if (line) console.log(line);
    });

    const workspace = result.workspace;
    if (workspace === null) return 0;
    const dir = path.join(designAbs, workspace);

    part('resume', () => {
        const {
            inspectWorkspace,
            hasResumeLine,
            formatLine,
            countModifiedFiles,
        } = require('./resume-state');
        const summary = inspectWorkspace({
            name: workspace,
            dir,
        });
        if (summary === null || !hasResumeLine(summary)) return;
        summary.changedFiles = countModifiedFiles();
        console.log(formatLine(summary));
    });
    part('state', () => {
        for (const line of stateLines(dir)) console.log(line);
    });
    part('scripts', () => {
        for (const line of scriptLines(projectRoot, command)) console.log(line);
    });
    part('doc set', () => {
        for (const line of docSetLines(dir, workspace)) console.log(line);
    });
    part('record', () => {
        if (!RECORDING.has(command)) return;
        const { startInvocation } = require('./lib/invocation');
        const nested = Boolean(flags['--nested']);
        const record = startInvocation(designAbs, workspace, {
            command,
            argument: values['--argument'],
            nested,
        });
        if (record === null) return;
        console.log(
            record.parent
                ? `Record: ${command} inside ${record.parent}`
                : `Record: ${command} started`,
        );
    });
    return 0;
}

if (require.main === module) process.exit(main());
