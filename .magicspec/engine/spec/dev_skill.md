# dev_skill — The maintenance skill and the cognitive suite

Depends on: maintenance

## Purpose

The skill an agent uses in the engine's own repository — `init`, `test`, `sync`, `release`, `fix`, `reverse` and `steward` — and the cognitive test suite that checks the workflow bodies by simulation; together with the repository's own agent skills for prompt evaluation, reference mining and simulation quality.

## Requirements

### dev_skill.1 — The maintenance commands

The maintenance skill routes `init` (rebuild the agent links and projections for the hosts named), `test` (check the engine: the cognitive suite and the regression run; not for running scenarios), `sync` (versions, metadata and documentation), `release` (validate and trigger a release), `fix` (carry engine feedback — a bug report, a feedback note, a failing harness case, lint findings, a failure seen in another platform's build log, a failed step of the engine's scenarios — to a verified repair on the main line alone, since an earlier release line is not updated: nothing is ported to it and no defect is re-verified on it), `reverse` (perfect an area by experiment against reference projects) and `steward` (work the repository's issues and pull requests, its board and its release readiness), each to its body. In the engine's own repository, where both skills are present, the maintenance router decides between them: an engine defect is its `fix` whichever skill was typed, the engine's scenarios run through the user skill's `simulate`, and a new feature is never `reverse`.

- Accept: the skill's command table and its bodies name the same seven commands, and its precedence names the defect, scenario and feature rules
- Rev: 4 — C94

### dev_skill.2 — The cognitive suite

The suite is an index and one file per area; each case states its synthetic state, the workflow logic it exercises and the expected outcome, and passes only if the body as written would produce that outcome. Every case identifier appears once across the areas, each index row lists exactly its file's identifiers and count, and the index's last identifier is the greatest, identifiers being compared by their number.

- Accept: the suite layout check finds no duplicated identifier and no index row that disagrees with its file

### dev_skill.3 — The fresh literal reader

`test` runs the simulation by a fresh reader at the lowest reasoning tier the host offers, reports the files it opened, and treats a divergence seen only at the lowest tier as a finding about the text.

- Accept: the test body names the tier rule and the report of opened files

### dev_skill.4 — A repair is proven

`fix` reproduces the reported engine fault first, repairs it with every sibling site of the same guard, and leaves a regression case proven by a negative control.

- Accept: the fix body requires the negative control before the repair is reported done
