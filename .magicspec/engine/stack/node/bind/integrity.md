# integrity — binding for node

## Interface

The subcommands `update-engine-meta.js` and `check-prerequisites.js` under `skills/magicspec/scripts/`; the manifest `skills/magicspec/.checksums` and the version file `skills/magicspec/.version` they read.

## Units

### integrity.b1 — Verification and the version event

`update-engine-meta.js --check` hashes every tracked, non-ignored file of the skill folder except `.version` with SHA-256 and compares the result with `.checksums`, naming each changed, added or missing file, exits 1 on any and writes nothing. Without `--check`, on a difference, it first checks with `fs.existsSync` that `scripts/generate-checksums.js` exists, then that the comparison found no unreadable file and that `getAllFiles` gives no link (`lstatSync`) the project does not ignore, and exits 1 naming each it finds; then it raises the patch of `.version`, starts the builder with `execFileSync` on `process.execPath` to rewrite the manifest, starts `scripts/sync-engine-snapshot.js` the same way when it exists, and refreshes the host projections that exist. Absent the builder it records the finding `CHECKSUM_TOOLING_UNAVAILABLE`, prints the remedy of integrity.b3, changes nothing and exits 1; absent the snapshot writer it only warns.

- Defines: —
- Visibility: interface
- Realizes: integrity.1, integrity.2, integrity.3
- Accept: `node skills/magicspec/scripts/executor.js update-engine-meta --check` exits 0 on an unchanged engine; `biome check` of the file reports nothing
- Rev: 4 — C163

### integrity.b2 — The pre-flight check

`check-prerequisites.js` prints, with `--json`, one object holding the required artifacts that exist, the warnings — each with its `code` (`ENGINE_INTEGRITY`, `ENGINE_LINE_ENDINGS`, `PROJECTION_STALE`, the `ROLE_` codes, those of a card's fragments and checks among them, the `SETTINGS_` codes, `WORKSPACE_NAME_RESERVED` and `DOC_SET`) and its remedy — and an overall status; a missing required artifact, `ENGINE_INTEGRITY`, `ROLE_MISSING` and `ROLE_HANDOFF_DANGLING` fail it, nothing else. What a command does with a failed check is the Scope Filter of `references/init.md` (workflows.b3). It lists the set's documents as the required artifacts and reports a workspace registered under a reserved name with its remedy.

- Defines: —
- Visibility: interface
- Realizes: integrity.4, integrity.5
- Accept: `biome check skills/magicspec/scripts/check-prerequisites.js` reports nothing
- Rev: 6 — C133

### integrity.b3 — The comparison and its warning line

`lib/engine-integrity.js` compares the engine folder with `.checksums` once for both `check-prerequisites.js` and `check-docs.js`, and words the remedy of the installation, which `update-engine-meta.js`, the text of the hook in `install-hooks.js`, `lib/sync-projections.js` and `lib/state-readme.js` take from there. Which file of the folder counts as added is decided by one function that the comparison and `update-engine-meta.js --check` share: not in the manifest, not ignored by the project, in no folder of build noise, neither the manifest nor the version file, and none of the names of `SYSTEM_FILES` in `utils.js`, which `scripts/generate-checksums.js` passes over too. The walker `getAllFiles` reads the kind of an entry from the folder and never through a link, so a link is one file of the list; the manifest builder leaves it out. `check-docs.js` writes the `[ENGINE_INTEGRITY]` line on stderr before its own work, so stdout stays one finding per line; a manifest that cannot be read yields no line. A listed file is hashed with `hashFile`; one that throws is tried again every 100 ms while a budget of one second, shared by all files of the comparison, lasts, and not at all when a folder stands there (`EISDIR`); what stays unreadable is a row of `modified` without a delta that says so, so every report that names changed files names it. It records no diagnostic. `references/context.md` says what a workflow does with the line.

- Defines: —
- Visibility: interface
- Realizes: integrity.7
- Accept: `biome check skills/magicspec/scripts/lib/engine-integrity.js` reports nothing and `pnpm run typecheck` exits 0
- Rev: 6 — C159
