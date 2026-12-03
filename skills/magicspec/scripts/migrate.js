#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('migrate', module);

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const {
    resolveProjectRoot,
    STATE_DIR_NAME,
    LEGACY_STATE_DIR_NAME,
    normalizePath,
    hashFileSafe,
    executorHint,
    parseFlags,
} = require('./utils');
const hosts = require('./lib/hosts');
const { writeReadme, readmeLine } = require('./lib/state-readme');
const sweep = require('./lib/vocabulary-sweep');

// ═══════════════════════════════════════════════════════════════════════════
// MIGRATION FROM THE 2.x LAYOUT
// ═══════════════════════════════════════════════════════════════════════════
//
// A project on 2.x has the engine in `.magic/`, command wrappers in `workflows/`,
// `skills/magic-*` and `rules/magic.md` (and copies of them under the host folders),
// and its state in the earlier state folder. This subcommand takes it to the layout
// of the skill folder it runs from. It reads the filesystem and never a log, so it
// can be run again after any interruption, and it removes the old engine last, after
// the new one is installed and verified, so the project is never left with neither.
//
//   node <skill folder>/scripts/executor.js migrate              (the plan; nothing changes)
//   node <skill folder>/scripts/executor.js migrate --apply      (do it)
//   node <skill folder>/scripts/executor.js migrate --apply --host=claude,codex
//
// `--to 4` is the other move this subcommand makes, one 3.x workspace to the document set; it
// lives in `lib/migrate-to-4.js` and nothing below it applies.

/** The engine folder of the 2.x layout. */
const OLD_ENGINE_DIR = '.magic';

/** The commands the 2.x layout shipped wrappers for. */
const OLD_COMMANDS = [
    'analyze',
    'graph',
    'rule',
    'run',
    'spec',
    'status',
    'task',
];

/** Folders (relative to the project) in which 2.x wrappers and copies of them were placed. */
const WRAPPER_BASES = [
    '',
    '.agents',
    '.claude',
    '.codex',
    '.qwen',
    '.gemini',
    '.cursor',
    '.kilocode',
    '.lingma',
];

/** Names the command folders carried in the hosts of the 2.x layout. */
const COMMAND_FOLDERS = [
    'workflows',
    'commands',
    'prompts',
];

/** Host folder (relative to the project) → host name of the host table. */
const HOST_FOLDERS = {
    '.claude': 'claude',
    '.agents': 'codex',
    '.codex': 'codex',
    '.qwen': 'qwen',
};

const STEPS = [
    'detect the layout',
    'plan',
    'verify the old engine against its manifest',
    'back up the files to be removed',
    'install the projections and the hook',
    'rename the state folder',
    'rewrite the earlier vocabulary',
    'remove the old engine',
    'verify the result',
];

// ───────────────────────────────────────────────────────────────────────────
// Detection
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} p - Path to probe.
 * @returns {boolean} True when it exists.
 */
const exists = (p) => fs.existsSync(p);

/**
 * Reads what the project looks like: which engine and state folders exist and which
 * files of the 2.x layout are present. Pure filesystem; no side effects.
 *
 * @param {string} root - Project root.
 * @returns {{
 *   version: string|null, oldEngine: boolean, oldState: boolean, newState: boolean,
 *   manifest: Object<string,string>|null, manifestFiles: string[], wrappers: string[], hostNames: string[]
 * }}
 */
function detect(root) {
    const engineDir = path.join(root, OLD_ENGINE_DIR);
    const oldEngine = exists(path.join(engineDir, '.version'));
    const version = oldEngine
        ? fs.readFileSync(path.join(engineDir, '.version'), 'utf8').trim()
        : null;
    const manifest = readOldManifest(engineDir, oldEngine);

    const legacyState = path.join(root, LEGACY_STATE_DIR_NAME);
    const oldState =
        exists(path.join(legacyState, 'workspace.json')) ||
        exists(path.join(legacyState, 'INDEX.md'));

    return {
        version,
        oldEngine,
        oldState,
        newState: exists(path.join(root, STATE_DIR_NAME)),
        manifest,
        manifestFiles: manifestFiles(engineDir, manifest),
        wrappers: detectWrappers(root),
        hostNames: detectHosts(root),
    };
}

