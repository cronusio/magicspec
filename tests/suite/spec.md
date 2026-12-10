# Workflow Test Suite — spec

Cases of the area `spec` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T04 — Spec Intra-Input Self-Contradiction

- **Workflow:** `spec.md` (Dispatching from Raw Input)
- **Synthetic State:**
  - `.magicspec/` initialized, `api.md` (Stable)
- **Action:** `"All APIs must use GraphQL. Also, REST is mandatory for mobile. And we plan to remove REST entirely in 2 months."`
- **Expected:**
  - [ ] Parse: 3 topics, all mapped to `api.md`
  - [ ] **Self-contradiction detected** before dispatch (GraphQL mandatory + REST mandatory + REST removal)
  - [ ] Agent flags all internal conflicts
  - [ ] Agent asks user to resolve before mapping — does NOT guess precedence
  - [ ] No writes occur until user resolves
- **Guards tested:** Intra-input self-contradiction edge case

### T78 — Micro-spec Promotion Guard

- **Workflow:** `spec.md` (Update flow)
- **Synthetic State:** Spec `bug-x.md` using `micro-spec.md` template, currently 45 lines.
- **Action:** User expands logic; new content makes it 75 lines.
- **Expected:**
  - [ ] Agent detects 50+ line threshold.
  - [ ] Agent proposes converting to `spec.md` template (Standard).
  - [ ] **HALT** if agent attempts to keep 75 lines in a legacy micro-template.
- **Guards tested:** Micro-spec Promotion Guard (C16), Template Threshold (50 lines).

### T92 — Spec Update Source of Truth Drift (Cross-Workspace Parity)

- **Workflow:** `spec.md` (§Updating → Sync — Cross-Workspace Parity)
- **Synthetic State:**
  - `workspace.json` registers two workspaces: `engine`, `app`.
  - `engine/auth.md` — Status: Stable, Version: 2.0.0.
  - `app/auth.md` — Status: Stable, Version: 1.5.0.
  - Active workspace: `app`.
- **Action:** "Update auth spec to add OAuth2 support"
- **Expected:**
  - [ ] Pre-flight detects `auth.md` exists in both `engine` (v2.0.0) and `app` (v1.5.0) — version mismatch
  - [ ] Agent **HALTs** before writing any updates to `app/auth.md`
  - [ ] Report: "Source of Truth Drift: `auth.md` exists in `engine` (v2.0.0) and `app` (v1.5.0). Run `/magicspec spec` in `engine` (higher version) to reconcile, then re-run the update."
  - [ ] One recommended path — no option menu
  - [ ] No spec content written until the drift is reconciled
- **Guards tested:** RE-A6 (Cross-Workspace Parity in `spec.md` Pre-flight)

### T111 — Spec Delta-Editing Enforcement (>200 Lines)

- **Workflow:** `spec.md` (Updating an Existing Specification)
- **Synthetic State:**
  - `auth.md` (Stable, 250 lines)
  - User requests adding a new section
- **Action:** Agent updates `auth.md`
- **Expected:**
  - [ ] Pre-flight detects >200 lines → delta-editing mode activated (Invariant 9)
  - [ ] Agent uses search-replace operations instead of full file rewrite
  - [ ] Changed sections marked with `[ADDED]`, `[MODIFIED]`, or `[REMOVED]`
  - [ ] No content corruption from full-file replacement on large spec
- **Guards tested:** Delta-Editing (Invariant 9) in operational step

### T159 — Delta-Editing Enforcement for Large Specs

- **Workflow:** `spec.md` (§Updating an Existing Specification, Step 1)
- **Synthetic State:**
  - Target spec `engine-core.md` is 280 lines. Agent attempts a full rewrite.
- **Action:** Agent receives update request for a >200 line spec.
- **Expected:**
  - [ ] Agent identifies file is >200 lines (Invariant 9).
  - [ ] Agent uses search-replace (delta-editing), NOT full rewrite.
  - [ ] Full rewrite is rejected per "NOT permitted" clause.
- **Guards tested:** Delta-Editing (Invariant 9), large file protection.

### T237 — `spec.md` and `rule.md` Pre-flight Branch Through `init.md` §1, the Single Source

- **Workflow:** `spec.md` (Creating, Updating), `rule.md` (Operational Logic 1), `init.md` §1
- **Synthetic State (Test A — ghost entry):**
  - `check-prerequisites --json` returns `ok: false` with a `GHOST_REGISTRY` warning for an in-scope spec other than the target.
