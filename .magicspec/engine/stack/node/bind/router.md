# router — binding for node

## Interface

`skills/magicspec/SKILL.md`, the skill's entry point; no code.

## Units

### router.b1 — The skill entry and the command table

`SKILL.md` opens with a YAML header between `---` lines — `name: magicspec` (at most 64 characters), a third-person `description` (at most 1024 characters) and `argument-hint` — then states the grammar `/magicspec <command> [argument]`, the command table (command, group, what it does, argument, when it is missing, demand, body), the dispatch steps that name the command, meet the argument contract and route a misplaced argument or a defect report, and the pointer to `CONSTITUTION.md` for a host that did not load it.

- Defines: —
- Visibility: interface
- Realizes: router.1, router.2, router.3, router.4, router.5
- Accept: every body of `skills/magicspec/workflows/` has one row and every row names a body that exists
