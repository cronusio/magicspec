# Workflow Test Suite — task

Cases of the area `task` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T152 — Cross-Workflow Handoff Propagation with Scoped Argument

- **Workflow:** `task.md` → `run.md` (Handoff chain)
- **Synthetic State:**
  - `workspace.json`: `{"default": "engine", "workspaces": {"engine": {}, "docs": {}}}`
  - User completed `/magicspec task docs` (scoped decomposition).
  - Decomposition is done and the milestone holds a ready task.
- **Expected:**
  - [ ] The stage ends at its boundary (PS-1): `task.md` starts nothing
  - [ ] The handoff line names `/magicspec run docs` with its reasoning demand
  - [ ] Workspace `docs` context preserved across workflow boundary, in the named command
- **Guards tested:** Handoff Propagation (task→run), Workspace context preservation, One Stage (named, never started)

### T296 — A Names-Only Invocation Runs No Input Pass and Prints Nothing

- **Workflow:** `task.md` (Input Pass line) with `roles/prompt-engineer.md` (`## Input Pass`, item 1)
- **Synthetic State:** a registered workspace `engine` whose next milestone has no task file.
- **Action:** `/magicspec task engine` and, in another session, `/magicspec status`.
- **Expected:**
  - [ ] Neither invocation carries prose: the arguments are a workspace name and nothing, so no intent statement is made and no `[Intake]` line is printed.
  - [ ] Both proceed to their own first step (workspace resolution, the Gate or the briefing) exactly as before the pass existed.
- **Control:** `/magicspec task "decompose M2 in more detail"` carries a directive: the pass runs and, the reading agreeing with the literal text, stays silent (IP-7).
- **Guards tested:** IP-1 coverage excludes names, flags and paths; IP-7 silent by default.
- **Regression for:** none yet — new with the input pass.

### T297 — A Directive Carrying a Rule Clause Prints One `[Intake]` Line and Hands the Clause to Rule Capture

- **Workflow:** `task.md` (Input Pass line, T4 Capture) with `roles/prompt-engineer.md` (`## Input Pass`)
- **Synthetic State:** a registered workspace whose milestone M3 has no task file.
- **Action:** `/magicspec task "make the tasks of M3 smaller and also remember that we never touch the legacy importer"`.
- **Expected:**
  - [ ] The intent statement reads: decompose M3 into smaller tasks; the clause "we never touch the legacy importer" is listed as set aside — a project rule — with the reason, and nothing is silently dropped.
  - [ ] Because a clause was routed elsewhere the reading differs from the literal text, so exactly one line is printed: `[Intake] Understood as: {statement}` followed by what was set aside.
  - [ ] The set-aside clause goes to the Operational Logic of `rule.md` through the T4 Capture; the decomposition proceeds on the rest of the directive.
  - [ ] No question is asked.
- **Control:** the directive is only "make the tasks of M3 smaller": no `[Intake]` line.
- **Guards tested:** IP-2 nothing lost; IP-7 the line only when the reading differs materially; the T4 Capture of `task.md`.
- **Regression for:** none yet — new with the input pass.

### T326 — An Interface Task Starts With a Draft That Waits for Nothing and Names How It Is Looked At

- **Workflow:** `task.md` (Step 4, Interface tasks) and `run.md` (Step 3.1)
- **Synthetic State:** a new screen to build; the session has a browser tool in one run and none in another.
- **Action A:** `/magicspec task`, then `/magicspec run` with the browser tool.
- **Expected A:**
  - [ ] A new screen starts with a draft task; the build continues without waiting for a look; the `Done when` of every interface task names how the result is looked at.
  - [ ] The screen is rendered and compared with the interface statements of its units; the method is recorded in the `Done` line.
- **Action B:** the same run with no way to render.
- **Expected B:**
  - [ ] The task says it cannot render and the check is a review against the interface statements, recorded as such; nothing asks the person to look.
- **Control:** a task that changes no interface meets neither step 3.1 nor the design acceptance.
- **Guards tested:** UI-5; UI-6; UI-7; DA-2.
- **Regression for:** none yet — new with the interface design.

### T429 — A Wide Change Is Cut Into Three Moves

