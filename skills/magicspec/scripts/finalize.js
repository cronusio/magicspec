#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('finalize', module);

const fs = require('fs');
const path = require('path');
const {
    writeFileSafe,
    mkdirSafe,
    parseFlags,
    resolveProjectRoot,
    statePath,
    resolveInsideProject,
    STATE_DIR_NAME,
    GRAPH_DIR_NAME,
    isWorkspaceName,
    workspaceNameProblem,
    unregisteredWorkspaceMessage,
    hasEngineWriteTooling,
    normalizePath,
} = require('./utils');
const { ensureInitialized, bumpPatch, writeVersion } = require('./lib/project-version');
const { withFileLock } = require('./lib/file-lock');
const {
    computeSignificance,
    gitChangedPaths,
    gitFileStatus,
    gitFileNumstat,
} = require('./lib/significance');
const { createIfMissing, appendBullet } = require('./lib/changelog-writer');
const { deriveChangelogCategory, buildChangelogBullet } = require('./lib/changelog-bullets');
const { readSimulationFindings } = require('./lib/simulation-findings');
const {
    doneAddresses,
    nextReadyTask,
    openLines,
    heldAddresses,
    answerOpenLines,
    nextStep,
    withNextLine,
} = require('./lib/doc-set-state');
const diagnostics = require('./lib/diagnostics');
const feedback = require('./lib/feedback');
const { readInvocation, ownerOf, clearInvocation } = require('./lib/invocation');
const { setting, settingGroup } = require('./lib/settings');

// ═══════════════════════════════════════════════════════════════════════════
// FINALIZATION PROTOCOL (Post-Workflow Orchestrator)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Triggered by `/magicspec spec`, `/magicspec plan`, `/magicspec task`, `/magicspec run`, `/magicspec rule`
 * (and `fix`, `simulate`, `review`, `measure`, `ship` and `docs`) after the workflow's main
 * steps complete and before its Completion Checklist. Detects significant artifact changes, bumps the project's
 * patch version, appends a CHANGELOG entry, and prints a structured stdout
 * block for the calling agent to relay to the user verbatim.
 *
 * Hard rule: this script NEVER invokes `git commit`, `git add`, or any
 * write-side git operation. Read-only git probes only.
 */

// ───────────────────────────────────────────────────────────────────────────
// Paths & Constants
// ───────────────────────────────────────────────────────────────────────────

const projectRoot = resolveProjectRoot();
const designCacheDir = statePath(projectRoot, '.cache');
const stateFile = path.join(designCacheDir, 'finalize-state.json');

const VALID_WORKFLOWS = new Set([
    'spec',
    'plan',
    'task',
    'run',
    'rule',
    'fix',
    'simulate',
    'review',
    'measure',
    'ship',
    'docs',
]);

/**
 * The words finalize uses to tell the user that the state update was
 * written (SC-6.1), so the moment is known to be safe to end a session at.
 * Printed only after an update that actually succeeded — never for a preview,
 * a skipped update or a failed one: a promise of safety the engine did not earn
 * is worse than silence.
 */
const CHECKPOINT_CLAIM = 'checkpoint saved';

/** The live memory of a workspace, relative to its folder. */
const STATE_FILE = 'memory/state.md';

// ───────────────────────────────────────────────────────────────────────────
// Argument Parsing
// ───────────────────────────────────────────────────────────────────────────

/**
 * Parses argv into a normalized options object.
 *
 * @returns {{
 *   workflow: string|null,
 *   workspace: string|null,
 *   dryRun: boolean,
 *   noBump: boolean,
 *   noChangelog: boolean,
 *   force: boolean,
 * }}
 */
