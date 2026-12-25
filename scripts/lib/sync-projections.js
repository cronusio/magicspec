#!/usr/bin/env node
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// SYNC — PROJECTIONS AREA
// ═══════════════════════════════════════════════════════════════════════════
//
// Brings the always-on rule projection and the managed block of each host in
// line with the installed skill folder. The engine integrity check
// runs first: copies generated from a corrupted folder would spread the
// corruption, so on a failure no projection is written and the report says
// how to restore the folder; the other areas still run.
// The readme of the state folder and the managed block of `.gitignore` are no
// projections, but the installed folder generates them too, so they are brought
// in line here, after the same integrity check.

const fs = require('fs');
const path = require('path');
const { statePath, readTextIfPresent } = require('../utils');
const diagnostics = require('./diagnostics');
const { alteration, installationRemedy, remedies } = require('./engine-integrity');
const hosts = require('./hosts');
const { README_MARKER, readmeText, sameReadme } = require('./state-readme');
const { writeIfChanged } = require('./sync-report');

/**
 * What is wrong with the installed skill folder, or null when it is as it was published. One that
 * cannot be compared is no source to copy from either.
 *
 * @returns {string|null}
 */
function engineFault() {
    try {
        return alteration();
    } catch (err) {
        return `it cannot be compared with its manifest: ${err.message}`;
    }
}

/**
 * The text of a host instruction file with its managed block replaced by the current one.
 *
 * @param {string} existing
 * @returns {string}
 */
function withCurrentBlock(existing) {
    const begin = existing.indexOf(hosts.BLOCK_BEGIN);
    const end = existing.indexOf(hosts.BLOCK_END);
    return (
        existing.slice(0, begin) +
        hosts.pointerBlock() +
        existing.slice(end + hosts.BLOCK_END.length)
    );
}

/**
 * Gives the state folder the readme of the installed engine: written when missing, rewritten when
 * it carries the marker and holds another text, counted in sync when only its line endings differ.
 * A readme without the marker is the project's own and is passed over without a line in the
 * report; with no form or no repository address in the engine folder nothing is written and a
 * finding is recorded.
 *
 * @param {ReturnType<import('./sync-report').createReport>} report
 * @param {string} projectRoot
 */
function syncReadme(report, projectRoot) {
    const abs = statePath(projectRoot, 'README.md');
    // A readme that cannot be read may be a person's own: only a missing one is written anew.
    const stored = readTextIfPresent(abs);
    if (stored !== null && !stored.includes(README_MARKER)) return;
    const text = readmeText();
    if (text === null) {
        diagnostics.record({
            severity: 'warning',
            source: 'sync',
            code: 'README_NOT_WRITTEN',
            message:
                'The readme of the state folder was not written: the engine folder lacks the form templates/readme.md or its repository address.',
            locus: abs,
            remedy: installationRemedy(),
        });
        return;
    }
    if (stored !== null && sameReadme(stored, text)) {
        report.inSync += 1;
        return;
    }
    writeIfChanged(report, 'projections', abs, text, 'readme of the state folder');
}

/**
 * Brings the managed block of `.gitignore` up to the lines the installed engine writes, so a
 * project set up by an earlier engine, or one whose hosts changed, ignores what is generated now.
 * A file without the block is left alone: `init` is what adds it.
 *
 * @param {ReturnType<import('./sync-report').createReport>} report
 * @param {string} projectRoot
 */
function syncIgnoreBlock(report, projectRoot) {
    const guidance = hosts.versionControlLines([], projectRoot);
    const planned = hosts.plannedIgnore(projectRoot, hosts.blockLines(guidance, projectRoot));
    if (planned?.held) {
        writeIfChanged(
            report,
            'projections',
            planned.file,
            planned.next,
            'managed ignore block regenerated',
        );
    }
}

/**
 * Runs the `projections` area.
 *
 * @param {{report: ReturnType<import('./sync-report').createReport>, projectRoot: string}} ctx
 */
function syncProjections(ctx) {
    const { report, projectRoot } = ctx;
    const fault = engineFault();
    if (fault) {
        const { canRunC14, c14Fix, restoreHint } = remedies();
        const engineDir = path.join(__dirname, '..', '..');
        report.disagreements.push({
            location: report.shown(engineDir),
            difference: `the engine integrity check failed (${fault}); no projection was written`,
            command: canRunC14 ? `run \`${c14Fix}\`` : restoreHint,
        });
        return;
    }
    syncReadme(report, projectRoot);
    syncIgnoreBlock(report, projectRoot);
    const executor = report.shown(path.join(__dirname, '..', 'executor.js'));
    for (const item of hosts.findProjections(projectRoot)) {
        const abs = path.join(projectRoot, item.path);
        if (item.kind === 'command') {
            report.stale.push({
                file: item.path,
                command: `node ${executor} init --host ${item.host}`,
            });
        } else if (!item.stale || item.kind === 'link') {
            report.inSync += 1;
        } else if (item.kind === 'rule') {
            writeIfChanged(
                report,
                'projections',
                abs,
                hosts.ruleText(item.host, projectRoot),
                'rule projection regenerated',
            );
        } else {
            writeIfChanged(
                report,
                'projections',
                abs,
                withCurrentBlock(fs.readFileSync(abs, 'utf8')),
                'managed block regenerated',
            );
        }
    }
}

module.exports = {
    syncProjections,
};