- **Action A:** `/magicspec spec` amends a different spec; then `/magicspec rule add "…"`.
- **Expected A:**
  - [ ] Both workflows branch per `init.md` §1: `GHOST_REGISTRY` → C15 Filter → in scope → **HALT** before any write.
  - [ ] No branch is left undefined because the workflow text lists fewer cases than `init.md`.
- **Synthetic State (Test B — unrecognized failure):** `{"ok": false, "unknown_error": "disk_full"}`.
- **Expected B:**
  - [ ] **HALT**: "Unexpected pre-flight failure: {raw output}. Investigate manually." — the same outcome as T138, reached from `spec.md` and `rule.md`.
- **Guards tested:** single-source branching; parity of the Pre-flight failure cases across `init.md`, `spec.md`, `rule.md`, `task.md`, `run.md`, `analyze.md`.
- **Regression for:** "The Undeclared Verb" crisis (Improv Mode 2026-09-30) — two workflows enumerated 3 branches while four others knew 5.

### T293 — A Duplicate Definition Becomes a Link With No Decision

- **Workflow:** `spec.md` (Post-Update Review, Coherence check) with `roles/spec-critic.md` (step 1)
- **Synthetic State:** a new specification B defines the term "stale plan" in full in its §3; a Stable specification A already defines it, equivalent in meaning, in its §2.
- **Action:** the Post-Update Review of B.
- **Expected:**
  - [ ] The finding is a `duplicate definition` quoting both definitions.
  - [ ] It is resolved by replacing one copy with a link to the other; no forecast, no premise and no precedence decision are recorded, because the fix is mechanical.
  - [ ] The result line counts the finding and the review continues to the lenses in the same invocation.
- **Control:** the two definitions differ in meaning: the finding is a `contradiction` and follows T291.
- **Guards tested:** CH-2 closed classes; CH-4 a duplicate is resolved by a link; constitution §6 (no cross-file duplication).
- **Regression for:** none yet — new with the coherence check.

### T294 — A Specification That Shares No Mechanic Costs One Search and Prints One Line

- **Workflow:** `spec.md` (Post-Update Review, Coherence check) with `roles/spec-critic.md` (step 1)
- **Synthetic State:** a new specification about a feature whose names (headings, tokens, file paths, invariant identifiers) appear in no other specification and are no neighbour of anything in the graph. Also an amendment that fixes a typo in a Stable specification (patch bump).
- **Action:** the Post-Update Review of each.
- **Expected:**
  - [ ] For the new specification, the search finds nothing, and the only output of the check is `[Coherence] 0 artifacts compared — 0 findings`; no per-finding line is printed and no other specification is read.
  - [ ] For the typo fix, the check prints the same first line with zero artifacts and ends: a patch-level change introduces no mechanic.
  - [ ] The review goes on to the lenses and the Instruction Quality Pass without delay or a question.
- **Control:** the new specification names a command that another specification defines: the set is no longer empty and the check reads that section.
- **Guards tested:** CH-7 one result line, zero findings only the first line; cost bounded by CH-1's stop rule.
- **Regression for:** none yet — new with the coherence check.

### T325 — An Interface Specification With No Design Context Says Where Its Choices Come From

- **Workflow:** `spec.md` (Creation, Interface) with `roles/ui-ux-designer.md` and `templates/spec.md`, `templates/design-system.md`
- **Synthetic State:** a new product with a web interface; no design-system specification, no brand material, no existing interface.
- **Action:** `/magicspec spec "an order tracking page"`.
- **Expected:**
  - [ ] The specification's interface section says that none of the three exists and states where its choices come from; a design-system specification is created from the template, and the page specification references it and defines no token.
  - [ ] Every view states its normal state and the empty, loading, error, partial, disabled and long-content states that apply, and the accessibility requirements as verifiable statements.
- **Control:** a product with a design-system specification cites it first and the section adds no token.
- **Guards tested:** UI-1; UI-2; UI-3; UI-4.
- **Regression for:** none yet — new with the interface design.

### T359 — The Spec Body Names `plan.md` as the Home of Pre-Planning Stabilization and of the Stage After It

