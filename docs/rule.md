# Rule Workflow

This document explains the management of the project's conventions.

## 1. Overview

The Rule Workflow manages the project's rules: the units of the workspace's `rules.md` and of its stacks. They govern development decisions, architectural constraints and workflow preferences. It also keeps **notes**: observations that do not yet justify a convention.

**Triggers:** *"Add rule"*, *"Add convention"*, *"Amend rule"*, *"Remove rule"*, *"Note this for later"*, *"List the rule notes"*, *"Prune the rule notes"*, and text after `/magicspec` that names no command and states a convention for the work, which the router runs here with its `[DR]` line (`SKILL.md`, Dispatch step 3); the override `/magicspec goal "{text}"` makes it an idea to build.

**Slash command:** `/magicspec rule`, or `/magicspec` followed by the convention itself: text that names no command and states how the work is done — an always, a never, something to keep from now on — runs this workflow with one `[DR]` line whose override is `/magicspec goal "{text}"`.

> **Full implementation:** `skills/magicspec/workflows/rule.md` — the engine reads this file before executing any steps.

Key Goals:

- **Governance**: Maintaining a single source of truth for project-specific constraints.
- **Safety**: Preventing accidental violations of core design principles.
- **Evolution**: Providing a structured way to add, amend, or remove rules as the project matures.

## 2. Core Invariants

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain |
| 2 | **Scope Guard** | Only the rule units of a set (and the notes file for `note` and `prune`) |
| 3 | **Narrate Writes** | Apply immediately and show the diff inline; approval only for a removal |
| 4 | **Auto-Init** | Silently creates `.magicspec/` and the workspace's `rules.md` if missing |
| 5 | **Versioning** | Engine integrity after changes of the engine folder; a set's files carry no version |

## 3. Where a Rule Goes

- A rule of one workspace is a unit `R{n}` of its `rules.md`, or `S{n}` of `stack/{stack}/rules.md` for a convention only one stack has.
- A rule for every workspace is one unit in each of them, each recorded as its own change.

| Signal | Target |
| --- | --- |
| *"in engine"*, *"for this workspace"*, a path or tool of one workspace | That workspace |
| A rule for all work, no workspace context | Every workspace |
| Ambiguous | Resolved autonomously: the active workspace, narrated as a Decision Record |

Duplication checks scan the rule units, the rules the engine ships in `CONSTITUTION.md` and the requirements of units. A rule that contradicts a shipped rule stops the write.

## Notes

`/magicspec rule note "{observation}"` keeps an observation in `.magicspec/{workspace}/rule-notes.md`; `notes` lists them with the ones ready for admission marked (two verified occurrences, or harm that cannot be undone); `prune` removes the stale ones. A note never becomes a rule by itself.

## 4. Rule Actions

| Action | Logic |
| --- | --- |
| **Add** | The next free `R{n}` or `S{n}`, with no `From` line (the plan stage writes it); an optional `Example` line holds the case that breaks the rule and the case that keeps it, taken from the occurrence that raised it. |
| **Amend** | Match the address → replace in place; on a workspace past its first version, the unit's revision is raised. |
| **Remove** | Dependency scan → one confirmation → delete the entry, or mark the unit `Withdrawn` past the first version. |
| **List** | Show the rules of the workspace and of its stacks. |

After the first version (the workspace holds `product.md`) an added, amended or removed workspace rule is also a change in `changes.md`; no address is ever reused. `check-docs` verifies the write.

The rule text is required. Left out, the command asks for it once, offering the conventions the latest audit proposed; a rule text the previous step of the conversation named is taken without asking and passes admission as one the agent proposed.

### Remove — Dependency Scan

Before deleting, the engine scans the workflow and reference files and the documents of the workspace for references to the target (e.g., `R1`, `S2`). Found references are shown in the single confirmation a Remove asks.

### Batch Operations

Several rule changes in one request are grouped into one atomic update. Only a removal asks for confirmation.

## 5. Constitutional Reviewer

Before committing the rule, the engine adopts a **Constitutional Reviewer** persona and evaluates:

- **Core Conflict**: Does this rule create a practical conflict with any existing convention?
- **Cognitive Consistency**: Is the phrasing unquantified (hallucination risk) or redundant with an existing rule?
- **Operational Friction**: Will this rule cause excessive HALT points in a parallel run?

If a practical conflict is found → **HALT** before writing. Once the rule is written the reviewer reads it again (§6).

### 5.1 Admission Gate

Before the review, the reviewer decides whether the rule should exist at all — a rule that conflicts with nothing is not thereby needed.

- **Origin**: a rule the user wrote is recorded at the strength and scope they stated and is never declined; a rule the agent composed (T1–T3, analysis output, a clause added to the user's rule) must pass the tests below. An origin that cannot be established counts as agent-originated.
- **Evidence**: an observed occurrence of the harm — a file and line, a commit, or a failure reproduced in the session; two instances for a repeated pattern. A scenario that could happen is not evidence. Harm in the irreversible class is the one exception.
- **With/without comparison**: does the cause persist, what already catches it, is the harm reversible — and which hazards the rule itself opens (friction, deadlock, over-reach, cascade, conflict, opened hole).
- **Form and placement**: the lowest rung that covers the evidence (no artifact, a note in a unit, a requirement of a unit, a convention of one workspace, a convention of every workspace); soft by default, hard only for irreversible harm, after a cited violation, or when the user stated it.
- **Outcome**: an admitted rule is narrated as a short admission record; a declined one as a single Decision Record (`[DR] Not codified: …`) with an override, and nothing is written. A rule that belongs in a unit is redirected to `/magicspec spec amend` instead of written as a rule.
- **Size and history**: a rule body is at most 10 non-empty lines; the origin (`user-stated`, or `agent` with the evidence) is recorded in the admission record. During ventilation `/magicspec analyze` reports rules whose cause is gone, that something else already covers, that deadlock the agent or that exceed the bound (`RULE_RETIRE_CANDIDATE`, `RULE_BLOAT`); it edits nothing.

## 6. Post-Write Impact

After a rule is written:

1. **Graph Refresh**: the specification graph and wiki are rebuilt.
2. **Second review**: the reviewer asks whether the written rule and an existing one would give contradictory instructions in the same step, whether its wording is vague, and whether any of the last 3 completed tasks would have halted or come out differently.
3. **Next step**: exactly one narrated command — `/magicspec rule amend R{n}` when the second review found a conflict: the rule is already written, and the amendment settles it. Otherwise `/magicspec plan {workspace}` by default, when the rule waits for its `From` line or a change for its milestone; otherwise the command the finalization names. Where the last line of the finalization names another command, follow the narrated one.

## 7. Trigger Types

Rules are captured via multiple triggers. T1 to T3 are the agent's own proposals: the report names each that passes admission as `/magicspec rule add "{convention}"`, and nothing is written until you run it. T4 is your word and is written at once.

- **T1**: "Always/never" wording that governs how work is done (a statement about product behavior stays in the units).
- **T2**: A repeated pattern with at least two cited instances.
- **T3**: An audit finding whose class recurs after being fixed where it occurred.
- **T4**: A rule you state ("From now on, use..."). Stated beside other work it is handed to this workflow too: after `/magicspec spec` when you mark it with "remember that" or "project rule:" (see [spec.md §6.4](spec.md#64-rule-capture)), after `/magicspec plan` and `/magicspec task` also with "from now on".

## 8. Maintenance

- **Engine Meta**: a change of engine logic runs `update-engine-meta`, which bumps the version.

## Sync Note

Synchronized with engine workflows on 2026-12-25 (v4.1.280).
