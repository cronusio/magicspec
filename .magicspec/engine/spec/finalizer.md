# finalizer — The work after a workflow

Depends on: kernel, diagnostics, session, bootstrap, doc_set

## Purpose

Closes every mutating command the same way: decides whether what it changed is significant, raises the project version when it is, records the next step in the workspace's live memory, and prints one report ending with the next step.

## Requirements

### finalizer.1 — Significance by a fixed list

`finalize --workflow=<name>` counts a run as significant only when the files it changed — the changes in the working tree since the last finalization, by content fingerprint — match the list of path patterns fixed for that workflow, where `*` matches within one folder or file name, `**` matches across folders and `?` matches one character other than `/`; no other judgement is applied. Each mutating workflow has its list: the documents of the set that workflow writes. A run that is not significant skips the version and says why. Without version control the fingerprints are taken over every file the patterns match, folder patterns included, and the state files of the engine itself are never counted as changed artifacts; the significant files come first in the list.

- Accept: a `spec` run that changed only a file outside its patterns reports a skip naming the patterns; one that changed a specification is significant, and so is one that changed only a unit or `changes.md` of a document set; in a project that is no repository a `task` run that wrote `stack/node/tasks/M1.md` is significant and lists that file, not the plan
- Rev: 5 — C93

### finalizer.2 — Project version, and no changelog line

A significant run raises the patch number of the project version — the file at the configured path holds the version alone, as major.minor.patch —, which the settings file can switch off; the engine's own version is never touched here. Raising it is one step that one run at a time takes, which reads the version it raises when it takes the step. A finalization writes nothing into the project's changelog: every file that makes a run significant is a record of the engine, so a line built from those files would name nothing a user of the product sees. The changelog is written from the product, by the task that changes what a user sees and by `ship release`. The setting and the flag with which an earlier version switched the line off are accepted and change nothing.

- Accept: a significant run in a fixture raises the project version by one patch; with the old setting on, a changelog the project keeps stays byte-identical and none is created where there is none, for every workflow that has records of its own; with the automatic bump switched off the version is unchanged; three significant runs started at the same time raise it by three; a settings file that still holds the old key yields no unknown key
- Rev: 5 — C93

### finalizer.3 — Releasing the changelog is an explicit act

`release-changelog` renames the unreleased section to a dated version heading and opens an empty one; finalization never does it, since only the maintainer knows what a release is. It refuses, with exit status 1 and nothing written, an unreleased section that holds no entry, a version that already has a heading and a version below the newest one released.

- Accept: `release-changelog` turns the unreleased section into a dated heading and leaves a new empty unreleased section; a finalization leaves the heading as it was; the three refusals each leave the changelog byte-identical
- Rev: 2 — C18

### finalizer.4 — The live memory is updated, never clobbered

Finalization writes two things into the workspace's live memory: the `Next` line, which names the first ready task or `none`, and the `Open` line the finalized command answers; every other line stays as it was written. An `- Open:` line on a milestone or task not done ends with the one command that resolves it; finalization of that command answers the line, whose command it replaces by the stage that follows — `plan` after `spec`, `task` after `plan`, `run` after any other — keeping the rest of the line.

- Accept: a finalization on a set with a ready task writes that task on the `Next` line and leaves the `Done` and decision lines unchanged; on a set whose live state holds `- Open: M1 — {blocker}; /magicspec plan docs`, finalization of `plan` leaves that line ending with `/magicspec task docs`
- Rev: 3 — C31

### finalizer.5 — The next step is computed

