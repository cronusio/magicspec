# audit — binding for node

## Interface

The subcommands `analyze-coverage.js`, `extract-rationale.js` and `check-bloat.js` under `skills/magicspec/scripts/`, with `lib/doc-set-coverage.js`.

## Units

### audit.b1 — Coverage

`analyze-coverage.js` walks the workspace's scope with the kernel's walker and labels each file `EXTRACTED` (a path of a Canonical References table, read by the kernel's shared reader), `INFERRED` (a sibling), `AMBIGUOUS` (a neighbouring folder) or `UNCOVERED`, exempting everything under `.magicspec/` from the total, and reports a listed path that is gone. On a document set it calls `setCoverage` of `lib/doc-set-coverage.js` instead: requirements no task and no check observes, map rows whose path is missing, files no row holds. The files without a row exclude `TEST_FILE` matches and `CHANGELOG.md`.

- Defines: setCoverage
- Visibility: interface
- Realizes: audit.1, audit.2, audit.5
- Accept: `biome check` of the two files reports nothing; the coverage harness case with a test file outside the rows passes
- Rev: 2 — C20

### audit.b2 — Rationale kept only in code

`extract-rationale.js` matches `// MARKER:` and `# MARKER:` comments for the markers `NOTE`, `WHY`, `HACK`, `IMPORTANT`, `TODO`, `FIXME`, `SAFETY`, `WARN` and `PERF` in the files the kernel's walker yields, and lists the files no Canonical References path covers with their counts by marker.

- Defines: —
- Visibility: interface
- Realizes: audit.3
- Accept: `biome check skills/magicspec/scripts/extract-rationale.js` reports nothing

### audit.b3 — Size advisories

`check-bloat.js` counts lines (split on LF) of specifications and phase workbooks and bytes of working documents against the default thresholds — 300 and 500 lines, 250 and 400 lines, 30 and 60 KiB — or those under `bloat` in `workspace.json`, and prints each signal with its remedy; it always exits 0.

- Defines: —
- Visibility: interface
- Realizes: audit.4
- Accept: `biome check skills/magicspec/scripts/check-bloat.js` reports nothing
