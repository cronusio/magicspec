# doc_set — binding for node

## Interface

The subcommands `check-docs.js`, `pack.js`, `mark-built.js` and `check-log.js` under `skills/magicspec/scripts/`, with `lib/created-files.js`; `check-docs.js` also exports its reader and checker to the scripts that read a set.

## Units

### doc_set.b1 — The checker

`check-docs.js` locates the set of the resolved workspace (`locateSet`; `notSetLine` for a folder that is no registered workspace), reads it into one structure (`loadDocSet`: addresses, units, fields, components, milestones, tasks, changes, the map) and runs every check (`checkDocSet`), printing one finding per line on stdout and the summary line on stderr, exit 1 on any finding. `computePack` gives the units of one task's pack and `DEFAULT_BUDGET` is 10000; tokens are counted by the kernel's shared counter. `checkRealized`, `checkTaskExtends` and the scope rule `checkScopeItem` (priority or above) are among its checks. `inlineRefs` takes the addresses out of a text for the checker, the pack and `lib/doc-set-graph.js` alike; before it does, it takes out the identifiers of the review records that `reviews/` holds, as doc_set.2 states. One function, `isTaskToDo`, decides from the Done lines (`doneAddresses` of `lib/doc-set-state.js`) whether a task is still to do; the size of the pack, `checkProducedNames`, `checkConsumedNames` and `checkOpenQuestions` pass over a finished task, while the producers of a name are still counted over every task and `checkStaleUnits` over the tasks of every milestone without a Done line.

- Defines: locateSet, notSetLine, loadDocSet, checkDocSet, computePack, DEFAULT_BUDGET
- Visibility: interface
- Realizes: doc_set.1, doc_set.2, doc_set.3, doc_set.4, doc_set.5
- Accept: `biome check skills/magicspec/scripts/check-docs.js` reports nothing and `pnpm run typecheck` exits 0; the harness cases of the three checks, those of a finished task and that of the identifiers of a review pass
- Rev: 5 — C175

### doc_set.b2 — The pack

`pack.js` writes the computed context of one task to `.magicspec/.cache/packs/{workspace}/{task}.md` — the containment line, the stack profile's tools, the task, the component preamble, the listed and pulled units verbatim, the files the tasks it is After created as built, whole while they fit in a second `DEFAULT_BUDGET` and by path and size beyond it, and the task's `Done when` line again at the end — and prints its size against the budget, then the line `Builder: {a subagent | this session} — {reason}` that `lib/builder-choice.js` (`builderLine`) composes from `run.builder`, `nextSteps.freshAbove` and `recordedSession` (kernel.b8). `lib/created-files.js` (`fileNamesIn`) reads the file names out of a Creates field, for `pack.js` and `mark-built.js` alike.

- Defines: fileNamesIn, builderLine
- Visibility: interface
- Realizes: doc_set.6, doc_set.9, doc_set.10
- Accept: `biome check` of the three files reports nothing; the case of doc_set.9 passes
- Rev: 4 — C121

### doc_set.b3 — Recording a milestone as built

`mark-built.js M{n}` refuses a milestone with a must or should task that has no Done line in the live state (`doneAddresses`), and otherwise adds a `map:{key}` row per component it builds from the names `fileNamesIn` of `lib/created-files.js` finds in the Creates of its tasks, kept only where the project holds the file and completed with the folder of the name before when it has none, those that another row of the map as it was read names left out before `newRow` computes the path unless none would remain, brings the names of a standing row up to date while the milestone has no Done line yet (`currentNames`, which adds to a row at the project's root no test and no file that another row of the map as it was read names, `sourcesOf` with its return to the tests being for a new row alone, each name found as `fileOfRow` finds it), records each unit's revision in the row's Provides, moves each of its changes whose every milestone under `Built by` is done from `placed` to `built`, removes the `Was` lines of the units the map now records at their revision (`dropWasLines`), and as its last write appends `- Done: M{n} — {outcome}` to `memory/state.md`, since that line is what tells a later run that the names of the row were brought up to date; it writes nothing on a second run. Whether the milestone has its Done line is asked of `doneAddresses` alone, so a line edited by hand is one record for this command and for the checker (session.b6). It removes the `- Open:` lines whose address is the milestone or one of its tasks. `unitsBuiltBy` and `claimedWith` pick the units the milestone's tasks build, `unbuiltUnits` the units whose present revision is not built yet (`isNamedByWorkToDo` for one a milestone still to do lists under a task's `Context`, `isCarriedUnbuilt` for one its change leaves to such a milestone, both by `buildsUnit`), `writeEmptyMap` creates a missing map, and the text rewritten is replaced through a function; the test files come from `TEST_FILE` of `lib/created-files.js`, which `lib/doc-set-coverage.js` also reads.

- Defines: —
- Visibility: interface
- Realizes: doc_set.7
- Accept: `biome check skills/magicspec/scripts/mark-built.js` reports nothing; the harness module of the document set passes with the case of an Open line and the case of a task not done; the harness case of an unbuilt change, of a dollar sequence and of a missing map passes; the cases of a word that names no file, of a name without its folder and of a removed file in a standing row pass; a milestone whose Done line has a colon after the address gains no second line; the case of a file refused for the whole of a first run passes; the case of a new row beside a row that names the changelog passes, and so does the case of a milestone that creates tests alone; the cases of a change that two milestones build pass
- Rev: 11 — C196

### doc_set.b4 — The status order of changes

`check-log.js` reads every committed version of `changes.md` through the kernel's shared history reader, oldest first, plus the working copy, and reports a change whose status went back in the order `open`, `placed`, `built`, or moved after `satisfied`; it writes nothing.

- Defines: —
- Visibility: interface
- Realizes: doc_set.8
- Accept: `biome check skills/magicspec/scripts/check-log.js` reports nothing

### doc_set.b5 — The fixture sets

`tests/engine/fixtures/document-set/sets/` holds a clean set (`good/`) and sets that each carry known faults (`bad/`, `bad3/`, `bad4/`), the shared input of the checker's regression cases.

- Defines: —
- Visibility: internal
- Realizes: —
- Accept: the checker gives zero findings on `good/` and at least one on each other set
