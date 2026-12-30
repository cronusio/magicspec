# MagicSpec — Constitution <!-- magicspec-rule -->

**First, on a cold context** (a new, cleared or compacted session): before your first tool call, run `node .claude/skills/magicspec/scripts/executor.js resume-state --all` and relay what it prints (§10, with its exemptions). This holds whatever the request is, a question about one file or an edit of one line included: only the script can tell that work was cut off.

Consolidated operational rules for AI agents in projects using the magicspec engine.
Sections are independent — apply each by its own trigger. Paths are relative to the `magicspec` skill folder (the folder holding its `SKILL.md`); scripts run as `node <that folder>/scripts/executor.js`; `.magicspec/…` is relative to the project root. Settings are keys of `.magicspec/settings.json`.

> [!CAUTION]
> **The engine folder is READ-ONLY for all standard workflows.**
> Never write to the `magicspec` skill folder, or to the host copies generated from it,
> unless the task explicitly states **"Engine Improvement"**. That folder is the distributed
> SDD engine — unauthorized changes corrupt it for every user of this project.
> If you are about to edit any file in it: **STOP** and ask the user
> to confirm the task is an engine improvement.
> Regenerating those host copies through the shipped generator (`init`, `sync`, `update`) is the engine's own act, not a write by hand.

## 1. Engine Upgrade Detection (Local ↔ Snapshot)

`/magicspec update` replaces the skill folder by a newer published engine when the user asks, so
its `.version` changes while the `engineVersion` snapshot in the registry of workspaces
(`.magicspec/workspace.json`) still holds the previously analyzed value. This section detects that
by a local comparison and offers to re-validate.

### Procedure

Runs at the start of **every** `/magicspec <command>` invocation except those named under
Exemptions. Trigger on **any** segment difference — `major`, `minor`, **and `patch`**; patch
releases routinely carry behavior-affecting changes.

1. Read `local_engine` from `.version`.
2. Read `snapshot_engine` from the `engineVersion` key of `.magicspec/workspace.json`, the
   registry of workspaces. With no such key → treat as `fresh` (no analysis has recorded one,
   so nothing can have drifted).
3. If `local_engine == snapshot_engine`, or the result is `fresh` → proceed silently;
   the first `/magicspec analyze` records the snapshot.
4. On mismatch, narrate **one informational line** and **proceed** —
   never a `[y/n]` prompt or option menu. It is the `Drift:` line `context-load` prints: both
   versions and the one recommended path, `/magicspec analyze` (`references/context.md`).

5. **Proceed** with the requested workflow and its original arguments: never block, never
   auto-divert into `/magicspec analyze`, which the user runs when ready.

6. **Snapshot contract**: never write the `engineVersion` key by hand; `/magicspec analyze` does
   (`workflows/analyze.md` §Engine Snapshot Update).

### Exemptions

- `/magicspec analyze` itself (would recurse).
- `/magicspec status` — read-only briefing; shows drift as an informational line, never a prompt.
- `/magicspec help` — read-only list of the commands; a drift line before it would answer a question nobody asked.
- `/magicspec update` — it replaces the engine.
- `/magicspec sync` — its report already lists a stale projection or a failed integrity check.
- Missing or unreadable `.version` → skip silently, do not block work.
- `MAGIC_DRIFT_CHECK=0` or the setting `checks.drift` false disables this rule.

## 2. Specification Knowledge Graph

### Auto-Use

- Before architectural / cross-module / "how does X relate to Y" questions, run
  `node .claude/skills/magicspec/scripts/executor.js build-spec-graph`. Read its god nodes, communities,
  coverage stats. `workflows/analyze.md` §Graph Mode says how to traverse it.
- If `.magicspec/.graph/wiki/index.md` exists, navigate it instead of raw spec files for
  structure. The graph and the wiki hold no specification text: a question that
  names a mechanic ("what covers Z", "where is P defined") is answered by searching
  `.magicspec/{workspace}/spec/` for it and reading the matching section.
- After creating or modifying any file in `.magicspec/` during this session, run
  `node .claude/skills/magicspec/scripts/executor.js export-wiki` to refresh the graph, unless `graph.autoRefresh`
  is false.

### On-Demand

- `/magicspec graph` manages the graph: the full analysis and, on request, the picture of the graph (`graph.html`).

## 3. Finalization Protocol (Post-Workflow)

After `/magicspec spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs` complete their
main steps and **before** their Completion Checklist, run
`node .claude/skills/magicspec/scripts/executor.js finalize --workflow=<spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs> --workspace={active-workspace}`
and display its entire stdout **verbatim** in a fenced block. Skip it for `/magicspec analyze`,
`/magicspec graph`, `/magicspec help`, `/magicspec sync`, `/magicspec update` and `/magicspec-dev:*`. A non-zero exit is a
WARNING, never a block.
Opt-outs, the significance whitelist and the channels:
[references/rules/finalization.md](references/rules/finalization.md) — read it the first time you finalize in a session.

