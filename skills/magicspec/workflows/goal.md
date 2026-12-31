---
description: Workflow for goal mode — pursues a stated goal, a milestone, a range of milestones, the whole plan or a number of tasks through the pipeline without pausing between steps, queues what needs consent and stops on a closed list of conditions.
---

# Goal Workflow

Drives the pipeline toward a goal without the pauses between its stages. Every other command performs one stage and names the next; this one takes each computed next step itself — `spec`, `plan`, `task`, `run`, `simulate`, `fix` and, for a document, `docs` — until the goal's acceptance criteria hold or one of a closed list of stop conditions is reached. It removes the pause between one workflow's end and the next one's start, never a guard inside a workflow: every review, pre-flight check, containment rule and consent entry applies as it does outside this mode. The goal and its criteria are recorded in the workspace's live memory (`memory/goal.md`), so a new session continues the same goal.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: Pursuit
- Report
- Goal Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Work toward this goal"*, *"Keep going until it works"*, *"Do all of it without stopping"*, *"Pursue this goal"*, *"Run the milestone to the end"*, *"Do the next five tasks"*, *"Continue the goal"*, *"Goal"*.

**Trigger:** `/magicspec goal [scope]`. The scope is optional. Arguments:

- *(empty)* — continue the recorded goal while one of its criteria is not met; otherwise build the next milestone (Step 1), asking nothing but the one stage question of a plan with every milestone done; on a project with nothing written yet, ask once what to build
- `"{statement}"` — a goal in words
- `M{n}` — that milestone of the plan, built and recorded done
- `M{n}..M{m}` — those milestones, in the order of the plan
- `plan` — every milestone of the plan not done, in order
- `{N} tasks` — a bound on the work: follow the plan from its next ready task and stop after that many tasks are done
- `"{statement}" {N} tasks` or `M{n} {N} tasks` — a goal or a milestone, bounded by a task count; a range and `plan` take the count the same way
- `{workspace} …` — any of the above in a specific workspace

Examples: `/magicspec goal "the import works end to end for all three file formats"`, `/magicspec goal M3`, `/magicspec goal M3..M5`, `/magicspec goal plan`, `/magicspec goal 5 tasks`, `/magicspec goal M3 5 tasks`, `/magicspec goal`.

**Scope:**

- **Ownership**: this workflow writes the goal record `memory/goal.md` and nothing else of its own. Every other file is written by the step it runs, under that step's rules.
- **Reads**: the live lines of `memory/state.md`, `memory/goal.md`, `product.md`, `plan.md`, `changes.md` and the task files, the findings of simulation runs, and the body of each step it is about to run.
- **Inside the session**: the mode schedules nothing outside the host's session. A host that ends the turn on its own — a limit or an error — ends the iteration, and the next session continues from the recorded goal. The mode itself never ends a turn before it stops.
- **Commits only when the goal says so**: changes stay uncommitted and reviewable unless the goal's statement, or the person's words with it, ask for commits (*"commit each repair"*, *"commit each task"*, *"commit per milestone"*). Then the mode carries what those words name — each repair, each task or each milestone; where they name none, each repair and each milestone — as the commit stage of `workflows/ship.md` does, with its tests and its secret scan, and nothing more: no push, no pull request, no merge, no release and no revert. Without that request the report lists a commit suggestion per milestone as text, never as an action.
- **Documents go to `docs`**: a document a criterion names, and a breaking change that has no migration guide, are written by `workflows/docs.md` as a step of the pursuit (Step 4), never by this workflow itself.
- **Finalization**: this workflow does not finalize as itself. Each step finalizes as its own workflow (`finalize --workflow={step}`), as it does outside this mode.

## Argument Routing

