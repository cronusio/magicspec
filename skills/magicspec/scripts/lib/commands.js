'use strict';

const { STATE_DIR_NAME } = require('../utils');

// ═══════════════════════════════════════════════════════════════════════════
// COMMAND TABLE (the engine's command line contract)
// ═══════════════════════════════════════════════════════════════════════════
//
// One table names every command the executor runs, the options each one reads and
// the help it prints. The executor answers `--help` and rejects an unknown command, an
// unknown option, a missing value or a stray argument from this table before it starts
// the script, so a request for help or a typo never reaches code that writes. A script
// started by hand calls `guardArgv` first and gets the same answer.
//
// The table describes what the scripts already read; it grants nothing. A drift check in
// the harness compares each script's option literals with its entry, so a flag added to a
// script without an entry (or an entry without a reader) fails the suite.
//
// Option kinds:
//   bool      a switch, no value                 --json
//   value     a value, `--x v` or `--x=v`        --workspace
//   eq        a value, `--x=v` only              --name=web
//   space     a value, `--x v` only              --scope src
//   optSpace  an optional value, `--x [v]` only  --out [path]
//
// A last positional written with `...` takes every argument that follows.

/** Options the executor itself consumes for every command, before the table is read. */
const EXECUTOR_OPTIONS = Object.freeze([
    [
        '--workspace <name>',
        'Act on this workspace (default: the one in workspace.json)',
    ],
    [
        '--root <dir>',
        'Act on this project (default: found from the working directory)',
    ],
]);

/**
 * The commands of the skill that finalize. `finalize` accepts these, and a project script
 * accompanies one of them.
 *
 * @type {ReadonlySet<string>}
 */
const FINALIZING_COMMANDS = new Set([
    'spec',
    'plan',
    'task',
    'run',
    'rule',
    'fix',
    'simulate',
    'review',
    'measure',
    'ship',
    'docs',
]);

