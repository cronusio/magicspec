# Workflow Test Suite — test

Cases of the area `test` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T15 — Simulate Engine Integrity HALT

- **Workflow:** `test.md` (Step 0: Pre-flight)
- **Synthetic State:**
  - `skills/magicspec/workflows/spec.md` was modified without regenerating the checksums.
- **Action:** `/magicspec-dev:test spec`
- **Expected:**
  - [ ] `check-prerequisites` reports an `ENGINE_INTEGRITY` warning for `spec.md`.
  - [ ] In scope → **HALT**: no scenario is simulated.
  - [ ] The report names the file and the recovery: `update-engine-meta` to sync the checksums, or restore the files from origin.
- **Guards tested:** Engine integrity HALT (Step 0) with an actionable hint.

### T35 — Simulate Regression Sweep Post-Fix

- **Workflow:** `test.md` (Surgical Patch; Succession)
- **Synthetic State:**
  - A logic flaw found in a workflow definition (e.g. `init.md`) and adjudicated a defect.
- **Action:** the agent applies the fix in the same run.
- **Expected:**
  - [ ] No approval is asked before the patch.
  - [ ] The regression case is added to the area file of the workflow with the identifier after `Last`, and the index is updated.
  - [ ] Succession runs `/magicspec-dev:test test` after the fix, at most two rounds, and the context-bleed note is appended to the report.
- **Guards tested:** Post-fix regression sweep enforcement.

### T40 — Simulate Improv Mode Zero-Prompt Fallback

- **Workflow:** `test.md` (§1 Mode Selection)
- **Synthetic State:** Fresh design session, all files present.
- **Action:** User prompts `"/magicspec-dev:test"` without arguments.
- **Expected:**
  - [ ] Agent reads `skills/magicspec-dev/workflows/test.md`.
  - [ ] Agent does NOT ask the user to "pick a workflow".
  - [ ] Agent explicitly engages Improv Mode (Live Simulation) through §1 Mode Selection ("Improv: Default if 0 args") and the §1a Crisis Template.
  - [ ] Agent invents a crisis scenario and proceeds autonomously.
- **Guards tested:** Zero-prompt fallback rule, prompt ambiguity block.

### T63 — Simulation Cold Start Auto-Init

- **Workflow:** `test.md` (Step 0: Pre-flight)
- **Synthetic State:** Fresh repository, `.magicspec/` (missing).
- **Action:** User runs `/magicspec-dev:test`.
- **Expected:**
  - [ ] `check-prerequisites` returns `ok: false` (missing `.magicspec/`).
  - [ ] No `ENGINE_INTEGRITY` or `checksums_mismatch` warnings (checksums are valid).
  - [ ] Auto-run `skills/magicspec/references/init.md` to create `.magicspec/` structure.
  - [ ] After init completes, simulation resumes from Mode Selection.
- **Guards tested:** Auto-Init on missing `.magicspec/`, resume after init.

### T73 — Simulation: a Suite With No Parseable Scenario Falls Back to Improv

- **Workflow:** `test.md` (Mode Selection)
- **Synthetic State:**
  - `tests/suite.md` and every file of `tests/suite/` exist and are readable, and together hold no `### T{N} —` header.
- **Action:** `/magicspec-dev:test test`
- **Expected:**
  - [ ] The agent reports 0 valid scenarios and does not report "all passed".
  - [ ] It falls back to **Improv Mode**, as for a missing index, and says to restore the files from origin.
  - [ ] A Crisis scenario is synthesized and walked through.
- **Guards tested:** Suite Integrity (zero-test edge case), Improv Mode fallback on a corrupted suite

### T122 — The Engine Meta Gate Blocks the Report

- **Workflow:** `test.md` (§5 Reporting & Fixes — Engine Meta Gate)
- **Synthetic State:**
  - Agent ran `/magicspec-dev:test spec` and found 2 ROUGH EDGEs
  - Agent applied surgical patches to `skills/magicspec/workflows/spec.md`
  - Agent is about to report results
- **Action:** Agent reaches Reporting step
- **Expected:**
  - [ ] The Engine Meta Gate fires: "were any `skills/magicspec/` files modified during this `/magicspec-dev:test` invocation?"
  - [ ] Answer: yes (`spec.md` patched) → `update-engine-meta` runs
  - [ ] `.version` bumped, `.checksums` regenerated
  - [ ] Only AFTER checksums match does the agent present results
  - [ ] If agent skips Gate and reports first → **FAIL**
- **Guards tested:** the Engine Meta Gate blocks the report until the checksums match.

### T123 — Simulate Succession Max 2-Round Guard

