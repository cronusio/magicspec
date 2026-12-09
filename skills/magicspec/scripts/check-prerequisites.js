#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('check-prerequisites', module);

const fs = require('fs');
const path = require('path');
const {
    hashFile,
    normalizePath,
    hasEngineWriteTooling,
    describeManifestDelta,
    resolveProjectRoot,
    engineRoot,
    engineRel,
    executorHint,
    registeredWorkspaceNames,
    workspaceNameProblem,
    STATE_DIR_NAME,
} = require('./utils');
const { execSync, execFileSync } = require('child_process');
const { stripQuoted } = require('./lib/scan-hygiene');
const diagnostics = require('./lib/diagnostics');
const { isDocSetWorkspace } = require('./lib/doc-set-state');
const { earlierFolders } = require('./lib/state-layout');

// Every path below is relative to the project root: run from there whatever directory the caller is in.
process.chdir(resolveProjectRoot());
const { findPendingWork, SPEC_FILENAME_SRC } = require('./lib/pending-work');

// The `specifications/{file}.md` filename grammar is defined once, in
// lib/pending-work.js, and shared by every extraction site in this script
// and by the pending-work predicate: the grammar (not an unrelated closing
// paren) bounds the capture, so one definition backs the `matchAll()` site
// and the single-match `.match()` sites instead of independent copies.

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION & ARGUMENTS
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const jsonOutput = args.includes('--json');
const reqPlan = args.includes('--require-plan');
const reqTasks = args.includes('--require-tasks');
const reqSpecs = args.includes('--require-specs');
const verifyHeaders = args.includes('--verify-headers');

const missing = [];
const warnings = [];

// DG-10: the exact flag vector that reproduces this
// invocation's own check, forced to include --json regardless of whether
// this run itself was asked to emit JSON — a recheck always needs parseable
// output. Every `warn()` finding is a condition (an assessment of current
// repository state), never an event, so this is attached unconditionally.
const RECHECK_ARGS = [
    '--json',
    ...(reqPlan
        ? [
              '--require-plan',
          ]
        : []),
    ...(reqTasks
        ? [
              '--require-tasks',
          ]
        : []),
    ...(reqSpecs
        ? [
              '--require-specs',
          ]
        : []),
    ...(verifyHeaders
        ? [
              '--verify-headers',
          ]
        : []),
];

// ───────────────────────────────────────────────────────────────────────────
// Helpers
// ───────────────────────────────────────────────────────────────────────────

/**
 * Push a structured warning object.
 * @param {string} type - Warning category (e.g., 'ENGINE_INTEGRITY', 'GHOST_REGISTRY').
 * @param {string} message - Human-readable description.
 * @param {string|null} fix - Suggested fix command or null if no automated fix.
 */
function warn(type, message, fix) {
    warnings.push({
        type,
        message,
        fix: fix || null,
    });
    // Forwards the existing typed-warning shape 1:1 — `type` becomes the
    // diagnostics `code`, `fix` the `remedy`. No new literal codes here; this
    // site already produced DG-3's shape before DG-3 existed.
    const finding = {
        severity: 'warning',
        source: 'check-prerequisites',
        code: type,
        message,
    };
    if (fix) finding.remedy = fix;
    // DG-10 recheck reference. MAGIC_WORKSPACE_DIR is re-read here rather than
    // closing over the module-scope `designDir` const declared below — the
    // ENGINE_INTEGRITY checks above call warn() before that line runs, and a
    // closure over it would throw a TDZ ReferenceError on this script's very
    // first possible warning.
    finding.recheck = {
        script: 'check-prerequisites',
        args: RECHECK_ARGS,
        env: {
            MAGIC_WORKSPACE_DIR: process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME,
        },
    };
    diagnostics.record(finding);
}

// ═══════════════════════════════════════════════════════════════════════════
// INTERNAL INTEGRITY (Kernel Check)
// ═══════════════════════════════════════════════════════════════════════════

const ENGINE = engineRoot();
const ENGINE_REL = engineRel();
const checksumsFile = path.join(ENGINE, '.checksums');

// The remedy an integrity failure names depends on what this installation can
// do. The developer repo can bless an intentional engine edit through C14
// (`update-engine-meta`). A user installation cannot regenerate the manifest —
// and must not, since that would mask the change — so its only remedy is a
// restore, and there is no automated fix to suggest. Naming C14 there sent
// operators to a command that bumped the engine version file and fixed nothing.
const canRunC14 = hasEngineWriteTooling();
const C14_FIX = `${executorHint()} update-engine-meta`;
const RESTORE_HINT = ` Restore ${ENGINE_REL}/ from the release archive; do not regenerate .checksums.`;