Read the argument into a scope before anything is written. The tokens `M{n}`, `M{n}..M{m}`, `plan` and `{N} tasks` (also `{N} task`) are names and counts, not prose.

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Continue, else the next milestone**: the recorded goal while one of its criteria is not met; with none, or with a finished one, the next milestone as a milestone goal, one `[DR]` line naming it (Step 1). Nothing is asked, with two exceptions: a project with nothing written yet — no unit and no plan — where the argument form of `workflows/help.md` Step 4 asks once what to build (E7), and the answer runs as a statement; and a plan whose milestones are all done while its chain of remaining work is not empty, where the one stage question is asked (Step 1) |
| `M{n}` | The token matches `M` and a number | **Milestone**: the goal is that milestone done. A milestone the plan does not hold is answered with one line listing the milestones, and nothing runs |
| `M{n}..M{m}` | The token matches `M`, a number, `..`, `M` and a number | **Range**: the goal is every milestone of the range done, in the plan's order, one criterion. A range that ends before it starts, or names a milestone the plan does not hold, is answered like a missing milestone: one line listing the milestones, and nothing runs |
| `plan` | The single word `plan` | **Plan**: every milestone of the plan not done, read when the goal is recorded. With none one line says so and nothing runs |
| `{N} tasks` | A number and the unit `task` or `tasks` | **Count**: a bound on the work, not a goal; the mode stops at a task boundary after N tasks are done, never in the middle of one |
| `M{n} {N} tasks` | A milestone and a count | **Milestone, bounded**: the milestone, stopping at its end or at the count, whichever comes first (a range and `plan` are bounded the same way) |
| `"{statement}"` | Quoted text, or text of several words that is none of the above and names no workspace | **Statement**: a goal in words |
| `"{statement}" {N} tasks` | A statement and a count | **Statement, bounded**: the count bounds that goal, as a bound the goal states does |
| `{workspace} …` | First token is a workspace | **Scoped**: the same, in that workspace |

> **A number with no unit** inside a phrase or in quotes, or a phrase of several words that is none of these forms, is read as a goal statement; a number alone and unquoted stops as an unknown word (`context.md` §Workspace Resolution Chain).
> **From the router**: text that names no command and says what the product should do arrives here as a statement (`SKILL.md`, Dispatch step 3), and the line is `[DR] Routed to goal — {what it builds}, specified and built without stopping. (Override: /magicspec spec "{text}")`; the override writes the specification only.
> **A recorded goal and a new scope**: a new scope given while a goal is recorded replaces it, narrated as one `[DR]` line naming the replaced goal (`[DR] Replacing the recorded goal "{old}" ({n} criteria not met) — a goal is started by stating it. (Override: /magicspec goal "{old}")`); the work already done stays in the documents, the plan and the task files. A finished goal (every criterion `met`) that is still recorded is replaced without a line, by the default or by any new scope: nothing in it was left unmet.
> **Disambiguation**: a single unquoted word that matches a workspace name → workspace takes priority (the word `plan` included: `goal {workspace} plan` names both); force a statement by quoting it.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass (`roles/prompt-engineer/input-pass.md`, without the card of the role) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked. A goal statement runs the pass, which feeds the intake (Step 2), the one place where a finding may be asked; a milestone and a count are names and run none, and so do a range, `plan` and the empty argument.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command goal [--workspace {name}] --text "{request}" --argument="{everything typed after the command}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value; `--argument` is left out when nothing was typed), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain). A bare `goal` whose resolved workspace records no unfinished goal looks at the others before any default applies: `node scripts/executor.js resume-state --all --json` lists the workspaces with a recorded goal, and exactly one with a criterion not `met` is the active workspace (`[DR] Continuing the goal of {name} — the only one recorded. (Override: /magicspec goal {other} …)`).
   - **Checkpoints**: this run's record starts in the context load (`context.md` §Post-Resolution step 4) and each `Checkpoint:` line below is one `checkpoint --step` call. Every step this mode runs starts with `--nested`, so its checkpoints land in this record, and `goal` clears the record with its report. A run that ends on a HALT, a refusal or a cancelled form ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.
