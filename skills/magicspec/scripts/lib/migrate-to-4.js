// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { loadDocSet, checkDocSet, locateSet } = require('../check-docs');
const {
    resolveProjectRoot,
    resolveDesignRoot,
    registeredWorkspaceNames,
    walkFiles,
    normalizePath,
    executorHint,
    STATE_DIR_NAME,
    ARCHIVES_DIR_NAME,
    LEGACY_STATE_DIR_NAME,
} = require('../utils');
const { NEXT_TREE, MOVED_FILES, moveInFlight } = require('./doc-set-state');
const { SIMULATIONS_DIR, SCENARIO_HEADING_RE, recognisedLines } = require('./simulation-findings');
const { unlinkWorkspaceRow } = require('./sync-registry');

// ═══════════════════════════════════════════════════════════════════════════
// THE MOVE TO 4.0 (one 3.x workspace to the document set)
// ═══════════════════════════════════════════════════════════════════════════
//
// The set is written into `next/` of the workspace by the analysis, never by a text
// transformation here: this module only previews the move, moves files and takes the link to the
// registry that left out of the global registry's row. Its state is read from the files and never
// from a log, so a run that was interrupted continues where they stand. The 3.x files leave for
// `archives/3x/` first, then the set comes out of `next/`, `product.md` first, and the format is
// set last. The order is what makes the state readable: `product.md` in the workspace and no
// longer in `next/` means the set is on its way up.
//
// The workspace keeps no archive of its own besides `archives/3x/`: its earlier `archives/` go
// there too (`archives/tasks/` as `archives/3x/archives/tasks/`). Once no registered workspace is
// left on the 3.x layout, the root files of the state folder follow: the engine snapshot of the
// global registry is carried into the `engineVersion` key of the registry of workspaces, and the
// global registry, the global constitution and the context file go to `.archives/3x/` of the state
// folder, a name no workspace can take. A workspace already in the format has the same moves planned
// for what remains of them.

/**
 * Where each file of a 3.x workspace goes in the 4.0 layout. The dry run prints it and the
 * apply step takes from it what stays where it is, so the two cannot disagree. A file with no
 * row has no 4.0 place and is kept under `archives/3x/`.
 *
 * @type {ReadonlyArray<{ match: RegExp, place?: string, stays?: boolean }>}
 */
const PLACES = Object.freeze([
    {
        match: new RegExp(`^${SIMULATIONS_DIR}(/|$)`),
        stays: true,
    },
    {
        match: /^RULES\.md$/,
        place: 'rules.md',
    },
    {
        match: /^specifications\/l1-[^/]+\.md$/,
        place: 'spec/{key}.md, product.md',
    },
    {
        match: /^specifications\/l\d+-[^/]+\.md$/,
        place: 'stack/{stack}/bind/{key}.md, profile.md, deps.md',
    },
    {
        match: /^PLAN\.md$/,
        place: 'plan.md',
    },
    {
        match: /^(TASKS\.md|tasks\/phase-[^/]+\.md)$/,
        place: 'stack/{stack}/tasks/M{n}.md',
    },
    {
        match: /^STATE\.md$/,
        place: 'memory/state.md, memory/goal.md',
    },
]);

/** Entries only a 3.x workspace has at its root, compared by their exact spelling. */
const OLD_LAYOUT = Object.freeze([
    'INDEX.md',
    'RULES.md',
    'PLAN.md',
    'TASKS.md',
    'STATE.md',
    'specifications',
]);

/** The document every set starts with; it is moved up first. */
const FIRST_DOCUMENT = 'product.md';

/** The folder of a workspace that holds its earlier archives until the move. */
const ARCHIVES = 'archives';

/** The global registry, which states the engine snapshot. */
const GLOBAL_REGISTRY = 'INDEX.md';

/** Where the root files go: `3x/` of the engine's own archive folder of the state folder. */
const ROOT_MOVED_FILES = `${ARCHIVES_DIR_NAME}/3x`;

/** The 3.x files at the root of the state folder that leave it with the last 3.x workspace. */
const ROOT_FILES = Object.freeze([
    GLOBAL_REGISTRY,
    'RULES.md',
    'CONTEXT.md',
]);

/** The key of the registry of workspaces that holds the engine snapshot. */
const SNAPSHOT_KEY = 'engineVersion';

/** The engine snapshot as the global registry states it. */
const SNAPSHOT_RE = /^\*\*Engine Version:\*\*[ \t]*(\S+)/m;

