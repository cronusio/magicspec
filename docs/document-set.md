# The Document Set

A workspace keeps its design as a **document set**: small addressed units from which the engine computes, for every task, exactly what its builder has to read. It is registered in `.magicspec/workspace.json`.

## The ideas behind it

- **One task, one pack.** A builder reads the pack computed for its task and nothing else of the documents.
- **One fact, one address.** Every fact lives in one unit with a stable address (a rule is `R1`, a behaviour of the component `hello` is `hello.1`, a task is `M2.T1`). Everything else refers to it.
- **Two layers.** The *neutral* layer says what the product is and does, and names no technology. The *stack* layer says how one stack realizes it. Changing the stack means a new stack layer and new tasks.
- **Every check can be observed.** A requirement has an `Accept` line, a task a `Done when` with the way to observe it, a milestone an `Observed by`.
- **The documents stay out of the product.** No address or path of the set is written into code, comments, tests or commit messages. A component's key is the one exception, where the stack layer uses it as a file, module or test name.

## What a workspace holds

```plaintext
.magicspec/
├── README.md                    # what the folder is and where to get the engine
├── settings.json                # every setting a person may change
├── workspace.json               # the registry of workspaces
└── {workspace}/
    ├── product.md               # purpose, scope, glossary, components, decisions, external needs
    ├── rules.md                 # how work is done on any stack
    ├── plan.md                  # milestones and the backlog
    ├── changes.md               # every change after the first version
    ├── spec/{key}.md            # the behaviour of one component
    ├── stack/{stack}/
    │   ├── profile.md           # the stack's tools, notions, own components and vocabulary
    │   ├── rules.md             # rules of this stack
    │   ├── deps.md              # external libraries, pinned
    │   ├── bind/{key}.md        # names, signatures and paths of one component
    │   └── tasks/M{n}.md        # the tasks of one milestone
    ├── memory/
    │   ├── state.md             # what is being built, what is done, what is next, what is open
    │   ├── decisions.md         # decisions taken while building
    │   ├── map.md               # what exists where, at which revision
    │   └── goal.md              # the goal a `goal` run pursues
    ├── simulations/{area}.md    # scenarios of a person using the product
    └── archives/                # old records moved out of the way; never a change, which tasks and units cite
```

## Settings

`.magicspec/settings.json` holds every setting that fits the engine to the project. `init` writes it with every default; a key you delete takes its default, and the environment variable of a setting, where one exists, outranks the file for one session.

