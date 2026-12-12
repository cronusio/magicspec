# roles — binding for node

## Interface

The twenty-seven cards under `skills/magicspec/roles/`; no code.

## Units

### roles.b1 — The cards

`skills/magicspec/roles/` holds `code-reviewer.md`, `code-simplifier.md`, `code-skeptic.md`, `coder.md`, `constitutional-reviewer.md`, `debugger.md`, `docs-specialist.md`, `orchestrator.md`, `planner.md`, `project-auditor.md`, `prompt-engineer.md`, `retrospective-analyst.md`, `simulator-tester.md`, `spec-critic.md`, `test-engineer.md`, `ui-ux-designer.md`, `game-developer.md`, `researcher.md`, `security-engineer.md`, `service-engineer.md`, `ai-engineer.md`, `devops-engineer.md`, `app-engineer.md`, `product-manager.md`, `data-engineer.md` and `tool-engineer.md`, each opening with a YAML header — `id`, `name`, `layer`, `triggers` (workflow and gate), `outputs`, `handoff`, `skills_recommended`, `related_rules`, `deprecated` — then its mission and operating protocol; a workflow body activates one as `@role:{id}`.

- Defines: —
- Visibility: interface
- Realizes: roles.1, roles.2, roles.3, roles.4, roles.5, roles.6, roles.9, roles.10, roles.11, roles.12, roles.13, roles.14, roles.15, roles.16, roles.17, roles.18, roles.19, roles.20, roles.21, roles.22, roles.23, roles.24, roles.25, roles.26, roles.27, roles.28, roles.29, roles.30, roles.31, roles.32, roles.33, roles.34, roles.35, roles.36, roles.37, roles.38, roles.39
- Accept: the pre-flight's role registry reports no `ROLE_MISSING`, `ROLE_DORMANT` or `ROLE_HANDOFF_DANGLING`
- Rev: 21 — C70

### roles.b2 — A card in a folder of fragments

`skills/magicspec/roles/end-user.md` is an entry file: its YAML header and mission like any card, the protocol both lenses share, and a section `## Fragments` holding a table whose rows each name, in a code span, one fragment as `end-user/{file}.md` and the gate or kind of product that reads it — `end-user/app.md` for an application and `end-user/player.md` for a game. A fragment opens with a heading, carries no YAML header and holds no program. `check-prerequisites.js` reads the `## Fragments` table of every card that has a folder of its name and reports `ROLE_FRAGMENT_MISSING` for a row whose file is absent and `ROLE_FRAGMENT_UNLISTED` for a file of the folder that no row names.

- Defines: —
- Visibility: interface
- Realizes: roles.7, roles.8
- Accept: the pre-flight's role registry reports no `ROLE_FRAGMENT_MISSING` or `ROLE_FRAGMENT_UNLISTED` on this repository, and the harness fixture with a missing and an unnamed fragment yields one of each
- Rev: 1 — C12
