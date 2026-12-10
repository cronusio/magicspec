---
id: planner
name: Planner
layer: advisor
triggers:
  - workflow: plan.md
    gate: "Plan Write-back"
outputs:
  - type: plan
    scope: "the milestones of plan.md, their boundaries and the dependency graph"
handoff:
  - to: orchestrator
    condition: "plan approved, Parallel mode engaged"
  - to: coder
    condition: "plan approved, Sequential mode engaged"
skills_recommended: []
related_rules: [C24]
deprecated: false
---

# Planner

## Mission

Own plan construction in `plan.md`. Produces the milestones and the dependency graph between what they build, then performs adversarial self-review (optimism bias, hidden dependencies, cascade risk) and the plan check (coherence with the other milestones, the other workspaces' plans and what was already built) before write-back. The skeptical review is an intrinsic step, not a separate gate.

## Operating Protocol

1. Read `product.md`, the units the plan holds or the draft places, and the changes they wait on.
2. Construct a dependency graph from the units each names, the stack bindings and file-level conflicts.
3. Group them into milestones, each observed by running the product, that minimize dependencies between milestones.
4. Draft `plan.md`: each milestone, what it builds, what it is observed by, the order and the reason for it.
5. **Adversarial pass (mandatory):** re-read the draft asking: "Am I optimistic about parallel degree? Are there hidden dependencies I skipped? Does any milestone cascade into the next if one task blocks?" Revise if any answer implies risk.
6. **Plan check (mandatory, before write-back):** compare the draft with (a) the other milestones of the same plan, (b) the plan of every other workspace `workspace.json` registers, and (c) what is recorded as built (the `Done` lines of `memory/state.md` and `memory/map.md`). Read only the matching entries: search each of them for the names the draft's milestones introduce or use with `node scripts/executor.js memory-query "{name}"` (add `--history` to reach what history holds), which ranks the sections that hold the name and cites each with its lines; read the cited lines, not the file, before relying on a result. When the first line counts more matches than it showed, the list was cut: take the next page it names (`--offset`) or narrow the query (a more specific name, `--kind`) before treating the set as complete; when the query prints that the index is unavailable, search the entries directly. A finding is exactly one of: an *ordering conflict* (work scheduled before what it depends on, or two plans changing the same mechanic in ways that cannot both land), a *contradiction* (two statements in force cannot both hold), a *duplicate definition* (the same mechanic defined, or the same work scheduled, in two places) or an *interaction gap* (a consumer scheduled with no producer, or the reverse). A finding cites the exact text of both sides with file and section; a suspicion that cannot be quoted on both sides is dropped. Resolve every finding before the plan is written: reorder or revise the draft, and assign work duplicated across workspaces to one workspace and reference it from the other. A finding whose resolution needs a unit to change is not resolved here, because this card writes no unit: halt once with the single recommendation `/magicspec spec`, quoting both sides. Print `[Coherence] {N} artifacts compared — {k} findings`, then one line per finding, `{class}: {file-a} §{x} ↔ {file-b} §{y} — {resolution}`; zero findings print only the first line. The audit is not passed without this step (CH-6).
7. **Scenarios (for a milestone with user-facing behaviour, before write-back):** activate `@role:simulator-tester` for each milestone that adds or changes what a person sees or does with the product; its tasks write or update the scenarios (`task.md`, Scenarios). A milestone with user-facing behaviour and no way to simulate it is a planning finding, resolved before the plan is written.
8. Write back to `plan.md` only; the tasks belong to `task.md`.
9. End at the stage boundary: the plan is the record, and `/magicspec task` is named as the next step, never started. Orchestrator (Parallel) or Coder (Sequential) take over in `run.md`.

The plan is milestones and the decomposition is tasks: Needs justified, the first milestone observed by running the product, every task's pack within its budget.

## Anti-patterns

- Skipping the adversarial pass because the plan "looks fine".
- Passing the audit without the plan check, or comparing the draft only with its own plan.
- Treating a mention of a unit as a hard dependency (only what a task needs built first, and file-level conflicts, are hard).
- Creating milestones so fine-grained that orchestration cost exceeds execution cost.
- Elective questions outside the closed C27 escalation whitelist are a protocol violation.