| Setting | Default | What it changes |
| --- | --- | --- |
| `finalization.enabled` | `true` | Whether a command finalizes: version, live state (`MAGIC_FINALIZE`) |
| `finalization.autoBump` | `true` | The version bump of a finalization |
| `finalization.versionPath`, `finalization.changelogPath` | `.magicspec/.version`, `CHANGELOG.md` | The version file, and the project's changelog, whose change alone is not counted as built work |
| `feedback.channel` | `full` | Feedback about the engine: `full`, `draft` or `off` |
| `memory.embeddings` | `null` | The embeddings provider of search by meaning |
| `bloat.spec`, `bloat.task`, `bloat.doc` | lines, lines, KB | The `soft` and `hard` sizes the audit warns at; `0` turns a tier off |
| `checks.drift` | `true` | The note that the engine is newer than the analyzed one (`MAGIC_DRIFT_CHECK`) |
| `checks.resume` | `true` | The note about unfinished work on a new session (`MAGIC_RESUME_CHECK`) |
| `checks.decisionAutonomy` | `true` | The agent deciding open choices itself (`MAGIC_DECISION_AUTONOMY`) |
| `checks.replan` | `true` | The replan offered after a run that found drift (`MAGIC_POST_TASK_REPLAN`) |
| `checkpoints.enabled` | `true` | The record of the command in flight, which `resume` reads |
| `graph.autoRefresh` | `true` | The graph refreshed after a change of the state folder |
| `nextSteps.beside` | `true` | The optional commands finalization shows beside the next step |
| `nextSteps.session` | `true` | The advice on a new session and a model that finalization prints |
| `nextSteps.freshAbove` | `150` | Context, in thousands of tokens, past which a new session is advised and a task goes to a subagent; `0` never for size |
| `nextSteps.models` | `null` | The model the advice names for each demand, for example `{ "deep": "…", "standard": "…", "light": "…" }` |
| `run.builder` | `auto` | Who builds a task: `auto`, `subagent` or `session` ([when each fits](run.md#4-execution-modes)) |

`executor.js settings` prints every setting in force with where it came from, and writes nothing; the pre-flight reports a key the engine does not know and a value of the wrong kind.

## Layers

`product.md`, `rules.md`, `plan.md` and `spec/` are the neutral layer. Each document is written from a template of the engine folder (`templates/set/`), which states the form of its units. Not every file exists from the first day: a set gains its stack layer when the stack is known, its task files milestone by milestone, and its changes after the first version.

## Which command writes what

The pipeline is the same four stages, one stage per command, and each ends by naming the next.

| Stage | Reads | Writes |
| --- | --- | --- |
| `/magicspec spec` | the request, the set | `product.md`, `rules.md`, `spec/`, the stack's `profile.md`, `rules.md`, `deps.md` and `bind/`; later, `changes.md` and the units a change alters |
| `/magicspec plan` | the set | `plan.md`: the milestones, their order and priority, the backlog; the `From` line of each rule; the milestone under a change's `Built by` |
| `/magicspec task` | the next milestone | `stack/{stack}/tasks/M{n}.md`, then the pack of each task to check its size and open questions |
| `/magicspec run` | the pack of one task | the product's code, `memory/state.md`, `memory/decisions.md`; at a milestone's end `memory/map.md` and the status of the changes it built |

The other commands work on the same files:

| Command | On a document set |
| --- | --- |
| `fix` | records the defect as a change of kind `fix` in `changes.md`; `plan`, `task` and `run` then build it |
| `rule` | adds, amends or withdraws a rule unit of the set |
| `goal` | records the goal in `memory/goal.md` and drives the pipeline until it stops |
| `simulate` | writes and runs the scenarios in `simulations/` |
| `analyze` | audits the set against the code; on a workspace with code and no `product.md`, writes a set from the code |
| `status` | reads only |
| `resume` | continues unfinished work: the `- Now:` task, a recorded goal or an interrupted command; writes only through the command it continues |
| `graph` | shows the units and the references between them |
| `sync` | recomputes the next task in `memory/state.md` and reports the checker's findings |

## Starting a workspace

A new project needs no step of its own: `init` registers its first workspace, `main`, and `create-workspace --name={name}` does the same for another. To register one by hand:

1. Add the workspace to `.magicspec/workspace.json`. Its folder needs nothing in it yet:

   ```json
   {
     "default": "app",
     "workspaces": {
       "app": { "description": "The product", "scope": ["src"] }
     }
   }
   ```

2. Give the idea to the specification stage: `/magicspec spec app "{your idea}"`.

The first run writes the neutral layer, has it reviewed by a reader of another stack so that no concept of one technology stays in it, and, when the stack is named, writes the stack layer. It ends by naming `/magicspec plan`. A question that is left unanswered becomes an `- Open:` line on the unit it concerns; a task that would need it is reported as not ready and waits alone, while the other tasks are built.

## The checker

`check-docs` reads a set without a model: unresolved and duplicate addresses, neutral units that use the stack's words, priorities that contradict the order, components without an owner, packs over their budget, changes without a status or evidence, and more. A set with findings is not handed to a builder, with two exceptions that hold back only what they touch: a change that waits for its milestone, and a question a unit leaves open, which stops the task that needs the unit. The pipeline stages run it themselves.

A finished task is not judged by what its units say later. The size of its pack, the names its units use and a question left open on one of them are findings only while the task is still to do: until `memory/state.md` holds a `Done` line for the task or for its milestone. So you can revise a unit after it was built, and only the work ahead is checked against the new text.

You may correct `memory/state.md` by hand. A line counts for the milestone or the task whose address it begins with, whether a dash, a colon, a comma, a semicolon or a full stop follows: `- Done: M2: greets` records `M2` as `- Done: M2 — greets` does. A letter, a digit or a hyphen behind the address makes it another word, so `M2-M4` records no milestone.

To run it by hand:

```bash
node <skills folder>/magicspec/scripts/executor.js check-docs --workspace={workspace}
```

A finding is one line on standard output, and the command exits 1:

```plaintext
tasks/M2.md: M2.T1 Context names hello.9, which is not defined
```

The summary goes to standard error. A clean set exits 0:

```plaintext
13 addresses, 1 tasks, largest pack 116 tokens, 0 findings
```

On a name that is not a registered workspace the command exits 0 with one line:

```plaintext
[check-docs] old is not a registered workspace of .magicspec/workspace.json.
```

## The pack

`pack {task}` computes what the builder of one task reads: the task, the units its fields name, one level of the units those refer to, the names it uses, and the files the earlier tasks created. `/magicspec task` runs it for every task it writes; `/magicspec run` runs it before building.

```bash
node <skills folder>/magicspec/scripts/executor.js pack M2.T1 --workspace=docs
```

```plaintext
M2.T1: pack 116 / 10000 tokens (5 units, 0 by reference); done before 0 tokens; file 257 tokens
  written to .magicspec/.cache/packs/docs/M2.T1.md
Builder: this session — it holds 40k tokens, within the limit of 150k
```

The file starts with the rule that keeps the documents out of the product, followed by the stack's tools when the stack profile names them:

```plaintext
No address or path of these documents is written into anything this task creates outside `.magicspec/`; a component key is written only where the bindings use it as a name.
```

The pack ends with the task's `Done when` line once more under `# The check to pass`: a long text is read well at its beginning and its end, and the check is what the builder works toward.

The budget is for the units the pack computes. A task over it is split. The files built before the task have a second budget of the same size: the task's own files come first, then those of the tasks right before it. A file that no longer fits is named with its size, and the builder reads it in the project if it needs it. So a pack stays small however long the project has lived.

The `Builder:` line says who builds the task; see [Execution Modes](run.md#4-execution-modes). The pack is a cache: `clean-cache` removes it and the next run writes it again.

## Recording a milestone as built

When every `must` and `should` task of a milestone is done and its `Observed by` holds on what was built, `/magicspec run` records it with `mark-built`: the `Done` line in `memory/state.md`, a row of `memory/map.md` for each new component, and the status `built` for each change whose milestones under `Built by` are now all done.

```plaintext
M2 built: map 1 rows, 0 changes built, 0 Was lines removed
```

A milestone that `plan.md` does not hold is refused, and nothing is written:

```plaintext
[mark-built] M9 is not a milestone of plan.md.
```

## How a change moves

After the first version, nothing is edited in place. Every later input (a request, a defect report, a release note) is a change in `changes.md` with a kind (addition, revision, fix, withdrawal, stack or clarification) and a status:

```mermaid
graph LR
    IN["Input"] --> CMP{"Do the units<br/>already say it?"}
    CMP -->|yes| SAT["satisfied"]
    CMP -->|no| OPEN["open"]
    OPEN -->|spec edits the units| PLACED["placed"]
    PLACED -->|plan, task, run| BUILT["built"]
```

1. **Record.** `spec` compares the end state the input asks for with the units. When they already state it, the change is `satisfied` and no work follows. Otherwise it is recorded `open` before any unit is touched; an input that fits several places stays `open` with a question.
2. **Place.** `spec` edits the units at a new revision (`Rev`), keeps the text of the built revision beside it (`Was`) until the change is built, and sets the status `placed`. `plan` adds the milestone that builds it, `task` writes that milestone's tasks.
3. **Build.** `run` builds the milestone, and `mark-built` records the new revisions in the map, removes the `Was` lines of the units it built and, with the last milestone under the change's `Built by`, sets the change `built`.

A `clarification` describes what the code already does, so it is `built` at once. A status never goes back. `check-log` checks that over the committed history of `changes.md`:

```plaintext
check-log: 1 changes, no status out of order
```

```plaintext
changes.md: C1 was placed before open
```

The first line is a history in order; the second is the finding for a change that went back. With no committed history the command says so and exits 0:

```plaintext
check-log: changes.md has no committed history; nothing to check.
```

[Documentation Index](README.md) | [Specification](spec.md) | [Run](run.md)
