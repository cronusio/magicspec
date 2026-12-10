# finalizer — binding for node

## Interface

The subcommands `finalize.js`, `update-state.js`, `archive-phases.js` and `release-changelog.js` under `skills/magicspec/scripts/`, with `lib/significance.js`, `lib/changelog-writer.js`, `lib/changelog-bullets.js` and `lib/phase-archiver.js`.

## Units

### finalizer.b1 — Significance

`lib/significance.js` holds `WHITELIST`, the glob patterns per workflow — for each mutating workflow the router names, the paths of a 3.x workspace and those of a document set it writes (`product.md`, `rules.md`, `spec/**`, `stack/**`, `changes.md`, `plan.md`, `memory/**`, `simulations/**`) — and `computeSignificance`, which compares the content hashes of the working tree's changed paths with the snapshot stored in `.magicspec/.cache/finalize-state.json` and matches them with `compileGlob` (`*` within a segment, `**` across, `?` one character but `/`). In a project without version control the snapshot hashes the files the patterns match (`stateFolderFiles`) and ignores a file absent from both snapshots; the engine's state files are filtered from the changed artifacts and the significant files are sorted first.

- Defines: WHITELIST, compileGlob, computeSignificance
- Visibility: internal
- Realizes: finalizer.1
- Accept: `biome check skills/magicspec/scripts/lib/significance.js` reports nothing, and a `spec` finalization on a document set whose only change is `changes.md` is significant; the finalize harness case without git lists the task file
- Rev: 3 — C20

### finalizer.b2 — Version and changelog

On a significant run `finalize.js` takes `withFileLock` once for the version and the changelog together, raises the patch of the project version file named in `workspace.json` — read after the lock is taken — and appends bullets built by `lib/changelog-bullets.js` under `## [Unreleased]` through `lib/changelog-writer.js` (`appendBullet`, Keep a Changelog layout), each step switchable off in `workspace.json`. `release-changelog.js` renames `[Unreleased]` to a dated version heading with `releaseUnreleased` and opens a new empty one; it refuses, writing nothing, an unreleased section with no entry, a version already released and a version below the newest (`releaseRefusal`). `lib/changelog-bullets.js` words the `spec` bullet for a document set from its documents.

- Defines: appendBullet, releaseUnreleased, buildChangelogBullet
- Visibility: internal
- Realizes: finalizer.2, finalizer.3
- Accept: `biome check` of the four files reports nothing; the bullet of a set spec run names no registry
- Rev: 3 — C20

### finalizer.b3 — The live memory

`update-state.js` patches `STATE.md` (`updateState`): it recomputes the progress counters (`computeProgress`) and merges them into the progress block, appends decisions and constraints, finds or creates each section in the order of the form, keeps wrapped continuation lines with their entry and prunes to the line cap by whole entries, all behind the kernel's file lock; on a document set it rewrites the `Next` line of `memory/state.md` instead.

- Defines: updateState, computeProgress
- Visibility: interface
- Realizes: finalizer.4
- Accept: `biome check skills/magicspec/scripts/update-state.js` reports nothing

### finalizer.b4 — The next step and the report

`finalize.js --workflow=<name>` runs significance, version and changelog, the live memory and, after `run`, archival, then prints its outcome (a skipped run names the whitelist of the layout in use: `patternsOfFormat`), the diagnostics digest, the pending feedback notes and last the line `Next: /magicspec {command} {argument} — {demand} reasoning` (`handoffLine`), the step computed by `computeNextAction` from the workflow and the plan state (`classifyPlanState`); it clears the record of the command in flight. Exit non-zero is a warning to its caller. On a document set the step is computed by `nextStep` of `lib/doc-set-state.js`, which reads the `Open` lines of `memory/state.md`, and `finalize.js` replaces the command of the Open line the finalized workflow answered. On a document set `updateDocSetState` takes `simulationNextAction` first and `nextStep` after it, and `nextStep` names `spec` for a set with no stack layer.

- Defines: computeNextAction, classifyPlanState, handoffLine
- Visibility: interface
- Realizes: finalizer.5, finalizer.7
- Accept: `biome check skills/magicspec/scripts/finalize.js` reports nothing; the harness module of the finalizer passes with the cases of an Open line; the finalize harness cases of a simulation with findings and of a set without a stack layer pass
- Rev: 4 — C20

### finalizer.b5 — Phase archival

`lib/phase-archiver.js` finds every `tasks/phase-{N}.md` whose frontmatter status is `Done` and whose checklist holds no open item, read by the kernel's checklist reader whether lines end in LF or CRLF, moves it to `archives/tasks/` and rewrites the links of `TASKS.md` and `PLAN.md` (`archiveCompletedPhases`); `archive-phases.js` is the on-demand form. A workbook name without the phase shape is listed as not recognized; `archival.enabled = false` in `workspace.json` switches it off.

- Defines: findArchiveCandidates, archiveCompletedPhases
- Visibility: interface
- Realizes: finalizer.6
- Accept: `biome check` of the two files reports nothing
- Withdrawn: C27 — replaced by nothing

### finalizer.b6 — The commands beside the next step

`lib/next-commands.js` exports `besideCommands(context)`, which reads the working tree through `lib/git-utils.js`, the live state, the plan, the scenarios' `Last run` lines and the dependency manifests, and returns at most three `{command, reason}` entries in the order finalizer.8 lists, leaving out the handoff's own command; `finalize.js` prints them under the heading `Also useful now:` as `  /magicspec {command} — {reason}` before the handoff line, and prints nothing when the list is empty or `nextSteps.beside` of the settings is false.

- Defines: besideCommands
- Visibility: interface
- Realizes: finalizer.8
- Accept: `biome check` of the file reports nothing; the finalize case with a milestone recorded done and an uncommitted change prints `ship commit` and `measure health` before the handoff line
- Rev: 1 — C29
