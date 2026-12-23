# router — binding for node

## Interface

`skills/magicspec/SKILL.md`, the skill's entry point; no code.

## Units

### router.b1 — The skill entry and the command table

`SKILL.md` opens with a YAML header between `---` lines — `name: magicspec` (at most 64 characters), a third-person `description` (at most 1024 characters) and `argument-hint` — then states the grammar `/magicspec <command> [argument]`, the command table (command, group, what it does, argument, when it is missing, demand; a command runs `workflows/{command}.md`) whose cells say what a command is not for where another is near, the dispatch steps that name the command, read text that names none as a goal, a rule, both, a defect report or another command's act and run it, meet the argument contract — the step of the required argument says that one the previous step of the conversation named is not missing, for every command at once, so no row repeats it — and route a misplaced argument or a defect report, never a single unknown word where a workspace name goes, and the pointer to `CONSTITUTION.md` for a host that did not load it. `SKILL.md` counts a swap of two neighbouring letters as one edit, and `references/context.md` writes `--text="{request}"` for a request that begins with `--`.

- Defines: —
- Visibility: interface
- Realizes: router.1, router.2, router.3, router.4, router.5
- Accept: every body of `skills/magicspec/workflows/` has one row and every row's command has the body of its name; `SKILL.md` and `skills/magicspec-dev/SKILL.md` hold together at most 16500 characters; the shipped-text case of the misspelt word passes
- Rev: 9 — C144

### router.b2 — The command entries of the plugin

`skills/magicspec/commands/{command}.md`, one per row of the table, each with a YAML header — `description` and `argument-hint` taken from the row's cells with their backticks removed, and `disable-model-invocation: true` — then the heading `# /magicspec:{command}` and a body of one paragraph that runs the plugin's skill `magicspec:magicspec` with the arguments `{command} $ARGUMENTS`. `scripts/sync-plugin.js` (maintenance.b7) writes them.

- Defines: —
- Visibility: interface
- Realizes: router.6
- Accept: the file names of `skills/magicspec/commands/` are the commands of the table with `.md`
- Rev: 1 — C14
