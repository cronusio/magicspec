# sync — binding for node

## Interface

The subcommand `sync.js` under `skills/magicspec/scripts/`, with one module per area — `lib/sync-state.js`, `lib/sync-projections.js`, `lib/sync-versions.js`, `lib/sync-docs.js`, `lib/sync-graph.js` — and the shared `lib/sync-report.js`, `lib/sync-config.js`, `lib/sync-markers.js` and `lib/doc-set-sync.js`.

## Units

### sync.b1 — The runner and its report

`sync.js` runs the areas of `ORDER` — `state`, `projections`, `versions`, `docs`, `graph` — limited by an area or workspace argument (`readScope`), with `--dry-run` writing nothing. `lib/sync-report.js` collects what each area wrote, left for a judgement with its command, and kept (`createReport`, `formatReport`) and writes a file only when its content differs (`writeIfChanged`, which compares by `readTextIfPresent` and writes through `patiently`, both of `utils.js`). No version is raised and no changelog written. The main of `sync.js` runs under `runMain`, so a file that fails to the last ends the run with exit 1 and one line.

- Defines: ORDER, readScope, createReport, writeIfChanged, formatReport
- Visibility: interface
- Realizes: sync.1, sync.2, sync.5
- Accept: `biome check` of the two files reports nothing; the cases of sync.5 pass
- Rev: 3 — C176

### sync.b2 — The areas

`lib/sync-state.js` recomputes the `Next` line of each live state, `lib/sync-projections.js` refreshes the host projections; `lib/sync-versions.js` and `lib/sync-docs.js` rewrite the version anchors and the documentation blocks registered under `sync.versions` and `sync.docs` of `workspace.json` (`readSyncConfig`), only between their markers (`markersOf`, `replaceRange`); `lib/sync-graph.js` rebuilds the graph and the wiki last. On a document set `lib/doc-set-sync.js` (`syncDocSet`) recomputes the `Next` line of `memory/state.md` and the step of the report through `computeNextAction` of `lib/next-action.js`, as `finalize.js` and `status-brief.js` do, answering no `Open` line, and lists each checker finding with the stage that owns it (`ownerOf`). `readSyncConfig` makes a problem of an entry whose path is there and is no file, so no reader is given a folder. The live memory there, each file that carries the version and the source and the target of each block are read by `readTextIfPresent`, whose null alone is a missing file.

- Defines: syncState, syncProjections, syncVersions, syncDocs, syncGraph, readSyncConfig, markersOf, replaceRange, syncDocSet
- Visibility: internal
- Realizes: sync.1, sync.2, sync.3, sync.4
- Accept: `biome check skills/magicspec/scripts/lib` reports nothing; the harness case of a held task passes; the cases of an entry that names no file pass
- Rev: 8 — C182

### sync.b3 — The readme in the projections area

After the integrity check, `lib/sync-projections.js` reads the readme by `readTextIfPresent` and gives `.magicspec/README.md` the text of `readmeText` of `lib/state-readme.js` through `writeIfChanged` when the file is missing, or holds `README_MARKER` and differs from that text once each `\r\n` is read as `\n` (an equal one counts as in sync), and passes over a file without the marker with no line in the report; when `readmeText` returns null it records the finding `README_NOT_WRITTEN` and writes nothing.

The same area brings an existing managed block of `.gitignore` to the lines of `versionControlLines` through `plannedIgnore` of `lib/hosts.js`, and writes no block into a file without one.

- Defines: —
- Visibility: internal
- Realizes: sync.6
- Accept: `biome check skills/magicspec/scripts/lib/sync-projections.js` reports nothing
- Rev: 3 — C176
