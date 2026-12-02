# router — The one entry of the skill

Depends on: workflows

## Purpose

The skill's single surface: the person types `/magicspec <command> [argument]`, and the router names the command, meets its argument contract and hands over to its body. No host receives a per-command entry.

## Requirements

### router.1 — The command table

The router lists every command once with its group, what it does, its argument, what happens when the argument is missing, its reasoning demand and its body; every row names a body that exists and every body has a row. `audit` is an alias of `analyze`, not a command.

- Accept: the set of commands in the table equals the set of bodies, and an invocation with `audit` runs the analyze body with no narration

### router.2 — Naming the command

The first word after the skill's name is the command when it equals a command name or an alias, the letters A to Z and a to z matching regardless of case and every other character matching only itself; nothing, or `help`, opens the interactive help; any other word opens the help with the typed text kept and offers first the command one edit away from it — one character added, removed or replaced, a character being a Unicode code point — or else `spec` with the whole text; quoted text is always an idea for `spec`. The colon and dot spellings are read as the command and the right form is said in one line.

- Accept: `/magicspec Plan` runs the plan body; `/magicspec pln` offers `plan` first; `/magicspec "plan the launch"` runs spec

### router.3 — The argument contract

A required argument that is missing is asked for once through the help's argument form and nothing runs until it is given; an optional one that is missing runs the stated default and says so in the first line; the router never asks for an optional argument, never asks twice and never asks in the middle of a workflow.

- Accept: `/magicspec spec` with no idea asks once for the idea; `/magicspec plan` with none runs the full replan and says which default ran

### router.4 — An argument that is not the command's

Text that cannot be the named command's argument is routed to `spec` as an idea with one decision line and its override; text given to `spec` that reports a defect with nothing new to build runs `fix` instead, and text routed once is not routed again.

- Accept: `/magicspec spec "the status command crashes on an empty registry"` runs fix with the decision line naming the override

### router.5 — A valid skill entry

The router opens with a YAML header between two `---` lines holding a name of at most 64 characters and a description of at most 1024 characters; the description states in the third person what the skill does and when to use it; the always-on rules are named as loaded by the host, and read before the first command when the host did not.

- Accept: the header passes the skill frontmatter check of the maintenance tools
