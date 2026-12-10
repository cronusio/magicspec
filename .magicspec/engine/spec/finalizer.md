# finalizer — The work after a workflow

Depends on: kernel, diagnostics, session, bootstrap, doc_set

## Purpose

Closes every mutating command the same way: decides whether what it changed is significant, raises the project version and writes a changelog entry when it is, updates the workspace's live memory with progress and the next step, archives finished phases, and prints one report ending with the next step.

## Requirements

### finalizer.1 — Significance by a fixed list

`finalize --workflow=<name>` counts a run as significant only when the files it changed — the changes in the working tree since the last finalization, by content fingerprint — match the list of path patterns fixed for that workflow, where `*` matches within one folder or file name, `**` matches across folders and `?` matches one character other than `/`; no other judgement is applied. Each mutating workflow has its list for both layouts of a workspace: on a document set, the documents of the set that workflow writes. A run that is not significant skips the version and the changelog and says why. Without version control the fingerprints are taken over every file the patterns match, folder patterns included, and the state files of the engine itself are never counted as changed artifacts; the significant files come first in the list.

- Accept: a `spec` run that changed only a file outside its patterns reports a skip naming the patterns; one that changed a specification is significant, and so is one that changed only a unit or `changes.md` of a document set; in a project that is no repository a `task` run that wrote `stack/node/tasks/M1.md` is significant and lists that file, not the plan
- Rev: 3 — C20

### finalizer.2 — Project version and changelog

A significant run raises the patch number of the project version — the file at the configured path holds the version alone, as major.minor.patch — and adds bullets describing the change to the open unreleased section of the configured changelog, each switchable off in the registry of workspaces; the engine's own version is never touched here. Raising the version and adding the bullets is one step that one run at a time takes, which reads the version it raises when it takes the step. The bullet of a `spec` run on a document set names its documents and no registry.

- Accept: a significant run in a fixture raises the project version by one patch and adds a bullet under the unreleased heading; with the automatic bump switched off the version is unchanged; three significant runs started at the same time raise it by three; the bullet of a `spec` run on a document set names `product.md` and the specifications it wrote
- Rev: 3 — C20

### finalizer.3 — Releasing the changelog is an explicit act

`release-changelog` renames the unreleased section to a dated version heading and opens an empty one; finalization never does it, since only the maintainer knows what a release is. It refuses, with exit status 1 and nothing written, an unreleased section that holds no entry, a version that already has a heading and a version below the newest one released.

- Accept: `release-changelog` turns the unreleased section into a dated heading and leaves a new empty unreleased section; a finalization leaves the heading as it was; the three refusals each leave the changelog byte-identical
- Rev: 2 — C18

### finalizer.4 — The live memory is updated, never clobbered

Finalization updates the workspace's live memory: the progress counters are recomputed and merged into the progress block without removing narrative, decisions and constraints are appended, each logical entry keeps its wrapped continuation lines, the sections it writes are found or created in place, and the file is pruned to its line cap by whole entries. On a document set it recomputes the `Next` line of the live state instead. An `- Open:` line on a milestone or task not done ends with the one command that resolves it; finalization of that command answers the line, whose command it replaces by the stage that follows — `plan` after `spec`, `task` after `plan`, `run` after any other — keeping the rest of the line.

- Accept: a live memory whose progress block holds a narrative line keeps it after an update that changes the counters, and a wrapped decision keeps its continuation lines through a prune; on a set whose live state holds `- Open: M1 — {blocker}; /magicspec plan docs`, finalization of `plan` leaves that line ending with `/magicspec task docs`
- Rev: 2 — C7

### finalizer.5 — The next step is computed

The next step is computed from the workflow that ran and the state of the document set — the first ready task, a milestone whose tasks are not written, a placed change no milestone builds, a set whose milestones are all done — and printed as one handoff line naming one command. An `- Open:` line on a milestone or task not done that ends with a command makes that command the step, after a ready task of another address and ahead of the observation of that milestone, so the step never repeats an observation recorded as not holding; a task with such a line is not ready, and a line that names no command, such as a wait for consent, leaves the step as it is. Findings a simulation has just recorded outrank whatever the document set waits for: the step is the repair, `fix`. A set whose stack layer is not written names `spec` for it. With every milestone done and a scenario step still recorded as failing whose repair is built — a change that reads `built` and names the scenario under `Source` — the step is `/magicspec simulate {workspace}`, since only a new run closes the finding.

