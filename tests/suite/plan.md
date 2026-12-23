# Workflow Test Suite — plan

Cases of the area `plan` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T66 — Plan on a Project With No Set: the Intent Survives Init and the Run Names `spec`

- **Workflow:** `plan.md` (Core Invariant 3, Step 1) with `init.md`
- **Synthetic State:**
  - `.magicspec/` missing.
  - The project has code.
- **Action:** `/magicspec plan "the payment gateway first"`.
- **Expected:**
  - [ ] The original intent is memoized before the delegation to `init.md`, and the run resumes with "Resuming: '{original intent}'".
  - [ ] `check-docs` reports `product.md: missing`: the run ends naming `/magicspec spec` as the one next step, and nothing is written.
  - [ ] The report restates the request, so the intent is not lost across the stop.
  - [ ] No plan is generated from an empty set.
- **Guards tested:** Context Continuity, Intent Preservation, the stage gate (a finding that is not the plan's).

### T69 — One Mechanic Scheduled by Two Workspaces' Plans Is Resolved Before the Write

- **Workflow:** `plan.md` with `roles/planner.md` (Plan check)
- **Synthetic State:**
  - `workspace.json` registers `engine` (default) and `app`.
  - The plan of `engine` already schedules the retry of failed uploads; the draft plan of `app` schedules the same mechanic.
- **Action:** `/magicspec plan app`.
- **Expected:**
  - [ ] The plan check reads the matching entries of the other workspace's plan and finds a *duplicate definition*, citing the text of both sides.
  - [ ] The work is assigned to one workspace and referenced from the other before the plan is written; `[Coherence] {N} artifacts compared — 1 findings` and its line are printed.
  - [ ] No option menu: the resolution is decided and narrated.
- **Control:** a finding whose resolution needs a unit to change halts once with the single recommendation `/magicspec spec`, quoting both sides.
- **Guards tested:** Plan check across workspaces (CH-6).

### T149 — Plan Argument Routing: Disambiguation (Quoted Workspace Name)

- **Workflow:** `plan.md` (Argument Routing)
- **Synthetic State:**
  - `workspace.json`: `{"default": "engine", "workspaces": {"engine": {}, "docs": {}}}`
- **Action:** User runs `/magicspec plan "engine"`
- **Expected:**
  - [ ] Argument parsed: quoted text → forced directive interpretation (NOT workspace selection)
  - [ ] Workspace resolved via default (`engine`) from `workspace.json`
  - [ ] Text "engine" treated as planning directive, not workspace selector
  - [ ] Agent interprets "engine" as focus/filter term for planning
- **Guards tested:** Disambiguation Rule (quotes override workspace match)

### T323 — A Milestone With User-Facing Behaviour Gets Its Scenarios From Its Tasks

- **Workflow:** `plan.md` with `roles/planner.md` (step 7), `task.md` (Step 4, Scenarios)
- **Synthetic State:** a milestone that adds a checkout flow; a second milestone that only renames an internal module.
- **Action A:** `/magicspec plan`.
- **Expected A:**
  - [ ] `@role:simulator-tester` is activated for the checkout milestone and not for the rename one, which records no finding.
  - [ ] A checkout milestone that cannot be simulated is a planning finding resolved before the plan is written.
- **Action B:** `/magicspec task`.
- **Expected B:**
  - [ ] The tasks that change the checkout behaviour write or update its scenarios, each scenario naming its `**Milestone:** M{n}`, with the scenario file named in the task's `Creates` and `Done when`.
  - [ ] The rename milestone gets no scenario work.
- **Guards tested:** SM-3; PL-1; PL-8.
- **Regression for:** none yet — new with the simulate command.

### T328 — Finalization Names the Workflow in the Printed Form on Both Outcomes

- **Workflow:** `plan.md` and `rule.md` (Finalization Protocol) with `scripts/finalize.js`
- **Synthetic State:** a workspace with no change since the last snapshot; then one with a changed `rules.md`.
- **Action A:** `/magicspec plan`, whose finalization finds nothing significant.
- **Expected A:**
  - [ ] The skip line reads `No significant changes detected for /magicspec plan on workspace '{workspace}'`; the retired dotted name `magic.plan` appears nowhere in the output.
- **Action B:** `/magicspec rule`, whose finalization counts the change of `rules.md`.
- **Expected B:**
  - [ ] The result table's workflow row reads `/magicspec rule`, never `magic.rule`.
- **Control:** the whitelist keys the script matches internally keep their form; only the text the user reads changes.
- **Guards tested:** CS-2 (one command, one printed form).
- **Regression for:** the finalization output named the command by the pre-3.0 dotted form.

### T477 — A Replan Names the Step the Workspace Waits For

- **Workflow:** `plan.md` (Step 6, Handoff)
- **Synthetic State:** `M1` has its task file and ready tasks; the person types `/magicspec plan "move the export to the backlog"`, which changes nothing `M1` holds.
- **Action:** the plan is rewritten and finalized.
- **Expected:**
  - [ ] The next step named is the one the finalization prints, `/magicspec run`; `/magicspec task` is not named beside it.
- **Control:** a first plan, with no task file written, ends naming `/magicspec task`.
- **Guards tested:** one next step after a stage.
- **Regression for:** "The Interrupted Record" crisis (Improv Mode 2026-12-14).

### T480 — An Observation Is One the Session Can Run

- **Workflow:** `plan.md` (First plan) with `templates/set/plan.md`
- **Synthetic State:** a phone application for customers whose first use is "a customer books a studio slot".
- **Action:** `/magicspec plan`.
- **Expected:**
  - [ ] The first milestone's `Observed by` names a use the session can run, such as the booking made on an emulator or by the product's own test, with its outcome.
  - [ ] What only a phone, the hosting or customers show is not named as its observation.
- **Control:** a command-line product's first `Observed by` is a run of the command and its output.
- **Guards tested:** a milestone can be recorded built by what the session ran.
- **Regression for:** "The Offline Ledger" crisis (Improv Mode 2026-12-16).

### T503 — A Line Left for `plan` May Name Its Workspace

- **Workflow:** `plan.md` (Argument Routing, an Open line left by a later stage) with `run.md` (Three returns), `task.md` (Findings Go Back) and `goal.md` (Handoffs)
- **Synthetic State:** the builder of a task got it back three times, so the live state of `docs` holds `- Open: M2.T3 — returned three times: the retry bound has no source; /magicspec plan docs`.
- **Action:** `/magicspec plan docs`; then the same with the line ending in `/magicspec plan` alone; then with the line ending in `/magicspec task docs`.
- **Expected:**
  - [ ] The first and the second replan by the line: it is the argument, and the invocation says which line it took.
  - [ ] The finalization of the plan moves the line on to `/magicspec task docs`, the rest of it kept.
  - [ ] The third takes no line, since another command answers it, and re-evaluates the plan of `docs`.
- **Control:** with text after the command, as in `/magicspec plan docs "postpone M4"`, the text is the directive and the line is not taken for the argument.
- **Guards tested:** the workspace after the command is part of the ending of a line, for `plan` as for `spec`; every stage that leaves the line writes the ending the plan reads.
- **Regression for:** two stages that ended the line with the workspace and a plan that took only a line ending with the bare command (C133).
