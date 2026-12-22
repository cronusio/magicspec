# audit — binding for node

## Interface

The subcommands `analyze-coverage.js`, `extract-rationale.js` and `check-bloat.js` under `skills/magicspec/scripts/`, with `lib/doc-set-coverage.js`.

## Units

### audit.b1 — Coverage

`analyze-coverage.js` walks the project with `projectFiles` of `lib/doc-set-coverage.js`, narrows the files to the workspace's scope and prints the report of `setCoverage` of `lib/doc-set-coverage.js`: requirements no task and no check observes, map rows whose path is missing, files a row names that are missing (`map:{key}: {file} is missing`), files no row holds, and a scope entry that matches no file. The files without a row exclude `TEST_FILE` matches and `CHANGELOG.md`. `compareMap` compares the rows with the files and is also what the graph reads; `mapPathsOf` gives each row with the files its interface cell names, read by `fileNamesIn` of `lib/created-files.js`, and `holdingRow`, which `extract-rationale.js` asks too, decides by them for a row whose path is `.`. On a folder that is no registered workspace it prints one line saying so (`notSetLine`).

- Defines: setCoverage, compareMap, projectFiles, mapPathsOf, holdingRow
- Visibility: interface
- Realizes: audit.2, audit.5
- Accept: `biome check` of the two files reports nothing; the coverage harness case with a test file outside the rows passes; the cases of a removed file that a row names and of a row at `.` pass
- Rev: 5 — C107

### audit.b2 — Rationale kept only in code

`extract-rationale.js` matches `// MARKER:` and `# MARKER:` comments for the markers `NOTE`, `WHY`, `HACK`, `IMPORTANT`, `TODO`, `FIXME`, `SAFETY`, `WARN` and `PERF` in the files the kernel's walker yields, and lists the files no map row of a registered set holds (`mapPathsOf`, `holdingRow`) with their counts by marker.

- Defines: —
- Visibility: interface
- Realizes: audit.3
- Accept: `biome check skills/magicspec/scripts/extract-rationale.js` reports nothing
- Rev: 2 — C27

### audit.b3 — Size advisories

`check-bloat.js` counts lines (split on LF) of component files and task files and bytes of working documents — `product.md`, `rules.md`, `plan.md`, `changes.md` and `memory/state.md` — against the default thresholds — 300 and 500 lines, 250 and 400 lines, 30 and 60 KiB — or those under `bloat` in `settings.json`, and prints each signal with its remedy, which for `memory/state.md` is `update-state --done {address} --outcome "{shorter text}" --correct`; it always exits 0.

- Defines: —
- Visibility: interface
- Realizes: audit.4
- Accept: `biome check skills/magicspec/scripts/check-bloat.js` reports nothing; the harness cases of the size check pass
- Rev: 2 — C117

### audit.b4 — The checks that need no judgement

`ventilate.js` runs the checks of audit.6 from `lib/ventilation.js`, one exported function per code, each returning `{ code, file, line, detail }` entries, the files walked by the kernel's walker so ignored files are skipped; `--json` prints the list, otherwise one line per finding, the `SDD_REFERENCE_JUDGE` lines under `For the self-containment test:` and a count line; a token inside one already matched (`plan.md` in a state-folder path) is not counted again. The engine's own repository is told by the presence of `scripts/generate-checksums.js`; there the walk of the product's files leaves out the top-level `tests/` folder. `structure` and `unscoped` read a `scope` entry with `compilePathEntry` and `compilePathSet` of the kernel; `unscoped` goes into a folder only when an entry can cover something inside it (`mayHoldScope`), so a folder nobody covers is not walked.

- Defines: —
- Visibility: interface
- Realizes: audit.6
- Accept: `biome check` of the two files reports nothing; the harness cases of audit.6 pass
- Rev: 3 — C132