/** @type {Record<string, {summary: string, options?: Record<string, {kind: string, help: string, required?: boolean}>, positional?: string[], overflowHint?: string, provisions?: boolean, usesSqlite?: boolean}>} */
const COMMANDS = {
    'analyze-coverage': {
        summary: 'Report the requirements nothing observes and the files no map row holds.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
            '--scope': {
                kind: 'value',
                help: 'Comma-separated scope entries (default: the workspace scope)',
            },
        },
    },
    'build-spec-graph': {
        summary: 'Build the specification knowledge graph and print its summary.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print the whole graph as JSON (or write it with --out)',
            },
            '--out': {
                kind: 'optSpace',
                help: 'With --json: write the graph to a file (default: graph/query.json) and print one line',
            },
            '--html': {
                kind: 'optSpace',
                help: 'Write the interactive page (default: graph/graph.html)',
            },
        },
    },
    'check-bloat': {
        summary: 'Advisory: flag oversized component files, task files and working documents.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
        },
    },
    'check-docs': {
        summary: 'Check the document set of a workspace; one finding per line, exit 1 on findings.',
        options: {
            '--budget': {
                kind: 'value',
                help: 'Pack budget in tokens for the computed units of a task (default: 10000)',
            },
        },
    },
    'check-log': {
        summary:
            'Check that no change of a workspace went back in its statuses in the history of changes.md (open, placed, built; satisfied ends it).',
    },
    'check-prerequisites': {
        summary:
            'Pre-flight: engine integrity, projections, host projections, role registry and the document set.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON (what the workflows read)',
            },
            '--require-plan': {
                kind: 'bool',
                help: 'Fail when the workspace has no plan.md',
            },
            '--require-tasks': {
                kind: 'bool',
                help: 'Fail when the workspace has no task file',
            },
            '--require-specs': {
                kind: 'bool',
                help: 'Fail when the workspace has no component file',
            },
        },
    },
    checkpoint: {
        summary:
            'Record where a mutating command stands, so an interrupted run can be resumed. Always exits 0.',
        options: {
            '--start': {
                kind: 'bool',
                help: 'Start the record of a command (needs --command)',
            },
            '--command': {
                kind: 'value',
                help: 'With --start: the command name',
            },
            '--argument': {
                kind: 'value',
                help: 'With --start: the argument as entered (optional)',
            },
            '--nested': {
                kind: 'bool',
                help: 'With --start: write into the open record of goal or fix instead of replacing it',
            },
            '--step': {
                kind: 'value',
                help: 'Append a completed step to the open record',
            },
            '--files': {
                kind: 'value',
                help: 'With --step: comma-separated files the step wrote',
            },
            '--answer': {
                kind: 'value',
                help: 'With --step: "<question> => <answer>", repeatable',
            },
            '--decision': {
                kind: 'value',
                help: 'With --step: a decision held nowhere else, repeatable',
            },
            '--clear': {
                kind: 'bool',
                help: 'Remove the record',
            },
        },
    },
    'clean-cache': {
        summary:
            'Remove the caches the engine can rebuild (graph, wiki, state files); never findings, notes or backups.',
        options: {
            '--dry-run': {
                kind: 'bool',
                help: 'List what would be removed with its size; remove nothing',
            },
        },
    },
    'context-load': {
        summary:
            'Load the context of a command in one call: the route, the drift and resume lines, the live lines of the state, the checker findings with their stage, and the start of its record.',
        options: {
            '--command': {
                kind: 'value',
                help: 'The command being loaded',
                required: true,
            },
            '--text': {
                kind: 'value',
                help: 'The request as typed: its paths and words are the location and topic signals',
            },
            '--paths': {
                kind: 'value',
                help: 'Comma-separated paths the work touches, in addition to those in the text',
            },
            '--argument': {
                kind: 'value',
                help: 'The argument as entered, kept in the record of a command that records itself',
            },
            '--nested': {
                kind: 'bool',
                help: 'Write into the open record of goal or fix instead of replacing it',
            },
        },
    },
    'create-workspace': {
        summary: 'Create a workspace folder and register it in workspace.json.',
        overflowHint: 'The name is given as --name=<name>.',
        options: {
            '--name': {
                kind: 'eq',
                required: true,
                help: 'Workspace name (required), as --name=<name>',
            },
            '--description': {
                kind: 'eq',
                help: 'One-line description, as --description="..."',
            },
            '--default': {
                kind: 'bool',
                help: 'Make it the default workspace',
            },
            '--dry-run': {
                kind: 'bool',
                help: 'Print the plan; change nothing',
            },
        },
    },
    'detect-communities': {
        summary:
            'Detect communities in the dependency graph and score them against workspace scopes.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
            '--include-md': {
                kind: 'bool',
                help: 'Include Markdown files as nodes',
            },
            '--threshold': {
                kind: 'value',
                help: 'Oversized-community threshold in percent (default 25)',
            },
            '--max-iter': {
                kind: 'value',
                help: 'Iteration limit (default 50)',
            },
            '--min-nodes': {
                kind: 'value',
                help: 'Smallest community to report (default 2)',
            },
        },
    },
    'diff-spec-graph': {
        summary: 'Compare two graph snapshots.',
        positional: [
            '<before.json>',
            '<after.json>',
        ],
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
        },
    },
    'export-wiki': {
        summary: 'Export the graph as a Markdown wiki under .graph/wiki/.',
        options: {
            '--from-file': {
                kind: 'space',
                help: 'Use a graph JSON file instead of building the graph',
            },
            '--out': {
                kind: 'space',
                help: 'Write the wiki to this folder',
            },
        },
    },
    'extract-rationale': {
        summary: 'Find design-rationale markers in source and the marked files no map row holds.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
            '--scope': {
                kind: 'value',
                help: 'Comma-separated scope entries (default: the workspace scope)',
            },
        },
    },
    feedback: {
        summary:
            'Engine feedback notes: note records one, list shows the pending ones and the answered matters, draft turns them into reports, submit publishes a draft the person approved, keep delivers a draft as text, discard removes a note or a draft. Always exits 0.',
        positional: [
            '<action>',
            '<id>',
        ],
        options: {
            '--kind': {
                kind: 'value',
                help: 'note: bug | missing-capability | improvement | docs',
            },
            '--summary': {
                kind: 'value',
                help: 'note: one line',
            },
            '--tried': {
                kind: 'value',
                help: 'note: what was tried',
            },
            '--happened': {
                kind: 'value',
                help: 'note: what happened',
            },
            '--expected': {
                kind: 'value',
                help: 'note: what was expected (optional)',
            },
            '--suggestion': {
                kind: 'value',
                help: 'note: what is suggested (optional)',
            },
            '--impact': {
                kind: 'value',
                help: 'note: blocked | workaround | minor (optional)',
            },
            '--engine-file': {
                kind: 'value',
                help: 'note: the engine file concerned, a path inside the skill folder (optional)',
            },
            '--code': {
                kind: 'value',
                help: 'note: a code that names the matter, UPPER_SNAKE_CASE; with one, a matter already held or answered is not recorded again (optional)',
            },
            '--workflow': {
                kind: 'value',
                help: 'note: the command the agent was running (optional)',
            },
            '--from': {
                kind: 'value',
                help: 'note: agent (the agent met the problem, the default) | person (the person asked for the report)',
            },
            '--script': {
                kind: 'value',
                help: 'note: the executor command that failed (optional)',
            },
            '--exit-status': {
                kind: 'value',
                help: 'note: the exit status it returned (optional)',
            },
            '--new': {
                kind: 'bool',
                help: 'submit: create a new issue even when an open one carries the fingerprint',
            },
        },
    },
    finalize: {
        summary: 'Post-workflow: version bump and checkpoint.',
        provisions: true,
        options: {
            '--workflow': {
                kind: 'value',
                help: 'spec | plan | task | run | rule | fix | simulate | review | measure | ship | docs (required)',
            },
            '--dry-run': {
                kind: 'bool',
                help: 'Report what would change; write nothing',
            },
            '--no-bump': {
                kind: 'bool',
                help: 'Skip the project version bump',
            },
            '--no-changelog': {
                kind: 'bool',
                help: 'Accepted and ignored: no changelog line is written',
            },
            '--force': {
                kind: 'bool',
                help: 'Finalize even when no change is significant',
            },
        },
    },
    'generate-context': {
        summary: 'Regenerate CONTEXT.md from the current project state.',
        provisions: true,
    },
    init: {
        summary:
            'Create the SDD workspace, install the pre-commit hook, project the rule and commands for hosts.',
        provisions: true,
        options: {
            '--host': {
                kind: 'value',
                help: 'Comma-separated hosts to project for: claude, codex, qwen',
            },
        },
    },
    'install-hooks': {
        summary: 'Install the git pre-commit hook that checks engine integrity.',
    },
    'memory-index': {
        summary:
            'Build or refresh the local index over the specification artifacts. Always exits 0.',
        usesSqlite: true,
        options: {
            '--rebuild': {
                kind: 'bool',
                help: 'Delete the index and build it from nothing',
            },
        },
    },
    'memory-query': {
        summary:
            'Find the sections that bear on a question, ranked, with citations. Always exits 0 when the index is unavailable.',
        usesSqlite: true,
        positional: [
            '<text>',
        ],
        options: {
            '--kind': {
                kind: 'value',
                help: 'Comma-separated kinds to keep: spec, rules, plan, tasks, state, registry, archive, history, retrospective, changelog',
            },
            '--k': {
                kind: 'value',
                help: 'Most results to print, 1 to 50 (default: 10)',
            },
            '--offset': {
                kind: 'value',
                help: 'Results to skip, for the next page of a cut list (default: 0); the first line names the next offset',
            },
            '--history': {
                kind: 'bool',
                help: 'Include history tables, retrospectives and changelogs',
            },
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
        },
    },
    'mark-built': {
        summary:
            'Record a milestone of a workspace as built: its Done line, its map rows and revisions, the changes it completes built, Was lines removed.',
        positional: [
            '<milestone>',
        ],
    },
    pack: {
        summary:
            'Compute the context pack of one task of a workspace and write it under .cache/packs/; print its size against the budget and who builds the task.',
        positional: [
            '<task>',
        ],
        options: {
            '--include': {
                kind: 'value',
                help: 'A file the task changes but did not write, added as built (repeatable)',
            },
        },
    },
    'project-scripts': {
        summary:
            "List the project's own scripts in the scripts folder of the state folder, each with the command line that starts it and the place it asks for beside a command, allowed or not on this machine, and what keeps a file from being one. Starts none.",
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
            '--allow': {
                kind: 'value',
                help: "Allow on this machine the place a script's header asks for; only on the person's word",
            },
            '--withdraw': {
                kind: 'value',
                help: 'Take back the place a script was allowed on this machine',
            },
        },
    },
    'record-diagnostic': {
        summary: 'Record a finding so the next finalize digest shows it. Always exits 0.',
        options: {
            '--severity': {
                kind: 'value',
                help: 'error | warning | fix',
            },
            '--code': {
                kind: 'value',
                help: 'UPPER_SNAKE_CASE code',
            },
            '--message': {
                kind: 'value',
                help: 'One line',
            },
            '--source': {
                kind: 'value',
                help: 'Origin (default: agent)',
            },
            '--locus': {
                kind: 'value',
                help: 'File or place concerned',
            },
            '--remedy': {
                kind: 'value',
                help: 'Suggested fix',
            },
        },
    },
    'record-engine-snapshot': {
        summary:
            'Set the engineVersion key of workspace.json to the engine .version, the snapshot the upgrade detection compares against.',
        options: {},
    },
    'release-changelog': {
        summary: 'Rotate CHANGELOG.md [Unreleased] into a dated release section.',
        options: {
            '--version': {
                kind: 'value',
                help: 'X.Y.Z (default: the project version)',
            },
            '--date': {
                kind: 'value',
                help: 'YYYY-MM-DD (default: today, UTC)',
            },
        },
    },
    remove: {
        summary:
            'Remove the engine from this project: the marked projections, the hook and the engine folder. Keeps ' +
            STATE_DIR_NAME +
            '/ and your files.',
        options: {
            '--dry-run': {
                kind: 'bool',
                help: 'List what would be removed; change nothing',
            },
        },
    },
    'resolve-workspace': {
        summary:
            'Choose the workspace a command acts on, and say which signal chose it. Writes nothing.',
        options: {
            '--command': {
                kind: 'value',
                help: 'The command being routed, for the narration line',
            },
            '--text': {
                kind: 'value',
                help: 'The request as typed: its paths and words are the location and topic signals',
            },
            '--paths': {
                kind: 'value',
                help: 'Comma-separated paths the work touches, in addition to those in the text',
            },
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
        },
    },
    'resume-state': {
        summary: 'Print one line when work was left unfinished (silent otherwise).',
        options: {
            '--all': {
                kind: 'bool',
                help: 'Read every registered workspace',
            },
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
        },
    },
    'role-check': {
        summary:
            "Run a check of a role card over the values given and print what it answers; exit 1 when a value does not pass or cannot be read. Without a check, list the card's; without a card, every card's.",
        positional: [
            '[role]',
            '[check]',
            '[value]...',
        ],
    },
    settings: {
        summary: 'Print every setting in force, its value and where it came from; writes nothing.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print machine-readable JSON',
            },
        },
    },
    'serve-spec-graph': {
        summary: 'Serve the graph to an agent over stdio (MCP, JSON-RPC 2.0).',
    },
    sync: {
        summary:
            'Bring derived state up to date: the live memory, projections, graph, version anchors, registered documentation blocks. Reports every disagreement with its command; deletes nothing.',
        positional: [
            '[area|workspace]',
        ],
        options: {
            '--dry-run': {
                kind: 'bool',
                help: 'Compute everything, list every write it would make, write nothing',
            },
        },
    },
    update: {
        summary:
            'Replace the installed engine by a newer published one: the latest release, or with `edge` the state of the main branch. Keeps the previous engine; changes nothing when the installed one is current.',
        positional: [
            '[edge]',
        ],
        options: {
            '--dry-run': {
                kind: 'bool',
                help: 'Say what would be replaced; change nothing',
            },
        },
    },
    'update-engine-meta': {
        summary:
            'Verify engine integrity (--check); in the engine repository also bump the version and regenerate the manifest.',
        options: {
            '--check': {
                kind: 'bool',
                help: 'Verify only; exit 1 on drift',
            },
            '--workflow': {
                kind: 'value',
                help: 'Accepted and ignored (older callers pass it)',
                ignored: true,
            },
        },
    },
    'update-state': {
        summary:
            'Write a line of memory/state.md (a task in flight, its Done line, an Open line, a dead end, the guard), or record or clear the goal of a workspace (memory/goal.md).',
        provisions: true,
        options: {
            '--now': {
                kind: 'value',
                help: 'Record a task in flight',
            },
            '--done': {
                kind: 'value',
                help: 'Replace the Now line of an address with its Done line (needs --outcome)',
            },
            '--outcome': {
                kind: 'value',
                help: 'With --done: what was run and seen',
            },
            '--correct': {
                kind: 'bool',
                help: 'With --done or --open: replace the line the address has, where it stands',
            },
            '--open': {
                kind: 'value',
                help: 'Add an Open line of an address (needs --text)',
            },
            '--text': {
                kind: 'value',
                help: 'With --open or --dead-end: the question, the blocker or what was tried',
            },
            '--command': {
                kind: 'value',
                help: 'With --open: the command that resolves it, without /magicspec (spec docs)',
            },
            '--which': {
                kind: 'value',
                help: 'With --open --correct: words only the line to replace holds, when there are several',
            },
            '--dead-end': {
                kind: 'value',
                help: 'Record an approach a task abandoned (needs --text); five are kept a task',
            },
            '--guard': {
                kind: 'value',
                help: 'careful, freeze (needs --path) or off',
            },
            '--path': {
                kind: 'value',
                help: 'With --guard freeze: the path edits stay inside',
            },
            '--goal-file': {
                kind: 'value',
                help: 'Record the goal block from a JSON file',
            },
            '--goal-clear': {
                kind: 'bool',
                help: 'Remove the goal block',
            },
        },
    },
    'review-scope': {
        summary:
            'Name the files of a diff that no review has judged as they are now, and how the newest review of a diff ended; --record keeps them as judged by a record.',
        options: {
            '--base': {
                kind: 'value',
                help: 'The reference the diff is taken against, or a range {base}..{head} (default: the default branch)',
            },
            '--whole': {
                kind: 'bool',
                help: 'Name every file of the diff, whatever a review judged',
            },
            '--record': {
                kind: 'value',
                help: 'After the review: keep the files it was given as judged by this record, R{n}',
            },
            '--workspace': {
                kind: 'value',
                help: 'The workspace whose reviews are meant; the routed one when omitted',
            },
        },
    },
    'goal-tick': {
        summary:
            'Count one iteration of a recorded goal: --before keeps the recorded states, the tick after the step compares them, writes the counters and prints continue or the stop condition.',
        options: {
            '--before': {
                kind: 'bool',
                help: 'Keep the recorded states before the step, for the tick after it',
            },
            '--workspace': {
                kind: 'value',
                help: 'The workspace whose goal is counted; the routed one when omitted',
            },
        },
    },
    'status-brief': {
        summary:
            'Print the status briefing of a workspace: position, progress, blockers, decisions, engine line and the next step finalization would compute. Writes nothing.',
        options: {
            '--workspace': {
                kind: 'value',
                help: 'The workspace to brief; the routed one when omitted',
            },
        },
    },
    ventilate: {
        summary:
            'Run the checks of the audit that need no judgement and print each finding with its place. Writes nothing; exits 0 with findings.',
        options: {
            '--json': {
                kind: 'bool',
                help: 'Print the findings as a JSON list',
            },
        },
    },
};

