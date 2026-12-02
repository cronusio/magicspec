# roles — binding for node

## Interface

The sixteen cards under `skills/magicspec/roles/`; no code.

## Units

### roles.b1 — The cards

`skills/magicspec/roles/` holds `code-reviewer.md`, `code-simplifier.md`, `code-skeptic.md`, `coder.md`, `constitutional-reviewer.md`, `debugger.md`, `docs-specialist.md`, `orchestrator.md`, `planner.md`, `project-auditor.md`, `prompt-engineer.md`, `retrospective-analyst.md`, `simulator-tester.md`, `spec-critic.md`, `test-engineer.md` and `ui-ux-designer.md`, each opening with a YAML header — `id`, `name`, `layer`, `triggers` (workflow and gate), `outputs`, `handoff`, `skills_recommended`, `related_rules`, `deprecated` — then its mission and operating protocol; a workflow body activates one as `@role:{id}`.

- Defines: —
- Visibility: interface
- Realizes: roles.1, roles.2, roles.3, roles.4
- Accept: the pre-flight's role registry reports no `ROLE_MISSING`, `ROLE_DORMANT` or `ROLE_HANDOFF_DANGLING`
