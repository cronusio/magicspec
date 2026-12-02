# workflows — The command bodies

Depends on: kernel, templates, roles, bootstrap, integrity, diagnostics, session, finalizer, audit, graph, memory_index, doc_set, migration, sync

## Purpose

One body per command states what an agent does when that command runs: its triggers, its invariants, its steps, the subcommands it calls, its checklist and its handoffs. The shared modules the bodies name — workspace resolution and context loading, project initialization, the retrospective — are written once and read where a body says so.

## Requirements

### workflows.1 — One stage per invocation

A pipeline body (spec, plan, task, run) runs one stage, records in the workspace's files what the next stage needs, and ends by naming the next command with its reasoning demand; it never starts the next stage itself unless the request asked for it. On a document set each pipeline body follows its own section for the set.

- Accept: each of the four bodies ends its handoff by naming exactly one next command and holds a section for the document set

### workflows.2 — Context first

Every body that acts on a workspace chooses it through `resolve-workspace` before reading any workspace file, prints the routing line once when more than one workspace is registered, applies the shared context module and runs the pre-flight; a missing state folder is initialized silently.

- Accept: each such body's checklist names the workspace routing line, and none reads a workspace file before resolving it

### workflows.3 — Specifying

`spec` turns an idea into specifications after the input pass and the intake gate — which may ask only for intent, only after the repository is exhausted, and only for a contradictory, doubly readable or under-specified idea — reviews each written specification against the others that share a mechanic, and on a document set writes the neutral layer, its cross-stack review and the stack layer, and records every later input as a change.

- Accept: the body states the intake gate's three conditions and that technical realization is never asked

### workflows.4 — Planning and decomposing

`plan` owns the phases, their order and the backlog and is the replanning command; `task` turns the active phase into atomic tasks with tracks and observations; a stale or missing plan sends `task` back to `plan`.

- Accept: the task body names `/magicspec plan` as the next step when the plan is missing or stale

### workflows.5 — Running

`run` executes the tasks of the active phase, in parallel tracks when they are independent, applies the review roles at their gates, records a task's start and its dead ends so a session can resume, and after a drift from the plan leaves exactly one visible next step.

- Accept: the body records the task start before the first edit and names one next step after a drift

### workflows.6 — Repair and verification

`fix` reproduces a reported defect, classifies it against the specifications by a closed rule, repairs it and leaves a regression check; `simulate` runs the product's user scenarios, live or traced and labelled as such, and hands each failed step to `fix`.

- Accept: the fix body requires a reproduction before a repair and a check that fails without it

### workflows.7 — Working without pausing

`goal` drives the pipeline toward a stated goal, a phase, a range of phases, the whole plan or a number of tasks without pausing between steps, stops only on its closed list of conditions, queues every consent until it stops and reports once; `resume` continues a command cut off from its last checkpoint, a task left in progress or a recorded goal. When every milestone of a set is done and the set still names work beyond them — a change not built, an entry of the Backlog, derived state out of line, a scenario that has not run or whose last run failed — `goal` with no argument does not stop on a statement that nothing is pending: it asks one question at its start, at which stage of that chain the goal should end, with the whole chain as the recommended answer, and then pursues the chain to that stage.

- Accept: the goal body lists its stop conditions as a closed list and states that a queued consent is asked only when the mode stops; with every milestone done and work left in the chain, a bare `goal` asks one question about the stage to end at and runs the chain to it, and with the chain empty it says what the set waits for and records nothing
- Rev: 2 — C1

### workflows.8 — Health

`analyze` audits the project against its registry, rules and engine integrity and reverse-engineers specifications from existing code, and on a document set audits the set or writes it from the code; `rule` adds, amends or removes a convention after its admission gate; `status` briefs a session read-only; `graph` builds, analyzes and visualizes the specification graph.

- Accept: the analyze body names its four modes and its section for the document set; the status body writes nothing

### workflows.9 — Maintenance commands

`migrate` shows its plan, asks one consent question and only then applies; `sync` brings derived state up to date and finalizes nothing; `help` lists the commands, explains one and offers to run one.

- Accept: the migrate body asks at most one consent question and only for a plan that removes or renames

### workflows.10 — Finalization and decisions inside a body

A mutating body runs the finalization subcommand before its checklist and shows its output verbatim; an elective fork is resolved by the consequence forecast and narrated as one decision line with its override; a body asks only for consent, at idea intake or at command intake.

- Accept: every mutating body names the finalization subcommand with its workflow name, and no body poses an option menu for an elective fork

### workflows.11 — A body is navigable

Each body opens with its description and a list of its sections, holds its invariants, its checklist and its handoffs, and every cross-reference to another body or module names a file that exists.

- Accept: every body has a contents list matching its headings, and every relative link from a body resolves
