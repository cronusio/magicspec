# Execution & Run Workflow

This document explains the process of carrying out implementation tasks within the Magic SDD engine.

## 1. Overview

The Run Workflow is the execution engine of Magic SDD. It reads the atomic tasks defined in `.magicspec/TASKS.md` and coordinates their implementation while maintaining project state and a high-fidelity audit trail.

**Triggers:** *"Start tasks"*, *"Next task"*, *"Continue"*, *"Start parallel execution"*, *"Launch agents"*, *"Implement"*, *"Apply"*, *"Run"*, *"Execute"*, *"Start work"*.

**Slash command:** `/magicspec run [arg]`

> **Full implementation:** `skills/magicspec/workflows/run.md` — the engine reads this file before executing any steps.

Key Goals:

- **Scope Compliance**: Implementation strictly follows the approved specification.
- **Code Quality**: Enforces design principles (SOLID, DRY, KISS, YAGNI) and stack-specific standards.
- **Mandatory Testing**: All new or modified logic covered by automated tests.
- **State Integrity**: Task statuses in `TASKS.md` and `PLAN.md` synced after every operation.
- **Maximum Automation**: Post-implementation logic (changelogs, retrospectives, version bumps) runs autonomously.

## 2. Argument Routing

| Input | Mode | Behavior |
| --- | --- | --- |
| *(empty)* | Full | Resolve workspace automatically, execute next available task(s) |
| `{workspace}` | Scoped | Execute tasks only from that workspace's `TASKS.md` |
| `"text"` | Directed | Interpret text as execution directive (task ID, phase, or focus) |
| `{workspace} "text"` | Scoped + Directed | Directive applied within workspace scope |

```
/magicspec run                                 # Full execution across all workspaces
/magicspec run {workspace}                     # Scoped execution within a workspace
/magicspec run "T-1A01"                        # Execute a specific task by ID
/magicspec run "phase-2"                       # Execute all Todo tasks in a specific phase
/magicspec run docs "validation only"          # Scoped + directed execution
```

> **Disambiguation**: If an unquoted word matches a workspace name, workspace takes priority. Wrap in quotes to force directive interpretation.
> **Handoff Propagation**: When re-planning is needed, the engine recommends `/magicspec plan {workspace}` to preserve scope.

## 3. Core Invariants

The engine enforces 6 mandatory invariants during every execution:

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain |
| 2 | **Rules First** | Read `RULES.md` before any code edit; adhere to project conventions |
| 2.5 | **Live Memory (STATE.md)** | Read STATE.md before execution; display blockers; update after every task transition |
| 3 | **Auto-Init** | Silently creates `.magicspec/` structure if missing |
| 4 | **Logic Guards** | Dependency, Mode, Sync, Quarantine (C12), Spec Stability, Phantom Spec, Stabilizing exception (C12.1), Bootstrap exception, Pause Propagation |
| 5 | **Zero-Prompt Automation (C9)** | Skip all routine confirmations; execute sequences autonomously |
| 6 | **Engine Integrity (C14)** | Checksums validated and updated after any `skills/magicspec/` modification |

### Live Memory (STATE.md)

STATE.md is a live project state digest read before every execution session:

- **Blockers**: If non-empty, displayed before proceeding.
- **Blocking Constraints**: Each `[C-NNN]` confirmed before execution.
- **Work in flight** (a task marked `In Progress`): Triggers Resume Detection for seamless session continuity — automatically, with no command to type.
- **Updates**: STATE.md is updated after every task transition (`Done` / `Blocked`) and phase completion.
- **Task Start**: Before execution begins, the selected task's tracking entry is marked `In Progress`, so an interrupted session leaves a visible trace and a resuming one finds the task: Select takes a task left in flight — one no track of the current invocation is executing — before any `Todo` task.
- **Dead ends**: An approach tried and abandoned (a failed check, a review that sent the work back, a reverted change) is recorded as one line in the task's `Attempts` field, so a fresh session does not repeat it.
- **Interrupted command**: while a command that writes runs, it records its completed steps in an untracked file; a record left behind is reported at the next session start and continued by [`/magicspec resume`](resume.md).
- **Checkpoint**: When a workflow reports `checkpoint saved`, ending the session loses nothing — a new one resumes from STATE.md.

## 4. Execution Modes

| Mode | Role | Process |
| --- | --- | --- |
| **Sequential** | Mono-Agent | Picks next `Todo` → Executes → Updates `Done` → Repeats |
| **Parallel** | Manager | Reads tasks + associated spec sections → Detects shared-file conflicts → Assigns tracks → Syncs PLAN.md |
| **Parallel** | Developer | Track owner → Executes in order → Reports `Done/Blocked` → Waits for next assignment |

Default is **Parallel mode (C3)**. If mode is absent from `RULES.md §7`, Parallel is assumed.

> **Shared-Constraint Detection**: In Parallel mode, the Manager reads task descriptions *and* associated spec sections. If two tasks reference a shared file — even when only visible in the spec body — those tasks are serialized to prevent race conditions.

## 5. Key Workflow Steps

### 5.1 Pre-flight

Validates project state before execution:

