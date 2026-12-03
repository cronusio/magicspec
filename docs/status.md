# Status — Session Resume Briefing

This document explains the Status workflow, the read-only command that tells you where a project stands and which single command to run next.

## 1. Overview

After a break — a new session, a context reset, a week away — the question is always the same: what was I doing, what blocks me, what do I run now. Answering it by hand means reading `STATE.md`, `TASKS.md`, `PLAN.md`, and `INDEX.md` and reconciling them. The Status workflow does that reconciliation and renders a single briefing.

**Triggers:** `/magicspec status [arg]`, *"Where am I"*, *"What's next"*, *"Project status"*, *"Resume briefing"*.

**Slash command:** `/magicspec status [workspace]`

`/magicspec status retro [{range}] [save]` renders a retrospective over a range (`14d` by default) from the version-control history, the task state and the records; with `save` it is also appended to the workspace's `RETROSPECTIVE.md`.

> **Full implementation:** `skills/magicspec/workflows/status.md` — the engine reads this file before executing any steps.

Key Goals:

- **Position**: what was last done, which spec is active, what phase the plan is in.
- **Obstruction**: blockers and blocking constraints surfaced before you resume, not after you hit them.
- **Direction**: exactly one recommended next command — `/magicspec goal` first while a recorded goal still has a criterion that is not met — with the reason it was chosen — or, when the plan is complete and no work is waiting, a one-clause statement that nothing is pending and no command.
- **Purity**: the command changes nothing — no writes, no version bump, no finalize — except a retrospective the person asks to save.

## 2. Read-Only Guarantee

The briefing has no write path at all: it does not touch `.magicspec/`, `skills/magicspec/`, or any project file; it suggests no commit; it never creates `STATE.md` even when one is missing. The one write of the workflow is `retro … save`, which appends the retrospective to `RETROSPECTIVE.md` and writes nothing else.

Two consequences follow from that purity:

- Status is exempt from the engine upgrade-detection rule's prompt. Version drift is rendered as an informational line inside the briefing rather than a recommendation to stop and re-validate.
- Status is exempt from the post-workflow state update every other workflow performs. Running it never advances the session record.

## 3. Briefing Layout

The briefing always renders in this fixed order. A section whose source is unreadable degrades to `{section}: unavailable ({reason})` rather than aborting the briefing.

| # | Section | Source |
| ---: | --- | --- |
| 1 | **Header** — workspace, status, phase, last updated | `STATE.md` |
| 2 | **Position** — current or last task ID and title, active spec; a recorded goal adds one line, `Goal: {scope} — {met} met, {open} open, {blocked} blocked` (or `done`), and nothing else is shown for it | `STATE.md` Current Position and `## Goal` |
| 3 | **Progress** — phase and overall progress bars | `STATE.md` Progress |
| 4 | **Blockers & Blocking Constraints** — both surfaced; constraints are mandatory reading | `STATE.md` |
| 5 | **Recent Decisions** — last three entries | `STATE.md` |
| 6 | **Engine line** — local engine version against the registry snapshot | `skills/magicspec/.version`, `INDEX.md` |
| 7 | **Next** — one command with a one-line rationale | computed |

The final line follows the Decision Record format:

```
[DR] Next: {command} — {criterion}. (Override: any /magicspec <command> command)
```

One command, never a menu. If you disagree, you run something else — the override hint says so explicitly.

## 4. Degraded and Special States

| State | Behavior |
| --- | --- |
| **`STATE.md` missing** | Bootstrap briefing: registry summary from `INDEX.md` (spec counts and statuses) plus one recommendation by pipeline order — `/magicspec spec` for an empty registry (planning halts on one), `/magicspec plan` when the plan does not hold the registered specifications, and so on. The first command that updates live memory creates the missing file; status still creates nothing. |
| **In-flight session** | An interrupted command, a task recorded `In Progress` or a recorded goal surface the resume line — the command and its last checkpoint, the recorded next action and the dead ends already recorded against the task, and the goal with its criteria counts — ending with `/magicspec resume`. |
| **Engine drift** | `Engine: {local} (snapshot {snap} — drift; /magicspec analyze revalidates)`. Informational; the briefing proceeds. |
| **Multiple workspaces** | The resolved workspace is rendered in full, followed by a one-line footer listing the others with their statuses. |

## 5. Workspace Targeting

With no argument the workspace resolves through the standard priority chain. Pass a name to override:

```
/magicspec status                # Resolved workspace
/magicspec status {workspace}    # Explicit workspace
```

## 6. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Run** (`run.md`) | Primary source — status reports the position `run` last wrote |
| **Task** (`task.md`) | Primary source — the active phase and its checklist |
| **Analyze** (`analyze.md`) | Referenced — the engine line points at analysis when the snapshot has drifted |
| **Resume** (`resume.md`) | Status reports; `/magicspec resume` continues what a session left unfinished ([Resume](resume.md)) |

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) the briefing reads `memory/state.md` (the `Now` and `Next` lines), `memory/goal.md`, `plan.md`, `memory/decisions.md` and the checker's findings, and still writes nothing.

- **Progress** counts the milestones that have a `- Done:` line.
- **Blockers** lists the `Open` lines, then the checker's findings, each with the command of the stage that owns it.
- **Next** is `/magicspec goal` while a recorded goal is not met. Otherwise it is the first stage the set is waiting for: `spec` with no `product.md`, `plan` with no milestone or a placed change without one, `task` for a milestone without its task file, `run` while a task is ready.

`retro` takes a milestone `M{n}` as its range as well, and reads `memory/` instead of the task ledger.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.35).
