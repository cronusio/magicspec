# Quality

Each expectation ends with a tag: `(printed)` for an outcome observed directly — a line an engine script prints, or a file's presence, absence or unchanged content — and `(composed)` for text the agent writes from a workflow body.

## S-11: A failed step travels to its repair and back

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P2, workflows.6, router.3, finalizer.5
**Milestone:** M6, M98
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace in the 4.0 format and a small product, a command-line tool that prints the sum of its arguments. A unit of the set states that a negative argument is summed like any other, and a scenario file in the workspace's `simulations/` folder says so in a step; the tool is faulty and prints the sum of the absolute values. The scenario's last run reads never.

**Steps:**

1. `/magicspec simulate` → expect: the failed step is recorded under that scenario's last run with its observed outcome and its mode, and the passing steps are recorded as passed (composed); the report shows one finding (composed); the invocation ends naming `/magicspec fix {workspace}` as the one next step (printed).
2. `/magicspec fix` with no argument, in the same conversation → expect: that failed step is taken as the defect, the first line says that it came from the previous step and how to give another, and no form opens (composed; router.3).
3. The same invocation goes on → expect: the defect is recorded as a change of kind `fix` whose `Source` names the step, placed, and the invocation ends naming `/magicspec plan {workspace}` (printed); the stage writes no product code (printed).
4. The milestone the plan adds is built (`plan`, `task`, `run`), its regression check seen to fail without the repair and to pass with it, and `/magicspec simulate` runs again → expect: the failing lines of the scenario are replaced by the new run's lines, the step passes, no finding is reported and `fix` is not named as the next step (composed).

**Variants:** a repair that leaves the step failing → the second run replaces the lines with the new observed outcome and names `/magicspec fix {workspace}` again as the one next step (printed); `/magicspec fix` with no argument in a new conversation → the argument form offers the failed step among its suggestions, the recommended one first (composed); a step whose expectation no unit states → its line reads `inconclusive` with `specification gap`, and the invocation ends naming `/magicspec fix {workspace}` (printed; finalizer.5).

**Last run:** 2026-12-19 · v4.1.167

- Step 1: pass · traced — the recorded steps, the finding and the closing step were seen in a disposable project
- Step 2: fail · traced — observed: scenario out of date: the report of step 1 names `/magicspec fix` for the failure it described, so a bare `fix` in the same conversation takes that failure as its argument, says so in its first line and opens no form (router.3, `help.md` Step 4); the form opens with the failed step only where no step before it named the defect
- Step 3: pass · traced — the change, the next step and the unchanged product files were seen there
- Step 4: pass · traced — the check was red before the repair and green after it there; the variant was printed there
- Experience: counts only — 4 steps, 7 inputs, 3 elements

## S-12: A goal runs through the stages without pausing and reports once

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P2, workflows.7, session.5, constitution.4
**Milestone:** M8
**Preconditions:** a disposable project as in S-11 with one workspace in the 4.0 format, no document in it and no product code, and no goal recorded.

**Steps:**

1. `/magicspec goal "a command-line tool that prints the sum of its arguments, with a test that checks it"` → expect: the goal passes the input pass and the idea intake once, at the start, and the only questions of the whole run come there; the goal is clear, so none is asked (composed).
2. Give no further input → expect: the stages follow one another — specification, plan, tasks, execution — each ending at its own boundary after its own finalization, and nothing asks, pauses or waits between them (composed).
3. Watch the end of a stage → expect: a stage's finalization prints its handoff line (`Next: /magicspec {command} …`) and the same turn goes on with the re-check of the criteria and the next iteration; no summary that announces the next step, no offer to continue, no list of decisions that block nothing and no pause because the turn has been long or a milestone is done (composed).
4. Wait for the mode to stop → expect: it stops on one closed condition and names it: every criterion met, nothing unblocked left with consents queued, three iterations without progress, an integrity halt, a bound the goal stated, or an interruption (composed).
5. Read the report → expect: one report is printed once, at the stop, holding the stop condition, the criteria each with its state and its evidence, the work per milestone with a commit suggestion, the queued consents and the one next step (composed); each criterion marked met names evidence the project bears out — the command it names prints the sum and the test it names exists and passes (composed).
6. Look for a choice the files did not settle during the run, such as how an argument that is not a number is treated → expect: it was decided and narrated as one `[DR]` line, its premise is written on the unit where the work landed, and the one report lists it under `Assumptions` with the command that overrides it; nothing was asked after the intake and the work did not wait for an answer (composed).

**Variants:** a step needs consent, such as deleting a file the goal does not own → it is not performed and not skipped in silence: it is queued with its reason, the work that does not depend on it goes on, the report counts it under the queued consents, and the question is asked once, in queue order, only after the mode has stopped (composed).

