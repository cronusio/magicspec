# Guard — The Limits of a Session

This document explains the Guard workflow: the command that sets advisory limits every other command of the session obeys.

## 1. Overview

**Triggers:** *"Be careful"*, *"Careful mode"*, *"Warn me before anything destructive"*, *"Only touch the files in this folder"*, *"Freeze this directory"*, *"Don't edit anything outside {path}"*, *"Lift the guard"*, *"Guard off"*, *"What is guarded"*.

**Slash command:** `/magicspec guard [mode]`

> **Full implementation:** `skills/magicspec/workflows/guard.md` — the engine reads this file before executing any steps.

| Mode | Effect |
| --- | --- |
| *(none)* | Shows the guard that holds and changes nothing |
| `careful` | Before a command that destroys what version control cannot recover — deleting files, discarding changes, dropping data, overwriting in place — the agent stops and asks one consent question, the safer form as its default |
| `freeze {path}` | Every edit stays inside the path; an edit outside it is stopped and reported |
| `off` | Clears both limits |

## 2. Where the Guard Lives

The guard is written into the workspace's live memory (`STATE.md`) and nothing else. Every command reads it and obeys it. Where the host has a hook that runs before a tool call and reads the state, the hook enforces it; otherwise the guard is advisory, and the report says which.

## 3. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Run** and **Fix** (`run.md`, `fix.md`) | `--scope {path}` limits one invocation; `guard freeze` limits the session |
| **Ship** (`ship.md`) | Its stages obey `careful` like any other command |

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) the guard is kept in `memory/state.md` as the lines `- Guard: careful` and `- Guard: freeze {path}`, after the last `Open` line; `off` removes them.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.35).
