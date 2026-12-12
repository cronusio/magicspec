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

- **Ownership (PL-1)**: this workflow owns decomposition — task addresses, their order and observations, the validation tasks — in the task files. It never writes `plan.md`; the task files of done milestones stay as written.
- **Reads**: the milestones it decomposes, the units they build, the rules, the stack documents and the code. Not a whole document unless a step edits it.
- **Complete for the next stage (PL-9)**: each task carries the fields its pack is computed from, so `/magicspec run` builds it without reading the plan. A missing record of an earlier stage is reported as a finding and never guessed.
- **A directive about order or membership** ("postpone", "move before", "split a milestone", "only the new changes") is not this workflow's: name `/magicspec plan` with it as the one next step and write nothing.
- **Pipeline**: `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`. One stage per invocation: this workflow ends by recording its result in the files and naming the next command with its reasoning demand; it never starts `/magicspec run` itself, unless the request's own words asked for the following stage too.
- **Finalization**: after the task files are written, run `node scripts/executor.js finalize --workflow=task --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/task.md §Finalization Protocol`.

## Context Quality Guidance

Read economy is guidance, not a measurement: the agent has no reliable reading of its own context-window fill, so no tier or percentage is used here (see `context.md` §Context Budget Guard).

- Prefer the wiki and `memory/state.md` before broad scans; read the units a milestone names rather than whole documents unless the step edits one.
- Once the context begins with a summary standing in for earlier turns, re-ground on `memory/state.md` and the task files rather than on the summary (`context.md` §Post-Compaction Re-grounding).

## Argument Routing

Parse `[arg]` to determine the decomposition mode:

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Next Milestone**: resolve the workspace via `context.md` §Workspace Resolution Chain, then decompose what waits for tasks (Step 2) |
| `{workspace}` | Matches a workspace name in `workspace.json` | **Scoped**: the same, of that workspace |
| `update` | Reserved keyword, unquoted and not a workspace name (also `{workspace} update`) | **Plan alias**: the plan's revalidation, `workflows/plan.md` (see Entry); it is a mode, not a directive, so no decomposition directive ever applies to it |
| `"decompose M3"` | Quoted text, or text that matches neither a workspace name nor `update` | **Guided**: interpret text as a decomposition directive (focus, instruction, filter) |
| `{workspace} "only tests"` | First token is a workspace + remaining is quoted text | **Scoped + Guided**: the directive applied within the workspace |