/**
 * @param {string} engineDir - The old engine folder.
 * @param {boolean} oldEngine - Whether the old engine version file exists.
 * @returns {Object<string, string>|null} Parsed manifest, or null when absent or unreadable.
 */
function readOldManifest(engineDir, oldEngine) {
    const file = path.join(engineDir, '.checksums');
    if (!oldEngine || !exists(file)) return null;
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        return null;
    }
}

/**
 * @param {string} engineDir
 * @param {Object<string, string>|null} manifest
 * @returns {string[]} Existing manifest entries that resolve inside the old engine folder.
 */
function manifestFiles(engineDir, manifest) {
    if (!manifest) return [];
    return Object.keys(manifest).filter(
        (rel) => isInside(engineDir, rel) && exists(path.join(engineDir, rel)),
    );
}

/**
 * @param {string} root
 * @returns {string[]} Project-relative wrappers from the earlier layout.
 */
function detectWrappers(root) {
    return WRAPPER_BASES.flatMap((base) => [
        ...detectCommandWrappers(root, base),
        ...detectSkillWrappers(root, base),
        ...detectRuleWrapper(root, base),
    ]);
}

/**
 * @param {string} root
 * @param {string} base
 * @returns {string[]}
 */
function detectCommandWrappers(root, base) {
    const wrappers = [];
    for (const folder of COMMAND_FOLDERS) {
        for (const command of OLD_COMMANDS) {
            const rel = normalizePath(path.join(base, folder, `magic.${command}.md`));
            if (isInside(root, rel)) wrappers.push(rel);
        }
    }
    return wrappers;
}

/**
 * @param {string} root
 * @param {string} base
 * @returns {string[]}
 */
function detectSkillWrappers(root, base) {
    const wrappers = [];
    for (const command of OLD_COMMANDS) {
        const rel = normalizePath(path.join(base, 'skills', `magic-${command}`, 'SKILL.md'));
        if (isInside(root, rel)) wrappers.push(rel);
    }
    return wrappers;
}

/**
 * @param {string} root
 * @param {string} base
 * @returns {string[]}
 */
function detectRuleWrapper(root, base) {
    const rel = normalizePath(path.join(base, 'rules', 'magic.md'));
    return isInside(root, rel)
        ? [
              rel,
          ]
        : [];
}

/**
 * @param {string} root
 * @returns {string[]} Distinct host names with folders in the project.
 */
function detectHosts(root) {
    return [
        ...new Set(
            Object.entries(HOST_FOLDERS)
                .filter(([folder]) => exists(path.join(root, folder)))
                .map(([, name]) => name),
        ),
    ];
}

// ───────────────────────────────────────────────────────────────────────────
// Steps
// ───────────────────────────────────────────────────────────────────────────

/**
 * The old manifest is a file of the project being migrated, so its keys are data: a key
 * that leaves the folder it is listed under must never reach a hash or a removal.
 *
 * @param {string} base - Absolute folder the path must stay inside.
 * @param {string} rel - Path relative to `base`.
 * @returns {boolean} True when `rel` names an existing file that, links followed, sits strictly inside `base`.
 */
function isInside(base, rel) {
    if (typeof rel !== 'string' || rel.includes('\0') || path.isAbsolute(rel)) return false;
    const within = (from, to) => {
        const inner = path.relative(from, to);
        return inner !== '' && !inner.startsWith('..') && !path.isAbsolute(inner);
    };
    if (!within(base, path.resolve(base, rel))) return false;
    try {
        // A link inside the folder can lead out of it: the real place is what counts.
        return within(
            fs.realpathSync.native(base),
            fs.realpathSync.native(path.resolve(base, rel)),
        );
    } catch {
        return false;
    }
}

/**
 * Compares each file the old manifest names with the manifest. A file that differs
 * is the user's change and is kept.
 *
 * @param {string} root - Project root.
 * @param {ReturnType<typeof detect>} state - Detection result.
 * @returns {{removable: string[], modified: string[]}} Project-relative paths.
 */
