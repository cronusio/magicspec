# session — binding for node

## Interface

The subcommands `checkpoint.js`, `resume-state.js`, `generate-context.js`, `context-load.js`, `status-brief.js`, `goal-tick.js` and `project-scripts.js` under `skills/magicspec/scripts/`, the state-line options of `update-state.js`, with `lib/invocation.js`, `lib/goal-block.js`, `lib/state-lines.js` and `lib/project-scripts.js`.

## Units

### session.b1 — The record of a command in flight

`lib/invocation.js` keeps one JSON record per workspace at `.magicspec/.cache/invocation/{workspace}.json` — workspace, command, argument, parent, session, start and update times, steps with their files, answers and decisions — through `startInvocation`, `addStep` and `clearInvocation`, each write behind the kernel's file lock; `readInvocation` gives null when there is no record or the file holds none, and throws when the system does not let it be read (kernel.15), so nothing is started or added over a record nobody saw; `recordingDisabled` is true when finalization is off for the project. `checkpoint.js` maps `--start`, `--step`, `--files`, `--answer`, `--decision`, `--nested` and `--clear` onto them, prints one line and exits 0 on every path. `checkpoint.js` drops an empty `--files=` before it reads its options.

- Defines: startInvocation, addStep, clearInvocation, readInvocation, recordingDisabled
- Visibility: interface
- Realizes: session.1, session.2
- Accept: `biome check` of the two files reports nothing; the checkpoint harness case with an empty `--files=` passes
- Rev: 3 — C170

### session.b2 — What there is to resume

`resume-state.js` prints, for the resolved workspace or with `--all` for every registered one, one line `▶ Resume [{workspace}]: …` per finding in order — an unfinished command record, the `Now` line of `memory/state.md`, an unfinished goal — each naming `/magicspec resume`; it prints nothing when nothing is found, writes nothing, records an unreadable `memory/state.md` as a finding and exits 0. A record of a command that `readInvocation` cannot read counts there as none, so the other lines of its workspace and of every other are still printed. `inspectWorkspace` treats a goal whose criteria are all met and that queues no consent as finished, and `--json` carries `now` and `open`. One exported test decides whether there is a line — an unfinished record, a `Now` line or an unfinished goal, never an `Open` line alone — and the printed form here, `context-load.js` and `status-brief.js` ask it. `interruptedInvocation` adds `changed_steps`, an array of `{ step, files }` in the order of the record that holds the files of a step whose `mtimeMs`, cut to whole milliseconds, is later than its `at`, or that cannot be read; it is empty when there is none.

- Defines: —
- Visibility: interface
- Realizes: session.3, session.4
- Accept: `biome check skills/magicspec/scripts/resume-state.js` reports nothing; the harness case of a met goal prints nothing, and so do the three callers on a live state with one `Open` line alone
- Rev: 7 — C170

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

`context-load.js` takes `--command`, `--workspace`, `--text`, `--paths`, `--argument` and `--nested`; it calls the routing of `lib/workspace-routing.js` and prints its `Workspace:` and `Narration:` lines, compares `.version` with `engineVersion` of the registry (exempt: `analyze`, `status`, `help`, `sync`; off by `MAGIC_DRIFT_CHECK=0` or `checks.drift` false), prints the lines `resume-state` would print, the `Now:`, `Next:`, `Open:` and `Guard:` lines of `memory/state.md` in the order of the file, for a command `finalize` accepts the lines `Script: {name} — {use} — {command line}` from `readProjectScripts` (session.b9), `Script {before|after} {command}: {command line}` for a script whose place `placeInForce` finds allowed, and `Script not allowed: {name} asks to run {before|after} {command} — not run; the person allows it at a terminal with project-scripts --allow {name}` for one whose header names the command without that allowance, and the findings of `loadDocSet` and its checks with their owning stage, then calls `startInvocation`, with `nested` from `--nested`, for `spec`, `plan`, `task`, `run`, `fix`, `simulate`, `rule` and `goal`; `resolve-workspace.js` exports its chain as `route` and `resume-state.js` its `countModifiedFiles`, so the lines are theirs. Each part is wrapped so its failure prints `[context-load] {part}: {reason}` and the rest runs.

- Defines: —
- Visibility: interface
- Realizes: session.7
- Accept: `biome check skills/magicspec/scripts/context-load.js` reports nothing; the harness case of session.7 passes
- Rev: 5 — C116