// ═══════════════════════════════════════════════════════════════════════════
// LOOKUP & VALIDATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @returns {string[]} The names of all commands, sorted.
 */
function commandNames() {
    return Object.keys(COMMANDS).sort();
}

/**
 * @param {string} name - Candidate command name.
 * @returns {boolean} True when the table holds it (own keys only).
 */
function isCommand(name) {
    return Object.hasOwn(COMMANDS, name);
}

/**
 * Checks the arguments that follow a command against its entry. Pure: reads nothing
 * from the file system and writes nothing.
 *
 * @param {string} name - A command in the table.
 * @param {string[]} argv - The arguments after the command, without the executor's own options.
 * @returns {string[]} Messages for what is wrong; empty when the arguments are acceptable.
 */
function validateArgv(name, argv) {
    return validateEntry(COMMANDS[name], argv);
}

/**
 * The same check for any entry of the same shape (the maintenance scripts keep a table of their own).
 *
 * @param {{options?: Record<string, {kind: string, help: string, required?: boolean}>, positional?: string[], overflowHint?: string}} entry - A command entry.
 * @param {string[]} argv - The arguments after the command.
 * @returns {string[]} Messages for what is wrong; empty when the arguments are acceptable.
 */
function validateEntry(entry, argv) {
    const options = entry.options || {};
    const named = entry.positional || [];
    const positionalMax = named.at(-1)?.endsWith('...') ? Infinity : named.length;
    const errors = [];
    const positionals = countEntryPositionals(argv, options, errors);
    reportPositionalOverflow(entry, positionals, positionalMax, errors);
    if (errors.length === 0) reportMissingRequired(options, argv, errors);
    return errors;
}

