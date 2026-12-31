# Task Workflow

Decomposes a milestone into atomic tasks: writes its task file `stack/{stack}/tasks/M{n}.md` from `templates/set/tasks.md`, whose comments state the task rules and are not copied into it. Input: `plan.md` of the workspace and the units its milestones build. The milestones, their order and the backlog are `workflows/plan.md`'s.

**Contents:**

- Entry
- Context Quality Guidance
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: Decomposition
- Finalization Protocol (Mandatory)
- Task Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Generate tasks"*, *"Create tasks"*, *"Update tasks"*, *"Sync tasks"*, *"Decompose the milestone"*, *"Break down the milestone"*, *"Smaller tasks"*.

**Trigger:** `/magicspec task [arg]`. Arguments:

- *(empty)* — decompose the next milestone, and every change that waits for tasks, of the resolved workspace
- `{workspace}` — the same, of a specific workspace
- `update` — an alias of `/magicspec plan`, kept for habit (`{workspace} update` scopes it): say in one line that `update` is the plan's revalidation, run `workflows/plan.md` and end as it does, naming `/magicspec task`
- `"text"` — guided decomposition: a directive about decomposition ("decompose M3 in more detail", "smaller tasks", "validation tasks only")
- `{workspace} "text"` — scoped + guided decomposition

Examples: `/magicspec task`, `/magicspec task {workspace}`, `/magicspec task "decompose M3 in more detail"`, `/magicspec task {workspace} "validation tasks only"`.

**Scope:**

- **Ownership**: this workflow owns decomposition — task addresses, their order and observations, the validation tasks — in the task files. It never writes `plan.md`; the task files of done milestones stay as written.
- **Reads**: the milestones it decomposes, the units they build, the rules, the stack documents and the code. Not a whole document unless a step edits it.
- **Complete for the next stage**: each task carries the fields its pack is computed from, so `/magicspec run` builds it without reading the plan. A missing record of an earlier stage is reported as a finding and never guessed.
- **A directive about order or membership** ("postpone", "move before", "split a milestone", "only the new changes") is not this workflow's: name `/magicspec plan` with it as the one next step and write nothing.
- **Pipeline**: `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`. One stage per invocation: this workflow ends by recording its result in the files and naming the next command with its reasoning demand; it never starts `/magicspec run` itself, unless the request's own words asked for the following stage too.
- **Finalization**: after the task files are written, run `node scripts/executor.js finalize --workflow=task --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/task.md §Finalization Protocol`.

## Context Quality Guidance

Read economy is guidance, not a measurement: the agent has no reliable reading of its own context-window fill, so no tier or percentage is used here (see `context.md` §Context Budget Guard).

- Prefer the wiki and the live lines of `memory/state.md` before broad scans; read the units a milestone names rather than whole documents unless the step edits one.
- Once the context begins with a summary standing in for earlier turns, re-ground on the live lines of `memory/state.md` and the task files rather than on the summary (`context.md` §Post-Compaction Re-grounding).

## Argument Routing

Parse `[arg]` to determine the decomposition mode:

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Next Milestone**: resolve the workspace via `context.md` §Workspace Resolution Chain, then decompose what waits for tasks (Step 2) |
| `{workspace}` | Matches a workspace name in `workspace.json` | **Scoped**: the same, of that workspace |
| `update` | Reserved keyword, unquoted and not a workspace name (also `{workspace} update`) | **Plan alias**: the plan's revalidation, `workflows/plan.md` (see Entry); it is a mode, not a directive, so no decomposition directive ever applies to it |
| `"decompose M3"` | Quoted text, or text of several words that matches neither a workspace name nor `update` | **Guided**: interpret text as a decomposition directive (focus, instruction, filter) |
| `{workspace} "only tests"` | First token is a workspace + remaining is quoted text | **Scoped + Guided**: the directive applied within the workspace |

