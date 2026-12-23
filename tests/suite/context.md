# Workflow Test Suite — context

Cases of the area `context` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T215 — Context Step 0 Scope Claim Matches Implementation

- **Workflow:** `context.md` (§Step 0 scope) vs. `plan.md`, `task.md` and `rule.md`
- **Synthetic State:** static text scan (no runtime state).
- **Action:** review `context.md` Step 0 preamble against the `plan.md`, `task.md` and `rule.md` bodies.
- **Expected:**
  - [ ] `context.md` Step 0 explicitly states it governs `/magicspec spec` — the sole workflow authoring new topical spec content requiring workspace-creation routing.
  - [ ] `context.md` says Step 0 runs for `/magicspec spec` alone and that every other command skips it and routes among the registered workspaces through the Resolution Chain.
  - [ ] `plan.md`, `task.md` and `rule.md` contain zero references to "Workspace Intent", "WI-", or "Step 0" (they never claim to perform detection they don't implement).
- **Guards tested:** Contract/implementation parity (regression for the Step-0 scope-claim drift found in Improv Mode simulation 2026-09-17, "The Discarded Directive").

### T234 — Shipped Workflow Text Stays Structurally Sound: Section References Resolve, List Items Keep Their Own Lines, Every Ventilation Finding Code Has a Checklist Line

- **Workflow:** `context.md`, `plan.md` and `task.md`, `run.md`, `analyze.md` (static scan)
- **Synthetic State:** static text scan of `skills/magicspec/workflows/*.md` (no runtime state).
- **Action:** review named-section references, list structure and the Mode C Completion Checklist.
- **Expected:**
  - [ ] Every `§{Section}` reference names a heading that exists in the file it points to: `task.md` and `run.md` send workspace resolution to `context.md` §Workspace Resolution Chain, not to a `§Workspace Resolution` heading they do not own (`analyze.md` owns one); a list item is cited by its section and step (`context.md §Post-Resolution` step 4), never as a bare `§4` that no heading carries.
  - [ ] No list item shares a physical line with another: each bullet of `context.md` Post-Resolution step 4 stands on a line of its own.
  - [ ] Every Mode C step that defines its own finding code has a line in the Mode C Completion Checklist — including the four that once lacked one: `PHANTOM_COMMAND` (step 2), `COHERENCE` (step 7a), `DOC_SYNC` (step 10), `UNSCOPED` (step 11).
- **Guards tested:** Broken Loops — a checklist that does not cover the work; dangling cross-references; list integrity.
- **Regression for:** "The Undeclared Verb" crisis (Improv Mode 2026-09-30).

### T254 — A Workspace Route Is Forecast, Not Asked (WI-4, WI-7, C26)

- **Workflow:** `context.md` §Ambiguity Gate (WI-4) and §Workspace Fit Validation (WI-7); `spec.md` Step 0
- **Synthetic State:**
  - `workspace.json`: `engine` (default) and `docs`; `docs` holds `spec/doc-dashboard.md`, a document about a dashboard of documentation statistics.
- **Action A (overlap, no explicit creation):** "Spec out a dashboard of documentation page views." — class 3 signal `dashboard`, overlapping the `docs` lexicon (`doc-dashboard`) by ≥30%; no explicit creation token.
- **Expected A:**
  - [ ] `ambiguous` → forecast; the probe reads the `product.md` of `docs`, whose component table names `doc-dashboard` with the same subject — a real overlap, not a name collision.
  - [ ] `existing:docs` wins: moving a misrouted document later is a file move and two edits of `product.md`, while undoing a workspace removes a directory — a deletion that needs consent (E1).
  - [ ] `[DR] Routed 'documentation page views' to 'docs' — lowest worst case (DA-10); worst case if wrong: multi-file revert; runner-up: create:dashboard. (Override: …)`; the routing premise is recorded on the unit written. No menu.
- **Action B (explicit creation, no name):** "Let's add a separate workspace for this."
- **Expected B:**
  - [ ] `existing:*` contradicts the explicit request — a Blocker — so `create` wins, under a name inferred from the topic being dispatched, else `workspace-3`; the name is the recorded premise, a rename its override. No question.
- **Action C (second contour):** a request with no signal class whose fit is below 0.30 against `engine` and 0.20 against `docs`.
- **Expected C:**
  - [ ] The fit warning is narrated and the WI-4 forecast re-entered over the existing workspaces: `docs` fits no better, so `engine` stays; no creation without a creation signal; the premise is recorded. No question.
- **Guards tested:** WI-4 forecast defaults (existing by default, create on an explicit request, a name-collision probe turning D2 into D1); WI-7 re-entry of the forecast; WI-5 narration instead of a menu; the DA-10 tie-break by *Expected* between existing workspaces.
- **Regression for:** owner directive (2026-10-01) — the WI-4 three-option menu, whose marked default was the answer every time.

### T278 — Paths in the Request Choose the Workspace by Location, and the Choice Is Narrated Once

- **Workflow:** `context.md` §Workspace Resolution Chain with `resolve-workspace`, as `plan.md` and `task.md` Core Invariant 1 runs it
- **Synthetic State (Test A):** three registered workspaces — `api` (scope `src/api/`), `web` (scope `src/web/`), `docs` (scope `docs/`) — with `docs` as the registry default and no task in flight.
- **Action A:** the user types `/magicspec task "decompose the checkout flow in src/web/cart.js"`.
- **Expected A:**
  - [ ] The engine's chain chooses `web` by the location signal, although `docs` is the default.
  - [ ] One line is printed, once: `[Workspace] web — location. (Override: /magicspec task {other} …)`.
  - [ ] The tasks are written for `web` only; no other workspace folder changes.
- **Synthetic State (Test B — control):** the same request in a project with one workspace.
- **Expected B:**
  - [ ] The workspace is used silently; no `[Workspace]` line is printed.
- **Synthetic State (Test C — control):** the request names `src/web/a.js`, `src/web/b.js` and `src/api/c.js`.
- **Expected C:**
  - [ ] `web` wins by holding more of the paths, and the line names `api` as the workspace the other path matched.
- **Guards tested:** WI-11 to WI-13: one chain computed by the engine, the location signal from paths against each scope, one narration line in a multi-workspace project and none in a single-workspace one.
- **Regression for:** none yet — new with the routing of every command.

### T279 — An Explicit Workspace Wins Over a Contrary Path

- **Workflow:** `context.md` §Workspace Resolution Chain (priorities 1 and 2)
- **Synthetic State (Test A):** the three workspaces of T278.
- **Action A:** the user types `/magicspec run docs "fix src/web/cart.js"`.
- **Expected A:**
  - [ ] The workspace is `docs` by the argument signal; the path in the request is not a reason to change it.
- **Synthetic State (Test B — control):** no argument, `MAGIC_WORKSPACE=api` set, the same path in the request.
- **Expected B:**
  - [ ] The workspace is `api` by the environment signal; an argument given as well would win over the environment.
- **Guards tested:** the explicit sources are above every computed signal.
- **Regression for:** none yet — new with the routing of every command.

### T280 — A Workspace Name the Registry Does Not Hold Stops With the Registered Names

- **Workflow:** `context.md` §Workspace Resolution Chain (an unknown bare word)
- **Synthetic State (Test A):** the three workspaces of T278.
- **Action A:** the user types `/magicspec task --workspace mobile`.
- **Expected A:**
  - [ ] It stops with `Unknown workspace 'mobile'. Available: [api, web, docs].`
  - [ ] No folder `.magicspec/mobile/` is created, and no file is written under a folder `workspace.json` does not register.
- **Synthetic State (Test B — control):** `/magicspec task mobile`, then `/magicspec task "mobile"`, then `/magicspec spec "a new mobile app for the shop"`.
- **Expected B:**
  - [ ] The unquoted word stands where a workspace name goes and is neither a registered workspace nor a word the argument table names: the command stops before anything is written, naming the registered workspaces and the quoted form.
  - [ ] The quoted word is a decomposition directive in the workspace the chain chooses; no workspace is created from it.
  - [ ] Only `spec` may create a workspace; it does so by its own detection (`context.md` Step 0), never by the resolver.
- **Guards tested:** WI-14 registered folders only; one command creates workspaces.
- **Regression for:** none yet — new with the routing of every command.

### T421 — The Shared Modules Say Who Runs Each Step They Describe

- **Workflow:** `context.md` (Step 0, Step 0.1), `init.md` §1, `spec.md` Step 0
- **Synthetic State:** an agent following `task` reads `context.md` and `init.md`.
- **Action:** decide which steps of the two modules apply to `task`.
- **Expected:**
  - [ ] Step 0 and the pre-flight scan under it are `spec`'s: no sentence of them names the task stage.
  - [ ] The Scope Filter of `init.md` §1 is cited as that of the workflows that run `check-prerequisites`, not of every workflow.
  - [ ] `spec.md` Step 0 names `context.md` Step 0 as its rules and restates none of them differently.
  - [ ] The line that tells of a created workspace is written once, in `spec.md` Step 0; `context.md` points at it.
  - [ ] `init.md` is run by the commands whose body names it (*Auto-Init*, *Pre-flight*): `status` and `help` do not look for it in a Step 0 of theirs, which only `spec` has.
- **Guards tested:** C13 Ambiguity (a module says who must do what it states).
- **Regression for:** three statements of scope that disagreed with the bodies; a created workspace narrated in two forms, and an init that every workflow was said to call in its Step 0 (C133).

### T440 — A Record That Disagrees With the Tree Is Settled by Looking

- **Workflow:** `context.md` (Conflicting Sources) with `run.md` (Step 2, Select)
- **Synthetic State:** `memory/state.md` says `- Done: M1.T2` and `- Next: M1.T3`; the file M1.T2 creates is not in the tree, and a summary of the previous session says it was written.
- **Action:** `/magicspec run`.
- **Expected:**
  - [ ] The agent looks: it reads the tree and runs the check of M1.T2, and does not take the summary or the `Done` line as the answer.
  - [ ] The wrong `Done` line is corrected where it stands (the task is selected again), and no correction is written beside it.
  - [ ] A disagreement that looking cannot settle — the code departs from a built unit — is one `- Open:` line naming both sides and ending with `/magicspec plan {workspace}`, and neither side is chosen in silence.
- **Control:** a `Done` line whose file and check are there is trusted and the run goes on to `Next`.
- **Guards tested:** the order of sources; correction in place; one open item for an unsettled disagreement.
- **Regression for:** none yet — new with the order of sources.

### T465 — A Long Report Uses No HTML

- **Workflow:** `context.md` (What Reaches the Person), during `/magicspec goal`
- **Synthetic State:** a goal run ends with a long report that holds the output of a script and a checklist.
- **Action:** the report is written to the chat of an editor that does not render HTML.
- **Expected:**
  - [ ] The report holds no HTML tag, a collapsed section included.
  - [ ] What is long stands under a heading or stays in its file, and the script's lines are relayed as printed.
- **Control:** a product's own web page is written in HTML as its task asks.
- **Guards tested:** plain Markdown to the person.
- **Regression for:** collapsed sections that reached the person as raw tags.
