# Rule Module: Post-Task Replan

Loaded on demand from `CONSTITUTION.md` (section 5). Paths are relative to the `magicspec` skill folder.

## 5. Post-Task Replan

After `/magicspec run` finishes a task or milestone, drift signals may have surfaced new
gaps. The user-visible next step collapses to ONE command — `/magicspec plan`
(workspace propagated). It checks the set first and ends with a single
`/magicspec spec` recommendation only when a component needs design work.
`/magicspec plan` names `/magicspec task` itself once the plan stands; it does not
start it. `/magicspec analyze` and `/magicspec spec` are NEVER proactively offered
after `/magicspec run`.

### Triggers (any one)

- **Spec ambiguity** — agent surfaced unclear / conflicting / missing spec content during execution, and the task was still built; one that stopped its task is an `Open` line ending with `/magicspec spec {workspace}` (`workflows/run.md` Step 4), and the finalization names that command
- **A plan that no longer fits** — a task cannot be done as planned, a milestone's `Observed by` does not hold, or `check-docs` reports a finding the plan stage owns

A milestone that ends clean is no drift: the step is the one the finalization names — `/magicspec task {workspace}` when the next milestone has no task file.

### Procedure

1. Emit exactly one line:

   > [!NOTE]
   > Post-task drift detected. Run `/magicspec plan` to revalidate the plan.

2. Inside `/magicspec plan`, the checker runs first: it closes the findings of the
   plan; a finding of the specification stage ends it with `/magicspec spec` as the
   one next step and nothing written.

3. Clean `/magicspec plan` completion → it names `/magicspec task` (decomposition), which names `/magicspec run`; each stage ends at its boundary and starts nothing.

### Hard rules for the agent

- NEVER recommend `/magicspec analyze` proactively after `/magicspec run` — it stays on-demand.
- NEVER recommend `/magicspec spec` proactively after `/magicspec run` — it surfaces ONLY inside `/magicspec plan` on a real HALT, or in an `Open` line the run records for a question the documents leave open.
- The user sees exactly ONE next step after a phase: `/magicspec plan` (on drift) or the step the finalization names (clean).
- When `Open` lines of the run end with different commands, the step is the one the finalization names; the others stay recorded for their turn and are not offered beside it.

### Chain

```
task Done
  → drift signal?
      yes → /magicspec plan
              → set sound? → yes → plan rewritten → /magicspec task → /magicspec run
                           → no  → HALT: /magicspec spec, then /magicspec plan
      no  → the step the finalization names (/magicspec run while a task is ready)
```

### Exemptions

- Targeted task execution with no drift → no replan; the finalization names the next step.
- Engine improvement tasks (explicit directive) — engine and spec layers are separate.
- `MAGIC_POST_TASK_REPLAN=0` env var, or the setting `checks.replan` false in
  `.magicspec/settings.json`, disables this rule entirely.