/**
 * Scans arguments and records option errors while counting positional values.
 *
 * @param {string[]} argv
 * @param {Object} options
 * @param {string[]} errors
 * @returns {number}
 */
function countEntryPositionals(argv, options, errors) {
    let positionals = 0;
    for (let index = 0; index < argv.length; index++) {
        const result = validateArgumentToken(argv, options, errors, index);
        positionals += result.positionals;
        if (result.stop) break;
        if (result.consumedNext) index++;
    }
    return positionals;
}

/**
 * Validates one argument token and reports its effect on the scan.
 *
 * @param {string[]} argv
 * @param {Object} options
 * @param {string[]} errors
 * @param {number} index
 * @returns {{positionals: number, consumedNext?: boolean, stop?: boolean}}
 */
function validateArgumentToken(argv, options, errors, index) {
    const token = argv[index];
    if (token === '--')
        return {
            positionals: argv.length - index - 1,
            stop: true,
        };
    if (isPositional(token))
        return {
            positionals: 1,
        };

    const { key, hasEq } = optionToken(token);
    const spec = Object.hasOwn(options, key) ? options[key] : null;
    if (!spec) {
        errors.push(`Unknown option '${key}'.`);
        return {
            positionals: 0,
        };
    }
    const validation = validateOption(spec, key, token, hasEq, argv[index + 1]);
    if (validation.error) errors.push(validation.error);
    return {
        positionals: 0,
        consumedNext: validation.consumedNext,
    };
}