2. **Rules First**: read `rules.md` of the workspace, its `stack/{stack}/rules.md` and the live lines of `memory/state.md` before anything else; The `Open` lines of `memory/state.md` are acknowledged as in `run.md`.
3. **Auto-Init**: if `.magicspec/` or system files are missing, silently execute `references/init.md` (do not prompt the user).
4. **Logic Guards**:
   - **One intake, then no questions**: a goal statement passes the Input Pass and the idea intake gate once, at the start (Step 2); questions are allowed there and only there. A milestone, a range, `plan`, a count or no argument has no intake and asks nothing — but for the argument form of an empty argument on a project with nothing written yet (Argument Routing) and for the one stage question of a plan whose milestones are all done while the chain of remaining work is not empty (Step 1). After the intake the mode asks only the consent questions of its stop (the Report), and only when it stops.
   - **Consent is queued, never assumed**: an action that needs consent (E1 a destructive or irreversible action, E2 an external release artifact) is neither performed nor silently skipped. It is queued with its reason in the goal record, the work that depends on it is recorded `- Open: {task} — waiting for consent: {action}` in `memory/state.md`, and the iteration continues with work that does not depend on it.
   - **No guard is relaxed**: every review gate (`spec-critic`, `planner`, `prompt-engineer`, `code-reviewer`, `test-engineer`), every Pre-flight check, every HALT and every containment rule of a step runs as it does outside this mode. The mode adds nothing but the removal of the pause.
   - **The files carry the state**: each step ends at its own stage boundary and leaves the records the next one reads. The next step is computed from the files after each one, never from what was in mind when the previous step began. A goal interrupted at any boundary resumes from the files.
   - **The step is its body**: to run a step, read `workflows/{step}.md` in full and follow it with the argument the iteration gives it. This workflow re-implements no step, so a change to a body reaches goal mode with no edit here.
   - **Commit and documents are the goal's words, not the mode's habit**: work is committed only when the goal says so (Scope), through `workflows/ship.md` §commit and never around its checks; a document is written only by `docs`.
   - **Closed stop conditions**: the mode stops on exactly one of the six conditions of Step 6 and on nothing else.
   - **The mode does not stop itself**: while no stop condition holds, a turn is never ended with a message that starts no next action (a command, an edit or a check) — such a message is a stop on no condition of Step 6, without the report. Four ends read as reports and are never taken: a summary of a step that closes by announcing the next step instead of taking it; an offer to continue unless the person would rather not; a list of decisions for the person when none of them blocks the remaining work (an elective one is decided and narrated as a `[DR]`, one that needs consent is queued); a pause because the turn has been long or a milestone is done. A progress note goes in the same message as the next action. The mode ends a turn for two things only: a round of the intake survey at the start, and the report of Step 6 with its queued consents. The person's interruption is the stop of Step 6 condition 6.
   - **A premise only the requester can confirm is decided, never asked**: after the intake only the queued consents are asked, and only when the mode stops. A fork the evidence does not settle — a clarification the work would profit from included — is decided by the Consequence Forecast (DA-10) and narrated as a `[DR]`; its premise is written where the work lands as an `- Assumption:` line, as outside this mode, and recorded in the goal record with its override (Step 5). The work does not wait for an answer: waiting is a stall, and the one case a wrong guess cannot be taken back is already a consent, queued while the work that does not depend on it goes on.
   - **Containment**: the goal record is an SDD artifact; nothing written into the product's tree names it, a criterion, a task or a unit (`CONSTITUTION.md` §6).
5. **Engine Integrity**: if this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: Pursuit

```mermaid
graph TD
    A[Trigger: goal] --> B[1 Establish the goal]
    B --> C[2 Intake: statement only]
    C --> D[3 Record criteria]
    D --> E[4 Choose the next step]
    E --> F{Needs consent?}
    F -->|yes| G[Queue it; take work that does not depend on it]
    F -->|no| H[5 Run the step and finalize]
    G --> E
    H --> I[Re-check criteria, count progress, record]
    I --> J{6 Stop condition?}
    J -->|no| E
    J -->|yes| K[Report; ask the queued consents]
```

### Steps

