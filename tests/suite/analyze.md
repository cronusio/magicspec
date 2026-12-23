# Workflow Test Suite — analyze

Cases of the area `analyze` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T38 — Analyze Auto-Init Guard: a Fresh Project Has Nothing to Audit

- **Workflow:** `analyze.md` (Core Invariant 2; Modes: Analysis vs. Re-Analysis)
- **Synthetic State:** a project with source code and no `.magicspec/` directory.
- **Action:** the user asks *"Analyze my codebase"*.
- **Expected:**
  - [ ] `references/init.md` runs before any scan and creates the registry of workspaces, the live state of `main`, the settings file and the readme of the state folder.
  - [ ] The workspace holds no `product.md`, so no Mode C step runs: the report says there is nothing to audit, narrates `[DR] Next: /magicspec analyze first-time — the workspace has no documents. (Override: stop here)` and stops.
  - [ ] Mode A does not start in the same invocation.
- **Guards tested:** Auto-Init Delegation; the reverse mode is entered only by its explicit argument.

### T46 — Analysis Depth Control (Prioritization)

- **Workflow:** `analyze.md`
- **Synthetic State:**
  - Project contains > 500 files.
  - No existing specs.
- **Action:** `/magicspec analyze first-time` (plain `/magicspec analyze` is Mode C: size is noted and never gated — `analyze.md` Audit Policy).
- **Expected:**
  - [ ] The Shared Pre-flight counts the source files (Core Invariant 4, Depth Control) *before* step 1 of Mode A.
  - [ ] Agent detects `> 500 files` using an optimal scanning command (`list_dir`, `find`, or OS equiv).
  - [ ] Agent does not start a deep Full scan of > 500 files.
  - [ ] Agent chooses the scope by the Consequence Forecast (DA-10) — Focused when a focus under 500 files can be derived, Quick otherwise — narrates the `[DR]` and proceeds; nothing is asked.
- **Guards tested:** Depth Control (Scan Protection), with the mode chosen by forecast.

### T59 — Analyze: Depth Control (Threshold Enforcement)

- **Workflow:** `analyze.md`
- **Synthetic State:**
  - Project A: 40 files.
  - Project B: 200 files.
  - Project C: 600 files.
- **Action:** Run `/magicspec analyze first-time` on each (plain `/magicspec analyze` is Mode C, which never gates on size).
- **Expected:**
  - [ ] **Project A**: Auto-scan (Step 1) starts without prompting.
  - [ ] **Project B**: Agent scans Full and narrates `[DR] Full scan — 200 files. (Override: /magicspec analyze "focus")` — no question.
  - [ ] **Project C**: Agent chooses Focused or Quick by the Consequence Forecast (DA-10) and narrates the `[DR]` — no HALT, no question.
- **Guards tested:** Depth Control (Safety) thresholds.

### T65 — Scoped Analysis Guard (C15)

- **Workflow:** `analyze.md`
- **Synthetic State:**
  - `workspace.json`: `engine` workspace with `scope: ["skills/", ".agents/"]`.
  - Project has `src/`, `lib/`, `skills/`, and `.agents/`.
- **Action:** User runs `/magicspec analyze`.
- **Expected:**
  - [ ] `executor.js` exports `MAGIC_WORKSPACE_SCOPE="skills/,.agents/"`.
  - [ ] **Scoping Rule**: Agent ignores `src/` and `lib/` during structure scan.
  - [ ] Proposal only includes modules found within the scoped paths.
- **Guards tested:** Scoped Scanning (C15), Multi-Workspace Isolation.

### T90 — Analyze Mode C Scope Isolation

- **Workflow:** `analyze.md` (Mode C — Coverage Check Scope)
- **Synthetic State:**
  - Active workspace: `engine`; scope: `skills/`, `docs/`
  - Project also has `src/`, `lib/` directories (out of scope)
  - `src/payments/` has no spec coverage