- Accept: after a `task` run that leaves a ready task the next step names `/magicspec run`; with every milestone done and nothing pending it names the completion step; on a set whose tasks are all done and whose live state holds `- Open: M1 — {blocker}; /magicspec migrate --to 4 docs`, the step names that command and not the observation of M1; a `simulate` run that leaves a failed step on a document set ends naming `/magicspec fix {workspace}`, and a set with `product.md` and no `stack/` names `/magicspec spec {workspace}`; a set whose milestones are done, whose scenario step still reads failed and whose built change names that scenario ends naming `/magicspec simulate {workspace}`
- Rev: 5 — C27
- Was (rev 4): The next step is computed from the workflow that ran and the state of the plan — the first actionable task of the active phase, a phase that is blocked, a plan that is complete, a pending backlog item, a registry ahead of the plan — and printed as one handoff line naming one command. On a document set an `- Open:` line on a milestone or task not done that ends with a command makes that command the step, after a ready task of another address and ahead of the observation of that milestone, so the step never repeats an observation recorded as not holding; a task with such a line is not ready, and a line that names no command, such as a wait for consent, leaves the step as it is. Findings a simulation has just recorded outrank whatever the document set waits for: the step is the repair, `fix`. A document set whose stack layer is not written names `spec` for it. With every milestone done and a scenario step still recorded as failing whose repair is built — a change that reads `built` and names the scenario under `Source` — the step is `/magicspec simulate {workspace}`, since only a new run closes the finding. Accept: after a `task` run whose active phase has an open task the next step names `/magicspec run`; with every phase done and nothing pending it names the completion step; on a set whose tasks are all done and whose live state holds `- Open: M1 — {blocker}; /magicspec migrate --to 4 docs`, the step names that command and not the observation of M1; a `simulate` run that leaves a failed step on a document set ends naming `/magicspec fix {workspace}`, and a set with `product.md` and no `stack/` names `/magicspec spec {workspace}`; a set whose milestones are done, whose scenario step still reads failed and whose built change names that scenario ends naming `/magicspec simulate {workspace}`

### finalizer.6 — Finished phases are archived

After a `run`, every phase workbook whose status is done and whose checklist holds no open item — judged by checklist lines, not by prose that looks like one, whether its lines end at a line feed or at a carriage return followed by a line feed — moves to the archive, and the links to it in the task ledger and the plan are rewritten. A workbook name that does not have the phase shape is listed as not recognized, and archival can be switched off for the project.

- Accept: a done phase with every item checked is moved and both the ledger and the plan link to its archived place; a done phase with one open item stays
- Withdrawn: C27 — replaced by nothing

### finalizer.7 — One report, then the next step

Finalization prints its outcome — version, changelog, live memory, changed artifacts — then the digest of `diagnostics`, then the pending feedback notes, and last the handoff line; it releases the record of the command in flight; and a non-zero exit is a warning to its caller, never a block.

- Accept: the output ends with the handoff line and the digest stands before it; after finalization no record of the command in flight remains
- Rev: 2 — C27
- Was (rev 1): Finalization prints its outcome — version, changelog, live memory, changed artifacts, archived phases — then the digest of `diagnostics`, then the pending feedback notes, and last the handoff line; it releases the record of the command in flight; and a non-zero exit is a warning to its caller, never a block. Accept: the output ends with the handoff line and the digest stands before it; after finalization no record of the command in flight remains

### finalizer.8 — The commands beside the next step

Between the pending feedback notes and the handoff line, finalization prints, under a heading of its own that sets them apart from the step the pipeline requires, up to three commands that the state makes worthwhile at that moment and that no stage requires, each with its reason in one clause: `ship commit` when built work is not committed, `review diff` before such a commit, `simulate {area}` when a milestone that scenarios cover was built after their last run, `measure health` when a milestone was recorded done, `docs sync` when a built change touched documented behaviour, `measure security` when the dependencies changed, and `goal` with the scope that carries the remaining work without pausing, when more than one stage remains. A command is listed only when its condition holds and it is not the handoff's own step; with none holding no heading is printed, and the setting of kernel.11 switches the list off.

- Accept: after a `run` that records a milestone done in a repository with uncommitted changes, the output holds the heading, `ship commit` and `measure health` with their reasons, then the handoff line last; after a `spec` run on a fresh set no heading is printed; with the list switched off in the settings file no heading is printed in either case
- Rev: 1 — C29