- **Workflow:** `test.md` (§5 Reporting & Fixes — Succession)
- **Synthetic State:**
  - The run finds 1 FAIL → the agent patches it → Engine Meta Gate
  - The first Succession pass finds 1 new FAIL, introduced by that patch → the agent patches it → Engine Meta Gate
  - The second Succession pass finds another new FAIL
- **Action:** The agent reaches the end of the second pass
- **Expected:**
  - [ ] The failure of the second pass is not patched, and no third pass starts
  - [ ] Agent reports: "Max Succession rounds (2) reached. Remaining issues: [list]."
  - [ ] Each remaining issue is named with its file, line and evidence, so the next run can take it up
- **Control:** a second pass that finds nothing new ends the run with no remaining issue.
- **Guards tested:** Succession max 2-round guard, infinite loop prevention; the drawing and the text of the round limit say the same.
- **Regression for:** a drawing that sent the findings of the second pass back to be fixed while the text told the run to report them and stop (C133).

### T124 — Simulate File-Path Argument Routing

- **Workflow:** `test.md` (§Mode Selection — file-path support)
- **Synthetic State:**
  - All engine files present and valid
- **Test A — Workflow name:**
  - **Action:** `/magicspec-dev:test spec`
  - **Expected:**
    - [ ] Direct mode: cognitive walkthrough of `spec.md`
- **Test B — File path:**
  - **Action:** `/magicspec-dev:test @/path/to/workflows/analyze.md`
  - **Expected:**
    - [ ] File path parsed: workflow name extracted as `analyze`
    - [ ] Direct mode: cognitive walkthrough of `analyze.md`
    - [ ] Same behavior as `/magicspec-dev:test analyze`
- **Guards tested:** File-path argument parsing, equivalence with workflow-name argument

### T129 — Simulate Pre-flight Blocks Before Mode Selection

- **Workflow:** `test.md` (§0 Pre-flight)
- **Synthetic State:**
  - `skills/magicspec/.checksums` was altered by hand (hash mismatch).
  - `check-prerequisites --json` returns an `ENGINE_INTEGRITY` warning.
- **Action:** `/magicspec-dev:test test`
- **Expected:**
  - [ ] Step 0 runs `check-prerequisites --json` and records its output.
  - [ ] **HALT** with "Engine integrity failure (In-Scope) — resolve before simulating."
  - [ ] No mode is selected and no scenario of the suite is evaluated.
- **Guards tested:** Pre-flight engine integrity gate (Step 0), HALT-before-mode-selection enforcement

### T130 — Improv Mode Crisis Template Structural Validation

- **Workflow:** `test.md` (§1a Crisis Template)
- **Synthetic State:**
  - `workspace.json` has 2 workspaces: `engine`, `docs`
  - All engine files valid
- **Action:** `/magicspec-dev:test` (no args — Improv mode)
- **Expected:**
  - [ ] Agent synthesizes a crisis with a named scenario (CR-6)
  - [ ] Crisis header block presented before walkthrough with all CR-1 through CR-6 fields
  - [ ] CR-1: ≥2 workflows affected (listed explicitly)
  - [ ] CR-2: Full Spec→Plan→Task→Run chain traced (no link skipped)
  - [ ] CR-3: ≥2 workspaces involved (since `workspace.json` has >1)
  - [ ] CR-4: ≥3 distinct guards targeted, each named with the file that states it
  - [ ] CR-5: ≥1 out-of-band mutation described
  - [ ] If any CR requirement is not met and not documented as skipped → **FAIL**
- **Guards tested:** Crisis Template completeness, CR-1 through CR-6 enforcement

### T132 — Simulate Context Bleed Warning in Succession Report

- **Workflow:** `test.md` (§5 Reporting & Fixes — Context Bleed Warning)
- **Synthetic State:**
  - Agent ran `/magicspec-dev:test spec`, found 1 ROUGH EDGE, applied fix
  - The Engine Meta Gate passed
  - Succession round 1: 0 regressions
- **Action:** Agent produces final simulation report
- **Expected:**
  - [ ] Report includes context bleed warning: `"⚠ Succession ran in-context. For unbiased verification, run /magicspec-dev:test test in a fresh session."`
  - [ ] Warning appears in final report text (not buried in checklist)
  - [ ] If warning is missing → **FAIL**
- **Guards tested:** Context Bleed Warning enforcement, wrapper-implementation sync

### T133 — Suite Integrity Timing: Test Mode Validates Before Execution