1. **Establish the goal**: read `memory/goal.md` (the record of the one writer, absent when there is no goal) and the live lines of `memory/state.md`. A goal with a criterion not `met` (one with no criteria yet counts as not met) and an empty argument **continue**: report it in one line (`Continuing: goal {scope} — {met} met, {open} open, {blocked} blocked`), re-check its criteria (Step 5) and go to Step 4; a goal that stopped for no progress is continued with `withoutProgress` set back to 0, a new attempt. A finished goal that is still recorded is replaced by the new one with no line. Then run the pre-flight once: `node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`. `ENGINE_INTEGRITY` → the Scope Filter (`init.md §1`): in scope → stop on the integrity condition (Step 6); out of scope → proceed silently; a `DOC_SET` finding belongs to the step that owns it and does not stop the mode. The scope: `M{n}` — that milestone built and recorded done; `M{n}..M{m}` — those milestones, in the order of `plan.md`; `plan` — every milestone of `plan.md` not done; `{N} tasks` and a statement as written above. A milestone is done when `memory/state.md` holds its `- Done: M{n}` line. A milestone the plan lacks and an inverted range are answered with one line listing the milestones, and nothing runs. With no argument and no unfinished goal recorded, take the milestone of the task on the `- Now:` line, else the first milestone of `plan.md` not done, and narrate `[DR] Taking M{n} — the next milestone; no unfinished goal is recorded. (Override: /magicspec goal plan)`; with no milestone written or every one done, read **the remaining chain**: the work the set still names beyond its milestones, in the order Step 4 takes it — (a) the changes of `changes.md` that are `open` or `placed` and the entries of the `## Backlog` of `plan.md`, which `spec`, `plan`, `task` and `run` carry out; (b) the derived state that `sync --dry-run` reports out of line, which `sync` brings back; (c) the scenarios of `simulations/` whose `Last run` is `never` or holds a failed step, which `simulate` runs. With no unit written yet in `product.md` or `spec/`, the argument form of `workflows/help.md` Step 4 asks once what to build (E7), and the answer runs as a statement. With the chain empty otherwise, one line says what the set waits for, as `workflows/status.md` computes it, and nothing is recorded. With work in the chain the mode goes on as a goal in words, and its one intake is **the stage question**, asked once, now, at the start: one question, at most three fixed options, each a stage that ends the goal — the stages are the groups (a) to (c) in that order, each option holds the ones before it, the whole chain comes first and is marked as the default by the Consequence Forecast — and free text always accepted. Where no question can be asked, or the answer is left to the engine, the whole chain is taken and narrated `[DR] Taking the whole remaining chain — the set names work beyond its milestones. (Override: /magicspec goal "{statement}")`, recorded as a premise of the goal record. The statement is `work through the remaining chain up to {stage}` and its criteria are one per item up to that stage, each checked by the state that closes it: a change `built`, a Backlog entry placed in a milestone that holds its `- Done:` line, derived state in line, a scenario run with no failed step.
2. **Intake** (a statement only): run the intake of `workflows/spec.md` on the statement as the idea — the Input Pass, then the Idea Intake Gate (comprehension, sufficiency, the survey and its convergence rules) — once. This is the one place the mode may ask; whatever the survey leaves open or delegated is answered by the Consequence Forecast and recorded as an `- Assumption:` line of the unit it shapes. The result is an intent statement. A milestone or a count skips this step.
3. **Record the criteria**: from the intent statement, write the acceptance criteria — each verifiable by a named check: a command, a test, a simulation scenario, or a unit statement whose task is done. A criterion with no possible check is rewritten until it has one, or recorded as a premise the report names. A milestone goal holds the one criterion `M{n} is done`, and a range or `plan` the one criterion `M{n}..M{m} are done`, each checked by the `- Done:` lines of `memory/state.md`; the set of milestones is fixed when the goal is recorded: one a replan adds later is outside it. A count has no criteria of its own: the goal it bounds does, and a count alone records the criterion `{N} tasks are done`. Write the record through the one writer, from a temporary file outside the project's tree (the host's scratch area or the system temporary directory), and delete the file after the call:

   ```bash
   node scripts/executor.js update-state --workspace={active-workspace} --goal-file {path-to-the-json}
   ```

   The file holds one JSON object: `statement`, `phase` (the milestone number), `phaseTo` (the last milestone of a range, not below `phase`), `taskLimit`, `bound`, `withoutProgress`, `tasksDone`, `iterations`, `phasesDone`, `started`, `criteria` (`{state: open|met|blocked, text, check}`), `consents` (`{action, reason}`), `premises` (`{premise, override}`, oldest first) and `premisesDropped` (a count), each field optional but one of `statement`, `phase` and `taskLimit`. A refusal (an unknown field, a record over its bound) is a **HALT** of the mode with the writer's one line; nothing is written. The engine writes `memory/goal.md` and nobody edits it by hand. The same call with `--goal-clear` in place of `--goal-file` removes it; no step of the pursuit clears a goal on its own, and a new goal replaces the recorded one.
