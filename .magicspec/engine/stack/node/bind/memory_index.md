# memory_index — binding for node

## Interface

The subcommands `memory-index.js` and `memory-query.js` under `skills/magicspec/scripts/`, with `lib/memory-sections.js`, `lib/memory-sqlite.js`, `lib/memory-fallback.js`, `lib/memory-refresh.js` and `lib/memory-embed.js`.

## Units

### memory_index.b1 — Sections and the store

`lib/memory-sections.js` splits each record of the state folder into sections (file, heading path, kind, line range; `sectionsOf`, `listArtifacts`) and parses a query (`parseQuery`). `lib/memory-sqlite.js` opens `.magicspec/.cache/memory.sqlite` with `node:sqlite` — a `sections` table and an FTS5 table `sections_fts` ranked by `bm25` — and `lib/memory-fallback.js` answers the same interface by reading the files when `node:sqlite` cannot load or FTS5 cannot be created; both carry `SCHEMA_VERSION`.

- Defines: sectionsOf, listArtifacts, parseQuery, openBackend
- Visibility: internal
- Realizes: memory_index.1, memory_index.5
- Accept: `biome check` of the three files reports nothing

### memory_index.b2 — Refresh and the subcommands

`lib/memory-refresh.js` brings the index up to date behind the kernel's file lock on `memory.lock`, rereading only files whose hash changed (`refresh`, `withFreshIndex`), and reports a failure as a finding with the advice to search the text. `memory-index.js` (`indexProject`; `--rebuild`) and `memory-query.js` (`queryProject`: ranked sections with file, heading path, line range and token cost, history kinds left out unless asked, the first line counting matches in force and in history and naming the next page) always exit 0.

- Defines: refresh, withFreshIndex, indexProject, queryProject
- Visibility: interface
- Realizes: memory_index.1, memory_index.2, memory_index.3, memory_index.5
- Accept: `biome check` of the three files reports nothing

### memory_index.b3 — The optional semantic ranking

`lib/memory-embed.js` reads the `memory.embeddings` setting of `workspace.json` (address, model, dimension, the name of the variable holding the key), sends sections without a vector in batches of `BATCH_SIZE` 32 with `fetch`, and combines the lexical and vector rankings by reciprocal rank fusion with `RRF_K` 60; with no setting or the variable unset it sends nothing.

- Defines: BATCH_SIZE, RRF_K, embedPending, fuse
- Visibility: internal
- Realizes: memory_index.4
- Accept: `biome check skills/magicspec/scripts/lib/memory-embed.js` reports nothing
