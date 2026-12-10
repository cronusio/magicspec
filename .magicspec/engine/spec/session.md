# session — Resumable sessions

Depends on: kernel, diagnostics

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
- Was (rev 2): `resume-state` reports, from recorded state only, the work a session would be resuming, in this order: the record of a command that did not finish, a task marked in progress in a live phase workbook or the task ledger — or, on a document set, the `Now` line of its live state — and a recorded goal that is not finished. Each line names `/magicspec resume`. With `--all` it reads every registered workspace. A goal all of whose criteria are met and that queues no consent is finished and is not resumed; the structured form reports the `Now` and `Open` lines of a document set. Accept: a fixture with an unfinished command record and a task in progress prints the command first, then the task, each naming `/magicspec resume`; a recorded goal whose criteria are all met prints no line, and `--json` on a set with `- Now: M1.T1` reports it in progress

### session.4 — Silent, read-only, never failing

`resume-state` prints nothing when there is nothing to resume, writes no artifact, records an unreadable live memory as a finding through `diagnostics`, and never exits non-zero.

- Accept: on a project with nothing in flight the output is empty and the exit status 0; with an unreadable live memory the exit status is still 0

### session.5 — The goal block

The goal a `goal` run pursues lives in `memory/goal.md` of the workspace: the statement, a milestone, a range of milestones or a task limit, an optional bound, the two counters its stop conditions read, each criterion with its state, and the consents queued for the end; the block is read and written through one shared reader.

- Accept: a goal block written and read back gives the same statement, counters, criteria and queued consents
- Rev: 2 — C27
- Was (rev 1): The goal a `goal` run pursues lives in one section of the live memory: the statement, a phase, a range of phases or a task limit, an optional bound, the two counters its stop conditions read, each criterion with its state, and the consents queued for the end; the block is read and written through one shared reader. Accept: a goal block written and read back gives the same statement, counters, criteria and queued consents

### session.6 — The context summary

`generate-context` writes a summary of the workspace — the product's components, the milestones of the plan and which are done, the project tree without ignored entries, ignore negation honoured — for an agent that arrives cold.

- Accept: in a fixture with an ignored folder and a negated file inside it, the summary's tree omits the folder but shows the negated file
- Rev: 2 — C27
- Was (rev 1): `generate-context` writes a summary of the workspace — the registry's specifications, the plan's phases, the project tree without ignored entries, ignore negation honoured — for an agent that arrives cold. Accept: in a fixture with an ignored folder and a negated file inside it, the summary's tree omits the folder but shows the negated file
