# Workflow Test Suite — run

Cases of the area `run` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T42 — Run Version Bleed Guard

- **Workflow:** `run.md`
- **Synthetic State:**
  - Entire plan is completed (Phase 2 done).
  - Node.js project. `package.json` exists with version `"1.0.0"`.
  - Level 2 Changelog approved.
- **Action:** User prompts to finish execution. Agent updates version.
- **Expected:**
  - [ ] Agent bumps version inside `package.json`.
  - [ ] Agent does NOT attempt to modify `skills/magicspec/.version` in any way.
- **Guards tested:** Version Bleed Prevention.

### T56 — Engine Meta Automation Enforcement

- **Workflow:** `run.md`, `rule.md`, `test.md`, `spec.md` (Core Engine Update)
- **Synthetic State:**
  - Agent modifies `skills/magicspec-dev/workflows/test.md` to add a new guideline.
  - `skills/magicspec/.version` is `1.4.11`.
- **Action:** Agent performs the edit.
- **Expected:**
  - [ ] Agent identifies that a core engine file was modified.
  - [ ] Agent executes: `node skills/magicspec/scripts/executor.js update-engine-meta`.
  - [ ] **Automated Verifications:**
    - [ ] `skills/magicspec/.version` bumped to `1.4.12`.
    - [ ] `skills/magicspec/.checksums` is recalculated.
  - [ ] Results documented in the task completion checklist.
- **Guards tested:** C1, C14, Engine Integrity Guard (via meta automation).

### T203 — Source-of-Truth Contract: §5 Replan, WI-10 Bootstrap, C25 Posture (Regression Trinity)

- **Workflow:** `run.md` + `init.md` + `run.md` Run Completion Checklist (cross-workflow)
- **Synthetic State:**
  - Active engine version ≥ 2.1.25.
  - Five known suite drifts previously corrected (T34, T58, T195 — v2.1.25; T36, simulate-rename — v2.1.55) must not re-regress.
- **Action:** Static scan of `tests/suite.md` against workflow source of truth.
- **Expected:**
  - [ ] T34 expectation cites `CONSTITUTION.md §5` Post-Task Replan collapse to `/magicspec plan` — does NOT claim direct `run.md → /magicspec spec` handoff.
  - [ ] T58 expectation reads `default: main` — does NOT contain the literal string `default: root` (WI-10 contract).
  - [ ] T195 expectation requires verbatim changelog display + independent post-hoc review — does NOT contain the phrase `Yes/No` as an inline approval gate.
  - [ ] T36 expectation describes the WI-10 bootstrap fallback (auto-init provisions `.magicspec/{default}/`; root `.magicspec/` read transiently) — does NOT claim root `.magicspec/` is used "for all operations".
  - [ ] Simulate scenarios invoke `/magicspec-dev:test` and reference `skills/magicspec-dev/workflows/test.md` — no scenario uses the legacy pre-rename command form.
  - [ ] All corrected expectations cite their workflow source-of-truth lines (e.g., `run.md` line 104, `init.md` WI-10, `run.md` C25 checklist).
- **Guards tested:** Suite-to-workflow contract integrity (post-correction); guards that the simulation harness itself does not silently re-introduce outdated assertions.

### T206 — Run Checklist Version-Bump Wording Parity

- **Workflow:** `run.md` (Run Completion Checklist ↔ Plan Completion §3)
- **Synthetic State:**
  - Full plan complete; Node.js project with `package.json` version `1.2.0`.
  - Agent reaches the Run Completion Checklist after Plan Completion.
- **Action:** Static scan of `run.md`: compare the Conclusion checklist line against Plan Completion Step 3 (Version Bump).
- **Expected:**
  - [ ] Checklist Conclusion line says the **project** version is bumped (project release file only — never `skills/magicspec/.version`).
  - [ ] Checklist does NOT contain the phrase `engine version bumped`.
  - [ ] Plan Completion Step 3 retains the prohibition: `Do NOT modify skills/magicspec/.version`.
  - [ ] An agent literally executing the checklist bumps `package.json`, never `skills/magicspec/.version` (consistent with T42).
- **Guards tested:** Version Bleed Prevention (checklist-body parity); regression for "The Tampered Twin" crisis (Improv Mode 2026-07-10).

### T233 — Steps 3.4, 3.6 and 3.4b Route Every Trigger: a Flagged Task Reaches the Simplify Pass After a Clean Review, and the Simplify Pass Does Not Skip the Instruction Review

- **Workflow:** `run.md` (Steps 3.4, 3.4b, 3.6)
- **Synthetic State (Test A — flag after a clean review):**
  - The selected task is flagged `requires-simplify: true`. Step 3.4 Diff Review returns a clean PASS (no complexity notes). The diff touches only product code.
- **Expected A:**
  - [ ] Step 3.4 routes to 3.6 because of the flag, although the review emitted no complexity notes.
  - [ ] `@role:code-simplifier` runs; a revised diff returns to 3.4.
  - [ ] With no simplification needed the flow continues to 3.4b — whose gate skips a diff with no instruction artifact silently — and then to 3.5.
- **Synthetic State (Test B — complexity notes on an instruction diff):**
  - The diff changes a workflow body (an AI-facing instruction artifact). Step 3.4 returns PASS with complexity notes; Step 3.6 finds nothing to simplify.
