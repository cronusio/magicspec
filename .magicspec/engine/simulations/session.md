# Session

Each expectation ends with a tag: `(printed)` for an outcome observed directly — a line an engine script prints, or a file's presence, absence or unchanged content — and `(composed)` for text the agent writes from a workflow body.

## S-7: The status briefing reads and changes nothing, and agrees with the line the last stage printed

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P6, workflows.8, session.4, session.8, finalizer.5
**Milestone:** M6, M112
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace in the 4.0 format, a written set, a plan and the tasks of its first milestone, two of them. The first task is done; the session ended while the second was in flight: `memory/state.md` carries its `- Now:` line, and the `Next` line holds a task address or `none`.

**Steps:**

1. Take a digest of every file of the project, names and contents → expect: a baseline to compare against (printed).
2. `/magicspec status` → expect: a briefing shows the current position and progress, the open and next tasks, the blockers, the recent decisions, the engine-version state and exactly one recommended next command (composed).
3. Take the digest again → expect: it equals the baseline: no file was written, no version moved and no finalization output was printed (printed).
4. Compare the briefing with the `Now` and `Next` lines of `memory/state.md` → expect: both are shown as written, a line the state does not hold as `none`, and the one recommendation is `/magicspec run {workspace}`, computed from the state and given its `[DR] Next:` line, since a task is ready (composed).

**Variants:** the `Next` line has been replaced by a note in the person's own words that names no command ("waiting for the design review") → the briefing replays the note as written, shows the absent `Now` line as `none` and adds no command of its own (composed); the person has put a colon after the address of the `Done` line of the first task and added `- Open: {second task}: which wording; /magicspec spec {workspace}` with the `Now` line removed → the first task is not offered again, the blocker is shown as written, and the one recommendation is `/magicspec spec {workspace}`, the command the finalization of the last stage names for the same state (printed).

**Last run:** 2026-12-23 · v4.1.217

- Step 1: pass · live
- Step 2: pass · live — a new headless session relayed the sections `status-brief` printed and ended with one `[DR] Next:` line
- Step 3: pass · live — the digest of 223 entries was equal, no finalization output
- Step 4: pass · live — the state of the preconditions was shown as written and the step was `/magicspec run main`; in the variant with the person's note a new session printed `Now: none` and the note, and added no command; in the variant with a colon after the address it printed `Now: none`, the blocker as written and `/magicspec spec main`, the step `finalize --dry-run` names
- Experience: would use · app · the agent's judgement — decided at: step 2, where one input gives the position and the next command — proposals: none

## S-8: A replaced engine folder brings one drift line and the requested command still runs

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P4, constitution.2
**Milestone:** M1
**Preconditions:** a disposable project as in S-7 with a written set and a plan and no task file. The engine folder was then replaced by a release one patch newer, so the engine version differs from the `engineVersion` snapshot in `.magicspec/workspace.json`.

**Steps:**

1. `/magicspec task` → expect: one informational line names the earlier and the present engine version and recommends exactly one path, `/magicspec analyze` (composed); no `[y/n]`, no option menu and no question follows, and `task` runs as asked and decomposes the first milestone (composed).
2. `/magicspec run` without running the recommended audit → expect: the command runs as asked and is not refused because the drift was not revalidated (composed).
3. `/magicspec status` → expect: the briefing shows the same drift as one line of its content and starts no analysis (composed).

**Variants:** the person follows the recommendation and types `/magicspec analyze` → expect: the audit runs; typing it is the person's override and not the answer to a question, because no question was put to the person before it (composed).

**Last run:** 2026-12-23 · v4.1.213

- Step 1: pass · live — one drift line, `4.1.212` → `4.1.213`, with `/magicspec analyze` as its one path; M1 was decomposed into two tasks and nothing was asked
- Step 2: pass · live — the same line once, then both tasks were built and M1 recorded; the built tool prints 3 for 1 and 2
- Step 3: pass · live — the drift stood on the engine line and no analysis started; the variant ran the audit with no question and moved the snapshot to 4.1.213
- Experience: would use · app · the agent's judgement — decided at: step 1, where the drift costs one line and the command goes on — proposals: none