const ABSENT = `${NEXT_TREE}/: absent — write it with /magicspec analyze first-time`;
const UNDER_WAY = `  A move is under way: the files already moved are under ${MOVED_FILES}/.`;

/**
 * @typedef {{ name: string, dir: string, designAbs: string }} Workspace
 * @typedef {{ from: string, to: string }} Move
 * @typedef {[string, string]} Pair - The path of an entry and the path it moves to.
 * @typedef {{ moves: Move[], conflicts: string[], emptied: string[] }} Plan
 * @typedef {{ version: string, held: string | null }} Snapshot - The engine version the global
 *   registry states and the one the registry of workspaces already holds, if any.
 * @typedef {Plan & { snapshot: Snapshot | null }} RootPlan
 */

// ───────────────────────────────────────────────────────────────────────────
// Reading The Workspace
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} dir
 * @returns {string[]} The names in a folder, sorted; none when it is not there.
 */
function namesIn(dir) {
    try {
        return fs.readdirSync(dir).sort();
    } catch {
        return [];
    }
}

/**
 * @param {string} entry - A name at the root of a workspace.
 * @returns {boolean} True when the move leaves it where it is.
 */
function stays(entry) {
    return entry === NEXT_TREE || PLACES.some((p) => p.stays && p.match.test(entry));
}

/**
 * Whether the set is on its way out of `next/`: the move is in flight, the first document has
 * arrived and nothing of the 3.x layout is left at the root.
 *
 * @param {Workspace} ws
 * @returns {boolean}
 */
function movingUp(ws) {
    if (!moveInFlight(ws.dir, ws.name)) return false;
    const root = namesIn(ws.dir);
    return (
        root.includes(FIRST_DOCUMENT) &&
        !namesIn(path.join(ws.dir, NEXT_TREE)).includes(FIRST_DOCUMENT) &&
        !root.some((name) => OLD_LAYOUT.includes(name))
    );
}

/**
 * The state of the new tree, by the checker.
 *
 * @param {Workspace} ws
 * @returns {{ present: boolean, findings: string[] }}
 */
function readNextTree(ws) {
    const dir = path.join(ws.dir, NEXT_TREE);
    if (!fs.existsSync(dir))
        return {
            present: false,
            findings: [],
        };
    // The checker reports a folder without a product file, so an empty `next/` is never clean.
    return {
        present: true,
        findings: checkDocSet(loadDocSet(dir)).findings,
    };
}

/**
 * @param {{ present: boolean, findings: string[] }} next
 * @returns {string[]} The lines that report the new tree.
 */
function nextTreeLines(next) {
    if (!next.present)
        return [
            ABSENT,
        ];
    if (next.findings.length === 0)
        return [
            `${NEXT_TREE}/: clean`,
        ];
    return [
        `${NEXT_TREE}/: ${next.findings.length} findings`,
        ...next.findings.map((finding) => `  ${finding}`),
    ];
}

// ───────────────────────────────────────────────────────────────────────────
// The Preview
// ───────────────────────────────────────────────────────────────────────────

/**
 * The earlier archives of a workspace and where they go: each entry of `archives/` except the
 * folder the move writes into goes under `archives/3x/archives/`.
 *
 * @param {string} dir - The folder of the workspace.
 * @returns {Pair[]}
 */
function archivePairs(dir) {
    const archive = path.join(dir, ARCHIVES);
    return namesIn(archive)
        .filter((name) => name !== path.basename(MOVED_FILES))
        .map((name) => [
            path.join(archive, name),
            path.join(dir, MOVED_FILES, ARCHIVES, name),
        ]);
}

/**
 * One line per file of the 3.x layout with its place; each entry of the earlier archives is one
 * line.
 *
 * @param {Workspace} ws
 * @returns {string[]}
 */
function mappingLines(ws) {
    const skipped = new Set(
        [
            NEXT_TREE,
            ARCHIVES,
        ].map((name) => path.join(ws.dir, name)),
    );
    const files = walkFiles(ws.dir, {
        skipDir: (_entry, abs) => skipped.has(abs),
    })
        .map((abs) => normalizePath(path.relative(ws.dir, abs)))
        .sort();
    const lines = files.map((rel) => {
        const row = PLACES.find((p) => p.match.test(rel));
        if (row?.stays) return `  ${rel} → ${rel} (stays)`;
        return `  ${rel} → ${row?.place ?? `${MOVED_FILES}/${rel}`}`;
    });
    return [
        ...lines,
        ...archiveLines(ws),
    ];
}