- **Workflow:** `spec.md` (Pipeline header, Workflow tooling note, C12 Quarantine step 3, Batch Stabilization Trigger, Consistency Check analog) with `plan.md` (Step 2)
- **Synthetic State:** a workspace with two `Draft` specifications that pass MVC and a plan that holds neither; the agent is inside `/magicspec spec stabilize` and reads where the batch is called from, and then ends the invocation.
- **Action:** the agent follows the Batch Stabilization Trigger to its caller, and the Handoff to the next stage.
- **Expected:**
  - [ ] Every line of `spec.md` that names Pre-Planning Stabilization names `plan.md` (Step 2) as its home; none gives it to `task.md`, whose body carries no such step (PL-2).
  - [ ] The Pipeline header reads `this → plan.md → task.md → run.md`, and the tooling note names the planning body; the header and the Handoff (`/magicspec plan {workspace}`) name the same next stage.
  - [ ] The C12 note lists `plan.md` among the bodies that react to a status drop without reversing it.
- **Control:** `task.md` names no Pre-Planning Stabilization step; a search for one there finds nothing.
- **Guards tested:** PL-2 guard ownership; diagram-text and header-handoff parity.
- **Regression for:** "The Fresh-Start Detour" crisis (Improv Mode 2026-11-18) — the planning stage split from decomposition, but three lines of `spec.md` still sent the reader to `task.md` for the stabilization batch and the Pipeline header skipped `plan.md`.

### T402 — A Wording Amendment Keeps Every Statement, Checked by an Equal Count Before and After

- **Workflow:** `spec.md` (Wording Amendment; Updating an Existing Specification; Post-Update Review)
- **Synthetic State:** two `Stable` specifications of 14 and 9 statements that call a person a "customer" 11 times, with a table row, a figure and an acceptance outcome each; one statement in which "customer" is part of a quoted interface name.
- **Action:** `/magicspec spec amend {workspace} "call a customer a client everywhere"`.
- **Expected:**
  - [ ] Step 0.5 does not run; the statements are counted per file before the first edit: 14 and 9.
  - [ ] Ten uses are reworded; the quoted interface name stays as it was and `[Reword-Skip] {file} §{section}: {why}` lists it; no statement is added, removed, merged, split or moved.
  - [ ] The count after is 14 and 9; the numbers, identifiers and code spans compared before and after are the same apart from the replaced term; `[Reword] 23 statements in 2 files — 23 = 23` is printed.
  - [ ] Each file takes a patch version and a `Document History` row; its status stays `Stable`; the coherence check reads the replaced term across every workspace.
- **Control:** a rewrite that merges two statements makes the count 13 and is corrected before it is accepted, never recorded as the result; "make the export faster" is no wording amendment and is placed as an ordinary amendment.
- **Guards tested:** Wording Amendment (count first, meaning kept, equal count, patch version); amendment rule (no reversion without a logic change).
- **Regression for:** none yet — new with the wording amendment.

### T403 — Apply Review Writes What the Record Holds, Tests Each Recommendation Against the Target Now, and Never Rewrites the Record

- **Workflow:** `spec.md` (Applying a Review; Updating an Existing Specification) with `review.md` (The Record; Handoffs)
- **Synthetic State:** `R1` of a specification with three recommendations — `R1.1` still holds, `R1.2` cites a sentence an earlier amendment removed, `R1.3` asks for a change that `R1.1` already settles differently — and a taste call; `R2` of the plan; `R3` of a diff.
- **Action:** `/magicspec spec apply review R1`, then `/magicspec spec apply review R2` and `/magicspec spec apply review R3`.
- **Expected:**
  - [ ] Nothing is asked: naming `R1` is the acceptance. `R1.1` is applied as an amendment of the specification; `R1.2` is `stale` and `R1.3` `superseded`, each listed with its reason; the taste call is taken as its default and recorded as an `Assumption (forecast)` with its override.
  - [ ] `[Apply-Review] R1: 1 applied, 1 stale, 1 superseded, 0 not applied` is printed; `reviews/R1.md` is byte-identical to what it was.
  - [ ] `R2` is refused in one line naming `/magicspec plan apply review R2`, `R3` in one line naming `/magicspec fix R3.F1`; nothing is written for either.
- **Control:** the same command run again finds `R1.1` already stated and applies nothing; `apply review R1.2 "{choice}"` replaces the default of the fork it answers.
- **Guards tested:** Applying a Review (acceptance by naming; stale, superseded and already applied; the record never rewritten; only idea and specification records).
- **Regression for:** none yet — new with `apply review`.
