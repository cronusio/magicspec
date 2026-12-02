# workflows — binding for node

## Interface

One Markdown body per command under `skills/magicspec/workflows/` and the shared modules under `skills/magicspec/references/`; no code.

## Units

### workflows.b1 — The pipeline bodies

`spec.md`, `plan.md`, `task.md` and `run.md` under `skills/magicspec/workflows/`, each opening with a YAML header holding its `description`, then its section list, its invariants, its steps — the subcommands it runs written as `node scripts/executor.js {name}` — its section `On a 4.0 Workspace`, its finalization step and its checklist; each ends naming the next command with its demand.

- Defines: —
- Visibility: interface
- Realizes: workflows.1, workflows.3, workflows.4, workflows.5, workflows.10, workflows.11
- Accept: every `executor.js {name}` the bodies name is a subcommand of the command table

### workflows.b2 — The other bodies

`fix.md`, `simulate.md`, `goal.md`, `resume.md`, `analyze.md`, `rule.md`, `status.md`, `graph.md`, `migrate.md`, `sync.md` and `help.md` under `skills/magicspec/workflows/`, in the same shape.

- Defines: —
- Visibility: interface
- Realizes: workflows.6, workflows.7, workflows.8, workflows.9, workflows.10, workflows.11
- Accept: every link between bodies and modules resolves to a file of the skill folder

### workflows.b3 — The shared modules

`skills/magicspec/references/context.md` (workspace resolution, the context load, the memory fence), `init.md` (silent initialization) and `retrospective.md`, which the bodies read where they say so.

- Defines: —
- Visibility: interface
- Realizes: workflows.2
- Accept: each module is named by at least one body