/**
 * Records the options marked required that the arguments do not hold. A request for help is
 * answered before this check, so it never reaches it.
 *
 * @param {Object} options - The entry's options.
 * @param {string[]} argv - The arguments after the command.
 * @param {string[]} errors
 * @returns {void}
 */
function reportMissingRequired(options, argv, errors) {
    const given = new Set(argv.map((token) => optionToken(token).key));
    for (const [flag, spec] of Object.entries(options)) {
        if (spec.required && !given.has(flag)) errors.push(`Missing required option '${flag}'.`);
    }
}

/**
 * Records the positional argument count error, if any.
 *
 * @param {Object} entry
 * @param {number} positionals
 * @param {number} positionalMax
 * @param {string[]} errors
 * @returns {void}
 */
function reportPositionalOverflow(entry, positionals, positionalMax, errors) {
    if (positionals <= positionalMax) return;
    const error =
        positionalMax === 0
            ? `Unexpected argument${positionals > 1 ? 's' : ''}: this command takes none.${entry.overflowHint ? ` ${entry.overflowHint}` : ''}`
            : `Too many arguments: expected ${positionalMax} (${entry.positional.join(' ')}).`;
    errors.push(error);
}

/**
 * @param {string} token - An argument token.
 * @returns {boolean} True when the token is positional rather than an option.
 */