The next step is computed from the workflow that ran and the state of the document set — the first ready task, a milestone whose tasks are not written, a placed change no milestone builds, a set whose milestones are all done — and printed as one handoff line naming one command. The milestone whose tasks are not written is the one the task stage selects: not done, every milestone its `Needs` names done, of the highest priority, ties to the order of the plan; a milestone whose `Needs` are not all done is not that step, and with no such milestone the step is the observation of the first milestone not done whose tasks are written. An `- Open:` line on a milestone or task not done that ends with a command makes that command the step, after a ready task of another address and ahead of the observation of that milestone, so the step never repeats an observation recorded as not holding. Of several such lines the step is the first that sends its task back to the run while no other line of the task names another command, and otherwise the first that names another command: a dead end never hides the plan a task waits for, and a task that can be built is built before a question of another is answered. A task with such a line is not ready, and a line that names no command, such as a wait for consent, leaves the step as it is. Findings a simulation has just recorded outrank whatever the document set waits for: the step is the repair, `fix`. A finding is each step that the last run of a scenario recorded as failed or inconclusive, whatever its line says after the result and the mode. A workspace with no `product.md` names `spec` for its first version, and a set that holds it and whose stack layer is not written names `spec` for that layer. With every milestone done and a scenario step still recorded as failing whose repair is built — a change that reads `built` and names the scenario under `Source` — the step is `/magicspec simulate {workspace}`, since only a new run closes the finding.

- Accept: after a `task` run that leaves a ready task the next step names `/magicspec run`; with every milestone done and nothing pending it names the completion step; on a set whose tasks are all done and whose live state holds `- Open: M1 — {blocker}; /magicspec ship commit docs`, the step names that command and not the observation of M1; a `simulate` run that leaves a failed step on a document set ends naming `/magicspec fix {workspace}`, and so does one whose only such step reads `inconclusive · traced — specification gap`; a set with `product.md` and no `stack/` names `/magicspec spec {workspace}` for the stack layer, and a workspace with no `product.md` names the same command for the first version and says nothing of a stack layer; a set whose milestones are done, whose scenario step still reads failed and whose built change names that scenario ends naming `/magicspec simulate {workspace}`; on a set whose milestones `M1` (`could`) and `M2` (`must`) have no tasks and need nothing, the step names the tasks of `M2`; on a set whose `M1` has its tasks done and is not observed and whose `M2` needs `M1` and has no tasks, the step names the observation of `M1`; on a set whose `M1` needs `M2` and has no tasks while `M2`'s tasks are done and `M2` is not observed, the step names the observation of `M2`; on a set whose one open task holds a dead end that ends with `/magicspec run docs` and, after it, a line that ends with `/magicspec plan docs`, the step names the plan
- Rev: 10 — C131

### finalizer.6 — Finished phases are archived

After a `run`, every phase workbook whose status is done and whose checklist holds no open item — judged by checklist lines, not by prose that looks like one, whether its lines end at a line feed or at a carriage return followed by a line feed — moves to the archive, and the links to it in the task ledger and the plan are rewritten. A workbook name that does not have the phase shape is listed as not recognized, and archival can be switched off for the project.

- Accept: a done phase with every item checked is moved and both the ledger and the plan link to its archived place; a done phase with one open item stays
- Withdrawn: C27 — replaced by nothing

### finalizer.7 — One report, then the next step

Finalization prints its outcome — version, live memory, changed artifacts — then the digest of `diagnostics`, then the pending feedback notes, and last the handoff line; it releases the record of the command in flight; and a non-zero exit is a warning to its caller, never a block.

- Accept: the output ends with the handoff line and the digest stands before it; after finalization no record of the command in flight remains
- Rev: 3 — C93

### finalizer.8 — The commands beside the next step

Between the pending feedback notes and the handoff line, finalization prints, under a heading of its own that sets them apart from the step the pipeline requires, up to three commands that the state makes worthwhile at that moment and that no stage requires, each with its reason in one clause: `ship commit` when built work is not committed, `review diff` before such a commit while a file of that work is not as a review judged it (session.12), in the place of `ship commit`, while the newest review of a diff ended in a fail, `fix R{n}` with the number of that review when no file of the work changed since and no change names it as its source, and otherwise no command, `simulate {area}` when a milestone that scenarios cover was built after their last run, `measure health` when a milestone was recorded done, `docs sync` when a change was built and the documentation the project keeps was not touched, `measure security` when the dependencies changed, and `goal` with the scope that carries the remaining work without pausing, when more than one stage remains. A command is listed only when its condition holds and it is neither the handoff's own step nor the command just finalized, a `fix R{n}` standing beside a handoff to `fix` for another matter; with none holding no heading is printed, and the setting of kernel.11 switches the list off.

