# constitution — The always-on session rules

Depends on: —

## Purpose

The rules an agent follows in every session of a project that installed the engine, whether or not a command is running. A host loads a copy at the start of every session; the copy is a projection, never edited by hand.

## Requirements

### constitution.1 — The engine folder is read-only in an installed project

The rules state that the engine folder and its projections are read-only for every standard workflow, that an edit is stopped and confirmed as an engine improvement first, and that regenerating a projection through the engine's own generator is not an edit (P18).

- Accept: the rule text opens with that caution, and the bug-reporting section tells the agent not to repair the engine but to emit a formatted report

### constitution.2 — Engine upgrade detection

Before every command except those it exempts, the agent compares the engine's version with the snapshot recorded by the last audit in the registry of workspaces; on any difference it prints one informational line recommending the audit and carries on with the requested command, never asking and never diverting. A project with no snapshot there reads the field of the global registry while one exists, and a project with neither has had no audit, so nothing has drifted.

- Accept: the section names its exemptions (the audit itself, status, help, migrate, sync, an unreadable version, an environment switch), its single drift line, and the registry of workspaces as the place of the snapshot
- Rev: 2 — C4

### constitution.3 — The rules of the work after a workflow

The rules require the finalization subcommand after each mutating command with its output shown verbatim, archival of finished phases by that subcommand, exactly one visible next step after a run that drifted from its plan, and a refreshed graph after any change of the state folder.

- Accept: each of those rules is a section with its trigger, its exemptions and, where it has one, the reference module it points to

### constitution.4 — The decision posture between commands

The rules keep the agent deciding by itself between commands: the next step is computed and narrated, an elective fork is resolved by a consequence forecast and recorded as one decision line with its override, and a question is asked only for consent, at idea intake or at command intake.

- Accept: the section states the decision line's grammar, the forecast's five scenarios and the three kinds of question allowed

### constitution.5 — Containment of the records

The rules forbid writing a reference to the records into a product file and wiring the engine into the product's build, and point to the reference module that lists the exact classes (R5). A product whose subject is itself a specification-driven process may name that process's commands and concepts in its pages as features, never the project's own records.

- Accept: the section names the forbidden classes, the one exception and the module to read before writing any product file
- Rev: 2 — C5

### constitution.6 — The cold-context resume check

On a new, cleared or compacted session the agent runs the resume check once before its first tool use, relays a printed line verbatim as information and carries on, and says nothing when nothing is printed; the check fails open.

- Accept: the section names the subcommand it runs, the line it relays and its exemptions

### constitution.7 — A closing checklist

The rules end with one checklist line per section that an agent verifies before finishing a task that used the engine.

- Accept: the checklist holds one line for each numbered section of the rules
