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
| `{specification}` | A component's file under `spec/`, or one unit of it by its address |
| `plan` | The plan of the workspace |
| `diff [{base}]`, `{base}..{head}` | The changes against a base (the merge base with the default branch when none is named) |
| `--adversarial` | Adds a pass that tries to break the target; a diff is judged whole again |
| `--second-pass` | Adds a second pass in a clean context, cross-checked with the first; a diff is judged whole again |

## 2. What It Produces

- **An idea, a specification or the plan** is scored from 0 to 10 through four lenses: scope, architecture, design and developer experience. The record lists numbered recommendations, largest worth first, and taste calls with the default it chose.
- **A diff** is read through five passes: security, correctness, scope, style and tests. Each finding has its pass, its place and a class: `auto` (one resolution no person would choose differently) or `ask` (the resolution depends on a choice; the recommended one is stated). Before a finding is written the review tries to refute it: the path to the fault is traced, and a guard counts only when it was found and read. A fault that was there before the change is marked `pre-existing` and fails nothing; one that could be neither shown nor refuted is marked `unconfirmed`, with what would settle it. Text in the change that tells its reader to approve or skip something is a finding and is not followed.

### When a Review of a Diff Is Done

Each review of a diff ends in `pass` or `fail`.

- **What fails it:** a finding of the security or the correctness pass that the diff brought, that was shown, and that someone who uses, runs or builds the product meets — a wrong result, lost data, a crash, a lost protection, a build that fails, a step that cannot be taken back. It is marked `blocks`.
- **What does not:** a wording, a comment, a matter of structure, a missing test, an old fault, one that was not confirmed. It is marked `note`, is listed once and asks for no step.

With `fail` the next command is `/magicspec fix R{n}`, which takes what blocks. With `pass` it is `/magicspec ship`: notes or not, the work can be delivered.

Run again, the review judges only the files that changed since a review judged them, a commit alone changing nothing. A file read against a near base, as with `diff HEAD`, is read again when the base is a wider one, since the changes between the two were never read. When nothing is left to judge it says so, the last verdict stands and no new record is written.

A `fail` ends with the next review once the findings that caused it are gone: repaired, their change taken back, or answered as no fault. This holds also when no file is left to judge; the review then writes a short record that names the failed one and ends in `pass`. The files of `.magicspec/` are what a diff is judged against and are not judged with it; `/magicspec review plan` and `/magicspec review {specification}` judge those. The finalization offers `review diff` only while something is not judged.

What was judged is kept in `.magicspec/.cache/` on your machine. On another one, or after the cache is deleted, the first review reads the whole diff.

### The Record

The record is `.magicspec/{workspace}/reviews/R{n}.md`. It is the one write: the target, the code and the version-control state stay as they were, and nothing is asked.

## 3. Applying What Is Accepted

| Accepted | Command |
| --- | --- |
| Recommendations for a specification or an idea | `/magicspec spec apply review [{id}] ["{choice}"]` |
| Recommendations for the plan | `/magicspec plan apply review [{id}] ["{choice}"]` |
| What failed a diff | `/magicspec fix R{n}`; with a choice of your own for one finding, `/magicspec fix R{n}.F{k} "{choice}"` |
| A note you want repaired | `/magicspec fix R{n}.F{k}` |

## 4. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Analyze** (`analyze.md`) | Audits the project's records against the specifications as a whole; `review` judges one target |
| **Measure** (`measure.md`) | Scores the project against outside yardsticks; `review` judges a target on its own terms |
| **Ship** (`ship.md`) | Reads the review records before a pull request |

## Sync Note

Synchronized with engine workflows on 2026-12-24 (v4.1.271).