function classify(root, state) {
    const removable = [];
    const modified = [];
    for (const rel of state.manifestFiles) {
        const full = path.join(root, OLD_ENGINE_DIR, rel);
        const expected = state.manifest[rel];
        if (hashFileSafe(full) === expected)
            removable.push(normalizePath(path.join(OLD_ENGINE_DIR, rel)));
        else modified.push(normalizePath(path.join(OLD_ENGINE_DIR, rel)));
    }
    return {
        removable,
        modified,
    };
}

/**
 * @param {string} root - Project root.
 * @returns {string} Absolute path of today's backup folder.
 */
function backupDir(root) {
    return path.join(root, `magicspec-migration-backup-${new Date().toISOString().slice(0, 10)}`);
}

/**
 * Copies files into the backup folder, keeping their project-relative paths.
 *
 * @param {string} root - Project root.
 * @param {string[]} rels - Project-relative files.
 * @returns {number} How many were copied.
 */
function backUp(root, rels) {
    const dest = backupDir(root);
    let n = 0;
    for (const rel of rels) {
        const from = path.join(root, rel);
        if (!exists(from)) continue;
        const to = path.join(dest, rel);
        fs.mkdirSync(path.dirname(to), {
            recursive: true,
        });
        fs.copyFileSync(from, to);
        n++;
    }
    return n;
}

/**
 * Rewrites the entries of `workspace.json` that equal the old state folder name.
 *
 * @param {string} root - Project root.
 * @returns {boolean} True when the file changed.
 */
function rewriteWorkspaceJson(root) {
    const file = path.join(root, STATE_DIR_NAME, 'workspace.json');
    if (!exists(file)) return false;
    const text = fs.readFileSync(file, 'utf8');
    const next = text
        .split(`"${LEGACY_STATE_DIR_NAME}"`)
        .join(`"${STATE_DIR_NAME}"`)
        .split(`"${LEGACY_STATE_DIR_NAME}/`)
        .join(`"${STATE_DIR_NAME}/`);
    if (next === text) return false;
    fs.writeFileSync(file, next);
    return true;
}

/**
 * Removes a file and then any parent folder it leaves empty, up to (not including) the root.
 *
 * @param {string} root - Project root.
 * @param {string} rel - Project-relative file.
 */
function removeFile(root, rel) {
    const full = path.join(root, rel);
    if (exists(full)) fs.rmSync(full);
    let dir = path.dirname(full);
    while (dir.startsWith(root) && dir !== root) {
        try {
            if (fs.readdirSync(dir).length > 0) break;
            fs.rmdirSync(dir);
        } catch {
            break;
        }
        dir = path.dirname(dir);
    }
}

/**
 * Runs one engine subcommand of this folder in the project and returns its stdout.
 *
 * @param {string} root - Project root.
 * @param {string} script - Subcommand name.
 * @param {string[]} args - Its arguments.
 * @returns {{ok: boolean, out: string}} Whether it exited 0, and its output.
 */
