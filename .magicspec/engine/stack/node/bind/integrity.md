# integrity — binding for node

## Interface

The subcommands `update-engine-meta.js` and `check-prerequisites.js` under `skills/magicspec/scripts/`; the manifest `skills/magicspec/.checksums` and the version file `skills/magicspec/.version` they read.

## Units

### integrity.b1 — Verification and the version event

`update-engine-meta.js --check` hashes every tracked, non-ignored file of the skill folder except `.version` with SHA-256 and compares the result with `.checksums`, naming each changed, added or missing file, exits 1 on any and writes nothing. Without `--check`, on a difference, it first checks with `fs.existsSync` that `scripts/generate-checksums.js` exists; then it raises the patch of `.version`, starts the builder with `execFileSync` on `process.execPath` to rewrite the manifest, starts `scripts/sync-engine-snapshot.js` the same way when it exists, and refreshes the host projections that exist. Absent the builder it records the finding `CHECKSUM_TOOLING_UNAVAILABLE`, prints the remedy, changes nothing and exits 1; absent the snapshot writer it only warns.

- Defines: —
- Visibility: interface
- Realizes: integrity.1, integrity.2, integrity.3
- Accept: `node skills/magicspec/scripts/executor.js update-engine-meta --check` exits 0 on an unchanged engine; `biome check` of the file reports nothing

### integrity.b2 — The pre-flight check

`check-prerequisites.js` prints, with `--json`, one object holding the required artifacts that exist, the warnings — each with its `code` (`ENGINE_INTEGRITY`, `ENGINE_LINE_ENDINGS`, `GHOST_REGISTRY`, `ORPHANED_SPEC`, `NAMING_VIOLATION`, `VERSION_DRIFT`, `STATUS_DRIFT`, `PROJECTION_STALE`, `PROJECTION_RETIRED`, the `ROLE_` codes `WORKSPACE_NAME_RESERVED`, `LAYOUT_EARLIER` and `DOC_SET` among them) and its remedy — and an overall status; only the blocking codes fail it. Its registry scans strip quoted text before matching a name. On a workspace in the document set it lists the set's documents (`setArtifactsOf`) as the required artifacts, takes a constitution the migration moved for no drift, and reports a folder the state folder holds under an earlier engine name or under a reserved workspace name with its remedy.

- Defines: —
- Visibility: interface
- Realizes: integrity.4, integrity.5, integrity.6
- Accept: `biome check skills/magicspec/scripts/check-prerequisites.js` reports nothing
- Rev: 2 — C19
