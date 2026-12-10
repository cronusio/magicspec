# workflows — The command bodies

Depends on: kernel, templates, roles, bootstrap, integrity, diagnostics, session, finalizer, audit, graph, memory_index, doc_set, migration, sync

## Purpose

One body per command states what an agent does when that command runs: its triggers, its invariants, its steps, the subcommands it calls, its checklist and its handoffs. The shared modules the bodies name — workspace resolution and context loading, project initialization, the retrospective — are written once and read where a body says so.

## Requirements

### workflows.1 — One stage per invocation

A pipeline body (spec, plan, task, run) runs one stage, records in the workspace's files what the next stage needs, and ends by naming the next command with its reasoning demand; it never starts the next stage itself unless the request asked for it. Each body describes the document set alone: no body keeps steps for the 3.x layout.

- Accept: each of the four bodies ends its handoff by naming exactly one next command and holds a section for the document set
- Rev: 2 — C27
- Was (rev 1): A pipeline body (spec, plan, task, run) runs one stage, records in the workspace's files what the next stage needs, and ends by naming the next command with its reasoning demand; it never starts the next stage itself unless the request asked for it. On a document set each pipeline body follows its own section for the set. Accept: each of the four bodies ends its handoff by naming exactly one next command and holds a section for the document set

### workflows.2 — Context first

Every body that acts on a workspace chooses it through `resolve-workspace` before reading any workspace file, prints the routing line once when more than one workspace is registered, applies the shared context module and runs the pre-flight; a missing state folder is initialized silently. A workspace of the 3.x layout is not read: the body relays the line the choice stopped with and ends.

- Accept: each such body's checklist names the workspace routing line, and none reads a workspace file before resolving it
- Rev: 2 — C26

### workflows.3 — Specifying

`spec` turns an idea into specifications after the input pass and the intake gate — which may ask only for intent, only after the repository is exhausted, and only for a contradictory, doubly readable or under-specified idea — reviews each written specification against the others that share a mechanic, writes the neutral layer, its cross-stack review and the stack layer, and records every later input as a change. A source pass reads the outside material a request names (`from {source}`) before the intake and records it as the specification's source; a wording amendment rewrites many records keeping their meaning, checked by an equal count of statements before and after; `apply review {id}` writes the recommendations of a review that the person accepted. A convention that the router's reading found beside an idea is handed to `rule` before anything is written, and the specification is written to comply with it; typed after `spec` itself, only a convention the person marks as one ("remember that", "project rule:") is split off. A stack is a technical realization and is never asked: the stack layer is always written with the first version, from the stack the input, the repository or the rules name and, where none does, from the one the consequence forecast chooses, kept as a decision line and as an assumption on the profile; a set that has no stack layer gets it from a bare `spec {workspace}`.

- Accept: the body states the intake gate's three conditions and that technical realization is never asked, names the source pass, the wording amendment and `apply review`, and hands a convention the router's reading found to `rule` before it writes; a first version written from an idea that names no stack holds a stack layer and the invocation narrates one decision line naming the stack; `spec {workspace}` on a set with `product.md` and no `stack/` writes the layer alone and asks nothing
- Rev: 5 — C27
- Was (rev 4): `spec` turns an idea into specifications after the input pass and the intake gate — which may ask only for intent, only after the repository is exhausted, and only for a contradictory, doubly readable or under-specified idea — reviews each written specification against the others that share a mechanic, and on a document set writes the neutral layer, its cross-stack review and the stack layer, and records every later input as a change. A source pass reads the outside material a request names (`from {source}`) before the intake and records it as the specification's source; a wording amendment rewrites many records keeping their meaning, checked by an equal count of statements before and after; `apply review {id}` writes the recommendations of a review that the person accepted. A convention that the router's reading found beside an idea is handed to `rule` before anything is written, and the specification is written to comply with it; typed after `spec` itself, only a convention the person marks as one ("remember that", "project rule:") is split off. A stack is a technical realization and is never asked: the stack layer is always written with the first version, from the stack the input, the repository or the rules name and, where none does, from the one the consequence forecast chooses, kept as a decision line and as an assumption on the profile; a set that has no stack layer gets it from a bare `spec {workspace}`. Accept: the body states the intake gate's three conditions and that technical realization is never asked, names the source pass, the wording amendment and `apply review`, and hands a convention the router's reading found to `rule` before it writes; a first version written from an idea that names no stack holds a stack layer and the invocation narrates one decision line naming the stack; `spec {workspace}` on a set with `product.md` and no `stack/` writes the layer alone and asks nothing

### workflows.4 — Planning and decomposing