- **C15 Filter**: Checksums and registry integrity. In-scope issues → **HALT**.
- **Bootstrap Detection**: If `PLAN.md` contains `[Bootstrap]` markers, warns that specs are not yet Stable. A `[Bootstrap]` task runs against its `Draft` spec: the guards that demand `Stable` (Quarantine, Spec Stability, the Mid-Run check, the orchestrator's re-read) hold it to the status the spec and its L1 parent had when the task started (Bootstrap exception).
- **Spec Stability Spot-Check**: For each spec referenced by a `Todo` task, confirms status = `Stable` in `INDEX.md`. A task flagged `stabilizes:` is exempt for the spec its flag names (Stabilizing exception, C12.1) — its work is what makes that spec `Stable`.
- **File-Header Parity**: Spec file headers must match `INDEX.md` (status, version). For L2 specs, verification includes L1 parent headers (including cross-workspace parents).

### 5.2 Execute & QA Review (C24 — Tester Persona)

After implementation and before marking work as `Done`, the engine adopts a **Tester Persona** to review:

- **Spec Boundary**: Does the implementation stay within the assigned spec section?
- **Edge Cases**: Are error states, boundary inputs, and null/empty conditions handled?
- **Side Effects**: Does the change affect files or state outside the spec's declared scope?
- **Regression Risk**: Could this break any already-`Done` tasks in the current phase?

If any check fails → task status set to `Blocked [!]` with reason. Execution does not proceed to Update.

### 5.3 Mid-Run Stability Check

Before committing any task as `Done`, the engine re-verifies the target spec is still `Stable` in `INDEX.md` and confirms file header parity. This also recursively includes the spec's L1 parent. Demotion or drift → **HALT** that track. A task flagged `stabilizes:` or marked `[Bootstrap]` is held to the status its spec had when the task started, instead of `Stable`; reaching `Stable` does not halt it.

### 5.4 Update

After each task completes:

- **STATE Sync**: STATE.md updated via executor script before touching TASKS.md.
- **Task Status**: The tracking entry moves `In Progress` → `Done` (or `Blocked [!]`); the TASKS.md Phase Checklist line is ticked when `Done`.
- **Plan Sync**: Completed specs/phases → `[x]` in `PLAN.md`.
- **Change Record**: 1-line summary in the task's `Changes` field.
- **Handoff**: If the spec is ambiguous or a drift signal appears → **HALT** with exactly one recommended command, `/magicspec plan {workspace}`. `/magicspec spec` is never named from the run; it surfaces only when `/magicspec plan` itself cannot resolve the gap.

### 5.5 Blocked Task Escalation

If a task encounters ambiguous instructions or missing details, the agent marks it `Blocked`, records the reason in the task's `Notes` and halts with that single `/magicspec plan {workspace}` recommendation. `/magicspec plan` then ends with the one `/magicspec spec` step when the reason is a specification gap; the specification is amended there, and the blocked task is released once its cause is resolved.

**Pause Propagation**: When a task becomes `Blocked [!]` and no `Todo` tasks remain in the current phase, STATE.md is automatically updated to `Blocked` status and the engine recommends `/magicspec plan {workspace}` to revalidate the plan.

## 6. Lifecycle & Conclusion

### Phase Completion

- **Retro L1**: Auto-run Level 1 (snapshot) retrospective.
- **Changelog L1**: Append phase changelog entry extracted from Done task `Changes` fields.
- **Frontmatter Update**: Update `phase-{N}.md` YAML: set `status: Done`, fill `provides`, `key_files`, `patterns_established`, `duration_minutes`.
- **STATE.md Update**: Advance to next phase.

### Plan Completion

- **Retro L2**: Auto-run Level 2 (Full) retrospective.
- **Changelog L2**: Compile and write the release entry, then display it verbatim. You review it afterwards; there is no inline Yes/No prompt.
- **Version Bump**: Bump the project's own release version file (`package.json`, `pyproject.toml`, `Cargo.toml` or the like) per the changelog (Major/Minor/Patch). The engine's `.version` is never touched.
- **Finalize**: Regenerate `CONTEXT.md`.

## 7. One Stage per Command

The run ends by naming the next command and how much reasoning it takes; it does not start it. Because state is checkpointed after every workflow, you may open a new chat or switch the model before the next phase or before returning to specification or planning, and lose nothing: if work was left in flight, the next session opens with a one-line resume report. `/magicspec goal` runs the stages without pausing.

## 8. Run Completion Checklist

After every execution cycle, the engine verifies:

- Spec Stability: all active-phase specs confirmed Stable before execution (the spec a `stabilizes:` task names and the `Draft` specs of `[Bootstrap]` tasks excepted)
- Rules Parity: current RULES.md version matches TASKS.md base
- TASKS.md read first; execution bound to spec section
- C24 QA Review: internal "Tester" audit performed before marking tasks Done
- Parallel: Manager role enforced; shared files serialized
- Status: TASKS.md / phase files / PLAN.md `[x]` synced
- Blockers: all Blocked tasks have notes explaining handoff
- Conclusion: Retro L1/L2 run, Changelog L1/L2 written, manifests bumped, CONTEXT.md updated

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) `memory/state.md` takes the place of `STATE.md`; the ledger, the phase workbooks, the specification-status guards and phase archival are 3.x only.

- **Pre-flight**: `check-docs`. A set with findings is not handed to a builder.
- **Select**: the task you name, otherwise the `- Now:` task an earlier session left, otherwise the next ready task (not done, its `After` tasks done, highest priority first).
- **Build**: the builder receives the pack of the task and reads nothing else of the documents. The task is done only when every `Observe` of its `Done when` holds.
- **Record**: `- Done: {task} — {outcome}` in `memory/state.md`, decisions in `memory/decisions.md`. A task that cannot be done is an `- Open:` line that ends with the command that resolves it.
- **Milestone end**: when every `must` and `should` task is done and the milestone's `Observed by` holds, `mark-built` records it, adds the new components to `memory/map.md` and sets its changes `built`.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.34).
