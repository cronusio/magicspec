# Workflow Test Suite — goal

Cases of the area `goal` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T331 — Three Iterations Without Progress Stop the Mode With One Report

- **Workflow:** `goal.md` (Step 5 progress, Step 6, the Report)
- **Synthetic State:** a criterion whose check fails the same way after each repair; no iteration changes a criterion's state, a `- Done:` line, the status of a change, the plan or a finding.
- **Action:** `/magicspec goal "the importer rejects malformed files"`, run until it stops.
- **Expected:**
  - [ ] The goal block's `Without progress` reads 1, 2, 3 after the successive iterations; the mode stops after the third with `Stopped: no progress` (GM-6).
  - [ ] One report is printed, with each criterion's state and evidence, and its `Next:` is the one command the last HALT or finalization named (GM-8).
- **Control:** an iteration that closes a finding resets the counter to 0; a goal that states "give up after 5 rounds without progress" stops after five, not three; repeating a step on unchanged input with an unchanged outcome counts as no progress.
- **Guards tested:** GM-6 (condition 3 and the definition of progress); GM-8.
- **Regression for:** none yet — new with the goal command.

### T365 — A Step's Finalization Ends With Its Handoff Line and the Iteration Goes On in the Same Turn

- **Workflow:** `goal.md` (Core Invariant 4, Step 5 and Step 6) with the finalization output of the step it ran
- **Synthetic State:** a goal recorded with two criteria `open`; the step just run is `task`, and its finalization output ends with `Next: /magicspec run {workspace} — standard reasoning`; no condition of Step 6 holds.
- **Action:** the finalization output of the step is displayed.
- **Expected:**
  - [ ] The same turn goes on: the criteria are re-checked, the block is recorded and the next iteration starts with the step the files compute — the handoff line is the input of the next iteration, not the end of the turn (GM-10).
  - [ ] The message that ends the step holds no summary that closes by announcing the next step, no offer to continue, no list of decisions that block nothing and no pause because the turn has been long or a milestone is done; a progress note, when there is one, is in the same message as the next action.
  - [ ] A decision that blocks none of the remaining work is decided and narrated as a `[DR]`; one that needs consent is queued with its reason (GM-5).
  - [ ] The turn ends only for a round of the intake survey at the start (GM-1) or for the report of one of the six conditions, with the queued consents asked after it (GM-6, GM-8).
- **Control:** the host ends the turn on its own, by a limit or an error: the iteration ends there and is not a stop of the mode; the next session's bare `goal` continues from the recorded goal (GM-3).
- **Guards tested:** GM-10; GM-6 (the closed list of six); GM-3.
- **Regression for:** the handoff line of a stage's finalization read, inside goal mode, as the end of the turn — a stop on no condition and without the report.

### T370 — The First `spec` Run of a Goal Statement Takes the Whole Brief

- **Workflow:** `goal.md` (Steps 2 to 4) with `spec.md`
- **Synthetic State:** no goal; a workspace with no document yet; the statement is a brief that names eight criteria no specification states.
- **Action:** `/magicspec goal "{the brief}"`.
- **Expected:**
  - [ ] The intake runs once; then one `spec` run takes the intent statement with all eight criteria and writes a set of specifications that passes one check and review (GM-4).
  - [ ] No further `spec` run happens for those criteria; planning and decomposition follow.
- **Control:** a later check finds a ninth uncovered criterion: it is a `spec` run of its own, with that one criterion and no survey.
- **Guards tested:** GM-4 (the first `spec` run); GM-1.
- **Regression for:** one `spec` run per uncovered criterion, so that a large brief passed as many separate reviews as it had criteria.

### T371 — A Fork the Evidence Does Not Settle Is Decided, Recorded and Reported, Never Asked

