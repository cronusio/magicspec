---
name: magicspec
description: Runs the Specification-Driven Development pipeline of a project with `spec`, `plan`, `task`, `run` and `goal` to specify, plan, break down and build, `resume` to continue interrupted work, `fix` to repair a defect, `simulate` to run the product's user scenarios, `review`, `measure` and `guard` to judge, score and bound the work, `ship` and `docs` to deliver and document it, and `analyze` (`graph`), `rule`, `status`, `sync`, `update` and `help` to keep the project and the engine healthy. Use when the user asks to specify, plan, build, fix, test, review, measure, commit, release or document work through SDD, to resume it, to record a rule, to audit the project or see where it stands, and when the user types `magicspec` with or without a command.
argument-hint: "<command> [argument]"
---

# MagicSpec

One skill, one command: `/magicspec <command> [argument]`. Every command runs its body, `workflows/<command>.md`; this file only routes to it.

**Paths.** Every path in this skill is relative to the folder that holds this file; scripts run as `node <this folder>/scripts/executor.js <script> [args]`. Project files are relative to the project root, which the executor finds.

## Commands

The first word after `magicspec` is the command when it equals a command name, in any letter case; the rest is its argument. Typed as text, `magicspec:<command>` and `magicspec.<command>` are read as that command and never printed: run it and say in one line that the form is `/magicspec <command>`. A plugin's entry `/magicspec:<command>` (`commands/`) only hands its line to this file.

| Command | Group | What it does, and what it is not for | Argument | When it is missing | Demand |
| --- | --- | --- | --- | --- | --- |
| `spec` | pipeline | Writes, changes and checks the documents of a project, from a raw idea to checked units; it ends at the documents, and building it is `goal` | an idea [`from {source}`] · `amend {file} …` · `apply review` | **required** — up to three suggested topics, the highest-coverage gaps first; free text; none asked when an `- Open:` line of the live state ends with `/magicspec spec`, alone or followed by its workspace | deep |
| `plan` | pipeline | Plans and replans: which milestones build what, in what order, and what waits in the backlog | an order or membership directive · `apply review` · a workspace | optional — revalidate the whole plan | deep |
| `task` | pipeline | Breaks a planned milestone into atomic tasks, each with its observable check, and packs what each builder reads | a decomposition directive · a workspace | optional — decompose the next ready milestone; a missing or stale plan ends with `/magicspec plan` as the next step | standard |
| `run` | pipeline | Builds the next ready tasks, side by side when subagents build them; a quoted change that alters no specified behaviour runs as one chore with its check | a workspace · a task identifier · `"{change}"` · `--scope {path}` | optional — the next ready task | standard |
| `goal` | pipeline | Pursues a goal through the pipeline without pausing between steps, stopping on a closed list of conditions and reporting once; the command for a change to behaviour | a goal statement · `M3` · `M3..M5` · `plan` · `5 tasks` | optional — a recorded goal that is not finished continues; otherwise the next milestone; with neither, asked for | per step |
| `resume` | pipeline | Continues interrupted work — a command cut off, a task in flight, a recorded goal — from its last checkpoint, and keeps session notes; not for where the project stands (`status`) | a workspace · `save` · `list` · `show` | optional — the resolved workspace, then every registered one | per step |
| `fix` | quality | Triages and repairs reported defects: reproduces each, classifies it by a closed rule, repairs it with a regression check left behind; not for a revert (`ship revert`) | a defect · `pr {number}` · `ci` · a review finding · `--scope {path}` | **required** — the open findings (diagnostics, feedback notes, simulation and review findings); free text | deep |
| `simulate` | quality | Runs the product's user scenarios, live or traced and always labelled, each failed step a finding; `explore` derives them where none are written; not for scores (`measure`) | an area · a feature · `explore` · `--live-only` | optional — every scenario | standard |
| `review` | quality | Judges without changing: scores an idea, a unit or the plan through four lenses, or checks a diff through five passes to a pass or a fail, and writes only its record; not for auditing the records (`analyze`) | an idea · a unit · `plan` · `diff [{base}]` · `--adversarial` · `--second-pass` | optional — the diff in progress, else the plan | deep |
| `measure` | quality | Scores health, security and performance, each against its baseline, and keeps the debt register; not for user scenarios (`simulate`) | `health` · `security` · `performance` · `--baseline` · `--branch {ref}` | optional — all three kinds | standard |
| `guard` | quality | Sets the advisory limits of a session: `careful` warns before a destructive command, `freeze` keeps edits inside a path, `off` clears them | `careful` · `freeze {path}` · `off` | optional — show what holds | light |
| `ship` | delivery | Delivers finished work, one stage per call: `commit`, `push`, `pr`, `land`, `watch`, `release`, and `revert`, the one way back; not for building or repairing (`run`, `fix`) | a stage, then its argument | optional — the stage the project's state calls for | standard |
| `docs` | delivery | Writes and checks the product's documentation, one kind per call: `sync`, `write`, `diagram`, `notes`, `migration`, `onboarding`; not for derived blocks (`sync`) | a kind, then its target · `--html` | optional — `sync` | standard |
| `analyze` (aliases `audit`, `graph`) | project | Audits the project against its documents, rules and engine integrity, writes the documents of a project from its code, and in its `graph` mode maps the knowledge graph; not for judging one change (`review`) | a mode · a focus directive · `graph [visualize]` | optional — the full audit | deep |
| `rule` | project | Adds, amends or removes a project convention, for every workspace or one, and keeps notes apart from the conventions | the rule text · `amend {id}` · `remove {id}` · `note` · `notes` · `prune` | **required** — the rule candidates the latest audit reported, when there are any; free text | standard |
| `status` | project | Briefs a session on where the project stands, read-only; `retro` renders a retrospective, written only with `save` | a workspace · `retro` | optional — the resolved workspace | light |
| `sync` | project | Brings derived state — live memory, projections, graph, version anchors, registered documentation blocks — back in line with its sources, and reports what needs a judgement instead of settling it | an area · a workspace · `--dry-run` | optional — every area, every workspace | light |
| `update` | project | Installs a newer engine when one is published, keeping the previous one: the latest release, or with `edge` the branch `master`; not for the project's own dependencies (`run`) | `edge` · `--dry-run` | optional — the latest release | light |
| `help` | — | Lists the commands, explains one and offers to run one, in the host's choice form or in the chat | a command · a language | optional — the whole list and the picker | light |

