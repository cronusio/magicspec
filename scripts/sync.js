#!/usr/bin/env node
// @ts-check
'use strict';

const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const { enginePath } = require('./engine-path');

// ═══════════════════════════════════════════════════════════════════════════
// ECOSYSTEM SYNC (Modular Orchestrator)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Pipeline order:
 *
 *   1. update-engine-meta     — bumps the engine .version when the folder drifted
 *                                (engine scripts/ — also used by user hook)
 *   2. sync-manifests         — propagates version into anchored README markers
 *                                (scripts/)
 *   3. validate-hardlinks     — ensures the instruction file of each host
 *                                set up here shares the AGENTS.md inode (non-fatal by default;
 *                                use --strict-links to fail on missing)
 *                                (scripts/)
 *   4. sync (the shipped pass) — brings the derived state of the project
 *                                back in line: registry counts, projections,
 *                                graph and wiki, live-memory progress, the
 *                                declared version anchors and documentation
 *                                blocks; writes only what differs and no
 *                                registry version or history row
 *                                (engine scripts/ — the same command a user
 *                                runs as /magicspec sync)
 *   5. sync-docs              — refills the marked blocks of CONTRIBUTING.md,
 *                                propagates Triggers/Slash command into
 *                                docs/{name}.md, refreshes Sync Note only
 *                                on real workflow-source change
 *                                (scripts/)
 *
 * Skip flags: --skip-meta, --skip-docs, --skip-links
 * Strict mode: --strict-links (missing CLAUDE/GEMINI/etc. is fatal)
 * Dry run:    --dry-run (no physical writes; honored by writeFileSafe)
 */

const devScriptsDir = __dirname;
const magicScriptsDir = enginePath('scripts');

const rawArgs = process.argv.slice(2);

// ───────────────────────────────────────────────────────────────────────────
// Argument Parsing (Strict Contract)
// ───────────────────────────────────────────────────────────────────────────

const KNOWN_FLAGS = new Set([
    '--skip-meta',
    '--skip-docs',
    '--skip-links',
    '--strict-links',
    '--dry-run',
]);

const unknown = rawArgs.filter((a) => a.startsWith('-') && !KNOWN_FLAGS.has(a));
if (unknown.length > 0) {
    console.error(`❌ sync.js: unknown flag(s): ${unknown.join(', ')}`);
    console.error(
        `   Accepted: ${[
            ...KNOWN_FLAGS,
        ].join(', ')}`,
    );
    process.exit(2);
}

const dryRun = rawArgs.includes('--dry-run');
if (dryRun) {
    process.env.MAGIC_DRY_RUN = '1';
    console.log('🧪 Dry-run mode enabled — no files will be written.');
}

const strictLinks = rawArgs.includes('--strict-links');

// ───────────────────────────────────────────────────────────────────────────
// Sub-script Executor
// ───────────────────────────────────────────────────────────────────────────

/**
 * Executes a sub-sync script by absolute path. The dry-run flag is propagated
 * via the MAGIC_DRY_RUN environment variable (inherited by child processes).
 *
 * @param {string} scriptPath - Absolute path to the script.
 * @param {string[]} [extraArgs=[]] - Extra CLI args to forward.
 * @param {{ tolerant?: boolean }} [opts] - When tolerant, non-zero exit
 *        does not abort the pipeline (used for hardlink validation).
 */
function runScript(scriptPath, extraArgs = [], opts = {}) {
    if (!fs.existsSync(scriptPath)) {
        console.warn(`⚠️  Script not found, skipping: ${scriptPath}`);
        return;
    }

    try {
        execFileSync(
            process.execPath,
            [
                scriptPath,
                ...extraArgs,
            ],
            {
                stdio: 'inherit',
            },
        );
    } catch {
        if (opts.tolerant) {
            console.warn(`⚠️  ${path.basename(scriptPath)} exited non-zero (tolerant).`);
            return;
        }
        console.error(`❌ ${path.basename(scriptPath)} failed.`);
        process.exit(1);
    }
}

function main() {
    console.log('🚀 Starting lifecycle synchronization...');

    // 1. Engine meta + version (stays in the engine's scripts/ — also used by user pre-commit hook)
    if (!rawArgs.includes('--skip-meta')) {
        runScript(path.join(magicScriptsDir, 'update-engine-meta.js'));
    }

    // 2. Release-facing version anchors (README markers)
    runScript(path.join(devScriptsDir, 'sync-manifests.js'));

    // 3. Hardlink validation — tolerant unless --strict-links
    if (!rawArgs.includes('--skip-links')) {
        runScript(
            path.join(devScriptsDir, 'validate-hardlinks.js'),
            strictLinks
                ? [
                      '--strict',
                  ]
                : [],
            {
                tolerant: !strictLinks,
            },
        );
    }

    // 4. Derived project state: the shipped pass (L2 calling L1, the sanctioned direction), previewed with the pipeline
    runScript(
        path.join(magicScriptsDir, 'sync.js'),
        dryRun
            ? [
                  '--dry-run',
              ]
            : [],
    );

    // 5. Docs (CONTRIBUTING + docs/*.md content sync)
    if (!rawArgs.includes('--skip-docs')) {
        runScript(path.join(devScriptsDir, 'sync-docs.js'));
    }

    const tail = dryRun ? '(dry-run — no files modified)' : 'COMPLETED.';
    console.log(`✨ Lifecycle Sync: ${tail}`);
}

main();