function runEngine(root, script, args = []) {
    try {
        const out = execFileSync(
            process.execPath,
            [
                path.join(__dirname, 'executor.js'),
                script,
                ...args,
            ],
            {
                cwd: root,
                encoding: 'utf8',
                stdio: [
                    'ignore',
                    'pipe',
                    'pipe',
                ],
            },
        );
        return {
            ok: true,
            out,
        };
    } catch (err) {
        return {
            ok: false,
            out: `${err.stdout || ''}${err.stderr || ''}`,
        };
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Vocabulary sweep
// ───────────────────────────────────────────────────────────────────────────

/**
 * Rewrites the earlier command and folder names in the migrated state folder, backs up
 * every file it changes first, and says what it did and what it left to the project.
 *
 * @param {string} root - Project root.
 * @param {string[]} removing - Project-relative files the migration removes after this step.
 * @returns {void}
 */
function reportSweep(root, removing) {
    const plan = sweep.planSweep(root, path.join(root, STATE_DIR_NAME), {
        exclude: removing,
    });
    if (plan.edits.length > 0) {
        backUp(
            root,
            plan.edits.map((e) => e.rel),
        );
        sweep.applySweep(plan);
        reportSweepEdits(root, plan.edits);
    }
    reportUnrewrittenSweep(plan.unrewritten);
    reportOnlySweep(plan.reportOnly);
    reportProductSweep(plan.product);
}

/**
 * @param {string} root
 * @param {Array<{rel: string, replacements: number, bump: {from: string, to: string}|null}>} edits
 * @returns {void}
 */
function reportSweepEdits(root, edits) {
    console.log(`Rewrote the earlier command and folder names in ${edits.length} SDD artifact(s):`);
    for (const edit of edits) {
        const detail = [
            edit.replacements > 0 ? `${edit.replacements} replacement(s)` : null,
            edit.bump ? `${edit.bump.from} -> ${edit.bump.to}` : null,
        ].filter(Boolean);
        console.log(`  - ${edit.rel}${detail.length ? ` (${detail.join(', ')})` : ''}`);
    }
    console.log(
        `  (Revert: git restore ${STATE_DIR_NAME}, or copy the files back from ${path.basename(backupDir(root))}/)`,
    );
}

/**
 * @param {Array<{rel: string, reason: string}>} items
 * @returns {void}
 */
function reportUnrewrittenSweep(items) {
    for (const item of items) console.log(`Not rewritten: ${item.rel} (${item.reason})`);
}

/**
 * @param {string[]} files
 * @returns {void}
 */
function reportOnlySweep(files) {
    for (const rel of files) {
        console.log(
            `Not rewritten: ${rel} still uses the earlier names; the constitution changes through /magicspec rule`,
        );
    }
}

/**
 * @param {{files: Array<{rel: string, line: number, token: string}>, total: number}} product
 * @returns {void}
 */
function reportProductSweep(product) {
    if (product.total === 0) return;
    console.log(
        `${product.total} product file(s) still use the earlier names; they are yours and were not edited:`,
    );
    for (const file of product.files) console.log(`  - ${file.rel}:${file.line} (${file.token})`);
    if (product.total > product.files.length) {
        console.log(`  … and ${product.total - product.files.length} more`);
    }
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * What a folder holds, for a message and for the decision whether it counts as absent.
 *
 * @param {string} dir - Absolute folder.
 * @returns {string[]} Entry names (empty when the folder is empty or unreadable).
 */
function entriesOf(dir) {
    try {
        return fs.readdirSync(dir).sort();
    } catch {
        return [];
    }
}

/**
 * Reads the invocation through the shared grammar: `--host=x` and `--host x` mean the same, a
 * value-less option is an error, and an unknown host or target stops the run before anything is
 * written.
 *
 * @param {string[]} argv - Arguments after the subcommand name.
 * @returns {{error: string} | {apply: boolean, hostArg: string|null, target: string|null}}
 */
function readInvocation(argv) {
    const parsed = parseFlags(argv, {
        boolFlags: [
            '--apply',
        ],
        valueFlags: [
            '--host',
            '--to',
        ],
    });
    if (parsed.errors.length > 0)
        return {
            error: `HALT: ${parsed.errors[0]}`,
        };
    const apply = Boolean(parsed.flags['--apply']);
    const hostArg = parsed.values['--host'] || null;
    const target = parsed.values['--to'] || null;
    if (target !== null) {
        if (target !== '4')
            return {
                error: '[migrate] --to takes 4.',
            };
        if (hostArg)
            return {
                error: 'HALT: --host belongs to the move from the 2.x layout; leave it out.',
            };
    } else if (hostArg) {
        const { unknown } = hosts.parseHosts(hostArg);
        if (unknown.length > 0)
            return {
                error: `HALT: Unknown host '${unknown.join("', '")}'. Known hosts: ${Object.keys(hosts.HOSTS).join(', ')}.`,
            };
    }
    return {
        apply,
        hostArg,
        target,
    };
}

/**
 * Runs the migration.
 *
 * @param {string[]} argv - Arguments after the subcommand name.
 * @returns {number} Exit code.
 */
function main(argv) {
    const invocation = readInvocation(argv);
    if ('error' in invocation) {
        console.error(invocation.error);
        return 1;
    }
    const { apply, hostArg, target } = invocation;
    if (target !== null)
        return require('./lib/migrate-to-4').moveTo4({
            apply,
        });
    const root = resolveProjectRoot();
    const state = detect(root);
    let stepNo = 0;
    const step = (n) => {
        stepNo = n;
    };

    try {
        step(1);
        const initial = validateInitialState(root, state);
        if (initial.exitCode !== null) return initial.exitCode;

        step(2);
        const plan = classifyMigration(root, state, hostArg, initial.newStateIsEmpty);
        if (finishNoopMigration(plan)) return 0;
        plan.sweepPlan = planVocabularySweep(root, state, plan.toRemove);
        printMigrationPlan(root, state, plan, apply);
        if (!apply) {
            console.log(
                `Run \`${executorHint()} migrate --apply\` to execute the plan. It can be re-run after any interruption.`,
            );
            return 0;
        }
        return applyMigration(root, state, plan, initial.newStateIsEmpty, step);
    } catch (err) {
        console.error(
            `HALT: step ${stepNo} (${STEPS[stepNo - 1]}) failed: ${err.message}. Fix the cause and run the command again; it resumes from the filesystem.`,
        );
        return 1;
    }
}

/**
 * Detects layouts that must stop before planning.
 *
 * @param {string} root
 * @param {ReturnType<typeof detect>} state
 * @returns {{exitCode: number|null, newStateIsEmpty: boolean}}
 */
function validateInitialState(root, state) {
    const newEntries = state.newState ? entriesOf(path.join(root, STATE_DIR_NAME)) : [];
    const newStateIsEmpty = state.newState && newEntries.length === 0;
    if (state.oldState && state.newState && !newStateIsEmpty) {
        reportStateFolderCollision(newEntries);
        return {
            exitCode: 1,
            newStateIsEmpty,
        };
    }
    if (state.oldEngine && !/^2\./.test(state.version || '')) {
        console.error(
            `HALT: ${OLD_ENGINE_DIR}/.version reads ${state.version || 'nothing'}. This command migrates the 2.x layout only; bring the project to the last 2.x release first, then run it.`,
        );
        return {
            exitCode: 1,
            newStateIsEmpty,
        };
    }
    if (!state.oldEngine && !state.oldState && state.wrappers.length === 0) {
        console.log('Nothing to migrate: no 2.x engine, wrapper or state folder was found.');
        return {
            exitCode: 0,
            newStateIsEmpty,
        };
    }
    return {
        exitCode: null,
        newStateIsEmpty,
    };
}

/**
 * @param {string[]} newEntries
 * @returns {void}
 */
function reportStateFolderCollision(newEntries) {
    const shown = newEntries.slice(0, 5).join(', ') + (newEntries.length > 5 ? ', …' : '');
    console.error(
        `HALT: Both ${LEGACY_STATE_DIR_NAME}/ and ${STATE_DIR_NAME}/ exist, and ${STATE_DIR_NAME}/ holds ${newEntries.length} entr${newEntries.length === 1 ? 'y' : 'ies'} (${shown}). ` +
            `A migration was started and not finished, or ${STATE_DIR_NAME}/ was created by mistake. ` +
            `Recommended path: move ${STATE_DIR_NAME}/ aside (for example rename it to ${STATE_DIR_NAME}-aside/), then run \`${executorHint()} migrate --apply\`; ` +
            `this command never merges into or deletes a state folder.`,
    );
}

/**
 * @param {string} root
 * @param {ReturnType<typeof detect>} state
 * @param {string|null} hostArg
 * @param {boolean} newStateIsEmpty
 * @returns {Object} The classification and migration plan fields.
 */
function classifyMigration(root, state, hostArg, newStateIsEmpty) {
    const { removable, modified } = classify(root, state);
    const toRemove = [
        ...removable,
        ...state.wrappers,
    ];
    return {
        newStateIsEmpty,
        oldState: state.oldState,
        modified,
        toRemove,
        manifestless: state.oldEngine && !state.manifest,
        hostList: hostArg ? hosts.parseHosts(hostArg).hosts : state.hostNames,
    };
}

/**
 * @param {Object} plan
 * @returns {boolean} True when the layout needs no migration work.
 */
function finishNoopMigration(plan) {
    if (plan.toRemove.length !== 0 || plan.oldState) return false;
    console.log('Migration complete: nothing is left to move, rename or remove.');
    if (plan.modified.length > 0) {
        console.log(
            `${plan.modified.length} file(s) of the old engine were kept because they differ from the old manifest (you changed them):`,
        );
        for (const rel of plan.modified) console.log(`  - ${rel}`);
        console.log(
            `Review them, then delete ${OLD_ENGINE_DIR}/ yourself; this command never deletes a file you changed.`,
        );
    }
    return true;
}

/**
 * @param {string} root
 * @param {ReturnType<typeof detect>} state
 * @param {string[]} toRemove
 * @returns {ReturnType<typeof sweep.planSweep>}
 */
function planVocabularySweep(root, state, toRemove) {
    // Only a run that migrates sweeps; a project that was never on the earlier layout may
    // legitimately talk about it in its specifications. Before the rename the earlier state
    // folder is the one to read.
    return sweep.planSweep(
        root,
        path.join(root, state.oldState ? LEGACY_STATE_DIR_NAME : STATE_DIR_NAME),
        {
            exclude: toRemove,
        },
    );
}

/**
 * Prints the plan before any migration write.
 *
 * @param {string} root
 * @param {ReturnType<typeof detect>} state
 * @param {Object} plan
 * @param {boolean} apply
 * @returns {void}
 */
function printMigrationPlan(root, state, plan, apply) {
    const { toRemove, modified, hostList, manifestless, sweepPlan, newStateIsEmpty } = plan;
    console.log(
        apply
            ? 'Migration plan (applying):'
            : 'Migration plan (dry run — nothing changes without --apply):',
    );
    console.log(
        `  Layout found: engine ${state.oldEngine ? state.version : 'none'}, state folder ${state.oldState ? LEGACY_STATE_DIR_NAME + '/' : state.newState ? STATE_DIR_NAME + '/ (already renamed)' : 'none'}`,
    );
    console.log(`  1. Back up ${toRemove.length} file(s) to ${path.basename(backupDir(root))}/`);
    console.log(
        `  2. Install the projections for: ${hostList.length > 0 ? hostList.join(', ') : '(no host found — run init --host=<name> afterwards)'}, and the pre-commit hook`,
    );
    const readme = `${STATE_DIR_NAME}/README.md`;
    console.log(
        `  3. ${state.oldState ? `Rename ${LEGACY_STATE_DIR_NAME}/ to ${STATE_DIR_NAME}/${newStateIsEmpty ? ` (the empty ${STATE_DIR_NAME}/ that is there is replaced)` : ''}, rewrite the workspace.json entries that name it and write ${readme}, the readme of the state folder` : state.newState ? `State folder: nothing to rename; write ${readme}, the readme of the state folder, where it lacks the engine's text` : 'State folder: nothing to rename'}`,
    );
    console.log(
        `  4. Rewrite the earlier command and folder names in ${sweepPlan.edits.length} SDD artifact(s) (listed when applied); product files are only reported`,
    );
    console.log(
        `  5. Remove ${toRemove.length} file(s) of the old engine, last${manifestless ? ' (the manifest is missing: the engine folder is kept)' : ''}`,
    );
    printRemovalPlan(toRemove, modified);
}

/**
 * @param {string[]} toRemove
 * @param {string[]} modified
 * @returns {void}
 */
function printRemovalPlan(toRemove, modified) {
    for (const rel of toRemove) console.log(`       - ${rel}`);
    for (const rel of modified) {
        console.log(`     ENGINE_FILE_MODIFIED ${rel} — differs from the old manifest; kept`);
    }
}

/**
 * Executes the planned migration in the original nine-step order.
 *
 * @param {string} root
 * @param {ReturnType<typeof detect>} state
 * @param {Object} plan
 * @param {boolean} newStateIsEmpty
 * @param {(step: number) => void} setStep
 * @returns {number}
 */
function applyMigration(root, state, plan, newStateIsEmpty, setStep) {
    setStep(3);
    if (plan.manifestless) {
        console.log(
            'ENGINE_MANIFEST_MISSING: the old manifest is gone, so no file of the engine folder is removed.',
        );
    }
    setStep(4);
    const copied = backUp(root, plan.toRemove);
    console.log(`Backed up ${copied} file(s) to ${path.basename(backupDir(root))}/`);

    setStep(5);
    installMigrationProjections(root, plan.hostList);
    setStep(6);
    renameMigrationState(root, state, newStateIsEmpty);
    setStep(7);
    reportSweep(root, plan.toRemove);
    setStep(8);
    removeLegacyEngine(root, plan);
    setStep(9);
    reportMigrationVerification(root);
    return 0;
}

/**
 * @param {string} root
 * @param {string[]} hostList
 * @returns {void}
 */
function installMigrationProjections(root, hostList) {
    for (const name of hostList) {
        console.log(`  ${hosts.HOSTS[name].label}`);
        for (const row of hosts.projectHost(name, root))
            console.log(`    ${row.action}: ${row.path}`);
    }
    if (!exists(path.join(root, '.git'))) return;
    const hook = runEngine(root, 'install-hooks');
    if (!hook.ok) {
        console.warn(
            `Note: the pre-commit hook was not installed (${hook.out.trim().split('\n')[0]}).`,
        );
    }
}

/**
 * @param {string} root
 * @param {ReturnType<typeof detect>} state
 * @param {boolean} newStateIsEmpty
 * @returns {void}
 */
function renameMigrationState(root, state, newStateIsEmpty) {
    if (state.oldState) {
        if (newStateIsEmpty) fs.rmdirSync(path.join(root, STATE_DIR_NAME));
        fs.renameSync(path.join(root, LEGACY_STATE_DIR_NAME), path.join(root, STATE_DIR_NAME));
        console.log(`Renamed ${LEGACY_STATE_DIR_NAME}/ to ${STATE_DIR_NAME}/`);
    }
    if (rewriteWorkspaceJson(root)) {
        console.log('Rewrote the workspace.json entries that named the old folder.');
    }
    const stateDir = path.join(root, STATE_DIR_NAME);
    if (exists(stateDir)) {
        const result = writeReadme(stateDir, 'migrate');
        const line = readmeLine(result, normalizePath(path.relative(root, result.file)));
        if (line) console.log(line);
    }
}

/**
 * @param {string} root
 * @param {Object} plan
 * @returns {void}
 */
function removeLegacyEngine(root, plan) {
    for (const rel of plan.toRemove) removeFile(root, rel);
    for (const rel of [
        '.magic/.checksums',
        '.magic/.version',
    ]) {
        if (!plan.manifestless && plan.modified.length === 0) removeFile(root, rel);
    }
    console.log(`Removed ${plan.toRemove.length} file(s) of the old engine.`);
}

/**
 * @param {string} root
 * @returns {void}
 */
function reportMigrationVerification(root) {
    const check = runEngine(root, 'check-prerequisites', [
        '--json',
    ]);
    let ok = false;
    try {
        ok = JSON.parse(check.out).ok === true;
    } catch {
        ok = false;
    }
    console.log(
        ok
            ? 'Pre-flight: ok.'
            : 'Pre-flight reported findings: run check-prerequisites to read them.',
    );
    console.log('Commands are now typed as /magicspec <command>; /magicspec help lists them.');
    console.log(
        `Suggested commit (not executed): git add -A && git commit -m "chore: migrate to the magicspec skill layout"`,
    );
    console.log(
        `Add magicspec-migration-backup-*/ to .gitignore, or delete the backup once you have checked the result.`,
    );
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = {
    detect,
    classify,
    main,
    OLD_ENGINE_DIR,
    OLD_COMMANDS,
};