// How a mismatched file differs, in the words of its finding (see
// utils.describeManifestDelta). `modified locally` on its own was printed alike
// for an edit, a line-ending conversion and a swapped manifest, and no hash was
// recorded — so a flagged file later found byte-identical to the release could
// not be explained. Both short hashes are always given; a difference that is
// line endings and nothing else says so.
function integrityDetail(delta) {
    if (!delta) return '.';
    const hashes = `sha256 expected ${delta.expected.slice(0, 12)}, found ${delta.actual.slice(0, 12)}`;
    return delta.lineEndingsOnly
        ? `: only its line endings differ (found ${delta.found}, the release ships ${delta.expectedEol}; ${hashes}).`
        : ` (${hashes}).`;
}

if (fs.existsSync(checksumsFile)) {
    try {
        const checksums = JSON.parse(fs.readFileSync(checksumsFile, 'utf8'));
        const mismatchedFiles = [];
        const missingFiles = [];
        // Files whose bytes equal the manifest's once line endings are normalized: a checkout that
        // converts line endings (autocrlf) does this to every file. Not drift; reported once.
        const eolOnlyFiles = [];
        for (const [relPath, storedHash] of Object.entries(checksums)) {
            if (relPath === '.checksums') continue;
            const normalizedRelPath = normalizePath(relPath);
            const fullPath = path.join(ENGINE, relPath);
            if (fs.existsSync(fullPath)) {
                const currentHash = hashFile(fullPath);
                if (currentHash !== storedHash) {
                    const delta = describeManifestDelta(fullPath, storedHash);
                    if (delta?.lineEndingsOnly) {
                        eolOnlyFiles.push({
                            file: normalizedRelPath,
                            found: delta.found,
                        });
                    } else {
                        mismatchedFiles.push({
                            file: normalizedRelPath,
                            delta,
                        });
                    }
                }
            } else {
                // A listed file that is gone is drift of the same kind as an edited
                // one — the update check already reports it, so the two must agree.
                missingFiles.push(normalizedRelPath);
            }
        }
        for (const { file, delta } of mismatchedFiles) {
            warn(
                'ENGINE_INTEGRITY',
                `'${ENGINE_REL}/${file}' has been modified locally${integrityDetail(delta)}${canRunC14 ? '' : RESTORE_HINT}`,
                canRunC14 ? C14_FIX : null,
            );
        }
        for (const file of missingFiles) {
            warn(
                'ENGINE_INTEGRITY',
                `'${ENGINE_REL}/${file}' is missing locally.${canRunC14 ? '' : RESTORE_HINT}`,
                canRunC14 ? C14_FIX : null,
            );
        }
        if (eolOnlyFiles.length > 0) {
            const styles = [
                ...new Set(eolOnlyFiles.map((f) => f.found)),
            ].join('/');
            warn(
                'ENGINE_LINE_ENDINGS',
                `${eolOnlyFiles.length} file(s) of ${ENGINE_REL}/ differ from the release only in line endings (found ${styles}); they are treated as unchanged.`,
                `Add \`/${ENGINE_REL}/** -text\` to .gitattributes so a checkout keeps the release bytes.`,
            );
        }
    } catch {
        // Ignore parse errors
    }
} else {
    warn(
        'ENGINE_INTEGRITY',
        `'${ENGINE_REL}/.checksums' is missing.${canRunC14 ? '' : RESTORE_HINT}`,
        canRunC14 ? C14_FIX : null,
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// PROJECT INTEGRITY (Artifact Scan)
// ═══════════════════════════════════════════════════════════════════════════

const designDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
const indexPath = path.join(designDir, 'INDEX.md');
const planPath = path.join(designDir, 'PLAN.md');
const tasksPath = path.join(designDir, 'TASKS.md');

const indexExists = fs.existsSync(indexPath);
// A 4.0 workspace has no 3.x plan, ledger or constitution of its own, and a case-insensitive
// file system answers those names with the set's `plan.md` and `rules.md`: they are not looked
// for in its folder; a global constitution is read while one exists and is never required of it.
const inSet = isDocSetWorkspace(designDir);
let rulesPath = path.join(inSet ? STATE_DIR_NAME : designDir, 'RULES.md');
let rulesExists = fs.existsSync(rulesPath);

// Multi-workspace fallback: If RULES.md is not in workspace, check the state folder root
if (!rulesExists && designDir !== STATE_DIR_NAME) {
    const rootRulesPath = path.join(STATE_DIR_NAME, 'RULES.md');
    if (fs.existsSync(rootRulesPath)) {
        rulesPath = rootRulesPath;
        rulesExists = true;
    }
}

const planExists = !inSet && fs.existsSync(planPath);
const tasksExists = !inSet && fs.existsSync(tasksPath);

if (!indexExists) missing.push('INDEX.md');
if (!rulesExists) missing.push('RULES.md');
if (reqPlan && !planExists) missing.push('PLAN.md');
if (reqTasks && !tasksExists) missing.push('TASKS.md');

let specCount = 0;
let stableCount = 0;
let draftCount = 0;
let rfcCount = 0;

let indexContent = '';
let indexContentForMatch = '';
if (indexExists) {
    indexContent = fs.readFileSync(indexPath, 'utf8');
    // SH-1: strip fenced/inline-quoted spans once, shared by every
    // `specifications/` extraction site below that reads INDEX.md.
    indexContentForMatch = stripQuoted(indexContent);
    stableCount = (indexContent.match(/\|\s*Stable\s*\|/g) || []).length;
    draftCount = (indexContent.match(/\|\s*Draft\s*\|/g) || []).length;
    rfcCount = (indexContent.match(/\|\s*RFC\s*\|/g) || []).length;
    specCount = stableCount + draftCount + rfcCount;
}

if (reqSpecs && stableCount === 0) {
    if (specCount === 0) missing.push('Stable specs (0 specs found)');
    else missing.push('Stable specs (only Draft/RFC found)');
}

if (draftCount > 0)
    warn('SPEC_STATUS', `${draftCount} specs are still in Draft status`, '/magicspec spec');
if (rfcCount > 0)
    warn('SPEC_STATUS', `${rfcCount} specs are still in RFC status`, '/magicspec spec');

// One predicate answers all three pending-work questions (orphaned spec,
// registry ahead of the plan, open Backlog item on a complete plan) for this
// script and for the next-step line finalize prints, so the two cannot disagree.
const pending = planExists ? findPendingWork(designDir) : null;

// A stale-plan remedy names the workspace this check ran for, so following it
// re-plans that workspace and not whichever one happens to be the default.
// The flat legacy layout (the state folder itself) has no workspace to name.
const planWorkspace = path.basename(designDir);
const planRemedy =
    planWorkspace === STATE_DIR_NAME ? '/magicspec plan' : `/magicspec plan ${planWorkspace}`;

// The registry-vs-disk scan reads INDEX.md alone, so it runs whether or not a plan
// exists: a spec that is registered but absent from disk (or misnamed) is as much a
// defect between the first spec and the first plan as after it, and that window is where
// specs are created and deleted most. Only the checks that compare against the plan
// wait for one.
//
// SH-1 + SH-4: read from the stripped copy, bound to the filename grammar — the
// pre-fix `[^)]*` capture doesn't exclude newlines, so a bare `specifications/` mention
// in prose (no immediate closing `)`) could run the match past the paragraph it started in.
const indexSpecMatches = [
    ...indexContentForMatch.matchAll(new RegExp(SPEC_FILENAME_SRC, 'g')),
];
const indexSpecs = [
    ...new Set(indexSpecMatches.map((m) => m[1])),
];

for (const spec of indexSpecs) {
    if (!fs.existsSync(path.join(designDir, 'specifications', spec))) {
        warn(
            'GHOST_REGISTRY',
            `'${spec}' is registered in INDEX.md but file is missing from ${designDir}/specifications/.`,
            '/magicspec analyze',
        );
    }

    // §1 Naming Convention Check
    if (!spec.startsWith('l1-') && !spec.startsWith('l2-')) {
        warn(
            'NAMING_VIOLATION',
            `'${spec}' does not follow the Layer Prefix rule (§1). Must start with 'l1-' or 'l2-'.`,
            'Rename file and update INDEX.md references',
        );
    }
}

if (planExists && indexExists) {
    const planContent = fs.readFileSync(planPath, 'utf8');
    // SH-1/SH-4: a spec filename quoted in a code
    // span or fence (e.g. a Backlog entry illustrating a template placeholder)
    // is a mention, not a reference — strip before matching, and bound the
    // capture to the filename grammar so one match can't span several
    // comma-separated tokens up to an unrelated closing paren.
    const planContentForMatch = stripQuoted(planContent);

    for (const spec of indexSpecs) {
        if (pending.orphanedSpecs.includes(spec)) {
            warn('ORPHANED_SPEC', `'${spec}' is in INDEX.md but missing from PLAN.md.`, planRemedy);
        }
    }

    const planSpecMatches = [
        ...planContentForMatch.matchAll(new RegExp(SPEC_FILENAME_SRC, 'g')),
    ];
    const planSpecs = [
        ...new Set(planSpecMatches.map((m) => m[1])),
    ];

    for (const pSpec of planSpecs) {
        if (!indexSpecs.includes(pSpec)) {
            warn(
                'REGISTRY_MISMATCH',
                `'${pSpec}' is referenced in PLAN.md but missing from INDEX.md.`,
                '/magicspec spec audit',
            );
        }
    }

    if (pending.syncGap) {
        warn(
            'SYNC_GAP',
            `PLAN.md is based on INDEX.md v${pending.syncGap.planBasedOn}, but registry is at v${pending.syncGap.indexVersion}.`,
            planRemedy,
        );
    }

    if (pending.rulesGap) {
        warn(
            'SYNC_GAP',
            `PLAN.md is based on RULES.md v${pending.rulesGap.planBasedOn}, but the constitution is at v${pending.rulesGap.rulesVersion}.`,
            planRemedy,
        );
    }

    // Rule 57: Layer Integrity
    // SH-1: iterate the stripped copy so a quoted mention in a code span
    // doesn't masquerade as a registry row.
    const lines = indexContentForMatch.split(/\r?\n/);
    for (const line of lines) {
        if (line.includes('| [') && line.includes('implementation')) {
            const specMatch = line.match(new RegExp(SPEC_FILENAME_SRC));
            if (specMatch) {
                const specFile = specMatch[1];
                const parts = line.split('|').map((s) => s.trim());
                if (parts.length >= 5) {
                    const status = parts[3];
                    if (status === 'Stable' || status === 'RFC') {
                        const specPath = path.join(designDir, 'specifications', specFile);
                        if (fs.existsSync(specPath)) {
                            const specContent = stripQuoted(fs.readFileSync(specPath, 'utf8'));
                            // Extract parent link reliably — SH-1 + SH-4
                            const parentMatch = specContent.match(
                                new RegExp(
                                    `\\*\\*Implements:\\*\\*\\s*(?:\\[.*?\\]\\()?${SPEC_FILENAME_SRC}\\)?`,
                                ),
                            );
                            if (parentMatch) {
                                const parent = parentMatch[1];
                                const parentLine = lines.find((l) =>
                                    l.includes(`(specifications/${parent})`),
                                );
                                if (parentLine) {
                                    const parentParts = parentLine.split('|').map((s) => s.trim());
                                    if (parentParts.length >= 5) {
                                        const parentStatus = parentParts[3];
                                        if (parentStatus && parentStatus !== 'Stable') {
                                            warn(
                                                'RULE_57_VIOLATION',
                                                `L2 spec '${specFile}' is ${status}, but its L1 parent '${parent}' is ${parentStatus} (Must be Stable).`,
                                                planRemedy,
                                            );
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// DESIGN-DEBT BACKLOG (SC-2.4)
// ═══════════════════════════════════════════════════════════════════════════
//
// A plan can go mechanically clean — every check above passes — while still
// holding real, undone design work: Backlog entries that need a `/magicspec spec`
// pass before anything is implementable. Every other Pre-flight gate tests
// mechanical drift (header parity, missing parents, collisions, checksums),
// none of which fires here, so nothing HALTs and the plan-complete funnel
// (SC-2.1(c)) recommends the very command that just produced no scope. This
// check gives Pre-flight the one signal it was missing to raise that HALT
// through the door CONSTITUTION.md §5 already sanctions.

// A complete plan is recognized by positive reads only (a marker, all-terminal
// rows, or a vacant section), and Backlog bullets carrying a trailing Parked
// marker are not open — both rules live in lib/pending-work.js.
//
// Only the Backlog of a current plan is judged. A plan the registry or the
// constitution has moved past is stale (SYNC_GAP above) and is revalidated
// first: the pass that moved it may have answered the very item counted here,
// and only the revalidation can record that disposition. Halting on it would
// send the person back to the specification pass that just ran.
//
// A pending replan directive says the same: the revalidation it names is the
// recorded next step, and it may park or close the item counted here.
const planIsCurrent = !pending?.syncGap && !pending?.rulesGap && !pending?.replanDirective;
if (pending?.planComplete && planIsCurrent && pending.openBacklogItems.length > 0) {
    const workspaceName = normalizePath(designDir).split('/').pop();
    warn(
        'DESIGN_DEBT_PENDING',
        `Plan complete with no active phase, but ## Backlog holds ${pending.openBacklogItems.length} open item(s) needing design input.`,
        `/magicspec spec ${workspaceName}`,
    );
}

// ═══════════════════════════════════════════════════════════════════════════
// FILE-HEADER PARITY (Spec Drift Detection)
// ═══════════════════════════════════════════════════════════════════════════

if (verifyHeaders && indexExists) {
    // SH-1: iterate the stripped copy — same reasoning as the Layer Integrity scan above.
    const lines = indexContentForMatch.split(/\r?\n/);
    for (const line of lines) {
        const specMatch = line.match(new RegExp(SPEC_FILENAME_SRC));
        if (!specMatch) continue;

        const specFile = specMatch[1];
        const specPath = path.join(designDir, 'specifications', specFile);
        if (!fs.existsSync(specPath)) continue; // GHOST_REGISTRY handles missing files

        // Extract INDEX.md values from table row: | [Name](path) | Status | Layer | Version |
        const parts = line.split('|').map((s) => s.trim());
        if (parts.length < 5) continue;

        const indexStatus = parts[3];
        const indexVersion = parts[parts.length - 2]; // Version is second-to-last column

        // Read file header fields
        const specContent = fs.readFileSync(specPath, 'utf8');
        const fileVersionMatch = specContent.match(/^\*\*Version:\*\*\s+([0-9.]+)/m);
        const fileStatusMatch = specContent.match(/^\*\*Status:\*\*\s+(\w+)/m);

        // RE-1: the registry — not the file — decides whether a header must exist.
        // A valid INDEX value paired with a MISSING file header is drift, never a silent pass.

        // ── Version parity ──
        if (indexVersion && /^\d+\.\d+\.\d+$/.test(indexVersion)) {
            if (!fileVersionMatch) {
                warn(
                    'VERSION_DRIFT',
                    `'${specFile}' file header Version is MISSING but INDEX.md declares (${indexVersion}). Spec headers must mirror the registry.`,
                    `Run /magicspec spec to restore the header, then re-run /magicspec plan`,
                );
            } else if (fileVersionMatch[1] !== indexVersion) {
                warn(
                    'VERSION_DRIFT',
                    `'${specFile}' file header Version (${fileVersionMatch[1]}) ≠ INDEX.md (${indexVersion}). External edit without lifecycle protocol.`,
                    `Run /magicspec spec to reconcile, then re-run /magicspec plan`,
                );
            }
        }

        // ── Status parity ──
        if (
            indexStatus &&
            [
                'Draft',
                'RFC',
                'Stable',
                'Deprecated',
            ].includes(indexStatus)
        ) {
            if (!fileStatusMatch) {
                warn(
                    'STATUS_DRIFT',
                    `'${specFile}' file header Status is MISSING but INDEX.md declares (${indexStatus}). Spec headers must mirror the registry.`,
                    `Run /magicspec spec to restore the header, then re-run /magicspec plan`,
                );
            } else if (fileStatusMatch[1] !== indexStatus) {
                warn(
                    'STATUS_DRIFT',
                    `'${specFile}' file header Status (${fileStatusMatch[1]}) ≠ INDEX.md (${indexStatus}). External edit without lifecycle protocol.`,
                    `Run /magicspec spec to reconcile, then re-run /magicspec plan`,
                );
            }
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// HOST PROJECTIONS (copies of the rule; command entries left by an earlier install)
// ═══════════════════════════════════════════════════════════════════════════

// A projection that differs from the engine folder it was generated from says something
// the engine no longer says. The remedy is to write it again; nothing is changed here.
// A command entry is different: the engine registers none, so one left by an earlier
// installation is retired, and the same `init` removes it.
try {
    for (const item of require('./lib/hosts').findProjections(process.cwd())) {
        if (item.kind === 'command') {
            warn(
                'PROJECTION_RETIRED',
                `'${item.path}' is a command entry of an earlier installation; the engine registers none now.`,
                `${executorHint()} init --host=${item.host}`,
            );
        } else if (item.stale) {
            warn(
                'PROJECTION_STALE',
                `'${item.path}' differs from its source in ${ENGINE_REL}/.`,
                `${executorHint()} init --host=${item.host}`,
            );
        }
    }
} catch {
    // Projections are advisory: an unreadable one must not fail the pre-flight.
}

// ═══════════════════════════════════════════════════════════════════════════
// ROLE REGISTRY INTEGRITY
// ═══════════════════════════════════════════════════════════════════════════

const rolesDir = path.join(ENGINE, 'roles');
const templatesRoot = path.join(ENGINE, 'templates');
// Workflow bodies live in workflows/ and references/.
const bodyDirs = [
    path.join(ENGINE, 'workflows'),
    path.join(ENGINE, 'references'),
];
const roleRefPattern = /@role:([a-z][a-z0-9-]*)/g;

const roleRegistry = {
    total: 0,
    referenced: 0,
    dormant: 0,
    missing: [],
    dangling_handoffs: [],
    fragments_missing: [],
    fragments_unlisted: [],
};

/**
 * The fragments a card's `## Fragments` table names: each code span of a table
 * row that starts with the card's own folder name, as `{stem}/{file}`.
 *
 * @param {string} content The card's text.
 * @param {string} stem The card's file name without `.md`.
 * @returns {string[]} The named paths, relative to the roles folder, each once.
 */
function fragmentRows(content, stem) {
    const start = content.search(/^## Fragments[ \t]*$/m);
    if (start === -1) return [];
    const rest = content.slice(start).split(/\r?\n/).slice(1);
    const end = rest.findIndex((line) => /^#{1,2} /.test(line));
    const rows = (end === -1 ? rest : rest.slice(0, end)).filter((line) =>
        line.trimStart().startsWith('|'),
    );
    const named = new Set();
    for (const row of rows) {
        for (const match of row.matchAll(/`([^`]+)`/g)) {
            if (match[1].startsWith(`${stem}/`)) named.add(match[1]);
        }
    }
    return [
        ...named,
    ];
}

/**
 * Every file under a card's folder, as `{stem}/{relative path}` with forward slashes.
 *
 * @param {string} folder The absolute path of the folder.
 * @param {string} stem The card's file name without `.md`.
 * @returns {string[]} The files, relative to the roles folder.
 */
function listFolder(folder, stem) {
    const files = [];
    const walk = (dir, prefix) => {
        for (const entry of fs.readdirSync(dir, {
            withFileTypes: true,
        })) {
            const rel = `${prefix}/${entry.name}`;
            if (entry.isDirectory()) walk(path.join(dir, entry.name), rel);
            else files.push(rel);
        }
    };
    walk(folder, stem);
    return files;
}

if (fs.existsSync(rolesDir)) {
    const cards = {};
    const roleIds = new Set();

    fs.readdirSync(rolesDir)
        .filter((f) => f.endsWith('.md'))
        .forEach((cardFile) => {
            const content = fs.readFileSync(path.join(rolesDir, cardFile), 'utf8');
            const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
            if (!fmMatch) return;

            const fm = fmMatch[1];
            const idMatch = fm.match(/^id:\s*(\S+)/m);
            if (!idMatch) return;

            const id = idMatch[1];
            roleIds.add(id);
            cards[id] = {
                file: cardFile,
                content,
                handoffTargets: [
                    ...fm.matchAll(/^\s*-\s*to:\s*(\S+)/gm),
                ].map((m) => m[1]),
                triggerWorkflows: [
                    ...fm.matchAll(/^\s*-\s*workflow:\s*(\S+)/gm),
                ].map((m) => m[1]),
            };
        });

    roleRegistry.total = roleIds.size;

    const referencedIds = new Set();
    const scanRoots = [
        ...bodyDirs,
        templatesRoot,
    ].filter((d) => fs.existsSync(d));

    for (const root of scanRoots) {
        fs.readdirSync(root)
            .filter((f) => f.endsWith('.md'))
            .forEach((file) => {
                const content = fs.readFileSync(path.join(root, file), 'utf8');
                for (const match of content.matchAll(roleRefPattern)) {
                    const refId = match[1];
                    referencedIds.add(refId);
                    if (!roleIds.has(refId)) {
                        const rel = normalizePath(
                            path.relative(process.cwd(), path.join(root, file)),
                        );
                        warn(
                            'ROLE_MISSING',
                            `'${rel}' references @role:${refId} but card is not in ${ENGINE_REL}/roles/.`,
                            'Create role card or correct reference',
                        );
                        if (
                            !roleRegistry.missing.some((m) => m.location === rel && m.id === refId)
                        ) {
                            roleRegistry.missing.push({
                                location: rel,
                                id: refId,
                            });
                        }
                    }
                }
            });
    }

    roleRegistry.referenced = referencedIds.size;

    for (const id of roleIds) {
        if (!referencedIds.has(id)) {
            warn(
                'ROLE_DORMANT',
                `Role card '${id}' exists but no workflow or template references @role:${id}.`,
                'Remove card or add workflow trigger reference',
            );
            roleRegistry.dormant++;
        }
    }

    for (const [id, info] of Object.entries(cards)) {
        for (const target of info.handoffTargets) {
            if (!roleIds.has(target)) {
                warn(
                    'ROLE_HANDOFF_DANGLING',
                    `Role '${id}' declares handoff to '${target}' but target card is missing.`,
                    'Create target role card or fix handoff reference',
                );
                roleRegistry.dangling_handoffs.push({
                    from: id,
                    to: target,
                });
            }
        }
        for (const wf of info.triggerWorkflows) {
            if (!bodyDirs.some((d) => fs.existsSync(path.join(d, wf)))) {
                warn(
                    'ROLE_TRIGGER_UNRESOLVED',
                    `Role '${id}' triggers on workflow '${wf}' which does not exist in ${ENGINE_REL}/.`,
                    'Create workflow or fix trigger',
                );
            }
        }
    }

    // A card whose lenses never meet keeps them in a folder of its name: its
    // `## Fragments` table names each fragment as `{id}/{file}` in a code span.
    // A named fragment that is absent, or a file of the folder no row names
    // (a program among them), is reported; neither fails the check.
    for (const [id, info] of Object.entries(cards)) {
        const stem = info.file.replace(/\.md$/, '');
        const folder = path.join(rolesDir, stem);
        const hasFolder = fs.existsSync(folder) && fs.statSync(folder).isDirectory();
        const named = fragmentRows(info.content, stem);
        if (!hasFolder && named.length === 0) continue;
        for (const rel of named) {
            if (!fs.existsSync(path.join(rolesDir, rel))) {
                warn(
                    'ROLE_FRAGMENT_MISSING',
                    `Role '${id}' names the fragment '${rel}' in its Fragments table but ${ENGINE_REL}/roles/${rel} does not exist.`,
                    'Create the fragment or remove its row',
                );
                roleRegistry.fragments_missing.push({
                    card: id,
                    fragment: rel,
                });
            }
        }
        if (!hasFolder) continue;
        for (const rel of listFolder(folder, stem)) {
            if (!named.includes(rel)) {
                warn(
                    'ROLE_FRAGMENT_UNLISTED',
                    `'${ENGINE_REL}/roles/${rel}' lies in the folder of role '${id}' but no row of its Fragments table names it.`,
                    'Name the fragment in the table or remove the file',
                );
                roleRegistry.fragments_unlisted.push({
                    card: id,
                    file: rel,
                });
            }
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// CONFIG DRIFT DETECTION (Kernel Safety)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Check if RULES.md files have uncommitted changes (manual edits outside workflow).
 * Uses git diff when available; skips silently if git is not installed or not a repo.
 */
function checkConfigDrift() {
    try {
        // Verify git is available and we're in a repo
        execSync('git rev-parse --is-inside-work-tree', {
            stdio: 'pipe',
        });
    } catch {
        return; // No git or not a repo — skip silently
    }

    // The global constitution is always monitored; a workspace RULES.md (C22) is monitored
    // in addition — it never stands in for the global one.
    const rulesToCheck = [
        path.join(STATE_DIR_NAME, 'RULES.md'),
    ];

    if (designDir !== STATE_DIR_NAME && !inSet) {
        const wsRulesPath = path.join(designDir, 'RULES.md');
        if (fs.existsSync(wsRulesPath)) rulesToCheck.push(wsRulesPath);
    }

    for (const rPath of rulesToCheck) {
        // On a document set a global constitution that is gone was moved to the archive by the move
        // to the set: that is not an edit made outside the workflows.
        if (inSet && !fs.existsSync(rPath)) continue;
        const posixPath = normalizePath(rPath);
        try {
            const diff = execFileSync(
                'git',
                [
                    'diff',
                    'HEAD',
                    '--',
                    posixPath,
                ],
                {
                    encoding: 'utf8',
                    stdio: [
                        'pipe',
                        'pipe',
                        'pipe',
                    ],
                },
            );
            if (diff.trim().length > 0) {
                warn(
                    'CONFIG_DRIFT',
                    `'${posixPath}' has uncommitted changes (modified outside workflow).`,
                    `Review changes: git diff HEAD -- ${posixPath}`,
                );
            }
        } catch {
            // git diff failed for this path — skip silently
        }
    }
}

checkConfigDrift();

// ═══════════════════════════════════════════════════════════════════════════
// STATE FOLDER LAYOUT (Names the Engine Keeps Apart)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Reports a registered workspace whose name a file system reserves for a device (what is written
 * under it is lost, and `git add` of the state folder fails), and a folder that the state folder
 * still holds under the name an earlier engine gave it.
 */
function checkStateLayout() {
    let registered = [];
    try {
        registered = registeredWorkspaceNames(
            JSON.parse(fs.readFileSync(path.join(STATE_DIR_NAME, 'workspace.json'), 'utf8')),
        );
    } catch {
        return; // a registry that cannot be read is reported by the runner
    }
    for (const name of registered) {
        if (workspaceNameProblem(name) === null) continue;
        warn(
            'WORKSPACE_NAME_RESERVED',
            `Workspace '${name}' is registered under a name that a file system reserves for a device, so what is written under it is lost.`,
            `Rename the folder ${STATE_DIR_NAME}/${name}/ and its entry in ${STATE_DIR_NAME}/workspace.json to another name`,
        );
    }
    for (const { from, to, both } of earlierFolders(STATE_DIR_NAME, registered)) {
        warn(
            'LAYOUT_EARLIER',
            both
                ? `'${STATE_DIR_NAME}/${from}/' is held beside '${STATE_DIR_NAME}/${to}/', the name the engine gives that folder now.`
                : `'${STATE_DIR_NAME}/${from}/' is held under the name an earlier engine gave it; the engine now uses '${STATE_DIR_NAME}/${to}/'.`,
            `${executorHint()} sync layout`,
        );
    }
}

checkStateLayout();

// ═══════════════════════════════════════════════════════════════════════════
// 4.0 DOCUMENT SET (the checker in place of the registry)
// ═══════════════════════════════════════════════════════════════════════════

// A workspace in the 4.0 format has no registry, constitution, plan or ledger to require: its
// rules are the set's own `rules.md`, which the checker reads. The findings that compare those
// files (and the artifacts they require) do not apply, and the checker's findings take their
// place, one DOC_SET warning each.
const REGISTRY_FINDINGS = new Set([
    'SPEC_STATUS',
    'ORPHANED_SPEC',
    'SYNC_GAP',
    'VERSION_DRIFT',
    'STATUS_DRIFT',
    'DESIGN_DEBT_PENDING',
    'GHOST_REGISTRY',
    'REGISTRY_MISMATCH',
    'NAMING_VIOLATION',
]);
/**
 * The artifacts a document set is made of, in place of the registry, plan and ledger of the earlier
 * layout: the product, the rules, the plan, the live state and the component files.
 *
 * @param {string} dir - The workspace folder.
 * @returns {Record<string, unknown>} The same shape as the earlier layout's artifacts block.
 */
function setArtifactsOf(dir) {
    const entry = (rel) => ({
        exists: fs.existsSync(path.join(dir, rel)),
        path: normalizePath(path.join(dir, rel)),
    });
    let components = 0;
    try {
        components = fs.readdirSync(path.join(dir, 'spec')).filter((n) => n.endsWith('.md')).length;
    } catch {
        // no spec/ folder yet: no component files
    }
    return {
        'product.md': entry('product.md'),
        'rules.md': entry('rules.md'),
        'plan.md': entry('plan.md'),
        'memory/state.md': entry('memory/state.md'),
        specs: {
            count: components,
        },
    };
}

let docSet = null;
let setArtifacts = null;
try {
    const { locateSet, loadDocSet, checkDocSet } = require('./check-docs');
    const { ownerOf } = require('./lib/doc-set-sync');
    const where = locateSet();
    if (where.isSet && where.dir) {
        const result = checkDocSet(loadDocSet(where.dir));
        docSet = {
            workspace: where.name,
            addresses: result.addresses,
            tasks: result.tasks,
            findings: result.findings.length,
        };
        for (let i = missing.length - 1; i >= 0; i--) {
            if (/^(INDEX|RULES|PLAN|TASKS)\.md$|^Stable specs/.test(missing[i]))
                missing.splice(i, 1);
        }
        for (let i = warnings.length - 1; i >= 0; i--) {
            if (REGISTRY_FINDINGS.has(warnings[i].type)) warnings.splice(i, 1);
        }
        setArtifacts = setArtifactsOf(where.dir);
        for (const finding of result.findings)
            warn('DOC_SET', finding, `/magicspec ${ownerOf(finding)} ${where.name}`);
    }
} catch {
    // A set the checker cannot read is reported by check-docs itself; the pre-flight goes on.
}

const integrity_ok = !warnings.some(
    (w) =>
        w.type === 'ENGINE_INTEGRITY' ||
        w.type === 'GHOST_REGISTRY' ||
        w.type === 'VERSION_DRIFT' ||
        w.type === 'STATUS_DRIFT' ||
        w.type === 'ROLE_MISSING' ||
        w.type === 'ROLE_HANDOFF_DANGLING',
);
const ok = missing.length === 0 && integrity_ok;

// ═══════════════════════════════════════════════════════════════════════════
// EXECUTION & OUTPUT
// ═══════════════════════════════════════════════════════════════════════════

if (jsonOutput) {
    const date = new Date().toISOString().split('T')[0];
    const output = {
        ok,
        checked_at: date,
        design_dir: designDir,
        artifacts: setArtifacts ?? {
            'INDEX.md': {
                exists: indexExists,
                path: normalizePath(indexPath),
            },
            'RULES.md': {
                exists: rulesExists,
                path: normalizePath(rulesPath),
            },
            'PLAN.md': {
                exists: planExists,
                path: normalizePath(planPath),
            },
            'TASKS.md': {
                exists: tasksExists,
                path: normalizePath(tasksPath),
            },
            specs: {
                count: specCount,
                stable: stableCount,
                draft: draftCount,
            },
        },
        role_registry: roleRegistry,
        ...(docSet
            ? {
                  doc_set: docSet,
              }
            : {}),
        missing_required: missing,
        warnings,
    };
    console.log(JSON.stringify(output, null, 2));
    process.exit(0);
} else {
    if (ok) {
        // A pre-flight that finds nothing wrong still says so: silence is also what a script
        // that failed to run looks like.
        console.log(
            (setArtifacts
                ? `Pre-flight: ok — ${setArtifacts.specs.count} component file(s)`
                : `Pre-flight: ok — ${specCount} specification(s), ${stableCount} Stable`) +
                (warnings.length > 0 ? `; ${warnings.length} advisory finding(s):` : '.'),
        );
        for (const w of warnings) {
            console.log(`[${w.type}] ${w.message}${w.fix ? ` 💡 Fix: ${w.fix}` : ''}`);
        }
        process.exit(0);
    } else {
        let errorMsg = `Missing required artifacts: ${missing.join(', ')}`;
        if (missing.includes('INDEX.md') && missing.includes('RULES.md')) {
            errorMsg += `. 💡 SDD structure missing. Any /magicspec <command> workflow sets it up automatically (Auto-Init), or run: ${executorHint()} init`;
        }
        // For non-JSON mode, also print warnings as plain strings for backward compatibility
        for (const w of warnings) {
            const fixHint = w.fix ? ` 💡 Fix: ${w.fix}` : '';
            console.error(`[${w.type}] ${w.message}${fixHint}`);
        }
        if (missing.length > 0) {
            console.error(errorMsg);
        }
        process.exit(1);
    }
}