> **Workspace Fallback**: when no workspace is specified, resolve via Core Invariant 1 (Zero-Prompt chain) before applying the directive. The directive filters or guides decomposition but does not replace workspace resolution.
> **Disambiguation**: a single unquoted word that matches both a workspace name and a directive keyword → workspace takes priority. Force directive interpretation by quoting: `/magicspec task "{workspace}"`. The same quoting turns `update` into a directive: `/magicspec task "update"`.
> **Handoff Propagation**: when naming `/magicspec run` after decomposition, propagate the workspace context: `/magicspec run {workspace}`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5). A clause the pass sets aside as a project rule (`"remember that…"`, `"from now on…"`, `"project rule:"`) goes to the T4 Capture of Core Invariant 4, as before.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js resolve-workspace --command task [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace and print its `Narration:` line once.
   - **Checkpoints**: this run's record starts in the context load (`context.md` §Post-Resolution step 4) and each `Checkpoint:` line below is one `checkpoint --step` call. A run that ends on a HALT, a refusal or a cancelled form ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.
2. **Milestone Integrity**: account for every binding unit a selected milestone builds and every change it has before decomposing — read its entry in `plan.md` and the wiki, and open a unit only where a step needs it. Nothing a milestone builds is left without a task.
3. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
   - **Intent Preservation**: if `init.md` or `analyze.md` is sub-delegated during this workflow, memo the original user intent before delegating. After delegation resolves, resume explicitly: *"Resuming: '{original intent}'."* Intent MUST NOT be silently dropped across workflow boundaries.
4. **Logic Guards**:
   - **Auto-Decompose (C9 default)**: automatically generate and write the tasks without prompting. Narrate inline as the work happens — e.g., `[Auto-Tasks] M2: {N} tasks. (Adjust: /magicspec task "{adjustment}" | Revert: git restore .magicspec/{ws}/stack/{stack}/tasks/M2.md)`. No "Go" confirm; no menu — a declarative proposal surface (DA-9), never a question (e.g. an `AskUserQuestion` call).
   - **One Stage**: after writing the task files, end the invocation. The next stage is named, never started: `/magicspec run` while a task is ready, otherwise the command that resolves what holds it.
   - **Findings Go Back (PL-8)**: when decomposition finds that a milestone cannot be decomposed as planned — a component too large for one milestone, a dependency the plan does not state, an order the tasks contradict, a unit whose content leaves a task without a verifiable outcome — `task` changes nothing in the plan (PL-1). It decomposes what the finding does not touch, records the finding as `- Open: M{n} — {what must change}; /magicspec plan {workspace}` in `memory/state.md` (or `/magicspec spec {workspace}` when a unit must change) and ends with that command.
   - **T4 Capture**: a directive that contains a T4 trigger phrase (`"remember that..."`, `"from now on..."`, `"project rule:"`) is handed to the Operational Logic of `rule.md` before decomposition, so such a phrase is never silently dropped; the decomposition proceeds on the rest.
5. **Engine Integrity (C14)**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.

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
2. **Select**: every milestone that builds a placed change and has no task file — a change gets its tasks as soon as it has its milestone — every milestone whose Open line in `memory/state.md` ends with `/magicspec task {workspace}`, a replan having extended or revised it, whose missing tasks are added to its task file — and the next milestone: not done, its `Needs` done, without a task file, of the highest priority, ties to the order of `plan.md`. A directive may name another (`M3`). A backlog item is not decomposed. `Checkpoint: selected`.
3. **Split** before any task is written: a binding unit too large for one task, or needed only in part, keeps its address for the part built first, each other part takes a new address of its component, and its text, `Defines`, `Realizes` and `Accept` are divided between them.
4. **Decompose**: write each task file with the fields of the template — every binding unit the milestone builds is built by exactly one task; a task that builds a change lists it in `Context`; `Creates` names the task's tests; `Done when` states each observation with its expected result; a milestone observed by running the product has a task whose `Done when` runs that use. `@role:planner` reviews the tasks. `Checkpoint: written`, with the task file.
   - **Dependencies (`After`)**: a task is `After` another only when it needs what that one creates or changes — a file, an interface, a decision it records — or must run on its result. An order in the words of the request ("then", "also", "finally") is not one. Tasks that need nothing of each other are left unlinked, so Parallel mode takes them at once; two that change the same file are linked, since their order matters.
   - **Scenarios (SM-3)**: when the milestone adds or changes user-facing behaviour, the tasks that change it write or update its scenarios (`templates/simulation.md`, by `@role:simulator-tester`), each naming its `**Milestone:** M{n}`, with the scenario file named in the task's `Creates` and `Done when`.
   - **Interface tasks (UI-5, UI-6)**: for a task that builds or changes an interface a person sees and operates, `@role:ui-ux-designer` adds the design acceptance. A new screen or flow starts with a draft task the person can look at; the build continues without waiting for that look (DA-2). The `Done when` of every interface task names how the result is looked at: rendered where the session can (a screenshot, a driven browser, a captured terminal) and compared with the interface statements of its units, or, where it cannot render, reviewed against them.
   - **Game Tasks (conditional)**: for a task that builds or changes a game mechanic, `@role:game-developer` orders and checks it. The mechanic the player repeats most often is decomposed first, then each mechanic after the one it stands on, the riskiest of a layer first. A mechanic's first task builds it in a scene of its own that one command launches, with its parameters read from data; the game builds on it after. The `Done when` of a game task names what a machine checks — the rules, the states reached, a captured frame, a log free of errors and, for a game whose rules advance in discrete steps, the skilled, weak and idle scripted players — and lists what waits for a playtest, which is never marked passed and which no task waits for (DA-2). The task of the first playable slice gives it a goal, a way to win, a way to lose and a way to start again. A mechanic that runs in real time gets, with its scene, the way it is driven: held between the agent's looks and played through the input a device would give. The task that prepares a release checks that the release build holds no such driver.
   - **Trust Tasks (conditional)**: for a task that touches who may do what, input from outside, a secret or the data of persons, `@role:security-engineer` orders and checks it. The `Done when` names, for each control, the attempt that must be refused and is — another user's identifier with the first user's session, the oversized or malformed input, the expired or tampered token — and not a run that succeeds; a task that makes a measure that can lock the owner out or destroy data says how it is undone.
   - **Service Tasks (conditional)**: for a task that builds or changes a call others make, stored data or a call to another service, `@role:service-engineer` orders and checks it. A change of stored data is cut in the three moves and a migration is a task of its own that names its way back; the `Done when` names what is made to happen — the same request twice with the effect seen once, a dependency cut with the stated behaviour seen, the migration run on data — and a cost is reduced only by a task that holds its measure.
   - **AI Feature Tasks (conditional)**: for a task that calls a model or retrieves text for one, `@role:ai-engineer` orders and checks it. The evaluation set is a task of its own that comes before the prompt it judges; the `Done when` names the command that runs the whole set and the bar, and a change of the prompt, the model or a retrieval setting is one task that reruns the set and compares it case by case with the run before.
   - **Shape of the Work (conditional)**: `@role:planner` cuts work that has one of these shapes as its card's section of that name states. A change of structure that makes the next change easy is a task of its own, before it, with no change of behaviour. A change many places need is three moves — add the new form beside the old, move the users over in groups, remove the old when a search finds no user — and each move that builds part of a unit takes an address of its own (Step 3). A rewrite, a port or a replacement of behaviour that exists begins with the task that records that behaviour as checks (`@role:test-engineer`, *Protecting What Exists*), and its last task runs the same checks against the old and the new. A part that could overturn the plan is tried first, by a task that answers one question and leaves the answer as a `D{n}`, not its code.
   - **One-Way Steps (conditional)**: a step with no way back (`CONSTITUTION.md` §11) is a task of its own, after every task that can show it wrong; its `Goal` names what becomes permanent. Where a way back can be built — a backup restored once, a migration down, the rollback of a deploy — an earlier task builds it, and its `Done when` runs it on a disposable copy.
5. **Task Instruction Review**: after the decomposition, activate `@role:prompt-engineer` over the generated task goals and `Done when` lines — the instruction text `run.md` builders receive. Six-dimension review per the PQ-3 taxonomy. Verdict per PQ-6: FAIL → revise the tasks; PASS-WITH-REWRITES → apply rewrites inline; PASS → proceed.
6. **Pack**: run `node scripts/executor.js pack {task} --workspace={active-workspace}` for every task. A task whose computed units exceed the budget is split. A task whose pack holds an `- Open:` line is reported not ready, with the question.
7. **Check**: run `check-docs` again; only the open questions reported in Step 6 may remain.
8. **Handoff**: name `/magicspec run {workspace}` while a task is ready, otherwise `/magicspec spec {workspace}` for the open question.

## Finalization Protocol (Mandatory)

After all workflow steps and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=task --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with version bump + CHANGELOG entry) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script, after the step it summarizes and before the Completion Checklist. The demand is advice for whoever chooses the model: never a warning and never a condition of running.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Task Completion Checklist

