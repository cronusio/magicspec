#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('check-prerequisites', module);

const fs = require('fs');
const path = require('path');
const {
    normalizePath,
    resolveProjectRoot,
    engineRoot,
    engineRel,
    executorHint,
    registeredWorkspaceNames,
    workspaceNameProblem,
    STATE_DIR_NAME,
} = require('./utils');
const diagnostics = require('./lib/diagnostics');
const { compareWithManifest, remedies } = require('./lib/engine-integrity');
const { isRegisteredWorkspace, notSetLine } = require('./lib/doc-set-state');
const { readSettings, shownFile } = require('./lib/settings');
const { namedFiles, checkName } = require('./lib/role-tables');

// Every path below is relative to the project root: run from there whatever directory the caller is in.
process.chdir(resolveProjectRoot());

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION & ARGUMENTS
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const jsonOutput = args.includes('--json');
const reqPlan = args.includes('--require-plan');
const reqTasks = args.includes('--require-tasks');
const reqSpecs = args.includes('--require-specs');

const missing = [];
const warnings = [];

// The exact flag vector that reproduces this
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
];

// ───────────────────────────────────────────────────────────────────────────
// Helpers
// ───────────────────────────────────────────────────────────────────────────

/**
 * Push a structured warning object.
 * @param {string} type - Warning category (e.g., 'ENGINE_INTEGRITY', 'DOC_SET').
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
    // site already produced the shape of a finding before the sink existed.
    const finding = {
        severity: 'warning',
        source: 'check-prerequisites',
        code: type,
        message,
    };
    if (fix) finding.remedy = fix;
    // The recheck reference. MAGIC_WORKSPACE_DIR is re-read here rather than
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
const { canRunC14, c14Fix: C14_FIX, restoreHint } = remedies();
const RESTORE_HINT = ` ${restoreHint}`;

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

try {
    const engine = compareWithManifest();
    if (engine.manifestMissing)
        warn(
            'ENGINE_INTEGRITY',
            `'${ENGINE_REL}/.checksums' is missing.${canRunC14 ? '' : RESTORE_HINT}`,
            canRunC14 ? C14_FIX : null,
        );
    for (const { file, delta, unreadable } of engine.modified) {
        warn(
            'ENGINE_INTEGRITY',
            `'${ENGINE_REL}/${file}' ${unreadable ? `cannot be read (${unreadable}).` : `has been modified locally${integrityDetail(delta)}`}${canRunC14 ? '' : RESTORE_HINT}`,
            canRunC14 ? C14_FIX : null,
        );
    }
    for (const [files, what] of [
        [
            engine.missing,
            'is missing locally',
        ],
        [
            engine.added,
            'was added locally: the release has no such file',
        ],
    ]) {
        for (const file of files)
            warn(
                'ENGINE_INTEGRITY',
                `'${ENGINE_REL}/${file}' ${what}.${canRunC14 ? '' : RESTORE_HINT}`,
                canRunC14 ? C14_FIX : null,
            );
    }
    if (engine.endingsOnly.length > 0) {
        const styles = [
            ...new Set(engine.endingsOnly.map((f) => f.found)),
        ].join('/');
        warn(
            'ENGINE_LINE_ENDINGS',
            `${engine.endingsOnly.length} file(s) of ${ENGINE_REL}/ differ from the release only in line endings (found ${styles}); they are treated as unchanged.`,
            `Add \`/${ENGINE_REL}/** -text\` to .gitattributes so a checkout keeps the release bytes.`,
        );
    }
} catch {
    // Ignore parse errors
}

// ═══════════════════════════════════════════════════════════════════════════
// HOST PROJECTIONS (copies of the rule)
// ═══════════════════════════════════════════════════════════════════════════

// A projection that differs from the engine folder it was generated from says something
// the engine no longer says. The remedy is to write it again; nothing is changed here.
try {
    for (const item of require('./lib/hosts').findProjections(process.cwd())) {
        if (item.stale) {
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
    checks_missing: [],
    checks_unlisted: [],
};

/**
 * Every file under a card's folder, as `{stem}/{relative path}` with forward slashes; none when
 * the card has no folder.
 *
 * @param {string} folder The absolute path of the folder.
 * @param {string} stem The card's file name without `.md`.
 * @returns {string[]} The files, relative to the roles folder.
 */
function listFolder(folder, stem) {
    if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) return [];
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

/**
 * Compares the folder of a card with the tables that name its files: a file under `checks/` with
 * the `## Checks` table, every other with the `## Fragments` table.
 *
 * @param {string} id The card's identifier.
 * @param {string} stem The card's file name without `.md`.
 * @param {string} content The card's text.
 * @returns {void}
 */
