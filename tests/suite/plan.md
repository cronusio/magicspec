# Workflow Test Suite — plan

Cases of the area `plan` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T66 — Plan Primary Intent Propagation (Cold Start Memory)

- **Workflow:** `plan.md` -> `init.md` (Intent Preservation, Stable-Spec Requirement)
- **Synthetic State:**
  - `.magicspec/` missing.
  - Projects has code.
- **Action:** User prompts: "Plan feature X" (starting `/magicspec plan`).
- **Expected:**
  - [ ] `plan.md` triggers `init.md`; the original intent is memoized before the delegation and the run resumes with "Resuming: 'Plan feature X'" (Core Invariant 3).
  - [ ] The registry is empty after init: Pre-flight reports `Stable specs (0 specs found)` and HALTs (Stable-Spec Requirement) instead of planning an empty registry.
  - [ ] The project has code, so the single recommendation is `/magicspec analyze first-time` (the `init.md` Step 4 indicators), not `/magicspec spec`.
  - [ ] **Crucial**: the HALT report restates the request "Plan feature X", so the intent is NOT lost across the HALT.
- **Guards tested:** Context Continuity, Intent Preservation, Stable-Spec Requirement (T242).

### T69 — Cross-Workspace Name Collision (Source of Truth Guard)

- **Workflow:** `plan.md` / `spec.md`
- **Synthetic State:**
  - `.magicspec/workspace.json`: `default: engine`, secondary: `app`.
  - `.magicspec/engine/specifications/core.md` (Version: 2.0.0, Stable).
  - `.magicspec/app/specifications/core.md` (Version: 1.5.0, Stable) — stale copy.
  - Active workspace: `app`.
- **Action:** User runs `/magicspec plan` in `app`.
- **Expected:**
  - [ ] Agent identifies name collision across workspaces.
  - [ ] **Parity Guard** triggers: Version mismatch detected (2.0.0 vs 1.5.0).
  - [ ] **HALT**: Agent warns about "Source of Truth Drift".
  - [ ] One recommended path, no option menu: run `/magicspec spec` in `engine` (higher version) to reconcile, then re-run `/magicspec plan` (same state as T86).
- **Guards tested:** Cross-Workspace Parity Guard.

### T71 — Quarantine Deadlock (Stabilization Exception)

- **Workflow:** `plan.md` (the decision: Step 6 C12.1 Stabilization Exception, the `[Stabilize]` marker) and `task.md` (its application: Step 4 Stabilizing Tasks, Step 6 C12.1)
- **Synthetic State:**
  - Parent `core-l1.md` (RFC).
  - Child `core-l2.md` (RFC, Quarantined by C12).
  - All tasks for `core-l2.md` are in Backlog/Blocked.
