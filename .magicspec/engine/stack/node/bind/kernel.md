# kernel — binding for node

## Interface

The runner `skills/magicspec/scripts/executor.js`, the command table `skills/magicspec/scripts/lib/commands.js`, the shared helpers `skills/magicspec/scripts/utils.js` and the shared readers under `skills/magicspec/scripts/lib/`, each a CommonJS module whose functions are exported through `module.exports`; the manifest `skills/magicspec/scripts/package.json`; and the harness scaffolding under `tests/`.

## Units

### kernel.b1 — The runner and the command guard

`executor.js` takes the subcommand name as its first argument, accepts only a name of lowercase letters, digits and hyphens that the command table lists, and starts `{name}.js` beside it with `process.execPath`, so that a child runs on the Node.js installation of its parent and never on a `node` found first on the search path; before anything else it compares the major number of `process.versions.node` with its constant `MIN_NODE_MAJOR` (22, the same number as the manifest's `engines.node` floor) and refuses an older one with a `HALT:` line. It resolves `--workspace`, then `MAGIC_WORKSPACE`, then the registry's default, refuses an unregistered or malformed name, and hands the child the workspace through its environment. While the child runs it listens to `SIGINT`, `SIGTERM` and `SIGHUP`, so that it outlives none of its work: outside Windows it hands the signal on with `child.kill`; on Windows, where that call ends a process at once and the console tells every process of its own accord, it only waits. It exits with the child's code, and when the child ended by a signal the runner was sent, it takes its listeners away and sends itself the same signal; a child ended by any other signal is told in one line, with exit 1. `lib/commands.js` holds the command table — one entry per subcommand with its usage and options — and the guard every subcommand calls first: `guardArgv` answers `--help` and `-h` with `helpFor` and refuses an option the entry does not list, and a required option that is missing, through `validateArgv`, both before the subcommand reads or writes a file. A workspace name is refused when it is malformed or one a file system reserves for a device (`CON`, `NUL`, `COM1` and the like), and an unreadable `workspace.json` stops the run with one line naming the file and the remedy.

- Defines: COMMANDS, guardArgv, validateArgv, helpFor
- Visibility: interface
- Realizes: kernel.1, kernel.2, kernel.4, kernel.6, kernel.14
- Accept: `node skills/magicspec/scripts/executor.js nosuch` and `... ../x` exit 1 naming the refusal; `biome check` and `pnpm run typecheck` report nothing on the two files
- Rev: 4 — C152

### kernel.b2 — Paths, flags and the scan floor

`utils.js` resolves the project root (`resolveProjectRoot`: `--root`, then `MAGIC_ROOT`, then the nearest folder upward holding the state folder, then the git root, then the working folder) and the state folder (`resolveDesignRoot`); it holds the name of the graph folder the engine keeps at the root of the state folder — `GRAPH_DIR_NAME`, with a leading full stop, beside the cache — and `graphPaths`, the scan floor `BUILD_NOISE_DIRS`, with `ROOT_ONLY_NOISE_DIRS` skipped only under the root and the engine copies a host keeps inside the project (`ENGINE_COPY_DIRS`) skipped wherever they lie, the `.gitignore` reader `loadGitignore` and the walker `walkFiles` that applies both and follows no link, the flag parser `parseFlags`, the waiting retry `patiently(step, file)`, which takes a step again after 100 milliseconds, ten times in all, and throws the last failure, with the file added to a message that does not hold it, since the runtime names no path when a read or a write of a file already open is refused, and `runMain`, which runs a script's main only when the file is the entry point and turns a thrown error into exit 1. `writeFileSafe` writes through `patiently`, and so do the writes of the records of kernel.15 that do not go through it: `memory/state.md` in `finalize.js`, the lines and the goal in `update-state.js`, the files `mark-built.js` rewrites, whatever `sync` writes by `writeIfChanged` of `lib/sync-report.js`, the `renameSync` that puts a record in its place in `lib/invocation.js`, `lib/feedback.js` and `lib/project-scripts.js`, and the `rmSync` of `clearInvocation` and of the goal; `lib/engine-update.js` uses the same function. No write among them that goes over a file is a plain `writeFileSync`, which empties the file as it opens it and leaves it empty when the write is refused: each goes through `overwrite(file, content)`, which opens a file that is there with `r+`, reads it, writes from its start and cuts it to the new length, all by the same handle, and creates one that is not there. When the write or the cut is refused, it writes what it read back from the start, cuts the file to its old length if it had grown, and throws the refusal; each write names its position, since the handle stands at the end after the reading. The cut comes last: made first, it would lose the end of the old text where another program has locked the content. Windows refuses it alone, with the write passed, while another program has the file mapped into memory. Without the wait, `overwrite` also writes what is there already in `lib/hosts.js`, `lib/state-readme.js` and `create-workspace.js`. It renames nothing into place, since Windows refuses the rename while another program has the file open without sharing its removal, where a write passes, and a rename would part a hard link from its twins. `readTextIfPresent(file)` reads through it too: `ENOENT` and `ENOTDIR`, a path that leads through a file, give null at once, any other failure is tried again and thrown at the last. Whatever reads one of these records before it changes it reads by this function and by no `catch` of its own: `readVersion` of `lib/project-version.js`, the live memory and `readState` in `finalize.js`, `writeStateLines` in `update-state.js`, the reader of a set in `check-docs.js`, `mark-built.js`, `loadStore` of `lib/feedback.js`, `readInvocation` of `lib/invocation.js`, `readAllowances` of `lib/project-scripts.js`, `writeReadme` of `lib/state-readme.js`, and in `sync` `writeIfChanged`, `stateOf` of `lib/doc-set-sync.js` and `syncReadme` of `lib/sync-projections.js`. On Windows such a hold shows as `EBUSY`, as `EPERM` or `EACCES` at a rename, and as `UNKNOWN` when the other program has the file mapped into memory, so no list of codes but those of an absent file decides.

- Defines: resolveProjectRoot, resolveDesignRoot, GRAPH_DIR_NAME, graphPaths, BUILD_NOISE_DIRS, ROOT_ONLY_NOISE_DIRS, ENGINE_COPY_DIRS, loadGitignore, walkFiles, parseFlags, patiently, overwrite, readTextIfPresent, runMain
- Visibility: interface
- Realizes: kernel.3, kernel.5, kernel.15
- Accept: `biome check skills/magicspec/scripts/utils.js` reports nothing; the cases of kernel.15 pass, those of a refusal without a path, of a file that refuses only a change of its content and of one that refuses only to become shorter included
- Rev: 10 — C189

### kernel.b3 — The shared readers

One module per shared reader under `lib/`: `git-utils.js` (`isGitRepo`, `changedPaths`, `fileVersions`, every git call by argument array, absence a result, never a throw), `file-lock.js` (`withFileLock`, a lock file taken over when older than its limit), `count-tokens.js` (`countTokens`: UTF-16 length divided by four, rounded up), `project-version.js` (`readVersion`, `bumpPatch`), `doc-set-state.js` (`isRegisteredWorkspace`), `scan-hygiene.js` (`stripQuoted`), `simulation-findings.js` and `in-flight.js` (`collectInFlight`).

- Defines: isGitRepo, changedPaths, fileVersions, withFileLock, countTokens, readVersion, bumpPatch, isRegisteredWorkspace, stripQuoted, collectInFlight
- Visibility: interface
- Realizes: kernel.7, kernel.8, kernel.9, kernel.10
- Accept: `pnpm run typecheck` exits 0 and `biome check skills/magicspec/scripts/lib` reports nothing
- Rev: 3 — C32

### kernel.b4 — The shipped manifest

`skills/magicspec/scripts/package.json` holds `{"type": "commonjs", "engines": {"node": ">=22"}, "repository": "https://github.com/cronusio/magicspec"}`: it makes every script of the folder CommonJS whatever the installing project declares, and its `engines` floor is the same number as the runner's.

- Defines: —
- Visibility: internal
- Realizes: —
- Accept: the file parses as JSON with exactly those three keys
- Rev: 2 — C36

### kernel.b5 — The harness scaffolding

`tests/engine.js` is the harness entry: one `describe` of `node:test` that registers every area module of `tests/engine/` once, in a fixed order, and holds no case itself. `tests/engine/lib/base.js` and `tests/engine/lib/sim.js` hold the shared fixture builders — temporary projects and workspaces, git fixtures, copies of the engine folder — and a runner that starts a subcommand in a fixture; `tests/engine/lib/held.js` starts one while a file is held, against `writeFileSync` and `renameSync` alone, against `readFileSync` and `rmSync` as well, against `readFileSync` alone, or against the cut of an open file to a smaller length alone, for the first calls or for all of them, each refusal with the path in its message, as opening a held file gives it, or without one, as reading a file whose bytes are locked does and cutting one that another program has mapped into memory always does; a write refused without one has emptied the file when the call empties it at its opening, as the system does, and a write by a handle is refused like one by a path; what was written before a refused cut stays in the file, as the system leaves it; a case that says an unread file is not written over uses the hold against `readFileSync` alone, since a refused write would keep the file whatever the reader did; `tests/engine/fixtures/` holds the fixture trees.

- Defines: —
- Visibility: internal
- Realizes: —
- Accept: `node --test tests/engine.js` loads every registered module
- Rev: 6 — C189

### kernel.b6 — The command table for every subcommand

The command table holds an entry, with its usage and options, for every subcommand of the engine — those of the document set, integrity, the session, finalization, the audit, the index, the graph and sync included — so that every one of them answers `--help` and `-h` and refuses an unknown option and a missing required one before any effect, and prints one option form (`--name=<value>`) in its usage and its help, and the command-line contract is pinned by the harness: the hardening of what a finding may run and what reaches git, the root and the state folder from a subfolder, registered workspaces only, and one scan floor for every scanner.

- Defines: —
- Visibility: internal
- Realizes: kernel.2, kernel.3, kernel.4, kernel.5
- Accept: every subcommand given `--help` or `-h` exits 0 and given `--nosuch` exits non-zero
- Rev: 3 — C32

### kernel.b7 — The settings file

`lib/settings.js` exports `SETTINGS` — per key its kind, its default and the environment variable that outranks it (`finalization.enabled` ← `MAGIC_FINALIZE`, `checks.drift` ← `MAGIC_DRIFT_CHECK`, `checks.resume` ← `MAGIC_RESUME_CHECK`, `checks.decisionAutonomy` ← `MAGIC_DECISION_AUTONOMY`, `checks.replan` ← `MAGIC_POST_TASK_REPLAN`; `run.builder` is the choice `auto`, `subagent` or `session`, `auto` by default) — and `readSettings(projectRoot)`, which returns each value with its source; `RETIRED` names the keys an earlier version wrote, which are accepted and ignored (`finalization.autoChangelog`); every subcommand that read a setting from `workspace.json` or an environment variable reads it here. `settings.js` prints the settings in force (`--json` for the structured form) and writes nothing; `templates/settings.json` carries every key with its default; `check-prerequisites` reports `SETTINGS_UNKNOWN` and `SETTINGS_KIND`.

- Defines: SETTINGS, readSettings
- Visibility: interface
- Realizes: kernel.11
- Accept: `biome check` and the type check of the two files report nothing; the settings case passes
- Rev: 4 — C119

### kernel.b8 — The record of the host

`lib/host-session.js` exports `recordedSession(env)`, which finds the log of the Claude Code session named by `CLAUDE_CODE_SESSION_ID` under the `projects` folder of `CLAUDE_CONFIG_DIR` or `~/.claude`, reads its last mebibyte and returns `{tokens, model}` of the latest answer that is no side conversation, or null; every fault reads as null. No other host keeps a record the engine reads.

- Defines: recordedSession
- Visibility: interface
- Realizes: kernel.12
- Accept: `biome check` and the type check of the file report nothing; the case of kernel.12 passes
- Rev: 1 — C119

### kernel.b9 — The runner of role checks

`role-check.js` takes `[role] [check] [value]...`, resolves the file through `namedFiles` of `lib/role-tables.js`, so that no name reaches a path the table does not hold, requires it and prints its `lines`; the exit status is 1 when `ok` is false, when the check throws and when nothing fits the names. The command table holds its entry.

- Defines: —
- Visibility: interface
- Realizes: kernel.13
- Accept: `biome check` and the type check of the file report nothing; the case of kernel.13 passes
- Rev: 1 — C120