function isPositional(token) {
    return !token.startsWith('-') || token === '-';
}

/**
 * @param {string} token - An option token.
 * @returns {{key: string, hasEq: boolean}} Its lookup name and assignment form.
 */
function optionToken(token) {
    const eq = token.indexOf('=');
    const hasEq = token.startsWith('--') && eq !== -1;
    return {
        key: hasEq ? token.slice(0, eq) : token,
        hasEq,
    };
}

/**
 * Validates one known option and reports whether it consumes the next token.
 *
 * @param {{kind: string}} spec - Option metadata.
 * @param {string} key - Option name.
 * @param {string} token - Full option token.
 * @param {boolean} hasEq - Whether the token uses `--name=value` form.
 * @param {string|undefined} next - The following argv token.
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function validateOption(spec, key, token, hasEq, next) {
    const validator = Object.hasOwn(OPTION_VALIDATORS, spec.kind)
        ? OPTION_VALIDATORS[spec.kind]
        : null;
    if (!validator)
        return optionError(`Internal: option '${key}' has an unknown kind '${spec.kind}'.`);
    return validator({
        key,
        token,
        hasEq,
        next,
    });
}

/**
 * @param {{key: string, token: string, hasEq: boolean, next: string|undefined}} context
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function validateBooleanOption({ key, hasEq }) {
    return optionError(hasEq ? `'${key}' is a switch and takes no value.` : null);
}

/**
 * @param {{key: string, token: string, hasEq: boolean, next: string|undefined}} context
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function validateValueOption({ key, token, hasEq, next }) {
    if (hasEq) {
        return optionError(
            token.slice(token.indexOf('=') + 1) === ''
                ? `'${key}' requires a non-empty value.`
                : null,
        );
    }
    return validateRequiredSpaceValue(
        next,
        `'${key}' requires a value (use ${key}=<value> or ${key} <value>).`,
    );
}

/**
 * @param {{key: string, token: string, hasEq: boolean}} context
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function validateEqualsOption({ key, token, hasEq }) {
    const valueMissing = !hasEq || token.slice(token.indexOf('=') + 1) === '';
    return optionError(valueMissing ? `'${key}' requires a value, written ${key}=<value>.` : null);
}

/**
 * @param {{key: string, hasEq: boolean, next: string|undefined}} context
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function validateSeparateValueOption({ key, hasEq, next }) {
    if (hasEq) {
        return optionError(`'${key}' takes its value as a separate argument: ${key} <value>.`);
    }
    return validateRequiredSpaceValue(next, `'${key}' requires a value: ${key} <value>.`);
}

/**
 * @param {{key: string, hasEq: boolean, next: string|undefined}} context
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function validateOptionalSpaceOption({ key, hasEq, next }) {
    if (hasEq) {
        return optionError(
            `'${key}' takes its optional value as a separate argument: ${key} [value].`,
        );
    }
    return optionError(null, isValueToken(next));
}

/**
 * @param {string|undefined} next
 * @param {string} message
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function validateRequiredSpaceValue(next, message) {
    if (isValueToken(next)) return optionError(null, true);
    return optionError(message);
}

/**
 * @param {string|undefined} token
 * @returns {boolean}
 */