`plan` owns the milestones, their order and the backlog, is the replanning command, and writes the accepted recommendations of a plan review (`apply review {id}`); `task` turns a milestone into atomic tasks with their order and observations; a stale or missing plan sends `task` back to `plan`. A replan that extends or revises a milestone not done whose tasks are written records for it an `- Open:` line ending with `/magicspec task`, and `task` writes the tasks that milestone then lacks into its task file.

- Accept: the task body names `/magicspec plan` as the next step when the plan is missing or stale, and the plan body names `apply review`; the plan body's section for the document set names the Open line of a revised milestone, and the task body's selects that milestone
- Rev: 4 — C27
- Was (rev 3): `plan` owns the phases, their order and the backlog, is the replanning command, and writes the accepted recommendations of a plan review (`apply review {id}`); `task` turns the active phase into atomic tasks with tracks and observations; a stale or missing plan sends `task` back to `plan`. On a document set, a replan that extends or revises a milestone not done whose tasks are written records for it an `- Open:` line ending with `/magicspec task`, and `task` writes the tasks that milestone then lacks into its task file. Accept: the task body names `/magicspec plan` as the next step when the plan is missing or stale, and the plan body names `apply review`; the plan body's section for the document set names the Open line of a revised milestone, and the task body's selects that milestone

### workflows.5 — Running

`run` executes the ready tasks of the milestones, in parallel when they are independent, applies the review roles at their gates, records a task's start and its dead ends so a session can resume, and after a drift from the plan leaves exactly one visible next step. Its chore lane carries a change that alters no specified behaviour — a test for behaviour that exists, tooling, environment, a licence, a dependency bump, housekeeping, a cleanup that keeps behaviour — as one recorded task with its check and no specification or plan, and sends a change that alters specified behaviour to `goal`; a scope path keeps its edits inside that path. A task that cannot be done and a milestone whose observation does not hold are each an `- Open:` line that ends with the one command resolving it. A finding that only a missing milestone causes is the plan's to settle and holds back none of the tasks already written: the run builds them and its finalization names `plan`. The builder of a task is given the `- Open:` lines that name the task, the dead ends an earlier attempt recorded, and an approach such a line records as not holding is retried only with a stated difference.

- Accept: the body records the task start before the first edit and names one next step after a drift; the chore lane names its test against the specifications and its handover to `goal`; the run body's section for the document set states that an Open line ends with the command that resolves it; a milestone whose last task is built beside a placed change that names no milestone is recorded done, and the invocation names `plan`; the run body for the document set hands the builder the Open lines of its task and requires a stated difference to retry a recorded approach
- Rev: 6 — C27
- Was (rev 5): `run` executes the tasks of the active phase, in parallel tracks when they are independent, applies the review roles at their gates, records a task's start and its dead ends so a session can resume, and after a drift from the plan leaves exactly one visible next step. Its chore lane carries a change that alters no specified behaviour — a test for behaviour that exists, tooling, environment, a licence, a dependency bump, housekeeping, a cleanup that keeps behaviour — as one recorded task with its check and no specification or plan, and sends a change that alters specified behaviour to `goal`; a scope path keeps its edits inside that path. On a document set, a task that cannot be done and a milestone whose observation does not hold are each an `- Open:` line that ends with the one command resolving it. On a document set a finding that only a missing milestone causes is the plan's to settle and holds back none of the tasks already written: the run builds them and its finalization names `plan`. On a document set the builder of a task is given the `- Open:` lines that name the task, the dead ends an earlier attempt recorded, and an approach such a line records as not holding is retried only with a stated difference. Accept: the body records the task start before the first edit and names one next step after a drift; the chore lane names its test against the specifications and its handover to `goal`; the run body's section for the document set states that an Open line ends with the command that resolves it; a milestone whose last task is built beside a placed change that names no milestone is recorded done, and the invocation names `plan`; the run body for the document set hands the builder the Open lines of its task and requires a stated difference to retry a recorded approach

### workflows.6 — Repair and verification

`fix` reproduces a reported defect, capturing the state that reproduces it, classifies it against the specifications by a closed rule, repairs it and leaves a regression check; review comments on a pull request and the findings of a review are reports it takes; a defect seen only on a device stays open behind a numbered manual check; a scope path keeps its edits inside that path; going back to an earlier state is `ship revert`, never a repair. `simulate` runs the product's user scenarios, live or traced and labelled as such, and hands each failed step to `fix`; its explore mode derives scenarios where none are written, drives a URL when the host can, keeps screenshots as evidence and scores the run.

- Accept: the fix body requires a reproduction before a repair and a check that fails without it, and holds no revert; the simulate body names its explore mode with its evidence and score
- Rev: 2 — C5

