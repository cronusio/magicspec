# sync — Bringing derived state up to date

Depends on: kernel, bootstrap, finalizer, doc_set, graph

## Purpose

After an edit outside the workflows or a new release of the engine, recomputes every derived file from its sources, writes only what differs and needs no judgement, and reports the rest with the one command that settles it.

## Requirements

### sync.1 — Areas in a fixed order

`sync` runs its areas in order — the live state, then the projections, the version anchors, the registered documentation blocks, and the graph last so the wiki and the index see what the others wrote; an area or a workspace named as argument limits the run to it, and `--dry-run` writes nothing.

- Accept: `sync --dry-run` writes no byte; a run limited to one area writes nothing of another
- Rev: 6 — C32

### sync.2 — Writes only what differs and needs no judgement

An area writes a derived file only when its computed content differs from what is stored; a disagreement that needs a judgement is listed with the one command that resolves it and left as it is, and a derived file no source produces any more is listed and kept.

- Accept: a second `sync` after a first writes nothing; a stale projection without the engine's marker is listed, not overwritten

### sync.3 — Registered version anchors and documentation blocks

A project registers in its registry of workspaces the files that carry its version and the documentation blocks generated between markers; `sync` rewrites each anchor and each block from its source and touches nothing outside the markers.

- Accept: a registered block between its markers is replaced and the text around the markers is byte-identical

### sync.4 — The document set

On a document set, `sync` recomputes the `Next` line of its live state by the rule finalization applies to the same state (finalizer.5) and lists every checker finding with the stage that owns it, repairing none. With nothing left for a judgement, the next step its report names is the one finalization names for that state.

- Accept: a fixture set with a stale `Next` line gets the computed one; a set whose only task not done has an `- Open:` line that ends with a command keeps `- Next: none`, and the report names that command; a checker finding is listed with its owning command
- Rev: 2 — C114
- Was (rev 1): On a document set, `sync` recomputes the `Next` line of its live state and lists every checker finding with the stage that owns it, repairing none.

### sync.5 — One report, no finalization

`sync` prints one report of what each area wrote, what it left for a judgement and what it kept; it raises no project version and writes no changelog entry.

- Accept: after a `sync` that wrote files the project version and the changelog are unchanged

### sync.6 — The readme of the state folder and the ignore block

In its projections area, which writes what the installed engine folder generates, after the integrity check, `sync` writes the readme of the state folder (bootstrap.8) when it is missing and rewrites a readme that carries the marker and differs from the form's text, compared as bootstrap.8 states, so a project set up by an earlier engine has the readme after its first `sync` on a newer one. A readme without the marker is the project's own file (P22): `sync` leaves it as it is and does not list it. Without a repository address in the engine folder, no readme is written, as bootstrap.8 states. In the same area `sync` brings the managed block of `.gitignore` (bootstrap.3) to the lines the installed engine writes; it adds no block to a file without one.

- Accept: on a project without the readme, `sync --dry-run` lists it and changes no byte, `sync` writes it and a second `sync` writes nothing; a readme without the marker is byte-identical after `sync` and absent from its report; a block that holds an earlier line is rewritten and a second `sync` writes nothing, and a project without the block gets none
- Rev: 2 — C33
