# Review — Judging Without Changing

This document explains the Review workflow: the command that judges an idea, a specification, the plan or a diff before it is accepted, and changes nothing but its own record.

## 1. Overview

**Triggers:** *"Review this"*, *"Review the idea"*, *"Review the specification"*, *"Review the plan"*, *"Review my changes"*, *"Review the diff"*, *"Critique this"*, *"Is this a good idea"*, *"Second opinion"*.

**Slash command:** `/magicspec review [target]`

> **Full implementation:** `skills/magicspec/workflows/review.md` — the engine reads this file before executing any steps.

With no target it reviews the diff of the work in progress when there is one, otherwise the plan, and says which it took.

| Argument | What is judged |
| --- | --- |
| `"{idea}"` | An idea in words |
| `{specification}` | A specification, by its name, file or section |
| `plan` | The plan of the workspace |
| `diff [{base}]`, `{base}..{head}` | The changes against a base (the merge base with the default branch when none is named) |
| `--adversarial` | Adds a pass that tries to break the target |
| `--second-pass` | Adds a second pass in a clean context, cross-checked with the first, ending in `pass` or `fail` |

## 2. What It Produces

- **An idea, a specification or the plan** is scored from 0 to 10 through four lenses: scope, architecture, design and developer experience. The record lists numbered recommendations, largest worth first, and taste calls with the default it chose.
- **A diff** is read through five passes: security, correctness, scope, style and tests. Each finding has a severity and a class: `auto` (one resolution no person would choose differently) or `ask` (the resolution depends on a choice; the recommended one is stated).

The record is `.magicspec/{workspace}/reviews/R{n}.md`. It is the one write: the target, the code and the version-control state stay as they were, and nothing is asked.

## 3. Applying What Is Accepted

| Accepted | Command |
| --- | --- |
| Recommendations for a specification or an idea | `/magicspec spec apply review [{id}] ["{choice}"]` |
| Recommendations for the plan | `/magicspec plan apply review [{id}] ["{choice}"]` |
| Findings of a diff | `/magicspec fix R{n}` or `/magicspec fix R{n}.F{k} ["{choice}"]` |

## 4. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Analyze** (`analyze.md`) | Audits the project's records against the specifications as a whole; `review` judges one target |
| **Measure** (`measure.md`) | Scores the project against outside yardsticks; `review` judges a target on its own terms |
| **Ship** (`ship.md`) | Reads the review records before a pull request |

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) a specification is a component's file under `spec/` or one unit of it, cited by its address, and the plan is `plan.md`. A recommendation names the unit it changes, and it is applied through `spec` and `plan`, never by the review itself.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.34).