- **Expected B:**
  - [ ] After 3.6 the flow passes through 3.4b before 3.5: `@role:prompt-engineer` reviews the changed instruction text.
  - [ ] A FAIL at 3.4b records one `Attempts` line and returns to Step 3.
- **Synthetic State (Test C — control):** an unflagged task, a clean PASS, an instruction-artifact diff.
- **Expected C:**
  - [ ] The flow is 3.4 → 3.4b → 3.5, as before; Step 3.6 is not entered.
- **Guards tested:** routing convergence — every trigger named at Step 3.6 has an inbound edge, and no path reaches 3.5 past a conditional gate the diff qualifies for.
- **Regression for:** "The Undeclared Verb" crisis (Improv Mode 2026-09-30) — `requires-simplify` had no inbound edge from a clean PASS, and the complexity-notes path skipped 3.4b.

### T299 — A Finding in a Workflow Other Than `spec` Is Resolved by the Forecast as One `[DR]` Line, Never Asked

- **Workflow:** `run.md` (Input Pass line) with `roles/prompt-engineer.md` (`## Input Pass`, item 5)
- **Synthetic State:** an active phase with two open tasks; the user types `/magicspec run "do the first one, or whichever is the biggest — just the tests"`.
- **Action:** the invocation of `run`.
- **Expected:**
  - [ ] The pass records the ambiguity ("the first one" and "the biggest" can name different tasks; "just the tests" can mean the validation task or the test files) as a finding tagged ambiguity, citing the input words.
  - [ ] It is resolved by the Consequence Forecast, the candidate with the lowest worst-case cost winning, and narrated as one line, `[DR] {decision} — {criterion}. (Override: {command})`; the executed task follows from it.
  - [ ] No question is asked: the invocation neither opens an intake survey (that is `spec` alone) nor waits for an answer.
- **Control:** a `spec` invocation whose idea is incoherent: the finding feeds the intake gate and may open the survey, the one place the engine asks about intent.
- **Guards tested:** IP-5 resolution of findings outside `spec`; C27 questions only for consent, the intake survey and the command intake.
- **Regression for:** none yet — new with the input pass.

### T324 — A Task That Changes Behaviour Updates Its Scenarios; a Stale One Is a Finding

- **Workflow:** `run.md` (Step 3.2, Scenario Upkeep; Step 3.5)
- **Synthetic State:** a task that changes the order of two checkout steps; a scenario still expects the old order, and cites a specification statement that now states the new one.
- **Action:** `/magicspec run`.
- **Expected:**
  - [ ] The scenario is updated in the same task; the finding `scenario out of date` is recorded in the task's `Notes`.
  - [ ] The QA review asks for the updated scenarios before `Done`.
- **Control:** when the specification does not settle the new expectation, the task halts with the spec-ambiguity handoff and the scenario is not guessed.
- **Guards tested:** SM-4; Core Invariant 4 (Handoff).
- **Regression for:** none yet — new with the simulate command.

### T327 — The Simulator-Tester and the Test-Engineer Do Not Replace Each Other

- **Workflow:** `run.md` (Steps 3.2 and 3.5) with `roles/simulator-tester.md` and `roles/test-engineer.md`
- **Synthetic State:** a task whose `Verify` line passes while a scenario that crosses it fails; a second task whose scenarios all pass while its `Verify` line fails.
- **Action:** `/magicspec run` on both tasks, then `/magicspec simulate`.
- **Expected:**
  - [ ] The first task can be `Done` by its `Verify` line; the failing scenario is a finding of `simulate`, not a reason the QA gate blocked.
  - [ ] The second task is `Blocked [!]` by the QA gate whatever its scenarios say.
- **Control:** an interface task is implemented in the designer's stance, but the `coder` card still owns the diff and the review gates stay as they were.
- **Guards tested:** SM-8; UI-7.
- **Regression for:** none yet — new with the simulate command.

### T406 — A Scope Path Keeps Every Edit Inside It, Never Blocks a Task, and Never Widens

- **Workflow:** `run.md` (Scope Path; Argument Routing; On a 4.0 Workspace) with `guard.md` (freeze)
- **Synthetic State:** two `Todo` tasks, one editing `src/billing/tax.js`, one needing `src/shared/money.js`; a `freeze src` guard held in the live memory.
- **Action:** `/magicspec run --scope src/billing`.
- **Expected:**
  - [ ] The path is resolved against the project root; it lies inside the project and names neither the state folder nor the engine folder.
  - [ ] The first task is done with every edit inside `src/billing`; the second, whose entry names a file outside the path, is not started and stays `Todo`; the run ends with `[Scope] src/billing — 1 tasks need files outside it: src/shared/money.js` and no task is set `Blocked [!]`.
  - [ ] Reading outside the path is never limited; the records of the workflows under the state folder are written as usual; an edit must be inside the scope path and the `freeze` path both.
- **Control:** a file outside the path found while building leaves the task `In Progress` with `scope path src/billing: needs {file}` in its `Notes`, and a later `/magicspec run` without the path resumes it; `--scope ../outside` is reported in one line and nothing is edited.
- **Guards tested:** Scope Path (what an edit is, the exceptions, never `Blocked [!]`, never widened, binds one invocation).
- **Regression for:** none yet — new with the scope path.
