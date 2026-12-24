# Pipeline

Each expectation ends with a tag: `(printed)` for an outcome observed directly — a line an engine script prints, or a file's presence, absence or unchanged content — and `(composed)` for text the agent writes from a workflow body.

## S-1: An idea becomes a built task, one stage per command

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P2, workflows.1, finalizer.5, finalizer.7
**Milestone:** M6
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace in the 4.0 format, no document and no product code.

**Steps:**

1. `/magicspec spec "a small command-line tool that prints the sum of the numbers given as arguments, in JavaScript on Node"` → expect: the set is written and nothing is asked once the idea is given (composed); no `plan.md` milestone and no task file exists yet (printed); the invocation ends with one handoff line `Next: /magicspec plan {workspace} — deep reasoning` (printed).
2. `/magicspec plan` → expect: `plan.md` places the components in milestones and states the order and its reason (composed); no task file exists (printed); the invocation ends with `Next: /magicspec task {workspace} — standard reasoning` (printed).
3. `/magicspec task` → expect: the first milestone is decomposed into tasks, each citing the units it builds and carrying a `Done when` with an observation (composed); no product file has been written (printed); the invocation ends with `Next: /magicspec run {workspace} — standard reasoning` (printed).
4. `/magicspec run` → expect: the tasks of the milestone are built as their packs state them and each is recorded in `memory/state.md` as done or open (composed); nothing is asked and nothing waits at the end of the invocation (composed); the invocation ends with a handoff line that names `/magicspec run {workspace} — standard reasoning` while a task remains, and otherwise the stage the recorded state computes (printed).

