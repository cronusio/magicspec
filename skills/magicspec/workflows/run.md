# Run Workflow

Executes `TASKS.md` atomic tasks. Input: `.magicspec/TASKS.md`.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Execution Setup
- Workflow: Task Execution
- Chore Lane
- Scope Path
- On a 4.0 Workspace
- Finalization Protocol (Mandatory)
- Run Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Start tasks"*, *"Next task"*, *"Continue"*, *"Start parallel execution"*, *"Launch agents"*, *"Implement"*, *"Apply"*, *"Run"*, *"Execute"*, *"Start work"*.

**Trigger:** `/magicspec run [arg]`. Arguments:

- *(empty)* — full execution across all workspaces
- `{workspace}` — scoped execution within a workspace
- `"text"` — directed execution (task ID, phase, or focus)
- `{workspace} "text"` — scoped + directed execution
- `"{change}"` — a change in words that no task of the plan states: the chore lane when it alters no specified behaviour, a handover to `goal` when it does (Chore Lane)
- `--scope {path}` — with any form above: this invocation edits only inside the path (Scope Path)

Examples: `/magicspec run`, `/magicspec run {workspace}`, `/magicspec run "T-1A01"`, `/magicspec run "phase-2"`, `/magicspec run docs "validation tasks only"`, `/magicspec run "bump the test runner to its latest minor version"`, `/magicspec run --scope src/billing`.

**Scope:** code execution, task state management, and changelog generation. The plan is `/magicspec plan`, decomposition into tasks `/magicspec task`. Specification authoring by `/magicspec spec`. Health auditing by `/magicspec analyze`.

- **Chore lane**: a change that alters no specified behaviour — a test for behaviour that exists, tooling, the environment, a licence, a dependency bump, housekeeping, a cleanup that keeps behaviour — is carried here as one recorded task with its check, with no specification, no plan and no phase. A change that alters specified behaviour is `goal`'s. See `workflows/run.md §Chore Lane`.
- **Scope path**: `--scope {path}` keeps the edits of the invocation inside the path. See `workflows/run.md §Scope Path`.

- **Rules Parity**: always check for version mismatch between `RULES.md` and `TASKS.md` before starting.
- **Reads**: the active phase workbook, the sections of the specifications its tasks cite, and the code. Not the plan unless a guard below sends the run back to it. A missing record of an earlier stage is reported as a finding and never guessed.
- **Pipeline**: `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`. One stage per invocation: this workflow ends by recording what it did in the workbooks and naming the next command with its reasoning demand; a drift it finds goes back to `/magicspec plan` as a recorded directive and is never repaired here.
- **Finalization**: after task/phase completion, run `node scripts/executor.js finalize --workflow=run --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/run.md §Finalization Protocol`.

## Argument Routing

Parse `[arg]` to determine execution mode:

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Full Execution**: resolve workspace via `context.md` §Workspace Resolution Chain, then execute next available `Todo` task(s) |
| `{workspace}` | Matches a workspace name in `workspace.json` | **Scoped Execution**: execute tasks only from that workspace's `TASKS.md` |
| `"T-1A01"` | Quoted text or non-workspace token matching `T-XXXX` pattern | **Targeted Task**: execute a specific task by ID |
| `"phase-2"` | Quoted text or non-workspace token matching `phase-N` pattern | **Targeted Phase**: execute all `Todo` tasks in the specified phase |
| `"only tests"` | Quoted text or non-workspace token (general directive) | **Directed Execution**: interpret text as execution filter or focus |
| `{workspace} "phase-1"` | First token is workspace + remaining is quoted text | **Scoped + Directed**: execution directive applied within workspace scope |
| `"bump the linter"` | Quoted text that describes a change, matches no task ID, no phase and names or filters no task of the plan | **Chore Lane**: the change is tested against the specifications first (Chore Lane) |
| `--scope {path}` | The flag followed by one path, with any form above | **Scope Path**: every edit of this invocation stays inside the path (Scope Path) |

