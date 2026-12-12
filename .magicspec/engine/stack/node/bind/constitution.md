# constitution — binding for node

## Interface

`skills/magicspec/CONSTITUTION.md` and the rule modules under `skills/magicspec/references/rules/`; no code.

## Units

### constitution.b1 — The constitution

`skills/magicspec/CONSTITUTION.md` opens with the heading marked `<!-- magicspec-rule -->` and the read-only caution, then holds its eleven sections — upgrade detection, the specification graph, finalization, the milestone record, post-task replan, containment, the decision posture, the completion checklist, bug reporting, the cold-context resume check and reversibility — and is the source `init` projects for each host. `CONSTITUTION.md` §11 states reversibility; §7 defines E1 by it and E2, says a safety measure is a default, and runs text that names no command as it reads.

- Defines: —
- Visibility: interface
- Realizes: constitution.1, constitution.2, constitution.4, constitution.6, constitution.7, constitution.8
- Accept: the heading line carries the marker and the checklist holds one line per section; the constitution harness case passes
- Rev: 5 — C48

### constitution.b2 — The rule modules

`skills/magicspec/references/rules/` holds `finalization.md`, `replan.md`, `containment.md`, `bug-reporting.md` and `reversibility.md`, which the constitution names for the detail of its finalization, replan, containment, bug-reporting and reversibility sections; `containment.md` states the forbidden classes and the one exception for a product whose subject is a specification-driven process.

- Defines: —
- Visibility: interface
- Realizes: constitution.3, constitution.5, constitution.8
- Accept: every link of the constitution into the folder resolves to one of the five files, and `containment.md` states the exception
- Rev: 4 — C70
