---
description: Workflow for planning and replanning — which milestones build what, in what order, and what waits in the backlog.
---

# Plan Workflow

Writes and revalidates the plan of a workspace — `plan.md`: its milestones, their order and the `## Backlog` — from `templates/set/plan.md`, whose comments state the plan rules and are not copied into it. Input: the units of the document set. Decomposition into atomic tasks is `task.md`.

**Contents:**

- Entry
- Context Quality Guidance
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: Planning
- Finalization Protocol (Mandatory)
- Plan Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Create plan"*, *"Generate plan"*, *"Update plan"*, *"Replan"*, *"Revalidate the plan"*, *"Reorder milestones"*, *"Postpone a milestone"*, *"Move a milestone"*, *"Split a milestone"*.

**Trigger:** `/magicspec plan [arg]`. Arguments:

- *(empty)* — revalidate the whole plan for the resolved workspace against the current documents and rules
- `{workspace}` — the same, scoped to one workspace
- `"text"` — guided replanning: an order or membership directive ("postpone M4", "move the authentication milestone before the API", "split M2", "only the new changes")
- `{workspace} "text"` — scoped and guided
- `apply review [{id}] ["{choice}"]` — write the recommendations of a plan review that the person accepts (Review Application)

Examples: `/magicspec plan`, `/magicspec plan {workspace}`, `/magicspec plan "postpone M4"`, `/magicspec plan {workspace} "only the new changes"`, `/magicspec plan apply review R2`, `/magicspec plan apply review R2.1 "keep M3 first"`.

**Scope:**

- **Ownership**: this workflow owns the plan — the milestones, their order, what each closes, extends or revises, the backlog and its dispositions. It writes `plan.md`, the `Built by` of `changes.md`, the `From` of the rules and its Open lines in `memory/state.md`: never a task file, and never what a unit states.
- **Reads**: `product.md`, the components and their priorities, the changes, the rules, the plan with its backlog, the live lines of `memory/state.md` and the `Done` lines of the milestones at hand. Not a whole document unless a step needs it.
- **Review record**: `apply review {id}` also reads the record `.magicspec/{workspace}/reviews/R{n}.md` of a plan review and never rewrites it; the plan stays the only document of the plan written.
- **Complete for the next stage**: each milestone states what it closes, what it needs and how it is observed, and each backlog item why it waits — so `/magicspec task` decomposes a milestone without reading what this workflow read. A missing record of an earlier stage is reported as a finding and never guessed.
- **Pipeline**: `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`. One stage per invocation: this workflow ends by recording its result in the files and naming the next command with its reasoning demand; it never starts `/magicspec task` itself, unless the request's own words asked for the following stage too.
- **Finalization**: after the plan write, run `node scripts/executor.js finalize --workflow=plan --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/plan.md §Finalization Protocol`.

## Context Quality Guidance

Read economy is guidance, not a measurement: the agent has no reliable reading of its own context-window fill, so no tier or percentage is used here (see `context.md` §Context Budget Guard).

- Prefer the wiki and the live lines of `memory/state.md` before broad scans; read the units a step needs rather than whole documents.
- Once the context begins with a summary standing in for earlier turns, re-ground on the live lines of `memory/state.md` and the plan rather than on the summary (`context.md` §Post-Compaction Re-grounding).

## Argument Routing

Parse `[arg]` to determine the planning mode:

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Revalidation**: resolve the workspace via `context.md` §Workspace Resolution Chain, then re-evaluate the whole plan (Steps 1–6) |
| `{workspace}` | Matches a workspace name in `workspace.json` | **Scoped Revalidation**: the plan of that workspace |
| `"postpone M4"` | Quoted text, or text of several words that matches no workspace name | **Guided Replanning**: the text is an order or membership directive (focus, filter, instruction) |
| `{workspace} "only new changes"` | First token is a workspace, the rest is quoted text | **Scoped + Guided**: the directive applies within the workspace's scope |
| an Open line left by a later stage | An `- Open:` line of `memory/state.md` that ends with `/magicspec plan`, alone or followed by the name of the workspace | **Guided Replanning**: the line is the argument; the invocation names it |
| `apply review [{id}] ["{choice}"]` | The words `apply review`, then a record identifier (`R{n}` or `R{n}.{k}`) or none, then an optional quoted choice | **Review Application**: the recommendations the record holds are the changes this replan makes (Review Application) |

> **Workspace Fallback**: when no workspace is named, resolve via Core Invariant 1 before applying the directive. The plan is written for that one workspace. The directive filters or guides planning but does not replace workspace resolution.
> **Disambiguation**: a single unquoted word that matches both a workspace name and a directive keyword → workspace takes priority. Force directive interpretation by quoting: `/magicspec plan "{workspace}"`.
> **A directive about decomposition** ("decompose M2", "smaller tasks") is not this workflow's: name `/magicspec task` with it as the one next step and write nothing.
> **Handoff Propagation**: when naming `/magicspec task` after planning, propagate the workspace context: `/magicspec task {workspace}`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command plan [--workspace {name}] --text "{request}" --argument="{everything typed after the command}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value; `--argument` is left out when nothing was typed), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
   - **Checkpoints**: this run's record starts in the context load (`context.md` §Post-Resolution step 4) and each `Checkpoint:` line below is one `checkpoint --step` call. A run that ends on a HALT, a refusal or a cancelled form ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.