/**
 * @param {Workspace} ws
 * @returns {string[]} One line per entry of the earlier archives, with its place.
 */
function archiveLines(ws) {
    return archivePairs(ws.dir).map(([from, to]) => pairLine(ws.dir, from, to));
}

/**
 * @param {string} base - The folder the paths are shown relative to.
 * @param {string} from
 * @param {string} to
 * @returns {string} The line of one move.
 */
function pairLine(base, from, to) {
    return `  ${relativeTo(base, from)} → ${relativeTo(base, to)}`;
}

/**
 * @param {string} base
 * @param {string} abs
 * @returns {string} The path of `abs` from `base`, with forward slashes.
 */
function relativeTo(base, abs) {
    return normalizePath(path.relative(base, abs));
}

/**
 * @param {Workspace} ws
 * @returns {string[]} The specifications of the workspace: each is split by judgement.
 */
function specificationsOf(ws) {
    return namesIn(path.join(ws.dir, 'specifications')).filter((name) => name.endsWith('.md'));
}

/**
 * The scenarios of one file whose `Verifies` names a 3.x specification.
 *
 * @param {string} text - The content of a scenario file.
 * @returns {string[]} Their identifiers, in file order.
 */
function scenariosCitingSpecifications(text) {
    const raw = text.replace(/\r\n/g, '\n').split('\n');
    const found = new Set();
    let scenario = null;
    for (const [index, line] of recognisedLines(raw.join('\n')).entries()) {
        const heading = SCENARIO_HEADING_RE.exec(line);
        if (heading) scenario = heading[1];
        else if (
            scenario &&
            line.startsWith('**Verifies:**') &&
            /\bl\d+-[\w-]+\.md\b/.test(raw[index])
        )
            found.add(scenario);
    }
    return [
        ...found,
    ];
}

/**
 * @param {Workspace} ws
 * @returns {string[]} One line per scenario to rewrite.
 */
function scenarioLines(ws) {
    const dir = path.join(ws.dir, SIMULATIONS_DIR);
    return namesIn(dir)
        .filter((name) => name.endsWith('.md'))
        .flatMap((name) =>
            scenariosCitingSpecifications(fs.readFileSync(path.join(dir, name), 'utf8')).map(
                (id) => `  scenario to rewrite: ${SIMULATIONS_DIR}/${name} ${id}`,
            ),
        );
}

/**
 * Prints what the apply step would do. Writes nothing.
 *
 * @param {Workspace} ws
 * @returns {number} Exit code.
 */
function preview(ws) {
    const lines = [
        headline(ws),
    ];
    if (movingUp(ws)) {
        lines.push(
            ...rootLines(ws),
            `${NEXT_TREE}/: partly moved into the workspace — run the apply step to finish the move`,
        );
    } else {
        if (moveInFlight(ws.dir, ws.name)) lines.push(UNDER_WAY);
        lines.push(
            ...mappingLines(ws),
            ...specificationsOf(ws).map((name) => `  split by the reverse mode: ${name}`),
            ...scenarioLines(ws),
            ...rootLines(ws),
            ...nextTreeLines(readNextTree(ws)),
        );
    }
    console.log(lines.join('\n'));
    return 0;
}

/**
 * @param {Workspace} ws
 * @returns {string} The first line of every dry run.
 */
function headline(ws) {
    return `Migration to 4.0 of ${ws.name} (dry run — nothing changes without --apply):`;
}

/**
 * The root files of the state folder as the dry run shows them: the files that go, and the
 * engine snapshot that is carried first. Nothing while another workspace is on the 3.x layout.
 *
 * @param {Workspace} ws
 * @returns {string[]}
 */
function rootLines(ws) {
    const plan = rootPlan(ws);
    if (!plan) return [];
    const lines = [
        ...plan.moves.map(({ from, to }) => pairLine(ws.designAbs, from, to)),
        ...plan.conflicts.map(
            (to) => `  ${relativeTo(ws.designAbs, to)} is there: the move would write over it`,
        ),
    ];
    if (plan.snapshot) {
        const { version, held } = plan.snapshot;
        const kept = held === null ? '' : ` (kept: the key already holds ${held})`;
        lines.push(
            `  Engine Version ${version} of INDEX.md → ${SNAPSHOT_KEY} of workspace.json${kept}`,
        );
    }
    if (lines.length === 0) return [];
    return [
        `${STATE_DIR_NAME}/ (once no 3.x workspace is left):`,
        ...lines,
    ];
}

// ───────────────────────────────────────────────────────────────────────────
// The Moves
// ───────────────────────────────────────────────────────────────────────────