```
Task Workflow Checklist — {operation}
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Gate: a finding of the plan or of a unit ended the run with the owning command named and nothing written
  ☐ Every binding unit of the milestone built by exactly one task; none from the backlog was decomposed
  ☐ Observations: every task's `Done when` states a concrete command or evidence with its expected result, its tests named in `Creates`
  ☐ Scenarios (SM-3): the tasks that change user-facing behaviour write or update its scenarios, the scenario file named in `Done when`
  ☐ Interface tasks (UI-5, UI-6): a new screen or flow starts with a draft task that waits for nothing; every interface task's `Done when` names how the result is looked at; the design acceptance comes from `@role:ui-ux-designer`
  ☐ Game Tasks: each mechanic starts in a scene of its own, the one the player repeats most often first; every game task's `Done when` keeps what a machine checks apart from what waits for a playtest, and no task waits for the playtest; the order and the checks come from `game-developer`
  ☐ Trust Tasks: each control of a task that touches who may do what, input from outside, a secret or the data of persons has, in the `Done when`, the attempt that must be refused; the order and the checks come from `security-engineer`
  ☐ Service Tasks: a change of stored data is a migration task that names its way back; a task that builds or changes a call others make or a call out names what is made to happen — the repeated request, the cut dependency, the migration on data; the order and the checks come from `service-engineer`
  ☐ AI Feature Tasks: the evaluation set of a task that calls a model is a task before the prompt it judges, and a change of what the model reads reruns the whole set; the order and the checks come from `ai-engineer`
  ☐ Shape of the Work: a preparing change stands alone before the one it prepares; a wide change is added, moved over and removed in tasks of their own; existing behaviour is recorded as checks before it is replaced
  ☐ One-Way Steps: a step with no way back is a task of its own that names what becomes permanent, after the tasks that can show it wrong; a way back that can be built is built and run before it
  ☐ Instruction Quality: tasks reviewed by `@role:prompt-engineer` (PQ-6 verdict recorded)
  ☐ Packs: every task packed; an oversized one split, one with an open question reported not ready
  ☐ Ownership: only task files and `memory/` were written, `plan.md` was not (PL-1)
  ☐ Findings Go Back: a finding became an `- Open:` line ending with the command that resolves it
  ☐ Engine Meta: C14 bump performed if files of this skill folder were modified
  ☐ One stage: the next command was named with its reasoning demand and not started; the request's own words did not ask for it
  ☐ Engineer Posture (C25): tasks auto-written and narrated; no "Go" prompts
  ☐ Decision Autonomy (C27): elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Execute tasks** → `/magicspec run`: name it, with the workspace, as the next step while a task is ready. It is named in the handoff line with its reasoning demand and not started here. Condition: `tasks_generated`.
- **Replan** → `/magicspec plan`: name it, with the workspace, when the plan has no milestone or a finding, or when decomposition found that the plan must change (PL-8). Condition: `plan_stale` or `finding`.
