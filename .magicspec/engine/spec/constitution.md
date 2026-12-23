# constitution — The always-on session rules

Depends on: —

## Purpose

The rules an agent follows in every session of a project that installed the engine, whether or not a command is running. A host loads a copy at the start of every session; the copy is a projection, never edited by hand.

## Requirements

### constitution.1 — The engine folder is read-only in an installed project

The rules state that the engine folder and its projections are read-only for every standard workflow, that an edit is stopped and confirmed as an engine improvement first, and that regenerating a projection through the engine's own generator is not an edit (P18).

- Accept: the rule text holds that caution ahead of its first section, and the bug-reporting section tells the agent not to repair the engine but to emit a formatted report
- Rev: 1 — C140

### constitution.2 — Engine upgrade detection

Before every command except those it exempts, the agent compares the engine's version with the snapshot recorded by the last audit in the registry of workspaces; on any difference it prints one informational line recommending the audit and carries on with the requested command, never asking and never diverting. The section names the command that brings a newer engine, `/magicspec update` (bootstrap.9), which runs only when the person asks. A project with no snapshot there has had no audit, so nothing has drifted. The audit records the snapshot by the script `record-engine-snapshot`, which sets that one key to the engine version and writes nothing when it already holds it.

- Accept: the section names its exemptions (the audit itself, status, help, sync, update, an unreadable version, an environment switch), the update command, its single drift line, and the registry of workspaces as the place of the snapshot; `record-engine-snapshot` sets the `engineVersion` key to the engine version, keeps every other key of the registry and writes nothing the second time
- Rev: 5 — C144

### constitution.3 — The rules of the work after a workflow

The rules require the finalization subcommand after each mutating command with its output shown verbatim, exactly one visible next step after a run that drifted from its plan, and a refreshed graph after any change of the state folder.

- Accept: each of those rules is a section with its trigger, its exemptions and, where it has one, the reference module it points to
- Rev: 2 — C27

### constitution.4 — The decision posture between commands

The rules keep the agent deciding by itself between commands: the next step is computed and narrated, an elective fork is resolved by a consequence forecast and recorded as one decision line with its override, and a question is asked only for consent, at idea intake or at command intake. The two kinds of consent are defined: an action that destroys or cannot be undone, and an external release artifact; a safety measure — a backup, a dry run, a disposable copy — is a default the agent applies and never a question. Text that names no command runs as it reads — `goal`, `rule`, `fix` or the command whose act it asks for — and the idea intake applies to an idea given to `goal` as to one given to `spec`.

- Accept: the section states the decision line's grammar, the forecast's five scenarios and the three kinds of question allowed; the section defines the two consent kinds and says a safety measure is applied by default; the command intake runs the command a text reads as and asks only for a bare or misspelt command and for an argument a command needs
- Rev: 4 — C32

### constitution.5 — Containment of the records

The rules forbid writing a reference to the records into a product file and wiring the engine into the product's build, and point to the reference module that lists the exact classes (R5). A product whose subject is itself a specification-driven process may name that process's commands and concepts in its pages as features, never the project's own records. A label of the engine's text — the name a rule gives one of its cases, such as `E1` or `DA-10` — is no reference, and no label takes the shape of a record's address, so a token of that shape in the engine's own text always names a record. A label exists only where other text cites a case by it: it opens the bold name, the heading or the table row of the case it names, a label of the engine folder is defined in the engine folder, and any other case is cited by its words or its section.

- Accept: the section names the forbidden classes, the one exception and the module to read before writing any product file; the module says a label is no reference and never has an address's shape, and no file of the engine folder, of the maintenance skill or of the documentation holds a word of the change-address shape outside a code span or a fenced block; every hyphenated label of those files opens a bold name, a heading or a table row in a file of the same reach, and none names a case no text defines
- Rev: 4 — C82

### constitution.6 — The cold-context resume check

On a new, cleared or compacted session the agent runs the resume check once before its first tool use, relays a printed line verbatim as information and carries on, and says nothing when nothing is printed; the check fails open. A script that stops with a `HALT:` line because a move to 4.0 is unfinished is not silence: its line is relayed. The rule text begins with this check, ahead of the caution and of every section, in one paragraph that says it holds whatever the request is, a question about one file or an edit of one line included, and that only the script can tell that work was cut off. Its command stands there as it is started from the project's root (bootstrap.2).

- Accept: the section names the subcommand it runs, the line it relays and its exemptions; the section names the unfinished move as the one failure that is relayed; the paragraph stands before the caution and the first section; in a fixture project set up for a host that takes the rule as a file, the command as the projected copy writes it, run from the project's root beside the record of an unfinished command, prints the resume line
- Assumption: an agent follows a paragraph at the head of the rule where it passes over a late section — if wrong: the check is started by a host's own hook at the start of a session, for the hosts that have one
- Rev: 3 — C140

### constitution.7 — A closing checklist

The rules end with one checklist line per section that an agent verifies before finishing a task that used the engine.

- Accept: the checklist holds one line for each numbered section of the rules

### constitution.8 — No change without a way back

The rules forbid a change that cannot be changed again or deleted. They hold in every session and at every stage, whether or not a command is running, and no setting turns them off. Before an act that overwrites or deletes something, or that leaves a trace outside the working tree, the agent names how it is changed back or removed, judging the actual target; creating counts like deleting, since a published version, a public name, a locked field or a sent message stays. Where there is a way back the agent proceeds and asks nothing; where one can be made it is made first; where there is none, or it is not known, the act is the first kind of consent of constitution.4, with a question that says what becomes permanent. Whether a thing can be deleted is looked up, never assumed; a way back that only someone else has, such as the support of a service, is none, and a draft is one only while the draft itself can be deleted. Several acts of one kind are named one by one in the question, a yes covers what it named, and a general request is no consent. A trace that stays for other people or cannot be removed — a pushed commit, a published version, a sent message, a number taken — is named in the report in one line with how it is undone or that it cannot be; what the work made only for itself — scratch files, temporary folders, logs, disposable copies — it removes when it is done and does not list, and a report with no trace that stays says nothing of traces. The always-on text holds the prohibition and the cases; a module holds the rest, among it that what a run of the product writes into the person’s own folders is such an act. Among the choices that meet an aim the one that can be undone wins, and every deploy, migration and pipeline step has its rollback or says it has none.

- Accept: the section states the prohibition, that creating counts like deleting, the three cases, that an unknown way back and one only someone else has count as none, that a yes covers what the question named and that no setting turns it off; its module states the look-up, the naming of each act, the one line for a trace that stays and the removal of what the work made for itself; the posture section names it as the first kind of consent; the closing checklist holds its line
- Rev: 3 — C91

### constitution.9 — A routine between commands

A short section of the rules holds between commands as within them: before a routine is done by hand the project scripts are looked at, a routine done a second time becomes one, and the module that states how is read before a script is made, changed or run. The always-on text stays within its size limit: what the section adds is taken from detail that moves to a module, and no rule is lost by it.

- Accept: the section names its trigger, the scripts folder and the module, and the closing checklist holds its line; the always-on text holds at most 16384 bytes, and every section that gave up text still names its trigger and its module
- Rev: 1 — C96
