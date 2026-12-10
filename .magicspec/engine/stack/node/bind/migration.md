# migration — binding for node

## Interface

The subcommand `migrate.js` under `skills/magicspec/scripts/`, with `lib/migrate-to-4.js` and `lib/vocabulary-sweep.js`.

## Units

### migration.b1 — The move from the earlier layout

`migrate.js` detects the earlier layout (`detect`: the old engine folder `OLD_ENGINE_DIR`, the old state folder, the old per-command entries `OLD_COMMANDS`), classifies every file (`classify`) and prints the plan; with `--apply` it copies every file it will remove to `magicspec-migration-backup-{date}/`, projects the hosts named, renames the state folder and, when there is one, writes its readme through `writeReadme` of `lib/state-readme.js` and names it in step 3 of the printed plan, rewrites the earlier names through `lib/vocabulary-sweep.js` (`planSweep`, `applySweep`: specifications, plan, tasks, registries and live memory only, raising each specification's patch with a history row; history, archives, retrospectives, changelogs and the constitution untouched; product files reported) and removes the old engine last, only files of its old manifest whose hash is unchanged. Each step reads the files, never a log.

- Defines: detect, classify, OLD_ENGINE_DIR, OLD_COMMANDS, planSweep, applySweep
- Visibility: interface
- Realizes: migration.1, migration.2, migration.3
- Accept: `biome check` of the two files reports nothing
- Withdrawn: C32 — replaced by nothing

### migration.b2 — The move of a workspace to the document set

`lib/migrate-to-4.js` (`moveTo4`) runs under `migrate --to 4 --workspace={name}`: the dry run prints the place of each 3.x file and the state of `next/` — absent, the checker's findings on it, or clean; `--apply` runs only on a clean set, moves the 3.x files under the workspace's `archives/3x/` — the earlier `archives/tasks/` as `archives/3x/archives/tasks/` —, then the set out of `next/` with `product.md` first, writes `"format": "4"` into the workspace's entry last and takes the workspace link out of the global registry's row. When no workspace of `workspace.json` is left without `"format": "4"`, it writes the `**Engine Version:**` of `.magicspec/INDEX.md` into the `engineVersion` key of `workspace.json` and moves `.magicspec/INDEX.md`, `RULES.md` and `CONTEXT.md` into `.magicspec/.archives/3x/` (the name `ROOT_MOVED_FILES` and `ARCHIVES_DIR_NAME` give); on a workspace already in the format the dry run plans and `--apply` makes only those moves that remain. A move under way is read from the files: the dry run says so, and every other subcommand on the workspace stops and names it.

- Defines: moveTo4
- Visibility: interface
- Realizes: migration.4, migration.5
- Accept: `biome check skills/magicspec/scripts/lib/migrate-to-4.js` reports nothing
- Withdrawn: C32 — replaced by nothing