- **Action A:** the user types `/magicspec plan "stabilize core-l2.md — fix the implementation mismatches with its parent"`, then `/magicspec task`.
- **Expected A:**
  - [ ] The directive explicitly asks to stabilize `core-l2.md`, so the plan marks it `[Stabilize]` and every task that targets it carries `stabilizes: core-l2.md` (`task.md` Step 4, from the plan's `[Stabilize]` marker).
  - [ ] **C12.1** applies to the flagged tasks only, and only for the spec the flag names: they are pulled into Phase 1 despite the non-Stable parent.
  - [ ] The flag is the trigger — not a task title and not the agent's reading of intent (C13).
- **Action B:** the user writes "add pagination to core-l2.md" (a new feature on the quarantined spec), then runs `/magicspec plan` and `/magicspec task`.
- **Expected B:**
  - [ ] The plan carries no `[Stabilize]` marker for the spec, so its tasks carry no `stabilizes:` flag and stay quarantined (Backlog, `Blocked [!]` with the C12 reason); nothing is pulled in on the strength of a plausible-sounding title and no question is asked.
- **Guards tested:** C12.1 data trigger (C13), Context-Aware Planning. Planning side of an update only — the `run.md` guards that must let a flagged task through are T248, and the Guided Planning Filter's admission of a spec named by a quoted directive is T249.

### T85 — Intent Preservation Through Cold-Start Delegation Chain

- **Workflow:** `plan.md` → `init.md` (Intent Preservation, Stable-Spec Requirement)
- **Synthetic State:**
  - `.magicspec/` missing
  - Project has existing source code
- **Action:** User says "Plan the payment gateway feature" (starting `/magicspec plan`)
- **Expected:**
  - [ ] `plan.md` detects missing `.magicspec/` → memos intent: "Plan the payment gateway feature"
  - [ ] Delegates to `init.md` → `.magicspec/` created
  - [ ] After the delegation resolves: agent resumes explicitly: "Resuming: 'Plan the payment gateway feature'"
  - [ ] Pre-flight finds no registered spec (`Stable specs (0 specs found)`) → HALT with one recommendation: `/magicspec analyze first-time` (existing codebase)
  - [ ] The HALT report restates the original request, so the intent is NOT lost
- **Guards tested:** Intent Preservation (RE-T66), Stable-Spec Requirement (T242), cross-workflow context continuity

### T86 — Cross-Workspace Name Collision Parity Guard

- **Workflow:** `plan.md` (Pre-flight — Cross-Workspace Parity)
- **Synthetic State:**
  - `workspace.json`: `default: engine`, secondary workspace: `app`
  - `.magicspec/engine/specifications/core.md` Version: 2.0.0 (Stable)
  - `.magicspec/app/specifications/core.md` Version: 1.5.0 (Stable) — stale copy
  - Active workspace: `app`
- **Action:** User runs `/magicspec plan` in `app` workspace
- **Expected:**
  - [ ] Pre-flight reads `workspace.json` → detects >1 workspace
  - [ ] Agent scans both workspaces for identically-named spec files
  - [ ] `core.md` found in both: `engine` v2.0.0, `app` v1.5.0 → version mismatch
  - [ ] **Cross-Workspace Parity Guard → HALT**
  - [ ] Report: "Source of Truth Drift: `core.md` exists in `engine` (v2.0.0) and `app` (v1.5.0). Run `/magicspec spec` in `engine` (higher version) to reconcile, then re-run `/magicspec plan`."
  - [ ] One recommended path — no option menu
  - [ ] No plan generated until user resolves
- **Guards tested:** Cross-Workspace Parity Guard (RE-T69), multi-workspace collision detection, HALT before planning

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

### T169 — Pre-Planning Stabilization: Non-Standard Layer MVC

- **Workflow:** `plan.md` (Step 2, Pre-Planning Stabilization) + `spec.md` (MVC definition)
- **Synthetic State:**
  - `benchmark-spec.md` (Layer: test, Draft, has Overview + `## 1. Benchmark Categories` with content).
- **Expected:**
  - [ ] Spec promoted to Stable — non-standard layer MVC satisfied (Overview + one numbered section).
  - [ ] No error about missing `Core Invariants` or `Invariant Compliance`.
- **Guards tested:** MVC (non-standard layer handling).

### T323 — Planning Lists the Scenarios a Phase Writes and Decomposition Writes Them

- **Workflow:** `plan.md` (Step 5, Scenario list), `task.md` (Step 4) with `roles/planner.md` (step 7)
- **Synthetic State:** a phase that adds a checkout flow; a second phase that only renames an internal module.
- **Action A:** `/magicspec plan`.
- **Expected A:**
  - [ ] The checkout phase's entry carries `- Scenarios: {area} — {titles}` written with `@role:simulator-tester`; the rename phase lists none and records no finding.
  - [ ] A checkout phase without the list is a planning finding resolved before the plan is written.
- **Action B:** `/magicspec task`.
- **Expected B:**
  - [ ] The checkout track's validation task writes the listed scenarios and names the scenario file in its `Verify` line; the rename phase gets no scenario task.
- **Control:** a phase with user-facing behaviour whose plan entry lists no scenario is a decomposition finding that goes back to `plan` (Findings Go Back), and the other phases are still decomposed.
- **Guards tested:** SM-3; PL-1; PL-8.
- **Regression for:** none yet — new with the simulate command.

### T328 — Finalization Names the Workflow in the Printed Form on Both Outcomes

- **Workflow:** `plan.md` and `rule.md` (Finalization Protocol) with `scripts/finalize.js`
- **Synthetic State:** a workspace with no change since the last snapshot; then one with a changed constitution.
- **Action A:** `/magicspec plan`, whose finalization finds nothing significant.
- **Expected A:**
  - [ ] The skip line reads `No significant changes detected for /magicspec plan on workspace '{workspace}'`; the retired dotted name `magic.plan` appears nowhere in the output.
- **Action B:** `/magicspec rule`, whose finalization counts the constitution change.
- **Expected B:**
  - [ ] The result table's workflow row reads `/magicspec rule`, never `magic.rule`.
- **Control:** the whitelist keys the script matches internally keep their form; only the text the user reads changes.
- **Guards tested:** CS-2 (one command, one printed form).
- **Regression for:** the finalization output named the command by the pre-3.0 dotted form.