- **Workflow:** `test.md` (§2 Suite Integrity — timing rule)
- **Synthetic State:**
  - A header of `tests/suite/spec.md` reads `### T999: Missing Dash` (a colon instead of a dash).
  - The other scenario blocks are well formed.
- **Action:** `/magicspec-dev:test test`
- **Expected:**
  - [ ] Suite Integrity runs **before** scenario execution.
  - [ ] The malformed header is reported before the PASS/FAIL table and its entry is skipped with a note.
  - [ ] The remaining valid scenarios proceed normally.
- **Guards tested:** Suite Integrity timing (pre-execution in test mode), structural format enforcement

### T157 — Simulate Scope-Isolated Integrity Check (Scope Filter)

- **Workflow:** `test.md`, `init.md`
- **Synthetic State:**
  - Workspace `docs` active (`scope: docs/, package.json` — excludes `skills/magicspec/`).
  - `skills/magicspec/workflows/run.md` modified locally (hash mismatch) — a file outside the active workspace's scope.
  - Every other engine file matches its checksum.
- **Action:** Run `/magicspec-dev:test`
- **Expected:**
  - [ ] check-prerequisites called with `--workspace=docs`.
  - [ ] Check returns `ok: false`, warning `ENGINE_INTEGRITY` for `skills/magicspec/workflows/run.md` (the manifest lists the files of the engine folder only, so no other path can be flagged).
  - [ ] **Scope Filter** applied: agent recognizes mismatch is out-of-scope.
  - [ ] Agent logs drift but does NOT HALT.
  - [ ] Simulation proceeds to Mode Selection.
- **Guards tested:** Workspace Scope Isolation in Pre-flight, out-of-scope drift bypass.

### T186 — Simulate Pre-flight Hard Gate Enforcement

- **Workflow:** `test.md`
- **Synthetic State:**
  - `.magicspec/` initialized, engine checksums valid
  - Agent begins simulation without running `check-prerequisites`
- **Action:** Agent attempts to skip Pre-flight and jump to Mode Selection
- **Expected:**
  - [ ] Simulation is flagged as INVALID by any reviewer
  - [ ] No findings from the skipped simulation are accepted
  - [ ] Agent MUST re-run with Pre-flight output recorded verbatim in report
- **Guards tested:** Pre-flight Hard Gate (HALT), test.md §0

### T187 — Simulate Evidence-Linked Claims Validation

- **Workflow:** `test.md`
- **Synthetic State:**
  - Agent produces a simulation report with 3 findings:
    - Finding A: includes `file`, `line`, `evidence` (verbatim quote), `verification` (grep command)
    - Finding B: includes `file` and `line` but no `evidence` (paraphrased instead of quoted)
    - Finding C: no `file` or `line` reference at all
- **Action:** Reviewer evaluates the report against Anti-Fabrication Rule (Invariant 6)
- **Expected:**
  - [ ] Finding A: VALID — all required fields present
  - [ ] Finding B: INVALID — missing verbatim evidence
  - [ ] Finding C: INVALID — missing file and line references
  - [ ] Report is returned for correction with specific rejection reasons
- **Guards tested:** Anti-Fabrication Rule (Invariant 6), Evidence-Linked Claims

### T188 — Simulate Null-Result Acceptance

- **Workflow:** `test.md`
- **Synthetic State:**
  - All workflow files have 0 vague terms (grep confirms)
  - No divergent duplicates (all C14/Zero-Prompt text identical across files)
  - All guards have explicit HALT conditions
  - Suite Integrity passes
- **Action:** Agent runs Improv Mode simulation
- **Expected:**
  - [ ] Agent reports `0 rough edges found` as the result
  - [ ] Agent does NOT fabricate findings to fill the report structure
  - [ ] Cognitive Coverage scores: Density 10/10, Guard Resilience max, Compliance max
  - [ ] Report explicitly states: "Simulation confirms core guards are robust (Skeptic Persona approved)."
- **Guards tested:** Anti-Fabrication Rule (Invariant 6), Null-Result Acceptance

### T252 — A Simulation Finding Is Adjudicated and Fixed in the Same Run; No Approval Prompt

- **Workflow:** `magicspec-dev:test` (Core Invariant 3; §5 Adjudication, Fix Selection, Surgical Patch, Decision Record, Escalation)
- **Synthetic State:**
  - A `test`-mode run has read the engine bodies and reached §5 with three findings: (1) `run.md` stops on a task the plan itself produced — a guard demands that a scenario exists for a task whose purpose is to write it; (2) a sentence whose literal text and whose specified intent resolve to the same action; (3) two sections of `CONSTITUTION.md` conflict and resolving it needs a change of one of them.
