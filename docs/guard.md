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

The guard is written into the workspace's live memory, `memory/state.md`, as the lines `- Guard: careful` and `- Guard: freeze {path}` after the last `Open` line, and nowhere else; `off` removes them. Every command reads it and obeys it. Where the host has a hook that runs before a tool call and reads the state, the hook enforces it; otherwise the guard is advisory, and the report says which.

An act with no way back waits for your yes in every session, with or without a guard: that is a rule of the constitution. `careful` adds a warning before every command of its classes.

## 3. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Run** and **Fix** (`run.md`, `fix.md`) | `--scope {path}` limits one invocation; `guard freeze` limits the session |
| **Ship** (`ship.md`) | Its stages obey `careful` like any other command |

## Sync Note

Synchronized with engine workflows on 2026-12-25 (v4.1.276).