### workflows.7 — Working without pausing

`goal` drives the pipeline toward a stated goal, a milestone, a range of milestones, the whole plan or a number of tasks without pausing between steps, stops only on its closed list of conditions, queues every consent until it stops and reports once; `resume` continues a command cut off from its last checkpoint, a task left in progress or a recorded goal. When every milestone of a set is done and the set still names work beyond them — a change not built, an entry of the Backlog, derived state out of line, a scenario that has not run or whose last run failed — `goal` with no argument does not stop on a statement that nothing is pending: it asks one question at its start, at which stage of that chain the goal should end, with the whole chain as the recommended answer, and then pursues the chain to that stage. A goal hands a named document, or a breaking change that has no migration guide, to `docs`, and commits each repair only when the goal says so. `resume` also saves the session's context on request, lists what is saved and shows one. With no argument on a project with nothing written yet — no recorded goal, no plan and no specification — `goal` asks once what to build and pursues the answer as a statement; the router hands it, as a statement, text that names no command and says what the product should do. A goal that stopped for no progress is continued with its count of iterations without progress set back to zero, so the stop that ended one attempt does not end the next at its first iteration.

- Accept: the goal body lists its stop conditions as a closed list and states that a queued consent is asked only when the mode stops; with every milestone done and work left in the chain, a bare `goal` asks one question about the stage to end at and runs the chain to it, and with the chain empty it says what the set waits for and records nothing; the goal body names its handover to `docs` and its commit option; the resume body names save, list and show; a bare `goal` on a project with nothing written asks once what to build; the goal body continues a goal stopped for no progress with `withoutProgress` set back to 0
- Rev: 6 — C27
- Was (rev 5): `goal` drives the pipeline toward a stated goal, a phase, a range of phases, the whole plan or a number of tasks without pausing between steps, stops only on its closed list of conditions, queues every consent until it stops and reports once; `resume` continues a command cut off from its last checkpoint, a task left in progress or a recorded goal. When every milestone of a set is done and the set still names work beyond them — a change not built, an entry of the Backlog, derived state out of line, a scenario that has not run or whose last run failed — `goal` with no argument does not stop on a statement that nothing is pending: it asks one question at its start, at which stage of that chain the goal should end, with the whole chain as the recommended answer, and then pursues the chain to that stage. A goal hands a named document, or a breaking change that has no migration guide, to `docs`, and commits each repair only when the goal says so. `resume` also saves the session's context on request, lists what is saved and shows one. With no argument on a project with nothing written yet — no recorded goal, no plan and no specification — `goal` asks once what to build and pursues the answer as a statement; the router hands it, as a statement, text that names no command and says what the product should do. A goal that stopped for no progress is continued with its count of iterations without progress set back to zero, so the stop that ended one attempt does not end the next at its first iteration. Accept: the goal body lists its stop conditions as a closed list and states that a queued consent is asked only when the mode stops; with every milestone done and work left in the chain, a bare `goal` asks one question about the stage to end at and runs the chain to it, and with the chain empty it says what the set waits for and records nothing; the goal body names its handover to `docs` and its commit option; the resume body names save, list and show; a bare `goal` on a project with nothing written asks once what to build; the goal body continues a goal stopped for no progress with `withoutProgress` set back to 0

### workflows.8 — Health

`analyze` audits the project against its registry, rules and engine integrity and audits the document set, or writes it from the existing code; after every run it records the engine's version as the snapshot in the registry of workspaces; its graph mode builds, analyzes and visualizes the specification graph, `graph` being its alias. `rule` adds, amends or removes a convention after its admission gate, and keeps notes it can list and prune; `status` briefs a session read-only and renders a retrospective over a range, written only when the person asks to save it.

- Accept: the analyze body names its four modes, its graph mode and its section for the document set, and its snapshot step names the registry of workspaces; the status body writes nothing but a retrospective it was asked to save
- Assumption: a convention meant for every workspace of a project that has no global constitution is written by `rule` into the `rules.md` of each workspace — if wrong: a project-wide rules document returns to the state folder and the context load reads it first
- Rev: 4 — C27
- Was (rev 3): `analyze` audits the project against its registry, rules and engine integrity and reverse-engineers specifications from existing code, and on a document set audits the set or writes it from the code; after every run it records the engine's version as the snapshot in the registry of workspaces; its graph mode builds, analyzes and visualizes the specification graph, `graph` being its alias. `rule` adds, amends or removes a convention after its admission gate, and keeps notes it can list and prune; `status` briefs a session read-only and renders a retrospective over a range, written only when the person asks to save it. Accept: the analyze body names its four modes, its graph mode and its section for the document set, and its snapshot step names the registry of workspaces; the status body writes nothing but a retrospective it was asked to save