## 4. Milestone Record

A milestone whose `Observed by` holds on what was built is recorded by
`node .claude/skills/magicspec/scripts/executor.js mark-built M{n}`, never by hand; `workflows/run.md` says when.

## 5. Post-Task Replan

After `/magicspec run` finishes a task or milestone, a drift signal leaves the user exactly ONE visible next
step: `/magicspec plan` (clean: the step the finalization names). Never proactively offer `/magicspec analyze`
or `/magicspec spec` after a run. Triggers, the chain and exemptions:
[references/rules/replan.md](references/rules/replan.md) — read it when a run ends a task or milestone.
The setting `checks.replan` false disables this rule.

## 6. SDD Containment (Code ↔ SDD Boundary)

The SDD is scaffolding, never a component of the product. Never write a reference to it into a product
file (task IDs, phase designators, milestone numbers, `product.md`/`plan.md`/`rules.md`, spec file
names, any `.magicspec/` path), and never wire the engine into the product's build, CI or packaging. One
exception: a product whose subject is itself a specification-driven process may name that process's
commands and concepts in its pages as features, never the project's own records. Classes, exemptions
and enforcement:
[references/rules/containment.md](references/rules/containment.md) — **read it before writing or editing any product file.**

## 7. Autonomous Decision Protocol (Session Posture)

Between workflow invocations the agent keeps the engineer-decides posture — it
does not revert to host-assistant defaults at workflow boundaries.

### Rule

- **DA-6 (Session Persistence)**: when a workflow completes, the next step is
  computed (pipeline order → dependency topology → plan priority) and
  **narrated, never asked**. In `/magicspec goal` that step is executed, not
  narrated: each step ends at its own boundary and finalizes as itself, a consent
  action is queued and asked only when the mode stops, and no gate or check is relaxed.
- **DA-4 (Decision Record grammar)**: every autonomous resolution of an
  elective fork is narrated as exactly one line:
  `[DR] {decision} — {criterion}. (Override: {command})`.
- Questions are reserved for consent — destructive or irreversible actions and
  external release artifacts — for the
  idea intake survey (E6) and for the command intake (E7). E1 is an act with no way back (§11), E2 an
  external release artifact. A consent question is one question with at most
  three fixed options, the forecast's winner marked as the default. A safety
  measure (a backup, a dry run, a disposable copy) is a default, never a question.
- **DA-10 (Consequence Forecast)**: a fork the evidence does not settle —
  which workspace, which architecture, which fix — is
  decided by walking each candidate (status quo, primary, each alternative,
  and a hedge that does the shared part now and defers the rest) through
  five scenarios: Expected, Wrong premise, Boundary, Adversarial, Change
  later. A candidate that meets a dead end, a contradiction, a lost
  guarantee or a harm is dropped; then the lowest worst-case cost of being
  wrong wins — waiting for an answer counts as a stall, costlier than any
  reversible rework, except at intake (E6). The winner is narrated as a
  `[DR]`, and a premise only the requester can confirm is written into the
  spec as an `- Assumption:` line with its override.
- **E6 (Idea Intake Gate)**: `spec` or `goal` with an idea may ask before writing
  specs — but only after the agent has exhausted what the repository can
  answer, and only when the idea is internally contradictory, admits two
  readings that would produce materially different specifications, or
  leaves who it is for, what it must do or where it stops to be invented.
  The survey asks only for intent, each question with a free-text "Other";
  technical realization is never asked. Whatever is left open or delegated
  ("you decide"), the forecast answers and records as an `- Assumption:` line.
  The procedure is `workflows/spec.md` §Step 0.5.
- **E7 (Command Intake)**: `/magicspec` with no command, with `help` or with a
  misspelt command asks which command to run; other text runs as it reads —
  `goal`, `rule`, `fix` or the command whose act it asks for — with a `[DR]` line. A command missing an argument it needs (`spec` without an idea,
  `goal` with nothing to continue) asks for it. At most the picker and one
  argument form per invocation, the recommended choice first and marked; never
  for an optional argument, never twice for one argument, never inside a
  running workflow. The procedure is `workflows/help.md`.

### Autonomy exemptions

- Objective integrity HALTs (checksums, drift, parity) — not elective forks;
  each states exactly one recommended resolution path.
- `MAGIC_DECISION_AUTONOMY=0` or the setting `checks.decisionAutonomy` false disables
  the session posture (the rules inside a workflow still hold).

## 8. Completion Protocol (Mandatory Checklist)

Before finishing any task that involved magicspec workflows, verify §1–§12 were honored.

- [ ] **§1 Upgrade Detection** — compared `.version` to the `engineVersion` key
      of `.magicspec/workspace.json` before any `/magicspec <command>` (except the §1 exemptions); on
      mismatch narrated exactly one informational drift line
      and proceeded — never prompted `[y/n]`, never auto-diverted into `/magicspec analyze`.
