# session — Resumable sessions

Depends on: kernel, diagnostics, bootstrap, doc_set

## Purpose

Lets a session end at any point and a later one find its place from recorded state alone: the command that was running, the task in progress, the goal being pursued; keeps a short summary of the project for an agent arriving cold, and lists the scripts the project has for its routines.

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

`context-load --command {command}` does at once what a body does before its first step: it chooses the workspace as `resolve-workspace` does, with the same arguments and the same refusals, and prints its lines; it prints the engine drift line when the engine's version differs from the snapshot of the registry of workspaces, except for the commands exempt from that check and when the check is switched off; the resume line; the guard lines and the `Open` lines of the live state; for a command that finalizes, the project scripts (session.11) — one line each with its name, when it is used and its command line, the first ten by name and then, when there are more, their count with the subcommand that lists them all — and one line for each script whose place beside the command is in force (session.11), saying whether before or after, while a script whose header asks for such a place that the person has not allowed gets one line saying that it is not run and how the person allows it; and the count of the document set checker's findings with each finding and the stage that owns it — `plan` for the plan and what a missing milestone causes, `task` for a task file and what a missing task causes, `spec` for the rest. For a command that records itself it starts the record of the command in flight, with `--argument` as entered; with `--nested` it names itself in the open record of the `goal` or `fix` that runs it, as a nested start of the record does; a read-only command starts none. It writes nothing else, and a part that fails prints one line naming the part and never stops the others.

- Accept: on a fixture with one workspace, an engine version that differs from the snapshot, a `- Now: M1.T1` line and a guard line, `context-load --command run` prints the workspace, the drift line, the resume line, the guard line and the checker's count, and leaves a started record; `--command run --nested` after `--command goal` names `run` inside the record of `goal`; `--command status` prints no drift line and starts no record; an unregistered `--workspace` is refused as `resolve-workspace` refuses it; on a fixture with one project script whose header places it after `run` and that the person allowed, `--command run` prints the line of the script and the line that it comes after the command, and without the allowance the line of the script and the line that it is not run, with no line that it comes after; `--command plan` prints the first alone, `--command status` prints neither, and a project with no script prints nothing about scripts
- Rev: 3 — C98

### session.8 — The live state is written through one writer

`update-state` writes the lines of `memory/state.md` under the one-writer lock: `--now {task}` adds a task in flight, several standing at once; `--done {address} --outcome "{text}"` replaces the address's `Now` line with its `Done` line and removes the `Open` lines that name it; `--done {address} --outcome "{text}" --correct` replaces the one `Done` line the address already has, in its place, and refuses when the address has a `Now` line, no `Done` line or more than one, so an outcome written wrong is corrected without a second line beside it, while `--done` alone still adds a line, as a chore that returns needs; `--open {address} --text "{text}"` adds an `Open` line, ending with `; /magicspec {command}` when `--command` names one, given without its `/magicspec` prefix since a shell that converts paths rewrites an argument that begins with a slash; `--dead-end {task} --text "{text}"` adds an `Open` line of that task ending with `/magicspec run {workspace}` and keeps at most five such lines for a task, removing the oldest; `--guard careful`, `--guard freeze --path {path}` and `--guard off` set and clear the guard lines after the last `Open` line. The lines keep the shapes the readers of the live state parse; a refused argument writes nothing and exits non-zero with one line.

- Accept: `--now M1.T1` then `--done M1.T1 --outcome "ran"` leaves one `Done` line and no `Now` line; six `--dead-end M1.T1` calls leave five lines without the first; `--guard freeze --path src` then `--guard off` leaves no guard line; two writers started together both leave their line; a second `--done` of the same address with `--correct` leaves one `Done` line of it, reading the second outcome, where the first stood, and `--correct` for an address with no `Done` line writes nothing and exits non-zero
- Rev: 2 — C99
- Was (rev 1): `update-state` writes the lines of `memory/state.md` under the one-writer lock: `--now {task}` adds a task in flight, several standing at once; `--done {address} --outcome "{text}"` replaces the address's `Now` line with its `Done` line and removes the `Open` lines that name it; `--open {address} --text "{text}"` adds an `Open` line, ending with `; /magicspec {command}` when `--command` names one, given without its `/magicspec` prefix since a shell that converts paths rewrites an argument that begins with a slash; `--dead-end {task} --text "{text}"` adds an `Open` line of that task ending with `/magicspec run {workspace}` and keeps at most five such lines for a task, removing the oldest; `--guard careful`, `--guard freeze --path {path}` and `--guard off` set and clear the guard lines after the last `Open` line. The lines keep the shapes the readers of the live state parse; a refused argument writes nothing and exits non-zero with one line.

### session.9 — The briefing is computed

`status-brief` prints the briefing of the status command in its fixed order — the workspace; the position: the `Now` and `Next` lines, the resume line and the goal line; the milestones done of all; the blockers, each with the stage that owns it; the last three decisions; the engine line; and the next step. The next step is `/magicspec goal` while a recorded goal is not finished, then a `Next` line that holds a note in the owner's words, verbatim, then the step finalization computes for the same state, by the same rule. It writes nothing, and a section whose source cannot be read prints `{section}: unavailable ({reason})` while the others print.

- Accept: on a fixture set the briefing's next step equals the step finalization writes for the same state; with an unreadable decisions file the decisions section and the sections computed from the document set that holds it say unavailable, and the workspace, position and engine sections print; the tree is unchanged after the run
- Rev: 1 — C78

### session.10 — The progress of a goal is counted