2. **Set Integrity**: account for every component, scope item, rule and placed change before planning — read `product.md` and `changes.md`, and open a unit only where a step needs it. Nothing is left unaccounted for.
3. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
   - **Intent Preservation**: if `init.md` or `analyze.md` is sub-delegated during this workflow, memo the original user intent before delegating. After delegation resolves, resume explicitly: *"Resuming: '{original intent}'."* Intent MUST NOT be silently dropped across workflow boundaries.
4. **Logic Guards**:
   - **No Orphans**: every component and scope item is closed by a milestone or waits in `## Backlog` with its reason.
   - **Auto-Plan**: automatically generate and write the plan without prompting. Narrate inline as the work happens — e.g., `[Auto-Plan] M3: {short list}. (Adjust: /magicspec plan "{adjustment}" | Revert: git restore .magicspec/{ws}/plan.md)`, with every file the write changed. No "Go" confirm; no menu — a declarative proposal surface, never a question (e.g. an `AskUserQuestion` call).
   - **One Stage**: after writing the plan, end the invocation. The next stage is named, never started (see Handoffs).
   - **T4 Capture**: a directive that contains a T4 trigger phrase (`"remember that..."`, `"from now on..."`, `"project rule:"`) is handed to the Operational Logic of `rule.md` before planning, so such a phrase is never silently dropped.
5. **Engine Integrity**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: Planning

```mermaid
graph TD
    A[Trigger: Plan / Replan] --> B[Pre-flight: the set is checked]
    B -->|a finding of a unit| X[Name /magicspec spec and stop]
    B --> C[Write or extend the milestones]
    C --> D[Planning Audit]
    D --> E[Check the set]
    E --> F[Graph refresh]
    F --> I[Finalize and name the next stage]
```

### Steps

1. **Pre-flight**: `node scripts/executor.js check-docs --workspace={active-workspace}`. This stage closes every finding in `plan.md` and those a missing milestone causes (a change without its milestone, a component or scope item no milestone covers, a rule without `From`); a stale unit no task builds and an asset no task creates are the task stage's; a unit's open question holds back the task that needs it, not the plan. Any other finding, or a set with no stack layer, ends the run with `/magicspec spec {workspace}` as the one next step and nothing written.
2. **First plan** (`plan.md` holds no milestone): write the milestones from the components, the scope items and their priorities, each with the fields of the template. `Needs` names only the milestones that justify it; a component is closed once; the first milestone is observed by running the product — its `Observed by` is a use of the product and its outcome that the session can run, never one that only a device, a real place or people show — and closes every component that use needs. Every rule of `rules.md` gains its `From`. A backlog with nothing waiting holds `- none`.
3. **Replan** (milestones exist): a done milestone (`- Done: M{n}` in `memory/state.md`) is never edited. Each `placed` change with no milestone under `Built by` gets one appended at the end — or one for each part that has to be handed out apart from the others — which `Closes`, `Extends` or `Revises` what the change affects, and names it under `Built by`; a new rule gains its `From`. A milestone not done whose task file is written and that this replan extends or revises gets the Open line `- Open: M{n} — {what the tasks now lack}; /magicspec task {workspace}` in `memory/state.md`, so the step that follows writes its missing tasks instead of observing it. A directive reorders or reprioritizes only milestones that are not done.
4. **Planning Audit**: activate `@role:planner` to review the draft before it is written. Audit for:
   - **Optimism Bias**: have the milestones been sized too small for the work their components hold?
   - **Hidden Dependencies**: are the milestones truly independent where the plan says so, or is there a shared resource or configuration bottleneck?
   - **Cascade Risk**: if a critical component fails in the first milestone, which milestones are instantly blocked?
   - **No Way Back**: which milestone makes something permanent — a release, a migration of live data, a public name (`CONSTITUTION.md` §11)? It comes after every milestone that can show the choice wrong.
   - **Plan check**: compare the draft with the plan of every other registered workspace, and with the plan itself and what is recorded as built, for an ordering conflict, a contradiction, a duplicate definition or an interaction gap (card step 6). An ordering conflict or a contradiction is resolved before the plan is written; work duplicated across workspaces is assigned to one of them and referenced from the other. A finding whose resolution needs a unit to change is not resolved here, because this workflow writes no unit → **HALT** once with the single recommendation. Report: *"Plan check: `{address-a}` ↔ `{address-b}` — {class}; resolving it changes a unit. Run `/magicspec spec`, then re-run `/magicspec plan`."* The check prints `[Coherence] {N} artifacts compared — {k} findings` and one line per finding.
   - `Checkpoint: audited` — with each finding the audit resolved as a decision.
5. **Check**: run `check-docs` again; only the findings the task stage closes and open questions may remain. `Checkpoint: written`, with the plan file. Then `node scripts/executor.js export-wiki`; on failure log `[Graph-Refresh] export-wiki failed: {err}. Wiki may be stale.` and continue.
6. **Handoff**: the step the finalization prints is the next step — `/magicspec task {workspace}` for a milestone without its tasks, `/magicspec run {workspace}` while a task is ready; name no other.