function parseArgs() {
    const { values, flags, errors } = parseFlags(process.argv.slice(2), {
        valueFlags: [
            '--workflow',
            '--workspace',
        ],
        boolFlags: [
            '--dry-run',
            '--no-bump',
            '--no-changelog',
            '--force',
        ],
    });

    if (errors.length > 0) {
        console.error(`❌ ${errors[0]}`);
        process.exit(1);
    }

    const workspace = values['--workspace'] || null;
    // Reaches `path.join(designAbs, workspace)` on direct invocation (no
    // MAGIC_WORKSPACE_DIR), so it must satisfy the same guard executor.js applies.
    if (workspace && !isWorkspaceName(workspace)) {
        console.error(
            `❌ Invalid workspace name '${workspace}'. ${workspaceNameProblem(workspace)}`,
        );
        process.exit(1);
    }

    return {
        workflow: values['--workflow'] || null,
        workspace,
        dryRun: Boolean(flags['--dry-run']),
        noBump: Boolean(flags['--no-bump']),
        noChangelog: Boolean(flags['--no-changelog']),
        force: Boolean(flags['--force']),
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Workspace & Config Resolution
// ───────────────────────────────────────────────────────────────────────────

/**
 * Resolves the active workspace from CLI flag, env vars, or workspace.json default.
 *
 * @param {string|null} cliWorkspace
 * @returns {string}
 */
function resolveWorkspace(cliWorkspace) {
    if (cliWorkspace) return cliWorkspace;
    if (process.env.MAGIC_WORKSPACE) return process.env.MAGIC_WORKSPACE;

    const envDir = process.env.MAGIC_WORKSPACE_DIR;
    if (envDir && envDir !== STATE_DIR_NAME) return path.basename(envDir);

    const workspaceJson = statePath(projectRoot, 'workspace.json');
    if (fs.existsSync(workspaceJson)) {
        try {
            const data = JSON.parse(fs.readFileSync(workspaceJson, 'utf8'));
            if (data.default) {
                if (typeof data.default !== 'string' || !isWorkspaceName(data.default)) {
                    throw new Error(
                        `Invalid default workspace in ${STATE_DIR_NAME}/workspace.json. ${workspaceNameProblem(data.default)}`,
                    );
                }
                return data.default;
            }
        } catch (e) {
            throw new Error(`Cannot parse ${STATE_DIR_NAME}/workspace.json: ${e.message}`);
        }
    }
    throw new Error('No workspace specified. Pass --workspace=<name> or set MAGIC_WORKSPACE.');
}

/**
 * The finalization settings in force.
 *
 * @returns {{
 *   enabled: boolean,
 *   autoBump: boolean,
 *   autoChangelog: boolean,
 *   changelogPath: string,
 *   versionPath: string,
 * }}
 */
function loadConfig() {
    return /** @type {ReturnType<typeof loadConfig>} */ (settingGroup(projectRoot, 'finalization'));
}

// ───────────────────────────────────────────────────────────────────────────
// Session-State Update (memory/state.md)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Whether a scenario step still recorded as failing has a repair that is built: a change of the set
 * reads `built` and its `Source` names the scenario, so only a new run can close the finding.
 *
 * @param {{ status: string | null, source: string }[]} changes
 * @param {string} wsDir
 * @returns {boolean}
 */
function repairedFindingsOpen(changes, wsDir) {
    const built = changes.filter((c) => c.status === 'built');
    return readSimulationFindings(wsDir).some((f) =>
        built.some((c) => new RegExp(`(^|[^\\w-])${f.scenario}(?![\\w-])`).test(c.source)),
    );
}

/**
 * Resolves any unresolved simulation findings before plan state is considered.
 *
 * @param {string} workflow
 * @param {string} workspace
 * @param {string} wsDir
 * @returns {string|null}
 */
function simulationNextAction(workflow, workspace, wsDir) {
    if (workflow !== 'simulate') return null;
    const open = readSimulationFindings(wsDir).length;
    if (open === 0) return null;
    return `Run /magicspec fix ${workspace} to repair ${open} simulation finding${open === 1 ? '' : 's'}`;
}

/**
 * In the engine's own repository the notes the agent recorded are a work queue (EF-12): while
 * any wait, the next step is `/magicspec fix` with them. A step that sends the set to the plan
 * keeps its place, because a repair is recorded against a plan that must stand.
 *
 * @param {string} workspace - Workspace name.
 * @param {string} wsDir - The workspace design directory (`<project>/<state folder>/<workspace>`).
 * @param {string} next - The next step the document set computed.
 * @returns {string} `next`, or the work-queue step.
 */
function workQueueFirst(workspace, wsDir, next) {
    try {
        if (!hasEngineWriteTooling() || /^Run \/magicspec plan\b/.test(next)) return next;
        const count = feedback.pendingCount(path.resolve(wsDir, '..', '..'));
        if (count === 0) return next;
        return `Run /magicspec fix ${workspace} to work through ${count} pending feedback note${count === 1 ? '' : 's'}`;
    } catch {
        return next; // a fault in the channel never changes a workflow's result (EF-11)
    }
}

/**
 * Resolves the workspace's design directory, honoring the exact precedence
 * {@link resolveWorkspace} already used to name `workspace`: an explicit
 * `--workspace` flag or `MAGIC_WORKSPACE` always outranks `MAGIC_WORKSPACE_DIR`.
 *
 * `MAGIC_WORKSPACE_DIR` is trusted as the literal directory only in the one case
 * where it was itself the signal that produced `workspace` (no flag, no
 * `MAGIC_WORKSPACE`) — the case where a custom design root legitimately
 * doesn't sit at `.magicspec/{workspace}`. In every other case it may be left
 * over from an unrelated invocation in the same shell/process environment
 * and must not silently redirect a write away from the workspace a
 * higher-precedence source already resolved.
 *
 * @param {string|null} cliWorkspace - The `--workspace` flag value, if given.
 * @param {string} workspace - The already-resolved workspace name.
 * @param {string} designAbs - Absolute `.magicspec/` path.
 * @returns {string} Absolute path to the workspace's design directory.
 */
function resolveWorkspaceDir(cliWorkspace, workspace, designAbs) {
    const envDir = process.env.MAGIC_WORKSPACE_DIR;
    const envNamedThisWorkspace = !cliWorkspace && !process.env.MAGIC_WORKSPACE && envDir;
    return envNamedThisWorkspace
        ? path.resolve(projectRoot, envDir)
        : path.join(designAbs, workspace);
}

/**
 * SC-10(c): the invocation record of the command being finalized goes with its saved checkpoint —
 * the same moment `${CHECKPOINT_CLAIM}` is earned. A record owned by another command stays: it
 * belongs to an invocation that has not ended, such as a goal whose steps finalize one by one.
 * Non-blocking.
 *
 * @param {{ workflow: string }} opts - Parsed CLI options.
 * @param {string} designAbs - Absolute path of the state folder.
 * @param {string} workspace
 * @param {{ updated: boolean }} stateResult
 * @returns {void}
 */
function releaseInvocation(opts, designAbs, workspace, stateResult) {
    if (!stateResult.updated) return;
    try {
        const record = readInvocation(designAbs, workspace);
        if (record && ownerOf(record) === opts.workflow) clearInvocation(designAbs, workspace);
    } catch (e) {
        console.warn(`⚠  Invocation record not removed (non-blocking): ${e.message}`);
    }
}

/**
 * The session-state step, run after every finalize invocation, significant or not: the next ready
 * task is written as the `Next` line of `memory/state.md`; `Now`, `Done` and `Open` stay as the
 * workflows wrote them. Non-blocking.
 *
 * @param {Object} opts - Parsed CLI options.
 * @param {string} workspace
 * @param {string} wsDir - Absolute path to the workspace's design directory.
 * @returns {{updated: boolean, dryRun?: boolean, nextAction?: string, stateFile: string}}
 */
function updateSessionState(opts, workspace, wsDir) {
    try {
        const statePath = path.join(wsDir, 'memory', 'state.md');
        const text = fs.existsSync(statePath) ? fs.readFileSync(statePath, 'utf8') : '# State\n';
        const { loadDocSet } = require('./check-docs');
        const set = loadDocSet(wsDir);
        // An Open line that names this workflow is answered by it and moves on to the next stage.
        const answered = answerOpenLines(text, opts.workflow, workspace);
        const done = doneAddresses(answered);
        const lines = openLines(answered);
        const next = nextReadyTask(set.tasks, done, heldAddresses(lines, done));
        // Findings a simulation just recorded outrank whatever the set waits for: they go to the repair.
        const nextAction = workQueueFirst(
            workspace,
            wsDir,
            simulationNextAction(opts.workflow, workspace, wsDir) ??
                nextStep(set, done, {
                    next,
                    hasStack: fs.existsSync(path.join(wsDir, 'stack')),
                    workspace,
                    lines,
                    rerun: repairedFindingsOpen(set.changes, wsDir),
                }),
        );
        if (opts.dryRun) {
            console.log(`[state] (dry-run) Would set ${STATE_FILE}: Next=${next ?? 'none'}.`);
            return {
                updated: false,
                dryRun: true,
                nextAction,
                stateFile: STATE_FILE,
            };
        }
        const after = withNextLine(answered, next);
        fs.mkdirSync(path.dirname(statePath), {
            recursive: true,
        });
        if (after !== text) fs.writeFileSync(statePath, after);
        return {
            updated: true,
            nextAction,
            stateFile: STATE_FILE,
        };
    } catch (e) {
        console.warn(`⚠  ${STATE_FILE} update skipped (non-blocking): ${e.message}`);
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'STATE_UPDATE_SKIPPED',
            message: `${STATE_FILE} update skipped (non-blocking): ${e.message}`,
            locus: STATE_FILE,
        });
        return {
            updated: false,
            stateFile: STATE_FILE,
        };
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Changed-File Enumeration (stdout listing completeness)
// ───────────────────────────────────────────────────────────────────────────

/**
 * Upper bound on files listed in the stdout artifact listing. Beyond it the
 * output states how many were omitted.
 *
 * @type {number}
 */
const MAX_LISTED_FILES = 15;

/**
 * Enumerates every file changed in the working tree, for the stdout
 * `### Changed artifacts` listing.
 *
 * Deliberately wider than the significance whitelist. Significance answers
 * "should this bump the version" and is correctly scoped to SDD artifacts;
 * this answers "what did the invocation actually change", and for a
 * task-execution finalize the task's own product-code deliverable is outside
 * the whitelist by construction. Header derivation keeps reading the
 * whitelist subset.
 *
 * @param {Array<{path: string}>} fallbackFiles - Used when git is unavailable.
 * @returns {{files: Array<Object>, omitted: number}}
 */
function collectChangedFiles(fallbackFiles) {
    const probe = gitChangedPaths(projectRoot);
    if (!probe.available || probe.paths.length === 0) {
        return {
            files: fallbackFiles,
            omitted: 0,
        };
    }
    // The engine's own state (caches, the graph) is no change of the project's: leave it out, and
    // list the significant files first so the cap cuts the rest.
    const own = [
        `${STATE_DIR_NAME}/.cache/`,
        `${STATE_DIR_NAME}/${GRAPH_DIR_NAME}/`,
    ];
    const significant = new Set(fallbackFiles.map((f) => f.path));
    const paths = probe.paths
        .filter((p) => !own.some((o) => p.startsWith(o)))
        .sort((a, b) => Number(significant.has(b)) - Number(significant.has(a)));
    if (paths.length === 0)
        return {
            files: fallbackFiles,
            omitted: 0,
        };
    const capped = paths.slice(0, MAX_LISTED_FILES);
    return {
        files: capped.map((p) => ({
            path: p,
            status: gitFileStatus(projectRoot, p),
            ...gitFileNumstat(projectRoot, p),
        })),
        omitted: paths.length - capped.length,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// State File
// ───────────────────────────────────────────────────────────────────────────

/**
 * @returns {Object}
 */
function readState() {
    if (!fs.existsSync(stateFile)) return {};
    try {
        return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    } catch {
        return {};
    }
}

/**
 * @param {Object} state
 */
function writeState(state) {
    mkdirSafe(path.dirname(stateFile));
    writeFileSafe(stateFile, JSON.stringify(state, null, 2) + '\n');
}

// ───────────────────────────────────────────────────────────────────────────
// Output Formatting
// ───────────────────────────────────────────────────────────────────────────

/**
 * Emits the "no significant changes" block to stdout.
 *
 * @param {string} workflow
 * @param {string} workspace
 * @param {string[]} patterns
 * @param {string} version
 */
function emitSkip(workflow, workspace, patterns, version) {
    process.stdout.write(
        [
            `⏭️  No significant changes detected for /magicspec ${workflow} on workspace '${workspace}'.`,
            `Whitelist checked: ${patterns.length ? patterns.join(', ') : '(none)'}.`,
            `Project version unchanged: ${version}.`,
            '',
        ].join('\n'),
    );
}

/**
 * Renders the change-count cell. The two numbers answer different questions —
 * how much changed, and how much of it drove the version bump — so the cell
 * names both whenever they differ.
 *
 * @param {number} total - Files changed in the working tree.
 * @param {number} [whitelisted] - Files matching the significance whitelist.
 * @returns {string}
 */
function describeChangeCounts(total, whitelisted) {
    if (whitelisted === undefined || whitelisted === total) return `${total} file(s)`;
    return `${total} file(s) — ${whitelisted} whitelisted`;
}

/**
 * Emits the full "finalization complete" block to stdout.
 *
 * @param {Object} ctx
 */
function emitSuccess(ctx) {
    const lines = successHeaderLines(ctx);
    appendChangedArtifacts(lines, ctx.files, ctx.omitted === undefined ? 0 : ctx.omitted);

    // Diagnostics digest and next step render once, from emitTail() — never
    // here (that split is what keeps their order identical to the skip
    // path's). The trailing blank line is kept so emitTail()'s own leading
    // blank still produces a gap at the boundary.
    lines.push(``);
    process.stdout.write(lines.join('\n'));
}

/**
 * Builds the summary table lines for the finalization result.
 *
 * @param {Object} ctx
 * @returns {string[]}
 */
function successHeaderLines(ctx) {
    const {
        workflow,
        workspace,
        previous,
        next,
        files,
        omitted = 0,
        whitelistCount,
        gitAvailable,
        changelogResult,
        stateResult,
        diagnosticsCount,
    } = ctx;
    const lines = [
        `✅ Finalization complete`,
        ``,
        `| Field | Value |`,
        `| --- | --- |`,
        `| Workflow | /magicspec ${workflow} |`,
        `| Workspace | ${workspace} |`,
        `| Project version | ${previous} → ${next} |`,
        `| Detected changes | ${describeChangeCounts(files.length + omitted, whitelistCount)} |`,
    ];
    appendChangelogStatus(lines, changelogResult);
    lines.push(`| Git mode | ${gitAvailable ? 'git diff' : 'snapshot fallback'} |`);
    appendStateStatus(lines, stateResult);
    appendDiagnosticsStatus(lines, diagnosticsCount);
    lines.push(``);
    lines.push(`### Changed artifacts`);
    lines.push(``);
    return lines;
}

/**
 * Appends the CHANGELOG status row when the finalization attempted a write.
 *
 * @param {string[]} lines
 * @param {Object|null} result
 * @returns {void}
 */
function appendChangelogStatus(lines, result) {
    if (!result) return;
    const status = result.deduped
        ? `skipped (duplicate — run 'release-changelog' to rotate [Unreleased])`
        : result.formatWarning
          ? 'prepended with warning (non-standard format)'
          : `appended to [Unreleased] § ${result.category}`;
    lines.push(`| CHANGELOG | ${status} |`);
}

/**
 * Appends the state update row when session state was part of finalization.
 *
 * @param {string[]} lines
 * @param {Object|null} result
 * @returns {void}
 */
function appendStateStatus(lines, result) {
    if (!result) return;
    const status = result.updated
        ? `updated (SC-2) — ${CHECKPOINT_CLAIM}`
        : result.dryRun
          ? 'dry-run preview'
          : 'skipped (warning above)';
    lines.push(`| ${STATE_FILE} | ${status} |`);
}

/**
 * Appends the diagnostics row only when at least one finding exists.
 *
 * @param {string[]} lines
 * @param {Object|null} count
 * @returns {void}
 */
function appendDiagnosticsStatus(lines, count) {
    // DG-7: a row that renders on every invocation regardless of content is a
    // row nobody reads — present only when there is something to report.
    if (!count || count.total <= 0) return;
    const parts = [];
    if (count.error > 0) parts.push(`${count.error} error${count.error !== 1 ? 's' : ''}`);
    if (count.warning > 0) parts.push(`${count.warning} warning${count.warning !== 1 ? 's' : ''}`);
    if (count.fix > 0) parts.push(`${count.fix} fix${count.fix !== 1 ? 'es' : ''}`);
    lines.push(`| Diagnostics | ${count.total} finding(s): ${parts.join(', ')} — see below |`);
}

/**
 * Appends the changed-file listing and omitted-count note.
 *
 * @param {string[]} lines
 * @param {Array<Object>} files
 * @param {number} omitted
 * @returns {void}
 */
function appendChangedArtifacts(lines, files, omitted) {
    for (const f of files) {
        const numstat = f.added || f.deleted ? ` (+${f.added} -${f.deleted})` : '';
        lines.push(`- \`${f.path}\` [${f.status}]${numstat}`);
    }
    if (omitted > 0) {
        lines.push(`- _(+${omitted} more changed file${omitted !== 1 ? 's' : ''} not listed)_`);
    }
}

/**
 * The handoff line a stage ends with: `Next: /magicspec {command} {argument} — {demand} reasoning`.
 * The command and its argument are the ones the `Next Action` records — the command is the first
 * `/magicspec <command>` of that text, the argument its flags (`--to 4`, as an Open line names
 * them), its workspace and a quoted directive, when it names them — and the demand is read from
 * the router's command table through the engine's one parser, so the table is not copied here.
 * An alias reads as its command. A `Next Action` that names no command, or one the router does
 * not list, gets no line.
 *
 * @param {string} nextAction - The `Next Action` this invocation persisted.
 * @param {string} workspace - The workspace the workflow ran for.
 * @returns {string|null} The line, or `null`.
 */
function handoffLine(nextAction, workspace) {
    const hit =
        /\/magicspec ([a-z][a-z-]*)((?: --[a-z][a-z-]*(?: [A-Za-z0-9][A-Za-z0-9._/-]*)?)*)(?: ([A-Za-z0-9][A-Za-z0-9._-]*))?(?: (\x22[^\x22]*\x22))?/.exec(
            nextAction || '',
        );
    if (!hit) return null;
    let commands;
    try {
        commands = require('./lib/hosts').readCommands();
    } catch {
        return null; // an unreadable router costs the line, never the finalization
    }
    const row = commands.find((c) => c.name === hit[1] || c.aliases.includes(hit[1]));
    if (!row) return null;
    // The second token is an argument only when it is the workspace; otherwise it is prose ("to plan").
    const named = hit[3] === workspace;
    const argument =
        hit[2] + (named ? ` ${workspace}` : '') + (named && hit[4] ? ` ${hit[4]}` : '');
    return `Next: /magicspec ${row.name}${argument} — ${row.demand} reasoning`;
}

/**
 * The block of pending feedback notes, between the digest and the next step. A fault in the
 * channel costs the block and nothing else (EF-11).
 *
 * @param {boolean} [dryRun] - A preview records no offer.
 * @returns {string|null} The block, or null.
 */
function pendingNotesBlock(dryRun) {
    try {
        return feedback.pendingBlock({
            developer: hasEngineWriteTooling(),
            dryRun: Boolean(dryRun),
            root: projectRoot,
        });
    } catch {
        return null;
    }
}

/**
 * The commands worth running beside the next step, under their own heading, unless the settings
 * switch the list off. A fault costs the list and nothing else.
 *
 * @param {{opts?: {workflow: string}, wsDir?: string, config?: ReturnType<typeof loadConfig>}} ctx
 * @param {string|null} handoff - The handoff line.
 * @returns {string|null} The block, or null.
 */
function besideBlock(ctx, handoff) {
    const { opts, wsDir, config } = ctx;
    if (!opts || !wsDir || !config || !setting(projectRoot, 'nextSteps.beside')) return null;
    try {
        const { besideCommands } = require('./lib/next-commands');
        const list = besideCommands({
            projectRoot,
            wsDir,
            workflow: opts.workflow,
            handoff: handoff?.split(' ')[2] ?? null,
            written: [
                config.changelogPath,
                config.versionPath,
            ].map(normalizePath),
        });
        if (list.length === 0) return null;
        return [
            'Also useful now:',
            ...list.map(({ command, reason }) => `  /magicspec ${command} — ${reason}`),
        ].join('\n');
    } catch (e) {
        console.warn(`⚠  Commands beside the next step skipped (non-blocking): ${e.message}`);
        return null;
    }
}

/**
 * Renders the terminal block shared by both finalize exit paths, in a fixed
 * order (DG-5): the engine diagnostics digest
 * (omitted entirely when there is nothing to report — DG-7), then the next
 * step (DG-6) — the exact step this invocation computed,
 * never recomputed. Neither `emitSkip()` nor `emitSuccess()` may render
 * either of these blocks; that prohibition is the whole mechanism by which
 * the two exit paths cannot drift apart.
 *
 * @param {{nextAction?: string, workspace?: string, findings?: Object[], dryRun?: boolean,
 *   opts?: {workflow: string}, wsDir?: string, config?: ReturnType<typeof loadConfig>}} ctx
 * @returns {void}
 */
function emitTail(ctx) {
    const { nextAction, workspace, findings = [] } = ctx;

    // Each present block is joined internally, then blocks are joined with a
    // single blank line between them — avoids the double-blank a naive
    // per-block leading-and-trailing '' would produce once the (formerly
    // unconditional) auto-commit notice stopped anchoring the spacing.
    const blocks = [];
    const digest = diagnostics.formatDigest(findings);
    if (digest.length > 0) blocks.push(digest.join('\n'));
    const notes = pendingNotesBlock(ctx.dryRun);
    if (notes) blocks.push(notes);
    // The handoff line follows the step it summarizes, once: the next command, its argument, its demand.
    const handoff = nextAction ? handoffLine(nextAction, workspace) : null;
    const beside = besideBlock(ctx, handoff);
    if (beside) blocks.push(beside);
    if (nextAction) {
        blocks.push(
            [
                '### Next step',
                '',
                nextAction,
                ...(handoff
                    ? [
                          '',
                          handoff,
                      ]
                    : []),
            ].join('\n'),
        );
    }

    if (blocks.length === 0) return;
    process.stdout.write('\n' + blocks.join('\n\n') + '\n');
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Runs post-workflow finalization.
 *
 * @returns {number} Exit code.
 */
function main() {
    if (isFinalizationDisabled()) return 0;
    const opts = parseArgs();
    if (opts.dryRun) process.env.MAGIC_DRY_RUN = '1';
    if (!validateWorkflow(opts.workflow)) return 1;
    const config = loadConfig();
    if (!config.enabled) return noteWorkspaceFinalizationDisabled();
    const context = prepareFinalization(opts, config);
    if (!context) return 1;
    if (!context.sig.significant && !opts.force) return finalizeSkipped(context);
    return finalizeSignificant(context);
}

/**
 * Reports whether the environment disables finalization for this session.
 *
 * @returns {boolean}
 */
function isFinalizationDisabled() {
    if (process.env.MAGIC_FINALIZE !== '0' && process.env.MAGIC_FINALIZE !== 'false') return false;
    console.log('⏭️  Finalization disabled via MAGIC_FINALIZE=0.');
    return true;
}

/**
 * Validates the workflow argument and prints the expected values on failure.
 *
 * @param {string|null} workflow
 * @returns {boolean}
 */
function validateWorkflow(workflow) {
    if (workflow && VALID_WORKFLOWS.has(workflow)) return true;
    console.error(
        `❌ Invalid or missing --workflow. Expected one of: ${[
            ...VALID_WORKFLOWS,
        ].join(', ')} (for example --workflow=run).`,
    );
    return false;
}

/**
 * Reports that the settings switch finalization off.
 *
 * @returns {0}
 */
function noteWorkspaceFinalizationDisabled() {
    console.log(`⏭️  Finalization disabled in the settings (finalization.enabled = false).`);
    return 0;
}

/**
 * Resolves paths and significance data shared by both finalize exit paths.
 *
 * @param {Object} opts - Parsed CLI options.
 * @param {Object} config - Finalization settings.
 * @returns {Object|null} Run context, or null after a reported validation error.
 */
function prepareFinalization(opts, config) {
    const designAbs = statePath(projectRoot);
    if (!fs.existsSync(designAbs)) {
        console.error(
            `❌ ${STATE_DIR_NAME}/ not found at ${designAbs}. Run /magicspec spec to bootstrap.`,
        );
        return null;
    }
    const workspace = resolveWorkspaceForFinalize(opts);
    if (!workspace) return null;
    const wsDir = resolveWorkspaceDir(opts.workspace, workspace, designAbs);
    if (!validateRegisteredWorkspace(wsDir)) return null;
    const outputPaths = resolveFinalizationOutputPaths(config);
    if (!outputPaths) return null;

    const currentVersion = ensureInitialized(outputPaths.versionPath).version;
    const state = readState();
    const sig = computeSignificance({
        cwd: projectRoot,
        workflow: `magic.${opts.workflow}`,
        workspace,
        lastSnapshot: state.lastSnapshot || {},
    });
    reportUnreadableHashes(sig.nextSnapshot);
    return {
        opts,
        config,
        designAbs,
        workspace,
        wsDir,
        ...outputPaths,
        currentVersion,
        state,
        sig,
    };
}

/**
 * Resolves the workspace name and reports any resolution error.
 *
 * @param {Object} opts - Parsed CLI options.
 * @returns {string|null}
 */
function resolveWorkspaceForFinalize(opts) {
    try {
        return resolveWorkspace(opts.workspace);
    } catch (error) {
        console.error(`❌ ${error.message}`);
        return null;
    }
}

/**
 * Checks that the resolved workspace is registered.
 *
 * @param {string} wsDir - Workspace design directory.
 * @returns {boolean}
 */
function validateRegisteredWorkspace(wsDir) {
    const unregistered = unregisteredWorkspaceMessage(wsDir);
    if (!unregistered) return true;
    console.error(`❌ ${unregistered}`);
    return false;
}

/**
 * Resolves configured output files and rejects paths outside the project.
 *
 * @param {Object} config - Finalization settings.
 * @returns {{versionPath: string, changelogPath: string}|null}
 */
function resolveFinalizationOutputPaths(config) {
    const versionPath = resolveInsideProject(projectRoot, config.versionPath);
    const changelogPath = resolveInsideProject(projectRoot, config.changelogPath);
    for (const [key, resolved] of [
        [
            'versionPath',
            versionPath,
        ],
        [
            'changelogPath',
            changelogPath,
        ],
    ]) {
        if (resolved) continue;
        console.error(
            `❌ finalization.${key} in ${STATE_DIR_NAME}/settings.json must name a file inside the project (relative, no link or \`..\` that leaves it); nothing was written.`,
        );
        return null;
    }
    return {
        versionPath,
        changelogPath,
    };
}

/**
 * Records unreadable significance hashes for the final diagnostic digest.
 *
 * @param {Object<string, string>} snapshot
 * @returns {void}
 */
function reportUnreadableHashes(snapshot) {
    for (const [relPath, hash] of Object.entries(snapshot)) {
        if (hash !== 'UNREADABLE') continue;
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'SIGNIFICANCE_HASH_UNREADABLE',
            message: `Whitelisted file could not be read for significance hashing: ${relPath}`,
            locus: relPath,
        });
    }
}

/**
 * Runs the no-significant-change path and stores the latest snapshot.
 *
 * @param {Object} context - Prepared finalization context.
 * @returns {0}
 */
function finalizeSkipped(context) {
    const { opts, workspace, wsDir, currentVersion, designAbs, state, sig } = context;
    emitSkip(opts.workflow, workspace, sig.patterns, currentVersion);
    const stateResult = updateSessionState(opts, workspace, wsDir);
    releaseInvocation(opts, designAbs, workspace, stateResult);
    if (stateResult.updated) {
        console.log(`[state] ${STATE_FILE} updated — ${CHECKPOINT_CLAIM}.`);
    }
    const findings = diagnostics.revalidate(opts.dryRun ? diagnostics.read() : diagnostics.drain());
    emitTail({
        ...context,
        nextAction: stateResult.nextAction,
        findings,
        dryRun: opts.dryRun,
    });
    writeState(
        Object.assign({}, state, {
            lastCheckedAt: new Date().toISOString(),
            lastWorkflow: `magic.${opts.workflow}`,
            lastWorkspace: workspace,
            lastSnapshot: sig.nextSnapshot,
        }),
    );
    return 0;
}

/**
 * Runs all significant-change steps and stores the bumped snapshot.
 *
 * @param {Object} context - Prepared finalization context.
 * @returns {0}
 */
function finalizeSignificant(context) {
    const { opts, config, workspace, wsDir, designAbs, versionPath, sig } = context;
    // Raising the version and adding the bullets is one step taken by one run at a time: runs
    // started together would each raise the version from the value they read before the others
    // wrote it, and give two finalizations one version.
    const { previous, next, changelogResult } = withFileLock(`${versionPath}.lock`, () => ({
        ...updateProjectVersion(config, opts, versionPath),
        changelogResult: updateProjectChangelog(context),
    }));
    const stateResult = updateSessionState(opts, workspace, wsDir);
    releaseInvocation(opts, designAbs, workspace, stateResult);
    const findings = diagnostics.revalidate(opts.dryRun ? diagnostics.read() : diagnostics.drain());
    const diagnosticsCount = diagnostics.summarize(findings);
    const listed = collectChangedFiles(sig.files);
    emitSuccess({
        workflow: opts.workflow,
        workspace,
        previous,
        next,
        files: listed.files,
        omitted: listed.omitted,
        whitelistCount: sig.files.length,
        gitAvailable: sig.gitAvailable,
        changelogResult,
        stateResult,
        diagnosticsCount,
    });
    emitTail({
        ...context,
        nextAction: stateResult.nextAction,
        findings,
        dryRun: opts.dryRun,
    });
    writeState({
        lastVersion: next,
        lastBumpAt: new Date().toISOString(),
        lastWorkflow: `magic.${opts.workflow}`,
        lastWorkspace: workspace,
        lastSnapshot: sig.nextSnapshot,
    });
    return 0;
}

/**
 * Bumps the project version when enabled and reports both version values. The version is read
 * here, when the step is taken, and not when the run began.
 *
 * @param {Object} config
 * @param {Object} opts
 * @param {string} versionPath
 * @returns {{previous: string, next: string}}
 */
function updateProjectVersion(config, opts, versionPath) {
    const previous = ensureInitialized(versionPath).version;
    let next = previous;
    if (config.autoBump && !opts.noBump) {
        next = bumpPatch(previous);
        writeVersion(versionPath, next);
    }
    return {
        previous,
        next,
    };
}

/**
 * Attempts the configured changelog update, recording failures as diagnostics.
 *
 * @param {Object} context - Prepared finalization context.
 * @returns {Object|null}
 */
function updateProjectChangelog(context) {
    const { config, opts, changelogPath, workspace, sig } = context;
    if (!config.autoChangelog || opts.noChangelog) return null;
    try {
        createIfMissing(changelogPath);
        const category = deriveChangelogCategory(opts.workflow, sig.files);
        const bullet = buildChangelogBullet(opts.workflow, workspace, sig.files);
        const result = {
            ...appendBullet(changelogPath, category, bullet),
            category,
            bullet,
        };
        if (result.formatWarning) reportChangelogFormatWarning();
        return result;
    } catch (error) {
        console.warn(`⚠️  Could not update CHANGELOG.md: ${error.message}`);
        diagnostics.record({
            severity: 'error',
            source: 'finalize',
            code: 'CHANGELOG_WRITE_FAILED',
            message: `Could not update CHANGELOG.md: ${error.message}`,
            locus: 'CHANGELOG.md',
        });
        return null;
    }
}

/**
 * Reports that a changelog entry was added to a non-standard format.
 *
 * @returns {void}
 */
function reportChangelogFormatWarning() {
    console.warn(
        `⚠️  CHANGELOG.md does not follow Keep-a-Changelog format. Prepended with marker. Consider migrating.`,
    );
    diagnostics.record({
        severity: 'fix',
        source: 'finalize',
        code: 'CHANGELOG_FORMAT_NONSTANDARD',
        message:
            'CHANGELOG.md does not follow Keep-a-Changelog format; entry prepended with a marker.',
        locus: 'CHANGELOG.md',
        remedy: 'Consider migrating CHANGELOG.md to Keep-a-Changelog format.',
    });
}

// Exported for the regression harness.
module.exports = {
    main,
    updateSessionState,
    workQueueFirst,
    resolveWorkspaceDir,
    collectChangedFiles,
    emitSuccess,
    emitTail,
    handoffLine,
};

// Execute only as a CLI, not when required by tests.
if (require.main === module) {
    try {
        process.exit(main());
    } catch (error) {
        console.error(`❌ Finalization failed: ${error.message}`);
        if (process.env.MAGIC_DEBUG) console.error(error.stack);
        process.exit(1);
    }
}
