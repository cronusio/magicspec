# dev_skill — The maintenance skill and the cognitive suite

Depends on: maintenance

## Purpose

The skill an agent uses in the engine's own repository — `init`, `test`, `sync`, `release`, `fix` and `reverse` — and the cognitive test suite that checks the workflow bodies by simulation; together with the repository's own agent skills for prompt evaluation, reference mining and simulation quality.

## Requirements

### dev_skill.1 — The maintenance commands

The maintenance skill routes `init` (rebuild the agent links and projections for the hosts named), `test` (the cognitive suite and the regression run), `sync` (versions, metadata and documentation), `release` (validate and trigger a release), `fix` (carry engine feedback to a verified repair) and `reverse` (perfect an area by experiment against reference projects), each to its body.

- Accept: the skill's command table and its bodies name the same six commands

### dev_skill.2 — The cognitive suite

The suite is an index and one file per area; each case states its synthetic state, the workflow logic it exercises and the expected outcome, and passes only if the body as written would produce that outcome. Every case identifier appears once across the areas, each index row lists exactly its file's identifiers and count, and the index's last identifier is the greatest, identifiers being compared by their number.

- Accept: the suite layout check finds no duplicated identifier and no index row that disagrees with its file

### dev_skill.3 — The fresh literal reader

`test` runs the simulation by a fresh reader at the lowest reasoning tier the host offers, reports the files it opened, and treats a divergence seen only at the lowest tier as a finding about the text.

- Accept: the test body names the tier rule and the report of opened files

### dev_skill.4 — A repair is proven

`fix` reproduces the reported engine fault first, repairs it with every sibling site of the same guard, and leaves a regression case proven by a negative control.

- Accept: the fix body requires the negative control before the repair is reported done
