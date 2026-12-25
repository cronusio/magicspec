#!/usr/bin/env node
'use strict';

// ═══════════════════════════════════════════════════════════════════════════
// SYNC — GRAPH AREA
// ═══════════════════════════════════════════════════════════════════════════
//
// Brings the wiki of the specification graph, and the artifact index that
// follows it, back in line with the specifications. `export-wiki`
// prunes the wiki and rewrites every page on each run, which would write on
// every `sync` and delete a page nobody asked it to. So the
// wiki is rendered into a scratch folder outside the project with `--out`
// (which refreshes no index), each page is
// compared with the stored one, and only a page that differs is copied. A
// stored page no specification produces any more is reported with the
// command that removes it. The index is refreshed only after a page was
// written, through the executor, which gives the indexer its runtime flag.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { graphPaths, normalizePath, removeFolder } = require('../utils');
const { isRegisteredWorkspace } = require('./doc-set-state');

const EXECUTOR = path.join(__dirname, '..', 'executor.js');

/**
 * The Markdown pages of a folder, by name; an absent folder has none.
 *
 * @param {string} dir
 * @returns {string[]}
 */
function pagesOf(dir) {
    try {
        return fs.readdirSync(dir).filter((name) => name.endsWith('.md'));
    } catch {
        return [];
    }
}

/**
 * Names the pages of `rendered` whose bytes differ from the stored page of the same name.
 *
 * @param {string} renderedDir
 * @param {string} wikiDir
 * @returns {string[]}
 */
function changedPages(renderedDir, wikiDir) {
    return pagesOf(renderedDir).filter((name) => {
        try {
            return !fs
                .readFileSync(path.join(renderedDir, name))
                .equals(fs.readFileSync(path.join(wikiDir, name)));
        } catch {
            return true; // not stored yet
        }
    });
}

/**
 * Renders the wiki into the scratch directory.
 *
 * @param {string} workspace - A registered workspace to run for.
 * @param {string} projectRoot - Project root used as the command working directory.
 * @param {string} scratch - Temporary output directory.
 * @returns {import('child_process').SpawnSyncReturns<string>} Executor result.
 */
function renderWiki(workspace, projectRoot, scratch) {
    return spawnSync(
        process.execPath,
        [
            EXECUTOR,
            'export-wiki',
            `--workspace=${workspace}`,
            '--out',
            scratch,
        ],
        {
            cwd: projectRoot,
            env: process.env,
            encoding: 'utf8',
            maxBuffer: 64 * 1024 * 1024,
        },
    );
}

/**
 * Records a wiki-render failure and indicates whether rendering succeeded.
 *
 * @param {import('child_process').SpawnSyncReturns<string>} run - Executor result.
 * @param {ReturnType<import('./sync-report').createReport>} report - Sync report to update.
 * @returns {boolean} Whether the wiki was rendered successfully.
 */
function reportRenderResult(run, report) {
    if (run.status === 0) return true;
    report.disagreements.push({
        location: 'the specification graph',
        difference: `the wiki could not be rendered (${(run.stderr || '').trim().split('\n')[0] || `exit ${run.status}`})`,
        command: '/magicspec graph',
    });
    return false;
}

/**
 * Copies changed wiki pages and refreshes the artifact index after a real sync.
 *
 * @param {string[]} changed - Page names whose rendered contents differ.
 * @param {string} scratch - Temporary rendered wiki directory.
 * @param {string} wikiDir - Stored wiki directory.
 * @param {ReturnType<import('./sync-report').createReport>} report - Sync report to update.
 * @param {string} projectRoot - Project root used as command working directory.
 * @returns {void}
 */
function recordChangedWikiPages(changed, scratch, wikiDir, report, projectRoot) {
    if (!report.dryRun) {
        fs.mkdirSync(wikiDir, {
            recursive: true,
        });
        for (const name of changed) {
            fs.copyFileSync(path.join(scratch, name), path.join(wikiDir, name));
        }
    }
    report.written.push({
        area: 'graph',
        file: `${report.shown(wikiDir)}/`,
        what: `${changed.length} page${changed.length === 1 ? '' : 's'} (${changed.slice(0, 3).join(', ')}${changed.length > 3 ? ', …' : ''}), then the artifact index`,
    });
    if (!report.dryRun) {
        spawnSync(
            process.execPath,
            [
                EXECUTOR,
                'memory-index',
            ],
            {
                cwd: projectRoot,
                env: process.env,
                encoding: 'utf8',
            },
        );
    }
}

/**
 * Records stored wiki pages that no longer have a rendered counterpart.
 *
 * @param {string} scratch - Temporary rendered wiki directory.
 * @param {string} wikiDir - Stored wiki directory.
 * @param {ReturnType<import('./sync-report').createReport>} report - Sync report to update.
 * @param {string} executor - Executor path used in the suggested command.
 * @returns {void}
 */
function recordStaleWikiPages(scratch, wikiDir, report, executor) {
    const rendered = new Set(pagesOf(scratch));
    for (const name of pagesOf(wikiDir)) {
        if (rendered.has(name)) continue;
        report.stale.push({
            file: report.shown(path.join(wikiDir, name)),
            command: `node ${report.shown(executor)} export-wiki`,
        });
    }
}

/**
 * Runs the `graph` area. With no document set in scope there is nothing to render.
 *
 * @param {{report: ReturnType<import('./sync-report').createReport>, projectRoot: string, designAbs: string, workspaces: {name: string, dir: string, isDefault: boolean}[]}} ctx
 */
function syncGraph(ctx) {
    const { report, projectRoot, designAbs } = ctx;
    const sets = ctx.workspaces.filter((w) => isRegisteredWorkspace(w.dir, w.name));
    const host = sets.find((w) => w.isDefault) ?? sets[0];
    if (!host) return;
    const wikiDir = graphPaths(designAbs).wiki;
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'magicspec-sync-wiki-'));
    try {
        const run = renderWiki(host.name, projectRoot, scratch);
        if (!reportRenderResult(run, report)) return;
        const changed = changedPages(scratch, wikiDir);
        if (changed.length === 0) {
            report.inSync += 1;
        } else {
            recordChangedWikiPages(changed, scratch, wikiDir, report, projectRoot);
        }
        recordStaleWikiPages(scratch, wikiDir, report, EXECUTOR);
    } finally {
        const why = removeFolder(scratch);
        if (why)
            report.stale.push({
                file: normalizePath(scratch),
                command: `delete it when no program holds it (${why})`,
            });
    }
}

module.exports = {
    syncGraph,
};
