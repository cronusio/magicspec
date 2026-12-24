# workflows — binding for node

## Interface

One Markdown body per command under `skills/magicspec/workflows/` and the shared modules under `skills/magicspec/references/`; no code.

## Units

### workflows.b1 — The pipeline bodies

`spec.md`, `plan.md`, `task.md` and `run.md` under `skills/magicspec/workflows/`, each opening with a YAML header holding its `description`, then its section list, its invariants, its steps — the subcommands it runs written as `node scripts/executor.js {name}`, its finalization step and its checklist; each ends naming the next command with its demand. `spec.md` writes the stack layer always and decides it by the forecast, takes what the previous step named before an Open line and before its form and states in that paragraph, beside the pointer to `help.md`, that another command run since ends the step and that alternatives the step left open go to the form, `run.md` goes on with the written tasks when only the plan's findings or the open question of a unit remain, writes the line of a task that waits by `update-state --open`, as Step 6 of `task.md` does, and takes the builder of a task from the `Builder:` line of `pack`, `status.md` computes the step from the state, its row of a milestone without tasks taking one whose `Needs` are done, and renders a note of the owner's words verbatim, and `help.md` runs the default of an optional argument from the picker. Step 1 of the Chore Lane of `run.md`, whose `memory-query` reads the live state, names `references/rules/project-scripts.md` for a chore whose like stands there as `Done`. The table of the rule triggers of `spec.md` says for each what follows: a stated rule is written, one the agent proposes is named in the report with `/magicspec rule add "{convention}"`. The row of `plan.md` for a line left by a later stage takes the ending `/magicspec plan` with and without the workspace, `run.md` and `task.md` write it with the workspace, and the closed list of exceptions in the scope path of `run.md` begins as the one of `guard.md`: the records of the engine's own workflows under the state folder. Step 0 of `spec.md` holds the one line that tells of a created workspace and prints the `(Revert: …)` line of `create-workspace` as it stands.

- Defines: —
- Visibility: interface
- Realizes: workflows.1, workflows.3, workflows.4, workflows.5, workflows.10, workflows.11, workflows.17, workflows.19, workflows.21, workflows.22, workflows.24, workflows.26, workflows.28, workflows.29, workflows.30, workflows.32, workflows.33, workflows.34, workflows.35, workflows.36, workflows.37, workflows.38, workflows.40, workflows.44
- Accept: every `executor.js {name}` the bodies name is a subcommand of the command table; the shipped-text cases that pin those sentences pass
- Rev: 29 — C133

### workflows.b2 — The other bodies

`fix.md`, `simulate.md`, `goal.md`, `resume.md`, `review.md`, `measure.md`, `ship.md`, `docs.md`, `guard.md`, `analyze.md` (its graph mode included), `rule.md`, `status.md`, `sync.md` and `help.md` under `skills/magicspec/workflows/`, in the same shape; the graph body is a section of `analyze.md`. `goal.md` asks once what to build on a project with nothing written, and `help.md` recommends `goal` for the pipeline stage the project waits for. `help.md` Step 4 holds the rule of the previous step whole — what counts as one and what ends it — another command, the command it named having taken it, the person setting it aside — the order before an Open line, several matters and alternatives, the first line — and the empty-argument rows of `fix.md` and `rule.md` name it and state what decides before anything is taken, since a command that believes it has its argument opens no form and never reads `help.md`: another command run since ends the step, alternatives it left open go to the form, and the first line says what was taken and how to give another; `rule.md` admits a convention taken this way as an agent-originated one. The sign of the engine's own repository is the file `scripts/generate-checksums.js` at the project root, as in step 10 of the audit of `analyze.md`: with it, `sync.md` runs `node scripts/sync.js [--dry-run]` when no area and no workspace is named, and `fix.md` takes the skill folder for the product and runs `feedback discard {id}` after the change of a note is recorded, a note of the kind `missing-capability` or `improvement` becoming a change of the kind `addition` or `revision`; what a repair owes there beyond that — the harness case, its negative control, the static checks, the version event — stands in the rules of the set and is not repeated in the body. `analyze.md` names `/magicspec run "…"`, the chore lane, for a containment leak and a coupling, and relays the remedy of the integrity warning, which `lib/engine-integrity.js` words for the installation it runs in; the table of `status.md` states the order of `nextStep` in `lib/doc-set-state.js`. `analyze.md` recommends `/magicspec sync` for a drift of the repository's documentation. The bullet of the next step in `rule.md` gives the commands in their order, the amendment of a rule that conflicts first, and its finalization step holds the sentence of `ship.md`, `docs.md`, `measure.md` and `review.md` on two lines that differ, and so does the report of `simulate.md`, whose proposal stays in `Last run`; `help.md` Step 4 reads the previous step from the report and not from the finalization's line under it, and is the form of the offer of `help {command}` too. The *Entry* of `fix.md` reads for its form, beside `feedback list` and the `Last run` records, the newest record of a diff review under `reviews/`, leaving out what a `Source` of `changes.md` names and putting the findings that failed the diff first; its *Review Findings* takes `R{n}` for those alone, for the notes when there are none and for every finding of a record that marks none, and its Step 6 writes under `Evidence` what the repair must keep; `review.md` marks each finding of a diff `blocks` or `note`, runs `review-scope` in Step 1 and `review-scope --record` in Step 6, and `ship.md` asks the same script whether the review of a branch is missing, and an answered report goes to its Step 6 as `satisfied`. `ship.md` knows a release that stopped by a commit `release: v{version}` since the last tag, its heading in `CHANGELOG.md` and no tag of that version. The Shared Pre-flight of `analyze.md` sends a registered workspace without a folder to step 13 of Mode C, which renames the entry of `workspace.json`, in `default` too, when one entry without a folder and one unregistered folder with a `product.md` remain. `measure.md` writes the chore lane as `/magicspec run "{change}"`.