### session.b6 — The state writer

`lib/state-lines.js` exports `setNow`, `setDone`, `correctDone`, `addOpen`, `correctOpen`, `addDeadEnd` and `setGuard`, each a pure function from the text of `memory/state.md` to the new text, keeping the lines it does not own; `update-state.js` maps `--now`, `--done` with `--outcome` and, with `--correct`, onto `correctDone`, which throws on an address with a `Now` line, no `Done` line or more than one, `--open` with `--text` and `--command` onto `addOpen`, which drops the address's `Now` line for a command other than `run`, and, with `--correct` and `--which`, onto `correctOpen`, which does the same and throws unless exactly one `Open` line of the address holds the words, `--dead-end` with `--text` and `--guard` with `--path` onto them, building the change before the lock so a refused value writes nothing and writes under `withFileLock`, beside its goal options. The address of a line is read by one function of `lib/doc-set-state.js`, `addressOf`, which cuts a milestone or a task address after its last digit and gives any other first word back as it is: `doneAddresses` and `openLines` of that file, `names` of `lib/state-lines.js`, `withDoneLine` of `mark-built.js` and the day of a `Done` line in `lib/next-commands.js` all ask it, and none keeps a pattern of its own.

- Defines: setNow, setDone, correctDone, addOpen, correctOpen, addDeadEnd, setGuard
- Visibility: interface
- Realizes: session.8
- Accept: `biome check` of the two files reports nothing; the harness cases of session.8 pass, two writers in parallel included
- Rev: 5 — C201

### session.b7 — The briefing

`status-brief.js` reads `memory/state.md`, `memory/goal.md`, `plan.md`, `memory/decisions.md`, the registry and `.version`, runs the checker and `resume-state`'s inspection, and prints the seven sections; its next step is `computeNextAction` of `lib/next-action.js`, which `finalize.js` calls for the step it writes, so the two compute one step by one function. Each section is computed in its own guard. The position prints the `Now` and `Next` lines as the file holds them and, for either one it does not hold, that name with `none`.

- Defines: computeNextAction
- Visibility: interface
- Realizes: session.9
- Accept: `biome check skills/magicspec/scripts/status-brief.js` reports nothing; the harness case of session.9 passes
- Rev: 2 — C139

### session.b8 — Counting a goal's progress

`goal-tick.js` writes the snapshot to `.magicspec/.cache/goal/{workspace}.json` on `--before` and, without it, reads the snapshot and the goal block, compares, writes the counters through `normalizeGoal` and `renderGoalSection` behind the file lock, and prints `continue` or `stop: {condition}`.

- Defines: —
- Visibility: interface
- Realizes: session.10
- Accept: `biome check skills/magicspec/scripts/goal-tick.js` reports nothing; the harness case of session.10 passes
- Rev: 1 — C79

### session.b9 — The project scripts

`lib/project-scripts.js` exports `SCRIPTS_DIR_NAME` (`.scripts`), `SCRIPT_RUNNERS` and `readProjectScripts(projectRoot)`, which reads the regular files directly in `.magicspec/.scripts/`, following no link, takes the header from the first 40 lines of each — the lines `@does`, `@use`, `@args`, `@changes` and `@with {before|after} {command}`, whatever characters other than letters and digits open the line —, removes control characters, cuts each value at 200 characters and returns `{ scripts, findings }` with the scripts in the byte order of their names. `SCRIPT_RUNNERS` maps an extension to the program that starts it: `.mjs`, `.cjs` and `.js` to `node`, `.py` to `python3` (`python` on Windows), `.sh` to `bash`, `.ps1` to `pwsh -File`; any other extension is a finding that names these. The commands `@with` takes are those that finalize: one set that `lib/commands.js` holds and `finalize.js` reads too, in place of the set it keeps for itself today. `project-scripts.js` prints the list and the findings, or with `--json` one object on standard output, and has its entry in the command table. Neither file loads `node:child_process`. A script for Node.js is written as `.mjs` or `.cjs`, because the kind of a `.js` file follows the nearest `package.json` of the project.