4. **Choose the next step** from the files, the first row that holds:

   | State read from the files | Step |
   | --- | --- |
   | A criterion of a statement that no unit of the set states | `spec`: the first run with the intent statement and every such criterion, a later run with one (the intake is done; the survey does not run again) |
   | A failed or inconclusive scenario step whose repair is built — a change names it under `Source` and reads `built` — while that `Last run` is still the scenario's last | `simulate` for that area |
   | An open finding: a failed or inconclusive step that no change names, or a failing check of a criterion | `fix` with that finding |
   | A criterion that names a document — a page, a guide, release notes or a diagram — that does not exist or no longer matches what was built, and the work it describes is built | `docs` for that document: `write`, `diagram` or `notes` with it |
   | The set waits for a stage: the command the last finalization named, in a new session the one `workflows/status.md` computes | `plan`, `task` or `run`; `run` takes the next ready task of the goal's first milestone not done; a Backlog entry that a criterion names is taken by `plan` |
   | Derived state that `sync --dry-run` reports out of line and a criterion names | `sync` for that area |
   | Scenarios verify an open criterion and none has run since the behaviour last changed | `simulate` for that area |
   | A change built that breaks what a person relies on — a command, an option, an interface, a format or a default removed or changed — and no migration guide covers it | `docs migration {from} {to}`, the two versions the change lies between |
   | None of the above | no step runs: the iteration is the re-check of Step 5 alone, and it counts as without progress when nothing changes |

   A task limit makes `run` build one task (`/magicspec run {workspace} "M{n}.T{k}"`) and end after it, without continuing to the next ready one. A step the recorded state names that is not `spec`, `plan`, `task`, `run`, `simulate`, `fix` or `docs`, or none, is not run. Before running the step, find the consent it would need: a step whose next action is itself consent-gated is queued (Core Invariant 4) and the next row is taken instead.
