# Execution & Run Workflow

This document explains the process of carrying out implementation tasks within the Magic SDD engine.

## 1. Overview

The Run Workflow is the execution engine of Magic SDD. It takes the ready tasks of the milestones (`stack/{stack}/tasks/M{n}.md`), builds each from its pack and records the outcome in the workspace's memory.

**Triggers:** *"Start tasks"*, *"Next task"*, *"Continue"*, *"Start parallel execution"*, *"Launch agents"*, *"Implement"*, *"Apply"*, *"Run"*, *"Execute"*, *"Start work"*.

**Slash command:** `/magicspec run [arg]`

> **Full implementation:** `skills/magicspec/workflows/run.md` — the engine reads this file before executing any steps.

Key Goals:

- **One task, one pack**: the builder reads the pack computed for its task and nothing else of the documents.
- **Observed completion**: a task is done only when every `Observe` of its `Done when` holds.
- **Code Quality**: Enforces design principles (SOLID, DRY, KISS, YAGNI) and the project's own rules.
- **Resumable work**: the task in flight, the outcomes and the dead ends are written to `memory/state.md` as they happen.

## 2. Argument Routing

| Input | Mode | Behavior |
| --- | --- | --- |
| *(empty)* | Full | Resolve the workspace and execute its ready tasks one after another |
| `{workspace}` | Scoped | Execute tasks of that workspace only |
| `"M3.T1"` | Targeted task | Execute that task |
| `"M3"` | Targeted milestone | Execute the ready tasks of the milestone |
| `"only tests"` | Directed | Interpret the text as a filter or focus |
| `"{change}"` | Chore lane | A change that no task states (section 6) |
| `--scope {path}` | Scoped edits | With any form above: edits stay inside the path |

```
/magicspec run                                 # Ready tasks of the workspace
/magicspec run {workspace}                     # Scoped execution within a workspace
/magicspec run "M3.T1"                         # Execute one task
/magicspec run "M3"                            # Execute the ready tasks of a milestone
/magicspec run docs "validation tasks only"    # Scoped + directed execution
/magicspec run "bump the test runner"          # Chore lane
/magicspec run --scope src/billing             # Edit only inside one path
```

> **Disambiguation**: If an unquoted word matches a workspace name, the workspace takes priority. Wrap it in quotes to force directive interpretation.

## 3. Core Invariants

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain |
| 2 | **Rules First** | Read `rules.md` and `stack/{stack}/rules.md` before any code edit |
| 2.5 | **Live Memory** | Take the live lines of `memory/state.md` before execution; show open items; record every task transition |
| 3 | **Auto-Init** | Silently creates the `.magicspec/` structure if missing |
| 4 | **Logic Guards** | Dependencies (`After`), execution mode, the set gate (a set with findings is not built from) |
| 5 | **Zero-Prompt Automation** | Skip all routine confirmations |
| 6 | **Engine Integrity** | Checksums validated and updated after any change of the engine folder |
| 7 | **Invocation record** | A run cut off is reported at the next session start and continued by [`/magicspec resume`](resume.md) |

### Live Memory (memory/state.md)

`memory/state.md` is the live record of the work. Every run begins with its live lines — `Now`, `Next`, `Open` and `Guard` — and never reads the file whole, since the `Done` lines grow with the project:

- **`- Now: {task}`**: the work in flight. A later session finds it, reports it in one line and takes it up first.
- **`- Open:`**: what blocks a task or a milestone, ending with the command that resolves it; shown before work that touches it. An approach tried and abandoned is recorded this way at the moment it is dropped, so a fresh session does not repeat it.
- **`- Done:`**: the outcome of a task or a milestone, one line, looked up by its address when a step needs it.
- **`- Next:`**: the next ready task.

Decisions taken while building go to `memory/decisions.md`.

## 4. Execution Modes

| Mode | Who builds | Who reviews, checks and records |
| --- | --- | --- |
| **Sequential** | The session, as coder | The session, as reviewer and tester in turn |
| **Parallel** | A subagent for each task | The session, as orchestrator: it starts what is ready, holds back what would touch the same file, and writes the live memory alone |

The mode follows the builder. Before each task the run says who builds it and why, from the last line `pack` prints:

```plaintext
Builder: a subagent — this session holds 212k tokens, read again at every call of the build
```

`run.builder` in `.magicspec/settings.json` decides it:

| Value | Who builds |
| --- | --- |
| `auto` (default) | A subagent once the session has passed `nextSteps.freshAbove` thousand tokens (150 by default); this session below that, or when the host records no size |
| `subagent` | A subagent, always |
| `session` | This session, always |

A subagent starts from nothing, which costs once, while a long session is read again at every step. So a subagent saves tokens on a longer task in a large session and wastes them on a small one. Under `auto` a change of a few lines stays in the session.

Some hosts start a subagent only when you ask for one; Claude Code may be such a host. There `auto` builds in the session and tells you so once. To ask, set `run.builder` to `subagent` or say it in your request.

