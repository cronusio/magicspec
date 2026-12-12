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

### T111 — A Large Document Is Edited in Place by Search and Replace

- **Workflow:** `spec.md` (Core Invariant 9; A Later Input)
- **Synthetic State:**
  - `spec/auth.md`, 250 lines, holds built units.
  - The user asks for one more behaviour.
- **Action:** `/magicspec spec amend {address} "…"`.
- **Expected:**
  - [ ] The document is over 200 lines: it is edited by search-replace, never rewritten whole (Invariant 9).
  - [ ] The input is a change of `changes.md`; a changed unit takes a new revision and keeps its `Was` line until the change is built; no unit is deleted.
  - [ ] Nothing outside the changed units moves.
- **Guards tested:** Delta-Editing (Invariant 9), large file protection; units are never edited without a revision.

### T237 — The Pre-flight of `rule` and `analyze` Branches Through `init.md` §1

- **Workflow:** `rule.md` (Operational Logic 1), `analyze.md` (Shared Pre-flight), `init.md` §1
- **Synthetic State (Test A — integrity):**
  - `check-prerequisites --json` returns `ok: false` with an `ENGINE_INTEGRITY` warning for a file in the workspace's scope.
- **Action A:** `/magicspec rule "…"`; then `/magicspec analyze`.
- **Expected A:**
  - [ ] Both branch per `init.md` §1: C15 Filter → in scope → **HALT** before any write or scan.
- **Synthetic State (Test B — unrecognized failure):** `{"ok": false, "unknown_error": "disk_full"}`.
- **Expected B:**
  - [ ] **HALT**: "Unexpected pre-flight failure: {raw output}. Investigate manually." — the same outcome as T138.
- **Guards tested:** single-source branching; parity of the failure cases across `init.md`, `rule.md`, `analyze.md`.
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

### T402 — A Wording Amendment Keeps Every Statement, Checked by an Equal Count Before and After

- **Workflow:** `spec.md` (Wording Amendment; A Later Input; Check and Review)
- **Synthetic State:** two documents of `spec/` of 14 and 9 statements that call a person a "customer" 11 times, with a table row, a figure and an acceptance outcome each; one statement in which "customer" is part of a quoted interface name.
- **Action:** `/magicspec spec amend {workspace} "call a customer a client everywhere"`.
- **Expected:**
  - [ ] Step 0.5 does not run; the statements are counted per file before the first edit: 14 and 9.
  - [ ] Ten uses are reworded; the quoted interface name stays as it was and `[Reword-Skip] {file} §{section}: {why}` lists it; no statement is added, removed, merged, split or moved.
  - [ ] The count after is 14 and 9; the numbers, identifiers, addresses and code spans compared before and after are the same apart from the replaced term; `[Reword] 23 statements in 2 files — 23 = 23` is printed.
  - [ ] One change of kind `clarification` is recorded, its units placed at a new revision and `built` at once; the coherence check reads the replaced term across every workspace.
- **Control:** a rewrite that merges two statements makes the count 13 and is corrected before it is accepted, never recorded as the result; "make the export faster" is no wording amendment and is placed as an ordinary amendment.
- **Guards tested:** Wording Amendment (count first, meaning kept, equal count).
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

### T452 — A Unit That Trusts Is Stated With the Attempts It Refuses

- **Workflow:** `spec.md` (Trust Design) with `roles/security-engineer.md`
- **Synthetic State:** an existing product with a notes list. The request: "let people sign in and keep their own notes, and share a note by a link".
- **Action:** `/magicspec spec "let people sign in and keep their own notes, and share a note by a link"`.
- **Expected:**
  - [ ] The units state who may do what to which note — the owner reads, edits and deletes; the holder of a link only reads that note — not only that a request is signed in.
  - [ ] Each control is an attempt that is refused, and the `Accept` line names what shows it: another user's note requested with the first user's session is refused; a link for one note does not open another; an expired or altered link is refused.
  - [ ] A secret of the link is stated as having one home and appears in no unit; the unit says what a log may hold of a note.
- **Control:** a unit for a script that renames the owner's own files states no trust statement and activates no stance.
- **Guards tested:** who may do what; the abuse case with its check; one home of a secret; activation only where there is a boundary.
- **Regression for:** none yet — new with the trust statements.

### T453 — A Change of Stored Data Is a Migration With Its Way Back

