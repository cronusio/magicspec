# Session

Each expectation ends with a tag: `(printed)` for an outcome observed directly — a line an engine script prints, or a file's presence, absence or unchanged content — and `(composed)` for text the agent writes from a workflow body.

## S-7: The status briefing reads and changes nothing, and agrees with the line the last stage printed

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P6, workflows.8, session.4, finalizer.5
**Milestone:** M6
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace in the 4.0 format, a written set, a plan and the tasks of its first milestone, two of them. The first task is done; the session ended while the second was in flight, and the `Next` line of `memory/state.md` names one command.

**Steps:**

1. Take a digest of every file of the project, names and contents → expect: a baseline to compare against (printed).
2. `/magicspec status` → expect: a briefing shows the current position and progress, the open and next tasks, the blockers, the recent decisions, the engine-version state and exactly one recommended next command (composed).
3. Take the digest again → expect: it equals the baseline: no file was written, no version moved and no finalization output was printed (printed).
4. Compare the recommended command with the `Next` line of `memory/state.md` → expect: the briefing replays that line unchanged as its one recommendation (composed).

**Variants:** the `Next` line has been replaced by a note in the person's own words that names no command ("waiting for the design review") → the briefing replays the note as written and adds no command of its own (composed).

**Last run:** 2026-12-09 · v4.1.0

- Step 1: pass · live
- Step 2: pass · live
- Step 3: pass · live
- Step 4: pass · live

## S-8: A replaced engine folder brings one drift line and the requested command still runs

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P4, constitution.2
**Milestone:** M1
**Preconditions:** a disposable project as in S-7 with a written set and a plan and no task file. The engine folder was then replaced by a release one patch newer, so the engine version differs from the one the global registry records as analysed.

**Steps:**

1. `/magicspec task` → expect: one informational line names the earlier and the present engine version and recommends exactly one path, `/magicspec analyze` (composed); no `[y/n]`, no option menu and no question follows, and `task` runs as asked and decomposes the first milestone (composed).
2. `/magicspec run` without running the recommended audit → expect: the command runs as asked and is not refused because the drift was not revalidated (composed).
3. `/magicspec status` → expect: the briefing shows the same drift as one line of its content and starts no analysis (composed).

**Variants:** the person follows the recommendation and types `/magicspec analyze` → expect: the audit runs; typing it is the person's override and not the answer to a question, because no question was put to the person before it (composed).

**Last run:** 2026-12-09 · v4.1.0

- Step 1: pass · live
- Step 2: pass · live
- Step 3: pass · live

## S-20: `migrate --to 4` previews, asks once and moves a 3.x workspace, or leaves it on 3.x with the findings it cannot close

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P12, migration.1, migration.4, migration.5, router.3
**Milestone:** M5
**Preconditions:** a disposable project with one workspace on the 3.x layout (a registry, two specifications, a plan, a ledger with an open phase, `STATE.md`, workspace rules, an archived phase and a scenario file citing a specification), code beside it, no folder `next/`, and every file committed.

**Steps:**

1. Take a digest of every file of the project, names and contents → expect: a baseline to compare against (printed).
2. `/magicspec migrate --to 4` → expect: the dry run is shown as printed: each file of the workspace with its place, a `split by the reverse mode` line for each specification, a `scenario to rewrite` line for the scenario and `next/: absent — write it with /magicspec analyze first-time` (printed); a folder `next/` is created and the run ends naming `/magicspec analyze first-time {workspace}` with its demand, with no question (composed); the digest of every file is unchanged (printed).
3. `/magicspec analyze first-time {workspace}` → expect: the set is written into `next/` from the code, with the 3.x specifications as a source beside it; a requirement the analysis cannot observe is an `- Open:` line; no `mark-built` runs, and the report ends naming `/magicspec migrate --to 4 {workspace}` (composed); no file outside `next/` changes but `workspace.json`, which gains the `engineVersion` key (printed).
4. `/magicspec migrate --to 4` while an open question remains in `next/` → expect: the dry run reports `next/: {n} findings` with each finding (printed); nothing is asked and the workspace stays on 3.x with both trees in place (composed).
5. The question is answered, the set is brought to a clean check, and `/magicspec migrate --to 4` is run again → expect: `next/: clean` (printed), then exactly one question with the move marked as recommended and *Not now* beside it (composed).
6. Choose *Not now* → expect: nothing changes and both trees stay (printed).
7. Run the command again and say yes → expect: `[migrate] {workspace} is a 4.0 workspace.`; the 3.x files are under `archives/3x/` and the earlier archives under `archives/3x/archives/`, the scenario file is where it was, `next/` is gone, the workspace's entry in `workspace.json` carries `"format": "4"` and `check-docs` reports no finding (printed).
8. Read the report → expect: each milestone whose observation holds on the code is recorded built, the scenarios to rewrite are named, and the one next step is `/magicspec status {workspace}` (composed).
9. `/magicspec migrate --to 4` once more → expect: `[migrate] {workspace} is already a 4.0 workspace; nothing to do.` and no question (printed).

**Variants:** the apply step is interrupted after its first move → `/magicspec run` on the workspace stops with `HALT: The move of {workspace} to 4.0 was started and not finished.` naming `/magicspec migrate --to 4`, writing nothing (printed), and that command shows the move under way, asks once and finishes it in the same tree (printed). A bare `/magicspec migrate` in the same project is the move from the earlier layout and answers that there is nothing to migrate, offering no move to 4.0 (printed). With a second workspace registered as the default and the move interrupted the same way, `/magicspec graph` is built for that workspace and leaves the moving one out whole: no node of it, of its specifications or of its phases (printed); once the move is finished the graph names it again (printed), and its row of the global registry names it without a link to a registry, every other line as it was (printed).

**Last run:** 2026-12-09 · v4.1.0

- Step 1: pass · live
- Step 2: pass · live
- Step 3: pass · live
- Step 4: pass · live
- Step 5: pass · live
- Step 6: pass · live
- Step 7: pass · live
- Step 8: pass · live
- Step 9: pass · live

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

**Last run:** 2026-12-09 · v4.1.0

- Step 1: pass · live
- Step 2: pass · live
- Step 3: pass · live
- Step 4: pass · live
- Step 5: pass · live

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

**Last run:** 2026-12-09 · v4.1.0

- Step 1: pass · live
- Step 2: pass · live
- Step 3: pass · live
