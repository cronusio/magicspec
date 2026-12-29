# doc_set — The tools of the document set

Depends on: kernel

## Purpose

Makes the document set checkable without a model: a checker that reports every structural fault, the computed context of one task, the record of a milestone as built, and the order check of recorded changes.

## Requirements

### doc_set.1 — The checker reports, one finding per line

`check-docs` reads the set of the resolved workspace and prints one finding per line and a summary of addresses, tasks, the largest pack and the findings; it exits 1 when there is any finding and 0 otherwise. On a folder that the registry of workspaces does not register it prints one line saying so and exits 0.

- Accept: on a fixture set with one fault the checker prints that finding and exits 1; on the clean fixture it prints only the summary and exits 0; on a folder that is no registered workspace it prints that line and exits 0
- Rev: 3 — C32

### doc_set.2 — Addresses and the neutral layer

The checker reports an address defined twice, an address that resolves to nothing — in a field or anywhere in a unit's text, values inside code spans excepted — a neutral unit that references a stack unit, a word of a stack's vocabulary in a neutral document, a template comment left in a neutral document, and a component file with no row in the component table. It also reports a requirement of a component that has binding units when none of them realizes it, a withdrawn requirement excepted. The identifier of a review record that the folder of the records holds — `R{n}`, or `R{n}.{k}` and `R{n}.F{k}` for a recommendation and a finding of it — is no address of a rule: on the Source line of a change and, for the two longer forms, anywhere it names the record, also when a rule has the same number; in the text of a milestone `R{n}` names the rule of that number and, when there is none, the record. An identifier whose record is not there is read as an address like any other.

- Accept: a neutral specification mentioning a binding unit, and one holding a vocabulary word, each yield their finding; a requirement that no binding unit lists under `Realizes` yields its finding; with the record `R3` and no rule of that number, a change whose Source names `R3`, `R3.2` or `R3.F1` and a milestone whose text names one of them yield no finding, while `R3` in another line of the change and each of them without the record do; with the record and a rule `R1`, a change whose Source names `R1.F1` has no reference to the rule
- Rev: 3 — C175

### doc_set.3 — Tasks and their packs

The checker reports a task without Builds or a valid priority, whose Done when has no observation, whose Creates names no tests, that comes after a task of lower priority, or that extends a file a task of its own milestone creates without being after it, directly or through the tasks it is after. Of a task still to do it also reports that its computed pack exceeds the budget (10000 tokens unless given, a token being counted as the number of UTF-16 code units of the text divided by four, rounded up), that it produces a unit using a name only a later task produces, and that it produces a unit using another component's name without consuming it. These three are read from the present text of the units, which may be revised after the task was built, so a finished task yields none of them. A task is still to do while the live state holds neither a Done line of its own nor one of its milestone.

- Accept: a task whose pack exceeds the given budget yields a finding with its size and the budget; a task whose Creates reads `(extends M2.T1)` and whose After omits `M2.T1` yields its finding; a task whose pack exceeds the budget, one that produces a unit using a later name and one that uses another component's name each yield no finding once the task, or only its milestone, has a Done line, and the summary ends with 0 findings
- Rev: 3 — C135

### doc_set.4 — Milestones and rules

The checker reports a milestone without a valid priority or that needs one of lower priority, whose observation does not name a component it closes, that closes a component whose required dependency is closed by a milestone it does not need, that needs a milestone for no dependency, integration or growth, or that is observed through a component not yet closed; a component closed by no milestone or by several; a scope item observed by no milestone of its priority; an optional dependency between two milestones without an owner; and, once the plan has a milestone, a rule without the milestone it applies from or whose checker is closed later. A scope item is observed at its own priority or above: a milestone of a higher priority that closes its component builds it earlier than needed.

- Accept: a plan in which a component is closed twice, and one in which a rule has no From line, each yield their finding; a `should` scope item whose component a `must` milestone closes yields no finding, and one named under `observed in` a milestone of a lower priority does
- Rev: 2 — C20

### doc_set.5 — Changes

The checker reports a change without a valid kind or status, a fix, revision or satisfied change without evidence, a placed change no milestone builds, a revised unit that keeps no line of its built revision, a unit newer than the map that no task of a milestone without a Done line builds, a mention of a withdrawn unit, a satisfied change that carries work, an asset no task creates, and a task still to do (doc_set.3) whose pack holds an open question. A finished task of a milestone without a Done line counts as the builder of its units, because the map takes their revision only when the milestone is recorded.

- Accept: a placed change with no building milestone yields a finding naming it; an open question in the pack of a finished task whose milestone has no Done line yields no finding, and in the pack of a task still to do it does; a revised unit that such a finished task builds yields no finding that a builder is missing
- Rev: 2 — C135

### doc_set.6 — The pack of a task

`pack <task>` writes the task's computed context to a rebuildable cache — a line keeping the documents out of what the task creates, the tools of its stack, the task, the preamble of the component it builds, the units it consumes and lists as context, the neutral rules a listed stack rule realizes, the units they reference or whose names they use, each verbatim, the files the tasks it comes after created, as built (doc_set.10), and last the task's check once more, because the end of a long text is read and its middle is not — and prints its size against the budget; a pack over the budget is written all the same and says so.

- Accept: the pack of a fixture task holds its Context units verbatim and the files of the task it is After, ends with the task's `Done when` line, and the printed line gives the size and the budget; the pack of a task that lists a stack rule holds the neutral rules that rule realizes, each once, and no other neutral rule it does not list
- Was (rev 3): `pack <task>` writes the task's computed context to a rebuildable cache — a line keeping the documents out of what the task creates, the tools of its stack, the task, the preamble of the component it builds, the units it consumes and lists as context, the units they reference or whose names they use, each verbatim, the files the tasks it comes after created, as built (doc_set.10), and last the task's check once more, because the end of a long text is read and its middle is not — and prints its size against the budget; … the pack of a fixture task holds its Context units verbatim and the files of the task it is After, ends with the task's `Done when` line, and the printed line gives the size and the budget
- Rev: 4 — C205

