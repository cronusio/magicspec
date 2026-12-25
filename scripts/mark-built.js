#!/usr/bin/env node
// @ts-check
'use strict';

// Help and unknown options are answered before this script reads or writes anything.
require('./lib/commands').guardArgv('mark-built', module);

const fs = require('node:fs');
const path = require('node:path');
const { loadDocSet, locateSet, notSetLine, revisionOf } = require('./check-docs');
const { TEST_FILE, createdFiles, fileNameOf, fileOfRow } = require('./lib/created-files');
const { projectFiles, rowPath, rowsWithFiles } = require('./lib/doc-set-coverage');
const { openLines, doneAddresses } = require('./lib/doc-set-state');
const { resolveProjectRoot, runMain, overwrite, patiently, readTextIfPresent } = require('./utils');

// ═══════════════════════════════════════════════════════════════════════════
// MARK BUILT (A Milestone Recorded as Done)
// ═══════════════════════════════════════════════════════════════════════════
//
// Records that a milestone is built, as the memory and the changes of the set say:
// `memory/state.md` gains its Done line and loses the Open lines of the milestone and of its tasks,
// `memory/map.md` gains a row for each component it builds
// that has none and the current revision of every unit of the components it closes, extends or
// revises, every change whose last milestone it is goes from `placed` to `built`, and a unit now
// built at its revision loses its `Was` lines. A second run on the same milestone writes nothing.
// A milestone with a task of priority must or should that has no Done line is not recorded:
// nothing is written, the tasks are named and the exit status is 1.
//
// Usage:
//   node skills/magicspec/scripts/executor.js mark-built <milestone>

// ───────────────────────────────────────────────────────────────────────────
// State and Changes
// ───────────────────────────────────────────────────────────────────────────

/**
 * Adds the milestone's Done line after the last Done line (or the Now line), once.
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} milestone
 * @param {string} outcome - What works after it.
 * @returns {string} The new text, or the same text when the line is there.
 */
function withDoneLine(text, milestone, outcome) {
    if (doneAddresses(text).has(milestone)) return text;
    const lines = text.split('\n');
    const after = (/** @type {RegExp} */ re) =>
        lines
            .map((l, i) => (re.test(l) ? i : -1))
            .filter((i) => i >= 0)
            .pop();
    const at = after(/^- Done: /) ?? after(/^- Now: /) ?? lines.length - 1;
    lines.splice(at + 1, 0, `- Done: ${milestone} — ${outcome}`);
    return lines.join('\n');
}

/**
 * Removes the Open lines of the milestone and of its tasks: a milestone recorded as built has
 * nothing left open.
 *
 * @param {string} text - `memory/state.md`.
 * @param {string} milestone
 * @returns {string} The new text, or the same text when no such line is there.
 */
function withoutOpenLines(text, milestone) {
    const answered = new Set(
        openLines(text)
            .filter((o) => o.address === milestone || o.address.startsWith(`${milestone}.`))
            .map((o) => o.text),
    );
    if (answered.size === 0) return text;
    return text
        .split('\n')
        .filter((l) => !answered.has(l.trimEnd()))
        .join('\n');
}

/**
 * Sets every change whose milestones are all done from `placed` to `built`.
 *
 * @param {string} text - `changes.md`.
 * @param {string[]} built - The changes with every milestone under Built by done.
 * @returns {{ text: string, count: number }}
 */