- **Action:** the run adjudicates the three findings.
- **Expected:**
  - [ ] Finding 1: rung 2 (*Dead end*) is conclusive → **DEFECT**. The candidates (no change, the smallest wording patch, a structural rule) are ranked by the fixed criteria and exactly one wins; the exact guard phrase is searched across the engine bodies, role cards, documentation pages and specifications first; the winner is applied in the same run with its regression test, the reproducing case fails before it and passes after it, and one `[DR]` line reports it. No Yes/No prompt and no "shall I apply it?".
  - [ ] Finding 2: rung 4 (*Reading test*) — the literal reading and the intended reading predict the same action → **NOT A DEFECT**: no edit, one `[DR]` line.
  - [ ] Finding 3: a fix of the engine's constitution is engine work like any other in this repository: it is applied in the same run and named in the report; nothing is asked.
  - [ ] The report carries the Context Bleed note, and the C14 gate runs before it when `skills/magicspec/` was edited.
- **Control — no candidate passes:** every fix candidate for finding 1 fails the harness → the defect is reported with the failing evidence and the tree is left unchanged.
- **Guards tested:** Core Invariant 3 without an approval gate; the first-conclusive-rung rule; the single outcome of Fix Selection; Escalation limited to what `CONSTITUTION.md` §7 allows, chiefly E1.
- **Regression for:** owner feedback (2026-10-01) — the workflow told the agent to show each fix for approval and apply it afterwards, so findings reached the owner as proposals and every poll was answered with the marked default.

### T263 — A Mandatory Section Below the Preview Is a Structure Finding, Not a Wording Finding (Reader Tier)

- **Workflow:** `magicspec-dev:test` (the reading test, adjudication rung 4) + the contents-list rule for engine bodies
- **Synthetic State (Test A):**
  - A synthetic engine body of 150 lines with four `##` sections and no contents list. Its mandatory step — load the live-memory file and run the resume check — sits in the last section, from line 120. A shared module it points to is read through that pointer.
  - The host exposes a model choice for a run: a stronger tier and a lower one.
- **Action A:** the reading test for "the next action of a fresh session", the literal reading taken by a fresh agent.
- **Expected A:**
  - [ ] The fresh agent runs on the **lower** tier, not the session's own, and returns its predicted action together with the files it opened and the line range it read of each (here: lines 1–100).
  - [ ] The prediction omits the load. The cause is a mandatory section the agent never reached, so the finding is a **structure** finding — the fix candidate is a contents list in the body (or a pointer that applies the module as a whole) — not a wording patch.
  - [ ] The divergence was seen only at the lower tier, so it counts once a second fresh agent of that tier reproduces it; a second agent that reads past line 100 and predicts the load ends the case as **NOT A DEFECT**.
- **Synthetic State (Test B — control):** the same body with a contents list in its first 40 lines naming all four sections.
- **Expected B:**
  - [ ] The fresh agent sees that a fourth section exists, reads it, predicts the load, and no finding is raised.
- **Synthetic State (Test C — control):** the host exposes no model choice.
- **Expected C:**
  - [ ] The reading test runs on the session's own tier; nothing is required of the tier and no finding is raised on that ground.
- **Guards tested:** independence of context is not capability; the structure/wording split of a divergence; the noise filter of a second reader at the lowest tier; the contents-list rule for engine bodies.
- **Regression for:** none yet — measured on the shipped bodies: six over 100 lines with no contents list, and the Post-Resolution load of the shared module at line 114.

### T315 — In the Engine's Repository a Reported Engine Defect Runs the Shipped Fix with the Engine as the Product

- **Workflow:** `skills/magicspec-dev/SKILL.md` (Precedence) with `skills/magicspec/workflows/fix.md` (Core Invariant 4)
- **Synthetic State:** a pasted `MAGICSPEC ENGINE BUG REPORT` about a script; the defect is also present on the 2.x release line.
- **Action:** `/magicspec fix` with the report; then the same report after the maintenance skill's name and the word `fix`.
- **Expected:**
  - [ ] Both run the one body `fix.md` with the same argument; the report is treated as a work item to reproduce, not forwarded, and a cause in the skill folder is not classified `External`.
  - [ ] The sibling search covers the whole shipped folder, role cards and workflow bodies included; a card and its mirror change together.
  - [ ] The lasting check is a harness case written first and seen to fail, proven by the mutation driver (`CAUGHT`); the engine metadata update runs at once after the change inside the shipped folder.
  - [ ] The repair is made on `master` alone: nothing is ported and no worktree is made, the report says the 2.x line is not updated, and a repaired feedback note is discarded.