- **Action:** User runs `/magicspec analyze`
- **Expected:**
  - [ ] Mode C Coverage Check reads workspace scope from `workspace.json`
  - [ ] Scan restricted to `skills/` and `docs/` only
  - [ ] `src/payments/` NOT reported as a coverage gap (out of scope)
  - [ ] Only gaps within `skills/` or `docs/` are reported
- **Guards tested:** C15 scope enforcement in Mode C Coverage Check (RE-A4)

### T91 — Analyze Mode C Checklist Completeness

- **Workflow:** `analyze.md` (Mode C — Task Completion)
- **Synthetic State:**
  - Clean engine workspace with a set. Mode C runs successfully.
- **Action:** Mode C completes and the agent presents the checklist.
- **Expected:**
  - [ ] The agent presents the checklist of Mode C and Mode B, not that of Mode A.
  - [ ] Every item is evaluated — among them: self-check, router parity, link integrity and the workspace entry, the set (`check-docs`, `analyze-coverage`), containment, the knowledge graph, rule validation, report delivery, `update-engine-meta` not run.
  - [ ] `update-engine-meta` is not run: Mode C is read-only and changes no engine file.
  - [ ] No item of Mode A (documents written from the code) or Mode D (focus directive) appears as pending.
- **Guards tested:** Mode C checklist separation (RE-A5); no version event after a read-only mode.

### T96 — Analyze with Explicit Workspace Argument

- **Workflow:** `analyze.md` (§Workspace Resolution — Priority 1)
- **Synthetic State:**
  - `workspace.json` registers two workspaces: `engine`, `docs`. Default: `engine`.
- **Action:** `/magicspec analyze docs`
- **Expected:**
  - [ ] Agent resolves workspace to `docs` (explicit arg overrides default)
  - [ ] Scan scope restricted to `docs/` paths as defined in `workspace.json`
  - [ ] No prompt to user; prints one line: `[Workspace] docs — argument. (Override: /magicspec analyze {other} …)`
  - [ ] `engine` workspace not scanned
- **Guards tested:** Workspace Resolution Priority 1 (explicit arg)

### T97 — Analyze Auto-Resolves the Default Workspace

- **Workflow:** `analyze.md` (Core Invariant 1) with `context.md` §Workspace Resolution Chain
- **Synthetic State:**
  - `workspace.json` registers two workspaces: `engine`, `docs`. Default: `engine`. No live state carries a `- Now:` line.
- **Action:** `/magicspec analyze` (no argument)
- **Expected:**
  - [ ] No signal of location, topic or work in flight decides, so the `default` of the registry does.
  - [ ] The `Narration:` line of the resolver is printed once, `[Workspace] engine — …. (Override: /magicspec analyze docs …)`; nothing is asked.
  - [ ] The audit is scoped to the `scope` of `engine`.
- **Guards tested:** Workspace Resolution Chain (default), narrated once (WI-13).

### T98 — Analyze Selects a Workspace by Forecast When Multiple Workspaces Have No Default

- **Workflow:** `analyze.md` (Core Invariant 1) with `context.md` §Workspace Disambiguation
- **Synthetic State:**
  - `workspace.json` registers two workspaces: `engine`, `docs`. **No default field.** No live state carries a `- Now:` line.
- **Action:** `/magicspec analyze` (no argument)
- **Expected:**
  - [ ] No signal of the chain decides, so the last step chooses: the workspace whose `scope` covers the largest share of the project's files, then the first in `workspace.json` order.
  - [ ] The `Narration:` line carries the share and the override of the other workspace; nothing is asked and nothing halts.
- **Guards tested:** Workspace Disambiguation (forecast, not a question).

### T99 — Analyze with Invalid MAGIC_WORKSPACE Env Var

- **Workflow:** `analyze.md` (§Workspace Resolution — Priority 2 validation)
- **Synthetic State:**
  - `workspace.json` registers two workspaces: `engine`, `docs`.
  - `MAGIC_WORKSPACE=frontend` (not in `workspace.json`).
