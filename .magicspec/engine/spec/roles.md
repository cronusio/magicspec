# roles — The lenses applied at workflow gates

Depends on: —

## Purpose

Declarative cards, one per role, that tell an agent which lens to apply at a named gate of a workflow, what it produces and to whom it hands over; a workflow activates a role by its identifier and the card says how it works.

## Requirements

### roles.1 — Sixteen cards in one shape

The engine ships sixteen cards — code reviewer, code simplifier, code skeptic, coder, constitutional reviewer, debugger, docs specialist, orchestrator, planner, project auditor, prompt engineer, retrospective analyst, simulator tester, spec critic, test engineer and interface designer — each with a header naming its identifier, name, layer (manager, executor, reviewer or advisor), the workflow gates that trigger it, its outputs, its handoffs and the rules it relates to, followed by its mission and its operating protocol.

- Accept: every card's header parses with each of those fields, and its identifier equals its file name

### roles.2 — Every card is reachable and every handoff lands

Each card is activated by at least one workflow body, every gate a card names exists in the body it names, and every handoff names an existing card.

- Accept: the pre-flight's role registry reports no missing, dormant or dangling card

### roles.3 — Execution roles

The planner builds and reviews a plan adversarially before it is written; the orchestrator runs independent tracks in parallel and unblocks them; the coder builds a task within its declared files and the containment rules; the debugger finds a cause by reproduction before any repair; the docs specialist keeps documentation in step with what changed.

- Accept: each of those cards states its gate and its handoff on success and on failure

### roles.4 — Review and governance roles

The code reviewer, simplifier, skeptic and test engineer review a task's change at the gates of a run; the spec critic, project auditor, constitutional reviewer, retrospective analyst and prompt engineer review specifications, audits, rules, retrospectives and instruction text; the prompt engineer also turns prose that arrives with a command into an intent statement; the simulator tester runs user scenarios; the interface designer carries an interface from design context to verification by looking.

- Accept: the prompt engineer's card holds an input pass section that ends in an intent statement and resolves a finding without asking
