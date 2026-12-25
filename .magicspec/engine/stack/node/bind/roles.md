# roles — binding for node

## Interface

The twenty-seven cards under `skills/magicspec/roles/`; no code.

## Units

### roles.b1 — The cards

`skills/magicspec/roles/` holds `code-reviewer.md`, `code-simplifier.md`, `code-skeptic.md`, `coder.md`, `constitutional-reviewer.md`, `debugger.md`, `docs-specialist.md`, `orchestrator.md`, `planner.md`, `project-auditor.md`, `prompt-engineer.md`, `retrospective-analyst.md`, `simulator-tester.md`, `spec-critic.md`, `test-engineer.md`, `ui-ux-designer.md`, `game-developer.md`, `researcher.md`, `security-engineer.md`, `service-engineer.md`, `ai-engineer.md`, `devops-engineer.md`, `app-engineer.md`, `product-manager.md`, `data-engineer.md` and `tool-engineer.md`, each opening with a YAML header — `id`, `name`, `layer`, `triggers` (workflow and gate), `outputs`, `handoff`, `skills_recommended`, `deprecated` — then its mission and operating protocol; a workflow body activates one as `@role:{id}`.

- Defines: —
- Visibility: interface
- Realizes: roles.1, roles.2, roles.3, roles.4, roles.5, roles.6, roles.9, roles.10, roles.11, roles.12, roles.13, roles.14, roles.15, roles.16, roles.17, roles.18, roles.19, roles.20, roles.21, roles.22, roles.23, roles.24, roles.25, roles.26, roles.27, roles.28, roles.29, roles.30, roles.31, roles.32, roles.33, roles.34, roles.35, roles.36, roles.37, roles.38, roles.39, roles.41, roles.42, roles.43
- Accept: the pre-flight's role registry reports no `ROLE_MISSING`, `ROLE_DORMANT` or `ROLE_HANDOFF_DANGLING`
- Was (rev 25): - Realizes: roles.1, roles.2, roles.3, roles.4, roles.5, roles.6, roles.9, roles.10, roles.11, roles.12, roles.13, roles.14, roles.15, roles.16, roles.17, roles.18, roles.19, roles.20, roles.21, roles.22, roles.23, roles.24, roles.25, roles.26, roles.27, roles.28, roles.29, roles.30, roles.31, roles.32, roles.33, roles.34, roles.35, roles.36, roles.37, roles.38, roles.39, roles.41, roles.42
- Rev: 26 — C203

### roles.b2 — A card in a folder of fragments

`skills/magicspec/roles/end-user.md` is an entry file: its YAML header and mission like any card, the protocol both lenses share, and a section `## Fragments` holding a table whose rows each name, in a code span, one fragment as `end-user/{file}.md` and the gate or kind of product that reads it — `end-user/app.md` for an application and `end-user/player.md` for a game. A fragment opens with a heading, carries no YAML header and holds no program. A card with checks has a section `## Checks` whose table names each, in a code span, as `{id}/checks/{name}.cjs`, with what it is given and the gate that runs it; the extension keeps the file a CommonJS module in a project whose own package says otherwise. `lib/role-tables.js` (`namedFiles`) reads both tables; `check-prerequisites.js` reads the `## Fragments` table of every card that has a folder of its name and reports `ROLE_FRAGMENT_MISSING` for a row whose file is absent and `ROLE_FRAGMENT_UNLISTED` for a file of the folder that no row names, and `ROLE_CHECK_MISSING` and `ROLE_CHECK_UNLISTED` for the files under `checks/` in the same way.

- Defines: namedFiles
- Visibility: interface
- Realizes: roles.7, roles.8
- Accept: the pre-flight's role registry reports no `ROLE_FRAGMENT_MISSING` or `ROLE_FRAGMENT_UNLISTED` on this repository, and the harness fixture with a missing and an unnamed fragment yields one of each, for a check as for a fragment
- Rev: 2 — C120

### roles.b3 — The contrast check

`skills/magicspec/roles/ui-ux-designer/checks/contrast.cjs` exports `run(values)`, which returns `{lines, ok}` or throws an error whose message names the value it cannot read and, for a translucent background, asks for the colour that is seen, the least favourable one where it varies. A value reads `{foreground} on {background} [text|large|ui] [aa|aaa]`, a colour being `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa` or `rgb()`/`rgba()` as a browser reports it; the ratio is that of the relative luminances of WCAG 2.2, cut to two decimals, against 4.5 for text and 3 for large text and parts of the interface at AA, 7 and 4.5 at AAA. The card `ui-ux-designer.md` names it in `## Checks` and at its statements of accessibility and of looking.

- Defines: —
- Visibility: internal
- Realizes: roles.40
- Accept: `biome check` and the type check of the file report nothing; the case of roles.40 passes
- Rev: 2 — C126