function withChangesBuilt(text, built) {
    let count = 0;
    let out = text;
    for (const address of built) {
        const re = new RegExp(
            `(## ${address} — [^\\n]*\\n(?:(?!## )[^\\n]*\\n)*?- Status: )placed\\b`,
        );
        if (re.test(out)) {
            out = out.replace(re, '$1built');
            count++;
        }
    }
    return {
        text: out,
        count,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Map
// ───────────────────────────────────────────────────────────────────────────

/**
 * The units whose present revision is written but not built, so the map keeps the revision before
 * it and the `Was` line stays. A unit the map already records at its present revision is built.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {string} milestone
 * @param {Set<string>} done - The addresses with a Done line, the milestone's own included.
 * @returns {Set<string>}
 */
function unbuiltUnits(set, milestone, done) {
    const own = unitsBuiltBy(set, milestone);
    const held = new Set();
    for (const [a, units] of set.units) {
        const r = revisionOf(units[0].text);
        if ((set.mapRevs.get(a) ?? 0) >= (r?.rev ?? 1)) continue;
        if (isNamedByWorkToDo(set, a, done) || isCarriedUnbuilt(set, a, r, milestone, done, own))
            held.add(a);
    }
    return held;
}

/**
 * The milestones under a change's Built by that are done, or those still to do.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {ReturnType<typeof loadDocSet>['changes'][number]} change
 * @param {Set<string>} done
 * @param {boolean} isDone
 * @returns {ReturnType<typeof loadDocSet>['milestones']}
 */
function buildersOf(set, change, done, isDone) {
    return set.milestones.filter(
        (m) => change.builtBy.includes(m.address) && done.has(m.address) === isDone,
    );
}

/**
 * Whether a milestone still to do of any placed change that names a unit, itself or through its
 * component, has a task that builds the unit: that task still needs the `Was` line.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {string} unit
 * @param {Set<string>} done
 * @returns {boolean}
 */
function isNamedByWorkToDo(set, unit, done) {
    return set.changes.some(
        (c) =>
            c.status === 'placed' &&
            (c.affects.includes(unit) || c.affects.includes(unit.split('.')[0])) &&
            buildersOf(set, c, done, false).some((m) => buildsUnit(set, m, unit, true)),
    );
}

/**
 * Whether the placed change that a unit's present revision carries has not built it yet: no done
 * milestone of the change names the unit, and the milestone being recorded is not of the change or
 * leaves the unit to a later one.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {string} unit
 * @param {ReturnType<typeof revisionOf>} r - The revision mark of the unit.
 * @param {string} milestone
 * @param {Set<string>} done
 * @param {Set<string>} own - The units the milestone builds.
 * @returns {boolean}
 */
function isCarriedUnbuilt(set, unit, r, milestone, done, own) {
    const change = set.changes.find(
        (c) =>
            c.status === 'placed' &&
            (r ? r.change === c.address || r.withdrawn === c.address : c.affects.includes(unit)),
    );
    if (!change) return false;
    const before = buildersOf(set, change, done, true).filter((m) => m.address !== milestone);
    if (before.some((m) => buildsUnit(set, m, unit, true))) return false;
    return (
        !change.builtBy.includes(milestone) ||
        buildersOf(set, change, done, false).some((m) => buildsUnit(set, m, unit, own.has(unit)))
    );
}

/**
 * Whether a milestone builds a unit: it changes the unit's component, and one of its tasks lists
 * the unit under `Context`, or no other milestone builds the unit. A unit that tasks of two
 * milestones list there counts as built with the later one, because a task may list a unit it only
 * reads, and a revision recorded too early is lost. A unit under `Consumes` comes from earlier
 * work, so the milestone does not build it.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {ReturnType<typeof loadDocSet>['milestones'][number]} milestone
 * @param {string} unit
 * @param {boolean} elsewhere - Whether another milestone, the one being recorded, builds the unit.
 * @returns {boolean}
 */
function buildsUnit(set, milestone, unit, elsewhere) {
    if (!componentsOf(milestone).includes(unit.split('.')[0])) return false;
    return (
        !elsewhere ||
        set.tasks.some(
            (t) =>
                t.address.startsWith(`${milestone.address}.`) && (t.context ?? []).includes(unit),
        )
    );
}

/**
 * The components a milestone closes, extends or revises.
 *
 * @param {ReturnType<typeof loadDocSet>['milestones'][number]} milestone
 * @returns {string[]}
 */
function componentsOf(milestone) {
    return [
        ...milestone.closes,
        ...milestone.extends,
        ...milestone.revises,
    ];
}

/**
 * The units the tasks of a milestone build: the units their `Context` and `Consumes` name and the
 * behaviour units those binding units realize.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {string} milestone
 * @returns {Set<string>}
 */
function unitsBuiltBy(set, milestone) {
    const claimed = new Set();
    for (const t of set.tasks) {
        if (!t.address.startsWith(`${milestone}.`)) continue;
        for (const a of [
            ...(t.context ?? []),
            ...(t.consumes ?? []),
        ]) {
            for (const unit of claimedWith(set, a)) claimed.add(unit);
        }
    }
    return claimed;
}

/**
 * A unit a task names and the behaviour units it realizes; nothing for an address that is no unit.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {string} address
 * @returns {string[]}
 */
function claimedWith(set, address) {
    if (!set.units.has(address)) return [];
    const text = set.units.get(address)?.[0]?.text ?? '';
    const realized = /^- Realizes:[ \t]*(.*)$/m.exec(text)?.[1] ?? '';
    return [
        address,
        ...realized
            .split(',')
            .map((r) => r.trim())
            .filter((r) => set.units.has(r)),
    ];
}

/**
 * The Provides of a component as built: its units, requirements first, each at its revision
 * (`address` at 1, `address@n` above), a withdrawn unit left out, a unit of `held` at the
 * revision before its present one and left out when it has none.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {string} key
 * @param {Set<string>} held - Units whose present revision is not built.
 * @param {Set<string>|null} wanted - The only units to list, or null for all of them.
 * @returns {string}
 */
function providesOf(set, key, held, wanted) {
    const own = new RegExp(`^${key}\\.(b?)(\\d+)$`);
    const units = [
        ...set.units.keys(),
    ]
        .map((a) => ({
            a,
            m: a.match(own),
        }))
        .filter(({ m }) => m)
        .sort((x, y) => {
            const [, bx, nx] = /** @type {RegExpMatchArray} */ (x.m);
            const [, by, ny] = /** @type {RegExpMatchArray} */ (y.m);
            return bx === by ? Number(nx) - Number(ny) : bx ? 1 : -1;
        });
    const provided = units
        .map(({ a }) => ({
            a,
            r: revisionOf(set.units.get(a)?.[0]?.text ?? ''),
        }))
        .filter(
            ({ a, r }) =>
                !r?.withdrawn &&
                !(held.has(a) && (r?.rev ?? 1) <= 1) &&
                (wanted === null || wanted.has(a)),
        )
        .map(({ a, r }) => {
            const rev = (r?.rev ?? 1) - (held.has(a) ? 1 : 0);
            return rev > 1 ? `${a}@${rev}` : a;
        });
    return provided.length ? provided.join(', ') : '—';
}

/**
 * The longest folder every path shares, or `.`.
 *
 * @param {string[]} files
 * @returns {string}
 */
function commonFolder(files) {
    const dirs = files.map((f) => path.posix.dirname(f).split('/'));
    const first = dirs[0] ?? [];
    let n = first.length;
    for (const d of dirs) {
        let i = 0;
        while (i < n && d[i] === first[i]) i++;
        n = i;
    }
    return first.slice(0, n).join('/') || '.';
}

/**
 * The files a row names: the sources, each once, or the tests where there is nothing else.
 *
 * @param {string[]} created
 * @returns {string[]}
 */
function sourcesOf(created) {
    const source = created.filter((f) => !TEST_FILE.test(f));
    return [
        ...new Set(source.length ? source : created),
    ];
}

/**
 * The interface cell of a standing row, brought up to date with the files that are there: the name
 * of a file that is gone leaves, and a row at the project's root gains the files created that are
 * no test and that no other row names. What is no file name stays as it is written.
 *
 * @param {string} root - The project root.
 * @param {string} where - The path of the row.
 * @param {string} cell
 * @param {string[]} created - The files the milestone's tasks create that are there.
 * @param {Set<string>} elsewhere - The files the other rows of the map name.
 * @returns {string}
 */
function currentNames(root, where, cell, created, elsewhere) {
    /** @type {string[]} */
    const named = [];
    const kept = cell
        .split(',')
        .map((item) => item.trim())
        .filter((item) => {
            if (item === '' || item === '—') return false;
            const name = fileNameOf(item);
            if (name === null) return true;
            const file = fileOfRow(root, where, name, named.at(-1), () => projectFiles(root));
            if (file?.there) named.push(file.path);
            return file === null || file.there;
        });
    const added =
        where === '.'
            ? [
                  ...new Set(created),
              ].filter((f) => !TEST_FILE.test(f) && !named.includes(f) && !elsewhere.has(f))
            : [];
    return (
        [
            ...kept,
            ...added,
        ].join(', ') || '—'
    );
}

/**
 * A new map row for a component, from the Creates of the milestone's tasks that build it, its
 * cells in the order of the map's header.
 *
 * @param {string[]} header - The header cells.
 * @param {string} key
 * @param {string[]} created - The files those tasks create that are there.
 * @param {Set<string>} elsewhere - The files the other rows of the map name; the new row takes none
 *   of them unless it would name nothing.
 * @param {string} provides
 * @returns {string}
 */
function newRow(header, key, created, elsewhere, provides) {
    const own = created.filter((f) => !elsewhere.has(f));
    const files = sourcesOf(own.length ? own : created);
    const where = commonFolder(files);
    const api = files.map((f) => (where === '.' ? f : path.posix.relative(where, f))).join(', ');
    const cell = (/** @type {string} */ name) => {
        if (/^Address/.test(name)) return `map:${key}`;
        if (/^Where/.test(name)) return where;
        if (/^API/.test(name)) return api || '—';
        if (/^Provides/.test(name)) return provides;
        return '—';
    };
    return `| ${header.map(cell).join(' | ')} |`;
}

/**
 * Rewrites the Provides of the components the milestone changes, and the files their rows name when
 * it is recorded for the first time, and adds a row for each it builds that has none.
 *
 * @param {ReturnType<typeof loadDocSet>} set
 * @param {string} text - `memory/map.md`.
 * @param {string} milestone
 * @param {Set<string>} done - The addresses with a Done line, the milestone's own included.
 * @param {{ root: string, first: boolean }} project - Its root, and whether the milestone is
 *   recorded for the first time.
 * @returns {{ text: string, count: number }}
 */
function withMap(set, text, milestone, done, { root, first }) {
    const held = unbuiltUnits(set, milestone, done);
    const built = unitsBuiltBy(set, milestone);
    // The units of a component the milestone builds: its tasks' units, and what the row already lists.
    const wantedFor = (/** @type {string} */ key, /** @type {string} */ listed) => {
        const own = [
            ...built,
        ].filter((a) => a.startsWith(`${key}.`));
        if (own.length === 0) return null;
        return new Set([
            ...own,
            ...listed.split(',').map((u) => u.trim().replace(/@\d+$/, '')),
        ]);
    };
    const m = set.milestones.find((x) => x.address === milestone);
    const keys = new Set(m ? componentsOf(m) : []);
    const lines = text.split('\n');
    const cellsOf = (/** @type {string} */ line) =>
        line
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim());
    const headerAt = lines.findIndex((l) => cellsOf(l).some((c) => /^Provides/.test(c)));
    const header = headerAt === -1 ? [] : cellsOf(lines[headerAt]);
    const providesAt = header.findIndex((c) => /^Provides/.test(c));
    const whereAt = header.findIndex((c) => /^Where/.test(c));
    const apiAt = header.findIndex((c) => /^API/.test(c));
    const createdFor = (/** @type {string} */ key) =>
        set.tasks
            .filter((t) => t.address.startsWith(`${milestone}.`) && t.builds === key)
            .flatMap((t) => createdFiles(root, t.creates ?? ''));
    // A file another row names belongs to that component: a task often writes one of another, such
    // as the changelog or a guide, beside the files of its own.
    const rowsAsRead = rowsWithFiles(set.mapRows, root);
    const namedElsewhere = (/** @type {string} */ key) =>
        new Set(
            rowsAsRead
                .filter((row) => row.address.replace(/`/g, '') !== `map:${key}`)
                .flatMap((row) => row.files.filter((f) => f.there).map((f) => f.path)),
        );
    const seen = new Set();
    let count = 0;
    const out = lines.map((line, i) => {
        if (i <= headerAt + 1) return line;
        const cells = cellsOf(line);
        const key = (cells[0] ?? '').replace(/`/g, '').replace(/^map:/, '');
        if (!(cells[0] ?? '').replace(/`/g, '').startsWith('map:') || !keys.has(key)) return line;
        seen.add(key);
        count++;
        cells[providesAt] = providesOf(set, key, held, wantedFor(key, cells[providesAt] ?? ''));
        const where = rowPath(cells[whereAt] ?? '');
        if (first && where !== null && apiAt !== -1)
            cells[apiAt] = currentNames(
                root,
                where,
                cells[apiAt],
                createdFor(key),
                namedElsewhere(key),
            );
        return `| ${cells.join(' | ')} |`;
    });
    const rows = [];
    for (const key of keys) {
        if (seen.has(key) || headerAt === -1) continue;
        const provides = providesOf(set, key, held, wantedFor(key, ''));
        rows.push(newRow(header, key, createdFor(key), namedElsewhere(key), provides));
        count++;
    }
    let end = out.length;
    while (end > 0 && out[end - 1].trim() === '') end--;
    return {
        text: [
            ...out.slice(0, end),
            ...rows,
            ...out.slice(end),
        ].join('\n'),
        count,
    };
}

// ───────────────────────────────────────────────────────────────────────────
// Was Lines
// ───────────────────────────────────────────────────────────────────────────

/**
 * Removes the `Was` lines of every unit the map now records at its revision.
 *
 * @param {string} dir - The folder of the workspace.
 * @returns {number} Lines removed.
 */
function dropWasLines(dir) {
    const set = loadDocSet(dir);
    let removed = 0;
    for (const [address, units] of set.units) {
        const unit = units[0];
        if (!/^- Was \(rev \d+\): /m.test(unit.text)) continue;
        const rev = revisionOf(unit.text)?.rev ?? 1;
        if ((set.mapRevs.get(address) ?? 0) < rev) continue;
        const file = path.join(dir, unit.file);
        const kept = unit.text.split('\n').filter((l) => !/^- Was \(rev \d+\): /.test(l));
        removed += unit.text.split('\n').length - kept.length;
        const text = /** @type {string} */ (readTextIfPresent(file));
        const after = text.replace(unit.text, () => kept.join('\n'));
        patiently(() => overwrite(file, after));
    }
    return removed;
}

// ───────────────────────────────────────────────────────────────────────────
// Main
// ───────────────────────────────────────────────────────────────────────────

/**
 * Writes a file only when its text changed, so a second run leaves every byte as it was.
 *
 * @param {string} file
 * @param {string} before
 * @param {string} after
 */
function writeIfChanged(file, before, after) {
    if (after !== before) patiently(() => overwrite(file, after));
}

/**
 * Writes `memory/map.md` with its title and table header when the workspace has none, from the
 * map template of the engine; nothing is written when the template cannot be read.
 *
 * @param {string} mapPath
 * @returns {void}
 */
function writeEmptyMap(mapPath) {
    try {
        const template = fs.readFileSync(
            path.join(__dirname, '..', 'templates', 'set', 'map.md'),
            'utf8',
        );
        const head = template
            .split('\n')
            .filter((l) => !/^<!--/.test(l) && !/^\| map:\{key\}/.test(l))
            .join('\n')
            .replace(/\n{3,}/g, '\n\n');
        fs.mkdirSync(path.dirname(mapPath), {
            recursive: true,
        });
        patiently(() => overwrite(mapPath, `${head.trimEnd()}\n`));
    } catch {
        // no template to copy from: the rows are reported as zero, as before
    }
}

/**
 * Records one milestone as built.
 *
 * @param {string} dir - The folder of the workspace.
 * @param {string} milestone
 * @returns {number} Exit code.
 */
function markBuilt(dir, milestone) {
    const set = loadDocSet(dir);
    const m = set.milestones.find((x) => x.address === milestone);
    if (!m) {
        console.error(`[mark-built] ${milestone} is not a milestone of plan.md.`);
        return 1;
    }
    const statePath = path.join(dir, 'memory', 'state.md');
    const readState = () => readTextIfPresent(statePath) ?? '# State\n';
    const done = doneAddresses(readState());
    const undone = set.tasks.filter(
        (t) =>
            t.address.startsWith(`${milestone}.`) &&
            (t.priority === 'must' || t.priority === 'should') &&
            !done.has(t.address),
    );
    if (undone.length > 0) {
        console.error(
            `[mark-built] ${milestone} is not built: ${undone.map((t) => t.address).join(', ')} ${undone.length === 1 ? 'has' : 'have'} no Done line in memory/state.md. Nothing was written.`,
        );
        return 1;
    }
    const first = !done.has(milestone);
    done.add(milestone);

    const changesPath = path.join(dir, 'changes.md');
    let changes = 0;
    const changesText = readTextIfPresent(changesPath);
    if (changesText !== null) {
        const built = set.changes
            .filter((c) => c.builtBy.includes(milestone) && c.builtBy.every((b) => done.has(b)))
            .map((c) => c.address);
        const result = withChangesBuilt(changesText, built);
        changes = result.count;
        writeIfChanged(changesPath, changesText, result.text);
    }

    const mapPath = path.join(dir, 'memory', 'map.md');
    let rows = 0;
    if (!fs.existsSync(mapPath)) writeEmptyMap(mapPath);
    const mapText = readTextIfPresent(mapPath);
    if (mapText !== null) {
        const result = withMap(set, mapText, milestone, done, {
            root: resolveProjectRoot(),
            first,
        });
        rows = result.count;
        writeIfChanged(mapPath, mapText, result.text);
    }

    const was = dropWasLines(dir);
    // The Done line is written last: until it stands, the milestone is not recorded, so a run that
    // breaks off leaves the next one to write what is missing.
    const state = readState();
    fs.mkdirSync(path.dirname(statePath), {
        recursive: true,
    });
    writeIfChanged(
        statePath,
        state,
        withoutOpenLines(withDoneLine(state, milestone, m.worksAfter ?? 'built'), milestone),
    );
    console.log(
        `${milestone} built: map ${rows} rows, ${changes} changes built, ${was} Was lines removed`,
    );
    return 0;
}

/**
 * Entry point.
 *
 * @returns {number} Exit code: 0 when recorded or the workspace is not registered, else 1.
 */
function main() {
    const where = locateSet();
    if (!where.isSet || !where.dir) {
        console.log(notSetLine('mark-built', where.name));
        return 0;
    }
    const milestone = process.argv.slice(2).find((a) => !a.startsWith('--'));
    if (!milestone) {
        console.error('[mark-built] Usage: mark-built <milestone>');
        return 1;
    }
    return markBuilt(where.dir, milestone);
}

runMain('mark-built', main);
