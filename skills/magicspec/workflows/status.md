---
description: Read-only resume briefing — where the project stands and the one command to run next — and a retrospective over a range, written only when the person asks to save it.
---

# Status Workflow

Read-only resume briefing for returning users. Composes current position, progress, blockers, recent decisions, engine state, and exactly one recommended next command — or, when nothing is pending, a statement of that — all from existing artifacts.

> **Scope**: presentation only. No file writes, no version bumps, no finalization, no delegation to other workflows. The one write is a retrospective the person asked to save (Retrospective).

**Contents:**

- Entry
- Core Invariants (Mandatory)
- Steps
- Retrospective
- Status Completion Checklist
- Handoffs

## Entry

Read-only resume briefing: where the project stands, what was last done and decided, what blocks progress, and the one command to run next. Composed from the document set and its live memory (`memory/state.md`) — performs zero writes. The retrospective form looks back over a range instead of forward, and writes only when the person says `save`.

**Triggers:** `/magicspec status [arg]`, *"Where am I"*, *"What's next"*, *"Project status"*, *"Resume briefing"*.

**Trigger:** `/magicspec status [arg]`. Arguments:

- *(empty)* — briefing for the resolved workspace
- `{workspace}` — briefing for a specific workspace
- `retro [{range}] [save]` — a retrospective over a range, rendered in the chat; `save` also writes it (Retrospective)

Examples: `/magicspec status`, `/magicspec status {workspace}`, `/magicspec status retro`, `/magicspec status retro 30d`, `/magicspec status retro 2026-11-01..2026-11-30 save`.

1. **Load**: resolve the workspace and read its set and live memory (Step 1 below).
2. **Brief**: render the seven-section briefing (Header → Position → Progress → Blockers → Decisions → Engine → Next).
3. **Recommend**: end with exactly one next command (Decision Record format) — never a question.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked.

## Core Invariants (Mandatory)

1. **Read-Only**: this workflow performs ZERO writes — no `memory/state.md` update, no finalize call, no version bump, no graph refresh. About to write a file? **STOP** — that is a defect, not a feature. The single exception is the retrospective of `retro … save`, written because the person asked and nothing else (Retrospective); the briefing never writes. (A script this briefing calls — `resume-state` — may record a non-fatal finding to the runtime diagnostics sink under `.magicspec/.cache/`; the sink is not an artifact and that is not a write in this sense.)
2. **Context (Zero-Prompt)**: apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command status [--workspace {name}] --text "{request}"` (it writes nothing; `--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
3. **One Next Step (DA-6)**: the briefing ends with exactly one recommended command, narrated as a Decision Record — never a question, never an option menu. When the recorded `Next` line states that nothing is pending, or is a note that names no command, it ends with that statement or note and no command; the briefing never invents one.
4. **Informational Drift**: engine-version drift is reported as a briefing line; never prompt, never auto-run another workflow. Status is exempt from the upgrade-detection prompt (same exemption class as analyze).
5. **Graceful Degradation**: each briefing section degrades independently — an unreadable source yields `{section}: unavailable ({reason})`, never a crash of the whole briefing.

## Steps

### 1. Resolve & Load

1. Resolve the workspace with `context-load` (Core Invariant 2; a `{workspace}` argument wins).
2. Run `node scripts/executor.js status-brief --workspace={active-workspace}` once. It reads `memory/state.md` (the primary source), `memory/goal.md`, `plan.md`, `memory/decisions.md`, the `engineVersion` key of `.magicspec/workspace.json` (`CONSTITUTION.md` §1 names the place it is read from) and `.version`, runs the checker and the resume inspection, and prints the seven sections of Step 2 in their order, each line already rendered; it writes nothing into the project, so the briefing stays read-only. Relay its lines as printed: the body computes no section the script printed, and a line `{section}: unavailable ({reason})` is relayed as it stands (Core Invariant 5).
3. `memory/state.md` missing → brief the documents of the set that exist, then the Next of Step 2 item 7, no task counting as done; the workflow creates no file.