> **Workspace Fallback**: when no workspace is specified, resolve via Core Invariant 1 (Zero-Prompt chain) before applying the directive. The directive filters or guides decomposition but does not replace workspace resolution.
> **Disambiguation**: a single unquoted word that matches both a workspace name and a directive keyword → workspace takes priority. Force directive interpretation by quoting: `/magicspec task "{workspace}"`. The same quoting turns `update` into a directive: `/magicspec task "update"`.
> **Handoff Propagation**: when naming `/magicspec run` after decomposition, propagate the workspace context: `/magicspec run {workspace}`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass (`roles/prompt-engineer/input-pass.md`, without the card of the role) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked. A clause the pass sets aside as a project rule (`"remember that…"`, `"from now on…"`, `"project rule:"`) goes to the T4 Capture of Core Invariant 4, as before.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command task [--workspace {name}] --text "{request}" --argument="{everything typed after the command}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value; `--argument` is left out when nothing was typed), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
   - **Checkpoints**: this run's record starts in the context load (`context.md` §Post-Resolution step 4) and each `Checkpoint:` line below is one `checkpoint --step` call. A run that ends on a HALT, a refusal or a cancelled form ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.
2. **Milestone Integrity**: account for every binding unit a selected milestone builds and every change it has before decomposing — read its entry in `plan.md` and the wiki, and open a unit only where a step needs it. Nothing a milestone builds is left without a task.
3. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
   - **Intent Preservation**: if `init.md` or `analyze.md` is sub-delegated during this workflow, memo the original user intent before delegating. After delegation resolves, resume explicitly: *"Resuming: '{original intent}'."* Intent MUST NOT be silently dropped across workflow boundaries.
4. **Logic Guards**:
   - **Auto-Decompose**: automatically generate and write the tasks without prompting. Narrate inline as the work happens — e.g., `[Auto-Tasks] M2: {N} tasks. (Adjust: /magicspec task "{adjustment}" | Revert: delete .magicspec/{ws}/stack/{stack}/tasks/M2.md)`. No "Go" confirm; no menu — a declarative proposal surface, never a question (e.g. an `AskUserQuestion` call).
   - **One Stage**: after writing the task files, end the invocation. The next stage is named, never started: `/magicspec run` while a task is ready, otherwise the command that resolves what holds it.
   - **Findings Go Back**: when decomposition finds that a milestone cannot be decomposed as planned — a component too large for one milestone, a dependency the plan does not state, an order the tasks contradict, a unit whose content leaves a task without a verifiable outcome — `task` changes nothing in the plan. It decomposes what the finding does not touch, records the finding as `- Open: M{n} — {what must change}; /magicspec plan {workspace}` in `memory/state.md` (or `/magicspec spec {workspace}` when a unit must change) and ends with that command. A gap in the plan that stops no task (work with no milestone, something replaced that nothing retires) is recorded the same way, and `/magicspec run` stays the next command.
   - **T4 Capture**: a directive that contains a T4 trigger phrase (`"remember that..."`, `"from now on..."`, `"project rule:"`) is handed to the Operational Logic of `rule.md` before decomposition, so such a phrase is never silently dropped; the decomposition proceeds on the rest.
5. **Engine Integrity**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: Decomposition

```mermaid
graph TD
    A[Trigger: Decompose] --> B[Gate: the set is checked]
    B -->|plan or unit finding| X[Name the owning command and stop]
    B --> C[Select the milestones]
    C --> D[Split units too large for one task]
    D --> E[Write the task files]
    E --> F[Task Instruction Review]
    F --> G[Pack every task and check the set]
    G --> J[Finalize and name the next stage]
```

### Steps

