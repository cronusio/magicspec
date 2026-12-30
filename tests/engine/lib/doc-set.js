// @ts-check
'use strict';

// Helpers of the document set modules: a disposable project that holds one fixture set as the
// workspace `docs`, and the reading and rewriting of its files.

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { TESTS_DIR } = require('./base');
const { makeSimConsumer, simExec } = require('./sim');

const FIXTURES = path.join(TESTS_DIR, 'engine', 'fixtures', 'document-set');

/**
 * A consumer project that holds one fixture set as the workspace `docs`.
 *
 * @param {string} fixture - A folder name under `sets/`.
 * @returns {string} The project folder.
 */
const makeSetProject = (fixture) => {
    const dir = makeSimConsumer();
    const registry = {
        default: 'docs',
        workspaces: {
            docs: {},
        },
    };
    fs.mkdirSync(path.join(dir, '.magicspec'), {
        recursive: true,
    });
    fs.writeFileSync(
        path.join(dir, '.magicspec', 'workspace.json'),
        `${JSON.stringify(registry, null, 2)}\n`,
    );
    fs.cpSync(path.join(FIXTURES, 'sets', fixture), path.join(dir, '.magicspec', 'docs'), {
        recursive: true,
    });
    return dir;
};

/**
 * Rewrites one file of the set held by a project, failing if the text it replaces is not there.
 *
 * @param {string} dir - The project.
 * @param {string} rel - The path under the workspace `docs`.
 * @param {string} from
 * @param {string} to
 */
const rewriteSet = (dir, rel, from, to) => {
    const full = path.join(dir, '.magicspec', 'docs', rel);
    const text = fs.readFileSync(full, 'utf8');
    assert.ok(text.includes(from), `${rel} holds the text to replace: ${from}`);
    fs.writeFileSync(
        full,
        text.replace(from, () => to),
    );
};

/**
 * Writes a file of a fixture project.
 *
 * @param {string} dir - The project.
 * @param {string} rel - The path under it.
 * @param {string} text
 * @param {boolean} [append] - Add to the file instead of replacing it.
 */
const writeIn = (dir, rel, text, append = false) => {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), {
        recursive: true,
    });
    if (append) fs.appendFileSync(full, text);
    else fs.writeFileSync(full, text);
};

const docsFile = (/** @type {string} */ dir, /** @type {string} */ rel) =>
    path.join(dir, '.magicspec', 'docs', rel);
const readDocs = (/** @type {string} */ dir, /** @type {string} */ rel) =>
    fs.readFileSync(docsFile(dir, rel), 'utf8');

/** The live state of the good set with its one task of M2 recorded done, and the file it creates. */
const writeTaskDone = (/** @type {string} */ dir) => {
    writeIn(
        dir,
        '.magicspec/docs/memory/state.md',
        '# State\n\n- Done: M1 — shared types compile\n- Done: M2.T1 — greet prints\n- Next: none\n',
    );
    writeIn(dir, 'src/hello.rs', 'pub fn greet() {}\n');
};

/** Runs a subcommand in a copy of the `good` set and returns what it printed, expecting exit 0. */
const runGood = (/** @type {string} */ dir, /** @type {string[]} */ ...args) => {
    const r = simExec(dir, args);
    assert.strictEqual(r.status, 0, `${args.join(' ')}: ${r.stdout}${r.stderr}`);
    return r.stdout;
};

/** The briefing of the `docs` workspace, expecting exit 0. */
const statusBrief = (/** @type {string} */ dir) =>
    runGood(dir, 'status-brief', '--workspace', 'docs');

/**
 * @param {string} text - A command's output.
 * @returns {string[]} Its non-empty lines.
 */
const linesOf = (text) => text.split('\n').filter(Boolean);

/** Where `pack` writes the packs of the workspace `docs`, relative to the project. */
const PACK_FILE = path.join('.magicspec', '.cache', 'packs', 'docs');

/**
 * @param {...string} rows - Rows of `memory/map.md`.
 * @returns {string} The map that holds them.
 */
const mapOf = (...rows) =>
    [
        '# Map',
        '',
        '| Address | Where (path) | API (interface files and manifest) | Provides (addresses) |',
        '| --- | --- | --- | --- |',
        ...rows,
        '',
    ].join('\n');

/** The findings the lab checker reports for each fixture set. */
const GOLDEN = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'golden.json'), 'utf8'));
module.exports = {
    GOLDEN,
    mapOf,
    PACK_FILE,
    linesOf,
    FIXTURES,
    makeSetProject,
    rewriteSet,
    writeIn,
    docsFile,
    readDocs,
    writeTaskDone,
    runGood,
    statusBrief,
};