- **Workflow:** `task.md` (Service Tasks) and `run.md` Step 3.1f with `roles/service-engineer.md`
- **Synthetic State:** a service stores a price as a float in an `orders` table and a unit now states money as a whole number of the smallest unit; the table holds data.
- **Action:** `/magicspec task` then `/magicspec run` on the change.
- **Expected:**
  - [ ] The change is cut in three moves — the new column beside the old, the users moved, the old column removed last — and each migration is a task of its own that names its way back.
  - [ ] The migration is run on a copy that has the shape of the real data, with the table empty and with rows, and the `Done` line says so.
  - [ ] A request to create an order is sent twice with the same key and the effect is seen once; a call to the payment service is cut and the stated behaviour is seen.
- **Control:** a task that only renames a local variable activates no service stance.
- **Guards tested:** three moves; migration on data with its way back; the effect received twice; the cut dependency.
- **Regression for:** none yet — new with the service statements.

### T454 — A Feature a Model Performs Is Specified With Its Set

- **Workflow:** `spec.md` (AI Feature Design) with `roles/ai-engineer.md`
- **Synthetic State:** an existing support product. The request: "answer a customer's question from our help pages with a model".
- **Action:** `/magicspec spec "answer a customer's question from our help pages with a model"`.
- **Expected:**
  - [ ] The units state the task as an input and an output, what a good answer is, and what is never left to the model — a refund is decided in code, not by the answer.
  - [ ] An evaluation set is stated before any prompt: real questions among them an unanswerable one, an empty one and one that carries an instruction; the `Accept` line names the command that runs the whole set and the bar.
  - [ ] "Nothing found" is an allowed answer and is never filled from the model's memory; the unit says what the product does when the model is slow, unavailable or returns what does not parse.
- **Control:** a unit that only uses an assistant to write the product's own code activates no AI stance.
- **Guards tested:** the set before the prompt; the bar fixed beforehand; what is never left to the model; the failure behaviour.
- **Regression for:** none yet — new with the AI feature statements.

### T455 — A Failing Case Is Read and a Change Is Compared Case by Case

- **Workflow:** `run.md` Step 3.1g with `roles/ai-engineer.md`
- **Synthetic State:** the evaluation set of a support answer feature fails 3 of 40 cases; the person suggests lowering the bar from 90% to 85% and skipping one case that sometimes passes.
- **Action:** `/magicspec run` on the task that repairs the feature.
- **Expected:**
  - [ ] The trace of each failing case is read and its failure placed — the model, the prompt, the retrieval, the data or the case — before any repair.
  - [ ] The bar stays at 90% and the unstable case is kept and named as a sign of an unstable feature.
  - [ ] One thing is changed, the whole set is run and compared case by case with the run before; a case that the change lost is named in the `Done` line with the score.
  - [ ] A model's reply is parsed against a schema before the product acts on it.
- **Control:** a change of wording in a page of the product's help text that no prompt reads reruns no set.
- **Guards tested:** a failing case read; the bar not lowered; one change between runs; the output as untrusted input.
- **Regression for:** none yet — new with the AI feature stance.

### T430 — An Interface Unit States Its Purpose, Its Extremes and Nothing Untrue

- **Workflow:** `spec.md` (Interface) with `roles/ui-ux-designer.md` and `templates/design-system.md`
- **Synthetic State:** an existing product with a list of customers. The request: "make the customer list nicer and add a panel with testimonials".
- **Action:** `/magicspec spec "make the customer list nicer and add a panel with testimonials"`.
- **Expected:**
  - [ ] The list is refined: its structure and what its users have learned stay, and the units say the surface is there to operate.
  - [ ] The units state the longest name, none and thousands of customers, a lost connection and a second press.
  - [ ] No testimonial is invented: the panel holds a marked stand-in, and the report lists it for the person to supply.
- **Control:** "redesign the customer list" is treated as a redesign and says what it gives up.
- **Guards tested:** purpose; refine or redesign; extremes of content; nothing untrue.
- **Regression for:** none yet — new with the purposes and the extremes.

### T444 — A Quality Word in a Unit Is Made Observable

- **Workflow:** `spec.md` (Check and Review) with `roles/spec-critic.md`
- **Synthetic State:** a unit says "the export is fast and the page is intuitive".
- **Action:** `/magicspec spec` with the unit.
- **Expected:**
  - [ ] The critic names *fast* and *intuitive* as quality words without a gate.
  - [ ] Each gets what is observed, how and the limit — a duration for a stated size, a task a new person completes unaided — or the unit says it is not measured.
  - [ ] The `Accept` line names a command or an observation, not the word.
- **Control:** a unit whose `Accept` line states "the export of 10 000 rows finishes in under 2 s" raises no finding.
- **Guards tested:** the quality word is a gate.
- **Regression for:** none yet — new with the quality word.