1. **Gate**: `node scripts/executor.js check-docs --workspace={active-workspace}`. This stage closes every finding in a task file and those a missing task causes (a stale unit no task builds, a change in no task's `Context`, an asset no task creates). A plan with no milestone, or a finding in `plan.md`, ends the run naming `/magicspec plan {workspace}`; any other finding but an open question (Step 6) names `/magicspec spec {workspace}`; in both cases nothing is written.
2. **Select**: every milestone that builds a placed change and has no task file — a change gets its tasks as soon as it has its milestone — every milestone whose Open line in `memory/state.md` ends with `/magicspec task {workspace}`, a replan having extended or revised it, whose missing tasks are added to its task file — every task whose Open line ends with that command, read again against its units and corrected in its task file as the line says, its address kept and a part split off taking the next free one — and the next milestone: not done, its `Needs` done, without a task file, of the highest priority, ties to the order of `plan.md`. A directive may name another (`M3`). A backlog item is not decomposed. `Checkpoint: selected`.
3. **Split** before any task is written: a binding unit too large for one task, or needed only in part, keeps its address for the part built first, each other part takes a new address of its component, and its text, `Defines`, `Realizes` and `Accept` are divided between them; each part keeps its `Rev`, and the new addresses join the `Affects` and `Changes` of the change. Nothing is added to the text: work the units imply and none states goes into the `Goal` and `Done when` of the task that needs it.
4. **Decompose**: write each task file with the fields of the template — every binding unit the milestone builds is built by exactly one task; a task that builds a change lists it in `Context`; `Creates` names the files the task writes, its tests and the file that joins its work to the product among them; `Done when` states each observation with its expected result, and each has the `Observe` that shows it: one that no check covers gets its check or is not stated; a milestone observed by running the product has a task whose `Done when` runs that use. `@role:planner` reviews the tasks. `Checkpoint: written`, with the task file.
   - **Dependencies (`After`)**: a task is `After` another only when it needs what that one creates or changes — a file, an interface, a decision it records — or must run on its result. An order in the words of the request ("then", "also", "finally") is not one. Tasks that need nothing of each other are left unlinked, so Parallel mode takes them at once; two that change the same file are linked, since their order matters.
   - **Scenarios**: when the milestone adds or changes user-facing behaviour, the tasks that change it write or update its scenarios (`templates/simulation.md`, by `@role:simulator-tester`), each naming its `**Milestone:** M{n}`, with the scenario file named in the task's `Creates` and `Done when`.
   - **Interface tasks**: for a task that builds or changes an interface a person sees and operates, `@role:ui-ux-designer` adds the design acceptance. A new screen or flow starts with a draft task the person can look at; the build continues without waiting for that look. The `Done when` of every interface task names how the result is looked at: rendered where the session can (a screenshot, a driven browser, a captured terminal) and compared with the interface statements of its units, or, where it cannot render, reviewed against them.
   - **Game Tasks (conditional)**: for a task that builds or changes a game mechanic, `@role:game-developer` orders and checks it. The mechanic the player repeats most often is decomposed first, then each mechanic after the one it stands on, the riskiest of a layer first. A mechanic's first task builds it in a scene of its own that one command launches, with its parameters read from data; the game builds on it after. The `Done when` of a game task names what a machine checks — the rules, the states reached, a captured frame, a log free of errors and, for a game whose rules advance in discrete steps, the skilled, weak and idle scripted players — and lists what waits for a playtest, which is never marked passed and which no task waits for. The task of the first playable slice gives it a goal, a way to win, a way to lose and a way to start again. A mechanic that runs in real time gets, with its scene, the way it is driven: held between the agent's looks and played through the input a device would give. The task that prepares a release checks that the release build holds no such driver.
   - **Stances (conditional)**: each role whose condition a task meets orders and checks it by the `## At the Gates` of its card:
     - **Trust Tasks** — it touches who may do what, input from outside, data sent out, a secret or the data of persons: `@role:security-engineer`.
     - **Service Tasks** — it builds or changes a call others make, stored data, a queue, a schedule or a call out: `@role:service-engineer`.
     - **Data Tasks** — it turns data into a result someone decides from or a load another system takes: `@role:data-engineer`.
     - **AI Feature Tasks** — it calls a model, changes a shipped prompt or retrieves text for it: `@role:ai-engineer`.
     - **Delivery Tasks** — it builds or changes a build, a pipeline, a container image, an environment, a deploy or a published artifact: `@role:devops-engineer`.
     - **Tool Tasks** — it builds or changes a command, its output or the public names of a published library or package: `@role:tool-engineer`.
     - **Application Tasks** — it builds or changes an installed application — a command-line program, a library or a package is not one (Tool Tasks): `@role:app-engineer`.
   - **Shape of the Work (conditional)**: `@role:planner` cuts work that has one of these shapes as its card's section of that name states. A change of structure that makes the next change easy is a task of its own, before it, with no change of behaviour. A change many places need is three moves — add the new form beside the old, move the users over in groups, remove the old when a search finds no user — and each move that builds part of a unit takes an address of its own (Step 3). A rewrite, a port or a replacement of behaviour that exists begins with the task that records that behaviour as checks (`@role:test-engineer`, *Protecting What Exists*), and its last task runs the same checks against the old and the new. A part that could overturn the plan is tried first, by a task that answers one question and leaves the answer as a `D{n}`, not its code.
   - **One-Way Steps (conditional)**: a step with no way back (`CONSTITUTION.md` §11) is a task of its own, after every task that can show it wrong; its `Goal` names what becomes permanent. Handing out a change of stored data, or of the shape of a store, is one. Where a way back can be built — a backup restored once, a migration down, the rollback of a deploy — an earlier task builds it, and its `Done when` runs it on a disposable copy.
5. **Task Instruction Review**: after the decomposition, activate `@role:prompt-engineer` over the generated task goals and `Done when` lines — the instruction text `run.md` builders receive. Six-dimension review of the card. Verdict: FAIL → revise the tasks and have them reviewed again; PASS-WITH-REWRITES → apply rewrites inline; PASS → proceed.
6. **Pack**: run `node scripts/executor.js pack {task} --workspace={active-workspace}` for every task. A task whose computed units exceed the budget is split. A task whose pack holds an `- Open:` line is not ready: it is reported with the question and recorded by `node scripts/executor.js update-state --workspace={active-workspace} --open {task} --text "{question}" --command "spec {workspace}"`, so it waits alone and the run builds the others.
7. **Check**: run `check-docs` again; only the open questions recorded in Step 6 may remain.
8. **Handoff**: name `/magicspec run {workspace}` while a task is ready, otherwise `/magicspec spec {workspace}` for the open question.

## Finalization Protocol (Mandatory)

After all workflow steps and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=task --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with the version bump) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script, after the step it summarizes and before the Completion Checklist. The demand is advice for whoever chooses the model: never a warning and never a condition of running.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Task Completion Checklist