function checkCardFolder(id, stem, content) {
    const named = namedFiles(content, stem);
    const held = listFolder(path.join(rolesDir, stem), stem);
    const isCheck = (rel) => rel.startsWith(`${stem}/checks/`);

    for (const rel of named.fragments.filter((name) => !held.includes(name))) {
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
    for (const rel of named.checks) {
        const startable = checkName(rel, stem) !== null;
        if (startable && held.includes(rel)) continue;
        warn(
            'ROLE_CHECK_MISSING',
            startable
                ? `Role '${id}' names the check '${rel}' in its Checks table but ${ENGINE_REL}/roles/${rel} does not exist.`
                : `Role '${id}' names '${rel}' in its Checks table, which is not of the form ${stem}/checks/{name}.cjs, so nothing starts it.`,
            'Create the check or correct its row',
        );
        roleRegistry.checks_missing.push({
            card: id,
            check: rel,
        });
    }
    for (const rel of held.filter((name) => !isCheck(name) && !named.fragments.includes(name))) {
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
    for (const rel of held.filter((name) => isCheck(name) && !named.checks.includes(name))) {
        warn(
            'ROLE_CHECK_UNLISTED',
            `'${ENGINE_REL}/roles/${rel}' lies among the checks of role '${id}' but no row of its Checks table names it.`,
            'Name the check in the table or remove the file',
        );
        roleRegistry.checks_unlisted.push({
            card: id,
            file: rel,
        });
    }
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

    // A card keeps in a folder of its name the lenses that never meet and the programs that
    // compute what a gate rests on; its tables name each file in a code span. A named file that
    // is absent, or a file no row names, is reported; neither fails the check.
    for (const [id, info] of Object.entries(cards)) {
        checkCardFolder(id, info.file.replace(/\.md$/, ''), info.content);
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// STATE FOLDER LAYOUT (Names the Engine Keeps Apart)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Reports a registered workspace whose name a file system reserves for a device: what is written
 * under it is lost, and `git add` of the state folder fails.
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
}

checkStateLayout();

// ═══════════════════════════════════════════════════════════════════════════
// SETTINGS (The One File of Settings)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Reports a settings file that cannot be read, a key the engine does not know and a value of the
 * wrong kind.
 */
function checkSettings() {
    const root = resolveProjectRoot();
    const held = readSettings(root);
    const file = shownFile(root);
    if (held.broken)
        warn(
            'SETTINGS_KIND',
            `'${file}' is not a JSON object, so every setting takes its default.`,
            `Correct ${file}`,
        );
    for (const key of held.unknown)
        warn(
            'SETTINGS_UNKNOWN',
            `'${file}' holds '${key}', which is not a setting the engine knows.`,
            `${executorHint()} settings`,
        );
    for (const { key, expected } of held.invalid)
        warn(
            'SETTINGS_KIND',
            `Setting '${key}' takes ${expected}; the default stands.`,
            `Correct '${key}' in ${file}`,
        );
}

checkSettings();

// ═══════════════════════════════════════════════════════════════════════════
// THE WORKSPACE (the document set)
// ═══════════════════════════════════════════════════════════════════════════

const designDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;

/**
 * @param {string} dir - A folder.
 * @returns {string[]} The `.md` files in it, none when it is not there.
 */
function markdownFiles(dir) {
    try {
        return fs.readdirSync(dir).filter((name) => name.endsWith('.md'));
    } catch {
        return [];
    }
}

/**
 * The artifacts a document set is made of: the product, the rules, the plan, the live state and
 * the component files.
 *
 * @param {string} dir - The workspace folder.
 * @returns {Record<string, unknown>}
 */
function artifactsOf(dir) {
    const entry = (rel) => ({
        exists: fs.existsSync(path.join(dir, rel)),
        path: normalizePath(path.join(dir, rel)),
    });
    return {
        'product.md': entry('product.md'),
        'rules.md': entry('rules.md'),
        'plan.md': entry('plan.md'),
        'memory/state.md': entry('memory/state.md'),
        specs: {
            count: markdownFiles(path.join(dir, 'spec')).length,
        },
    };
}

/**
 * Records what a workflow asked for and the set does not hold.
 *
 * @param {string} dir - The workspace folder.
 * @param {number | null} tasks - The tasks the checker read, null when it could not read the set.
 */
function requireArtifacts(dir, tasks) {
    if (reqPlan && !fs.existsSync(path.join(dir, 'plan.md'))) missing.push('plan.md');
    if (reqTasks && tasks === 0) missing.push('task files');
    if (reqSpecs && markdownFiles(path.join(dir, 'spec')).length === 0)
        missing.push('component files');
}

let docSet = null;
let artifacts = {};
const registryFile = path.join(STATE_DIR_NAME, 'workspace.json');
const workspaceName = path.basename(designDir);

if (!fs.existsSync(registryFile)) {
    missing.push(registryFile.split(path.sep).join('/'));
} else if (designDir !== STATE_DIR_NAME && fs.existsSync(designDir)) {
    if (!isRegisteredWorkspace(designDir)) {
        missing.push(notSetLine('check-prerequisites', workspaceName));
    } else {
        artifacts = artifactsOf(designDir);
        let tasks = null;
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
                tasks = result.tasks;
                for (const finding of result.findings)
                    warn('DOC_SET', finding, `/magicspec ${ownerOf(finding)} ${where.name}`);
            }
        } catch {
            // A set the checker cannot read is reported by check-docs itself; the pre-flight goes on.
        }
        requireArtifacts(designDir, tasks);
    }
}

const integrity_ok = !warnings.some(
    (w) =>
        w.type === 'ENGINE_INTEGRITY' ||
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
        artifacts,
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
            `Pre-flight: ok — ${artifacts.specs?.count ?? 0} component file(s)` +
                (warnings.length > 0 ? `; ${warnings.length} advisory finding(s):` : '.'),
        );
        for (const w of warnings) {
            console.log(`[${w.type}] ${w.message}${w.fix ? ` 💡 Fix: ${w.fix}` : ''}`);
        }
        process.exit(0);
    } else {
        let errorMsg = `Missing required artifacts: ${missing.join(', ')}`;
        if (missing.includes(`${STATE_DIR_NAME}/workspace.json`)) {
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
