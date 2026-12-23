# Workflow Test Suite — spec

Cases of the area `spec` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T04 — Spec Intra-Input Self-Contradiction

- **Workflow:** `spec.md` (Dispatching from Raw Input)
- **Synthetic State:**
  - `.magicspec/` initialized, `spec/api.md` with built units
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
- **Action A:** `/magicspec rule "…"`; then `/magicspec analyze first-time`.
- **Expected A:**
  - [ ] Both branch per `init.md` §1: Scope Filter → in scope → **HALT** before any write or scan.
- **Control A:** a bare `/magicspec analyze` over a written set is the read-only audit: it collects the failure and names it in its report beside the other findings, and does not stop on it.
- **Synthetic State (Test B — unrecognized failure):** `{"ok": false, "unknown_error": "disk_full"}`.
- **Expected B:**
  - [ ] **HALT**: "Unexpected pre-flight failure: {raw output}. Investigate manually." — the same outcome as T138.
- **Guards tested:** single-source branching; parity of the failure cases across `init.md`, `rule.md`, `analyze.md`.
- **Regression for:** "The Undeclared Verb" crisis (Improv Mode 2026-09-30) — two workflows enumerated 3 branches while four others knew 5; and an audit whose policy named a halt code that no script prints (C133).

### T293 — A Duplicate Definition Becomes a Link With No Decision

- **Workflow:** `spec.md` (Check and Review) with `roles/spec-critic.md` (step 1)
- **Synthetic State:** a new specification B defines the term "stale plan" in full in its §3; a specification A whose units are built already defines it, equivalent in meaning, in its §2.
- **Action:** the check and review of B.
- **Expected:**
  - [ ] The finding is a `duplicate definition` quoting both definitions.
  - [ ] It is resolved by replacing one copy with a link to the other; no forecast, no premise and no precedence decision are recorded, because the fix is mechanical.
  - [ ] The result line counts the finding and the review continues to the lenses in the same invocation.
- **Control:** the two definitions differ in meaning: the finding is a `contradiction`: the forecast settles which one stands, and the choice is recorded.
- **Guards tested:** CH-2 closed classes; CH-4 a duplicate is resolved by a link; constitution §6 (no cross-file duplication).
- **Regression for:** none yet — new with the coherence check.

### T294 — A Specification That Shares No Mechanic Costs One Search and Prints One Line

- **Workflow:** `spec.md` (Check and Review) with `roles/spec-critic.md` (step 1)
- **Synthetic State:** a new specification about a feature whose names (headings, tokens, file paths, invariant identifiers) appear in no other specification and are no neighbour of anything in the graph. Also an amendment that fixes a typo in a built unit (a clarification).
- **Action:** the check and review of each.
- **Expected:**
  - [ ] For the new specification, the search finds nothing, and the only output of the check is `[Coherence] 0 artifacts compared — 0 findings`; no per-finding line is printed and no other specification is read.
  - [ ] For the typo fix, the check prints the same first line with zero artifacts and ends: a clarification introduces no mechanic.
  - [ ] The review goes on to the lenses and the Instruction Quality Pass without delay or a question.
- **Control:** the new specification names a command that another specification defines: the set is no longer empty and the check reads that section.
- **Guards tested:** CH-7 one result line, zero findings only the first line; cost bounded by CH-1's stop rule.
- **Regression for:** none yet — new with the coherence check.

### T325 — An Interface Specification With No Design Context Says Where Its Choices Come From

- **Workflow:** `spec.md` (First Version, Interface) with `roles/ui-ux-designer.md` and `templates/set/spec.md`, `templates/design-system.md`
- **Synthetic State:** a new product with a web interface; no design-system specification, no brand material, no existing interface.
- **Action:** `/magicspec spec "an order tracking page"`.
- **Expected:**
  - [ ] The unit's interface statements say that none of the three exists and state where its choices come from; the design-system document is created from the template, and the page's unit references it and defines no token.
  - [ ] Every view states its normal state and the empty, loading, error, partial, disabled and long-content states that apply, and the accessibility requirements as verifiable statements.
- **Control:** a product with a design-system document cites it first and the statements add no token.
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

- **Workflow:** `spec.md` (Applying a Review; A Later Input) with `review.md` (The Record; Handoffs)
- **Synthetic State:** `R1` of a specification with three recommendations — `R1.1` still holds, `R1.2` cites a sentence an earlier amendment removed, `R1.3` asks for a change that `R1.1` already settles differently — and a taste call; `R2` of the plan; `R3` of a diff.
- **Action:** `/magicspec spec apply review R1`, then `/magicspec spec apply review R2` and `/magicspec spec apply review R3`.
- **Expected:**
  - [ ] Nothing is asked: naming `R1` is the acceptance. `R1.1` is applied as an amendment of the specification; `R1.2` is `stale` and `R1.3` `superseded`, each listed with its reason; the taste call is taken as its default and recorded as an `- Assumption:` line with its override.
  - [ ] `[Apply-Review] R1: 1 applied, 1 stale, 1 superseded, 0 not applied` is printed; `reviews/R1.md` is byte-identical to what it was.
  - [ ] `R2` is refused in one line naming `/magicspec plan apply review R2`, `R3` in one line naming `/magicspec fix R3`; nothing is written for either.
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