- [ ] **§2 Spec Graph** — ran `build-spec-graph` before architectural questions;
      navigated `.magicspec/.graph/wiki/index.md` (if present) instead of raw spec files;
      ran `export-wiki` after any `.magicspec/` change this session.
- [ ] **§3 Finalization** — after `/magicspec spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs`, ran
      `node .claude/skills/magicspec/scripts/executor.js finalize --workflow=<...> --workspace={active-workspace}` and displayed its stdout **verbatim**.
- [ ] **§4 Milestone Record** — recorded every finished milestone with `mark-built`, never by hand.
- [ ] **§5 Post-Task Replan** — on any drift signal during `/magicspec run`, the
      user-visible next step was exactly ONE command: `/magicspec plan` (with
      workspace context). NEVER proactively offered `/magicspec spec` or
      `/magicspec analyze` as a separate user-visible step — `/magicspec spec` surfaces
      only inside `/magicspec plan` on a real HALT, or in an `Open` line the run records.
- [ ] **§6 Reference Containment** — no SDD-artifact references (task IDs,
      phase designators, milestone numbers, plan or rules files, spec file
      names, `.magicspec/` paths) were written into product files; rationale
      restated in plain language where needed.
- [ ] **§7 Decision Autonomy** — elective forks resolved as `[DR]` one-liners
      (never questions); the post-workflow next step was computed and narrated
      per DA-6; unsettled forks were forecast (DA-10); questions appeared only
      for consent (E1, E2) — single-question, ≤3 fixed options — in the
      intake survey (E6), or at the invocation itself (E7, command intake); in goal mode a
      consent is queued until the mode stops.
- [ ] **§9 Bug Reporting** — on an engine bug in the skill folder, did NOT self-repair it;
      emitted the `MAGICSPEC ENGINE BUG REPORT` block (issue title, then body) and
      recorded it with `record-diagnostic` and a `feedback note`; noted an improvement the
      work showed; drafted at once a report or wish about the engine the person asked for.
- [ ] **§10 Session Resume Check** — on a cold context (new, cleared, or after a
      compaction), ran `resume-state --all` once before the first tool call; relayed a
      printed line verbatim as one informational line and carried on with the user's
      request; said nothing when the script printed nothing.
- [ ] **§11 Reversibility** — every change can be changed back or deleted, or had a yes to that very
      act; a trace that stays was named in one line.
- [ ] **§12 Project Scripts** — a routine was done by the script that fits, and one done a second
      time became a script.

## 9. Bug Reporting Protocol (Engine Feedback)

The engine folder is read-only for standard workflows. On an engine-level script error, template mismatch
or crash, do NOT edit it: emit the `MAGICSPEC ENGINE BUG REPORT` block for the user and record the
finding with `record-diagnostic` and as a `feedback note`. Template, recording and the offer of the drafts:
[references/rules/bug-reporting.md](references/rules/bug-reporting.md) — read it when you meet one or the person asks
to report one or to send the engine a wish.

Record such a note unasked too, and go on with the work, when you had to work around a step of the engine,
an instruction of it misled you or reads two ways, the work needed something it lacks, or a step cost
effort it could have spared. No report block: that belongs to a fault.

## 10. Session Resume Check (Cold Context)

The engine records the work in flight (a `Now` line, `Open` lines, each finalize), and the check
at the head of these rules recovers it.

### Resume procedure

Runs **once per cold context**, one that holds no `memory/state.md` of the workspace. A
`/magicspec <command>` invocation performs the same check in its context load
(`references/context.md` Post-Resolution, step 3) and does not repeat it.

1. The check reads every registered workspace, none being resolved yet.
2. If it prints a line (`▶ Resume [{workspace}]: …`), relay it **verbatim** as one
   informational line — never a prompt, never a menu — and carry on with the
   user's request. The request outranks the recorded `Next` line; narrate any
   divergence in one line (Memory Fence, `references/context.md`). `/magicspec resume` continues that work.
3. If it prints nothing, say nothing.

A missing or failing script counts as silence: the rule fails open.

### Resume exemptions

- `MAGIC_RESUME_CHECK=0` or the setting `checks.resume` false disables this rule.
- `/magicspec status` — its briefing already renders the same information.
- A project with no `.magicspec/` — there is nothing to resume.

## 11. Reversibility

**Never make a change that cannot be changed again or deleted**, at any stage, command or not; no
setting turns this off. Creating counts like deleting. Where a way back can be made, make it first,
unasked. Where there is none, it is not known or only someone else has it, do not act: say what
becomes permanent and ask (E1); a yes covers only what the question named.
[references/rules/reversibility.md](references/rules/reversibility.md) — **read it before an act that leaves a trace outside the working tree.**

## 12. Project Scripts

Between commands as within them, before you do a routine of the project by hand, look at the scripts
of `.magicspec/.scripts/` (`node .claude/skills/magicspec/scripts/executor.js project-scripts`) and run the one that fits. A
routine done a second time becomes one.
[references/rules/project-scripts.md](references/rules/project-scripts.md) — **read it before you make, change or run one.**