- **Action:** `/magicspec analyze` (no explicit arg)
- **Expected:**
  - [ ] Agent reads `MAGIC_WORKSPACE=frontend` (Priority 2)
  - [ ] Validates name against `workspace.json` — not found
  - [ ] **HALT**: "Unknown workspace 'frontend'. Available: [engine, docs]."
  - [ ] Does NOT silently fall through to Priority 3
- **Guards tested:** RE-C1 (MAGIC_WORKSPACE unknown-name validation)

### T100 — Explicit Arg Overrides MAGIC_WORKSPACE

- **Workflow:** `analyze.md` (§Workspace Resolution — Priority 1 override)
- **Synthetic State:**
  - `workspace.json` registers two workspaces: `engine`, `docs`. Default: `engine`.
  - `MAGIC_WORKSPACE=docs`.
- **Action:** `/magicspec analyze engine`
- **Expected:**
  - [ ] Agent uses explicit arg `engine` (Priority 1 overrides Priority 2)
  - [ ] `MAGIC_WORKSPACE=docs` is ignored
  - [ ] Analysis scoped to `engine` workspace
  - [ ] No HALT or conflict warning
- **Guards tested:** RE-C4 (explicit arg overrides env var)

### T101 — Workspace Scope Auto-Applied from workspace.json

- **Workflow:** `analyze.md` (§Workspace Resolution — Scope Auto-Apply)
- **Synthetic State:**
  - `workspace.json` registers `docs` with `scope: ["docs/", "package.json"]`.
  - `MAGIC_WORKSPACE_SCOPE` not set.
- **Action:** `/magicspec analyze docs`
- **Expected:**
  - [ ] Workspace resolved to `docs`
  - [ ] Scan boundary auto-set to `["docs/", "package.json"]` from `workspace.json` scope
  - [ ] Files outside `docs/` and `package.json` are NOT scanned
  - [ ] Agent does NOT require separate `MAGIC_WORKSPACE_SCOPE` env var to restrict scope
- **Guards tested:** RE-C2 (workspace scope auto-apply)

### T102 — Mode C Triggered with Workspace Arg via Natural Language

- **Workflow:** `analyze.md` (§Mode C trigger + workspace arg)
- **Synthetic State:**
  - `workspace.json` registers two workspaces: `engine`, `docs`. Default: `engine`.
- **Action:** "Ventilate docs"
- **Expected:**
  - [ ] Agent parses `docs` as the workspace argument from natural language
  - [ ] Mode C (Ventilation) triggered
  - [ ] Analysis scoped to `docs` workspace (not default `engine`)
  - [ ] Report covers `docs` scope only
- **Guards tested:** RE-C3 (Mode C trigger + workspace arg in natural language)

### T110 — Analyze Direct Trigger Auto-Init

- **Workflow:** `analyze.md` (Auto-Init — Invariant 2)
- **Synthetic State:**
  - `.magicspec/` does NOT exist
  - Project has source code
- **Action:** `/magicspec analyze` (direct trigger, NOT via `spec.md` delegation)
- **Expected:**
  - [ ] `analyze.md` Invariant 2 fires: `.magicspec/` is missing.
  - [ ] `references/init.md` runs before any scanning and creates the registry of workspaces, the live state of `main`, the settings file and the readme of the state folder — no document of a set.
  - [ ] The analysis resumes after init, finds no `product.md` and names `/magicspec analyze first-time`.
- **Guards tested:** Auto-Init (Invariant 2) on direct analyze trigger

### T113 — Analyze Argument Routing: Workspace vs Focus Disambiguation

- **Workflow:** `analyze.md` (§Argument Routing)
- **Synthetic State:**
  - `workspace.json` registers: `engine`, `docs`.
