#!/usr/bin/env node
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('analyze-coverage', module);

const path = require('path');
const { resolveProjectRoot, compilePathSet, readOptionValue, STATE_DIR_NAME } = require('./utils');
const { isRegisteredWorkspace, notSetLine } = require('./lib/doc-set-state');
const { projectFiles, setCoverage } = require('./lib/doc-set-coverage');

// ═══════════════════════════════════════════════════════════════════════════
// COVERAGE OF A DOCUMENT SET
// ═══════════════════════════════════════════════════════════════════════════
//
// Reports each requirement no task observes or no check observes, each map row whose path is
// missing and each file of the workspace's scope no map row holds. The reading is done by
// `lib/doc-set-coverage.js`, which also walks the project; this script prints.

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION & ARGUMENTS
// ═══════════════════════════════════════════════════════════════════════════

const args = process.argv.slice(2);
const jsonOutput = args.includes('--json');
const designDir = process.env.MAGIC_WORKSPACE_DIR || STATE_DIR_NAME;
const workspaceScope =
    readOptionValue(args, '--scope') || process.env.MAGIC_WORKSPACE_SCOPE || null;

// ═══════════════════════════════════════════════════════════════════════════
// EXECUTION & OUTPUT
// ═══════════════════════════════════════════════════════════════════════════

const rootDir = resolveProjectRoot();
const workspaceDir = path.join(rootDir, designDir);

if (!isRegisteredWorkspace(workspaceDir)) {
    const name =
        workspaceDir === path.join(rootDir, STATE_DIR_NAME) ? null : path.basename(designDir);
    console.log(notSetLine('analyze-coverage', name));
    process.exit(0);
}

const scannedFiles = projectFiles(rootDir);
const scopeSet = workspaceScope ? compilePathSet(workspaceScope.split(',')) : null;
// A scope entry that matches nothing is reported, so an empty scan is never mistaken for a clean one.
const warnings = (scopeSet?.unmatched(scannedFiles) ?? []).map((entry) => ({
    type: 'SCOPE_NO_MATCH',
    message: `Scope entry '${entry.entry}' matches no file in the project.`,
    fix: 'Correct the entry in workspace.json (a folder, a file, or a pattern with * and **).',
}));

const { requirements, summary, map, lines } = setCoverage(workspaceDir, {
    root: rootDir,
    files: scopeSet ? scannedFiles.filter((f) => scopeSet.matches(f)) : scannedFiles,
});

if (jsonOutput) {
    console.log(
        JSON.stringify(
            {
                requirements,
                summary,
                ...(map === null
                    ? {}
                    : {
                          map,
                      }),
                warnings,
            },
            null,
            2,
        ),
    );
} else {
    for (const w of warnings) console.log(`WARNING ${w.type}: ${w.message}`);
    console.log(lines.join('\n'));
}
