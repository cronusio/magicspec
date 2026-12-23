# dev_skill — binding for node

## Interface

The maintenance skill `skills/magicspec-dev/`, the cognitive suite `tests/suite.md` with `tests/suite/`, and the repository's own agent skills under `.agents/skills/`; no code of their own.

## Units

### dev_skill.b1 — The maintenance skill

`skills/magicspec-dev/SKILL.md` — a YAML header with `name: magicspec-dev` and its `description`, then the grammar `/magicspec-dev <command> [argument]`, the table of `init`, `test`, `release`, `reverse` and `steward`, and the precedence for the engine's own repository, which sends `fix` and `sync` typed after `magicspec-dev` to `/magicspec fix` and `/magicspec sync` with the same argument — with one body each under `skills/magicspec-dev/workflows/`, `references/maintenance-layout.md` and the steward's references under `references/steward/`. The folder holds no `fix.md` and no `sync.md`. `test.md` §5 adjudicates each finding by its ladder and repairs it in the same run; the reading test of the ladder is taken, where the session allows one, by a fresh agent at the lowest tier the host offers, which returns the files it opened with the lines it read.

- Defines: —
- Visibility: interface
- Realizes: dev_skill.1, dev_skill.3
- Accept: the skill's table and the files of its workflow folder name the same five commands, and `SKILL.md` holds the precedence
- Rev: 6 — C134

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
