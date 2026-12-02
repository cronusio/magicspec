# templates — binding for node

## Interface

The Markdown and JSON forms under `skills/magicspec/templates/`; no code.

## Units

### templates.b1 — The forms of the 3.x layout

`skills/magicspec/templates/` holds `workspace.json`, `global-index.md`, `workspace-index.md`, `rules.md`, `spec.md`, `micro-spec.md`, `plan.md`, `tasks.md`, `phase.md`, `state.md`, `changelog.md`, `retrospective.md`, `simulation.md`, `role.md` and `design-system.md`, placeholders written as `{name}`; `workspace.json` declares the default workspace, the workspaces with their scopes and the settings the scripts read.

- Defines: —
- Visibility: interface
- Realizes: templates.1, templates.4
- Accept: each file exists and `workspace.json` parses as JSON

### templates.b2 — The forms of the document set

`skills/magicspec/templates/set/` holds the thirteen forms — `product.md`, `rules.md`, `spec.md`, `profile.md`, `stack-rules.md`, `deps.md`, `bind.md`, `plan.md`, `tasks.md`, `state.md`, `map.md`, `decisions.md`, `changes.md` — each stating its rules in HTML comments, and `neutral-writing.md`, the neutral writing table with the cross-stack review.

- Defines: —
- Visibility: interface
- Realizes: templates.2, templates.3
- Accept: the folder holds exactly those fourteen files