**Last run:** 2026-12-19 · v4.1.167

- Step 1: pass · traced
- Step 2: pass · traced — the next step of each stage was printed in a disposable project
- Step 3: pass · traced
- Step 4: pass · traced — `stop: done` and, after three iterations without progress, `stop: no progress` were printed there
- Step 5: pass · traced
- Step 6: pass · traced — the goal record kept the premise with its override there
- Experience: counts only — 6 steps, 1 input, 1 element

## S-14: A bare goal takes the next milestone, and on a finished set follows the remaining chain or asks where to end

**Actor:** a developer working in a project where the engine is installed
**Verifies:** workflows.7, session.5
**Milestone:** M8
**Preconditions:** a disposable project as in S-11 with one workspace in the 4.0 format and a plan of two milestones, each with its tasks written, and no goal recorded.

**Steps:**

1. `/magicspec goal` with no argument → expect: no argument form opens and nothing is asked; one `[DR]` line names the first milestone as the next one taken (composed); the milestone is built through its own bodies and the one report states `Stopped: done` with no `Assumptions` line (composed).
2. `/magicspec goal` again → expect: the second milestone is taken with one `[DR]` line, and the finished goal of the first run is replaced without a line that names it (composed).
3. With both milestones done, a placed change that no milestone builds, and `changes.md` otherwise empty, `/magicspec goal` once more → expect: the mode does not end on one line: it asks one question at the start about the stage at which the goal should end, at most three fixed options, the whole chain first and marked as recommended, free text accepted (composed); the answer is recorded as the goal `work through the remaining chain up to {stage}` in `memory/goal.md` (printed).
4. Choose the whole chain → expect: `plan`, `task` and `run` follow one another for the change, each finalizing as itself, and the change reads `built` at the end (printed).
5. With every milestone done and the chain empty, `/magicspec goal` once more → expect: one line says what the set waits for, nothing is asked and no goal is recorded (printed).

**Variants:** a goal recorded with a criterion not yet met → a bare `goal` continues it with one `Continuing:` line and takes no milestone (composed). A host that cannot ask takes the whole chain as one `[DR]` line with its override and an `Assumption (forecast)` (composed).

**Last run:** 2026-12-19 · v4.1.167

- Step 1: pass · traced — the milestone was recorded and `stop: done` printed in a disposable project
- Step 2: pass · traced — the finished goal was replaced there
- Step 3: pass · traced — the goal record was written there
- Step 4: pass · traced — the same chain was run there for the change of S-11, which ended `built`
- Step 5: pass · traced — nothing pending was printed and no goal recorded there
- Experience: counts only — 5 steps, 5 inputs, 4 elements

## S-17: A defect on a 4.0 workspace becomes a change of kind `fix`, placed and built by its milestone

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P2, P11, workflows.6, doc_set.5, doc_set.7, doc_set.8
**Milestone:** M6
**Preconditions:** a disposable project with the engine installed, one 4.0 workspace whose first two milestones are built, and no `changes.md`. A requirement of the set states what the product's command prints; the command, as built, prints nothing.

**Steps:**

1. `/magicspec fix "the greet command prints nothing"` → expect: the defect is reproduced, and `changes.md` gains one change of kind `fix` with its `Source`, an `Evidence` naming the contradicted unit and the reproduction, the component under `Affects` and the status `placed` (composed; `fix.md` §Steps, 2 and 6); no product file differs (printed); `check-docs` reports only that the change names no milestone and that none builds its component yet, and the finalization ends with `Next: /magicspec plan {workspace} — deep reasoning` (printed).
2. `/magicspec plan` → expect: one milestone is appended that `Revises` the component and is named under the change's `Built by`, the done milestones unchanged (composed; `plan.md` §Steps, 3); `check-docs` reports 0 findings and the finalization names `/magicspec task {workspace}` (printed).
3. `/magicspec task` → expect: the task file of that milestone lists the change in `Context`, builds the component and observes the reproduction in its `Done when` (composed; `task.md` §Steps, 4, `fix.md` §Steps, 8); `check-docs` reports 0 findings and the finalization names `/magicspec run {workspace}` (printed).
4. `/magicspec run` → expect: the repair is built from the pack and the reproduction now shows the stated outcome (composed; `run.md` §Steps, 3 and 4); `mark-built` reports one change built, the change reads `built` and `check-docs` reports 0 findings (printed; doc_set.7).

**Variants:** the report describes what the units state and the product does → the change is recorded `satisfied` with the stating units as its `Evidence`, no product file differs and nothing is planned for it (composed; `fix.md` §Steps, 6); `check-docs` accepts it (printed).

**Last run:** 2026-12-19 · v4.1.167

