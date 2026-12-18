# dev_skill — The maintenance skill and the cognitive suite

Depends on: maintenance

## Purpose

The skill an agent uses in the engine's own repository — `init`, `test`, `release`, `reverse` and `steward` — and the cognitive test suite that checks the workflow bodies by simulation; together with the repository's own agent skills for prompt evaluation, reference mining and simulation quality.

## Requirements

### dev_skill.1 — The maintenance commands

The maintenance skill routes `init` (rebuild the agent links and projections for the hosts named), `test` (check the engine: the cognitive suite and the regression run; not for running scenarios), `release` (validate and trigger a release), `reverse` (perfect an area by experiment against reference projects) and `steward` (work the repository's issues and pull requests, its board and its release readiness), each to its body. Bringing derived state up to date and repairing a defect are no commands of it: they are the user skill's `sync` and `fix`, which act on the engine when they run in its own repository (workflows.9, workflows.6). In that repository, where both skills are present, the maintenance router says which command a request is: an engine defect is the user skill's `fix` and a synchronization its `sync`, also when the word was typed after the maintenance skill's name, and the argument goes with it; the engine's scenarios run through the user skill's `simulate`, and a new feature is never `reverse`.

- Accept: the skill's command table and its bodies name the same five commands, `sync` and `fix` not among them, and its precedence names the defect, synchronization, scenario and feature rules
- Rev: 5 — C95

### dev_skill.2 — The cognitive suite

The suite is an index and one file per area; each case states its synthetic state, the workflow logic it exercises and the expected outcome, and passes only if the body as written would produce that outcome. Every case identifier appears once across the areas, each index row lists exactly its file's identifiers and count, and the index's last identifier is the greatest, identifiers being compared by their number.

- Accept: the suite layout check finds no duplicated identifier and no index row that disagrees with its file

### dev_skill.3 — The fresh literal reader

`test` runs the simulation by a fresh reader at the lowest reasoning tier the host offers, reports the files it opened, and treats a divergence seen only at the lowest tier as a finding about the text.

- Accept: the test body names the tier rule and the report of opened files

### dev_skill.4 — A repair is proven

`fix` reproduces the reported engine fault first, repairs it with every sibling site of the same guard, and leaves a regression case proven by a negative control.

- Accept: the fix body requires the negative control before the repair is reported done
- Withdrawn: C95 — replaced by workflows.6