Pipeline: `spec` → `plan` → `task` → `run`, one stage per invocation: a stage ends by recording what the next needs and naming the next command with its demand, so the model can be switched between stages. `goal` drives it without pausing; the other commands stand beside it.

**Demand** is advice for whoever chooses the model, never a condition of running: `deep` for output others build on, `standard` for applying a settled plan, `light` for a report or a mechanical pass. `goal` has no demand of its own: each of its steps carries the demand of the command it runs (`per step`), and `resume` carries the demand of the command it continues. An **alias** in the command cell is read as its command wherever a command name is read.

## Dispatch

1. **Name the command.** Take the first word after `magicspec` and compare it with the command column, ignoring letter case.
   - It equals a command name, or an alias in its row (`audit` is `analyze`, `graph` is `analyze graph`) → that command, and the rest of the input is its argument. An alias runs the command with no narration, and every text the engine prints names the command by its own name.
   - Nothing follows `magicspec`, or the word is `help` → the interactive help, `workflows/help.md`.
   - The text reports a problem or wish about this skill, not the project → always-on §9.
   - A word one edit from a command name or an alias (a letter added, removed, changed or swapped) and no word of the text's language → the same help with the typed text kept, that command first; nothing runs before the user has chosen. Any other text → step 3.
   - Input in quotation marks is text naming no command (step 3) even when its first word is a command name.
2. **Meet the argument contract.** The *When it is missing* column is binding.
   - **Required** and absent, and not named by the previous step (`help.md` Step 4; a command run since ends it, a read-only one (`status`, `help`) included) → first take the `- Open:` lines of `memory/state.md` of the workspace: one that holds it is the argument. With none, ask for it once, through the argument form of `workflows/help.md`, and do nothing until it is given. A dismissed form runs nothing; say so in one line.
   - **Optional** and absent → run the default the column states, and say in the first line which default ran and how to pass an argument.
   - Never ask for an optional argument, never ask again once the argument is given, never ask in the middle of a workflow. These are the only questions the router asks (escalation entry E7).
3. **Check that the argument can be this command's.** Judge the text after a command name against the *Argument* column. When it cannot be that command's argument — a product idea after a command that takes only a workspace, an identifier or a directive about existing artifacts — route it to `goal` instead and narrate one `[DR]` line with the override. A single unknown word where a workspace name goes is never routed: the command stops on it (`references/context.md` §Workspace Resolution Chain).
   - **The reverse (a defect report is not an idea).** Input given to `spec` that is a defect report — an error message or stack trace, a pasted bug report, or a statement that existing behaviour is wrong ("X does not work", "Y fails when Z") with nothing new to build — runs `fix` instead, and the line is `[DR] Routed to fix — a defect report, not an idea. (Override: /magicspec spec "{text}")`. Input that both reports a defect and asks for new behaviour goes to `fix` for the defect; the new behaviour is a specification gap it records or the next step it names. A feature request or a plain idea is never a defect report, and a text that was routed once and arrives at `spec` again — the override — stays an idea and is not routed twice.
   - **Text naming no command runs as it reads, with one `[DR]` line and its override.** What the product should do → `goal`; a convention for the work (always, never, from now on) → `rule`; both → `goal`, whose `spec` hands the convention to `rule` first; a defect report → `fix`; read both ways → `goal`. Another command's act (planned work, a chore, a build, a delivery, a report) → that command, the text as its argument. A command typed first is rerouted only by the two rules above.
4. **Read the body.** Read `workflows/<command>.md` in full before doing anything else, and follow it; an alias reads its command's body.
5. The shared modules a body names (`references/context.md`, `references/init.md`) are read when the body says so. Automation goes through `scripts/executor.js` only; do not invent scripts for engine operations.

## Always-on rules

The session rules (engine upgrade detection, the spec graph, finalization, the milestone record, replan, containment, decision posture, bug reporting, the cold-context resume check) are in `CONSTITUTION.md` in this folder. A host loads a copy each session; when it did not, read the file before the first command.