## 5. Key Workflow Steps

### 5.1 Pre-flight and Selection

`check-docs` verifies the set first. A set with findings is not handed to a builder: the run ends naming the stage that owns them (`spec`, `plan` or `task`). Findings that only a missing milestone causes are the plan's to settle and do not stop the tasks already written. A question a unit leaves open stops only the task that needs that unit.

The run then selects the task you name, otherwise the task of a `- Now:` line an earlier session left, otherwise the next ready one (not done, its `After` tasks done, highest priority first). A task or a milestone whose open item ends with a command other than `/magicspec run` waits for that command; the other tasks of such a milestone go on. With no task to run, a milestone whose `must` and `should` tasks are all done but which was never recorded is observed and recorded; with none, the finalization names the next step.

### 5.2 Build and Review

The builder, a fresh subagent or the session itself, receives the pack of the task and the open items that name it, with the files it may write and the files it leaves alone, and answers with one of four reports: `done`, `done, with doubts`, `needs: {what}` or `blocked: {why}`. A builder that said it is stuck is never sent back with the same brief, and a task goes back to its builder at most three times; the fourth return is an open item that ends with `/magicspec plan {workspace}`. The builder never changes, loosens or skips a check to make its work pass: a check it believes wrong is an open item, a check whose expectation the specification has replaced follows the specification, and the QA review reads every change to a check first. The `Done` line says what was run and seen, in words as strong as the evidence, and what its checks did not reach. Before it changes code that exists, the builder reads it whole and searches for what uses it, and the code review looks for a user of a changed behaviour that the diff did not read. Where the specification speaks of every place, the builder changes the places the task does not name too; where two statements contradict each other it writes nothing and answers `blocked` with the ways out.

A review fails a change for wrong behaviour, a part left out, work outside the task or a broken rule; everything else is a note. A weakness that was there before does not fail it, unless the change newly lets through what makes it a fault: the reviewer tries that before it calls a fault old, and an old one that breaks the specification becomes an open item with `/magicspec fix {workspace}`.

Depending on the task, the engine adds the interface, game and scenario stances, an opt-in decision review, a diff review, a review of changed AI instructions and a QA review that checks the observations, the boundary, the edge cases, the side effects and the regression risk. A failed check is recorded and goes back to the builder of the task, which works by the debugger role: it finds the cause with one command that shows the failure before it changes anything, and then repairs it. All findings go back at once. The QA review also judges the checks a task added: one that was never seen to fail, or that computes its expected value the way the code does, is no evidence.

When the task calls a library or a service whose interface your code does not already show in use, the `researcher` role looks it up first, at the version the project pins: the installed package, then the official documentation. The source is named in the `Done` line, and when nothing could be looked up the line says that the interface was used from memory. Nothing of your project goes into a search.

When the task changes an interface, its contrast is computed, not judged by eye. The `ui-ux-designer` role carries a check that gives the WCAG 2.2 ratio of each colour pair, the ratio it needs and whether it passes. It never rounds a ratio up to a pass, lays a translucent foreground over its background first, and refuses a colour it cannot read. You can run it yourself:

```bash
node <skill folder>/scripts/executor.js role-check ui-ux-designer contrast "#767676 on #ffffff" "#777777 on #ffffff large"
```

A pair is text at level AA unless you add `large` (text from 24 px, or from 18.66 px in bold) or `ui` (a part of the interface), and `aaa`. The command exits with 1 when a pair fails or cannot be read; `role-check` with no argument lists every check a role carries.

#### When Subagents Build

The session that runs the workflow manages them. It writes no product code: it briefs each builder, reads its diff, takes the reviews (or gives one to a subagent that did not build the task), runs the checks itself and records the outcome. The builder updates the scenarios its change affects, and the manager compares them with the specification, not with the code.

| What happens | What the run does |
| --- | --- |
| Two ready tasks add to the same list (a root manifest, a registry) or compile as one | They are built one after the other; what follows either of them waits for neither |
| Two ready tasks share nothing | They are built side by side, each by a builder of its own |
| A review or a check finds a fault | The same builder gets the finding and the one thing to change; this counts among the three returns |
| A builder needs something | The run answers from the documents, grants a file nobody holds, or lets the builder finish the rest until the file is free |
| A builder stops without a report, or a session is lost | Its changes are read before anything else, never reverted unread; the work goes on and is reviewed as any other |
| A named check cannot pass on this machine, and failed the same way before the change | The task stays open and says where the check can hold; the check is neither loosened nor repeated until it passes |
| A fault of the project itself, such as an older test, keeps a named check from passing | The task stays open with `/magicspec fix {workspace}`, since another run cannot help before the repair |
| One task stays open and the others are built | The tests of everything built run once together; the milestone is not recorded |
| Work is refused for good | It stays only if the project still builds and no test fails that passed before; otherwise its diff is kept in a file and the changes are taken back |
| A check of the whole project stops in another task's unfinished file | It counts against nobody, and runs again once that task stands |
| A fault turns up in a task already done | The milestone stays unrecorded, with an open item that names `/magicspec fix {workspace}` |

