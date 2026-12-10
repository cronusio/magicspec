# sync — Bringing derived state up to date

Depends on: kernel, bootstrap, finalizer, doc_set, graph

## Purpose

After an edit outside the workflows or a new release of the engine, recomputes every derived file from its sources, writes only what differs and needs no judgement, and reports the rest with the one command that settles it.

## Requirements

### sync.1 — Areas in a fixed order

`sync` runs its areas in order — the layout first, which moves a folder that the state folder holds under the name an earlier engine gave it to its present name (`graph/` to `.graph/`, `archives/` to `.archives/`) and leaves a folder that is a registered workspace where it is, then the registries and the live memory, then the projections, the version anchors, the registered documentation blocks, and the graph last so the wiki and the index see what the others wrote; an area or a workspace named as argument limits the run to it, and `--dry-run` writes nothing. No area reads or writes a registry of specifications: a project keeps none, and a workspace still on the 3.x layout is reported with the move that takes it to the document set.
A workspace in the document set format has no registry of its own: while the project keeps a global registry — a workspace is still on the 3.x layout — the workspace's row there holds the number of component files under its `spec/` folder, and `sync` keeps that number current. A project with no global registry gets none written.

- Accept: `sync --dry-run` writes no byte; on a project whose state folder holds no global registry `sync` creates none and a workspace without the format is reported with `migrate --to 4`; on a fixture whose state folder holds `graph/` and `archives/3x/` `sync` moves them to `.graph/` and `.archives/3x/` with their files, a second run writes nothing, and a registered workspace named `graph` keeps its folder
- Rev: 5 — C27
- Was (rev 4): `sync` runs its areas in order — the layout first, which moves a folder that the state folder holds under the name an earlier engine gave it to its present name (`graph/` to `.graph/`, `archives/` to `.archives/`) and leaves a folder that is a registered workspace where it is, then the registries and the live memory, then the projections, the version anchors, the registered documentation blocks, and the graph last so the wiki and the index see what the others wrote; an area or a workspace named as argument limits the run to it, and `--dry-run` writes nothing. A workspace in the document set format has no registry of its own: while the project keeps a global registry — a workspace is still on the 3.x layout — the workspace's row there holds the number of component files under its `spec/` folder, and `sync` keeps that number current. A project with no global registry gets none written. Accept: `sync --dry-run` on a fixture with a stale registry count reports the area and changes no byte; after `sync` the row of a document set holds the number of its component files; on a project whose state folder holds no global registry `sync` creates none; on a fixture whose state folder holds `graph/` and `archives/3x/` `sync` moves them to `.graph/` and `.archives/3x/` with their files, a second run writes nothing, and a registered workspace named `graph` keeps its folder

### sync.2 — Writes only what differs and needs no judgement

An area writes a derived file only when its computed content differs from what is stored; a disagreement that needs a judgement is listed with the one command that resolves it and left as it is, and a derived file no source produces any more is listed and kept.

- Accept: a second `sync` after a first writes nothing; a stale projection without the engine's marker is listed, not overwritten

### sync.3 — Registered version anchors and documentation blocks

A project registers in its registry of workspaces the files that carry its version and the documentation blocks generated between markers; `sync` rewrites each anchor and each block from its source and touches nothing outside the markers.

- Accept: a registered block between its markers is replaced and the text around the markers is byte-identical

### sync.4 — The document set

On a document set, `sync` recomputes the `Next` line of its live state and lists every checker finding with the stage that owns it, repairing none.

- Accept: a fixture set with a stale `Next` line gets the computed one, and a checker finding is listed with its owning command

### sync.5 — One report, no finalization

`sync` prints one report of what each area wrote, what it left for a judgement and what it kept; it raises no project version and writes no changelog entry.

- Accept: after a `sync` that wrote files the project version and the changelog are unchanged

### sync.6 — The readme of the state folder

In its projections area, which writes what the installed engine folder generates, after the integrity check, `sync` writes the readme of the state folder (bootstrap.8) when it is missing and rewrites a readme that carries the marker and differs from the form's text, compared as bootstrap.8 states, so a project set up by an earlier engine has the readme after its first `sync` on a newer one. A readme without the marker is the project's own file (P22): `sync` leaves it as it is and does not list it. Without a repository address in the engine folder, no readme is written, as bootstrap.8 states.

- Accept: on a project without the readme, `sync --dry-run` lists it and changes no byte, `sync` writes it and a second `sync` writes nothing; a readme without the marker is byte-identical after `sync` and absent from its report
- Rev: 1 — C10