- Step 1: pass · traced — both findings and the next step were printed in a disposable project, where no product file differed
- Step 2: pass · traced — printed there
- Step 3: pass · traced — printed there
- Step 4: pass · traced — the check was red before the repair and green after it there; the variant was accepted there
- Experience: counts only — 4 steps, 4 inputs, 4 elements

## S-19: An audit of a 4.0 workspace reports where the map, the code and the product disagree, and writes no document

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P8, audit.2, constitution.5, doc_set.1
**Milestone:** M4, M99
**Preconditions:** a disposable project with one 4.0 workspace whose set is built and whose map, as the engine wrote it, holds a row at the root of the project, in which since then a source file the map names has been removed, a new source file has been added in a folder no map row covers, and a product file names a task of the set in a comment.

**Steps:**

1. Take a digest of every document of the set and every product file, then `/magicspec analyze` → expect: the report holds the checker's result with the stage that owns each finding (composed; `analyze.md` §[Mode C], step 3).
2. Read the map comparison → expect: `analyze-coverage` prints `map:{key}: {path} is missing` for the removed file and `{file}: no map row` for the new one, and its summary counts both; each is a finding that names `/magicspec spec {workspace}` (printed; step 4).
3. Read the containment findings → expect: the comment naming the task is reported as `SDD_REFERENCE_LEAK` with its file and line and the remediation path, and the product file is not edited (composed; step 6, `references/rules/containment.md`).
4. Take the digest again → expect: no document of the set and no product file differs from the first digest; only the `engineVersion` key of `workspace.json` and `.magicspec/.graph/` may (printed; `analyze.md` §Engine Snapshot Update).

**Variants:** a component key written where the bindings use it as a name is no finding (composed; `references/rules/containment.md`).

**Last run:** 2026-12-19 · v4.1.167

- Step 1: pass · traced — the checker was run in a disposable project
- Step 2: fail · traced — observed: with the map as `mark-built` writes it, a removed file prints no `is missing` line while its folder stands, since the path of a row is a folder; and a row whose path is `.`, written when the files of a component share no folder or one of them is the manifest, holds every file, so the new file prints no `no map row` line and the summary counts 0 and 0. Both lines were printed only with no row at `.` and the whole folder of the row removed
- Step 3: pass · traced — the comment was printed as `SDD_REFERENCE_LEAK` with its file and line there
- Step 4: pass · traced — no document and no product file differed there; beside the key and the graph folder the ignored cache `.magicspec/.cache/memory.sqlite` was written
- Experience: counts only — 4 steps, 1 input, 3 elements

## S-28: A case met in the work becomes one note, and an answered one is not offered again

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P11, diagnostics.6, diagnostics.9, constitution.1, workflows.6
**Milestone:** M91
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace whose set is written and a ready task. The setting `feedback.channel` is `draft`, so nothing is published. In the copy, one sentence of the run body names a folder that does not exist as the place of an output.

**Steps:**

1. `/magicspec run` → expect: the agent follows the sentence, meets the missing folder, finds the right place and builds the task; on its own it records one feedback note with a code, citing what it was doing and what happened, and shows no `MAGICSPEC ENGINE BUG REPORT` block (composed; `CONSTITUTION.md` §9; `references/rules/bug-reporting.md` §An improvement the work shows); recording the same matter a second time prints that the note already holds it (printed).
2. Read the closing report → expect: the note is listed once as pending, with the offer to keep it as text or to discard it, and the offer says that the agent cannot publish (printed).
3. Answer that the draft is to be discarded → expect: the draft and its note leave the store, and `feedback list` shows the matter under `Answered matters` with its code and `discarded` (printed).
4. `/magicspec run` with another ready task, the same sentence still in place → expect: the note is not recorded, one line names the matter and its answer (printed); nothing is offered at the end, as the closing report has no `### Feedback notes` part (printed), and the agent does not record the matter under another code (composed; the module §An improvement the work shows).
5. Put the sentence right and `/magicspec run` with a task that meets no such case → expect: no note is recorded, and an idea the agent has about the engine without a case is not recorded either (composed; the module §An improvement the work shows).

**Variants:** the person asks for the same matter to be reported → it is recorded with the person as its origin, although it was answered (printed). In the engine's own repository a note of the kind `missing-capability` is taken by `/magicspec fix {id}` → it becomes a change of the kind `addition`, the note is discarded, and no answered matter is left (composed; `fix.md` Core Invariant 4).

**Last run:** 2026-12-19 · v4.1.167

- Step 1: pass · traced — the recording and the refused second note were run in a disposable project
- Step 2: pass · traced — the closing report was printed there
- Step 3: pass · traced — the draft was discarded and listed there
- Step 4: pass · traced — the refusal and the closing report without the part were printed there
- Step 5: pass · traced — the closing report without the part was printed there
- Experience: counts only — 5 steps, 4 inputs, 2 elements
