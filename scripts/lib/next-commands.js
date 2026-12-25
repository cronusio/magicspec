// @ts-check
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const git = require('./git-utils');
const { doneAddresses } = require('./doc-set-state');
const { holdsUnjudged, newestVerdict } = require('./review-scope');
const { SCENARIO_HEADING_RE, recognisedLines, scenarioFiles } = require('./simulation-findings');
const { normalizePath, STATE_DIR_NAME } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// THE COMMANDS BESIDE THE NEXT STEP (What the State Makes Worthwhile Now)
// ═══════════════════════════════════════════════════════════════════════════
//
// The pipeline requires one next step; some other commands are worth running at the same moment
// and no stage requires them. Each has a condition read from the working tree and the records,
// and at most three are named. Nothing here writes, and a record that cannot be read costs its
// own suggestion only.

const MOST = 3;

const MANIFESTS =
    /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.(lock|toml)|go\.(mod|sum)|requirements[\w-]*\.txt|pyproject\.toml|poetry\.lock|Gemfile\.lock|composer\.lock|pom\.xml|build\.gradle(\.kts)?)$/;

/** The groups of `package.json` that name what the project depends on. */
const PACKAGE_GROUPS = [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'optionalDependencies',
];

/**
 * @typedef {object} Context
 * @property {string} projectRoot
 * @property {string} wsDir - Absolute folder of the workspace.
 * @property {string} workflow - The workflow that is finalized.
 * @property {string | null} handoff - The command of the handoff line.
 * @property {string[]} written - Project-relative files that are no built work: the changelog and the version.
 */

/** @typedef {{ command: string, reason: string }} Suggestion */

/**
 * @param {string} file
 * @returns {string} The text of the file, empty when it cannot be read.
 */
function textOf(file) {
    try {
        return fs.readFileSync(file, 'utf8');
    } catch {
        return '';
    }
}

/**
 * @param {string} projectRoot
 * @param {string} file - Absolute.
 * @returns {string} The text as the last commit holds the file, empty when it holds none.
 */
function committed(projectRoot, file) {
    return git.headText(projectRoot, normalizePath(path.relative(projectRoot, file))) ?? '';
}

/**
 * @param {string} text - `changes.md`.
 * @returns {Set<string>} The changes recorded `built`.
 */
