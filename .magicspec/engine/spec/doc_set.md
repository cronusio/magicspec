# doc_set — The tools of the document set

Depends on: kernel

## Purpose

Makes the document set checkable without a model: a checker that reports every structural fault, the computed context of one task, the record of a milestone as built, and the order check of recorded changes.

## Requirements

### doc_set.1 — The checker reports, one finding per line

`check-docs` reads the set of the resolved workspace and prints one finding per line and a summary of addresses, tasks, the largest pack and the findings; it exits 1 when there is any finding and 0 otherwise. On a workspace that is not a document set it prints one line saying so and exits 0.

- Accept: on a fixture set with one fault the checker prints that finding and exits 1; on the clean fixture it prints only the summary and exits 0; on a 3.x workspace it prints the not-a-set line and exits 0

### doc_set.2 — Addresses and the neutral layer

The checker reports an address defined twice, an address that resolves to nothing — in a field or anywhere in a unit's text, values inside code spans excepted — a neutral unit that references a stack unit, a word of a stack's vocabulary in a neutral document, a template comment left in a neutral document, and a component file with no row in the component table.

- Accept: a neutral specification mentioning a binding unit, and one holding a vocabulary word, each yield their finding

### doc_set.3 — Tasks and their packs

The checker reports a task without Builds or a valid priority, whose Done when has no observation, whose Creates names no tests, that comes after a task of lower priority, whose computed pack exceeds the budget (10000 tokens unless given, a token being counted as the number of UTF-16 code units of the text divided by four, rounded up), that produces a unit using a name only a later task produces, or that produces a unit using another component's name without consuming it.

- Accept: a task whose pack exceeds the given budget yields a finding with its size and the budget

### doc_set.4 — Milestones and rules

The checker reports a milestone without a valid priority or that needs one of lower priority, whose observation does not name a component it closes, that closes a component whose required dependency is closed by a milestone it does not need, that needs a milestone for no dependency, integration or growth, or that is observed through a component not yet closed; a component closed by no milestone or by several; a scope item observed by no milestone of its priority; an optional dependency between two milestones without an owner; and, once the plan has a milestone, a rule without the milestone it applies from or whose checker is closed later.

- Accept: a plan in which a component is closed twice, and one in which a rule has no From line, each yield their finding

### doc_set.5 — Changes

The checker reports a change without a valid kind or status, a fix, revision or satisfied change without evidence, a placed change no milestone builds, a revised unit that keeps no line of its built revision, a unit newer than the map that no task still to do builds, a mention of a withdrawn unit, a satisfied change that carries work, an asset no task creates, and a task still to do whose pack holds an open question.

- Accept: a placed change with no building milestone yields a finding naming it

### doc_set.6 — The pack of a task

`pack <task>` writes the task's computed context to a rebuildable cache — a line keeping the documents out of what the task creates, the tools of its stack, the task, the preamble of the component it builds, the units it consumes and lists as context, the units they reference or whose names they use, each verbatim, and the files the tasks it comes after created, as built — and prints its size against the budget; a pack over the budget is written all the same and says so.

- Accept: the pack of a fixture task holds its Context units verbatim and the files of the task it is After, and the printed line gives the size and the budget

### doc_set.7 — A milestone recorded as built

`mark-built <milestone>` adds the milestone's Done line to the live state, a map row for each component it builds that has none and the current revision of every unit of the components it closes, extends or revises, moves every change it builds from placed to built, and removes the built revision's lines of a unit now built; a second run writes nothing. It also removes the `- Open:` lines of the milestone and of its tasks.

- Accept: after `mark-built` the state holds one Done line for the milestone and the map one row per component it closes; a second run changes no byte; an Open line of the milestone recorded before is gone after it
- Rev: 2 — C7

### doc_set.8 — The order of change statuses

`check-log` reads every committed version of the changes file, oldest first, and the file as it stands, and reports a change whose status went back or that moved after being recorded satisfied; it writes nothing.

- Accept: a history in which a change goes from built back to placed yields one finding naming the change
