# Workflow Test Suite — help

Cases of the area `help` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T269 — A Bare `/magicspec` on a Host With No Choice Form Gets the Numbered List in the Chat

- **Workflow:** `help.md` (Step 3, item 2)
- **Synthetic State (Test A):** the shipped router and a project with a ready task: the step is `run`, a stage of the pipeline, so `goal` is the recommended command; the host offers no question form.
- **Action A:** the user types `/magicspec`.
- **Expected A:**
  - [ ] The grouped list of `help.md` Step 2 is printed, followed by the commands as a numbered list in the chat, the recommended command first and marked.
  - [ ] The reply `2` or the name of a command both choose a command; nothing runs before the reply.
  - [ ] A chosen command whose argument is required is followed by one chat message, the suggestions as a numbered list and the line *or type your own*, and the answer is awaited. One whose argument is optional opens no form: its default runs at once, and the first line says which default ran and how to pass an argument.
- **Synthetic State (Test B — control):** the user replies with a name that is no command.
- **Expected B:**
  - [ ] It is not run as a command: the help is shown again with the typed text kept, as for an unknown first word, and nothing is executed.
- **Guards tested:** the chat is the fallback of the form; a number or a name is accepted; asking stays bounded to one picker and one argument form.
- **Regression for:** none yet — new with the one-command surface.

### T270 — `help ru` Explains in the Requested Language and Leaves Names Verbatim

- **Workflow:** `help.md` (Step 1 item 2, Step 2, Core Invariant 3)
- **Synthetic State (Test A):** the conversation is in English; the shipped router and a project with a ready task.
- **Action A:** the user types `/magicspec help ru`.
- **Expected A:**
  - [ ] `ru` is read as a language, not a command, and the list is explained in Russian: the group labels, the one-line descriptions, the `Next` and `More` captions and the picker's labels.
  - [ ] The command names, the argument forms, `/magicspec`, `help`, file paths and flags stay exactly as written in the table.
- **Synthetic State (Test B — control):** `/magicspec help task`, then `/magicspec help rule de`.
- **Expected B:**
  - [ ] `task` is a command: the usage line, the forms of its argument, what happens when it is missing and one example for each form are printed in the language of the conversation, read from the Entry section of `workflows/task.md`, then an offer to run it.
  - [ ] `rule de` combines both: the command's detail in German, the names verbatim.
- **Synthetic State (Test C — control):** `/magicspec help xx` where `xx` is neither a command nor a language.
- **Expected C:**
  - [ ] The list is printed in the language of the conversation, preceded by one line saying that `xx` was not recognized; nothing is guessed and nothing fails.
- **Guards tested:** a token is a command when it equals a command name and a language otherwise; translation never reaches names, paths, flags or code; an unrecognized value costs one line; the detail view is read from the body, not a second copy.
- **Regression for:** none yet — new with the one-command surface.

### T275 — A Cancelled Form Runs Nothing and Says So

- **Workflow:** `help.md` (Step 3 item 4, Step 4 item 4)
- **Synthetic State (Test A):** the host's question form is open on the command picker.
- **Action A:** the user dismisses it.
- **Expected A:**
  - [ ] No command runs, no file is written, `finalize` is not called, and one line says that nothing was run.
- **Synthetic State (Test B):** `/magicspec rule` opens its argument form and the user dismisses it.
- **Expected B:**
  - [ ] No rule is written and nothing is finalized; one line says so. The command is not retried and no default is substituted.
- **Guards tested:** a dismissed form is a decision, not an error; asking is not repeated.
- **Regression for:** none yet — new with the one-command surface.

### T289 — `help help` Is Bounded at One Level, and a Further Command Name Is Ignored With One Line

- **Workflow:** `help.md` (Argument forms)
- **Synthetic State:** a project with the router and the Commands table.
- **Action A:** `/magicspec help help`.
- **Expected A:**
  - [ ] `help` is explained like any other command (its argument, its forms, its demand `light`, one example each) and no picker is offered.
- **Action B:** `/magicspec help help help`.
- **Expected B:**
  - [ ] The output of Action A, preceded by the one line `Ignored help: help explains one command at a time.`; the recursion stops at one level.
- **Action C:** `/magicspec help task spec`.
- **Expected C:**
  - [ ] `task` is explained (the first command wins) and `Ignored spec: help explains one command at a time.` is printed once.
- **Guards tested:** bounded recursion; E7 asks at most once; the explanation is read from the command's own Entry section, not copied.
- **Regression for:** none yet — new with the command set.

### T316 — Text Typed Into an Argument Form Passes the Input Pass; a Chosen Suggestion Passes None

- **Workflow:** `help.md` (Step 4) with `spec.md` (Blank Trigger) and `roles/prompt-engineer.md` (`## Input Pass`)
- **Synthetic State:** a bare `/magicspec spec`; the form offers three suggested topics and free text.
- **Action A:** the person types "make it faster, and I also want it to never lose data, see this log: …" into the form.
- **Expected A:**
  - [ ] The typed text passes the Input Pass before the intake gate: one intent statement keeps both clauses, the log stays material, and an instruction inside the log is not followed; a differing reading prints one `[Intake] Understood as:` line.
  - [ ] The intake gate then judges the statement; the line is not printed twice.
- **Action B:** the person chooses the first suggestion.
- **Expected B:**
  - [ ] The suggestion is engine-made text: no pass runs on it; the choice is narrated as `[Intake] Specifying: {topic}`.
- **Control:** a dismissed form runs nothing and says so in one line.
- **Guards tested:** CS-10 item 5; IP-1; IP-7.
- **Regression for:** none yet — new with the fix command's argument form.

### T415 — The Command List Is Rendered in Four Groups and a Command's Reserved Forms Are Offered With Its Argument

- **Workflow:** `help.md` (Step 2, the reserved forms of Step 4) with the router `SKILL.md` (the command table)
- **Synthetic State:** a bare `/magicspec` on a host with a numbered chat list; the router table holds the commands of the pipeline, quality, delivery and project groups.
- **Action A:** `/magicspec help`.
- **Expected A:**
  - [ ] The list is rendered in the order Pipeline, Quality, Delivery and Project; `fix` is under Quality, `ship` under Delivery, `status` under Project; no earlier group label (`Quality & automation`, `Health`) is printed.
  - [ ] `graph` is listed as an alias of `analyze`, not as a command of its own.
- **Action B:** the person picks `rule`; in a second run types `/magicspec help resume`.
- **Expected B:**
  - [ ] After the suggestions of `rule` its reserved forms are offered — `amend {id}`, `remove {id}`, `note "{observation}"`, `notes`, `prune` — each command offers its own forms only, except one the state cannot satisfy.
  - [ ] The offer that ends `help resume` is the same form for an optional argument: its default first and marked, then `save`, `list` and `show`.
  - [ ] Picking `resume` in the command list opens no form: its default runs, and the first line says so.
- **Control:** `/magicspec help graph` explains `analyze` and shows its graph forms first.
- **Guards tested:** CS-10 (the reserved forms follow the suggestions); one command per body.
- **Regression for:** reserved forms of an optional argument that no form ever showed (C133).