### workflows.9 — Maintenance commands

`migrate` shows its plan, asks one consent question and only then applies; `sync` brings derived state up to date and finalizes nothing; `help` lists the commands in their groups — pipeline, quality, delivery, project — explains one and offers to run one. After its apply, `migrate` replaces the command of an `- Open:` line that names it with `/magicspec run`, since it runs no finalization, and a milestone it cannot record as built is an Open line that ends with the command resolving it.

- Accept: the migrate body asks at most one consent question and only for a plan that removes or renames; the help body names the four groups; the migrate body's apply step names the Open line it answers
- Rev: 3 — C7

### workflows.10 — Finalization and decisions inside a body

A mutating body runs the finalization subcommand before its checklist and shows its output verbatim; an elective fork is resolved by the consequence forecast and narrated as one decision line with its override; a body asks only for consent, at idea intake or at command intake.

- Accept: every mutating body names the finalization subcommand with its workflow name, and no body poses an option menu for an elective fork

### workflows.11 — A body is navigable

Each body opens with its description and a list of its sections, holds its invariants, its checklist and its handoffs, and every cross-reference to another body or module names a file that exists.

- Accept: every body has a contents list matching its headings, and every relative link from a body resolves

### workflows.12 — Reviewing without changing

`review` judges a target and changes nothing in it. An idea, a specification or a plan is judged through the lenses scope, architecture, design and developer experience — each lens stating what it examines, a score and what full marks would look like — with numbered recommendations and taste calls, each with its default; a diff is judged against its base through the passes security, correctness, scope, style and tests, each finding classed `auto` or `ask` with a recommended resolution. The record of the review is its only write. The recommendations the person accepts are written by `spec` or `plan` with `apply review {id}`, `auto` findings go to `fix`, and an `ask` finding is settled by the person's choice passed to that command; an adversarial pass, and a second pass in a clean context cross-checked with the first and ending in a pass or a fail, run on request.

- Accept: the body names the four lenses with what each examines, the two finding classes, the handovers to `apply review` and to `fix`, and writes nothing but its record
- Rev: 1 — C5

### workflows.13 — Measuring

`measure` scores the project and records each score with its change since the last run: `health` (the project's own checks and the debt register, duplication included), `security` (the code, the dependencies, the build pipeline and the use of AI services, each finding with its place, an exploit scenario and a remediation) and `performance` (the paths the specifications name, page loads for a web application when none are named, with a baseline and a before-and-after for a branch). It changes no code; its findings go to `fix`, or to `run` in its chore lane.

- Accept: the body names its three kinds, the recorded baseline and change, and that it writes only its own reports
- Rev: 1 — C5

### workflows.14 — Delivering

`ship` carries finished work out of the working tree, one stage per call: `commit` runs the tests, scans for secrets and splits commits so that each builds; `push`; `pr` opens the pull request, warning of open tasks or a missing review rather than refusing, and with a number takes over another contributor's pull request on a new branch with its base merged; `land` merges what the person named, asking consent only for a deploy; `watch` probes a URL or a command against the last measurement and names `fix` or `revert` on a confirmed failure; `release` raises the version by patch, minor or major, writes the changelog, prepares the packages and tags locally, and publishes after one consent; `revert` goes back to a named commit or an earlier state as a new commit with its reason. Outside a goal that asks for commits, it is the only command that commits.

- Accept: the body names its stages, asks consent only before publishing and deploying, and its revert stage is the one way back
- Rev: 1 — C5

### workflows.15 — The product's documentation

`docs` writes and keeps the product's documentation: `sync` corrects the facts and diagrams a change made stale and reports coverage per feature and kind of page; `write` writes a page; `diagram` draws in the project's format; `notes` writes the release notes between two references or for one feature; `migration` writes the guide for the breaking changes between two versions; `onboarding` writes the setup and contributing guides and the issue and pull-request templates; and the pages take an HTML form on request. A change to documentation only is this command. A product page never names the project's own records; a product whose subject is itself a specification-driven process may name that process's commands and concepts as its features.

- Accept: the body names its kinds and the containment rule with its one exception, and `goal` names it as the command a named document is handed to
- Rev: 1 — C5

### workflows.16 — Guarding a session

`guard` sets advisory limits for the session: `careful` warns before a destructive command, `freeze {path}` keeps edits inside the path, and `off` clears them. The state is kept in the workspace's live memory until it is cleared, and a host hook, where the host has one, enforces it.

- Accept: the body names its modes, where the state is kept, and that it is advisory where the host has no hook
- Rev: 1 — C5