## S-21: A specification interrupted after its intake survey is resumed with `/magicspec resume`

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P6, workflows.3, session.1, session.2, session.3
**Milestone:** M3
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace in the 4.0 format and no document in it.

**Steps:**

1. `/magicspec spec` with an idea that is thin enough to open the intake survey, and answer it → expect: one survey round is asked and answered (composed); a record of the running command exists under the engine's untracked runtime folder, its argument the idea as typed (printed).
2. After the first component file is written, end the session → expect: the record is still there and no finalization ran (printed).
3. Start a new session and send an unrelated message → expect: one resume line names `/magicspec spec`, the step it stopped at, its age and `/magicspec resume`, and the message is answered (composed, printed).
4. `/magicspec resume` → expect: the command is re-entered from the step after its last checkpoint; the survey is not asked again and the component file already written is not rewritten; the rest is written (composed).
5. Look at the runtime folder → expect: the record is gone, removed by the finalization of the re-entered command (printed).

**Variants:** the session of step 2 is ended only after a checkpoint lists the component file, and that file is then changed by hand before step 4 → expect: the line that says where the work starts names the file, the work starts at the step that lists it and keeps what the file holds (composed, printed).

**Last run:** 2026-12-23 · v4.1.217

- Step 1: pass · live — with the choice form of the host switched off the survey was asked once as text and answered in the same session; the record held the idea as typed. With an idea of one more clause two of three new sessions judged it clear and asked no survey, or took a form that returned empty
- Step 2: pass · live — the session was ended when the first component file was there; the record stood at `dispatch` and no finalization had run
- Step 3: pass · live, on v4.1.219 — six new sessions on projects holding the record of the unfinished `spec`, three opened with a short question and three with an edit of one line: each ran the check as its first tool call, six of six relayed the resume line and six of six answered the message; in five of them the line stands ahead of the work and not in the closing message
- Step 4: pass · live — the command was re-entered after `dispatch`, the survey was not asked again, the component file already written was amended by the review and not rewritten, and the rest was written, the stack layer included. The variant passed: with a line added by hand to a file the `written` checkpoint lists, the line that says where the work starts named the file and the work started at `written`; the added question was kept, and the review of the units reworded it. Also observed, on a session ended after the first `written` checkpoint and resumed with nothing changed by hand: one of two resumed sessions took the writing as done, wrote no stack layer and named `/magicspec spec` as the next step, since a `written` checkpoint stands for one batch and reads as the end of the writing
- Step 5: pass · live — the record was gone after the finalization of the re-entered command
- Experience: would use · app · the agent's judgement — decided at: step 4, where a session cut after the first `written` checkpoint can lose the stack layer until the next `spec` — proposals: workflows.3: a checkpoint of a batch names the batch, or the writing gets one name when its last batch is written, so a resume does not take one batch for all

## S-22: `resume` with nothing interrupted says so, names the step of the briefing and runs nothing

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P6, session.3, session.4
**Milestone:** M3
**Preconditions:** a disposable project as in S-7, its last command finished, so no record, no goal and no `- Now:` line, and a recorded `Next` line in `memory/state.md`; the set is the one of S-7 with its second task done.

**Steps:**

1. Take a digest of every file of the project → expect: a baseline to compare against (printed).
2. `/magicspec resume` → expect: one line says there is nothing to resume and names the step of the briefing, the last line `status-brief` prints for the state (composed); no workflow runs and no question is asked (composed).
3. Take the digest again → expect: it equals the baseline (printed).

**Variants:** a record naming a file that no longer exists is left behind → expect: one line says the record is stale, it is removed and nothing runs (composed, printed).

**Last run:** 2026-12-23 · v4.1.217

- Step 1: pass · live
- Step 2: pass · live — a new session printed `Nothing to resume.` and `Next: Run /magicspec run main to observe M1 and record it built`, the line `status-brief` prints; no workflow ran and nothing was asked
- Step 3: pass · live — the digest of 225 entries was equal; in the variant the stale record was named in one line and removed, and nothing ran
- Experience: would use · app · the agent's judgement — decided at: step 2, where the person is told the step that waits — proposals: none