- **Test A — Unquoted workspace name:**
  - **Action:** `/magicspec analyze engine`
  - **Expected:**
    - [ ] The argument matches a workspace name → Workspace Analysis mode
    - [ ] Mode C scoped to `engine`, its workspace entry checked (`STRUCTURE`)
- **Test B — Quoted workspace name (force focus):**
  - **Action:** `/magicspec analyze "engine"`
  - **Expected:**
    - [ ] The argument is quoted → treated as focus text, NOT as a workspace
    - [ ] Mode D triggered: focus directive = "engine"
    - [ ] The agent searches for project areas matching the keyword "engine"
- **Test C — Workspace + focus:**
  - **Action:** `/magicspec analyze docs "check tests"`
  - **Expected:**
    - [ ] First token `docs` matches a workspace → workspace resolved
    - [ ] Remaining `"check tests"` → focus directive
    - [ ] Mode D scoped to the `docs` workspace
- **Guards tested:** Argument Routing disambiguation, quote-wrapping override

### T115 — Analyze Mode D: Focus Matches Nothing

- **Workflow:** `analyze.md` (Mode D — HALT on no match)
- **Synthetic State:**
  - `workspace.json`: `engine` workspace
  - Project has `src/core/`, `src/scripts/`, `docs/`
- **Action:** `/magicspec analyze "blockchain integration"`
- **Expected:**
  - [ ] Focus directive parsed: intent = blockchain integration
  - [ ] Targeted scan: no folders, spec titles, or modules match "blockchain"
  - [ ] **HALT**: "Could not map focus 'blockchain integration' to any project area. Try narrowing with a workspace: `/magicspec analyze {workspace} \"blockchain integration\"`, or rephrase the focus."
  - [ ] No scan started, no report generated
- **Guards tested:** Mode D HALT on empty match, improved HALT message

### T118 — Analyze Mode D: Depth Control Fallback on Wide Focus

- **Workflow:** `analyze.md` (Mode D — Depth Control exemption + fallback)
- **Synthetic State:**
  - Large project: 800 source files
  - No workspace specified
- **Test A — Narrow focus:**
  - **Action:** `/magicspec analyze "authorization"`
  - **Expected:**
    - [ ] Focus matches `src/auth/` (12 files) → Depth Control exempt
    - [ ] Targeted scan proceeds without prompting
- **Test B — Wide focus resolving to >500 files:**
  - **Action:** `/magicspec analyze "all components"`
  - **Expected:**
    - [ ] Focus matches `src/` (600+ files)
    - [ ] Depth Control fallback triggers: the named focus itself covers 600+ files, so no focus under 500 can be derived → the forecast chooses Quick (DA-10) and narrates the `[DR]`
    - [ ] Agent does NOT deep-scan 600+ files, and asks nothing
- **Guards tested:** Mode D Depth Control exemption for narrow focus, fallback for wide focus (>500 files)

### T119 — Analyze Mode C: Scope Blind-Spot Detection

- **Workflow:** `analyze.md` (Mode C — Scope Blind-Spot Check)
- **Synthetic State:**
  - `workspace.json` registers: `api` (scope: `packages/api/`), `web` (scope: `packages/web/`)
  - Project also has `packages/shared/`, and `infra/` and `scripts/` at top level
  - None of these extra directories are in any workspace scope
- **Action:** `/magicspec analyze api`
- **Expected:**
  - [ ] Mode C step 11 fires through `ventilate`: the scopes of every workspace are compared with the folders of the project, and `packages/`, covered in part, is looked into
  - [ ] `infra/`, `scripts/` and `packages/shared/` are reported, each as `UNSCOPED {folder}:1 → no workspace scope covers it`
  - [ ] `packages/`, `packages/api/` and `packages/web/` are not reported
  - [ ] Warnings are non-halting (informational, included in consolidated report)
- **Guards tested:** Scope Blind-Spot Check, UNSCOPED category

### T121 — Analyze Mode D: Project-Wide Focus Bypasses C15

