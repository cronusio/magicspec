# migration — Moving a project between layouts

Depends on: kernel, bootstrap, doc_set, sync

## Purpose

Takes a project from the earlier engine layout to the present skill folder, and one workspace of the 3.x layout to the document set: always a plan first, a move only after consent, and a state read from the files so an interrupted move continues where they stand.

## Requirements

### migration.1 — A plan before any change

`migrate` without `--apply` prints what the move would back up, install, rename, rewrite and remove, and changes nothing; a project already on the present layout gets the finished message.

- Accept: on a fixture of the earlier layout the plan lists the old engine files and the state folder rename, and every file is byte-identical afterwards

### migration.2 — The move from the earlier layout

`migrate --apply` backs up every file it removes, installs the projections of the hosts named, renames the state folder, rewrites the earlier command and folder names in the records it may edit, and removes the old engine last — only the files its old manifest names, and of those only the ones unchanged; a changed one is reported and kept. It never reads a log, so a second run after an interruption continues.

- Accept: after the apply the state folder has its present name, the old engine folder holds only the file the fixture changed, and a second apply reports nothing left to do

### migration.3 — What the rewrite may touch

The rewrite of earlier names edits only the specifications, the plan, the task files, the registries and the live memory, raising each specification's patch version with a history row; history sections, archives, retrospectives, changelogs and the constitution are never rewritten, and a product file that still uses an earlier name is reported, never edited.

- Accept: an earlier command name in an archive and in a product file is left as it was and the product file is listed

### migration.4 — The move of a workspace to the document set

`migrate --to 4` shows where each 3.x file of the workspace goes and the state of the new set written beside it in `next/` — absent, its checker findings, or clean; the apply step runs only on a clean set, moves the 3.x files under `archives/3x/` — the workspace's earlier `archives/` among them, so the workspace keeps no other archive —, then the set out of `next/` with the product document first, sets the workspace's format last and takes the link to the workspace registry out of the global registry's row. When no workspace is left on the 3.x layout, the apply step then carries the engine snapshot into the registry of workspaces and moves the global registry, the global constitution and the context file under the state folder's `archives/3x/`. A workspace already in the format gets one line and nothing else, unless the project's state folder or the workspace still holds those 3.x files: then the dry run plans their move and the apply step makes it.

- Accept: with `next/` absent the plan ends with the line naming the analysis that writes it; with a clean `next/` the apply leaves the set at the workspace root, the 3.x files under `archives/3x/` and the format set; on a project whose only workspace is already in the format and whose state folder still holds the global registry, the dry run plans the move and the apply leaves in the state folder only the registry of workspaces with the snapshot, the project version, the caches, the graph, `archives/3x/` and the workspace folders
- Assumption: every convention of the global constitution was carried into the set's `rules.md` by the analysis that wrote the set — if wrong: the move first lists the conventions of the global constitution that no rule of the set states, and stops
- Rev: 2 — C4
- Was (rev 1): `migrate --to 4` shows where each 3.x file of the workspace goes and the state of the new set written beside it in `next/` — absent, its checker findings, or clean; the apply step runs only on a clean set, moves the 3.x files under `archives/3x/`, then the set out of `next/` with the product document first, sets the workspace's format last and takes the link to the workspace registry out of the global registry's row. A workspace already in the format gets one line and nothing else. Accept: with `next/` absent the plan ends with the line naming the analysis that writes it; with a clean `next/` the apply leaves the set at the workspace root, the 3.x files under `archives/3x/` and the format set

### migration.5 — A move under way is visible

While a move to the document set is unfinished, the dry run says so and every other subcommand on the workspace stops and names the move; the scenarios of the workspace stay in place and the plan lists those that must be rewritten.

- Accept: with the product document moved up and the format not yet set, the dry run reports a move under way