### Review Application (`apply review`)

`apply review [{id}] ["{choice}"]` writes the recommendations of a review of the plan that the person accepts. The record is `reviews/R{n}.md` (`review.md`, The Record); `{id}` is `R{n}` for all its recommendations or `R{n}.{k}` for one. Naming it is the acceptance: nothing is asked. An identifier is a name and runs no Input Pass; a quoted `{choice}` runs it and replaces the default of the taste call it answers, which is otherwise the default the record states.

- **No identifier**: the latest record of the workspace whose target is the plan; narrate `[DR] Applying {R{n}} — the latest review of the plan. (Override: /magicspec plan apply review {id})`. With no such record, say so in one line and write nothing.
- **Only the record of the plan**: the record of an idea or a unit is `/magicspec spec apply review {id}`'s and that of a diff is `/magicspec fix {id}`'s; name that command in one line and write nothing.
- **A guided replan**: the recommendations, read by their addresses, are the directive of Step 3, and Steps 1 to 6 run as written. A recommendation that reorders, reprioritizes, adds, splits or merges milestones or backlog items is applied to `plan.md`; one that would edit a milestone `- Done: M{n}` names is `not applied: M{n} is done`; the Planning Audit judges the result, and a recommendation whose application it finds to open a cycle, to break an order the dependencies rest on or to leave a component unplanned is `rejected by the audit`, with the finding, and is not applied.
- **Tested against the plan now**: before it is applied, a recommendation is read against the plan as it stands. One whose evidence no longer holds, or that names a milestone, a component or a backlog item the plan does not hold, is `stale`; one that conflicts with a recommendation applied before it is `superseded`; one whose change the plan already holds is `already applied` and changes nothing, so re-running the command is safe.
- **A recommendation that needs a unit to change** is not resolved here, because this workflow writes no unit → **HALT** once, before the plan is written, with the single recommendation, as the plan check does: *"Review `{id}` asks for a change to `{address}`. Run `/magicspec spec {workspace}`, then re-run `/magicspec plan apply review {id}`."* Every such recommendation is listed in that report.
- **What is written**: `plan.md` and the marks of Plan Write-back alone, with the reason each moved milestone or backlog item states naming the identifier; a taste call taken as its default is stated in that reason with the choice that overrides it. The record is read and never rewritten.

Report once after the write: `[Apply-Review] {id}: {a} applied, {s} stale, {u} superseded, {j} rejected by the audit`, with one line for each recommendation that was not applied and its reason. The handoff is the usual one: `/magicspec task {workspace}` when the plan changed anything the next milestone holds.

### Plan Write-back

- `plan.md` holds the milestones with the fields of `templates/set/plan.md` and the `## Backlog`, and no task: tasks are the task files of `task.md`.
- The marks beside it: the `Built by` of each change planned, the `From` of each rule, and the Open lines of Step 3.
- `Checkpoint: written` — the plan file.

## Finalization Protocol (Mandatory)

After all workflow steps and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=plan --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with the version bump) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script, after the step it summarizes and before the Completion Checklist. The demand is advice for whoever chooses the model: never a warning and never a condition of running.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Plan Completion Checklist

```
Plan Workflow Checklist — {operation}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Pre-flight: a finding of a unit ended the run with `/magicspec spec` named and nothing written
  ☐ Every component, scope item, rule and placed change is planned or waits in the backlog with its reason
  ☐ Done milestones untouched; a revised milestone whose tasks are written carries its Open line
  ☐ Planning Audit: the draft reviewed by `@role:planner` (Optimism, Dependencies, Risk, No Way Back)
  ☐ Plan check: draft compared with the other workspaces' plans; findings resolved before write-back or halted once with `/magicspec spec`; result line printed
  ☐ Apply Review: the record of the plan read and not rewritten; each recommendation tested against the plan now (`stale`, `superseded`, `already applied`) and judged by the Planning Audit before it was written; one that needs a unit change halted once with `/magicspec spec`; the report line printed
  ☐ Complete for the next stage: each milestone states what it closes, needs and how it is observed; each backlog item why it waits
  ☐ Ownership: `plan.md` and its marks were written; no task file and no unit text changed
  ☐ Graph: export-wiki run after the plan write (skip if no plan written)
  ☐ Engine Meta: `update-engine-meta` run if files of this skill folder were modified
  ☐ One stage: the next command was named with its reasoning demand and not started; the request's own words did not ask for it
  ☐ Engineer Posture: plan auto-written and narrated; no "Go" prompts
  ☐ Decision Autonomy: elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Decompose into tasks** → `/magicspec task`: name it, with the workspace, as the next step when the plan changed anything the next milestone holds. It is named in the handoff line with its reasoning demand and not started here. Condition: `plan_changed`.
- **Author what the plan cannot place** → `/magicspec spec`: surfaces only inside a HALT of Step 1, Step 4 (the plan check) or Review Application, with its one recommendation.
