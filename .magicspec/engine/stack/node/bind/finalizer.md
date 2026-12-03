# finalizer — binding for node

## Interface

The subcommands `finalize.js`, `update-state.js`, `archive-phases.js` and `release-changelog.js` under `skills/magicspec/scripts/`, with `lib/significance.js`, `lib/changelog-writer.js`, `lib/changelog-bullets.js` and `lib/phase-archiver.js`.

## Units

### finalizer.b1 — Significance

`lib/significance.js` holds `WHITELIST`, the glob patterns per workflow — for each mutating workflow the router names, the paths of a 3.x workspace and those of a document set it writes (`product.md`, `rules.md`, `spec/**`, `stack/**`, `changes.md`, `plan.md`, `memory/**`, `simulations/**`) — and `computeSignificance`, which compares the content hashes of the working tree's changed paths with the snapshot stored in `.magicspec/.cache/finalize-state.json` and matches them with `compileGlob` (`*` within a segment, `**` across, `?` one character but `/`).

- Defines: WHITELIST, compileGlob, computeSignificance
- Visibility: internal
- Realizes: finalizer.1
- Accept: `biome check skills/magicspec/scripts/lib/significance.js` reports nothing, and a `spec` finalization on a document set whose only change is `changes.md` is significant
- Rev: 2 — C6

### finalizer.b2 — Version and changelog

On a significant run `finalize.js` raises the patch of the project version file named in `workspace.json` and appends bullets built by `lib/changelog-bullets.js` under `## [Unreleased]` through `lib/changelog-writer.js` (`appendBullet`, Keep a Changelog layout), each step switchable off in `workspace.json`. `release-changelog.js` renames `[Unreleased]` to a dated version heading with `releaseUnreleased` and opens a new empty one.

- Defines: appendBullet, releaseUnreleased, buildChangelogBullet
- Visibility: internal
- Realizes: finalizer.2, finalizer.3
- Accept: `biome check` of the four files reports nothing

### finalizer.b3 — The live memory

`update-state.js` patches `STATE.md` (`updateState`): it recomputes the progress counters (`computeProgress`) and merges them into the progress block, appends decisions and constraints, finds or creates each section in the order of the form, keeps wrapped continuation lines with their entry and prunes to the line cap by whole entries, all behind the kernel's file lock; on a document set it rewrites the `Next` line of `memory/state.md` instead.

- Defines: updateState, computeProgress
- Visibility: interface
- Realizes: finalizer.4
- Accept: `biome check skills/magicspec/scripts/update-state.js` reports nothing

### finalizer.b4 — The next step and the report

`finalize.js --workflow=<name>` runs significance, version and changelog, the live memory and, after `run`, archival, then prints its outcome, the diagnostics digest, the pending feedback notes and last the line `Next: /magicspec {command} {argument} — {demand} reasoning` (`handoffLine`), the step computed by `computeNextAction` from the workflow and the plan state (`classifyPlanState`); it clears the record of the command in flight. Exit non-zero is a warning to its caller. On a document set the step is computed by `nextStep` of `lib/doc-set-state.js`, which reads the `Open` lines of `memory/state.md`, and `finalize.js` replaces the command of the Open line the finalized workflow answered.

- Defines: computeNextAction, classifyPlanState, handoffLine
- Visibility: interface
- Realizes: finalizer.5, finalizer.7
- Accept: `biome check skills/magicspec/scripts/finalize.js` reports nothing; the harness module of the finalizer passes with the cases of an Open line
- Rev: 2 — C7

### finalizer.b5 — Phase archival

`lib/phase-archiver.js` finds every `tasks/phase-{N}.md` whose frontmatter status is `Done` and whose checklist holds no open item, read by the kernel's checklist reader whether lines end in LF or CRLF, moves it to `archives/tasks/` and rewrites the links of `TASKS.md` and `PLAN.md` (`archiveCompletedPhases`); `archive-phases.js` is the on-demand form. A workbook name without the phase shape is listed as not recognized; `archival.enabled = false` in `workspace.json` switches it off.

- Defines: findArchiveCandidates, archiveCompletedPhases
- Visibility: interface
- Realizes: finalizer.6
- Accept: `biome check` of the two files reports nothing
