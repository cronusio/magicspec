#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads anything.
require('./lib/commands').guardArgv('ventilate', module);

const { engineRoot, hasEngineWriteTooling, parseFlags, resolveProjectRoot } = require('./utils');
const ventilation = require('./lib/ventilation');

// ═══════════════════════════════════════════════════════════════════════════
// VENTILATE (the checks of the audit a reading of files decides)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Runs the checks of the audit that need no judgement and prints each finding as
 * `{CODE} {file}:{line} → {detail}`, then a count line; `--json` prints the list. Read-only: it
 * repairs nothing, and it exits 0 with findings.
 *
 * Usage:
 *   node skills/magicspec/scripts/executor.js ventilate [--json]
 */

/** The checks, in the order of the audit. */
const CHECKS = [
    ventilation.routerDrift,
    ventilation.phantomCommands,
    ventilation.phantomSettings,
    ventilation.brokenLinks,
    ventilation.structure,
    ventilation.wikiStale,
    ventilation.unscoped,
    ventilation.ruleBloat,
    ventilation.referenceLeaks,
    ventilation.scaffoldCoupling,
];

/**
 * Entry point.
 *
 * @returns {number} The exit code: 0, findings or none; 1 for an argument it cannot read.
 */
function main() {
    const { flags, errors } = parseFlags(process.argv.slice(2), {
        valueFlags: [],
        boolFlags: [
            '--json',
        ],
    });
    if (errors.length > 0) {
        console.error(`HALT: ${errors[0]}`);
        return 1;
    }
    const at = {
        root: resolveProjectRoot(),
        engine: engineRoot(),
        engineRepo: hasEngineWriteTooling(),
    };
    const findings = CHECKS.flatMap((check) => check(at));
    if (flags['--json']) {
        console.log(JSON.stringify(findings));
        return 0;
    }
    const line = (/** @type {{ code: string, file: string, line: number, detail: string }} */ f) =>
        console.log(`${f.code} ${f.file}:${f.line} → ${f.detail}`);
    // The tokens only the self-containment test decides stand apart, after the findings.
    const judged = findings.filter((f) => f.code === 'SDD_REFERENCE_JUDGE');
    const plain = findings.filter((f) => f.code !== 'SDD_REFERENCE_JUDGE');
    plain.forEach(line);
    if (judged.length > 0) {
        console.log('For the self-containment test:');
        judged.forEach(line);
    }
    const apart = judged.length > 0 ? `, ${judged.length} files for the self-containment test` : '';
    console.log(`ventilate: ${plain.length} findings${apart}`);
    return 0;
}

if (require.main === module) process.exit(main());
