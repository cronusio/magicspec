# router — binding for node

## Interface

`skills/magicspec/SKILL.md`, the skill's entry point; no code.

## Units

### router.b1 — The skill entry and the command table

`SKILL.md` opens with a YAML header between `---` lines — `name: magicspec` (at most 64 characters), a third-person `description` (at most 1024 characters) and `argument-hint` — then states the grammar `/magicspec <command> [argument]`, the command table (command, group, what it does, argument, when it is missing, demand; a command runs `workflows/{command}.md`) whose cells say what a command is not for where another is near, the dispatch steps that name the command, read text that names none against the plan, meet the argument contract and route a misplaced argument or a defect report, and the pointer to `CONSTITUTION.md` for a host that did not load it.

- Defines: —
- Visibility: interface
- Realizes: router.1, router.2, router.3, router.4, router.5
- Accept: every body of `skills/magicspec/workflows/` has one row and every row's command has the body of its name; `SKILL.md` and `skills/magicspec-dev/SKILL.md` hold together at most 16200 characters
- Rev: 2 — C5
