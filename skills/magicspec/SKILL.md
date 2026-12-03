---
name: magicspec
description: Runs the Specification-Driven Development pipeline of a project with `spec`, `plan`, `task`, `run` and `goal` to specify, plan, break down and build, `resume` to continue interrupted work, `fix` to repair a defect, `simulate` to run the product's user scenarios, `review`, `measure` and `guard` to judge, score and bound the work, `ship` and `docs` to deliver and document it, and `analyze` (`graph`), `rule`, `status`, `migrate`, `sync` and `help` to keep the project healthy. Use when the user asks to specify, plan, build, fix, test, review, measure, commit, release or document work through SDD, to resume it, to record a rule, to audit the project or see where it stands, and when the user types `magicspec` with or without a command.
argument-hint: "<command> [argument]"
---

# MagicSpec

One skill, one command: `/magicspec <command> [argument]`. Every command runs its body, `workflows/<command>.md`; this file only routes to it.

**Paths.** Every path in this skill is relative to the folder that holds this file; scripts run as `node <this folder>/scripts/executor.js <script> [args]`. Project files are relative to the project root, which the executor finds.

## Commands

The grammar is `/magicspec <command> [argument]`. The first word after `magicspec` is the command when it equals a command name, in any letter case; the rest is its argument. The colon spelling `magicspec:<command>` and the dot spelling `magicspec.<command>`, typed as text, are read as that command too and are never printed: run the command and say in one line that the form is `/magicspec <command>`. No host receives a per-command entry: this file is the only surface.

| Command | Group | What it does, and what it is not for | Argument | When it is missing | Demand |
| --- | --- | --- | --- | --- | --- |
| `spec` | pipeline | Creates, amends and checks specifications and the registry, from a raw idea through status promotion; it ends at the specification, and building it is `goal` | an idea [`from {source}`] · `amend {file} …` · `apply review` · `stabilize [workspace]` | **required** — up to three suggested topics, the highest-coverage gaps by DA-3; free text | deep |
| `plan` | pipeline | Plans and replans: which specifications are built in which phase, in what order, and what waits in the backlog | an order or membership directive · `apply review` · a workspace | optional — revalidate the whole plan | deep |
| `task` | pipeline | Turns a planned phase into atomic tasks, tracks and verify lines, and keeps their recorded state in step with the plan | a decomposition directive · a workspace | optional — decompose the active phase; a missing or stale plan ends with `/magicspec plan` as the next step | standard |
| `run` | pipeline | Executes the planned tasks of the active phase, in parallel tracks when they are independent; a quoted change that alters no specified behaviour runs as one chore with its check | a workspace · a task identifier · `"{change}"` · `--scope {path}` | optional — the active phase | standard |
| `goal` | pipeline | Pursues a goal through the pipeline without pausing between steps, stopping on a closed list of conditions and reporting once; the command for a change to behaviour | a goal statement · `phase-3` · `phase-3..5` · `plan` · `5 tasks` | optional — a recorded goal that is not finished continues; otherwise the active phase | per step |
| `resume` | pipeline | Continues interrupted work — a command cut off, a task in flight, a recorded goal — from its last checkpoint, and keeps session notes; not for where the project stands (`status`) | a workspace · `save` · `list` · `show` | optional — the resolved workspace, then every registered one | per step |
| `fix` | quality | Triages and repairs reported defects: reproduces each, classifies it by a closed rule, repairs it with a regression check left behind; not for a revert (`ship revert`) | a defect · `pr {number}` · a review finding · `--scope {path}` | **required** — the open findings (diagnostics, feedback notes, simulation and review findings); free text | deep |
| `simulate` | quality | Runs the product's user scenarios, live or traced and always labelled, each failed step a finding; `explore` derives them where none are written; not for scores (`measure`) | an area · a feature · `explore` · `--live-only` | optional — every scenario | standard |
| `review` | quality | Judges without changing: scores an idea, a specification or the plan through four lenses, or checks a diff through five passes, and writes only its record; not for auditing the records (`analyze`) | an idea · a specification · `plan` · `diff [{base}]` · `--adversarial` · `--second-pass` | optional — the diff in progress, else the plan | deep |
| `measure` | quality | Scores health, security and performance, each against its baseline, and keeps the debt register; not for user scenarios (`simulate`) | `health` · `security` · `performance` · `--baseline` · `--branch {ref}` | optional — all three kinds | standard |
| `guard` | quality | Sets the advisory limits of a session: `careful` warns before a destructive command, `freeze` keeps edits inside a path, `off` clears them | `careful` · `freeze {path}` · `off` | optional — show what holds | light |
| `ship` | delivery | Delivers finished work, one stage per call: `commit`, `push`, `pr`, `land`, `watch`, `release`, and `revert`, the one way back; not for building or repairing (`run`, `fix`) | a stage, then its argument | optional — the stage the project's state calls for | standard |
| `docs` | delivery | Writes and checks the product's documentation, one kind per call: `sync`, `write`, `diagram`, `notes`, `migration`, `onboarding`; not for derived blocks (`sync`) | a kind, then its target · `--html` | optional — `sync` | standard |
| `analyze` (aliases `audit`, `graph`) | project | Audits the project against its registry, rules and engine integrity, reverse-engineers specifications from code, and in its `graph` mode maps the specification knowledge graph; not for judging one change (`review`) | a mode · a focus directive · `graph [visualize]` | optional — the full audit | deep |
| `rule` | project | Adds, amends or removes a project convention in the constitution, global or per workspace, and keeps notes apart from the conventions | the rule text · `amend {id}` · `remove {id}` · `note` · `notes` · `prune` | **required** — the rule candidates the latest audit reported, when there are any; free text | standard |
| `status` | project | Briefs a session on where the project stands, read-only; `retro` renders a retrospective, written only with `save` | a workspace · `retro` | optional — the resolved workspace | light |
| `migrate` | project | Moves a project from the earlier layout to this skill folder, or one 3.x workspace to the 4.0 document set: a dry run, one consent question, then the apply step | `--to 4` · a workspace after it (`--apply` only after consent) | optional — the move from the earlier layout | light |
| `sync` | project | Brings derived state — registries, projections, graph, version anchors, registered documentation blocks — back in line with its sources, and reports what needs a judgement instead of settling it | an area · a workspace · `--dry-run` | optional — every area, every workspace | light |
| `help` | — | Lists the commands, explains one and offers to run one, in the host's choice form or in the chat | a command · a language | optional — the whole list and the picker | light |