/**
 * Plans the move of one entry. A folder that is already there is merged into, so a move that
 * stopped inside it continues; a file that is already there is a conflict.
 *
 * @param {string} from - The entry.
 * @param {string} to - Its new path.
 * @param {Plan} plan
 * @returns {void}
 */
function planEntry(from, to, plan) {
    if (!fs.existsSync(to)) {
        plan.moves.push({
            from,
            to,
        });
    } else if (fs.statSync(from).isDirectory() && fs.statSync(to).isDirectory()) {
        for (const name of namesIn(from))
            planEntry(path.join(from, name), path.join(to, name), plan);
        plan.emptied.push(from);
    } else {
        plan.conflicts.push(to);
    }
}

/**
 * @param {Pair[]} pairs - The entries and their new paths, in the order they are moved.
 * @returns {Plan}
 */
function planMoves(pairs) {
    /** @type {Plan} */
    const plan = {
        moves: [],
        conflicts: [],
        emptied: [],
    };
    for (const [from, to] of pairs) planEntry(from, to, plan);
    return plan;
}

/**
 * @param {string} fromDir
 * @param {string} toDir
 * @param {string[]} names - Entries of `fromDir`, in the order they are moved.
 * @returns {Plan} The move of each entry to the same name in `toDir`.
 */
function planNamed(fromDir, toDir, names) {
    return planMoves(
        names.map((name) => [
            path.join(fromDir, name),
            path.join(toDir, name),
        ]),
    );
}

/**
 * @param {{ moves: Move[], emptied: string[] }} plan - A plan without a conflict.
 * @returns {void}
 */
function carryOut(plan) {
    for (const { from, to } of plan.moves) {
        fs.mkdirSync(path.dirname(to), {
            recursive: true,
        });
        fs.renameSync(from, to);
    }
    for (const dir of plan.emptied) fs.rmdirSync(dir);
}

/**
 * The 3.x files of a workspace and its earlier archives, all under `archives/3x/`.
 *
 * @param {Workspace} ws
 * @returns {Plan}
 */
function oldFilesPlan(ws) {
    const plan = planNamed(
        ws.dir,
        path.join(ws.dir, MOVED_FILES),
        namesIn(ws.dir).filter((name) => !stays(name) && name !== ARCHIVES),
    );
    const archives = planMoves(archivePairs(ws.dir));
    return {
        moves: [
            ...plan.moves,
            ...archives.moves,
        ],
        conflicts: [
            ...plan.conflicts,
            ...archives.conflicts,
        ],
        emptied: [
            ...plan.emptied,
            ...archives.emptied,
        ],
    };
}

/**
 * The moves out of `next/`, the first document ahead of the rest.
 *
 * @param {Workspace} ws
 * @param {(name: string) => boolean} [take] - Which entries to plan.
 */
function newTreePlan(ws, take = () => true) {
    const dir = path.join(ws.dir, NEXT_TREE);
    const names = namesIn(dir).filter(take);
    const ordered = [
        ...names.filter((name) => name === FIRST_DOCUMENT),
        ...names.filter((name) => name !== FIRST_DOCUMENT),
    ];
    return planNamed(dir, ws.dir, ordered);
}

// ───────────────────────────────────────────────────────────────────────────
// The Registry Of Workspaces
// ───────────────────────────────────────────────────────────────────────────

/**
 * @param {string} designAbs - The state folder.
 * @returns {{ file: string, text: string, registry: any }} The registry of workspaces.
 */
function readRegistry(designAbs) {
    const file = path.join(designAbs, 'workspace.json');
    const text = fs.readFileSync(file, 'utf8');
    return {
        file,
        text,
        registry: JSON.parse(text),
    };
}

/**
 * Changes the registry of workspaces and writes it back, keeping the file's indentation and
 * line ends.
 *
 * @param {string} designAbs - The state folder.
 * @param {(registry: any) => void} change
 * @returns {void}
 */
function changeRegistry(designAbs, change) {
    const { file, text, registry } = readRegistry(designAbs);
    change(registry);
    const indent = /^[ \t]+/m.exec(text)?.[0] ?? '  ';
    const body = `${JSON.stringify(registry, null, indent)}\n`;
    const temp = `${file}.tmp`;
    fs.writeFileSync(temp, text.includes('\r\n') ? body.replace(/\n/g, '\r\n') : body);
    fs.renameSync(temp, file);
}

/**
 * Sets `"format": "4"` on the workspace's entry.
 *
 * @param {Workspace} ws
 * @returns {void}
 */
