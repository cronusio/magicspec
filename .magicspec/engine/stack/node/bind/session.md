# session — binding for node

## Interface

The subcommands `checkpoint.js`, `resume-state.js`, `generate-context.js`, `context-load.js`, `status-brief.js`, `goal-tick.js` and `project-scripts.js` under `skills/magicspec/scripts/`, the state-line options of `update-state.js`, with `lib/invocation.js`, `lib/goal-block.js`, `lib/state-lines.js` and `lib/project-scripts.js`.

## Units

### session.b1 — The record of a command in flight

`lib/invocation.js` keeps one JSON record per workspace at `.magicspec/.cache/invocation/{workspace}.json` — workspace, command, argument, parent, session, start and update times, steps with their files, answers and decisions — through `startInvocation`, `addStep` and `clearInvocation`, each write behind the kernel's file lock; `recordingDisabled` is true when finalization is off for the project. `checkpoint.js` maps `--start`, `--step`, `--files`, `--answer`, `--decision`, `--nested` and `--clear` onto them, prints one line and exits 0 on every path. `checkpoint.js` drops an empty `--files=` before it reads its options.

- Defines: startInvocation, addStep, clearInvocation, readInvocation, recordingDisabled
- Visibility: interface
- Realizes: session.1, session.2
- Accept: `biome check` of the two files reports nothing; the checkpoint harness case with an empty `--files=` passes
- Rev: 2 — C20

### session.b2 — What there is to resume

`resume-state.js` prints, for the resolved workspace or with `--all` for every registered one, one line `▶ Resume [{workspace}]: …` per finding in order — an unfinished command record, the `Now` line of `memory/state.md`, an unfinished goal — each naming `/magicspec resume`; it prints nothing when nothing is found, writes nothing, records an unreadable `memory/state.md` as a finding and exits 0. `inspectWorkspace` treats a goal whose criteria are all met and that queues no consent as finished, and `--json` carries `now` and `open`.

- Defines: —
- Visibility: interface
- Realizes: session.3, session.4
- Accept: `biome check skills/magicspec/scripts/resume-state.js` reports nothing; the harness case of a met goal prints nothing
- Rev: 4 — C32

### session.b3 — The goal block

`lib/goal-block.js` reads and writes the goal section under `# Goal` in `memory/goal.md`: `normalizeGoal` validates a goal (statement, scope of a phase, a range, the plan or a task count, an optional bound, the two counters, criteria with their states, queued consents) and throws `GoalError`; `renderGoalSection` and `parseGoalSection` are inverse.

- Defines: GOAL_HEADING, normalizeGoal, renderGoalSection, parseGoalSection, GoalError
- Visibility: interface
- Realizes: session.5
- Accept: `biome check skills/magicspec/scripts/lib/goal-block.js` reports nothing
- Rev: 3 — C32

### session.b4 — The context summary

`generate-context.js` writes the workspace's `CONTEXT.md`: the registry's specifications, the plan's phases and the project tree walked by the kernel's walker, so ignored entries are left out and negations kept.

- Defines: —
- Visibility: interface
- Realizes: session.6
- Accept: `biome check skills/magicspec/scripts/generate-context.js` reports nothing

### session.b5 — The context load

`context-load.js` takes `--command`, `--workspace`, `--text`, `--paths`, `--argument` and `--nested`; it calls the routing of `lib/workspace-routing.js` and prints its `Workspace:` and `Narration:` lines, compares `.version` with `engineVersion` of the registry (exempt: `analyze`, `status`, `help`, `sync`; off by `MAGIC_DRIFT_CHECK=0` or `checks.drift` false), prints the lines `resume-state` would print, the `Guard:` and `Open:` lines of `memory/state.md`, for a command `finalize` accepts the lines `Script: {name} — {use} — {command line}` and `Script {before|after} {command}: {command line}` from `readProjectScripts` (session.b9), and the findings of `loadDocSet` and its checks with their owning stage, then calls `startInvocation`, with `nested` from `--nested`, for `spec`, `plan`, `task`, `run`, `fix`, `simulate`, `rule` and `goal`; `resolve-workspace.js` exports its chain as `route` and `resume-state.js` its `countModifiedFiles`, so the lines are theirs. Each part is wrapped so its failure prints `[context-load] {part}: {reason}` and the rest runs.