function isValueToken(token) {
    return token !== undefined && !token.startsWith('--');
}

/**
 * @param {string|null} error
 * @param {boolean} [consumedNext]
 * @returns {{error: string|null, consumedNext: boolean}}
 */
function optionError(error, consumedNext = false) {
    return {
        error,
        consumedNext,
    };
}

const OPTION_VALIDATORS = {
    bool: validateBooleanOption,
    value: validateValueOption,
    eq: validateEqualsOption,
    space: validateSeparateValueOption,
    optSpace: validateOptionalSpaceOption,
};

// ═══════════════════════════════════════════════════════════════════════════
// HELP TEXT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @param {string} name - A command in the table.
 * @returns {string} The one-line usage, as typed after the executor.
 */
function usageLine(name) {
    return usageFor(name, COMMANDS[name]);
}

/**
 * How an option is written in the usage and the help: one form for every option that takes its
 * value either way (`--flag=<value>`), and the other forms only for the options that accept
 * nothing else.
 *
 * @param {string} flag - The option.
 * @param {{kind: string}} spec - Its metadata.
 * @returns {string} The option with its value placeholder.
 */
function optionForm(flag, spec) {
    if (spec.kind === 'bool') return flag;
    if (spec.kind === 'optSpace') return `${flag} [value]`;
    if (spec.kind === 'space') return `${flag} <value>`;
    return `${flag}=<value>`;
}

/**
 * @param {string} name - The command's name.
 * @param {{options?: Record<string, {kind: string, help: string}>, positional?: string[]}} entry - Its entry.
 * @returns {string} The one-line usage.
 */
function usageFor(name, entry) {
    const parts = [
        name,
    ];
    for (const [flag, spec] of Object.entries(entry.options || {})) {
        const shown = optionForm(flag, spec);
        parts.push(spec.required ? shown : `[${shown}]`);
    }
    for (const p of entry.positional || []) parts.push(p);
    return parts.join(' ');
}

/**
 * @param {string} name - A command in the table.
 * @param {string} [prefix] - What starts the command line, for example `node <engine>/scripts/executor.js`.
 * @returns {string} Help for the command: summary, usage, options.
 */
function helpText(name, prefix = 'node scripts/executor.js') {
    return helpFor(name, COMMANDS[name], prefix, true);
}

/**
 * @param {string} name - The command's name.
 * @param {{summary: string, options?: Record<string, {kind: string, help: string}>, positional?: string[]}} entry - Its entry.
 * @param {string} prefix - What starts the command line.
 * @param {boolean} [viaExecutor] - Whether the executor's own options apply (the engine's commands).
 * @param {string|null} [usageTail] - The usage after the prefix, when it is not the command name and its options.
 * @returns {string} Help for the command: summary, usage, options.
 */