function setFormat(ws) {
    changeRegistry(ws.designAbs, (registry) => {
        registry.workspaces[ws.name].format = '4';
    });
}

// ───────────────────────────────────────────────────────────────────────────
// The Root Files
// ───────────────────────────────────────────────────────────────────────────

/**
 * The engine version the global registry states, unless the registry of workspaces holds it.
 *
 * @param {string} designAbs - The state folder.
 * @param {any} registry - The registry of workspaces.
 * @returns {Snapshot | null} Null when there is nothing to carry.
 */
function snapshotOf(designAbs, registry) {
    let text = '';
    try {
        text = fs.readFileSync(path.join(designAbs, GLOBAL_REGISTRY), 'utf8');
    } catch {
        return null;
    }
    const version = SNAPSHOT_RE.exec(text)?.[1];
    if (!version || registry[SNAPSHOT_KEY] === version) return null;
    return {
        version,
        held: typeof registry[SNAPSHOT_KEY] === 'string' ? registry[SNAPSHOT_KEY] : null,
    };
}

/**
 * The move of the root files of the state folder, with the snapshot that goes first. The
 * workspace is counted as moved, so the plan is the same before and after its format is set.
 *
 * @param {Workspace} ws
 * @returns {RootPlan | null} Null while another registered workspace is on the 3.x layout.
 */
function rootPlan(ws) {
    const { registry } = readRegistry(ws.designAbs);
    const left = registeredWorkspaceNames(registry).filter(
        (name) => name !== ws.name && String(registry.workspaces[name].format) !== '4',
    );
    if (left.length > 0) return null;
    const plan = planNamed(
        ws.designAbs,
        path.join(ws.designAbs, ROOT_MOVED_FILES),
        ROOT_FILES.filter((name) => fs.existsSync(path.join(ws.designAbs, name))),
    );
    return {
        ...plan,
        snapshot: snapshotOf(ws.designAbs, registry),
    };
}

/**
 * Carries the snapshot into the registry of workspaces, unless that already holds one, then
 * moves the root files.
 *
 * @param {Workspace} ws
 * @returns {string[]} The line that reports it; none when nothing was left to move.
 */
function moveRoot(ws) {
    const plan = rootPlan(ws);
    if (!plan) return [];
    const carried = plan.snapshot !== null && plan.snapshot.held === null;
    if (plan.snapshot && carried) {
        const { version } = plan.snapshot;
        changeRegistry(ws.designAbs, (registry) => {
            registry[SNAPSHOT_KEY] = version;
        });
    }
    carryOut(plan);
    if (plan.moves.length === 0 && !carried) return [];
    const snapshot = carried
        ? `, and the engine version is in ${SNAPSHOT_KEY} of workspace.json`
        : '';
    return [
        `[migrate] The 3.x root files of ${STATE_DIR_NAME}/ are under ${ROOT_MOVED_FILES}/${snapshot}.`,
    ];
}

/**
 * What keeps the move from starting: a new tree that is absent or has findings, or a file that
 * would land on another.
 *
 * @param {Workspace} ws
 * @returns {string[]} Lines to print; none when the move may start.
 */
function obstacles(ws) {
    const next = readNextTree(ws);
    if (!next.present || next.findings.length > 0) {
        const lines = nextTreeLines(next);
        if (moveInFlight(ws.dir, ws.name))
            lines.push(
                `The move is in flight: put ${NEXT_TREE}/ right, or the files of ${MOVED_FILES}/ back into the workspace.`,
            );
        return lines;
    }
    // Before the 3.x files have left, only the folders that stay can already hold a file of the
    // new tree, and the earlier archives are one of them: their folder stays and takes the move.
    return [
        ...conflictLines(ws.dir, [
            ...oldFilesPlan(ws).conflicts,
            ...newTreePlan(ws, (name) => stays(name) || name === ARCHIVES).conflicts,
        ]),
        ...rootConflictLines(ws),
    ];
}

/**
 * @param {string} base - The folder the paths are shown relative to.
 * @param {string[]} conflicts
 * @returns {string[]}
 */
function conflictLines(base, conflicts) {
    if (conflicts.length === 0) return [];
    const shown = conflicts.map((abs) => relativeTo(base, abs)).join(', ');
    return [
        `HALT: The move would write over ${shown}. Move that file aside, then run \`${executorHint()} migrate --to 4 --apply\` again.`,
    ];
}

/**
 * @param {Workspace} ws
 * @returns {string[]} The stop for a root file that would land on another; none without one.
 */