`goal-tick --before` keeps, in the runtime area of the state folder, the recorded states a goal's progress is measured by — the `Done` lines, the status of each change, the milestones of the plan in their order, the `Last run` lines of the scenarios and the states of the goal's criteria. `goal-tick` after a step compares them with the states now: it raises `iterations`, sets `withoutProgress` to 0 when any changed and raises it when none did, adds the tasks and the milestones that gained a `Done` line to `tasksDone` and `phasesDone`, writes the goal block through its writer, and prints `continue` or `stop: {condition}` for the stop conditions a record decides: every criterion met, no progress at the goal's limit (three by default), its bound reached or its task limit reached. Without a kept state it compares nothing, counts the iteration and says so.

- Accept: with nothing recorded changed between `--before` and the tick, the third tick prints `stop: no progress`; a tick after a task gained its `Done` line raises `tasksDone` and sets `withoutProgress` to 0; a goal with a task limit of 1 prints `stop: bound reached` after that task
- Rev: 1 — C79

### session.11 — The project scripts are listed, never started

A project script is one file that lies directly in the scripts folder of the state folder, `.magicspec/.scripts/`; a folder inside it holds what scripts share and is not listed. Its name, without the extension, is 1 to 40 characters of `a` to `z`, `0` to `9` and the hyphen, and is unique in the folder. The first lines of the file hold a header, in the comment form of the file's language: what the script does, in one sentence; when it is used; its arguments, or none; what it changes — the places it writes, what it does outside the project, or nothing —; and, where it accompanies a command, that command and whether it runs before or after it. The first four are required. A field the engine does not know is ignored, so a later header keeps the earlier ones valid.

`project-scripts` prints one line for each script, in the order of their names — the name, what it does, when it is used, what it changes and the command line that starts it —, then one finding for each file that is no valid script: no header, a required field missing, a name of another form, a name used twice, a kind of file with no known way to start it, or an accompanied command that is not one that finalizes. Where there is none it prints one line saying so. The header comes from a file that anyone who writes to the repository can change, so each value is shown as one line, without control characters and cut at 200 characters. `--json` gives the same as data. The exit status is 0 when the folder was read, findings or not. The subcommand writes nothing, and neither it nor any other subcommand of the engine starts a project script: the command line is printed for the agent, so what asks the person's permission on the machine sees the script itself and not the engine.

A place beside a command that a header names is asked for, not given: it is in force only on a machine where the person allowed it. `project-scripts --allow {name}` records the allowance outside every project, in the engine's folder of the user's own configuration, as the project's root, the script's name, its place and a fingerprint of every file in the scripts folder, the folders inside it included, by its name and content, and `--withdraw {name}` removes it. A place is in force while a record holds the same root, name, place and fingerprint, so a script that anyone has changed or given another kind since, and a scripts folder in which anyone has changed, added or removed a file — one the scripts share, another script —, a pull included, has lost its place until it is allowed again. A link in the scripts folder, and a name in it with a control, format or line-separating character, give no fingerprint, so no place is in force and `--allow` refuses: what a link points at could change with nothing in the folder changing, and such a name could make the prompt of the person read otherwise than it is. What a script reads from outside the scripts folder, the project's own code or an installed package, is not in the fingerprint. `--allow` refuses a name that is no valid script or whose header names no place, and writes nothing when that configuration folder lies inside the project. `--allow` also refuses unless standard input and standard output are both a terminal, so a command that the agent runs through a pipe records nothing; at a terminal it shows the script's name, its place and command line, the files of the scripts folder that the fingerprint covers, each name as quoted text and at most the first 20 with the count of the rest, the fingerprint and the file it would write, and records the allowance only after the person types the script's name, and the fingerprint recorded is the one that was shown. `--withdraw` needs no terminal, since it only takes authority away. A terminal keeps out an agent that only runs commands, not one that opens a pseudo-terminal of its own, so the person's word stays the rule (workflows.41) and the terminal is the check of it. The listing shows each place a header names as allowed or not allowed. The allowance is never read from the project's folder, so no file of the repository gives a script a place.

- Accept: on a fixture whose folder holds one script with a full header, one whose header lacks what it changes, one file with no header and one folder with a file in it, `project-scripts` prints the first with its command line, one finding for each of the next two and nothing of the folder, and exits 0; the file that the first script would write is absent afterwards; a header value with a control character and 300 characters is printed as one line of at most 200; with no scripts folder it prints one line and creates none; with the configuration folder set to an empty temporary one, a script whose header says `@with before run` is listed as not allowed, `--allow` on it writes the record into that folder and leaves the project unchanged and the script is then listed as allowed, a change of one byte of the script makes it not allowed again, as does `--withdraw`, and a record of the same form put inside the project's state folder gives no place; the allowed script renamed to another kind with the same bytes, a byte changed in a file of a folder inside the scripts folder, and a script added beside it each make it not allowed again; a link, and a file whose name holds a line break or an escape character, put in the scripts folder make it not allowed and `--allow` exit 1; the prompt names at most 20 files and counts the rest; `--allow` run with its input and output piped exits 1, says that it needs a terminal and writes nothing, while `--withdraw` run the same way works; at a terminal a name other than the script's records nothing, and the script's name records the fingerprint that was shown even when the folder changed while the person typed
- Assumption: the scripts are kept under version control with the records, for everyone who works on the project — if wrong: the folder joins the lines of the ignore block (bootstrap.3) and each person keeps scripts of their own
- Assumption (forecast): the allowance belongs to one person on one machine and is not shared with the team — if wrong: a place in force for everyone who works on the project needs a record reviewed with the repository, which this change does not give
- Assumption (forecast): the person who allows a place has a terminal of their own beside the session — if wrong: the place stays not allowed, which is the safe side, and the person gets it by opening one
- Rev: 5 — C102