5. **Run the step**: first keep the recorded states the progress is measured by, `node scripts/executor.js goal-tick --before --workspace={active-workspace}` (before the re-check alone when no step runs). Then read `workflows/{step}.md` in full and follow it, with its own pre-flight, gates and finalization (`finalize --workflow={step}`), displaying its finalization output verbatim as that body says. Where the body would ask a consent question, queue it instead (Core Invariant 4). The finalization output ends with its handoff line, whose last line names the next command; in this mode that line is the input of the next iteration, not the end of the turn, and the re-check below follows in the same turn. Then:
   - **Re-check the criteria**: run each criterion's named check; set its state `met`, `open` or `blocked` (waiting for consent, or for a decision the mode may not make).
   - **Premises**: each premise the iteration accepted — one a `[DR]` rests on, written on the unit it concerns as `workflows/spec.md` §A Later Input states — is appended to `premises` with its override, oldest first; the writer drops the oldest when the record is full and counts them in `premisesDropped`, and the write is never refused for them.
   - **Record** the new goal, with the states of its criteria and the premises, through the writer (Step 3's command), its counters as recorded.
   - **Count progress**: an iteration makes progress when it changes a recorded state — a criterion's state, a `- Done:` line, a change's status, the milestones of `plan.md` or their order, a finding closed, derived state brought in line, a scenario run. Repeating a step on unchanged input with an unchanged outcome is no progress. The body compares nothing by hand and judges only the criteria: `node scripts/executor.js goal-tick --workspace={active-workspace}` compares the states kept before the step with those now, writes the counters — `withoutProgress` (reset to 0 on progress, else +1), `iterations` (+1), `tasksDone` (the tasks that gained a `- Done:` line in this step) and `phasesDone` (the milestones that did) — through the same writer, and prints `continue` or `stop: {condition}` as its last line.
   - **The commit the goal asked for**: when the goal says to commit, what its words name (Scope) — a `fix` repair that a task built, a task or a milestone that is done — is carried by the commit stage of `workflows/ship.md` in the same iteration, before the next step is chosen; a commit the stage refuses — a failing test, a secret — is the finding the next iteration takes, as `fix` does.
   - `Checkpoint: {command}` — one per step run, named by the command it ran.
6. **Stop condition** — the mode stops on exactly one of these, checked in this order after each iteration and once before the first (a goal already done, a bound already reached):
   1. **Done**: every criterion is `met`.
   2. **Consent queued**: Step 4 finds no step that does not depend on a queued consent, and consents are queued (Core Invariant 4).
   3. **No progress**: three consecutive iterations without progress (`withoutProgress` reached 3), or the number the goal states ("give up after 5 rounds without progress").
   4. **Integrity halt**: an objective integrity HALT — checksums, drift, parity — in the pre-flight or in a step's.
   5. **A bound the goal states**: `iterations`, `phasesDone` or elapsed time since `started` reached the `bound`; a task limit reached by `tasksDone`, at a task boundary.
   6. **Interrupted**: the user interrupts. The mode stops at the next step boundary and records the state; nothing is abandoned mid-step.

   The last line of `goal-tick` decides the conditions a record decides — `stop: done` is 1, `stop: no progress` is 3, `stop: bound reached` is 5 for a count of iterations, milestones or tasks; the body checks 2, 4 and 6 and an elapsed time stated as the bound.

   None holds → go to Step 4. One holds → the Report.

## Report

When the mode stops, print one report in this layout, then the queued consents are asked (below). Then end the record: `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.

```plaintext
Goal: {scope}
Stopped: {done | consent queued | no progress | integrity halt | bound reached | interrupted}
Criteria:
  [met]     {criterion} — {evidence}
  [open]    {criterion} — {what is missing}
  [blocked] {criterion} — {queued consent or blocker}
Work: M{n}: {summary} — commit suggestion: {message}
Queued consents: {n}
Assumptions: {n}
  {premise} — Override: {command}
Next: {one command}
```

`{scope}` is spelled as the commands spell it, a milestone as `M{n}` or `M{n}..M{m}`. When the goal asked for commits the `Work:` line ends with the commits made in place of the suggestion. `{evidence}` is the check that passed, in the Evidence Capsule shape (`context.md §Read Hygiene`): the command, its outcome and at most three findings. One `Work:` line per milestone the mode worked on, with a commit suggestion in the imperative, English, as text only. The `Next:` line is the handoff line `Next: /magicspec {command} {argument} — {demand} reasoning`, printed once: `/magicspec goal` with the demand `per step` when only a bound, an interruption or the queued consents stopped the mode (the goal continues); the step the pipeline state computes when the goal is done, and with nothing pending `Next: none — nothing pending`; for a stop by no progress or an integrity halt, the one command the last HALT or finalization named.

`Assumptions: {n}` and the premise lines under it are printed only when the pursuit accepted a premise: each line is one premise of the goal record with the command that overrides it (an amendment of the unit that holds it), and when the record dropped older ones the line reads `Assumptions: {n} ({d} older ones not kept)`.

**Queued consents** are asked after the report, only now: one question at a time, in queue order, each a consent question of E1 or E2 — one question, at most three fixed options, the forecast's winner marked as the default. A yes is carried out as that one action and nothing else; a no or a skip drops it. Each answered consent is removed from the record through the writer. The report stands whatever the answers; a yes that unblocks work makes `/magicspec goal` the next step.

## Goal Completion Checklist

```
Goal Workflow Checklist — {operation}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Scope read: a milestone the plan lacks, or a range that is inverted or names one, answered with one line listing the milestones and nothing run; a number with no unit read as a statement; a new scope over a recorded goal narrated as one `[DR]`, and over a finished one with no line; the empty argument took the recorded unfinished goal or the next milestone (one `[DR]` line); with every milestone done it read the remaining chain and, with work in it, asked the one stage question — it never ended on one line while the chain was not empty
  ☐ Intake: a statement passed the Input Pass and the Idea Intake Gate once, at the start, and the first `spec` run took the whole intent with every uncovered criterion; a milestone, a range, `plan`, a count or the empty argument asked nothing but for what to build on a project with nothing written yet and the one stage question of a finished plan with work left in its chain
  ☐ Criteria: each verifiable by a named check, or recorded as a premise; the goal record written through `update-state` only, after every iteration, and the temporary file deleted
  ☐ Every step was its own body read in full, with its gates, its pre-flight and its own finalization; the next step was computed from the files after each one
  ☐ Consent: no E1 or E2 action performed or silently skipped; each queued with its reason, its dependent work an `- Open:` line, asked one at a time only after the report
  ☐ No guard relaxed: no review gate, pre-flight check, HALT or containment rule skipped in goal mode
  ☐ Progress counted by `goal-tick` (`--before` ahead of each step, the tick after the record), never by hand; a stop on exactly one of the six conditions
  ☐ No self-made stop: no turn ended before a stop condition held — no summary announcing the next step, no offer to continue, no list of non-blocking decisions, no pause for a long turn; a step's finalization output was followed by the re-check in the same turn
  ☐ Premises: a fork the evidence did not settle was decided and narrated as a `[DR]`, its premise written where the work lands, recorded in the goal record and listed under `Assumptions` in the report; nothing but the queued consents was asked after the intake
  ☐ A task limit: `run` one task at a time, the mode stopped at a task boundary, never in the middle of one
  ☐ One report in the layout above, once; commit suggestions as text only unless the goal asked for commits, in which case what its words name was committed by the commit stage of `ship` with its checks and nothing was pushed, merged, released or reverted; the handoff line printed once
  ☐ Documents: a document a criterion names and a breaking change with no migration guide were handed to `docs` as steps of the pursuit; this workflow wrote none
  ☐ Engine Meta: `update-engine-meta` run if files of this skill folder were modified
  ☐ Engineer Posture: every step executed and narrated; no "Go" prompts
  ☐ Decision Autonomy: elective forks resolved as [DR] one-liners; questions only for the intake survey (E6), the command intake (E7) or the stage question at the start and the queued consents (E1, E2) at the stop
```

## Handoffs

Where this workflow may hand over, and when:

- **Continue the goal** → `/magicspec goal`: name it, with its demand `per step`, when a bound, an interruption or the queued consents stopped the mode and criteria are not met. Condition: `goal_open`.
- **Revalidate the plan** → `/magicspec plan`: name it, with the workspace, when the last step ended on a plan finding or an `- Open:` line that ends with `/magicspec plan`, alone or followed by the name of the workspace. Condition: `plan_stale`.
- **Repair what failed** → `/magicspec fix`: name it, with the workspace, when a stop by no progress leaves an open finding. Condition: `findings`.
- **Write a document** → `/magicspec docs`: a document a criterion names, or a migration guide for a breaking change, is a step of the pursuit; outside the mode name it with the document. Condition: `document_named`.
- **Carry the work out** → `/magicspec ship`: the goal did not ask for commits and the work is in the working tree; name the commit stage. Condition: `uncommitted_work`.
- **Done** → name the command the pipeline state computes (the last finalization prints it).
