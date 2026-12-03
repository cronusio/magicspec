# dev_skill — binding for node

## Interface

The maintenance skill `skills/magicspec-dev/`, the cognitive suite `tests/suite.md` with `tests/suite/`, and the repository's own agent skills under `.agents/skills/`; no code of their own.

## Units

### dev_skill.b1 — The maintenance skill

`skills/magicspec-dev/SKILL.md` — a YAML header with `name: magicspec-dev` and its `description`, then the grammar `/magicspec-dev <command> [argument]`, the table of `init`, `test`, `sync`, `release`, `fix`, `reverse` and `steward`, and the precedence for the engine's own repository — with one body each under `skills/magicspec-dev/workflows/`, `references/maintenance-layout.md` and the steward's references under `references/steward/`. `test.md` runs the suite by a fresh reader at the lowest reasoning tier the host offers and lists the files it opened; `fix.md` takes lint findings and another platform's build log among its inputs, reproduces the fault first, repairs every sibling site of the same guard, proves the regression case with `scripts/mutation-check.js` before the repair is reported done, and ports the repair to each maintained release line in a scratch worktree, pushing nothing.

- Defines: —
- Visibility: interface
- Realizes: dev_skill.1, dev_skill.3, dev_skill.4
- Accept: the skill's table and the files of its workflow folder name the same seven commands, and `SKILL.md` holds the precedence
- Rev: 3 — C9

### dev_skill.b2 — The cognitive suite

`tests/suite.md` is the index — one row per area with its file, its case identifiers and their count — and `tests/suite/{area}.md` holds the cases, each with its synthetic state, the workflow logic it exercises and the expected outcome.

- Defines: —
- Visibility: interface
- Realizes: dev_skill.2
- Accept: every case identifier appears once across the area files and each index row matches its file

### dev_skill.b3 — The repository's agent skills

`.agents/skills/eval-prompts/SKILL.md`, `.agents/skills/reference-mining/SKILL.md` and `.agents/skills/simulation-qa/SKILL.md`: prompt evaluation, reference mining and simulation quality, for agents working in this repository.

- Defines: —
- Visibility: internal
- Realizes: dev_skill.1
- Accept: each file opens with a YAML header holding `name` and `description`
