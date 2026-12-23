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
4. Compare the briefing with the `Now` and `Next` lines of `memory/state.md` → expect: both are shown as written, and the one recommendation is `/magicspec run {workspace}`, computed from the state and given its `[DR] Next:` line, since a task is ready (composed).

**Variants:** the `Next` line has been replaced by a note in the person's own words that names no command ("waiting for the design review") → the briefing replays the note as written and adds no command of its own (composed); the person has put a colon after the address of the `Done` line of the first task and added `- Open: {second task}: which wording; /magicspec spec {workspace}` with the `Now` line removed → the first task is not offered again, the blocker is shown as written, and the one recommendation is `/magicspec spec {workspace}`, the command the finalization of the last stage names for the same state (printed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — taken in a disposable project
- Step 2: pass · traced — `status-brief` printed the briefing there
- Step 3: pass · traced — the digest was equal there
- Step 4: pass · traced — the next step was `/magicspec run main` there; the note of the variant was replayed as written
- Experience: counts only — 4 steps, 1 input, 1 element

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

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — one drift line was printed in a disposable project
- Step 2: pass · traced — one drift line was printed there and the command was not refused
- Step 3: pass · traced — the drift stood on the engine line of the briefing there
- Experience: counts only — 3 steps, 3 inputs, 2 elements

## S-21: A specification interrupted after its intake survey is resumed with `/magicspec resume`

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P6, workflows.3, session.1, session.2, session.3
**Milestone:** M3
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace in the 4.0 format and no document in it.

**Steps:**

1. `/magicspec spec` with an idea that is thin enough to open the intake survey, and answer it → expect: one survey round is asked and answered (composed); a record of the running command exists under the engine's untracked runtime folder (printed).
2. After the first component file is written, end the session → expect: the record is still there and no finalization ran (printed).
3. Start a new session and send an unrelated message → expect: one resume line names `/magicspec spec`, the step it stopped at, its age and `/magicspec resume`, and the message is answered (composed, printed).
4. `/magicspec resume` → expect: the command is re-entered from the step after its last checkpoint; the survey is not asked again and the component file already written is not rewritten; the rest is written (composed).
5. Look at the runtime folder → expect: the record is gone, removed by the finalization of the re-entered command (printed).

**Variants:** the written component file is changed by hand between steps 2 and 4 → expect: the work restarts from the step that wrote it, and says so (composed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — the record stood in a disposable project
- Step 2: pass · traced — the record stood and no finalization ran there
- Step 3: pass · traced — the line was printed there
- Step 4: pass · traced — traced against `resume.md`
- Step 5: pass · traced — the finalization removed the record there
- Experience: counts only — 5 steps, 4 inputs, 2 elements

## S-22: `resume` with nothing interrupted says so, names the recorded next step and runs nothing

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P6, session.3, session.4
**Milestone:** M3
**Preconditions:** a disposable project as in S-7, its last command finished, so no record, no goal and no `- Now:` line, and a recorded `Next` line in `memory/state.md`; the set is the one of S-7 with its second task done.

**Steps:**

1. Take a digest of every file of the project → expect: a baseline to compare against (printed).
2. `/magicspec resume` → expect: one line says there is nothing to resume and names the recorded next step (composed); no workflow runs and no question is asked (composed).
3. Take the digest again → expect: it equals the baseline (printed).

**Variants:** a record naming a file that no longer exists is left behind → expect: one line says the record is stale, it is removed and nothing runs (composed, printed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — taken in a disposable project
- Step 2: pass · traced — traced against `resume.md`; `resume-state` printed nothing there
- Step 3: pass · traced — the digest was equal there; the stale record of the variant was removed
- Experience: counts only — 3 steps, 1 input, 1 element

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

**Last run:** 2026-12-19 · v4.1.181

- Step 1: pass · live — both workspaces: `Run /magicspec spec {name} to write the first version`, no resume line
- Step 2: pass · live — the same step and `Next: /magicspec spec {name} — deep reasoning` for both
- Step 3: pass · live — the same handoff line for both; the report also lists `product.md: missing` for each
- Step 4: pass · live — nothing printed
- Experience: would use · app · the agent's judgement — decided at: step 1, where a new workspace is told what to write first