function helpFor(name, entry, prefix, viaExecutor = false, usageTail = null) {
    const usage = usageTail === null ? usageFor(name, entry) : usageTail;
    const lines = [
        `${name} — ${entry.summary}`,
        '',
        `Usage: ${prefix} ${usage}`.trimEnd(),
    ];
    const rows = Object.entries(entry.options || {}).map(([flag, spec]) => [
        optionForm(flag, spec),
        spec.help,
    ]);
    rows.push([
        '--help',
        'Show this text',
    ]);
    lines.push('', 'Options:');
    for (const [flag, help] of rows) lines.push(`  ${flag.padEnd(22)} ${help}`);
    if (viaExecutor) {
        lines.push('', 'Options of the executor (any command):');
        for (const [flag, help] of EXECUTOR_OPTIONS) {
            lines.push(`  ${flag.padEnd(22)} ${help}`);
        }
    }
    return lines.join('\n');
}

/**
 * @param {string} [prefix] - What starts the command line.
 * @returns {string} The list of commands with their summaries.
 */
function listText(prefix = 'node scripts/executor.js') {
    const names = commandNames();
    const width = Math.max(...names.map((n) => n.length));
    const lines = [
        `Usage: ${prefix} <command> [options]`,
        '',
        'Commands:',
    ];
    for (const n of names) lines.push(`  ${n.padEnd(width)}  ${COMMANDS[n].summary}`);
    lines.push('', `Run \`${prefix} <command> --help\` for the options of one command.`);
    return lines.join('\n');
}

// ═══════════════════════════════════════════════════════════════════════════
// GUARD FOR A SCRIPT STARTED BY HAND
// ═══════════════════════════════════════════════════════════════════════════

/**
 * First act of a script that runs as a program: answers `--help` and refuses what the table
 * does not allow, before the script reads or writes anything. Does nothing when the script is
 * loaded by another module (a test, a library caller), so it never meets the host's own argv.
 *
 * @param {string} name - The command, as in the table.
 * @param {{exports: unknown}} scriptModule - The calling script's `module` (any CommonJS module object, so a type-checked script passes its own).
 * @returns {void}
 */
function guardArgv(name, scriptModule) {
    if (require.main !== scriptModule) return;
    const argv = process.argv.slice(2);
    const entry = COMMANDS[name];
    if (!entry) return;
    if (argv.includes('--help') || argv.includes('-h')) {
        console.log(helpText(name, 'node <engine>/scripts/executor.js'));
        process.exit(0);
    }
    // `--workspace` and `--root` belong to the executor; a script started by hand may still be given them.
    const own = [];
    for (let i = 0; i < argv.length; i++) {
        if (argv[i] === '--workspace' || argv[i] === '--root') {
            i++;
            continue;
        }
        if (argv[i].startsWith('--workspace=') || argv[i].startsWith('--root=')) continue;
        own.push(argv[i]);
    }
    const errors = validateArgv(name, own);
    if (errors.length > 0) {
        console.error(`HALT: ${errors[0]}`);
        console.error(`Usage: ${usageLine(name)}   (see --help)`);
        process.exit(1);
    }
}

/**
 * The runtime flags a command's script is started with. A command marked `usesSqlite`
 * loads the runtime's built-in SQLite module, which prints an experimental warning when
 * it loads; the warning must not reach a workflow's output. The flag that silences it
 * exists only in runtimes new enough to know it, and an older runtime rejects an unknown
 * flag, so it is passed only when this runtime lists it (an older one takes the
 * pure-script fallback and has nothing to silence).
 *
 * @param {{usesSqlite?: boolean}} entry - The command's entry in `COMMANDS`.
 * @param {{has: (flag: string) => boolean}} [allowedFlags] - Flags the runtime accepts; replaced in tests.
 * @returns {string[]} Flags to put before the script path; empty for most commands.
 */
function runtimeFlags(entry, allowedFlags = process.allowedNodeEnvironmentFlags) {
    return entry.usesSqlite && allowedFlags.has('--disable-warning')
        ? [
              '--disable-warning=ExperimentalWarning',
          ]
        : [];
}

module.exports = {
    COMMANDS,
    EXECUTOR_OPTIONS,
    FINALIZING_COMMANDS,
    runtimeFlags,
    commandNames,
    isCommand,
    validateArgv,
    validateEntry,
    usageLine,
    usageFor,
    helpText,
    helpFor,
    listText,
    guardArgv,
};