function rootConflictLines(ws) {
    return conflictLines(ws.designAbs, rootPlan(ws)?.conflicts ?? []);
}

/**
 * Moves the workspace to 4.0, or finishes a move that was interrupted.
 *
 * @param {Workspace} ws
 * @returns {number} Exit code.
 */
function apply(ws) {
    if (!movingUp(ws)) {
        const stop = obstacles(ws);
        if (stop.length > 0) {
            console.log(stop.join('\n'));
            return 1;
        }
        carryOut(oldFilesPlan(ws));
    }
    const up = newTreePlan(ws);
    if (up.conflicts.length > 0) {
        console.log(conflictLines(ws.dir, up.conflicts).join('\n'));
        return 1;
    }
    carryOut(up);
    const nextDir = path.join(ws.dir, NEXT_TREE);
    if (fs.existsSync(nextDir)) fs.rmdirSync(nextDir);
    // A run that resumed on the way up has not been through the check of the obstacles.
    const rootStop = rootConflictLines(ws);
    if (rootStop.length > 0) {
        console.log(rootStop.join('\n'));
        return 1;
    }
    // The workspace's registry has left, so the global row stops linking it. The format is set
    // after it, so an interrupted run comes back to both; what remains of the root files is then
    // the business of the workspace in the format.
    unlinkWorkspaceRow(ws.designAbs, ws.name);
    setFormat(ws);
    console.log(
        [
            `[migrate] ${ws.name} is a 4.0 workspace.`,
            ...moveRoot(ws),
        ].join('\n'),
    );
    return 0;
}

/**
 * A workspace already in the format: the dry run lists what remains of the 3.x layout, the apply
 * step moves it. Nothing remaining is one line.
 *
 * @param {Workspace} ws
 * @param {boolean} doApply
 * @returns {number} Exit code.
 */
function settle(ws, doApply) {
    const lines = [
        ...archiveLines(ws),
        ...rootLines(ws),
    ];
    if (lines.length === 0) {
        console.log(`[migrate] ${ws.name} is already a 4.0 workspace; nothing to do.`);
        return 0;
    }
    if (!doApply) {
        console.log(
            [
                headline(ws),
                `${ws.name} is already a 4.0 workspace; what remains of the 3.x layout:`,
                ...lines,
            ].join('\n'),
        );
        return 0;
    }
    const earlier = planMoves(archivePairs(ws.dir));
    const stop = [
        ...conflictLines(ws.dir, earlier.conflicts),
        ...rootConflictLines(ws),
    ];
    if (stop.length > 0) {
        console.log(stop.join('\n'));
        return 1;
    }
    carryOut(earlier);
    console.log(
        [
            `[migrate] ${ws.name} is already a 4.0 workspace; what remained of the 3.x layout is archived.`,
            ...moveRoot(ws),
        ].join('\n'),
    );
    return 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @param {{ apply: boolean }} options
 * @returns {number} Exit code.
 */
function moveTo4(options) {
    const projectRoot = resolveProjectRoot();
    if (fs.existsSync(path.join(projectRoot, LEGACY_STATE_DIR_NAME, 'workspace.json'))) {
        console.error(
            `HALT: This project uses the 2.x layout (${LEGACY_STATE_DIR_NAME}/). Run \`/magicspec migrate\` first, then the move to 4.0.`,
        );
        return 1;
    }
    const { designAbs } = resolveDesignRoot(projectRoot);
    const found = locateSet();
    let registered = [];
    try {
        registered = registeredWorkspaceNames(
            JSON.parse(fs.readFileSync(path.join(designAbs, 'workspace.json'), 'utf8')),
        );
    } catch {
        registered = [];
    }
    if (!found.name || !found.dir || !registered.includes(found.name)) {
        console.error(
            `HALT: The move to 4.0 needs a workspace registered in ${STATE_DIR_NAME}/workspace.json. Name one: \`${executorHint()} migrate --to 4 --workspace <name>\`.`,
        );
        return 1;
    }
    const ws = {
        name: found.name,
        dir: found.dir,
        designAbs,
    };
    try {
        if (found.isSet) return settle(ws, options.apply);
        return options.apply ? apply(ws) : preview(ws);
    } catch (err) {
        console.error(
            `HALT: The move of ${ws.name} failed: ${err.message}. Fix the cause and run \`${executorHint()} migrate --to 4 --apply\` again; it resumes from the files.`,
        );
        return 1;
    }
}

module.exports = {
    moveTo4,
};