```
Task Workflow Checklist — {operation}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Gate: a finding of the plan or of a unit ended the run with the owning command named and nothing written
  ☐ Every binding unit of the milestone built by exactly one task; none from the backlog was decomposed
  ☐ Handed back: every milestone and every task whose `Open` line ended with `/magicspec task` was completed or corrected as its line says
  ☐ Observations: every task's `Done when` states a concrete command or evidence with its expected result, no part of it without an `Observe`, its tests named in `Creates`
  ☐ Scenarios: the tasks that change user-facing behaviour write or update its scenarios, the scenario file named in `Done when`
  ☐ Interface tasks: a new screen or flow starts with a draft task that waits for nothing; every interface task's `Done when` names how the result is looked at; the design acceptance comes from `@role:ui-ux-designer`
  ☐ Game Tasks: each mechanic starts in a scene of its own, the one the player repeats most often first; every game task's `Done when` keeps what a machine checks apart from what waits for a playtest, and no task waits for the playtest; the order and the checks come from `game-developer`
  ☐ Stances: each role whose condition a task met — `security-engineer`, `service-engineer`, `data-engineer`, `ai-engineer`, `devops-engineer`, `tool-engineer`, `app-engineer` — ordered it and its `Done when` names what the card asks
  ☐ Shape of the Work: a preparing change stands alone before the one it prepares; a wide change is added, moved over and removed in tasks of their own; existing behaviour is recorded as checks before it is replaced
  ☐ One-Way Steps: a step with no way back is a task of its own that names what becomes permanent, after the tasks that can show it wrong; a way back that can be built is built and run before it
  ☐ Instruction Quality: tasks reviewed by `@role:prompt-engineer` (verdict recorded)
  ☐ Packs: every task packed; an oversized one split, one with an open question recorded as an `Open` line that ends with `/magicspec spec {workspace}`
  ☐ Ownership: only task files, `memory/` and the records of a split unit were written, `plan.md` was not
  ☐ Findings Go Back: a finding became an `- Open:` line ending with the command that resolves it
  ☐ Engine Meta: `update-engine-meta` run if files of this skill folder were modified
  ☐ One stage: the next command was named with its reasoning demand and not started; the request's own words did not ask for it
  ☐ Engineer Posture: tasks auto-written and narrated; no "Go" prompts
  ☐ Decision Autonomy: elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Execute tasks** → `/magicspec run`: name it, with the workspace, as the next step while a task is ready. It is named in the handoff line with its reasoning demand and not started here. Condition: `tasks_generated`.
- **Replan** → `/magicspec plan`: name it, with the workspace, when the plan has no milestone or a finding, or when decomposition found that the plan must change. Condition: `plan_stale` or `finding`.