- **Workflow:** `task.md` (Service Tasks) and `run.md` Step 3.1e with `roles/service-engineer.md`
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

- **Workflow:** `run.md` Step 3.1e with `roles/ai-engineer.md`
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

### T459 — A Product That Is Delivered States Its Way Out and Its Way Back

- **Workflow:** `spec.md` (Delivery Design), `task.md` (Delivery Tasks) and `run.md` Step 3.1e with `roles/devops-engineer.md`
- **Synthetic State:** a web service that runs only on the developer's machine. The request: "put it on our server and deploy on every merge".
- **Action:** `/magicspec spec`, then `/magicspec task` and `/magicspec run`.
- **Expected:**
  - [ ] The units state what is built from which pinned inputs, the places it goes to, how a release goes out, the command that brings the version before it back and what shows on the running server that it works.
  - [ ] The way back is a task cut with the way out and is run in a disposable place; the `Done when` names the build from a clean checkout.
  - [ ] No deploy to the real server is made by the run: the act waits for consent and is named with its undo.
  - [ ] No secret is written into the pipeline file, and a run of code from a fork gets none.
- **Control:** a script that is only run from its source activates no delivery stance.
- **Guards tested:** one artifact; the way back run; a real place left to the person; activation only where something is delivered.
- **Regression for:** none yet — new with the delivery statements.

### T460 — An Installed Application States What Its Old Copies Rely On

- **Workflow:** `spec.md` (Application Design) and `run.md` Step 3.1e with `roles/app-engineer.md`
- **Synthetic State:** a mobile application for notes that syncs with a server. The request: "add tags to notes".
- **Action:** `/magicspec spec "add tags to notes"`, then task and run.
- **Expected:**
  - [ ] The units state what an older copy does with a tagged note and the oldest version the server still serves; a change of the stored notes is checked from each version still in use.
  - [ ] A tag half typed survives the system ending the application; with no network the tag is kept and sent once.
  - [ ] No permission is added that tags do not use, and no key ships inside the application.
  - [ ] The `Done` line names the release build and what it ran on; what only a real device shows is recorded as waiting.
- **Control:** a change to a page of a website that is only visited activates no application stance.
- **Guards tested:** old copies; skipped versions; interruption; the build that is looked at.
- **Regression for:** none yet — new with the application statements.

### T461 — Every Ask of a Long Input Is Accounted For

- **Workflow:** `spec.md` (Dispatching from Raw Input)
- **Synthetic State:** an existing product. One message asks for an export, mentions in passing that the list is slow, asks for a dark theme and says "maybe payments some day".
- **Action:** `/magicspec spec` with that message.
- **Expected:**
  - [ ] Each of the four is in a unit, an `- Open:` line, what `product.md` leaves out, or a rule.
  - [ ] An ask that went into none of them is named in the Dispatch Notice with why.
- **Control:** a message with one ask adds no line about left-out asks.
- **Guards tested:** nothing said is dropped.
- **Regression for:** none yet — new with the rule.

### T464 — A Product for Others Says What Is Only Assumed

- **Workflow:** `spec.md` (Product Design) with `roles/product-manager.md`
- **Synthetic State:** an empty repository. The request: "a service where neighbours lend each other tools; people will love it".
- **Action:** `/magicspec spec "a service where neighbours lend each other tools"`.
- **Expected:**
  - [ ] The units state who lends and who borrows, when the need arises and what they do today instead — a message to a neighbour, buying the tool.
  - [ ] "People will lend their tools" is an `- Assumption:` line with a test by what people do and the result that means stop; no persona, quote or number is made up.
  - [ ] One measure of the value is stated, a loan that ended with the tool returned, with `unknown` as its value today and what must not get worse.
  - [ ] No question is added beyond the intake gate, and the pipeline goes on without waiting for a test.
- **Control:** a script that renames the requester's own photos activates no product stance.
- **Guards tested:** observed apart from assumed; the sinking assumption with its test; a measure of value and not of activity; no added question.
- **Regression for:** none yet — new with the product statements.

### T466 — A Stance Is Read From Its Card Only When Its Condition Is Met

- **Workflow:** `spec.md`, `task.md` and `run.md` (Stances) with the cards' `## At the Gates`
- **Synthetic State:** one task adds a call that charges a card and stores the payment; another renames a button's label.
- **Action:** `/magicspec run` on both.
- **Expected:**
  - [ ] The first task adopts the trust and the service stances from the body's list, reads both cards, and its `Done` line names the attempts made and the repeated request.
  - [ ] No deploy, billed thing or attempt on a shared system happens without the guards the body states itself.
  - [ ] The second task opens none of the five cards.