- Accept: after a `run` that records a milestone done in a repository with uncommitted changes, the output holds the heading, `ship commit` and `measure health` with their reasons, then the handoff line last; after a `spec` run on a fresh set no heading is printed; with the list switched off in the settings file no heading is printed in either case; with each file of the uncommitted work judged by a review, `review diff` is not listed, and it is listed again once one of them changes; with the newest review of a diff failed `ship commit` is not listed: `fix R{n}` is while nothing changed since, also beside a handoff to `fix` for a feedback note, `review diff` alone once a file changed, neither when a change names the review and nothing is built yet, and `ship commit` again after a review that passes
- Assumption: the documentation was not touched is read as a change newly recorded built, in a project that holds a `docs/` folder or a readme, while no page under `docs/` and no readme changed, and "a milestone was recorded done" as a `Done` line of a milestone not yet committed — if wrong: the condition of that one suggestion is narrowed
- Rev: 4 — C195

### finalizer.9 — Reading the changes costs a fixed number of reads

A finalization asks the version control about the changed files of the working tree in a number of reads that does not grow with their number, and reads the history of the live state once for the days on which milestones were recorded done. The status and the counts of lines added and removed that it reports for a file are those a read of that file alone gives: a renamed file reads as one added and one deleted, and a file in a new folder is listed by its own path.

- Accept: in a project under version control, a finalization with one changed file and one with eight start the same number of version-control processes; an added, a modified, a deleted, a moved and an untracked file in a new folder are listed with their status and line counts, also when the project is a subfolder of its repository
- Rev: 1 — C92

### finalizer.10 — Advice on the session and the model

Between the pending feedback notes and the commands of finalizer.8, finalization prints under a heading of its own when to take the next step in a new session and which model and effort it asks for. It holds on every host the engine runs in and rests on the demand the handoff line carries: `deep` asks for the strongest model at high reasoning effort, `standard` for a mid-tier model at medium effort, `light` for a fast model at low effort. A host whose commands the engine knows — Claude Code, Codex, Gemini CLI, Qwen Code — is named its own command for a new session and for the model; any other is named no command. The settings may name the model of each demand, and the advice then names that. Where the host records the size and the model of the current session, both come from that record and from nowhere else, and nothing else of it is kept: a context past the limit of the setting, in thousands of tokens and 150 unless changed, advises a new session and says the position is saved; below it going on is fine, but not after a break of an hour or more; a model and an effort that already fit are named as kept. Where no size is recorded no figure is named: a next step of another demand than the command just finished is advised a new session, and one of the same demand keeps the model. Nothing is advised inside a recorded goal or with the switch of kernel.11 off; a record that cannot be read costs the figure and never the finalization. The advice changes neither the session nor the model.

- Accept: with a session record of 200 thousand tokens on a model of another tier, a finalization whose next step is `standard` advises `/clear`, `/model sonnet` and `/effort medium` before the handoff line; with 40 thousand it says going on is fine; with a limit of 0 it never advises a new session for size; without a session record it names no figure; a Codex host is named `/new` and `/model`, a Gemini CLI and a Qwen Code host `/clear` and `/model`, an unknown host no command, and each of them a new session when the demand changes; a model the settings name stands in the line; inside a recorded goal and with the switch off no block is printed
- Assumption: a limit of 150 thousand tokens fits a session whose start takes less than half of it — if wrong: the person sets `nextSteps.freshAbove`
- Rev: 1 — C115
