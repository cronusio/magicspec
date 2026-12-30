# Plan Workflow

This document explains how Magic SDD turns the documents of a workspace into a plan — which milestones build what, in what order, and what waits in the backlog — and how it replans.

## 1. Overview

The Plan Workflow sits between *Specification* (what to build) and *Task* (the atomic steps). It reads the components, the scope items, their priorities, the rules and the changes, and writes `plan.md`. It is also the one command for replanning: reordering, postponing or splitting milestones, and revalidating the plan after the documents change.

**Triggers:** *"Create plan"*, *"Generate plan"*, *"Update plan"*, *"Replan"*, *"Revalidate the plan"*, *"Reorder milestones"*, *"Postpone a milestone"*, *"Move a milestone"*, *"Split a milestone"*.

**Slash command:** `/magicspec plan [arg]`

> **Full implementation:** `skills/magicspec/workflows/plan.md` — the engine reads this file before executing any steps.

Key Goals:

- **Nothing left out**: every component, scope item, rule and placed change is planned or waits in the backlog with its reason.
- **One Owner**: `plan` writes `plan.md` and never a task file; `/magicspec task` writes the task files.
- **A Stage of Its Own**: planning ends by recording the plan and naming the next command, so you can switch to a different model before decomposing.

## 2. Argument Routing

| Input | Mode | Behavior |
| --- | --- | --- |
| *(empty)* | Revalidation | Resolve the workspace and re-evaluate the whole plan against the current documents and rules |
| `{workspace}` | Scoped | The same, for that workspace |
| `"text"` | Guided | Interpret the text as an order or membership directive: "postpone M4", "move the authentication milestone before the API", "split M2", "only the new changes" |
| `{workspace} "text"` | Scoped + Guided | The directive applied within the workspace |
| `apply review [{id}] ["{choice}"]` | Review application | Write the recommendations of a plan review that you accept |

```
/magicspec plan                              # Revalidate the plan for the resolved workspace
/magicspec plan {workspace}                  # Scoped to one workspace
/magicspec plan "postpone M4"                # Guided replanning
/magicspec plan apply review R2              # Apply a plan review
```

> **Disambiguation**: If an unquoted word matches a workspace name, the workspace takes priority. Wrap it in quotes to force directive interpretation.
> **A directive about decomposition** ("decompose M2", "smaller tasks") belongs to `/magicspec task`; this workflow names that command and writes nothing.

## 3. What the Plan Records

`plan.md` is the strategic file. Each milestone states what it closes, extends or revises, what it needs and how it is observed; each backlog item states why it waits. The first milestone is observed by running the product, and every rule of `rules.md` gains its `From` line naming the milestone from which it holds. A milestone recorded as done (a `- Done: M{n}` line in `memory/state.md`) is never edited: later changes are planned as new milestones appended at the end.

## 4. Key Workflow Steps

### 4.1 Pre-flight

`check-docs` verifies the set first. A finding that another stage owns, or a set with no stack layer, ends the run naming `/magicspec spec` with nothing written. A question a unit leaves open is no such finding: it holds back the task that needs the unit, not the plan.

### 4.2 First Plan and Replan

**First plan** (no milestone yet): milestones from the components, the scope items and their priorities.

**Replan**: each placed change with no milestone gets one appended at the end and is named under its `Built by`; a change whose parts have to be handed out apart, such as a new form and the later removal of the old one, gets one for each part. A milestone not done whose task file is already written and that the replan extends or revises gets an open item that makes `/magicspec task` write its missing tasks.

### 4.3 Planning Audit

Before the plan is written, the planner role reviews the draft for:

- **Optimism Bias**: Have the milestones been sized too small for the work their components hold?
- **Hidden Dependencies**: Are the milestones truly independent where the plan says so?
- **Cascade Risk**: If a critical component fails early, which milestones are blocked?
- **Order**: Is what could overturn a milestone tried before it? Does everything that is replaced have an end, and does the removal of what others still rely on wait for its release? Is the product built and started on every kind of place the scope names before a person first uses it? What the answer asks for stands in the plan, as a milestone or a backlog line.
- **Plan check**: the draft is compared with the plan of every other workspace for an ordering conflict, a contradiction, a duplicate definition or an interaction gap. A finding that can only be resolved by changing a unit halts planning once with a single recommendation, `/magicspec spec`, because planning writes no unit. The check ends with one line: `[Coherence] {N} artifacts compared — {k} findings`.

### 4.4 Applying a Review

`apply review` reads a record of `/magicspec review plan` and applies its recommendations, each tested against the plan as it stands: a stale, superseded or already applied one is reported and not applied, and one the planning audit rejects is reported with its reason. The record is never rewritten.

## 5. Where the Stage Ends

Planning does not start decomposition. It writes `plan.md` and its marks (`Built by` of changes, `From` of rules, open items), refreshes the wiki, finalizes and names the next step with the reasoning it takes — after a first plan, `Next: /magicspec task {workspace} — standard reasoning`; a replan that changed no milestone's tasks names what the workspace was already waiting for. You may type it at once, in a new session, or after switching to another model. The only things that continue past the end of a stage are the `goal` command and a request whose own words asked for the following stage too.

## 6. Plan Completion Checklist

After every planning session, the engine verifies:

- A finding of a unit ended the run with `/magicspec spec` named and nothing written.
- Every component, scope item, rule and placed change is planned or waits in the backlog with its reason.
- Done milestones are untouched; a revised milestone with written tasks carries its open item.
- The draft was reviewed by the planner role and compared with the other workspaces' plans.
- Only `plan.md` and its marks were written; no task file and no unit text changed.
- The wiki was refreshed; the next command was named, not started.

## Sync Note

Synchronized with engine workflows on 2026-12-30 (v4.1.291).