The allowances live in `script-places.json` of the engine's configuration folder, which `placesFolder(env)` gives: `$XDG_CONFIG_HOME/magicspec` when that is set, else `%APPDATA%\magicspec` on Windows and `~/.config/magicspec` elsewhere. The file holds `{ "places": [{ "root", "name", "place", "command", "sha256" }] }`, `root` being the real path of the project's root, compared without regard to letter case on Windows, and `sha256` the SHA-256 of every entry under `.magicspec/.scripts/` in the byte order of its path relative to that folder, written with `/`: a file by its path, its length and its bytes, a folder by its path; a link, not followed, and a name that holds a character of the Unicode categories Cc, Cf, Zl or Zp leave no fingerprint, so `placeInForce` is false and `allowPlace` refuses with exit status 1. `placeInForce(projectRoot, script)` is true when one entry matches all five; for it a missing or unreadable file is no allowance, while `allowPlace` and `withdrawPlace` end with the reason and exit status 1 when the system does not let the file be read (kernel.15), so no other allowance is lost. `allowPlace(projectRoot, name, confirm, env)` and `withdrawPlace(projectRoot, name, env)` write the file through a temporary file and a rename, refuse with one line and exit status 1 a name that is no valid script or names no place, and write nothing when `placesFolder` lies inside the project's root; `--allow` prints one line that names the file it wrote and `--withdraw {name}` as the way back. `allowPlace` reads the scripts folder once, builds a summary of it — the name, the place, the command, the command line, the relative paths of the files the fingerprint covers, the fingerprint and the file it would write — passes it to `confirm`, a function the caller supplies that returns `true` or the line that refuses, writes nothing unless it returns `true`, and records the fingerprint of that summary, not a later read. `terminalConfirm(io)` builds the `confirm` of the command: it refuses with `--allow needs a terminal: run it in your own terminal, where it shows the script and asks for its name` unless `io.isTerminal`, otherwise it writes the summary through `io.write`, each file name as `JSON.stringify` writes it and at most the first 20 followed by a count of the rest, reads one line through `io.readLine` and returns `true` only when that line, trimmed, is the script's name. `project-scripts.js` gives it the real terminal — `isTerminal` true only when both `process.stdin.isTTY` and `process.stdout.isTTY` are — and reads the line from standard input; no option or environment variable skips the question. `withdrawPlace` asks nothing. `project-scripts.js` takes `--allow {name}` and `--withdraw {name}` and prints `with: {place} {command} (allowed)` or `(not allowed)`, also in `--json` as `allowed: true|false`. Nothing reads an allowance from the project's folder.

- Defines: SCRIPTS_DIR_NAME, SCRIPT_RUNNERS, readProjectScripts, placesFolder, placeInForce, allowPlace, withdrawPlace, terminalConfirm
- Visibility: interface
- Realizes: session.7, session.11
- Accept: `biome check` and the type check of the two files report nothing; the harness case of session.11 passes, with the configuration folder of each case pointed at a temporary one by the environment and the allowance given in the case through `allowPlace` with a confirmation the case supplies
- Rev: 6 — C170

### session.b10 — What a review has judged

`review-scope.js` reads the diff through `reviewedDiff(cwd, base)` of `lib/git-utils.js`, which gives the files, the base and the head, null for a reference that names no commit; without a base it takes the merge base of `HEAD` with `origin/HEAD`, `origin/main`, `origin/master`, `main` or `master`, the first that is there. The id of a content is the one git gives its blob: `fileIds(cwd, files)` asks `git hash-object --stdin-paths`, which applies the same filters as a commit and stores nothing; that command reads its paths from the top of the repository wherever it is started, so it is started there and each path carries the prefix of `git rev-parse --show-prefix`; and `treeIds(cwd, commit)` reads `git ls-tree -r`. `lib/review-scope.js` keeps `{ pending, judged }` in `.magicspec/.cache/reviews/{workspace}.json`, each file with its `id` and the id it has at the `base` of the diff, which `treeIds` gives; an entry without a `base` stands for no judgement. An entry of the working tree is looked at with `lstat`, whose `ENOTDIR` means a file that is not there, as in `readTextIfPresent`. `openReview` writes `pending`, `closeReview` moves it under its record, `newestVerdict` reads the first word under `## Verdict` of the newest record whose target is a diff, and `holdsUnjudged` answers `lib/next-commands.js` for the files of the working tree, against the base that a review without a reference takes, and asks git for nothing when one of them was never judged.

- Defines: reviewedDiff, fileIds, treeIds, openReview, closeReview, holdsUnjudged, newestVerdict
- Visibility: interface
- Realizes: session.12
- Accept: `biome check` and the type check of the two files report nothing; the harness cases of session.12 pass
- Rev: 2 — C192