function builtChanges(text) {
    const built = new Set();
    for (const block of text.split(/^## /m).slice(1)) {
        const id = /^(C\d+)\b/.exec(block);
        if (id && /^- Status: built\b/m.test(block)) built.add(id[1]);
    }
    return built;
}

/**
 * @param {Set<string>} now
 * @param {Set<string>} before
 * @returns {string[]} What is in `now` and not in `before`, in order.
 */
function added(now, before) {
    return [
        ...now,
    ].filter((entry) => !before.has(entry));
}

/**
 * @param {string[]} records
 * @returns {string} The records named, with the verb that agrees: `M1 was`, `M1, M2 were`.
 */
function named(records) {
    return `${records.join(', ')} ${records.length > 1 ? 'were' : 'was'}`;
}

/**
 * @param {string} projectRoot
 * @param {string[]} changed - Changed paths.
 * @returns {boolean} Whether what the project depends on changed.
 */
function dependenciesChanged(projectRoot, changed) {
    return changed.some((rel) => {
        if (MANIFESTS.test(rel)) return true;
        if (path.posix.basename(rel) !== 'package.json') return false;
        const groups = (/** @type {string} */ text) => {
            try {
                const data = JSON.parse(text);
                return JSON.stringify(PACKAGE_GROUPS.map((group) => data[group] ?? null));
            } catch {
                return '';
            }
        };
        const before = git.headText(projectRoot, rel);
        return groups(before ?? '{}') !== groups(textOf(path.join(projectRoot, rel)) || '{}');
    });
}

/**
 * The scenarios of one file that were not run since their milestone was built: never run, or
 * last run before the day the `Done` line of the milestone was committed.
 *
 * @param {string} text - A scenario file.
 * @param {(milestone: string) => string | null} builtOn - The day a done milestone was recorded,
 *   null for one that is not done.
 * @returns {string | null} The milestone of the first such scenario.
 */
function staleMilestone(text, builtOn) {
    let milestone = null;
    for (const line of recognisedLines(text.replace(/\r\n/g, '\n'))) {
        if (SCENARIO_HEADING_RE.test(line)) milestone = null;
        const named = /^\*\*Milestone:\*\*\s*(M\d+)/.exec(line);
        if (named) milestone = named[1];
        const run = /^\*\*Last run:\*\*\s*(never|\d{4}-\d{2}-\d{2})/.exec(line);
        if (!run || !milestone) continue;
        const day = builtOn(milestone);
        if (day && (run[1] === 'never' || run[1] < day)) return milestone;
    }
    return null;
}

/**
 * @param {Date} date
 * @returns {string} The day where the person is, as a scenario's `Last run` and a commit date it.
 */
function localDay(date) {
    const two = (/** @type {number} */ n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/**
 * @param {Context} context
 * @param {Set<string>} done
 * @returns {Suggestion[]} One `simulate {area}` for the first area whose scenarios are behind.
 */
function scenarioRun(context, done) {
    const state = normalizePath(
        path.relative(context.projectRoot, path.join(context.wsDir, 'memory', 'state.md')),
    );
    const today = localDay(new Date());
    // One read of the live state's history serves every milestone, and none where no scenario asks.
    /** @type {Map<string, string> | undefined} */
    let history;
    const builtOn = (/** @type {string} */ milestone) => {
        if (!done.has(milestone)) return null;
        history ??= git.addedDays(context.projectRoot, state);
        for (const [line, day] of history) if (doneAddresses(line).has(milestone)) return day;
        return today;
    };
    for (const { area, file } of scenarioFiles(context.wsDir)) {
        const milestone = staleMilestone(textOf(file), builtOn);
        if (milestone)
            return [
                {
                    command: `simulate ${area}`,
                    reason: `${milestone} was built after the last run of its scenarios`,
                },
            ];
    }
    return [];
}

/**
 * @param {Context} context
 * @param {Set<string>} done
 * @returns {Suggestion[]} The `goal` that carries the remaining work, when more than one stage of
 *   the plan remains.
 */
function remainingGoal(context, done) {
    const plan = textOf(path.join(context.wsDir, 'plan.md'));
    const open = [
        ...plan.matchAll(/^## (M\d+)\b/gm),
    ]
        .map((m) => m[1])
        .filter((milestone) => !done.has(milestone));
    if (open.length > 1)
        return [
            {
                command: 'goal plan',
                reason: `${open.length} milestones remain and goal builds them without pausing`,
            },
        ];
    if (open.length === 0) return [];
    let stacks = [];
    try {
        stacks = fs.readdirSync(path.join(context.wsDir, 'stack'));
    } catch {
        // No stack layer yet: no task file either.
    }
    const tasked = stacks.some((stack) =>
        fs.existsSync(path.join(context.wsDir, 'stack', stack, 'tasks', `${open[0]}.md`)),
    );
    return tasked
        ? []
        : [
              {
                  command: `goal ${open[0]}`,
                  reason: `${open[0]} still needs its tasks and its build`,
              },
          ];
}

/**
 * @param {string} projectRoot
 * @returns {boolean} Whether the project holds documentation: a `docs/` folder or a readme.
 */
function keepsDocumentation(projectRoot) {
    try {
        return fs
            .readdirSync(projectRoot)
            .some((name) => name === 'docs' || /^readme(\.\w+)?$/i.test(name));
    } catch {
        return false;
    }
}

/**
 * @param {string} projectRoot
 * @param {string} wsDir
 * @param {string[]} built - The files of the uncommitted work.
 * @returns {boolean} Whether one of them is not as a review judged it. What was judged and cannot be
 *   read counts as nothing judged: the review is offered.
 */
function unjudged(projectRoot, wsDir, built) {
    try {
        return holdsUnjudged(projectRoot, wsDir, built);
    } catch {
        return true;
    }
}

/**
 * @param {string} wsDir
 * @returns {string | null} The number of the newest review of a diff when it ended in a fail; null
 *   otherwise, and when the records cannot be read.
 */
function failedReview(wsDir) {
    try {
        const newest = newestVerdict(wsDir);
        return newest?.verdict === 'fail' ? newest.record : null;
    } catch {
        return null;
    }
}

/**
 * What carries the uncommitted work on: its commit, after a review of what none judged. While the
 * newest review failed the commit is not offered, but a new review once the work changed, and
 * before that the repair, unless a change already records it.
 *
 * @param {Context} context
 * @param {string[]} built - The files of the uncommitted work.
 * @returns {Suggestion[]}
 */
function carryingOn({ projectRoot, wsDir }, built) {
    if (built.length === 0) return [];
    const failed = failedReview(wsDir);
    const commit = {
        command: 'ship commit',
        reason: 'built work is not committed',
    };
    if (unjudged(projectRoot, wsDir, built)) {
        const reason = failed
            ? `${failed} failed and the work changed since`
            : 'check the diff before that commit';
        return [
            ...(failed
                ? []
                : [
                      commit,
                  ]),
            {
                command: 'review diff',
                reason,
            },
        ];
    }
    if (!failed)
        return [
            commit,
        ];
    const recorded = new RegExp(`^- Source:.*\\b${failed}\\b`, 'm');
    return recorded.test(textOf(path.join(wsDir, 'changes.md')))
        ? []
        : [
              {
                  command: `fix ${failed}`,
                  reason: 'the review of the uncommitted work failed',
              },
          ];
}

/**
 * @param {Context} context
 * @returns {Suggestion[]} The suggestions the working tree calls for, in the order of their kinds.
 */
function fromWorkingTree(context) {
    const { projectRoot, wsDir } = context;
    const stateFile = path.join(wsDir, 'memory', 'state.md');
    const done = doneAddresses(textOf(stateFile));
    if (!git.isGitRepo(projectRoot))
        return [
            ...scenarioRun(context, done),
            ...remainingGoal(context, done),
        ];

    const changed = git.changedPaths(projectRoot);
    const built = changed.filter(
        (rel) => !rel.startsWith(`${STATE_DIR_NAME}/`) && !context.written.includes(rel),
    );
    const recorded = added(done, doneAddresses(committed(projectRoot, stateFile))).filter((a) =>
        /^M\d+$/.test(a),
    );
    const changesFile = path.join(wsDir, 'changes.md');
    const finished = added(
        builtChanges(textOf(changesFile)),
        builtChanges(committed(projectRoot, changesFile)),
    );
    const documentationBehind =
        keepsDocumentation(projectRoot) &&
        !built.some((rel) => rel.startsWith('docs/') || /(^|\/)readme(\.\w+)?$/i.test(rel));

    const found = [
        ...carryingOn(context, built),
        ...scenarioRun(context, done),
    ];
    if (recorded.length > 0)
        found.push({
            command: 'measure health',
            reason: `${named(recorded)} recorded done`,
        });
    if (finished.length > 0 && documentationBehind)
        found.push({
            command: 'docs sync',
            reason: `${named(finished)} built and no documentation changed`,
        });
    if (dependenciesChanged(projectRoot, changed))
        found.push({
            command: 'measure security',
            reason: 'the dependencies changed',
        });
    found.push(...remainingGoal(context, done));
    return found;
}

/**
 * @param {Context} context
 * @returns {Suggestion[]} At most three commands worth running now, none of them the one that was
 *   just finalized or the one the handoff line names. The repair of a failed review stays beside a
 *   handoff to `fix`, which names it for another matter.
 */
function besideCommands(context) {
    return fromWorkingTree(context)
        .filter(({ command }) => {
            const [name] = command.split(' ');
            return name !== context.workflow && (name === 'fix' || name !== context.handoff);
        })
        .slice(0, MOST);
}

module.exports = {
    besideCommands,
};
