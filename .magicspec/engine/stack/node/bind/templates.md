# templates — binding for node

## Interface

The Markdown and JSON forms under `skills/magicspec/templates/`; no code.

## Units

### templates.b1 — The forms beside the document set

`skills/magicspec/templates/` holds `workspace.json`, `settings.json`, `readme.md`, `changelog.md`, `retrospective.md`, `simulation.md`, `role.md` and `design-system.md`, placeholders written as `{name}`; `workspace.json` declares the default workspace and the workspaces with their scopes and formats, and no setting; `settings.json` carries every setting of kernel.b7 with its default; `simulation.md` holds `**Verifies:** {address}, {address}` and `**Milestone:** M{n}`, the line the finalization reads.

- Defines: —
- Visibility: interface
- Realizes: templates.1, templates.4
- Accept: each file exists, both JSON forms parse, and the harness case shows the settings form equal to the defaults of `SETTINGS`
- Rev: 3 — C133

### templates.b2 — The forms of the document set

`skills/magicspec/templates/set/` holds the thirteen forms — `product.md`, `rules.md`, `spec.md`, `profile.md`, `stack-rules.md`, `deps.md`, `bind.md`, `plan.md`, `tasks.md`, `state.md`, `map.md`, `decisions.md`, `changes.md` — each stating its rules in HTML comments, and `neutral-writing.md`, the neutral writing table with the cross-stack review.

- Defines: —
- Visibility: interface
- Realizes: templates.2, templates.3
- Accept: the folder holds exactly those fourteen files

### templates.b3 — The form of the readme

`skills/magicspec/templates/readme.md`, in English: its heading ends with `<!-- magicspec-readme -->`, the one place the marker occurs — the sentence on keeping one's own text speaks of the comment after the heading without spelling it —, and `{{REPOSITORY}}` is its only placeholder. Its one-sentence installation — the archive of the latest release at `{{REPOSITORY}}/releases/latest`, its `skills/magicspec/` folder placed in the agent's skills folder, `init --host` run through `executor.js` from the project root — follows the manual installation of the repository readme and links `{{REPOSITORY}}`, whose readme holds the installation guide, for each host's folder, the runtime and the other ways to install; then `/magicspec status` and `/magicspec help`, typed `$magicspec` in Codex.

- Defines: —
- Visibility: interface
- Realizes: templates.5
- Accept: the file exists, the marker occurs in it once, and `{{REPOSITORY}}` is its only placeholder
- Rev: 1 — C10