### 2. Render Briefing (fixed order)

The sections `status-brief` prints, in its order; what each holds:

1. **Header** — the workspace.
2. **Position** — the `Now` and `Next` lines, the `Now` line first, a line the live state does not hold printed as `none`, and the resume line. When `memory/goal.md` records a goal, one more line follows: `Goal: {scope} — {met} met, {open} open, {blocked} blocked`, with `, {k} consent(s) queued` appended when consents wait, or `Goal: {scope} — done` when every criterion is `met`. The scope is spelled as the commands spell it (`"{statement}"`, `M{n}`, `M{n}..M{m}`, `5 tasks`). The briefing shows what the record holds and re-checks nothing; with no recorded goal there is no line.
3. **Progress** — the milestones of `plan.md` that have a `- Done:` line, of all of them.
4. **Blockers** — the `Open` lines, then the checker's findings, each with the command whose stage owns it: `plan` for `plan.md` and what a missing milestone causes, `task` for a task file and what a missing task causes, `spec` for the rest, an open question included.
5. **Recent Decisions** — the last three of `memory/decisions.md`.
6. **Engine line** — compare `.version` against the `engineVersion` snapshot in `.magicspec/workspace.json`:
   - Match → `Engine: {version} (in sync)`
   - Differ or unknown → `Engine: {local} (snapshot {snap} — drift; /magicspec analyze revalidates)`
   - No snapshot recorded yet → `Engine: {local} (no snapshot yet; the first /magicspec analyze records it)`
7. **Next** — `/magicspec goal` while a recorded goal has a criterion not `met` (a goal with no criteria yet counts as not met). A goal whose criteria are all `met` is done and is passed over. Otherwise the `Next` line of `memory/state.md` when it holds a note in the owner's words that names no task and does not say `none` — rendered `Next: {the text, verbatim}` with no command of the briefing's own; otherwise the first row that holds. A task is ready when it is not done, every task in its `After` is done and no `Open` line of it ends with a command.

   | State of the set | Next |
   | --- | --- |
   | No `product.md` | `/magicspec spec {workspace}` |
   | No milestone, and no stack layer | `/magicspec spec {workspace}`, which decides and writes the stack layer |
   | No milestone | `/magicspec plan {workspace}` |
   | A placed change, other than a clarification, with no milestone under `Built by` | `/magicspec plan {workspace}` |
   | A milestone of such a change is not done and has no task file | `/magicspec task {workspace}` |
   | A task is ready | `/magicspec run {workspace}` |
   | An `Open` line of a task or a milestone not done ends with a command | that command; of several lines of one task, the one that names another command than `run` |
   | A milestone not done whose `Needs` are done has no task file | `/magicspec task {workspace}` |
   | A milestone is not done | `/magicspec run {workspace}` |
   | Every milestone is done, and a scenario step that failed was not run again since its repair was built | `/magicspec simulate {workspace}` |
   | Every milestone is done | none: nothing pending |

   `status-brief` prints this step as its `Next:` line by the rule finalization applies to the same state, so the briefing and the step a stage ends with never disagree; the table states that rule, for the bodies that cite it, and the body applies none of it by hand.

   Format: `[DR] Next: {command} — {criterion}. (Override: any /magicspec <command> command)`, the command the printed step names and the step as the criterion; a printed note or a step that names no command is relayed as it stands.

### 3. Degraded States

- **In-flight session** → add the resume line printed by `resume-state`: a task in flight, a recorded goal, or both in one line. A missing or failing script adds no line.
- **Multi-workspace, no argument** → render the resolved workspace; append footer `Other workspaces: {name} ({status}), ...` (one line).
- **Unreadable artifact** → per-section `{section}: unavailable ({reason})`; continue with remaining sections.

## Retrospective

`/magicspec status retro [{range}] [save]` looks back over a stretch of the project's work and says what it delivered, what was decided, what was found and what got in the way. It is a rendering: the briefing's invariants hold, nothing is written unless `save` is given, and nothing is finalized.