- Defines: —
- Visibility: interface
- Realizes: workflows.6, workflows.7, workflows.8, workflows.9, workflows.10, workflows.11, workflows.12, workflows.13, workflows.14, workflows.15, workflows.16, workflows.18, workflows.20, workflows.21, workflows.22, workflows.23, workflows.25, workflows.27
- Accept: every link between bodies and modules resolves to a file of the skill folder, and no body exists without a row of the router; the shipped-text cases of the idea taken to the built product and of the one next step pass
- Rev: 19 — C190

### workflows.b3 — The shared modules

`skills/magicspec/references/context.md` (workspace resolution, the context load, the memory fence) and `init.md` (silent initialization), which the bodies read where they say so. `context.md` §Workspace Resolution Chain states when a bare word stops a command, with the line `HALT: Unknown workspace '{x}'. Available: [{list}].` and the line that says to quote the word, and each argument table of a body that reads unmatched text says that it means quoted text or text of several words. `context.md` §Post-Resolution says once, for every body, what the `Script` lines of `context-load` mean: they are for the agent and are not relayed, they are looked at before a routine is done by hand, a `before` or `after` line names a script whose place the person allowed, to run at that place, and a `Script not allowed` line is told to the person in one line, once in the session, with the command to run at their terminal, and its script is not run there. `references/rules/project-scripts.md` and `docs/project-scripts.md` say that `@with` asks for a place, that the person gives it with `project-scripts --allow` at their own terminal, that the agent never runs it and names the command instead, and that a changed script loses its place. `references/rules/project-scripts.md` is the one text of the conditions, the boundary with the product, the header with an example, the writing of a script and its use. `context.md` §Post-Resolution step 2 defines the live lines of `memory/state.md` — `Now`, `Next`, `Open` and `Guard`, as `context-load` prints them, or the search `^- (Now|Next|Open|Guard):` where it did not run —, says that the file is never read whole and that a `Done` line is found by its address or with `memory-query`; the bodies, the role cards and `SKILL.md` name the live lines where they send the agent to the file. `init.md` is run by each command whose body names it (*Auto-Init*, *Pre-flight*); its Scope Filter decides whether an integrity warning halts, with every file in scope while there is no registry or no `scope` in the entry, and it draws the four files `init` writes: the registry, the settings, the readme and the live state.

- Defines: —
- Visibility: interface
- Realizes: workflows.2, workflows.23, workflows.31, workflows.39, workflows.40, workflows.41, workflows.42
- Accept: each module is named by at least one body; the shipped-text cases of the bare unknown word and of the live lines pass
- Rev: 10 — C133

### workflows.b4 — The ceilings of the bodies

The case `command bodies: each stays within its ceiling` of `tests/engine/shipped-text-bodies.js` holds one table from the name of a body to its ceiling in KiB, reads `skills/magicspec/workflows/` and compares: a body with no entry, an entry with no body and a body over its ceiling each fail it with the name, the size and the ceiling. A ceiling is the size of the body when it was set, with half a KiB added and rounded up to a whole one.

- Defines: —
- Visibility: internal
- Realizes: workflows.43
- Accept: the case passes over the shipped bodies, and its comparison gives one line for a body over its ceiling, one for a body without an entry and one for an entry without a body
- Rev: 1 — C118

### workflows.b5 — The update body

`skills/magicspec/workflows/update.md`, in the shape of `sync.md`: its entry with the forms `edge` and `--dry-run`, the Input Pass line, its invariants, the one step that runs `node scripts/executor.js update [edge] [--dry-run]` and relays its report, its checklist and its handoffs. The card `roles/prompt-engineer.md` names it among the bodies of its Input Pass, `DRIFT_EXEMPT` of `context-load.js` and `WORKFLOWS` of `lib/feedback.js` hold it, and the table of the ceilings (workflows.b4) has its row.

- Defines: —
- Visibility: interface
- Realizes: workflows.45
- Accept: the shipped-text case of the update body passes
- Rev: 1 — C144