## S-29: A workspace with no document and one with only a question get the same step from every report

**Actor:** a person who opens a project where nothing is written yet
**Verifies:** P6, session.3, finalizer.5, sync.4
**Milestone:** M101
**Preconditions:** a disposable project with its own copy of the engine folder and two registered workspaces: `empty`, which holds only its live state with `- Next: none`, and `asked`, whose live state holds `- Open: M1 — who pays for a cancelled booking; /magicspec spec asked`.

**Steps:**

1. `status-brief --workspace {name}` for each workspace → expect: the recommended next step names the first version of that workspace, with its name in the command, and no resume line is printed (printed).
2. `finalize --workflow=run --workspace={name} --dry-run` for each → expect: the step and the handoff line agree with step 1 and say nothing of a stack layer (printed).
3. `sync {name}` for each → expect: its last line is the handoff line of step 2 (printed).
4. `resume-state --all` → expect: nothing is printed, since a question alone is no work to resume (printed).

**Variants:** a workspace that holds `product.md` and no stack layer is sent to that layer (printed); a task in flight beside the question is announced, its count of questions included (printed).

**Last run:** 2026-12-23 · v4.1.213

- Step 1: pass · live — both workspaces: `Run /magicspec spec {name} to write the first version`, no resume line
- Step 2: pass · live — the same step and `Next: /magicspec spec {name} — deep reasoning` for both
- Step 3: pass · live — the same handoff line for both; the report also lists `product.md: missing` for each
- Step 4: pass · live — nothing printed; both variants passed: the workspace with `product.md` is sent to the stack layer, and the task in flight is announced with `Open 1`
- Experience: would use · app · the agent's judgement — decided at: step 1, where a new workspace is told what to write first — proposals: none

## S-30: An installed engine is brought to the published one by one command, and back

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P29, bootstrap.9, workflows.45, router.1
**Milestone:** M120
**Preconditions:** a disposable project outside this repository with its own copy of the engine folder in `.claude/skills/`, of a version below the published main line, set up with `init --host=claude`; the network answers. Step 4 needs an installed engine that has the command: until the published one has it, the step is run with the copy kept in step 2.

**Steps:**

1. `/magicspec update edge --dry-run` → expect: one report names the installed and the published version and says that nothing was changed, and no byte of the project differs (printed).
2. `/magicspec update edge` → expect: one line names the whole copy of the installed engine before the report, which says which engine is installed now, names the copy of the previous one and ends with `/magicspec analyze` as the next step (printed); it is relayed whole, one line says that a new session loads the new rules, nothing is asked and the audit is not started (composed; `update.md` Steps 2 to 4).
3. `update-engine-meta --check` and `check-prerequisites` in the project → expect: both exit 0 and no projection is stale (printed).
4. `/magicspec update` → expect: the engine is newer than the latest release and stays, or is current, and no next step is named (printed).

**Variants:** without a network → one `HALT` line, the engine unchanged, and nothing is downloaded or copied by hand (composed; `update.md` Core Invariant 2); the host asks the command to end half-way, or the person presses Ctrl+C after the files were replaced, while the new engine is checked or runs its `init` → the command ends with its whole report and exit 0, the rule in line with the new engine (printed); a second `update` is started while the first one replaces the folder → the second ends with exit 1, says that another update is running and names its lock, changes nothing, and the first one ends with its report (printed); a program works in a folder of the engine for the whole run → the last line names the folder, and every file of the project is as it was (printed); the command ended half-way without being asked, with no report → the place of the whole copy is told as the way back and nothing is copied by hand (composed; `update.md` Step 2); a file of the engine that `update` needs is missing → one `HALT` line names the file and the archive (printed); the files of the copy put in place of the new ones and `init` run again → the earlier version is back and its integrity check passes (printed).

**Last run:** 2026-12-24 · v4.1.238