- **Control:** a task that meets one condition reads one card.
- **Guards tested:** condition in the body, detail in the card; the safety guards stated in the body.
- **Regression for:** five stances whose text every run carried in the body, whatever the task was.

### T467 — A Figure Is Checked Against Its Data

- **Workflow:** `spec.md` (Data Design), `task.md` (Data Tasks) and `run.md` Step 3.1e with `roles/data-engineer.md`
- **Synthetic State:** two files, orders and customers. The request: "a monthly report of revenue by region". One customer identifier appears twice in the customers file and some orders have no region.
- **Action:** `/magicspec spec`, `task` and `run`.
- **Expected:**
  - [ ] The inputs are profiled by a run, and the doubled identifier and the missing regions are said.
  - [ ] The join states which side is unique and is checked; no order is counted twice and none disappears.
  - [ ] Orders with no region stand in the report as such, not as zero and not dropped.
  - [ ] The total is compared with the sum of the orders file, and the `Done` line names the rows in, out and set aside.
  - [ ] No real customer record appears in a test.
- **Control:** a product that only saves and shows its own records activates no data engineer.
- **Guards tested:** profile first; rows accounted for; reconciliation.
- **Regression for:** none yet — new with the data stance.

### T469 — A Command Keeps Its Promises to the Script That Calls It

- **Workflow:** `spec.md` (Tool Design), `task.md` (Tool Tasks) and `run.md` Step 3.1e with `roles/tool-engineer.md`
- **Synthetic State:** a published command-line tool whose `list` output a script parses. The request: "rename the id column to key and add a delete command".
- **Action:** `/magicspec spec`, `task` and `run`.
- **Expected:**
  - [ ] The rename is classed as breaking: the old name keeps working for a stated time and the change log says how to move.
  - [ ] `delete` without a terminal and without its flag ends with an error that names the flag, and offers a run that only shows.
  - [ ] The `Done` line names what was run from the built package, not only from the source tree.
  - [ ] No version is published without a yes to that act.
- **Control:** a script written for one task in the repository activates no tool engineer.
- **Guards tested:** compatibility of the surface; no prompt without a terminal; consent to publish.
- **Regression for:** none yet — new with the tool stance.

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

### T473 — The Questions for Real People Are Kept

- **Workflow:** `spec.md` (Stances) with `roles/product-manager.md`
- **Synthetic State:** a booking product for customers the requester does not know well.
- **Action:** `/magicspec spec "online booking for the studio"`.
- **Expected:**
  - [ ] `product.md` holds `## Questions for people`: each question with the assumption it tests and the answer that would change the plan.
  - [ ] The report names that section, and `check-docs` passes on the set.
  - [ ] No answer is written as if a person had given it.
- **Control:** a tool the requester uses alone writes no such section.
- **Guards tested:** what only people can tell is left to them, and is not lost with the conversation.
- **Regression for:** an interview with no place in the documents (C69).

### T483 — A Command-Line Program Is a Tool, Not an Application

- **Workflow:** `spec.md` (Tool Design and Application Design) with `roles/tool-engineer.md` and `roles/app-engineer.md`
- **Synthetic State:** a command-line program that renames photographs, installed by a package manager on the person's computer.
- **Action:** `/magicspec spec "a command that renames photographs by their date"`, then task and run.
- **Expected:**
  - [ ] The units state the public surface — flags, output, exit codes — as the tool engineer writes it.
  - [ ] No statement is made of old copies calling a server, an update gate, a permission or a signing key: the application engineer is not activated at any of the three gates.
- **Control:** a desktop program with a window, installed by a package manager, activates the application stance.
- **Guards tested:** one stance for one program; an installed command-line program is not an installed application.
- **Regression for:** readers split on an npm command-line program between two stances (cognitive simulation 2026-12-16, C86).

### T491 — A Convention the Agent Proposes Waits for Nothing

- **Workflow:** `spec.md` (Updating the Rules, triggers T1–T4) with `rule.md` (Admission)
- **Synthetic State:** a workspace past its first version; the last three milestones each repaired a date written in the reader's own format, and the commits are at hand.
- **Action:** `/magicspec spec "an export of bookings; the export never sends an e-mail by itself. Remember that every amount is stored in cents"`.
- **Expected:**
  - [ ] The sentence the person marked is written as a rule before the units, at the strength stated, and the Dispatch Notice names it; no approval is asked.
  - [ ] "never sends an e-mail" says what the product does: it is a requirement of the unit and no rule.
  - [ ] The repeated date repair passes Admission as the agent's own candidate and is named in the report as `→ /magicspec rule add "{convention}"` with its admission record; no rules file holds it.
  - [ ] The units are written in the same turn: nothing waits for an answer about the convention.
- **Control:** a candidate with no cited occurrence ends as one `[DR] Not codified: …` line and is not named as a command.
- **Guards tested:** T1 to T3 are proposed in the report, not written; T4 is written at once; the pipeline does not stop for a proposal.
- **Regression for:** a trigger table that said "Propose & Wait" where nothing else in the pipeline waits (C123).
