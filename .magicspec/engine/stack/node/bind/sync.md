# sync — binding for node

## Interface

The subcommand `sync.js` under `skills/magicspec/scripts/`, with one module per area — `lib/sync-registry.js`, `lib/sync-state.js`, `lib/sync-projections.js`, `lib/sync-versions.js`, `lib/sync-docs.js`, `lib/sync-graph.js` — and the shared `lib/sync-report.js`, `lib/sync-config.js`, `lib/sync-markers.js` and `lib/doc-set-sync.js`.

## Units

### sync.b1 — The runner and its report

`sync.js` runs the areas of `ORDER` — `registry`, `state`, `projections`, `versions`, `docs`, `graph` — limited by an area or workspace argument (`readScope`), with `--dry-run` writing nothing. `lib/sync-report.js` collects what each area wrote, left for a judgement with its command, and kept (`createReport`, `formatReport`) and writes a file only when its content differs (`writeIfChanged`). No version is raised and no changelog written.

- Defines: ORDER, readScope, createReport, writeIfChanged, formatReport
- Visibility: interface
- Realizes: sync.1, sync.2, sync.5
- Accept: `biome check` of the two files reports nothing

### sync.b2 — The areas

`lib/sync-registry.js` and `lib/sync-state.js` bring the registries and the live memory's progress in line, the first writing into the row of a document set the number of the files under its `spec/` folder (`countSetSpecs`) when `.magicspec/INDEX.md` exists, and creating no such file; `lib/sync-projections.js` refreshes the host projections; `lib/sync-versions.js` and `lib/sync-docs.js` rewrite the version anchors and the documentation blocks registered under `sync.versions` and `sync.docs` of `workspace.json` (`readSyncConfig`), only between their markers (`markersOf`, `replaceRange`); `lib/sync-graph.js` rebuilds the graph and the wiki last. On a document set `lib/doc-set-sync.js` (`syncDocSet`) recomputes the `Next` line of `memory/state.md` and lists each checker finding with the stage that owns it (`ownerOf`).

- Defines: syncRegistry, syncState, syncProjections, syncVersions, syncDocs, syncGraph, readSyncConfig, markersOf, replaceRange, syncDocSet, countSetSpecs
- Visibility: internal
- Realizes: sync.2, sync.3, sync.4
- Accept: `biome check skills/magicspec/scripts/lib` reports nothing
- Rev: 3 — C4
- Was (rev 2): the first writing into the row of a document set the number of the files under its `spec/` folder (`countSetSpecs`);
