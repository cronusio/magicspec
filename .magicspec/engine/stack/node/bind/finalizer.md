# finalizer — binding for node

## Interface

The subcommands `finalize.js`, `update-state.js` and `release-changelog.js` under `skills/magicspec/scripts/`, with `lib/significance.js`, `lib/changelog-writer.js` and `lib/next-commands.js`.

## Units

### finalizer.b1 — Significance

`lib/significance.js` holds `WHITELIST`, the glob patterns per workflow — for each mutating workflow the router names, the paths of the document set it writes (`product.md`, `rules.md`, `spec/**`, `stack/**`, `changes.md`, `plan.md`, `memory/**`, `simulations/**`) — and `computeSignificance`, which compares the content hashes of the working tree's changed paths with the snapshot stored in `.magicspec/.cache/finalize-state.json` and matches them with `compileGlob` (`*` within a segment, `**` across, `?` one character but `/`). In a project without version control the snapshot hashes the files the patterns match (`stateFolderFiles`) and ignores a file absent from both snapshots; the engine's state files are filtered from the changed artifacts and the significant files are sorted first.

- Defines: WHITELIST, compileGlob, computeSignificance
- Visibility: internal
- Realizes: finalizer.1
- Accept: `biome check skills/magicspec/scripts/lib/significance.js` reports nothing, and a `spec` finalization on a document set whose only change is `changes.md` is significant; the finalize harness case without git lists the task file
- Rev: 4 — C31

### finalizer.b2 — The version, and releasing the changelog

On a significant run `finalize.js` takes `withFileLock` once and raises the patch of the project version file the settings name, read after the lock is taken, unless the settings or `--no-bump` switch it off. It writes no changelog; `--no-changelog` is parsed and ignored. `release-changelog.js` renames `[Unreleased]` to a dated version heading with `releaseUnreleased` of `lib/changelog-writer.js` and opens a new empty one; it refuses, writing nothing, an unreleased section with no entry, a version already released and a version below the newest (`releaseRefusal`).

- Defines: releaseUnreleased
- Visibility: internal
- Realizes: finalizer.2, finalizer.3
- Accept: `biome check` of the three files reports nothing; the finalize case that writes nothing into a changelog passes
- Rev: 5 — C93

### finalizer.b3 — The live memory

`updateSessionState` of `finalize.js` reads `memory/state.md` and the set, answers the `Open` line of the finalized workflow, writes the first ready task or `none` on the `Next` line and leaves every other line as it was; a failure is a recorded finding, never a failed run. `update-state.js` writes the one record a script keeps beside it, the goal in `memory/goal.md` (`--goal-file`, `--goal-clear`), behind the kernel's file lock.

- Defines: updateSessionState
- Visibility: internal
- Realizes: finalizer.4
- Accept: `biome check` of the two files reports nothing; the harness cases of the `Next` line and of an `Open` line pass
- Rev: 2 — C31

### finalizer.b4 — The next step and the report

`finalize.js --workflow=<name>` runs significance, the version and the live memory, then prints its outcome (a skipped run names the whitelist), the diagnostics digest, the pending feedback notes, the commands beside the next step and last the line `Next: /magicspec {command} {argument} — {demand} reasoning` (`handoffLine`); it clears the record of the command in flight. Exit non-zero is a warning to its caller. The step is `computeNextAction` of `lib/next-action.js`, which the status briefing calls too: `simulationNextAction` first, on the findings `readSimulationFindings` of `lib/simulation-findings.js` reads from the result and the mode of each step line, the rest of the line being the observed text, and `nextStep` of `lib/doc-set-state.js` after it, the engine's work queue last, which reads the `Open` lines of `memory/state.md`, names `spec` for the first version where `product.md` is missing and for the stack layer where only that is, and, for a milestone without tasks, takes one not done whose `Needs` are done, of the highest priority, ties to the plan order, else names the observation of the first milestone not done whose tasks are written.