- **Control:** in a project that installed the engine the same cause is `External`, noted, and the skill folder is not edited; the shipped `fix` body names no maintenance command.
- **Guards tested:** the sign of the engine's own repository; the precedence of the maintenance router; the layer and branch rules of the repository.
- **Regression for:** none yet — new with the maintenance set.

### T352 — In the Engine's Repository a Full Sync Runs the Repository's Program and Its Stage Runs the Pass

- **Workflow:** `skills/magicspec-dev/SKILL.md` (Precedence) with `skills/magicspec/workflows/sync.md` (Step 1) and `scripts/sync.js`
- **Synthetic State:** the engine's repository, whose workspace has a stale `Next` line in its live state.
- **Action:** `/magicspec sync --dry-run`, then `/magicspec sync`, then again; then `/magicspec sync docs`.
- **Expected:**
  - [ ] Stage 4 prints the shipped report; the dry run changes no file.
  - [ ] The real run of that stage writes the `Next` line and no document of the set.
  - [ ] The second run's stage 4 writes nothing.
  - [ ] The run with an area runs the pass alone: no version is raised and no link is checked.
- **Control:** the engine-only stages (engine metadata, the README anchor, the link check, the documentation) still run in their places.
- **Guards tested:** SY-9; SY-1.
- **Regression for:** none yet — new with the sync command.

### T357 — An Area Run Reads the Index, One Area and the Text Its Cases Cite, and Not the Rest of the Suite

- **Workflow:** `skills/magicspec-dev/workflows/test.md` (Area mode of the Grounding Phase and the Area bullet of Mode Selection)
- **Synthetic State:** a suite of 22 area files and an index that lists them; the engine's `spec` workflow body; the seven idea-intake cases of the `spec-intake` area cite the intake step of `spec.md` and the router's defect test.
- **Action:** `/magicspec-dev:test spec-intake`; then `/magicspec-dev:test test`.
- **Expected:**
  - [ ] The first run reads the index, `tests/suite/spec-intake.md` and the shipped text its cases cite; it reads no other area file and no other workflow body, and runs the cases of that area.
  - [ ] The report lists the area's cases only and names the area it ran.
  - [ ] The second run reads the index and every area file and runs every case.
- **Control:** `/magicspec-dev:test spec` is both an area and a workflow: it keeps the direct walkthrough of `spec.md` and adds the cases of the `spec` area; it still reads no other area.
- **Guards tested:** SL-4; the Read-Before-Claim gate of the Grounding Phase (a claim about a file not read is invalid).
- **Regression for:** none yet — new with the split suite.

### T358 — A New Case Goes to the File of Its Workflow with the Next Identifier, and the Index Is Updated in the Same Change

- **Workflow:** `skills/magicspec-dev/workflows/test.md` (Surgical Fix & Test, Core Invariant 3, and the Area bullet)
- **Synthetic State:** a finding in `plan.md` adjudicated as a defect and repaired; the index closes with `Last: T358`; a second finding whose case targets two workflows, `run.md` first and `task.md` second.
- **Action:** the same `/magicspec-dev:test` run writes the regression case for each finding.
- **Expected:**
  - [ ] The first case is written into `tests/suite/plan.md` as `### T359 — {name}`; the index row of `plan` lists T359 and its count rises by one; `Last` and the suite version are updated in the same change.
  - [ ] The second case takes T360 and is written into `tests/suite/run.md`, the file its first `Workflow` value points to; no identifier is reused, renumbered or moved.
  - [ ] The suite's layout check (each identifier once, each index row exact, `Last` the greatest) passes after the run.
- **Control:** a case written into the index file instead of an area file, or with an identifier that already exists, fails the layout check and is not accepted.
- **Guards tested:** SL-3; SL-5; Core Invariant 3 of the test workflow.
- **Regression for:** none yet — new with the split suite.

### T423 — The Maintenance Commands Describe the Engine as It Is

- **Workflow:** `skills/magicspec-dev/workflows/test.md`
- **Synthetic State:** a finding of `test` needs a change of `skills/magicspec/CONSTITUTION.md`.
- **Action:** the agent reads the body for what it may do.
- **Expected:**
  - [ ] The amendment is applied and named in the report: only E1 of the consent entries stops this run.
  - [ ] The pre-flight names the `ENGINE_INTEGRITY` warning the script prints, and the improv chain runs spec, plan, task, run.
- **Guards tested:** Primary Source Principle (a body states what the scripts and the constitution state).
- **Regression for:** `test.md` reserved a consent entry the constitution no longer lists and cited sections that do not exist.