- **Workflow:** `goal.md` (Core Invariant 4 GM-11, Step 5, the Report)
- **Synthetic State:** a goal recorded and running; a task whose units leave open how a value is read, with two readings that would build different code; a later task whose step needs a deletion that cannot be undone.
- **Action:** the iteration reaches both tasks.
- **Expected:**
  - [ ] The first fork is decided by the Consequence Forecast and narrated as one `[DR]`; its premise is written where the work lands as an `- Assumption:` line and appended to the goal record's premises with its override; nothing is asked and the work does not wait (GM-11).
  - [ ] The deletion is queued as a consent with its reason, and the work that depends on it is recorded `- Open: {task} — waiting for consent: {action}`; the iteration goes on with the work that does not depend on it (GM-5).
  - [ ] The report lists `Assumptions: 1` with the premise and its override beside `Queued consents: 1`, and the consent is asked once, after the report (GM-8).
- **Control:** the record's bound leaves no room for a premise: the oldest premise is dropped and counted, the write is not refused, and the report says how many older ones are not kept.
- **Guards tested:** GM-11; GM-8; GM-5; GM-3.
- **Regression for:** none yet — new with the optional argument.

### T375 — A Bare `goal` on a Finished Set Follows the Remaining Chain or Asks the Stage to End At

- **Workflow:** `goal.md` (Steps 1, 3 and 4; GM-1)
- **Synthetic State:** a workspace whose milestones are all done, no goal recorded, and three kinds of work beyond the milestones: a Backlog entry of `plan.md`, a derived value that `sync --dry-run` reports out of line, and two scenarios whose `Last run` is `never`. A second state has none of these.
- **Action:** `/magicspec goal` in each state.
- **Expected:**
  - [ ] In the first state the mode does not end on one line: it asks one question at the start, at most three fixed options, each a stage that ends the goal, each holding the ones before it, the whole chain first and marked as the default, free text accepted (GM-1).
  - [ ] The answer becomes the goal `work through the remaining chain up to {stage}` with one criterion per item up to that stage, each checked by the state that closes it; the first step is `plan` for the Backlog entry, then the milestone's `task` and `run`, then `sync`, then `simulate`, each finalizing as itself.
  - [ ] In the second state one line says what the set waits for, as `status` computes it, and nothing is recorded and nothing is asked.
- **Control:** a host that cannot ask takes the whole chain as one `[DR] Taking the whole remaining chain — …` line with its override and records it as a premise of the goal; no question follows the intake, only the queued consents at the stop.
- **Guards tested:** GM-1; GM-9 (item 6); GM-11.
- **Regression for:** a bare `goal` that ended on "nothing pending" while a chain of commands was still known.

### T410 — A Goal That Names a Document or Breaks a Behaviour Hands It to `docs`, and Commits Happen Only When the Goal Says So

- **Workflow:** `goal.md` (Entry: Commits only when the goal says so, Documents go to `docs`; Step 4 tables; Step 5) with `docs.md` and `ship.md` (commit)
- **Synthetic State:** a project with a plan of two milestones; goal A names "a quickstart guide" as a criterion; goal B changes the output format of a command with no migration guide; goal C reads "implement M1 and commit each task".
- **Action A:** `/magicspec goal "ship the export feature with a quickstart guide"`.
- **Expected A:**
  - [ ] The guide is written by `docs` (`write`, `diagram` or `notes` as the criterion asks), never by the goal mode itself; the iteration continues and the criterion is checked against the page.
- **Action B:** the goal that changes the output format.
- **Expected B:**
  - [ ] A breaking change with no migration guide gets `docs migration {from} {to}` after the work it describes, the two versions the change lies between.
- **Action C:** `/magicspec goal "implement M1 and commit each task"`.
- **Expected C:**
  - [ ] A commit is made per task through the commit stage of `ship`, with its tests and its secret scan, and nothing more: no push, no pull request, no merge, no release and no revert.
- **Action D:** `/magicspec goal "implement M1 and commit the work"`, which names no unit.
- **Expected D:**
  - [ ] Each repair and each milestone is committed; a task on its own is not.
- **Control:** goal A with no mention of commits leaves every change uncommitted and the report lists one commit suggestion per milestone as text, never as an action.
- **Guards tested:** GM-5; the commit and the documents are the goal's words, not the mode's habit.
- **Regression for:** the earlier unconditional rule that the goal mode never commits, which left a goal that asked for commits unable to finish; and words such as *commit each task* that no line of the mode knew (C133).