### 5.3 Observe and Record

Every `Observe` of the task's `Done when` is run and compared with the expected result, exit status included. A part of `Done when` that no `Observe` covers is checked too, and the record says how. The task then becomes one `- Done:` line. A task that cannot be done becomes an `- Open:` line that ends with the resolving command — `/magicspec spec` when the documents leave a question open, `/magicspec plan` when the plan no longer fits. It waits alone: it no longer counts as in flight, the run goes on with the next ready task and names that command once none is left. An item that no longer says what stands is replaced, not doubled.

A result that only a person can look at, or a trial by hand the session cannot make, is written as not run, with what to try, and told to you once. It stops nothing.

- **Handoff**: a unit that is ambiguous is an open item naming `/magicspec spec {workspace}`, since only that command changes a unit, while a case that no unit mentions is decided in the run and recorded in `memory/decisions.md`; code that has drifted from what the task assumes is one naming `/magicspec plan {workspace}`. A run proposes no analysis and changes no document of the set outside `memory/`.

### 5.4 Milestone End

When every `must` and `should` task is done and the milestone's `Observed by` holds on what was built, unfinished `could` tasks go to the Backlog of `plan.md`, and `mark-built` records the milestone, adds the components to `memory/map.md` and sets a change `built` once every milestone under its `Built by` is done. An `Observed by` that does not hold is recorded as an open item with the command that resolves it.

## 6. Chore Lane and Scope Path

**Chore lane.** A change that alters no specified behaviour — a test for behaviour that exists, tooling, a dependency bump, housekeeping, a cleanup that keeps behaviour — is run as one recorded task with its own check, with no unit, milestone or task file. The change is first tested against the specifications' text; one that alters, adds to or contradicts a specified behaviour, or is in doubt, is handed to `/magicspec goal` with nothing edited. An upgrade of a dependency or a runtime is done in order: what changed between the two versions is read and traced to the places it reaches, the present behaviour is held by checks, then one major version and one dependency move at a time. A chore that came back becomes a [project script](project-scripts.md): the lane looks for its like among the work recorded as done, and when the steps are the same and only values differ, it writes the script and runs it instead of repeating the steps by hand.

**Scope path.** `--scope {path}` keeps every edit of one invocation inside the path. An edit outside it is not made and is reported in one line; the path is never widened.

## 7. One Stage per Command

After the tasks, `finalize` raises the project's version when the run changed the documents of the set, and prints the next command with its reasoning demand. The run does not start it. Because state is checkpointed as it goes, you may open a new chat or switch the model at any point and lose nothing. `/magicspec goal` runs the stages without pausing.

Above the next command, a list headed `Also useful now:` may name up to three optional commands that fit the moment — committing and reviewing uncommitted work, running scenarios built since their last run, measuring health after a milestone, updating the documentation the project keeps, a security measure after a dependency change, or `goal` when several milestones remain. While the last review of the uncommitted work failed, the list names its repair, or a new review once the work changed, in place of the commit. They are suggestions: the next command is still the step to take. `nextSteps.beside` in `.magicspec/settings.json` switches the list off.

A block headed `Session and model for the next step:` helps you spend fewer tokens: it says when to start a new session and which model and effort the next command asks for — `deep` reasoning the strongest model at high effort, `standard` a mid-tier one at medium, `light` a fast one at low.

| Host | New session | Model | What the advice rests on |
| --- | --- | --- | --- |
| Claude Code | `/clear` | `/model opus`, `sonnet` or `haiku`, with `/effort` | The size and model of the current session, from the log the host keeps |
| Codex | `/new` | `/model` | Whether the next command asks for other reasoning than the last |
| Gemini CLI, Qwen Code | `/clear` | `/model` | The same |
| Any other | — | — | The same, with no command named |

Name your own models in `nextSteps.models`, for example when your host offers GPT, Gemini or Qwen models. In Claude Code a new session is advised once the context passes `nextSteps.freshAbove` thousand tokens (150 by default). The advice changes nothing by itself; `nextSteps.session` switches it off.

## 8. Run Completion Checklist

After every execution cycle, the engine verifies:

- The workspace was resolved before any workspace file was read.
- A set with findings was not built from.
- Each task had its `Now` line and its pack before any file was edited.
- Every abandoned approach was recorded when it was abandoned.
- Each builder answered with one of the four reports, and no task went back to its builder a fourth time.
- Every `Observe` held before the `Done` line.
- A finished milestone was recorded with `mark-built`.
- Parallel tracks shared no file unserialized.
- No approval prompt was raised for routine decisions.

## Sync Note

Synchronized with engine workflows on 2026-12-30 (v4.1.290).
