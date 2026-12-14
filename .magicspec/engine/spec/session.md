# session — Resumable sessions

Depends on: kernel, diagnostics, bootstrap, doc_set

## Purpose

Lets a session end at any point and a later one find its place from recorded state alone: the command that was running, the task in progress, the goal being pursued; and keeps a short summary of the project for an agent arriving cold.

## Requirements

### session.1 — The record of a command in flight

`checkpoint` writes one record per workspace in the state folder's untracked runtime area: `--start` names the command and its argument, each `--step` adds a step with the files it wrote, an answer the person gave and a decision, and `--clear` removes the record. A nested start keeps the outer command's record. An empty `--files=` is no option.

- Accept: a start, two steps and a clear leave no record, and the record read between them names the command, its argument and both steps in order; `checkpoint --step=x --files=` records the step with no files and exits 0
- Rev: 2 — C20

### session.2 — A checkpoint never blocks

Every problem of `checkpoint` is one warning and exit 0; with finalization switched off for the project it writes nothing, since nothing would remove the record.

- Accept: `checkpoint --step` with no started record warns and exits 0, and with finalization disabled `--start` writes no file

### session.3 — What there is to resume

`resume-state` reports, from recorded state only, the work a session would be resuming, in this order: the record of a command that did not finish, the `Now` line of the live state when it names a task, and a recorded goal that is not finished. Each line names `/magicspec resume`. With `--all` it reads every registered workspace. A goal all of whose criteria are met and that queues no consent is finished and is not resumed; the structured form reports the `Now` and `Open` lines.

- Accept: a fixture with an unfinished command record and `- Now: M1.T1` prints the command first, then the task, each naming `/magicspec resume`; a recorded goal whose criteria are all met prints no line, and `--json` on a set with `- Now: M1.T1` reports it in progress
- Rev: 3 — C27

### session.4 — Silent, read-only, never failing

`resume-state` prints nothing when there is nothing to resume, writes no artifact, records an unreadable live memory as a finding through `diagnostics`, and never exits non-zero.

- Accept: on a project with nothing in flight the output is empty and the exit status 0; with an unreadable live memory the exit status is still 0

### session.5 — The goal block

The goal a `goal` run pursues lives in `memory/goal.md` of the workspace: the statement, a milestone, a range of milestones or a task limit, an optional bound, the two counters its stop conditions read, each criterion with its state, and the consents queued for the end; the block is read and written through one shared reader.

- Accept: a goal block written and read back gives the same statement, counters, criteria and queued consents
- Rev: 2 — C27

### session.6 — The context summary

`generate-context` writes a summary of the workspace — the product's components, the milestones of the plan and which are done, the project tree without ignored entries, ignore negation honoured — for an agent that arrives cold.

- Accept: in a fixture with an ignored folder and a negated file inside it, the summary's tree omits the folder but shows the negated file
- Rev: 2 — C27

### session.7 — One call loads the context of a command

`context-load --command {command}` does at once what a body does before its first step: it chooses the workspace as `resolve-workspace` does, with the same arguments and the same refusals, and prints its lines; it prints the engine drift line when the engine's version differs from the snapshot of the registry of workspaces, except for the commands exempt from that check and when the check is switched off; the resume line; the guard lines and the `Open` lines of the live state; and the count of the document set checker's findings with each finding and the stage that owns it — `plan` for the plan and what a missing milestone causes, `task` for a task file and what a missing task causes, `spec` for the rest. For a command that records itself it starts the record of the command in flight, with `--argument` as entered; with `--nested` it names itself in the open record of the `goal` or `fix` that runs it, as a nested start of the record does; a read-only command starts none. It writes nothing else, and a part that fails prints one line naming the part and never stops the others.

- Accept: on a fixture with one workspace, an engine version that differs from the snapshot, a `- Now: M1.T1` line and a guard line, `context-load --command run` prints the workspace, the drift line, the resume line, the guard line and the checker's count, and leaves a started record; `--command run --nested` after `--command goal` names `run` inside the record of `goal`; `--command status` prints no drift line and starts no record; an unregistered `--workspace` is refused as `resolve-workspace` refuses it
- Rev: 1 — C76

### session.8 — The live state is written through one writer

`update-state` writes the lines of `memory/state.md` under the one-writer lock: `--now {task}` adds a task in flight, several standing at once; `--done {address} --outcome "{text}"` replaces the address's `Now` line with its `Done` line and removes the `Open` lines that name it; `--open {address} --text "{text}"` adds an `Open` line, ending with `; /magicspec {command}` when `--command` names one, given without its `/magicspec` prefix since a shell that converts paths rewrites an argument that begins with a slash; `--dead-end {task} --text "{text}"` adds an `Open` line of that task ending with `/magicspec run {workspace}` and keeps at most five such lines for a task, removing the oldest; `--guard careful`, `--guard freeze --path {path}` and `--guard off` set and clear the guard lines after the last `Open` line. The lines keep the shapes the readers of the live state parse; a refused argument writes nothing and exits non-zero with one line.

- Accept: `--now M1.T1` then `--done M1.T1 --outcome "ran"` leaves one `Done` line and no `Now` line; six `--dead-end M1.T1` calls leave five lines without the first; `--guard freeze --path src` then `--guard off` leaves no guard line; two writers started together both leave their line
- Rev: 1 — C77

### session.9 — The briefing is computed

`status-brief` prints the briefing of the status command in its fixed order — the workspace; the position: the `Now` and `Next` lines, the resume line and the goal line; the milestones done of all; the blockers, each with the stage that owns it; the last three decisions; the engine line; and the next step. The next step is `/magicspec goal` while a recorded goal is not finished, then a `Next` line that holds a note in the owner's words, verbatim, then the step finalization computes for the same state, by the same rule. It writes nothing, and a section whose source cannot be read prints `{section}: unavailable ({reason})` while the others print.

- Accept: on a fixture set the briefing's next step equals the step finalization writes for the same state; with an unreadable decisions file the decisions section and the sections computed from the document set that holds it say unavailable, and the workspace, position and engine sections print; the tree is unchanged after the run
- Rev: 1 — C78

### session.10 — The progress of a goal is counted

`goal-tick --before` keeps, in the runtime area of the state folder, the recorded states a goal's progress is measured by — the `Done` lines, the status of each change, the milestones of the plan in their order, the `Last run` lines of the scenarios and the states of the goal's criteria. `goal-tick` after a step compares them with the states now: it raises `iterations`, sets `withoutProgress` to 0 when any changed and raises it when none did, adds the tasks and the milestones that gained a `Done` line to `tasksDone` and `phasesDone`, writes the goal block through its writer, and prints `continue` or `stop: {condition}` for the stop conditions a record decides: every criterion met, no progress at the goal's limit (three by default), its bound reached or its task limit reached. Without a kept state it compares nothing, counts the iteration and says so.

- Accept: with nothing recorded changed between `--before` and the tick, the third tick prints `stop: no progress`; a tick after a task gained its `Done` line raises `tasksDone` and sets `withoutProgress` to 0; a goal with a task limit of 1 prints `stop: bound reached` after that task
- Rev: 1 — C79