> **Workspace Fallback (Modes A, C)**: when no workspace specified, resolve via Core Invariant #1 (Zero-Prompt chain) before applying the directive.
> **Disambiguation**: a single unquoted word that matches both a workspace name and a directive keyword → workspace takes priority. Force directive interpretation by quoting: `/magicspec run "{workspace}"`.
> **Handoff Propagation**: when recommending `/magicspec plan` for re-planning, propagate the workspace context: `/magicspec plan {workspace}`.
> **Text is read against the plan first**: a quoted text that names a task, a phase or a spec of the active phase, or filters them, is Directed Execution; only text that asks for a change no task of the plan states reaches the chore lane. A path is never read as text: a token that follows `--scope` is the scope path.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5).

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js resolve-workspace --command run [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace and print its `Narration:` line once.
2. **Rules First**: Read `RULES.md` before any code edit. Adhere to project conventions.
2.5. **Live Memory (STATE.md)**: Before any execution, read `.magicspec/{workspace}/STATE.md`.
   - `Blockers` non-empty → display blockers before proceeding.
   - `Blocking Constraints` non-empty → list each `[C-NNN]` and confirm acknowledgment.
   - Work recorded in flight — a task whose tracking entry reads `In Progress` → Resume Detection applies (see `context.md §Post-Resolution` step 4); this workflow states no detection rule of its own.
   - After each task transitions to `Done` or `Blocked` → update STATE.md via:
     `node scripts/executor.js update-state --workspace={active-workspace} --task="{T-ID} {Task Title}" --next-action="{next task title}"`
     Pass **no** `--status=` here. That flag targets the top-level `**Status:**` field, whose vocabulary is `Active | Blocked | Paused` and whose scope is the phase, not a task; a task's own state is already authoritative in its checklist line and Detailed Tracking entry.
   - After Phase Complete → update `--phase="{N+1} — {Phase Name}"` and `--status=Active`.
   - STATE.md update is part of Step 4 (Update) — never skip.
3. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
4. **Logic Guards**:
   - **Dependency**: never start a task if parents are not `Done`.
   - **Mode**: per C3, default execution is **Parallel mode**. If mode absent from `RULES.md §7`, assume Parallel (do not HALT).
   - **Sync**: `RULES.md` version > `TASKS.md` base → **HALT** — the plan is stale (PL-4) and is not repaired inside a run. Record a directive in the ledger's `## Replan Directive` section (`**Plan version:**` the version of `PLAN.md` now, `**Directive:**` "The constitution moved from v{base} to v{v}: revalidate the plan against it") and end the run with `/magicspec plan {workspace}` as the one next step. Narrate `[Replan] RULES drift: the plan is revalidated by /magicspec plan. (Revert: remove the section from .magicspec/{ws}/TASKS.md)`.
   - **Quarantine (C12)**: any active task whose L1 parent is not Stable in `INDEX.md` (C12 Quarantine) → **HALT**. End the run with `/magicspec plan {workspace}` as the next step: the plan decides the quarantine and `/magicspec task` applies it to the tasks. **Source-of-truth priority**: C12 reads `INDEX.md`; File-Header Parity (Pre-flight Step 1) reads file headers and is the definitive check. If `STATUS_DRIFT` or `VERSION_DRIFT` is detected in Pre-flight, that HALT takes precedence — a File-Header mismatch must be resolved before C12 logic is reached.
   - **Spec Stability**: before executing each task, verify its target spec is still `Stable` in `INDEX.md`. Demoted (`Stable`→`RFC` or `Draft`) since plan generation → **HALT**. Report: *"Spec `{file}` is no longer `Stable`. Run `/magicspec plan {workspace}` to re-evaluate the plan."* Catches external status changes that C12 pre-flight alone cannot detect.
   - **Phantom Spec**: spec referenced by `TASKS.md` missing from `INDEX.md` or filesystem → **HALT**. Report: *"Phantom Spec `{file}` detected. Run `/magicspec plan` to revalidate the plan; it will surface a `/magicspec spec` recommendation if the spec must be re-authored."*
   - **Stabilizing exception (C12.1)**: a task whose tracking entry carries `stabilizes: {spec-file}` — set by `task.md` Step 4 from the plan's `[Stabilize]` marker on that spec — is exempt from Quarantine (C12), Spec Stability, the Step 1 Spot-Check and the Step 4 Mid-Run check for the spec the flag names and for no other: its work is what makes that spec `Stable`, so a guard demanding `Stable` first would deadlock the task meant to restore it. File-Header Parity and Phantom Spec apply unchanged; a task without the flag stays under every guard above.
   - **Bootstrap exception**: a task marked `[Bootstrap]` is held to the status its spec (and that spec's L1 parent) had at Task Start — `Draft` — instead of `Stable`, in Quarantine (C12), Spec Stability, the Step 4 Mid-Run check and the orchestrator's re-read. Any change since then other than reaching `Stable`, or a header mismatch, halts. File-Header Parity and Phantom Spec apply unchanged.
   - **Pause Propagation**: task transitions to `Blocked [!]` AND no `Todo` tasks remain in the current phase → automatically call:
     `node scripts/executor.js update-state --workspace={active-workspace} --status=Blocked`
     Inform: *"⚠ Phase blocked. Run `/magicspec plan {workspace}` to revalidate the plan."* **Hard rule**: never name `/magicspec spec` or `/magicspec analyze` as the next step — they surface only inside a `/magicspec plan` HALT (or the Stalled Plan report of `/magicspec task`).
5. **Zero-Prompt Automation**: Skip all confirmations (track selection, changelog, retro). Execute sequences autonomously.
6. **Engine Integrity (C14)**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.
7. **Invocation record**: it starts in the context load (`context.md` §Post-Resolution step 5) and has no checkpoint lines of its own — the task events (Task Start, `Attempts`, `Done`; on a 4.0 workspace the `Now` and `Done` lines) are its checkpoints. A run that ends on a HALT ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.

## Execution Setup

| Mode | Orchestration | Active Role(s) |
| --- | --- | --- |
| **Sequential** | No orchestrator | **Track Owner Context** → `@role:coder` → `@role:code-reviewer` → `@role:test-engineer` (sequential hats within one agent) |
| **Parallel** | `@role:orchestrator` dispatches tracks | Per track: **Track Owner Context** → same role sequence as Sequential |

**Track Owner Context**: operational position of the agent owning a task — not itself a role. The owner adopts executor and reviewer roles in sequence. In Parallel mode, `@role:orchestrator` assigns tracks, serializes shared-file conflicts, and re-reads `INDEX.md` between dispatches (full protocol in `roles/orchestrator.md`).

*Parallel Constraint*: serialize tasks modifying the same file to prevent race conditions — the shared phase workbook is such a file (Task Start and `Attempts` writes). `STATE.md` is not: every write to it goes through `update-state`, which takes a lock, so tracks may report to it at the same time without losing each other's entries.

## Workflow: Task Execution

```mermaid
graph TD
    A[Trigger: Execute] --> B[Pre-flight: Pre-reqs & Mode Guard]
    B --> C[Find next Todo task]
    C --> D{Deps OK?}
    D -->|Yes| E[Execute & Implement]
    D -->|No| F[Report Blocked]
    E --> G[Update TASKS.md & PLAN.md]
    G --> H{Phase Complete?}
    H -->|Yes| I[Retro L1 + Changelog L1 + Archive]
    I --> J{Plan Complete?}
    J -->|Yes| K[Retro L2 + Changelog L2 shown verbatim + Version Bump + CONTEXT.md]
    J -->|No| C
    H -->|No| C
```

### Steps

1. **Pre-flight**: `node scripts/executor.js check-prerequisites --json --require-tasks --verify-headers --workspace={active-workspace}`.
   - **C15 Filter**: `ENGINE_INTEGRITY` or `GHOST_REGISTRY` → C15 Filter (`init.md §1`). In-scope → **HALT**. Out-of-scope → proceed silently.
   - **Bootstrap Detection**: `PLAN.md` contains `[Bootstrap]` markers → warn: *"⚠ Bootstrap Plan detected — specs are not yet Stable. Execution results may need revision when specs are finalized."* Continue execution but append `[Bootstrap]` suffix to all generated artifacts (task outputs, changelogs). Bootstrap artifacts are not final deliverables.
   - **Spec Stability Spot-Check**: read `INDEX.md`. For each spec referenced by a `Todo` task in the current phase, confirm status = `Stable`. **Bootstrap Exception**: task with `[Bootstrap]` marker → `Draft` is acceptable; skip this check for that task. **Stabilizing exception**: a task carrying the `stabilizes:` flag skips this check for the spec the flag names (Logic Guards). Any other non-Stable spec → **HALT** before execution begins (per Logic Guard above).
   - **File-Header Parity**: for each spec referenced by a `Todo` task in the current phase, read the actual file's `Status:` and `Version:` header fields. Either mismatches `INDEX.md` → **HALT** with `STATUS_DRIFT` or `VERSION_DRIFT`. Report: *"Header parity failure on `{file}`: file {field} `{file_val}` ≠ registry `{index_val}`. Run `/magicspec spec` to reconcile spec headers, then re-run `/magicspec plan`."* Catches manual edits that bypassed the spec workflow. For L2 specs, verification MUST include reading the L1 parent header (incl. cross-workspace parents) and verifying parity against that parent's workspace `INDEX.md`.
2. **Select**: Within the scope the invocation selects, first take a task whose tracking entry reads `In Progress` and that no track of this invocation is executing — an earlier session left it in flight, and Task Start (2b) resumes it; with none, locate a `Todo` task with fulfilled dependencies. Evaluate the branches below strictly in listed order: *Stalled* → *Backlog-Only* → *Complete*.
   - *Stalled*: 0 `Todo` but `Blocked` exist → **HALT**. List each `Blocked [!]` task with its recorded reason from `TASKS.md`. Recommend exactly ONE next step: `/magicspec plan {workspace}` (per `CONSTITUTION.md §5`). **Hard rule**: do NOT recommend `/magicspec spec` or `/magicspec analyze` — blocked specs and drift surface only inside a `/magicspec plan` HALT (or the Stalled Plan report of `/magicspec task`).
   - *Backlog-Only*: 0 `Todo` AND 0 `In Progress` AND 0 `Done` AND 0 `Blocked` → **HALT**: "Active phase has no started tasks — all work is in `## Backlog`. Run `/magicspec plan` to activate a phase, then re-run `/magicspec run`."
   - *Complete*: 0 `Todo` AND 0 `In Progress` (all `Done`/`Cancelled`; any `Blocked` routes to *Stalled* above) → proceed to Phase Completion (Step 5). `Cancelled` counts as terminal.
2b. **Task Start** — before the executor is activated or any file is edited, record the selected task as in flight (SC-9(a)):
   - Set its `## Detailed Tracking` entry `**Status:**` to `In Progress`. An entry that already reads `In Progress` is a task being **resumed**, not started — leave it unchanged.
   - Leave its checklist line `- [ ]`: the `Next Action` computation and archival eligibility both key on the open checkbox, and an in-flight marker there would hide the very task a resuming session must find.
   - Read the entry's `Attempts` (the dead ends earlier attempts recorded) and its `Handoff` field **before** choosing an approach. Re-attempting a recorded approach requires one line stating what is different this time, written into the new `Attempts` entry as `retry: {difference}`.
   - Parallel mode (C3): more than one entry may read `In Progress` at once; these are edits to the shared workbook and fall under the Parallel Constraint above.
3. **Execute** — Activate `@role:coder`. Implement per spec section, no scope creep (full protocol in `roles/coder.md`). When an approach is discarded or reverted here, record it at once in `Attempts` (see *Dead-End Record* below).
3.1. **Interface Implementation (conditional)** — when the task changes an interface a person sees and operates, the executor of Step 3 adopts the `@role:ui-ux-designer` stance (UI-7): the design system and the specification's interface section govern. The result is looked at the way the task's `Verify` line names (UI-6): rendered where the session can (a screenshot, a driven browser, a captured terminal) and compared with the specification, otherwise reviewed against it; the method used is recorded in `Changes`. Nothing pauses for a look (DA-2): the render is evidence, not a gate.
3.1b. **Game Implementation (conditional)** — when the task builds or changes a game mechanic, the executor of Step 3 adopts the `@role:game-developer` stance: the game engine's version is read from the project, the mechanic is built first in its scene of its own with its parameters in data, and its rules run from a seed and the game's own count of steps. The checks a machine can make run as the task's `Verify` line names, and no threshold is lowered to pass one. What only a person can judge is recorded in `Changes` as waiting for a playtest, with what to try, never as passed. Nothing waits for the playtest (DA-2): the person's verdict arrives as an interruption or an amendment. After three rounds of tuning in which the hypothesis does not show, the numbers stop and the dead end is recorded in `Attempts`; an asset taken from a third party or a generator is recorded with its source and its licence.
3.2. **Scenario Upkeep (conditional)** — when the task changes user-facing behaviour, activate `@role:simulator-tester` in the same task, as tests are kept (SM-4): the affected scenarios under `.magicspec/{workspace}/simulations/` are updated to the behaviour the specification states. A scenario that no longer matches the specification it cites is recorded as the finding `scenario out of date` in the task's `Notes` and corrected in the same task when the specification settles its expectation; a specification that does not settle it is the ambiguity of the Handoff in Step 4.
3.3. **Decision Review (opt-in or auto-triggered)** — Activate `@role:code-skeptic` when (a) the task's spec flags `requires-decision-review: true`, (b) the Coder identifies non-trivial design choices, OR (c) the Coder surfaces 2+ valid interpretations with materially different trade-offs (auto-trigger, see `@role:coder` Operating Protocol §4). Surface 2-3 alternative approaches with trade-offs. PASS → proceed to 3.4. Plan-level issue → escalate to `@role:planner`.
3.4. **Diff Review** — Activate `@role:code-reviewer`. Inspect diff for `RULES.md` compliance, surface correctness, minimalism, and spec-boundary conformance. FAIL → record the reviewer's reason in `Attempts`, then return to Step 3. PASS with complexity notes, or any PASS on a task flagged `requires-simplify: true` → proceed to 3.6 (opt-in). Clean PASS on an unflagged task → proceed to 3.4b.
3.4b. **Instruction Diff Review (conditional)** — Activate `@role:prompt-engineer` only when the diff touches AI-facing instruction artifacts (PQ-1 classes): engine workflow bodies, role cards, templates, `RULES.md` tiers, adapter instruction files, or `.magicspec/` specifications edited as task output. Review covers the changed instruction text only — not the whole file. Verdict per PQ-6: FAIL → record the reviewer's reason in `Attempts`, then return to Step 3; PASS-WITH-REWRITES → apply rewrites inline and proceed; PASS → proceed to 3.5. Diffs touching only non-instruction code or data skip this gate silently.
3.5. **QA Review** — Activate `@role:test-engineer` before marking work complete.
   - **Verify Criterion**: the task's `Verify` command/check/evidence is satisfied?
   - **Spec Boundary**: stays within the assigned spec section? No scope creep?
   - **Edge Cases**: error states, boundary inputs, null/empty handled?
   - **Side Effects**: changes affect any files or state outside the spec's declared scope?
   - **Regression Risk**: could break any already-`Done` tasks in the current phase?
   - **Scenario and interface evidence**: a task that changed user-facing behaviour shows its scenarios updated (3.2); an interface task shows how it was looked at (3.1).
   Any check fails → record the failure in `Attempts`, then set status to `Blocked [!]` with specific reason and activate `@role:debugger` on the Blocked Branch. Do NOT proceed to Update.
   Public API / docs-visible behavior changed → activate `@role:docs-specialist` (Post-Done Docs Sync) before final Done transition.
   A community health file (the security policy, the contribution guide or an issue form) must change → activate `@role:docs-specialist`; `@role:prompt-engineer` reviews the changed text before the Done transition.
   **Evidence Format**: tool output cited as verification must follow the Evidence Capsule shape (`context.md §Read Hygiene`) — `command`, `exit_code`, `key_findings` (≤3 lines), `errors`. Full stdout in `Changes` / `Notes` / phase frontmatter is forbidden.
3.6. **Simplify Pass (opt-in)** — Activate `@role:code-simplifier` when Code-reviewer emitted complexity notes OR user flagged `requires-simplify: true`. Propose revised diff; return to 3.4 on change; with no simplification needed, proceed to 3.4b (it applies its own gate, then continues to 3.5).
4. **Update**:
   - **STATE Sync**: before touching TASKS.md, call `node scripts/executor.js update-state` with the current task result. Ensures STATE reflects reality even if execution is interrupted mid-step.
   - **Mid-Run Stability Check**: before committing any task as `Done`, re-verify its target spec is still `Stable` in `INDEX.md` **and** confirm the file header `Status:` matches `INDEX.md`. Recursively include the spec's L1 parent (if applicable). Either target or its parent shows demotion or drift since dispatch → **HALT** that track. For a task carrying the `stabilizes:` flag (the spec it names) or the `[Bootstrap]` marker the baseline is the status that spec (and its L1 parent) had at Task Start instead of `Stable`: any change since then other than reaching `Stable`, or a header mismatch, halts (Logic Guards). Report: *"Spec `{file}` (or its parent) demoted or drifted since task began. Task output suspended — run `/magicspec plan {workspace}` to re-evaluate."* In Parallel mode, the Track Owner notifies `@role:orchestrator` of the suspension so further assignments for the affected spec halt.
   - Set `In Progress` → `Done` (or `Blocked [!]` with reason) in the task's tracking entry, and tick its line in the **`TASKS.md` Phase Checklist** (`- [x]`) when `Done`. A `Blocked [!]` task keeps its checklist line `- [ ]`, like an `In Progress` one (Step 2b): `[!]` spells the `Status` value, it is not a checkbox state.
   - **Handoff**: spec ambiguous OR any drift signal (`STATUS_DRIFT` / `VERSION_DRIFT` / RULES > TASKS base) → **HALT**. Per Post-Task Replan (`CONSTITUTION.md §5`), record the finding in the ledger's `## Replan Directive` section (the plan's version and the finding in plain words) and recommend exactly ONE command — `/magicspec plan {workspace}`, which reads the directive. Do NOT propose `/magicspec analyze` or `/magicspec spec` here; `/magicspec plan` will surface them only inside one of its HALTs (Pre-flight) when mechanical auto-fix cannot resolve the gap, and `/magicspec task` inside its Stalled Plan report. A completed phase is not itself a halt: after Step 5, continue into the next phase when it has `Todo` tasks; when it has none, Select's *Backlog-Only* / *Stalled* branches end the run with the same single `/magicspec plan {workspace}` recommendation.
   - **Sync**: spec/phase finished → update high-level `[x]` in `PLAN.md`.
   - **Actionable Outcome**: after phase complete, show: `[Auto-Run] Phase {N} complete. {M} tasks archived.`
   - **Change Record**: write a 1-line summary in the task `Changes` field in `TASKS.md`. Embedded tool evidence (if cited) follows Evidence Capsule (`context.md §Read Hygiene`) — never raw stdout.
5. **Phase Completion**:
   - **Retro L1**: auto-run Level 1 (snapshot). HALT on failure.
   - **Changelog L1**: append `## Phase {N} — {date}` + bullet list (extracted from **Done** task `Changes` fields) to `CHANGELOG.md`.
   - **Frontmatter Update**: update `tasks/phase-{N}.md` YAML frontmatter:
     - `status: Done`.
     - `provides`: actual deliverables (from Done task `Changes` fields).
     - `key_files.created` and `key_files.modified`: from Done task implementations.
     - `patterns_established`: any architectural decisions made during execution.
     - `duration_minutes`: elapsed time from first In Progress → last Done (if trackable).
     - `node scripts/executor.js update-state --workspace={active-workspace} --decision="Phase {N} complete. Provides: {summary of provides}"`
   - **Phase Archive**: auto-archival runs as part of the Finalization Protocol. `finalize --workflow=run` detects `tasks/phase-{N}.md` files where `status: Done` and all checklist items are checked, then moves them to `archives/tasks/` and updates `TASKS.md` link references. No manual step required.
   - **Actionable Outcome**: after archival, show: `[Archive] Phase {N} archived → archives/tasks/phase-{N}.md`.

### Dead-End Record (`Attempts`)

An approach tried and abandoned inside an open task is recorded in that task's own tracking entry **at the moment it is abandoned** (SC-8) — never reconstructed later — so a fresh session does not repeat it. The list of moments is closed:

1. A **Verify or QA failure** (Step 3.5) — recorded before the task is set `Blocked [!]`.
2. A **review verdict that returns work to Step 3** (3.4, 3.4b) — with the reviewer's reason.
3. An approach the executor **discards or reverts** on its own (Step 3).

The entry's `Attempts` is read at Task Start and again at every return to Step 3, before an approach is chosen.

Shape — a nested list on the entry, one physical line per dead end, created on the first one:

```plaintext
- **Attempts:**
  - {what was tried} → {why it failed}
```

- One line, no raw tool output: the command, its exit status and at most three findings, compressed into the line (Evidence Capsule, `context.md §Read Hygiene`).
- At most **five** entries; a sixth removes the oldest, because the newest failures are the ones a resuming session is most likely to re-enter.
- Entries are indented list items, so the column-0 field readers (`Status`, `Assignment`) can never mistake one for a field — even one that quotes a field label.
- A dead end that would bite **unrelated** future work — an anti-pattern rather than an episode — is promoted to `Blocking Constraints`: `node scripts/executor.js update-state --workspace={active-workspace} --constraint-title="{title}" --constraint-desc="{what must not be done and why}"`. Promotion is deliberate: that section is never pruned.
- Whatever precedes a `Blocked [!]` transition also stays in the entry's `Notes`, as before.

### Plan Completion (Succession Loop)

1. **Retro L2**: auto-run Level 2 (Full).
2. **Changelog L2**: compile and write the release entry, then display it verbatim. The user reviews release artifacts independently afterward — not via an inline Yes/No prompt. This preserves the C9 §9 release-artifact gate without re-introducing inline confirmation.
3. **Version Bump**: bump the **project's** release version file (`package.json`, `pyproject.toml`, `Cargo.toml`, or equivalent) per the changelog (Major/Minor/Patch). Do NOT modify `.version` — engine version is managed by `update-engine-meta` (C14) and is not a per-plan artifact.
4. **Finalize**: regenerate `CONTEXT.md`.

## Chore Lane

A change that alters no specified behaviour — a test for behaviour that exists, tooling, the environment, a licence, a dependency bump, housekeeping, a cleanup that keeps behaviour — is carried here as one recorded task with its check. It has no specification, no plan, no phase and no workbook entry, and it writes nothing of the plan or the specifications. It is reached by a quoted change that no task of the plan states (Argument Routing). The Pre-flight is `node scripts/executor.js check-prerequisites --json --workspace={active-workspace}` without `--require-tasks`: only the engine-integrity filter (C15) applies, since the guards that read a phase have nothing to read, and a project with no plan runs a chore.

1. **Test it against the specifications.** Search their text for a statement of behaviour, interface, figure or rule that the change would alter, add to or contradict: `node scripts/executor.js memory-query "{topic}"`, then read the cited lines; search the text directly when the index is unavailable. The change is a chore only when no such statement exists, it adds no behaviour a person using the product would notice, and it does not repair a defect (a defect is `/magicspec fix`'s). A test for behaviour a specification states passes this test, because the statement exists; a cleanup passes only when its check shows the behaviour unchanged. A change in doubt is not a chore.
2. **Hand it over when it fails the test.** Print `[Chore] Not a chore — {the statement it would alter, with its place, or the behaviour it adds}. Next: /magicspec goal "{change}".` Nothing is edited and nothing is recorded; the line is the whole result of the invocation.
3. **Name the check, then record the start.** Before the first edit, name the one check that shows the change done — a command and the result it must give, as a task's `Verify` does: the project's tests exit 0, the new test passes, a dependency resolves and the build passes, the file is present. Then record the chore in flight: `node scripts/executor.js update-state --workspace={active-workspace} --task="Chore: {title}" --next-action="Finish the chore {title}, then run its check"`.
4. **Do it.** `@role:coder` makes the smallest change that does it, with no scope creep. The Diff Review (3.4), the Instruction Diff Review (3.4b) when the diff touches AI-facing instruction text, and the QA Review (3.5) apply as written, the named check standing for `Verify`; one track, no orchestrator. A step that would apply only because behaviour changed (3.1 and 3.2) shows the change was not a chore: stop as in step 5.
5. **Run the check.** Cite it as an Evidence Capsule (`context.md §Read Hygiene`). A check that fails because behaviour a specification states changed shows the change was not neutral: undo this chore's own edits and hand it over as in step 2. A check that fails for another reason is worked on within the chore; a chore that cannot meet its check is not done — record `--decision="Chore open: {title} — {what blocks}"`, leave the change as it stands and end the run with that line.
6. **Record it done.** `node scripts/executor.js update-state --workspace={active-workspace} --task="Chore: {title}" --decision="Chore done: {title}. Check: {command}, exit {n}." --next-action="{the step the plan state computes}"`. No `Changes` field, phase frontmatter, changelog entry or archive is written for a chore, and `PLAN.md` and `TASKS.md` stay as they were. The Finalization Protocol applies as written.

A chore left in flight — a `Next Action` that reads *Finish the chore*, or on a set a `- Now: chore:` line — is resumed in this lane: step 1 runs again against the tree as it stands, then the work goes on. On a set the record is `memory/state.md`: `- Now: chore: {title}` at step 3, replaced at step 6 by `- Done: chore: {title} — {outcome}`, and an open chore is `- Open: chore: {title} — {what blocks}`; Select (step 2 of On a 4.0 Workspace) never gives such a line to a builder.

## Scope Path

`--scope {path}` keeps every edit of one invocation inside a path, for planned tasks and for a chore alike. The path is resolved against the project's root, written relative to it with forward slashes, and must lie inside the project and name neither the state folder nor the engine folder: one that does not is reported in one line and the run ends before any edit. A path that does not exist yet is accepted, since files may be created inside it. A folder is scoped with everything under it; a file alone.

- **What is an edit**: any change of a file by the agent — a write, an edit, a rename, a move, a deletion or a creation — by a tool or by a command. Reading is never limited. The exceptions, closed: the records of the engine's own workflows under the state folder (the workbooks, `STATE.md`, `memory/`), the ignored output of the project's own build and tests, and files outside the project's tree.
- **A blocked edit** is not made and is reported in one line, `[Scope] {path} — not edited: {file}.`; the work goes on inside the path.
- **A task that needs a file outside the path**: known at Select from the files its tracking entry names, it is not started and stays `Todo`, and the run goes on with the next task that fits. Found while building, the work done inside the path stays, the entry stays `In Progress` with one line in its `Notes`, `scope path {path}: needs {file}`, and the run ends. With no task that fits, the run ends with `[Scope] {path} — {N} tasks need files outside it: {files}`; a later `/magicspec run` without the path resumes them. The agent never widens the path, and a task is never set `Blocked [!]` because of it: the plan is not at fault.
- **It binds one invocation and is written nowhere**. A `freeze` guard held in the live memory (`guard.md`) binds as well, and an edit must be inside both.

## On a 4.0 Workspace

Taken when the resolved workspace's entry in `workspace.json` carries `"format": "4"`; the steps below replace the workflow steps above, and every other section of this body applies unchanged. On any other workspace this section is skipped.

`memory/state.md` takes the place of `STATE.md` and `update-state`. The ledger, the phase workbooks and their `Attempts`, the specification-status guards, phase archival and the retrospective's phase snapshot are 3.x only. A memory file that is missing is written from its template in `templates/set/`, without the template's comments and placeholder entries (`map.md` keeps its table header and no row).

1. **Pre-flight**: `node scripts/executor.js check-docs --workspace={active-workspace}`. A set with findings is not handed to a builder: end the run naming the stage that owns the findings (`spec`, `plan` or `task`). A finding that only a missing milestone causes — a placed change that names no milestone, a component or scope item no milestone covers — is the plan's to settle and holds back nothing the tasks already written build: the run goes on with them, and its finalization names `plan`.
2. **Select**: the task the argument names; otherwise the task of a `- Now:` line an earlier session left; otherwise the next ready task, which the `Next` line of `memory/state.md` names. A ready task is one not done whose `After` tasks are all done; the next is the one of the highest priority (`must`, `should`, `could`), ties to the order of the file. With none, name `/magicspec task {workspace}`.
3. **Start**: write `- Now: {task}` in `memory/state.md`, then run `node scripts/executor.js pack {task} --workspace={active-workspace}`.
4. **Build**: the builder — a fresh subagent where the host has one — receives the pack file the command names, the workspace and the `- Open:` lines of `memory/state.md` that name the task (the dead ends an earlier attempt recorded), and reads nothing else of the documents; an approach an Open line records as not holding is retried only with one line stating what is different this time, written into the `Done` or the new `Open` line. `@role:coder` builds what the task states; the reviews of Steps 3.1 to 3.6 above apply, the pack standing for the specification.
5. **Observe**: run every `Observe` of the task's `Done when` and compare its result with the expected one, exit status included. The task is done only when each holds.
6. **Record**: replace the `Now` line with `- Done: {task} — {outcome}`; a decision taken during the build is a `D{n}` of `memory/decisions.md`. A task that cannot be done is a `- Open: {task} — {what blocks}; {command}` line that ends with the one command resolving it — `/magicspec spec {workspace}` when the documents leave a question open, `/magicspec plan {workspace}` when the plan no longer fits — and the run ends naming that command. A line left without a command, such as one waiting for consent, is not a step for the finalization. This workflow changes no document of the set outside `memory/` except as step 7 states.
7. **Milestone end**: when every `must` and `should` task of a milestone is done and its `Observed by` holds on what was built — run as the profile's `observe` row says — list its open `could` tasks in the Backlog of `plan.md`, then run `node scripts/executor.js mark-built M{n} --workspace={active-workspace}`, which records the milestone and the map, sets its changes `built` and removes their `Was` lines. When it reports a change built, run `node scripts/executor.js check-log --workspace={active-workspace}`. An `Observed by` that does not hold is recorded as in step 6, as the line `- Open: M{n} — {what does not hold}; {command}` that ends with the command resolving it, so the finalization names that command and not the observation again.
8. **Continue** with the next ready task of a milestone that has its task file. With none, the finalization names the next step.

The Chore Lane and the Scope Path apply unchanged on a set. A `- Now:` line that names a chore goes to the chore lane at step 2, never to the pack of step 3. With `--scope {path}`, a task whose `Creates` lie outside the path is not ready for this invocation: it is skipped, stays as it was, and is listed in the `[Scope]` line the run ends with when no ready task fits.

## Finalization Protocol (Mandatory)

After all workflow steps (incl. Phase Completion or Plan Completion) and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=run --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with version bump + CHANGELOG entry) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script, after the step it summarizes and before the Completion Checklist. The demand is advice for whoever chooses the model: never a warning and never a condition of running.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/workspace.json`.

> **Note**: `Changelog L1` (Phase Completion) appends to `.magicspec/{ws}/CHANGELOG.md` — the internal phase journal. This Finalization Protocol appends to the **root** `CHANGELOG.md` — the user-facing release notes. Different audiences; no conflict.

## Run Completion Checklist

```
Checklist — {operation}
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Spec Stability: All active-phase specs confirmed Stable in INDEX.md before execution (the spec a `stabilizes:` task names excepted)
  ☐ Rules Parity: Current RULES.md version matches TASKS.md base; no drift warnings ignored
  ☐ TASKS.md read first; execution bound to spec section
  ☐ Task Start: the selected task's tracking entry read `In Progress` before execution began; its checklist line stayed `- [ ]`
  ☐ Dead-End Record: every abandoned approach (Verify/QA failure, review return, discard/revert) recorded in `Attempts` when it occurred
  ☐ Verify Criterion: task-specific command/check/evidence satisfied before Done
  ☐ Chore Lane: a quoted change no task states was tested against the specifications' text before any edit; one that alters, adds to or contradicts a specified behaviour, or is in doubt, was handed to `/magicspec goal` with nothing edited or recorded; a chore named its check before its first edit, recorded its start and its end in the live memory, wrote no phase, changelog, plan or specification
  ☐ Scope Path: with `--scope {path}`, no edit outside the path (the exceptions of Scope Path aside); a blocked edit reported in one line; a task that needed a file outside it left `Todo` or `In Progress`, never `Blocked [!]`; the path never widened
  ☐ Scenario upkeep (SM-4): a task that changed user-facing behaviour updated its affected scenarios in the same task; an out-of-date scenario recorded as the finding `scenario out of date`
  ☐ Interface (UI-6, UI-7): an interface task was implemented in the `ui-ux-designer` stance and looked at as its `Verify` line names, the method recorded in `Changes`
  ☐ Game (conditional): a game task was implemented in the `game-developer` stance — its scene first, seeded rules, machine checks at their thresholds — and what only a person can judge recorded as waiting for a playtest, never as passed, with nothing waiting for it
  ☐ QA Review: @role:test-engineer audit performed before marking tasks as Done
  ☐ Parallel: @role:orchestrator enforced; shared files serialized
  ☐ Role Registry: All referenced role IDs resolve to cards in roles/
  ☐ Handoff Integrity: Handoff chains declared by card frontmatter respected
  ☐ Status: TASKS.md Checklist / phase files / PLAN.md [x] synced
  ☐ Blockers: All Blocked tasks have Notes explaining [!] reason; next-step recommendation is `/magicspec plan` only — `/magicspec spec` never named directly
  ☐ Conclusion: Retro L1/L2 shot, Changelog L1/L2 written, project version bumped (project release file only — never .version), CONTEXT.md updated
  ☐ Engineer Posture (C25): tasks executed and narrated; no Yes/No approval prompts inline (user reviews release artifacts independently afterward)
  ☐ Decision Autonomy (C27): elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2, E4), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Replan** → `/magicspec plan`: Revalidate the plan against current specs; it names `/magicspec task` for the decomposition and starts nothing. Pre-Planning Stabilization auto-fixes mechanical drift; HALT with a single /magicspec spec recommendation only on substantive design gaps. Per `CONSTITUTION.md §5`, this is the SOLE user-visible next step after a phase — never propose /magicspec analyze or /magicspec spec proactively.
- **A change that alters specified behaviour** → `/magicspec goal`: the chore lane hands over a change that fails its test against the specifications, with the change as the goal's statement; nothing is written by this workflow.
