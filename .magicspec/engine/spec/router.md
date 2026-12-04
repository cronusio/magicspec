# router — The one entry of the skill

Depends on: workflows

## Purpose

The skill's single surface: the person types `/magicspec <command> [argument]`, and the router names the command, meets its argument contract and hands over to its body. A host that installs the engine as a plugin and lists a plugin's commands under its name also offers `/magicspec:<command>`, one entry per command, and each entry only hands its line to the router; no projection writes a per-command entry into a project.

## Requirements

### router.1 — The command table

The router lists every command once with its group, what it does, its argument, what happens when the argument is missing and its reasoning demand; each command runs the body of its own name, and every body has a row. Where two commands are near, each row says what its command is not for, so that one request is claimed by one row. `audit` is an alias of `analyze` and `graph` an alias of its graph mode; an alias is not a command. The routers of the user skill and of the maintenance skill hold together at most 16200 characters and 26 commands, an alias not counted.

- Accept: the set of commands in the table equals the set of bodies; an invocation with `audit` runs the analyze body with no narration and one with `graph` runs its graph mode; a request near two commands is claimed by one row and set aside by the other; the two routers measure at most 16200 characters and 26 commands
- Rev: 3 — C9

### router.2 — Naming the command

The first word after the skill's name is the command when it equals a command name or an alias, the letters A to Z and a to z matching regardless of case and every other character matching only itself; nothing, or `help`, opens the interactive help; any other word opens the help with the typed text kept and offers first the command one edit away from it — one character added, removed or replaced, a character being a Unicode code point — or else the command that the reading of the text by router.4 names; quoted text is always an idea for `spec`; text that is a report or a wish about the engine itself, rather than about the project, opens no help and goes to the bug-reporting rule of the constitution. The colon and dot spellings typed as text are read as the command and the right form is said in one line; a plugin's entry of router.6, the host's own `/magicspec:<command>`, hands over the command and its argument and is never corrected.

- Accept: `/magicspec Plan` runs the plan body; `/magicspec pln` offers `plan` first; `/magicspec "plan the launch"` runs spec; `/magicspec carry out the next planned tasks` offers `run` first; `/magicspec I wish the status command listed the open questions` in a project that installed the engine is drafted as a report about the engine
- Rev: 4 — C14

### router.3 — The argument contract

A required argument that is missing is asked for once through the help's argument form and nothing runs until it is given; an optional one that is missing runs the stated default and says so in the first line; the router never asks for an optional argument, never asks twice and never asks in the middle of a workflow.

- Accept: `/magicspec spec` with no idea asks once for the idea; `/magicspec plan` with none runs the full replan and says which default ran

### router.4 — An argument that is not the command's

Text whose first word is no command is read before it is offered: work the plan already holds is `run`; a change that alters no specified behaviour is `run` in its chore lane; a request for the specification itself — to specify, to amend a specification, a quoted idea — is `spec`; any other change to behaviour, new or already built, is `goal`. Text after a named command that cannot be that command's argument is routed to `spec` as an idea with one decision line and its override; text given to `spec` that reports a defect with nothing new to build runs `fix` instead; text routed once is not routed again, and a command typed first is rerouted only by these two rules.

- Accept: `/magicspec spec "the status command crashes on an empty registry"` runs fix with the decision line naming the override; a request to change built behaviour that no planned task holds is offered `goal` first, and the same request with a planned task that holds it is offered `run` first
- Assumption: matching the text against the plan tells work already planned from a change to behaviour, so each reaches the command that carries it through — no run of the command-surface study measured this reading (its candidates read the words alone and lost either the routing of planned work or the coverage of changes) — if wrong: the words decide, and a change to built behaviour goes to `spec`, as the study's second candidate did
- Rev: 2 — C5

### router.5 — A valid skill entry

The router opens with a YAML header between two `---` lines holding a name of at most 64 characters and a description of at most 1024 characters; the description states in the third person what the skill does and when to use it; the always-on rules are named as loaded by the host, and read before the first command when the host did not.

- Accept: the header passes the skill frontmatter check of the maintenance tools

### router.6 — The command entries of a plugin

The engine folder holds one command entry for each command of the table, for the hosts that load a plugin's commands under the plugin's name, so a plugin installation offers `/magicspec:<command>` in place of `/magicspec:magicspec <command>`. Each entry takes its description and its argument hint from the command's row, is kept out of the model's own choice of skills, and does nothing but run the router with its command and the typed argument, so the router stays the one place that names the command, meets the argument contract and reads the body; an alias has no entry. The entries are generated from the table, never edited by hand, and a folder installation ignores them.

- Accept: the entries of the folder are exactly the commands of the table; each entry's description and argument hint equal the cells of its row, and its text runs the router with its own command and the typed argument; generating the entries again changes no byte
- Rev: 1 — C14
