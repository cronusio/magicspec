# Task Workflow

This document explains how Magic SDD decomposes a milestone into atomic tasks.

## 1. Overview

The Task Workflow is the bridge between *Planning* (which milestones are built in which order) and *Execution* (the tasks that build them). It reads the next milestone of the plan and writes its task file, `stack/{stack}/tasks/M{n}.md`, which `/magicspec run` executes. The plan itself — milestones, order, backlog, replanning — is `/magicspec plan` ([Plan Workflow](plan.md)).

**Triggers:** *"Generate tasks"*, *"Create tasks"*, *"Update tasks"*, *"Sync tasks"*, *"Decompose the milestone"*, *"Break down the milestone"*, *"Smaller tasks"*.

**Slash command:** `/magicspec task [arg]`

> **Full implementation:** `skills/magicspec/workflows/task.md` — the engine reads this file before executing any steps.

Key Goals:

- **Atomicity**: every task fits one pack of one builder.
- **One owner**: every binding unit of a milestone is built by exactly one task.
- **Observable completion**: every task states under `Done when` what is observed and the result expected, and names its tests under `Creates`.
- **Honest Handoffs**: a plan that cannot be decomposed as it stands goes back to `/magicspec plan` with the reason, never repaired here.

## 2. Argument Routing

| Input | Mode | Behavior |
| --- | --- | --- |
| *(empty)* | Next milestone | Decompose the next milestone, and every change that waits for tasks |
| `{workspace}` | Scoped | The same, in that workspace |
| `update` | Plan alias | Reserved keyword (also `{workspace} update`): the plan's revalidation, kept for habit — it runs `/magicspec plan` and says so |
| `"text"` | Guided | Interpret text as a decomposition directive (focus, instruction, filter) |
| `{workspace} "text"` | Scoped + Guided | Directive applied within workspace scope |

```
/magicspec task                              # Decompose the next milestone
/magicspec task {workspace}                  # Scoped to one workspace
/magicspec task "decompose M3 in more detail"  # Guided decomposition
/magicspec task docs "validation tasks only" # Scoped + guided
```

> **Disambiguation**: If an unquoted word matches a workspace name, the workspace takes priority. Wrap it in quotes to force directive interpretation (this also turns `update` into a directive).
> **A directive about order or membership** ("postpone", "move before", "split a milestone") belongs to `/magicspec plan`; this workflow names that command and writes nothing.

## 3. Core Invariants

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain |
| 2 | **Milestone Integrity** | Account for every unit and change a selected milestone builds before decomposing |
| 3 | **Auto-Init** | Silently creates the `.magicspec/` structure if missing; preserves user intent across sub-delegation |
| 4 | **Logic Guards** | Auto-Decompose, One Stage, Findings Go Back, T4 Capture |
| 5 | **Engine Integrity** | Checksums validated and updated after any change of the engine folder |

## 4. Reading Economy

Read economy is guidance, not a measurement: the agent has no reliable reading of its own context-window fill, so no tier or percentage is used.

- Prefer the wiki and the live lines of `memory/state.md` before broad scans; read the units a milestone names rather than whole documents.
- Once a context begins with a summary standing in for earlier turns, re-ground on the live lines of `memory/state.md` and the task files rather than on the summary.

## 5. The Task File

One file per milestone holds its tasks, written from the template of the engine folder. Task addresses are `M{n}.T{k}`. Each task states:

- **Builds** — the units (and so the bindings) it realizes.
- **After** — the tasks it needs first: one whose files, interface or result it builds on. An order in the words of the request is not a dependency, and tasks that need nothing of each other are left unlinked so that they can run side by side.
- **Context** — what else its builder reads, including a change it builds.
- **Creates** — the files it adds, its tests among them.
- **Done when** — each observation with the way to make it and the result expected.

The task files of done milestones stay as written. A replan that extends a milestone adds the missing tasks to its file.

## 6. Key Workflow Steps

### 6.1 The Gate

`check-docs` runs before anything is written. A plan with no milestone, or a finding in `plan.md`, ends the run naming `/magicspec plan {workspace}`; another finding names `/magicspec spec {workspace}`; in both cases nothing is written.

### 6.2 Selection and Splitting

The run takes every milestone that builds a placed change and has no task file, every milestone a replan handed back, every task a run handed back because its text lacked something or cut the work wrongly, and the next milestone of the highest priority whose `Needs` are done. A binding unit too large for one task is split first: the part built first keeps the address, each other part takes a new one.

### 6.3 Decomposition

The planner role reviews the tasks and cuts work by its shape: a change of structure that prepares another stands alone before it; a change many places need is added beside the old form, moved over in groups and then removed; behaviour that exists is recorded as checks before it is rewritten; a task that removes something also rewrites the tests that would go on passing without it; handing out a change of stored data is a task of its own, with its way back made first; a part that could overturn the plan is tried first, by a task that leaves an answer and not its code. A milestone that changes user-facing behaviour gets tasks that write or update its scenarios; a task that builds an interface gets a design acceptance that names how the result is looked at; a game task keeps what a machine checks apart from what waits for a playtest. The task text — the instructions `/magicspec run` executes — is then reviewed by the prompt-engineer role.

### 6.4 Pack and Check

`pack` computes what the builder of each task will read. A task that lists a rule of its stack also gets the text of the project rules which that rule realizes, so the task file need not name them. A task over the budget is split, and a task whose pack holds an `- Open:` question is reported not ready and recorded in `memory/state.md` with `/magicspec spec {workspace}` as the command that resolves it. It waits alone: `/magicspec run` builds the other tasks. `check-docs` runs again at the end.

### 6.5 Findings Go Back

When a milestone cannot be decomposed as planned — a component too large for one milestone, a dependency the plan does not state, an order the tasks contradict, a unit whose content leaves a task without a verifiable outcome — the engine changes nothing in the plan. It decomposes what the finding does not touch, records the finding as an `- Open:` line in `memory/state.md` that ends with `/magicspec plan {workspace}` (or `/magicspec spec {workspace}` when a unit must change) and ends naming it. A gap that stops no task, such as something replaced that nothing retires, is recorded the same way, and `/magicspec run` stays the next command.

## 7. One Stage per Command

Task decomposition ends by naming `/magicspec run` and how much reasoning it takes while a task is ready, otherwise the command that resolves what holds it; it does not start it. The task files are the run's only source of truth, so you may open a new chat or switch the model before running `/magicspec run`. `/magicspec goal` runs the stages without pausing.

## 8. Task Completion Checklist

After every task session, the engine verifies:

- A finding of the plan or of a unit ended the run with the owning command named and nothing written.
- Every binding unit of the milestone is built by exactly one task.
- Every task states observable results and names its tests.
- Every task was packed; an oversized one split, one with an open question recorded as an open item that ends with `/magicspec spec {workspace}`.
- Only task files and `memory/` were written; `plan.md` was not.
- The next command was named, not started.

## Sync Note

Synchronized with engine workflows on 2026-12-30 (v4.1.289).