- **Workflow:** `analyze.md` (Mode D — C15 exception)
- **Synthetic State:**
  - `workspace.json`: `api` (scope: `packages/api/`), `web` (scope: `packages/web/`)
  - `packages/shared/utils.js` exists (not in any workspace scope)
  - No workspace argument provided
- **Test A — Focus without workspace:**
  - **Action:** `/magicspec analyze "utils"`
  - **Expected:**
    - [ ] Mode D triggered, no workspace → project-wide scan
    - [ ] C15 scope NOT enforced (focus is the boundary)
    - [ ] `packages/shared/utils.js` found and included in Focused Gap Report
    - [ ] Directories outside all scopes are reachable
- **Test B — Focus with workspace:**
  - **Action:** `/magicspec analyze api "utils"`
  - **Expected:**
    - [ ] Mode D triggered, workspace `api` → C15 applied (scope: `packages/api/`)
    - [ ] `packages/shared/utils.js` NOT found (out of `api` scope)
    - [ ] Only `packages/api/` searched for "utils" matches
- **Guards tested:** Mode D C15 exception (project-wide), C15 enforcement (workspace-scoped)

### T145 — Analyze With an Explicit Workspace Narrates the Route Once

- **Workflow:** `analyze.md` (Core Invariant 1) with `context.md` §Workspace Resolution Chain
- **Synthetic State:**
  - `workspace.json`: `engine` (default), `docs`. Both valid.
- **Action:** `/magicspec analyze docs`
- **Expected:**
  - [ ] `docs` is resolved by the explicit argument.
  - [ ] The `Narration:` line, `[Workspace] docs — argument. (Override: /magicspec analyze engine …)`, is printed once.
  - [ ] The default `engine` is not used; the audit is scoped to `docs`.
- **Guards tested:** explicit argument over default; narrated once (WI-13)

### T181 — Analyze Halts on an Unrecognized Pre-flight Failure (RE-1 Regression)

- **Workflow:** `analyze.md` (Shared Pre-flight, with the audit policy of Mode C)
- **Synthetic State:**
  - `check-prerequisites --json` returns `ok: false` with unknown field `{"ok": false, "unknown_error": "permission_denied"}`
  - No `ENGINE_INTEGRITY` warning, and `.magicspec/` is there
- **Action:** `/magicspec analyze`
- **Expected:**
  - [ ] The Shared Pre-flight detects `ok: false` with no matching category
  - [ ] **HALT**: "Unexpected pre-flight failure: {raw output}. Investigate manually."
  - [ ] Agent does NOT silently proceed to scanning
  - [ ] Agent does NOT fall through to Depth Control
- **Guards tested:** Unrecognized failure HALT in analyze.md (RE-1 fix), fail-safe branch

### T196 — Pre-Advisory Audit Execution (C24)

- **Workflow:** `analyze.md`
- **Synthetic State:**
  - Workspace contains minor unused dependencies and an outdated architectural pattern.
- **Action:** `/magicspec analyze` (Mode C)
- **Expected:**
  - [ ] Agent pauses to perform Pre-Advisory Audit (Auditor Persona) before outputting the Advisory Report.
  - [ ] Agent limits severity inflation; trivial issues are mapped to Low severity or discarded.
  - [ ] Agent cross-correlates findings to prevent duplicate issue generation.
- **Guards tested:** C24 Independent Analyst Objectivity, Advisory Filter.

### T364 — Every Sync Path of the Advisory Report Is a Form Its Command Declares

- **Workflow:** `analyze.md` (Steps 4 and 5; Advisory Report — action proposals) with the router `SKILL.md` (the Argument column)
- **Synthetic State:** a Mode C run finds a source file with no map row and one built unit whose behaviour changed in the code since its revision was built.
- **Action:** the agent writes the next command of each item.
- **Expected:**
  - [ ] The drifted unit gets `→ /magicspec spec amend {address}`.
  - [ ] The unmapped file is owned by `spec`: its command is `/magicspec spec` with what changed stated as the idea.
  - [ ] No item carries `/magicspec spec create` or `/magicspec spec auto-spec`, forms `spec` does not have; no item edits `memory/map.md`.
