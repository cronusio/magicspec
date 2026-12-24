# Status — Session Resume Briefing

This document explains the Status workflow, the read-only command that tells you where a project stands and which single command to run next.

## 1. Overview

After a break — a new session, a context reset, a week away — the question is always the same: what was I doing, what blocks me, what do I run now. Answering it by hand means reading the live memory, the plan and the checker's findings and reconciling them. The Status workflow does that reconciliation and renders a single briefing.

**Triggers:** `/magicspec status [arg]`, *"Where am I"*, *"What's next"*, *"Project status"*, *"Resume briefing"*.

**Slash command:** `/magicspec status [workspace]`

`/magicspec status retro [{range}] [save]` renders a retrospective over a range (`14d` by default) from the version-control history, the task outcomes and the records; it names what in the project's surroundings would have prevented a trouble and calls `unknown` what no record holds; with `save` it is also appended to the workspace's `RETROSPECTIVE.md`.

> **Full implementation:** `skills/magicspec/workflows/status.md` — the engine reads this file before executing any steps.

Key Goals:

- **Position**: what is in flight, what comes next, which goal is recorded.
- **Obstruction**: open items and checker findings surfaced before you resume, not after you hit them.
- **Direction**: exactly one recommended next command — `/magicspec goal` first while a recorded goal still has a criterion that is not met — with the reason it was chosen — or, when every milestone is done and no work is waiting, a one-clause statement that nothing is pending and no command.
- **Purity**: the command changes nothing — no writes, no version bump, no finalize — except a retrospective the person asks to save.

## 2. Read-Only Guarantee

The briefing has no write path at all: it does not touch `.magicspec/`, the engine folder or any project file; it suggests no commit; it never creates `memory/state.md` even when one is missing. The one write of the workflow is `retro … save`.

Two consequences follow from that purity:

- Status is exempt from the engine upgrade-detection rule's prompt. Version drift is rendered as an informational line inside the briefing rather than a recommendation to stop and re-validate.
- Status is exempt from the post-workflow state update every other workflow performs. Running it never advances the session record.

## 3. Briefing Layout

The briefing always renders in this fixed order. A section whose source is unreadable degrades to `{section}: unavailable ({reason})` rather than aborting the briefing.

| # | Section | Source |
| ---: | --- | --- |
| 1 | **Header** — the workspace | `workspace.json` |
| 2 | **Position** — the `Now` and `Next` lines, the `Now` line first, a line the live state does not hold shown as `none`, and the resume line; a recorded goal adds one line, `Goal: {scope} — {met} met, {open} open, {blocked} blocked` (or `done`) | `memory/state.md`, `memory/goal.md` |
| 3 | **Progress** — the milestones done, of all of them | `plan.md`, `memory/state.md` |
| 4 | **Blockers** — the `Open` lines, then the checker's findings, each with the command of the stage that owns it | `memory/state.md`, `check-docs` |
| 5 | **Recent Decisions** — the last three | `memory/decisions.md` |
| 6 | **Engine line** — local engine version against the snapshot | the engine's `.version`, `workspace.json` |
| 7 | **Next** — one command with a one-line rationale | computed |

The final line follows the Decision Record format:

```
[DR] Next: {command} — {criterion}. (Override: any /magicspec <command> command)
```

One command, never a menu. If you disagree, you run something else — the override hint says so explicitly.

## 4. How Next Is Chosen

`/magicspec goal` while a recorded goal is not met; then a `Next` line you wrote yourself; then the first stage the set is waiting for:

| State of the set | Next |
| --- | --- |
| No `product.md`, or no stack layer | `/magicspec spec` |
| No milestone, or a placed change without one | `/magicspec plan` |
| A placed change whose milestone has no task file | `/magicspec task` |
| A task is ready: not done, nothing before it open, and no open item of its own ending with a command | `/magicspec run` |
| An open item of a task or a milestone ends with a command | that command |
| A milestone without its task file | `/magicspec task` |
| A milestone is not done | `/magicspec run` |
| Every milestone done, and a failed scenario step not run again since its repair | `/magicspec simulate` |
| Every milestone done | nothing pending |

## 5. Degraded and Special States

| State | Behavior |
| --- | --- |
| **`memory/state.md` missing** | The documents of the set that exist are briefed, no task counting as done; status creates nothing |
| **In-flight session** | An interrupted command, a task in flight or a recorded goal surface the resume line, ending with `/magicspec resume` |
| **Engine drift** | `Engine: {local} (snapshot {snap} — drift; /magicspec analyze revalidates)`. Informational; the briefing proceeds |
| **Multiple workspaces** | The resolved workspace is rendered in full, followed by a one-line footer listing the others with their statuses |

## 6. Workspace Targeting

With no argument the workspace resolves through the standard priority chain. Pass a name to override:

```
/magicspec status                # Resolved workspace
/magicspec status {workspace}    # Explicit workspace
```

## 7. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Run** (`run.md`) | Primary source — status reports the position `run` last wrote |
| **Task** (`task.md`) | Writes the task files whose ready tasks the briefing names |
| **Analyze** (`analyze.md`) | Referenced — the engine line points at analysis when the snapshot has drifted |
| **Resume** (`resume.md`) | Status reports; `/magicspec resume` continues what a session left unfinished ([Resume](resume.md)) |

## Sync Note

Synchronized with engine workflows on 2026-12-24 (v4.1.272).