### doc_set.7 — A milestone recorded as built

`mark-built <milestone>` adds the milestone's Done line to the live state, a map row for each component it builds that has none and the current revision of every unit of the components it closes, extends or revises, moves a change it builds from placed to built once every milestone under the change's `Built by` is done, and removes the built revision's lines of a unit now built; a second run writes nothing. The Done line is written last, so a run that breaks off because one of the files cannot be written leaves the milestone unrecorded, and the next run writes what is missing and ends as an undisturbed one does. It also removes the `- Open:` lines of the milestone and of its tasks. A milestone with a task of priority must or should that has no Done line in the live state is not recorded as built: nothing is written, the tasks are named and the exit status is 1. It lists in a component's Provides only the units its tasks build — the units their Context and Consumes name and the behaviour units those realize —, keeps the revision before the present one, and the `Was` line, for a unit not yet built at its present revision, writes a map with its header when none exists, and treats the text it rewrites as text, never as a replacement pattern. A unit that the map does not record at its present revision is not yet built while a task of a milestone still to do, of a placed change that names the unit or its component, lists it under `Context`, or while the placed change its revision carries has left it to a milestone still to do; a unit that a task lists under `Consumes` comes from earlier work and is not held back by that. A map row's path is the folder of the source files, never of a test. A new row names only files that are there when the milestone is recorded, each so that it is found from the row's path: a name the tasks write without its folder is the file of that name beside the one named before it, and a word that names no file counts neither for the names nor for the path. A file that another row named before this milestone was recorded counts for neither too, unless the tasks create no other file, and a new row names a test only when no other file is left to name. In a row that stands already, recording a milestone that builds the component removes the names of files no longer there and, where the path is the project's root, adds the files its tasks create that are no tests and that no other row named before this milestone was recorded, since a task often also writes a file of another component, such as the changelog or a guide, and a test is no part of what a component offers. A file that two tasks of the milestone create is listed once in the row's interface column.

- Accept: after `mark-built` the state holds one Done line for the milestone and the map one row per component it closes; a second run changes no byte; an Open line of the milestone recorded before is gone after it; a milestone with a must task that has no Done line is refused naming that task, and no byte changes; a unit of a component the milestone closes that no task builds is not listed, a unit text holding a dollar and a backtick is written back unchanged, and a missing map is created; two tasks of one milestone that create the same file leave that file once in the new row; a task whose Creates reads "the format 1.2 reader `src/sum/sum.js`, `main.js`" gives a row at `src/sum` that names `sum.js` and `main.js`; a name of a file that is gone leaves the row of a component the milestone extends, and a second run after a further file is removed changes no byte; a file that a task of a component at the project's root creates and the row of another component names is not added to its row, while one that no row names is; a milestone whose tasks for such a component create tests alone adds no name to its row; a task that creates `src/hello.rs` and the changelog, which the row of another component names, gives a new row at `src` that names `hello.rs` alone, and one that creates the changelog alone gives a new row that names it; with the live state, the changes, the map or a component file refused for as long as the first run lasts, that run exits non-zero and leaves no Done line for the milestone, and the next one leaves every file byte for byte as an undisturbed run does; of a change that two milestones build, recording the first leaves it placed, with the built revision in the map and the `Was` line for a unit that a task of the second lists under `Context`, and recording the second sets it built, records the present revision and removes the line
- Assumption: a file that one row names already belongs to that component — if wrong: a file that moved to another component stays in its earlier row until a person corrects the map, and is found there meanwhile
- Rev: 11 — C196

### doc_set.8 — The order of change statuses

`check-log` reads every committed version of the changes file, oldest first, and the file as it stands, and reports a change whose status went back or that moved after being recorded satisfied; it writes nothing.

- Accept: a history in which a change goes from built back to placed yields one finding naming the change

### doc_set.9 — The pack names who builds the task

After the size of the pack `pack` prints one line that names who builds the task and why, by the setting `run.builder`. `session` names the session and `subagent` a subagent, each because the settings say so. `auto`, the default, names a subagent only where the host records the context of the session (kernel.12) and it is past the limit `nextSteps.freshAbove`, since each call of the build reads that context again; otherwise it names the session and says which reason holds: the context is within the limit, the limit is off, or the host records no size. The command starts no builder and changes no setting.

- Accept: with a session record of 200 thousand tokens the line of `auto` names a subagent and the size, with one of 40 thousand the session and the size, with the limit at 0 and with no record the session and that reason; `subagent` and `session` are named whatever the record says
- Rev: 1 — C119

### doc_set.10 — What stands already is shown while it is small, and named when it is not

The part of a pack that shows the files built before the task has a budget of its own, as large as that of the computed units. The files the task itself writes come first, then those of the tasks it directly comes after, then those of the component it changes, then the rest, the nearest task first; each is shown whole while it fits in what is left of the budget, and one that does not fit is named by its path and size in one list, to be read in the project. A file the caller adds is always shown whole. The printed line says how many files are shown and how many are named.

- Accept: with earlier files of 3 and of 30 thousand tokens the pack shows the first whole and names the second with its size, and stays under twice the budget; a file given with `--include` is shown whole whatever its size; a set whose earlier files all fit gives the pack it gave before; the largest pack file of this repository is under 25 thousand tokens
- Assumption: a file named by its path is read by a builder that needs it, since it has the project before it — if wrong: the budget of this part is raised
- Rev: 1 — C121