- Defines: —
- Visibility: interface
- Realizes: session.7
- Accept: `biome check skills/magicspec/scripts/context-load.js` reports nothing; the harness case of session.7 passes
- Rev: 2 — C96

### session.b6 — The state writer

`lib/state-lines.js` exports `setNow`, `setDone`, `addOpen`, `addDeadEnd` and `setGuard`, each a pure function from the text of `memory/state.md` to the new text, keeping the lines it does not own; `update-state.js` maps `--now`, `--done` with `--outcome`, `--open` with `--text` and `--command`, `--dead-end` with `--text` and `--guard` with `--path` onto them, building the change before the lock so a refused value writes nothing and writes under `withFileLock`, beside its goal options.

- Defines: setNow, setDone, addOpen, addDeadEnd, setGuard
- Visibility: interface
- Realizes: session.8
- Accept: `biome check` of the two files reports nothing; the harness case of session.8 passes, two writers in parallel included
- Rev: 1 — C77

### session.b7 — The briefing

`status-brief.js` reads `memory/state.md`, `memory/goal.md`, `plan.md`, `memory/decisions.md`, the registry and `.version`, runs the checker and `resume-state`'s inspection, and prints the seven sections; its next step is `computeNextAction` of `lib/next-action.js`, which `finalize.js` calls for the step it writes, so the two compute one step by one function. Each section is computed in its own guard.

- Defines: computeNextAction
- Visibility: interface
- Realizes: session.9
- Accept: `biome check skills/magicspec/scripts/status-brief.js` reports nothing; the harness case of session.9 passes
- Rev: 1 — C78

### session.b8 — Counting a goal's progress

`goal-tick.js` writes the snapshot to `.magicspec/.cache/goal/{workspace}.json` on `--before` and, without it, reads the snapshot and the goal block, compares, writes the counters through `normalizeGoal` and `renderGoalSection` behind the file lock, and prints `continue` or `stop: {condition}`.

- Defines: —
- Visibility: interface
- Realizes: session.10
- Accept: `biome check skills/magicspec/scripts/goal-tick.js` reports nothing; the harness case of session.10 passes
- Rev: 1 — C79

### session.b9 — The project scripts

`lib/project-scripts.js` exports `SCRIPTS_DIR_NAME` (`.scripts`), `SCRIPT_RUNNERS` and `readProjectScripts(projectRoot)`, which reads the regular files directly in `.magicspec/.scripts/`, following no link, takes the header from the first 40 lines of each — the lines `@does`, `@use`, `@args`, `@changes` and `@with {before|after} {command}`, whatever characters other than letters and digits open the line —, removes control characters, cuts each value at 200 characters and returns `{ scripts, findings }` with the scripts in the byte order of their names. `SCRIPT_RUNNERS` maps an extension to the program that starts it: `.mjs`, `.cjs` and `.js` to `node`, `.py` to `python3` (`python` on Windows), `.sh` to `bash`, `.ps1` to `pwsh -File`; any other extension is a finding that names these. The commands `@with` takes are those that finalize: one set that `lib/commands.js` holds and `finalize.js` reads too, in place of the set it keeps for itself today. `project-scripts.js` prints the list and the findings, or with `--json` one object on standard output, and has its entry in the command table. Neither file loads `node:child_process`. A script for Node.js is written as `.mjs` or `.cjs`, because the kind of a `.js` file follows the nearest `package.json` of the project.

- Defines: SCRIPTS_DIR_NAME, SCRIPT_RUNNERS, readProjectScripts
- Visibility: interface
- Realizes: session.7, session.11
- Accept: `biome check` and the type check of the two files report nothing; the harness case of session.11 passes
- Rev: 1 — C96
