# session — binding for node

## Interface

The subcommands `checkpoint.js`, `resume-state.js` and `generate-context.js` under `skills/magicspec/scripts/`, with `lib/invocation.js` and `lib/goal-block.js`.

## Units

### session.b1 — The record of a command in flight

`lib/invocation.js` keeps one JSON record per workspace at `.magicspec/.cache/invocation/{workspace}.json` — workspace, command, argument, parent, session, start and update times, steps with their files, answers and decisions — through `startInvocation`, `addStep` and `clearInvocation`, each write behind the kernel's file lock; `recordingDisabled` is true when finalization is off for the project. `checkpoint.js` maps `--start`, `--step`, `--files`, `--answer`, `--decision`, `--nested` and `--clear` onto them, prints one line and exits 0 on every path. `checkpoint.js` drops an empty `--files=` before it reads its options.

- Defines: startInvocation, addStep, clearInvocation, readInvocation, recordingDisabled
- Visibility: interface
- Realizes: session.1, session.2
- Accept: `biome check` of the two files reports nothing; the checkpoint harness case with an empty `--files=` passes
- Rev: 2 — C20

### session.b2 — What there is to resume

`resume-state.js` prints, for the resolved workspace or with `--all` for every registered one, one line `▶ Resume [{workspace}]: …` per finding in order — an unfinished command record, a task `In Progress` in a live phase workbook or `TASKS.md` (on a document set the `Now` line of `memory/state.md`), an unfinished goal — each naming `/magicspec resume`; it prints nothing when nothing is found, writes nothing, records an unreadable `STATE.md` as a finding and exits 0. `inspectDocSet` treats a goal whose criteria are all met and that queues no consent as finished, and `--json` carries `now` and `open` for a document set.

- Defines: —
- Visibility: interface
- Realizes: session.3, session.4
- Accept: `biome check skills/magicspec/scripts/resume-state.js` reports nothing; the document-set harness case of a met goal prints nothing
- Rev: 2 — C20

### session.b3 — The goal block

`lib/goal-block.js` reads and writes the `## Goal` section of `STATE.md`, and the same section under `# Goal` in `memory/goal.md` of a 4.0 workspace, whose reader also takes a file an earlier engine opened with `## Goal`: `normalizeGoal` validates a goal (statement, scope of a phase, a range, the plan or a task count, an optional bound, the two counters, criteria with their states, queued consents) and throws `GoalError`; `renderGoalSection` and `parseGoalSection` are inverse.

- Defines: GOAL_HEADING, normalizeGoal, renderGoalSection, parseGoalSection, GoalError
- Visibility: interface
- Realizes: session.5
- Accept: `biome check skills/magicspec/scripts/lib/goal-block.js` reports nothing

### session.b4 — The context summary

`generate-context.js` writes the workspace's `CONTEXT.md`: the registry's specifications, the plan's phases and the project tree walked by the kernel's walker, so ignored entries are left out and negations kept.

- Defines: —
- Visibility: interface
- Realizes: session.6
- Accept: `biome check skills/magicspec/scripts/generate-context.js` reports nothing