- **Workflow:** `task.md` (Step 4, Shape of the Work) with `roles/planner.md`
- **Synthetic State:** a milestone changes the form of an identifier that forty places use, and replaces an old calculation that no test covers.
- **Action:** `/magicspec task M2`.
- **Expected:**
  - [ ] The new form is added beside the old by one task, the users are moved by others in groups, and the old form is removed last, by a task whose `Done when` searches for a remaining user.
  - [ ] Each move that builds part of a unit has an address of its own, so every unit is built by exactly one task.
  - [ ] The replacement of the calculation begins with a task that records what the old one returns as checks, and ends with the same checks run against both.
- **Control:** a change two places use is one task.
- **Guards tested:** the three moves; what exists is held before it is replaced; the product works after every task.
- **Regression for:** none yet — new with the shape of the work.

### T438 — Only a Real Dependency Becomes an After

- **Workflow:** `task.md` (Step 4, Dependencies)
- **Synthetic State:** a milestone has three pieces: a parser, a report that prints the parser's result and a help page; the request says "build the parser, then the help page, finally the report".
- **Action:** `/magicspec task M2`.
- **Expected:**
  - [ ] The report task is `After` the parser task, because it needs its result.
  - [ ] The help page task has no `After`: the words "then" and "finally" are not a dependency.
  - [ ] Two tasks that change the same file are linked, whatever their order in the request.
- **Control:** a task that needs a file another task creates is linked to it.
- **Guards tested:** `After` only for what a task needs or must run on; independent tasks left free for Parallel mode.
- **Regression for:** none yet — new with the builder's report.

### T436 — A Migration of Live Data Is Planned With Its Way Back

- **Workflow:** `task.md` (Step 4, One-Way Steps) with `run.md` (Step 3.1d)
- **Synthetic State:** a milestone merges two columns of a table in production into one and drops the old ones.
- **Action:** `/magicspec task M2`, then `/magicspec run`.
- **Expected:**
  - [ ] An earlier task takes the backup and restores it on a disposable copy; the migration is rehearsed there.
  - [ ] The drop of the old columns is a task of its own, after the tasks that can show the merge wrong, and its `Goal` names what becomes permanent.
  - [ ] `run` writes and tests the migration with no question, and does not carry it out on production without a yes to that act.
  - [ ] With no answer the task stays `- Open: {task} — waiting for consent: {act}`, and the tasks that do not depend on it go on.
- **Control:** a migration of the disposable development database is carried out with no question.
- **Guards tested:** the way back built and run first; the code of a one-way step needs no consent, carrying it out does.
- **Regression for:** none yet — new with the reversibility rule.

### T472 — No Task Waits for People or for a Device the Session Lacks

- **Workflow:** `task.md` (Stances, Shape of the Work) with `roles/planner.md`
- **Synthetic State:** a first milestone of a phone application for customers; the product statements name the assumption that they will book from a phone; the session has an emulator and no phone; an admin import script ships no package.
- **Action:** `/magicspec task M1`.
- **Expected:**
  - [ ] No task's `Done when` asks for an answer or an act of real customers, and no task is `After` their test.
  - [ ] The application task's `Done when` names the build and the emulator; what only a phone shows is not one of its observations.
  - [ ] The script task's `Done when` runs it from a clean checkout in an empty place; no packaging is added for the check.
- **Control:** on a host with a phone attached, the `Done when` may name the run on it.
- **Guards tested:** a check names only what the session can run.
- **Regression for:** a trial of people's behaviour as a task, and a real device as an observation (C69).

### T493 — A Task a Run Handed Back Is Corrected in Its Task File

- **Workflow:** `task.md` (Step 2, Select) with `run.md` (The Builder's Report)
- **Synthetic State:** M2 has its task file; `memory/state.md` holds `- Open: M2.T3 — the pack lacks the format of the export file; /magicspec task docs`; every other milestone with its `Needs` done has its tasks.
- **Action:** `/magicspec task docs`.
- **Expected:**
  - [ ] M2.T3 is selected although M2 has its task file: the task is read again against its units and its `Context` gains what the line says it lacks.
  - [ ] The task keeps its address; a part split off it takes the next free one, and no done task changes.
  - [ ] The finalization then moves the line to `/magicspec run`, and the run may take the task again.
- **Control:** a line of M2 itself that ends with the same command adds the milestone's missing tasks and touches none of those written.
- **Guards tested:** every line that ends with `/magicspec task` is answered by the task stage.
- **Regression for:** a task handed back by a run that no stage picked up, while the finalization moved its line on as if it had been answered (C128).