- Defines: handoffLine
- Visibility: interface
- Realizes: finalizer.5, finalizer.7
- Accept: `biome check skills/magicspec/scripts/finalize.js` reports nothing; the harness module of the finalizer passes with the cases of an Open line; the finalize harness cases of a simulation with findings, one of them a step line that ends with `specification gap`, of a set without a stack layer and of a workspace without `product.md` pass; the finalize harness case of the stage a workspace waits for names the tasks of the milestone of highest priority and the observation of a milestone another one needs
- Rev: 9 — C112
- Was (rev 8): `finalize.js --workflow=<name>` runs significance, the version and the live memory, then prints its outcome (a skipped run names the whitelist), the diagnostics digest, the pending feedback notes, the commands beside the next step and last the line `Next: /magicspec {command} {argument} — {demand} reasoning` (`handoffLine`); it clears the record of the command in flight. Exit non-zero is a warning to its caller. The step is `computeNextAction` of `lib/next-action.js`, which the status briefing calls too: `simulationNextAction` first, on the findings `readSimulationFindings` of `lib/simulation-findings.js` reads from the result and the mode of each step line, the rest of the line being the observed text, and `nextStep` of `lib/doc-set-state.js` after it, the engine's work queue last, which reads the `Open` lines of `memory/state.md`, names `spec` for a set with no stack layer and, for a milestone without tasks, takes one not done whose `Needs` are done, of the highest priority, ties to the plan order, else names the observation of the first milestone not done whose tasks are written.

### finalizer.b5 — Phase archival

`lib/phase-archiver.js` finds every `tasks/phase-{N}.md` whose frontmatter status is `Done` and whose checklist holds no open item, read by the kernel's checklist reader whether lines end in LF or CRLF, moves it to `archives/tasks/` and rewrites the links of `TASKS.md` and `PLAN.md` (`archiveCompletedPhases`); `archive-phases.js` is the on-demand form. A workbook name without the phase shape is listed as not recognized; `archival.enabled = false` in `workspace.json` switches it off.

- Defines: findArchiveCandidates, archiveCompletedPhases
- Visibility: interface
- Realizes: finalizer.6
- Accept: `biome check` of the two files reports nothing
- Withdrawn: C27 — replaced by nothing

### finalizer.b6 — The commands beside the next step

`lib/next-commands.js` exports `besideCommands(context)`, which reads the working tree through `lib/git-utils.js`, the live state, the plan, the scenarios' `Last run` lines and the dependency manifests, and returns at most three `{command, reason}` entries in the order finalizer.8 lists, leaving out the handoff's own command and the one just finalized, and naming `docs sync` only where `keepsDocumentation` finds a `docs/` folder or a readme; `finalize.js` prints them under the heading `Also useful now:` as `  /magicspec {command} — {reason}` before the handoff line, and prints nothing when the list is empty or `nextSteps.beside` of the settings is false.

- Defines: besideCommands
- Visibility: interface
- Realizes: finalizer.8
- Accept: `biome check` of the file reports nothing; the finalize case with a milestone recorded done and an uncommitted change prints `ship commit` and `measure health` before the handoff line
- Rev: 2 — C35

### finalizer.b7 — The reads of the working tree and the history

`lib/git-utils.js` exports `fileChanges(cwd, relPaths)`, which returns the status and the line counts of the named files from one `git status --porcelain -z --no-renames --untracked-files=all` and one `git diff --numstat -z --no-renames --relative HEAD`, the paths of the status taken against the prefix of `cwd` in the repository; `computeSignificance` and the changed artifacts of `finalize.js` call it once each. The day of a `Done` line in `lib/next-commands.js` comes from `addedDays(cwd, relPath)`, one `git log -p` of the live state that gives for every added line the day of the first commit that added it.

- Defines: fileChanges, addedDays
- Visibility: internal
- Realizes: finalizer.9
- Accept: `biome check` of the four files reports nothing; the finalize case that counts the version-control processes passes, and the case of the listed statuses and counts passes
- Rev: 1 — C92
