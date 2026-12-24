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
**Milestone:** M120, M123
**Preconditions:** a disposable project outside this repository with its own copy of the engine folder in `.claude/skills/`, of a version below the published main line, set up with `init --host=claude`; the network answers. Step 4 needs an installed engine that has the command: until the published one has it, the step is run with the copy kept in step 2.

**Steps:**

1. `/magicspec update edge --dry-run` → expect: one report names the installed and the published version and says that nothing was changed, and no byte of the project differs (printed).
2. `/magicspec update edge` → expect: one line names the whole copy of the installed engine before the report, which says which engine is installed now, names the copy of the previous one and ends with `/magicspec analyze` as the next step (printed); it is relayed whole, one line says that a new session loads the new rules, nothing is asked and the audit is not started (composed; `update.md` Steps 2 to 4).
3. `update-engine-meta --check` and `check-prerequisites` in the project → expect: both exit 0 and no projection is stale (printed).
4. `/magicspec update` → expect: the engine is newer than the latest release and stays, or is current, and no next step is named (printed).

**Variants:** without a network → one `HALT` line, the engine unchanged, and nothing is downloaded or copied by hand (composed; `update.md` Core Invariant 2); an answer of the repository breaks off part-way → one `HALT` line names the address and the reason, and the engine is unchanged (composed; `update.md` Core Invariant 2); the host asks the command to end half-way, or the person presses Ctrl+C after the files were replaced, while the new engine is checked or runs its `init` → the command ends with its whole report and exit 0, the rule in line with the new engine (printed); a second `update` is started while the first one replaces the folder → the second ends with exit 1, says that another update is running and names its lock, changes nothing, and the first one ends with its report (printed); a program works in a folder of the engine for the whole run → the last line names the folder, and every file of the project is as it was (printed); the command ended half-way without being asked, with no report → the place of the whole copy is told as the way back and nothing is copied by hand (composed; `update.md` Step 2); a file of the engine that `update` needs is missing → one `HALT` line names the file and the archive (printed); the files of the copy put in place of the new ones and `init` run again → the earlier version is back and its integrity check passes (printed).

**Last run:** 2026-12-24 · v4.1.238

## S-31: A note is recorded while another program holds the note store

**Actor:** a developer on Windows whose virus scanner or editor opens the files of `.magicspec/`
**Verifies:** diagnostics.5, kernel.15
**Milestone:** M124
**Preconditions:** a disposable project outside this repository with the engine set up and two notes recorded by `feedback note`.

**Steps:**

1. A program opens the note store so that no other may read it, for half a second, and `feedback note` runs meanwhile → expect: the note is recorded once the hold ends, and the store holds the two earlier notes and the new one (composed; `diagnostics.5`, `kernel.15`).
2. The same hold on the record of a command while `checkpoint --start --nested` runs → expect: the record is that of the nested command and keeps the outer one as its parent (composed; `kernel.15`).
3. The same hold on the allowances while `project-scripts --withdraw` runs → expect: the allowance is withdrawn (composed; `kernel.15`).
4. The same hold on a readme of the project's own while `init` runs → expect: the readme is left as it is and reported as not written by the engine (composed; `bootstrap.8`, `kernel.15`).

**Variants:** a hold that outlasts the wait → the command names the file and the reason, and the file is byte for byte as it was (composed; `kernel.15`).

**Last run:** 2026-12-24 · v4.1.253, Windows, a hold of 0.5 s with no sharing

- Step 1: pass · live — three notes held afterwards; the engine of commit `1a5d97a` (4.1.240) ended with a refused rename and two notes
- Step 2: pass · live — command `spec`, parent `goal`; the engine of `1a5d97a` recorded nothing
- Step 3: pass · live — withdrawn; the engine of `1a5d97a` said there was no allowance and kept it
- Step 4: pass · live — left alone; the engine of `1a5d97a` ended with exit 1 on the refused write
- Experience: would use · tool · the agent's judgement — decided at: step 1, where no note is lost — proposals: none

## S-32: A synchronization and a note run while another program holds their files

**Actor:** a developer on Windows whose virus scanner or editor opens the files of `.magicspec/`
**Verifies:** sync.3, sync.5, diagnostics.5, kernel.15
**Milestone:** M127, M129, M131
**Preconditions:** a disposable project outside this repository with a set of documents whose `Next` line is behind.

**Steps:**

1. A program holds the live memory so that no other may read it, for half a second, and `sync` runs meanwhile → expect: the run ends as without the hold, with the `Next` line rewritten (composed; `sync.5`).
2. The note store is damaged, a program holds it for half a second so that it may be read and written and not renamed, and `feedback note` runs meanwhile → expect: the note is recorded in a new store, and the damaged file is whole beside it, as `feedback.json.corrupt-{time}`, the name the line gives (composed; `diagnostics.5`).
3. A program shares the live memory with everybody and holds a lock on its content for the whole run, so that it may be read and not changed, and `update-state --open` runs → expect: exit 1 with one line that names the file and the reason, the file byte for byte as it was, and the same command records its line once the lock is gone (composed; `kernel.15`).
4. The registry names a folder as a file that carries the version, beside a sound `package.json`, and `sync` runs → expect: exit 0, the entry reported with its place in the registry, and `package.json` with the version of the project (composed; `sync.3`).

**Variants:** a hold that outlasts the wait → `sync` exits 1 with one line that names the file and the reason, and `feedback note` records nothing and names both reasons; each file is byte for byte as it was (composed; `sync.5`, `diagnostics.5`). The lock of step 3 over the goal, the version, an `AGENTS.md` with the owner's text, `.gitignore` or a registered `package.json`, while `update-state`, `finalize`, `init` or `sync` writes it → the same end (composed; `kernel.15`). A program that has the live memory, an `AGENTS.md` with the owner's text or a registered `package.json` mapped into its memory for the whole run, so that it may be read and written and not made shorter, while `update-state --done`, `init` or `sync` makes it shorter → the same end, with no file left holding the new text before the end of the old (composed; `kernel.15`).

**Last run:** 2026-12-24 · v4.1.265, Windows, holds of 0.9 s and of the whole run, locks of the content and files mapped into memory, each by another program

- Step 1: pass · live — exit 0 and the live memory as after a run without the hold; the engine of `1a5d97a` (4.1.240) ended with a stack trace and the old line
- Step 2: pass · live — recorded, and the damaged text in the copy the line names; the engine of `1a5d97a` said the file was set aside while no copy existed and the old text was gone
- Step 3: pass · live — exit 1, the live memory named and whole, the next run as undisturbed; the engine of `1a5d97a` left the file empty
- Step 4: pass · live — exit 0, `sync.versions[0]` reported as a folder, and `package.json` at the version of the project
- Variants: pass · live — both holds that outlast the wait, the lock over each of the five files and the mapped file under each of the three commands ended as stated, and each next run as an undisturbed one; under the map the engine 4.1.264 left each of the three files with the end of the old text behind the new, `package.json` as broken JSON
- Experience: would use · tool · the agent's judgement — decided at: step 2, where the old notes are not lost — proposals: none