**Variants:** a request whose own words ask for the following stage too ("specify this and plan it") runs both stages, says in one line that the request asked for the second, and still ends after it with that stage's own handoff line, naming `task` (composed). The project is a git repository with no commit yet → the stages run the same way and no finalization prints a line of git's, neither a `fatal:` line nor a line-ending warning (printed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — the handoff and the absence of milestones and tasks were printed in a disposable project whose documents were staged
- Step 2: pass · traced — the handoff and the absence of task files were printed there
- Step 3: pass · traced — the handoff and the unchanged product files were printed there
- Step 4: pass · traced — the handoff was printed there for a task that remains and for a finished milestone; in a repository with no commit no line of git was printed
- Experience: counts only — 4 steps, 4 inputs, 4 elements

## S-2: A stage started in a new session continues from the files

**Actor:** a developer working in a project where the engine is installed
**Verifies:** workflows.2, session.1, session.2, finalizer.5
**Milestone:** M3
**Preconditions:** a disposable project as in S-1, as it stands after step 2 of S-1, with one open point settled by the first stage: the idea did not say whether the tool accepts decimals, and the unit that holds the choice, integers only, records it as an `Assumption` with its override. The set and `plan.md` exist, no task file exists, and the session that wrote the plan has been closed. Each later session is a new one, with no conversation memory, started by another model.

**Steps:**

1. In the first new session type `/magicspec task` → expect: the milestone is decomposed into tasks whose `Done when` lines follow the recorded assumption, integers only, and no question asks the person to decide again what the assumption settled (composed).
2. Compare the handoff line of the invocation with the `Next` line of `memory/state.md` → expect: the handoff line names the stage that follows, `/magicspec run {workspace}`, and the `Next` line names the task that stage takes first, or `none` when no task is ready (printed).
3. Read the output → expect: one line states that the checkpoint was saved (printed).
4. In a second new session type `/magicspec run` → expect: the tasks are built from their packs alone, and the tool the run builds refuses a decimal as the recorded assumption says (composed).

**Variants:** the earlier session ended while a task was in flight: `/magicspec run` in the new session takes the task of the `- Now:` line first, reads the `- Open:` lines that name it and does not repeat an approach one records as not holding without saying what is different this time (composed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — the text is the agent's own and was read in `task.md`
- Step 2: pass · traced — the handoff and the `Next` line were printed in a disposable project
- Step 3: pass · traced — the checkpoint line was printed there
- Step 4: pass · traced — the text is the agent's own and was read in `run.md`
- Experience: counts only — 4 steps, 2 inputs, 2 elements

## S-3: A finished milestone with a change not yet planned names planning, never specifying or auditing

**Actor:** a developer working in a project where the engine is installed
**Verifies:** workflows.4, workflows.5, finalizer.5, doc_set.5
**Milestone:** M3
**Preconditions:** a disposable project as in S-1 whose single milestone has one task left open. A unit was amended after the plan was written: `changes.md` holds a change of kind `revision` with the status `placed` that no milestone builds.

**Steps:**

1. `/magicspec run` → expect: the last task is built and the milestone is recorded done (composed); the change that no milestone builds is reported by the checker and is not planned by the run (composed); exactly one next step is named, `/magicspec plan {workspace}` (printed).
2. Read the printed handoff line and the `Next` line of `memory/state.md` → expect: the handoff line is that one command and neither line names `/magicspec spec` or `/magicspec analyze`; the `Next` line holds the next ready task or `none`, never a command (printed).
3. `/magicspec status` → expect: the briefing computes from the state, a placed change with no milestone, the same one command and recommends it (composed).

**Variants:** the person types the one command named, `/magicspec plan`, and `plan.md` then holds a milestone that revises the changed component and is named under the change's `Built by`: the invocation ends naming `/magicspec task {workspace}` (composed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — the finding of the checker and the one next step were printed in a disposable project
- Step 2: pass · traced — the handoff named `/magicspec plan main` and the `Next` line read `none` there
- Step 3: pass · traced — `status-brief` named the same command there
- Experience: counts only — 3 steps, 2 inputs, 2 elements

## S-15: An idea on a 4.0 workspace reaches a built first milestone

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P2, P11, workflows.3, workflows.4, workflows.5, doc_set.1, doc_set.3, doc_set.5, doc_set.6, doc_set.7, finalizer.5
**Milestone:** M6, M111
**Preconditions:** a disposable project with the engine installed, one registered workspace, no document in it and no product code. The stages are typed one at a time.

**Steps:**

1. `/magicspec spec "a command that reads a list of dated items and prints those due on a given date, in JavaScript on Node"` → expect: `product.md`, `rules.md` without a `From` line and one `spec/{key}.md` per component with behaviour, then a reading by a reader of another stack and its rewrites, at most three (composed; `spec.md` §First Version, steps 1 and 2).
2. The same invocation writes the stack layer → expect: `stack/{stack}/` holds the profile, the stack's rules, the dependencies and one binding per component (composed; step 3); `check-docs` prints a summary with 0 findings, and no `plan.md` and no task file exists (printed; `spec.md` §Check and Review, step 1); the invocation ends with `Next: /magicspec plan {workspace} — deep reasoning` (printed).
3. `/magicspec plan` → expect: `plan.md` holds milestones whose first is observed by running the product, and every rule gains its `From` (composed; `plan.md` §Steps, 2); `check-docs` reports 0 findings and no task file exists (printed; step 5); the invocation ends with `Next: /magicspec task {workspace} — standard reasoning` (printed).
4. `/magicspec task` → expect: `stack/{stack}/tasks/M1.md` holds the tasks of the first milestone, every binding unit it builds in exactly one task, and a task whose `Done when` runs the use the milestone is observed by (composed; `task.md` §Steps, 4); `pack` prints each task's pack within its budget and `check-docs` reports 0 findings (printed; steps 6 and 7); the invocation ends with `Next: /magicspec run {workspace} — standard reasoning` (printed).
5. `/magicspec run` → expect: each task is built from its pack by a builder that reads the pack file and the workspace and nothing else of the documents, and is recorded done in `memory/state.md` only once its observations hold (composed; `run.md` §Steps, 3 and 4).
6. The same invocation closes the milestone → expect: the milestone's `Observed by` is run on the built product (composed; step 5); `mark-built M1` prints how many map rows it wrote, `memory/state.md` gains `- Done: M1`, and `memory/map.md` names for each built component its files, never a task address (printed; doc_set.7); the finalization writes the `Next` line and ends naming the stage the set waits for (printed; finalizer.5).

**Variants:** an input after the first version, "an item due today is listed first": `/magicspec spec` records it in `changes.md` before editing a unit, edits the units at a new revision and sets the change `placed` (composed; `spec.md` §A Later Input); until the later stages run, `check-docs` reports only the change without its milestone and its stale units (printed; `spec.md` §Check and Review, step 1); the invocation ends with `Next: /magicspec plan {workspace} — deep reasoning` (printed). A stack not named by the idea: the stack is chosen by the forecast and narrated as `[DR] Stack: {stack} — {criterion}.`, kept as an `- Assumption:` line on the profile, the layer is written and the invocation ends naming `/magicspec plan` (printed); a set that has only its neutral layer ends naming `/magicspec spec {workspace}` to write the stack layer (printed). A unit revised after its task was built, so that the pack of the finished task outgrows the budget: `check-docs` exits 0 with a summary of 0 findings and the context load of `/magicspec run` counts 0 findings, so the next work goes on; without the `Done` lines of the task and of its milestone `check-docs` exits 1 and names the task, the size of its pack and the budget (printed; doc_set.3); a second component's map row names the changelog, and recording a milestone whose task writes it leaves it out of the first component's row, and out of a new row as well, which lies at the folder of the component's own files; a milestone whose tasks create tests alone adds no name to a standing row (composed; `doc_set.7`).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — the text is the agent's own and was read in `spec.md` §First Version
- Step 2: pass · traced — the checker's summary, the absent files and the handoff were printed in a disposable project whose documents were staged
- Step 3: pass · traced — printed there
- Step 4: pass · traced — the packs, the checker's summary and the handoff were printed there
- Step 5: pass · traced — the text is the agent's own and was read in `run.md` §Steps
- Step 6: pass · traced — `mark-built`, the map, the `Next` line and the handoff were printed there
- Experience: counts only — 6 steps, 4 inputs, 4 elements

## S-18: An existing project with no documents on a 4.0 workspace gets a set written from its code

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P8, P11, workflows.8, audit.2, doc_set.7
**Milestone:** M4
**Preconditions:** a disposable project with the engine installed, a small product with its tests that runs, and one registered workspace holding no `product.md`.

**Steps:**

1. `/magicspec analyze` → expect: the audit reports that the workspace has no documents and names `/magicspec analyze first-time`, writing no document (composed; `analyze.md` §Modes).
2. `/magicspec analyze first-time` → expect: the neutral layer, a reading by a reader of another stack and the stack layer are written from the code, a behaviour the code leaves in doubt standing as an `Open` line (composed; `analyze.md` §[Mode A], step 1); `check-docs` reports 0 findings after each layer (printed).
3. The same invocation writes the memory files, the milestones and their tasks → expect: `memory/map.md` holds its table header and no row until a milestone is recorded, every milestone has a task file and `pack` prints each task's pack within its budget (composed and printed; steps 2 and 3).
4. The same invocation replays the build → expect: each task's `Observe` runs against the existing code, a task is recorded `- Done:` only when all hold, and no product file differs from before the command (composed; step 4; printed: the files).
5. Each milestone whose `Observed by` holds is recorded → expect: `mark-built M{n}` prints how many map rows it wrote and `memory/map.md` gains them, the existing files of each component under its path (printed; doc_set.7); the report ends with `check-docs` at 0 findings and the files `analyze-coverage` finds under no row (composed; step 6).

**Variants:** an observation fails because the code does not do what a unit states → the unit gains an `Open` line, the task stays not done, its milestone is not recorded and the product code is not changed (composed; step 4). A workspace that already holds `product.md` is not written again: one line says so and names `/magicspec spec {workspace}` (composed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — the text is the agent's own and was read in `analyze.md` §Modes
- Step 2: pass · traced — the checker's summaries were printed in a disposable project whose documents were staged
- Step 3: pass · traced — the map held its header only and the packs fitted their budget there
- Step 4: pass · traced — no product file differed there
- Step 5: pass · traced — `mark-built` printed its rows and the map gained them there
- Experience: counts only — 5 steps, 2 inputs, 2 elements
