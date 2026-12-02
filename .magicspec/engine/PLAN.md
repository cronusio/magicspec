# Plan

## M1 — A project set up on the engine

- Priority: must
- Works after it: a project is set up on the engine and taken out again: `init` creates the state folder and its first workspace from the forms, writes the always-on rule and the skill link for a host, and a second run changes nothing; findings and feedback notes are recorded
- Observed by: in an empty temporary folder, `init` for one host creates the state folder, the first workspace and the projections and a second run creates nothing (bootstrap, templates, constitution); the runner refuses an unknown subcommand and answers help before any effect (kernel); a recorded finding and a feedback note appear in their stores (diagnostics)
- Needs: —
- Closes: kernel, templates, constitution, diagnostics, bootstrap

## M2 — Integrity and the document set checked

- Priority: must
- Works after it: an installed engine is verified against its manifest, a workspace passes its pre-flight, and a document set is checked without a model
- Observed by: the integrity check passes on the unchanged engine and the pre-flight passes on a fresh project (integrity); the checker reports no finding on the clean fixture set and its findings on the faulty ones (doc_set)
- Needs: M1
- Closes: doc_set, integrity

## M3 — Sessions that resume and finalize

- Priority: must
- Works after it: a mutating command leaves a resumable record, finalization raises the project version, writes the changelog and the live memory and prints one next step
- Observed by: the harness modules of session and finalizer pass
- Needs: M1, M2
- Closes: session, finalizer

## M4 — Audit, index and graph

- Priority: must
- Works after it: a project is measured against its specifications, its records are searchable by section, and the specification graph and its wiki are built
- Observed by: the harness modules of audit and memory_index pass; on a fresh project the graph builds and the wiki is written (graph)
- Needs: M1, M2
- Closes: audit, memory_index, graph

## M5 — Sync and migration

- Priority: must
- Works after it: derived state is brought back in line with its sources, projects move from the earlier layout and workspaces to the document set, and every subcommand keeps the command-line contract
- Observed by: the harness modules of sync and migration pass, and the command-line contract modules of `kernel` pass for every subcommand
- Needs: M1, M2, M3, M4
- Extends: kernel — the command table for every subcommand and the contract pinned by the harness
- Closes: sync, migration

## M6 — The command surface

- Priority: must
- Works after it: the person types `/magicspec <command>` and the router hands it to its body, which runs its stage with its review lenses
- Observed by: the shipped-text modules of workflows and router pass, and the role registry of the pre-flight reports no missing, dormant or dangling card (roles)
- Needs: M1, M2, M3, M4, M5
- Closes: roles, workflows, router

## M7 — The repository that maintains the engine

- Priority: should
- Works after it: the engine's version event regenerates its manifest, the repository syncs, releases and checks its links, continuous integration runs the checks, and the community files are in place
- Observed by: the harness modules of maintenance, dev_skill, ci and community pass
- Needs: M1, M2, M5
- Integrates: integrity+maintenance
- Closes: maintenance, dev_skill, ci, community

## M8 — A bare goal follows the remaining chain

- Priority: should
- Works after it: `/magicspec goal` with every milestone done and work left in the chain asks one question about the stage to end at and runs the chain to it
- Observed by: the shipped-text module of workflows passes with the pins of the chain
- Needs: M6
- Revises: workflows — a bare goal on a finished set follows the chain of remaining work (C1)

## M9 — The manifest in byte order

- Priority: should
- Works after it: the manifest of the engine folder lists its paths in the byte order of their UTF-8 form, whatever the locale
- Observed by: the harness module of manifest passes with the case of the order
- Needs: M7
- Revises: maintenance — the manifest is ordered by bytes (C2)

## M10 — The registry row of a document set

- Priority: should
- Works after it: `/magicspec sync` writes into the global registry row of a document set the number of its component files
- Observed by: the harness module of sync passes with the case of the row
- Needs: M5
- Revises: sync — the row of a document set is counted (C3)

## Backlog

- none