- **The range**, one of: `{N}d` or `{N}w` (the last N days or weeks), `{from}..{to}` (two dates `YYYY-MM-DD`, or two git references) and `M{n}` (the work of that milestone). With none: `14d`, narrated `[DR] Looking back 14 days — no range named. (Override: /magicspec status retro {range})`. A range that names nothing the project holds — a milestone the plan lacks, a reference that does not exist, an inverted pair — is answered in one line and nothing is rendered.
- **Sources**, read and never altered: the version-control history of the range (commits, tags, the files they touched, `git log --since`, `--until` and `git show`), the task state (the `- Done:` and `- Open:` lines of `memory/state.md`), the decisions of `memory/decisions.md`, the open findings (`node scripts/executor.js feedback list` and the `Last run` records of the simulations), and the records of the workspace dated inside the range: `reviews/`, `measures/`, `sessions/`. A source that cannot be read costs its own section, which says so (Core Invariant 5); a range in which no source holds anything is one line, `Nothing recorded between {from} and {to}.`, and no retrospective.
- **The layout**, in this order: **Delivered** (what reached a `Done` line or was committed, grouped by what it did, with the counts), **Decided** (the decisions of the range, each with its reason), **Found** (defects, review findings and simulation findings, opened and closed), **Got in the way** (blockers and the reasons tasks stalled), **Went well** and **Change** (at most three observations each, every one citing the file, commit or record it rests on — an observation that cites nothing is not written, and nothing is invented to fill a section), then one **Next** line computed as Step 2 item 7 computes it. A section with nothing in it reads `None.`
- **Signal**: `@role:retrospective-analyst` frames the one-paragraph reading of the range. Its observations under **Change** name what in the project's surroundings would have prevented the trouble: a correction the person made more than once becomes a check where a machine can see it, and a rule proposed through `/magicspec rule` where it needs judgement. What no record holds is `unknown`, never zero, and no saving is estimated.
- **`save`**: the retrospective is appended to `RETROSPECTIVE.md` of the workspace folder, created from `templates/retrospective.md` when it is absent, under the heading `## Range {from} to {to}` with the date it was written; nothing already in the file is changed, and no other file is touched. The file is written once, after the rendering, and the line `[Status] Retrospective saved to {file}.` follows it. Without `save` the retrospective is rendered in the chat and nothing is written.
- **Handoff**: one command, as the briefing ends — the `Next` line, with the Decision Record format.

## Status Completion Checklist

```
Status Checklist
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Read-only honored: zero writes, no finalize, no version bump; the one exception is a retrospective written by `retro … save`
  ☐ Briefing relayed from `status-brief` in its fixed section order (Header → Next), no section computed by hand
  ☐ Open lines and checker findings surfaced under Blockers
  ☐ Engine line rendered: in-sync or informational drift (no prompt, no auto-analyze)
  ☐ A recorded goal shown as one `Goal:` line under Position, none when no goal is named; `/magicspec goal` recommended first while a criterion is not `met`
  ☐ Exactly one next command recommended as [DR] (DA-6)
  ☐ Degraded states handled (missing `memory/state.md` → the documents that exist; in-flight → resume line)
  ☐ Retrospective: the range read (default `14d` with its `[DR]` line), every observation citing its source, nothing invented, a source that cannot be read named; `RETROSPECTIVE.md` appended to only with `save`, and no other file written
```

## Handoffs

Where this workflow may hand over, and when:

- **Continue a goal** → `/magicspec goal`: Continue the recorded goal in a new session. Condition: `goal_open`.
- **Continue execution** → `/magicspec run`: Build the next ready task. Condition: `open_tasks`.
- **Replan** → `/magicspec plan`: Plan or revalidate the implementation plan. Condition: `plan_gap_or_drift`.
- **Keep a retrospective** → `/magicspec status retro {range} save`: name it when a range has been rendered and the person may want it kept. Condition: `retro_rendered`.