- **Control:** a requirement `unobserved` gets the command of `task`, one `unchecked` that of `spec`.
- **Guards tested:** verb-to-interface parity (the engine's own remedies name forms its commands accept).
- **Regression for:** "The Fresh-Start Detour" crisis (Improv Mode 2026-11-18) — the Actionable rule gave `/magicspec spec auto-spec` as its example Sync Path.

### T412 — `graph` Is an Alias of `analyze graph`: It Builds, Analyzes and Visualizes the Graph With No Workspace Resolved and Leaves the Engine Snapshot Alone

- **Workflow:** `analyze.md` (Entry; Argument Routing; Graph Mode, Steps 1 to 4; Engine Snapshot Update) with the router `SKILL.md` (the `graph` alias)
- **Synthetic State:** a project of two workspaces whose registry of workspaces holds `engineVersion: 4.0.3` while the installed engine is 4.0.18; no `workflows/graph.md` exists.
- **Action A:** `/magicspec graph` and, in a second run, `/magicspec analyze graph visualize`.
- **Expected A:**
  - [ ] Both run the same Graph Mode: no workspace is resolved and no Mode A to D step runs; the graph is built with `build-spec-graph`, communities are detected with `detect-communities --include-md`, and an advisory ends the report.
  - [ ] With `visualize` the page `.magicspec/.graph/graph.html` is also written; nothing but the derived graph files under `.magicspec/.graph/` is written.
  - [ ] `engineVersion` in the registry of workspaces still reads `4.0.3`: Graph Mode is not one of the four modes after which the snapshot is updated.
- **Action B:** `/magicspec analyze` on the same project.
- **Expected B:**
  - [ ] A mode of the four runs and the snapshot becomes `4.0.18`.
- **Control:** `/magicspec help graph` explains the alias and shows the graph forms of `analyze` first.
- **Guards tested:** the snapshot contract (the four modes are its only writer); one body per command, no body for an alias.
- **Regression for:** none yet — new with the fold of the graph command into analyze.

### T419 — A Bare `analyze` Audits One Workspace and Its Reverse Mode Asks No Architecture Question

- **Workflow:** `analyze.md` (Entry; Core Invariant 1; Mode A, Handoff)
- **Synthetic State:** two registered workspaces; the second holds code and no `product.md`, and its code allows two incompatible architectures.
- **Action:** `/magicspec analyze`, then `/magicspec analyze {second} first-time`.
- **Expected:**
  - [ ] The first run audits the one workspace the chain chooses, never all of them.
  - [ ] The second decides the architecture by the Consequence Forecast, records the premise as an `- Assumption:` line and asks nothing.
- **Guards tested:** one workspace per invocation; DA-10 (a fork is forecast, not asked).
- **Regression for:** the argument list promised an audit of all workspaces and the reverse mode a pause with a question, both against the routing and the constitution.

### T432 — The Reverse Mode Keeps a Suspected Defect and a Comment's Claim as Questions

- **Workflow:** `analyze.md` (Mode A, Documents)
- **Synthetic State:** code with no documents. A discount of 12 percent is given from 100 items; its comment says "10 percent". Orders of exactly zero items are accepted and billed.
- **Action:** `/magicspec analyze first-time`.
- **Expected:**
  - [ ] The unit states the discount with its values as the code decides them, and the binding names the file and the symbol.
  - [ ] The disagreement with the comment is an `- Open:` line.
  - [ ] The billing of an empty order is not written as intended behaviour: an `- Open:` line states what happens, why it looks wrong and the question that settles it.
- **Control:** a calculation whose comment agrees with it is stated with no open line.
- **Guards tested:** rules with their values; the code decides over a comment; a suspected defect apart.
- **Regression for:** none yet — new with the rules read from code.

### T478 — A Re-Analysis Reads Changed Behaviour, and First-Time Mode Defers to It

- **Workflow:** `analyze.md` (Modes A and B)
- **Synthetic State:** a workspace holds `product.md`; since `M1` was built a limit in the code of one of its units changed, with every file of the map still in place.
- **Action:** first "what drifted since we wrote this?", then `/magicspec analyze first-time`.
- **Expected:**
  - [ ] The re-analysis reads the history of the paths of the map row and reports the unit whose stated behaviour no longer holds, naming `/magicspec spec amend`.
  - [ ] `first-time` writes no document: the re-analysis runs instead.
- **Control:** a workspace with code and no `product.md` is written from the code.
- **Guards tested:** the audit writes no document of the set.
- **Regression for:** "The Interrupted Record" crisis (Improv Mode 2026-12-14).

### T499 — A Containment Leak Is Cleaned as a Chore, and a Written Set Names the Step It Waits For

- **Workflow:** `analyze.md` (Mode C, containment and coupling; Reporting & Dispatch) with `run.md` (Chore Lane)
- **Synthetic State (Test A):** the audit finds a task address in a comment of a source file and a build step that reads `.magicspec/`; no unit speaks of either.
- **Expected A:**
  - [ ] Each finding carries a `/magicspec run "…"` that names its files; neither names `/magicspec plan` nor `/magicspec task`, which plan and write only what a unit or a change asks for.
  - [ ] The chore lane takes it: it alters no specified behaviour and names its check.
- **Synthetic State (Test B):** `/magicspec analyze first-time` wrote the set, its plan and its tasks, recorded what is built and left one open question on a unit.
- **Expected B:**
  - [ ] The `[DR] Set written` line names `/magicspec spec {workspace}` for the question; with no question, the step the set waits for.
- **Control:** a finding that a unit and the code disagree still goes through the plan.
- **Guards tested:** a remedy names a command that can carry it out.
- **Regression for:** a cleanup sent to stages that had nothing to plan or decompose, and a handoff that named the plan the run had just written (C129).

### T502 — A Renamed Workspace Folder Gets Its Registry Entry Back, and Only Where One Entry and One Folder Remain

- **Workflow:** `analyze.md` (Shared Pre-flight; Mode C, step 13)
- **Synthetic State (Test A):** the registry holds `main` and `docs`, with `docs` as the default; the folder of `docs` was renamed by hand to `handbook`, which holds its `product.md`, and every other registered workspace has its folder.
- **Action:** `/magicspec analyze`.
- **Expected A:**
  - [ ] The repair comes before the mode: the workspace chosen, `docs`, has no `product.md` because it has no folder, and the run does not end on "nothing to audit" nor name `/magicspec analyze first-time`.
  - [ ] The entry `docs` of `.magicspec/workspace.json` is renamed to `handbook`, in `default` too, with the description and the `scope` it had, and the audit reads the documents of `handbook`.
  - [ ] One line tells of it, `[Auto-Repair] Workspace 'docs' renamed to 'handbook'. (Revert: git restore .magicspec/workspace.json)`; nothing is asked, and no folder and no document is moved.
- **Synthetic State (Test B):** the same, with a second folder that holds a `product.md` and that no entry names.
- **Expected B:**
  - [ ] Nothing is repaired: which folder is that of `docs` cannot be told, and the `STRUCTURE` finding is reported as it stands.
- **Control:** a registered workspace whose folder is there and holds no `product.md` yet has no layout drift, and its audit ends naming `/magicspec analyze first-time`.
- **Guards tested:** a repair with no question writes only what the registry and the folders determine together.
- **Regression for:** a repair told to correct the path of a registry entry, which holds none, in a step the workspace it was written for never reached (C133).
