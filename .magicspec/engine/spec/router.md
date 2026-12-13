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

The first word after the skill's name is the command when it equals a command name or an alias, the letters A to Z and a to z matching regardless of case and every other character matching only itself; nothing, or `help`, opens the interactive help; a first word one edit away from a command name or an alias — one character added, removed or replaced, a character being a Unicode code point — that is no word of the language the text is written in opens the help with the typed text kept and offers that command first; any other text that names no command is read and run by router.4; quoted text is never a command and is read by router.4; text that is a report or a wish about the engine itself, rather than about the project, opens no help and goes to the bug-reporting rule of the constitution. The colon and dot spellings typed as text are read as the command and the right form is said in one line; a plugin's entry of router.6, the host's own `/magicspec:<command>`, hands over the command and its argument and is never corrected. Two neighbouring letters swapped count as one edit.

- Accept: `/magicspec Plan` runs the plan body; `/magicspec pln` offers `plan` first; `/magicspec tasks show their due date` runs goal, `tasks` being a word and no misspelt command; `/magicspec "plan the launch"` runs goal; `/magicspec carry out the next planned tasks` runs `run`; `/magicspec I wish the status command listed the open questions` in a project that installed the engine is drafted as a report about the engine; `/magicspec plna` offers `plan` first
- Rev: 7 — C21

### router.3 — The argument contract

A required argument that is missing is asked for once through the help's argument form and nothing runs until it is given; an optional one that is missing runs the stated default and says so in the first line; the router never asks for an optional argument, never asks twice and never asks in the middle of a workflow. A command chosen in the help picker whose argument is optional runs its default at once and opens no form. A command whose default has nothing to run asks for its argument the same way: `goal` with no recorded goal on a project with no plan and no specification asks once what to build. The picker recommends `goal` in place of the pipeline stage the project waits for, since `goal` takes that stage and every one after it.

- Accept: `/magicspec spec` with no idea asks once for the idea; `/magicspec plan` with none runs the full replan and says which default ran; choosing `plan` in the picker runs the full replan and names the default in the first line; `/magicspec goal` on a project with nothing written asks once what to build and pursues the answer as a goal; in a project whose next stage is `plan` the picker offers `goal` first
- Rev: 3 — C21

### router.4 — Text that names no command, and an argument that is not the command's

Text that names no command, and that router.2 sends nowhere else, is read, and its reading runs without the help: a statement of what the product should do — an idea, a new or changed behaviour, an amendment of a specification — runs `goal`, which specifies, plans and builds it without stopping; a convention for how the work is done — an always or a never that governs the work rather than the product, or something to keep for all later work — runs `rule`; text that holds both runs `goal`, whose first `spec` hands the convention to `rule` before it writes and writes the specification to comply with it; a defect report runs `fix`; text that asks for another command's act — work the plan already holds, a change that alters no specified behaviour (`run` in its chore lane), a build, a delivery, a measurement, a report on the project — runs that command with the text as its argument. Text that reads as a convention and as a statement of what the product should do alike is the latter. The reading is narrated as one decision line that names the command it ran, with its override; the override of `goal` is `spec` with the text, which writes the specification only. Text after a named command that cannot be that command's argument is routed to `goal` as an idea with one decision line and its override, except a single unknown word where a workspace name goes, which stops the command and is never routed (workflows.39); text given to `spec` that reports a defect with nothing new to build runs `fix` instead; text routed once is not routed again, and a command typed first is rerouted only by these two rules, so `spec` and `rule` typed with their text keep their own reading.

- Accept: `/magicspec users can export their bookings as a table` runs goal and prints the decision line with `/magicspec spec` as its override; `/magicspec always write a test before the code it covers` runs rule; `/magicspec every export is logged, and remember that a log never holds personal data` runs goal, whose first spec records the rule before it writes the specification; `/magicspec the export fails on an empty list` runs fix; `/magicspec carry out the next planned tasks` runs `run` with the decision line; `/magicspec spec "the status command crashes on an empty registry"` runs fix with the decision line naming the override; `/magicspec spec users can export their bookings` writes the specification only; `/magicspec run mobil` with no workspace of that name stops and runs no `goal`
- Assumption: text that reads as a convention and as a statement about the product alike is a specification, since a misread rule binds every later task where no one looks for it, while a misread specification is one unit the plan shows — if wrong: such text runs `rule`, or the help offers both
- Assumption: a person who types what the product should do wants it built, and a person of any level — one who knows no command as much as an engineer — is served by one input that goes from the idea to the built product (the owner's request of 2026-12-09); a misread text costs a build left uncommitted in the working tree, and every consent of the bodies it runs is still asked — if wrong: such text runs `spec` and names `goal` as the next step
- Assumption: the reworded dispatch of the router fits the budget of router.1 — if wrong: router.1's budget rises by the difference, recorded as a change
- Rev: 5 — C74

### router.5 — A valid skill entry

The router opens with a YAML header between two `---` lines holding a name of at most 64 characters and a description of at most 1024 characters; the description states in the third person what the skill does and when to use it; the always-on rules are named as loaded by the host, and read before the first command when the host did not.

- Accept: the header passes the skill frontmatter check of the maintenance tools

### router.6 — The command entries of a plugin

The engine folder holds one command entry for each command of the table, for the hosts that load a plugin's commands under the plugin's name, so a plugin installation offers `/magicspec:<command>` in place of `/magicspec:magicspec <command>`. Each entry takes its description and its argument hint from the command's row, is kept out of the model's own choice of skills, and does nothing but run the router with its command and the typed argument, so the router stays the one place that names the command, meets the argument contract and reads the body; an alias has no entry. The entries are generated from the table, never edited by hand, and a folder installation ignores them. Text that names no command needs no entry: the host resolves the skill's own name without the plugin's prefix, so `/magicspec <text>` reaches the router in a plugin installation as in a folder installation, and the engine never prints or asks for `/magicspec:magicspec`.

- Accept: the entries of the folder are exactly the commands of the table; each entry's description and argument hint equal the cells of its row, and its text runs the router with its own command and the typed argument; generating the entries again changes no byte; in a plugin installation of Claude Code `/magicspec users can export bookings as a table` loads the plugin's skill and runs `spec` by router.4, and no shipped text prints `/magicspec:magicspec`
- Assumption: a host that lists a plugin's skills under the plugin's name still resolves the bare name of a skill no other skill shares — observed on 2026-12-04 in Claude Code with the engine folder as a plugin directory, where `/magicspec {text}` loaded the plugin's skill and `/magicspecx {text}` reached the model as plain text — if wrong: `/magicspec:spec {idea}` is the plugin's form for an idea, and the readme says so
- Rev: 2 — C15