Pipeline: `spec` → `plan` → `task` → `run`, one stage per invocation: a stage ends by recording what the next needs and naming the next command with its demand, so the model can be switched between stages. `goal` drives it without pausing; the other commands stand beside it. The group is the first step of the picker.

**Demand** is advice for whoever chooses the model, never a condition of running: `deep` for output others build on, `standard` for applying a settled plan, `light` for a report or a mechanical pass. `goal` has no demand of its own: each of its steps carries the demand of the command it runs (`per step`), and `resume` carries the demand of the command it continues. An **alias** in the command cell is read as its command wherever a command name is read.

## Dispatch

1. **Name the command.** Take the first word after `magicspec` and compare it with the command column, ignoring letter case.
   - It equals a command name, or an alias in its row (`audit` is `analyze`, `graph` is `analyze graph`) → that command, and the rest of the input is its argument. An alias runs the command with no narration, and every text the engine prints names the command by its own name.
   - Nothing follows `magicspec`, or the word is `help` → the interactive help, `workflows/help.md`.
   - It is any other word → the same help with the typed text kept; its first, recommended choice is the command one edit away from a command name or an alias (one letter added, removed or changed), else the command step 3 reads the whole text as. Nothing runs before the user has chosen.
   - Input in quotation marks is an idea for `spec` even when its first word is a command name; `spec` followed by the text says the same.
2. **Meet the argument contract.** The *When it is missing* column is binding.
   - **Required** and absent → ask for it once, through the argument form of `workflows/help.md`, and do nothing until it is given. A dismissed form runs nothing; say so in one line.
   - **Optional** and absent → run the default the column states, and say in the first line which default ran and how to pass an argument.
   - Never ask for an optional argument, never ask again once the argument is given, never ask in the middle of a workflow. These are the only questions the router asks (escalation entry E7).
3. **Check that the argument can be this command's.** Judge the text after a command name against the *Argument* column. When it cannot be that command's argument — a product idea after a command that takes only a workspace, an identifier or a directive about existing artifacts — route it to `spec` instead and narrate one `[DR]` line with the override.
   - **The reverse (a defect report is not an idea).** Input given to `spec` that is a defect report — an error message or stack trace, a pasted bug report, or a statement that existing behaviour is wrong ("X does not work", "Y fails when Z") with nothing new to build — runs `fix` instead, and the line is `[DR] Routed to fix — a defect report, not an idea. (Override: /magicspec spec "{text}")`. Input that both reports a defect and asks for new behaviour goes to `fix` for the defect; the new behaviour is a specification gap it records or the next step it names. A feature request or a plain idea is never a defect report, and a text that was routed once and arrives at `spec` again — the override — stays an idea and is not routed twice.
   - **Text that names no command is read against the plan first.** Work a task, phase or specification of the plan already holds → `run`; a change that alters no specified behaviour → `run` with the text quoted (its chore lane); a request for the specification itself — to specify, to amend a specification, a quoted idea — → `spec`; any other change to behaviour, new or already built → `goal`. A command typed first is rerouted only by the two rules above.
4. **Read the body.** Read `workflows/<command>.md` in full before doing anything else, and follow it; an alias reads its command's body.
5. The shared modules a body names (`references/context.md`, `references/init.md`, `references/retrospective.md`) are read when the body says so. Automation goes through `scripts/executor.js` only; do not invent scripts for engine operations.

## Always-on rules

The session rules (engine upgrade detection, the spec graph, finalization, archival, replan, containment, decision posture, bug reporting, the cold-context resume check) are in `CONSTITUTION.md` in this folder. A host loads a copy each session; when it did not, read the file before the first command.
