# Run Workflow

Executes the ready tasks of the milestones. Input: the task files `stack/{stack}/tasks/M{n}.md`; each task is built from its pack.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Execution Setup
- Workflow: Task Execution
- Chore Lane
- Scope Path
- Finalization Protocol (Mandatory)
- Run Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Start tasks"*, *"Next task"*, *"Continue"*, *"Start parallel execution"*, *"Launch agents"*, *"Implement"*, *"Apply"*, *"Run"*, *"Execute"*, *"Start work"*.

**Trigger:** `/magicspec run [arg]`. Arguments:

- *(empty)* — the ready tasks of the resolved workspace, one after another
- `{workspace}` — scoped execution within a workspace
- `"text"` — directed execution (task address, milestone, or focus)
- `{workspace} "text"` — scoped + directed execution
- `"{change}"` — a change in words that no task of the plan states: the chore lane when it alters no specified behaviour, a handover to `goal` when it does (Chore Lane)
- `--scope {path}` — with any form above: this invocation edits only inside the path (Scope Path)

Examples: `/magicspec run`, `/magicspec run {workspace}`, `/magicspec run "M3.T1"`, `/magicspec run docs "validation tasks only"`, `/magicspec run "bump the test runner to its latest minor version"`, `/magicspec run --scope src/billing`.

**Scope:** code execution and the live records of the tasks in `memory/`. The plan is `/magicspec plan`, decomposition into tasks `/magicspec task`.

- **Chore lane**: a change that alters no specified behaviour is carried here as one recorded task with its check; one that does is `goal`'s. See `workflows/run.md §Chore Lane`.
- **Scope path**: `--scope {path}` keeps the edits of the invocation inside the path. See `workflows/run.md §Scope Path`.

- **Reads**: the pack of each task, the `Open` lines of `memory/state.md` and the code. Not the plan unless a guard below sends the run back to it. A missing record of an earlier stage is reported as a finding and never guessed.
- **Pipeline**: `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`. One stage per invocation: this workflow ends by recording what it did in `memory/state.md` and naming the next command with its reasoning demand; a drift it finds goes back to `/magicspec plan` as an `- Open:` line and is never repaired here.
- **Finalization**: after the tasks of the invocation, run `node scripts/executor.js finalize --workflow=run --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/run.md §Finalization Protocol`.

## Argument Routing

Parse `[arg]` to determine execution mode:

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Full Execution**: resolve workspace via `context.md` §Workspace Resolution Chain, then execute the ready tasks (Step 2) |
| `{workspace}` | Matches a workspace name in `workspace.json` | **Scoped Execution**: execute tasks only of that workspace |
| `"M3.T1"` | Quoted text, or an unquoted token, that is a task address | **Targeted Task**: execute that task |
| `"M3"` | Quoted text, or an unquoted token, that is a milestone address | **Targeted Milestone**: execute the ready tasks of the milestone |
| `"only tests"` | Quoted text, or text of several words (general directive) | **Directed Execution**: interpret text as execution filter or focus |
| `{workspace} "M3"` | First token is workspace + remaining is quoted text | **Scoped + Directed**: execution directive applied within workspace scope |
| `"bump the linter"` | Quoted text that describes a change, matches no task or milestone address and names or filters no task | **Chore Lane**: the change is tested against the specifications first (Chore Lane) |
| `--scope {path}` | The flag followed by one path, with any form above | **Scope Path**: every edit of this invocation stays inside the path (Scope Path) |

> **Workspace Fallback (Modes A, C)**: when no workspace specified, resolve via Core Invariant #1 (Zero-Prompt chain) before applying the directive.
> **Disambiguation**: a single unquoted word that matches both a workspace name and a directive keyword → workspace takes priority. Force directive interpretation by quoting: `/magicspec run "{workspace}"`.
> **Handoff Propagation**: when recommending `/magicspec plan` for re-planning, propagate the workspace context: `/magicspec plan {workspace}`.
> **Text is read against the tasks first**: a quoted text that names a task or a milestone, or filters them, is Directed Execution; only text that asks for a change no task states reaches the chore lane. A path is never read as text: a token that follows `--scope` is the scope path.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass (`roles/prompt-engineer/input-pass.md`, without the card of the role) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command run [--workspace {name}] --text "{request}" --argument="{everything typed after the command}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value; `--argument` is left out when nothing was typed), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
2. **Rules First**: read `rules.md` of the workspace and its `stack/{stack}/rules.md` before any code edit. Adhere to project conventions.
2.5. **Live Memory**: before any execution, take the live lines of `memory/state.md` of the workspace (`context.md` §Post-Resolution step 2).
   - An `- Open:` line is shown before work that touches what it names, and the ones that name a task go to its builder.
   - A `- Now:` line records work in flight → Resume Detection applies (see `context.md §Post-Resolution` step 3); this workflow states no detection rule of its own.
   - A memory file that is missing is written from its template in `templates/set/`, without the template's comments and placeholder entries (`map.md` keeps its table header and no row).
3. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
4. **Logic Guards**:
   - **Dependency**: never start a task whose `After` tasks are not done.
   - **Mode**: it follows the builder (*Who Builds*): subagents build in **Parallel mode**, this session in **Sequential mode**.
   - **Set Gate**: a set with findings is not handed to a builder, except as Step 1 states.
5. **Zero-Prompt Automation**: Skip all confirmations.
6. **Engine Integrity**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.
7. **Invocation record**: it starts in the context load (`context.md` §Post-Resolution step 4) and has no checkpoint lines of its own — the task events (the `Now`, `Open` and `Done` lines) are its checkpoints. A run that ends on a HALT ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.

## Execution Setup

| Mode | Who builds | Who reviews, checks and records |
| --- | --- | --- |
| **Sequential** | This session as `@role:coder` | This session as `@role:code-reviewer`, then `@role:test-engineer` |
| **Parallel** | A subagent for each task, as `@role:coder` | This session as `@role:orchestrator`, then the same |

In Parallel mode `roles/orchestrator.md` says what starts together, what a builder is given and what each answer leads to. Only this session writes `memory/`.

### Who Builds

`pack` ends with a `Builder:` line: `a subagent` or `this session`, and why. Say it before the task is built, and follow it:

- **A subagent** is dispatched with its brief (`roles/orchestrator.md`, *A Dispatch*); ready tasks that share no file are built side by side.
- **This session** builds the tasks one after another, by the same cards and bounds.
- **Two exceptions, unless `run.builder` or the person's words ask for a subagent**: a task that changes a few lines of one file stays in this session, since its dispatch costs more than it saves; and a host that starts a subagent only when the person asks is not asked on the engine's word — this session builds, and the run says once that `run.builder` or the words of a request are how to ask. The run never changes that setting.

## Workflow: Task Execution

```mermaid
graph TD
    A[Trigger: Execute] --> B[Pre-flight: the set is checked]
    B --> C[Select the next ready task]
    C --> E[Start: Now line and pack]
    E --> D[Build and review]
    D --> G[Observe and record]
    G --> H{Milestone done?}
    H -->|Yes| I[Mark it built]
    I --> C
    H -->|No| C
    C -->|No task, a milestone unrecorded| H
    C -->|Nothing left to run| F[End: the finalization names the next step]
```

### Steps

1. **Pre-flight**: `node scripts/executor.js check-docs --workspace={active-workspace}`. A set with findings is not handed to a builder: end the run naming the stage that owns the findings (`spec`, `plan` or `task`). A finding that only a missing milestone causes — a placed change that names no milestone, a component or scope item no milestone covers — is the plan's to settle and holds back nothing the tasks already written build: the run goes on with them, and its finalization names `plan`. An open question of a unit holds back only the task whose pack holds it: the task gets the `Open` line of Step 4, and the run builds the others.
2. **Select**: within the scope the invocation selects, the task the argument names; otherwise the task of a `- Now:` line an earlier session left; otherwise the next ready task, which the `Next` line of `memory/state.md` names. A ready task is one not done whose `After` tasks are all done; the next has the highest priority (`must`, `should`, `could`), ties to the order of the file. A task or a milestone whose `Open` line ends with a command other than `/magicspec run` waits for that command: neither a `Now` line nor the ready list selects the task, and the milestone is not observed, while its other tasks go on. A `- Now:` line that names a chore goes to the Chore Lane, never to a builder. With no task to select, a milestone not done whose task file is written and whose `must` and `should` tasks are all done goes to Step 5 — a session ended between its last task and its record; with none either, the finalization names the next step.
2b. **Task Start** — before the builder is activated or any file is edited, record the selected task as in flight: `node scripts/executor.js update-state --workspace={active-workspace} --now {task}` writes its `- Now:` line, then run `node scripts/executor.js pack {task} --workspace={active-workspace}`. Parallel mode: more than one `Now` line may stand at once.
3. **Execute** — the builder (*Who Builds*), a fresh subagent or this session, receives the pack file the command names, the workspace and the `- Open:` lines of `memory/state.md` that name the task (the dead ends an earlier attempt recorded) or its milestone, and reads nothing else of the documents but for 3.2; it returns one of the four reports of *The Builder's Report* below; an approach an Open line records as not holding is retried only with one line saying what differs this time, written into the `Done` or the new `Open` line. Activate `@role:coder`: build what the task states, no scope creep (full protocol in `roles/coder.md`). A builder that is a subagent is told, by path, the cards it works by — `roles/coder.md` and the card of each of 3.1 to 3.1e the task meets; they are the engine’s, not documents of the set — and its report carries what the `Done` line is to name by them. When an approach is discarded or reverted here, record it at once (see *Dead-End Record* below).
3.1. **Interface Implementation (conditional)** — when the task changes an interface a person sees and operates, the executor of Step 3 adopts the `@role:ui-ux-designer` stance: the design system and the interface statements of the task's units govern. The result is looked at the way the task's `Done when` names: rendered where the session can (a screenshot, a driven browser, a captured terminal) and compared with those statements, otherwise reviewed against them; the method used is recorded in the `Done` line. Nothing pauses for a look: the render is evidence, not a gate. A look or a trial by hand the session cannot make is `not run` in the `Done` line, with what to try, told to the person once.
3.1b. **Game Implementation (conditional)** — when the task builds or changes a game mechanic, the executor of Step 3 adopts the `@role:game-developer` stance: the game engine's version is read from the project, the mechanic is built first in its scene of its own with its parameters in data, and its rules run from a seed and the game's own count of steps. The checks a machine can make run as the task's `Done when` names, and no threshold is lowered to pass one. What only a person can judge is recorded in the `Done` line as waiting for a playtest, with what to try, never as passed. Nothing waits for the playtest: the person's verdict arrives as an interruption or an amendment. After three rounds of tuning in which the hypothesis does not show, the numbers stop and the dead end is recorded; an asset taken from a third party or a generator is recorded with its source and its licence. A game that runs in real time is driven held between looks and through the input a device would give, and the `Done` line names each kind of evidence for itself — the build, the rules, the log, the played input, the picture — and the kind that could not be checked.
3.1c. **External Facts (conditional)** — when the task calls a library, a service or a tool whose interface the project's own code does not already show in use, or a fact outside the project decides how it is built — a common need that nothing in the project serves and a maintained library might — activate `@role:researcher` before that part is written: the version is read from the project, the installed package first and the official documentation of that version after it. The source is named in the `Done` line. When nothing could be looked up, the line says that the interface was used from memory and names the check that shows it right.
3.1d. **One-Way Step (conditional)** — when the task is to perform an act with no way back (`CONSTITUTION.md` §11) — a migration of data that is not a disposable copy, a change of a shared or production system, a deletion of what version control does not hold — make the way back first; where none can be made, ask the consent (E1). Without a yes the act is not performed: the task stays `- Open: {task} — waiting for consent: {act}`, and the run goes on with the tasks that do not depend on it. Writing the code of such a step needs no consent; carrying it out does. The waiting task is passed over by Steps 2 and 6 for the rest of the invocation that asked, and the next invocation asks again.
3.1e. **Stances (conditional)** — for each line below that the task meets, the executor of Step 3 adopts that role's stance: it works by the card, and the `Done` line names what the card's `## At the Gates` asks. A billed query, job or model run waits for the consent of that act, as in 3.1d.
   - **Trust Implementation** — it touches who may do what, input from outside, data sent out, a secret or the data of persons: `@role:security-engineer`. No attempt is made against a shared or production system.
   - **Service Implementation** — it builds or changes a call others make, stored data, a queue, a schedule or a call out: `@role:service-engineer`.
   - **Data Implementation** — it turns data into a result someone decides from or a load another system takes: `@role:data-engineer`.
   - **AI Feature Implementation** — it calls a model, changes a shipped prompt or retrieves text for one: `@role:ai-engineer`.
   - **Delivery Implementation** — it builds or changes a build, a pipeline, a container image, an environment, a deploy or a published artifact: `@role:devops-engineer`. No deploy, apply or publish to a real place is made, and nothing billed is created, without the consent of that act: the task waits as in 3.1d.
   - **Tool Implementation** — it builds or changes a command, its output or the public names of a published library or package: `@role:tool-engineer`. No version is published without the consent of that act. Until it is given, the task waits as in 3.1d.
   - **Application Implementation** — it builds or changes an installed application — a command-line program, a library or a package is not one (Tool Implementation): `@role:app-engineer`. No identifier or account is registered, and no copy signed with the key is given to others, without the consent of that act: the task waits as in 3.1d.
3.2. **Scenario Upkeep (conditional)** — when the task changes user-facing behaviour, activate `@role:simulator-tester` in the same task, as tests are kept: its builder updates the affected scenarios under `.magicspec/{workspace}/simulations/` to the behaviour the unit states, and the review compares them with the unit, not the code. A scenario that no longer matches the statement it cites is recorded as the finding `scenario out of date` in the task's `Done` line and corrected in the same task when the unit settles its expectation; a unit that does not settle it is the ambiguity of the Handoff in Step 4.
3.3. **Decision Review (opt-in or auto-triggered)** — Activate `@role:code-skeptic` when (a) a unit of the task asks for a decision review, (b) the Coder identifies non-trivial design choices, OR (c) the Coder surfaces 2+ valid interpretations with materially different trade-offs (auto-trigger, see `@role:coder` Operating Protocol §4). Surface 2-3 alternative approaches with trade-offs. PASS → proceed to 3.4. Plan-level issue → escalate to `@role:planner`.
3.4. **Diff Review** — Activate `@role:code-reviewer`. Inspect diff for compliance with the rules, surface correctness, minimalism, and conformance to the boundary of the task. FAIL → record the reviewer's reason, then return to Step 3. PASS with complexity notes, or any PASS on a task the user flagged `requires-simplify: true` → proceed to 3.6 (opt-in). Clean PASS on an unflagged task → proceed to 3.4b.
3.4b. **Instruction Diff Review (conditional)** — Activate `@role:prompt-engineer` when the diff touches AI-facing instruction artifacts: engine workflow bodies, role cards, templates, rules files, adapter instruction files, a prompt of the product, or `.magicspec/` documents edited as task output. It reviews the changed text, read with what is loaded with it. Verdict: FAIL → record the reviewer's reason, then Step 3, 3.4 and this again; PASS-WITH-REWRITES → apply rewrites inline and proceed; PASS → proceed to 3.5.
3.5. **QA Review** — Activate `@role:test-engineer` before marking work complete.
   - **Observations**: every `Observe` of the task's `Done when` holds, exit status included?
   - **Boundary**: stays within what the task states?
   - **Edge Cases**: error states, boundary inputs, null/empty handled?
   - **Side Effects**: changes affect any files or state outside the task's declared scope?
   - **Regression Risk**: could break a done task?
   - **Checks that can fail**: each check the task added works through a public surface, expects a value taken from a unit or a known case and not computed as the code computes it, and was seen to fail; a skipped one is not a pass (the card's *What a Check Must Be*).
   - **Scenario and interface evidence**: a task that changed user-facing behaviour shows its scenarios updated (3.2); an interface task shows how it was looked at (3.1).
   Any check fails → record the dead end; the task's builder adds `roles/debugger.md`, finds the cause by its *Diagnosis* before it changes anything, and repairs it. Do NOT record the task as done.
   Public API / docs-visible behavior changed → activate `@role:docs-specialist` (Post-Done Docs Sync) before the task is recorded done.
   A community health file (the security policy, the contribution guide or an issue form) must change → activate `@role:docs-specialist`; `@role:prompt-engineer` reviews the changed text before the Done record.
   **Evidence Format**: tool output cited as verification must follow the Evidence Capsule shape (`context.md §Read Hygiene`) — `command`, `exit_code`, `key_findings` (≤3 lines), `errors`. Full stdout in a record of `memory/` is forbidden.
3.6. **Simplify Pass (opt-in)** — Activate `@role:code-simplifier` when Code-reviewer emitted complexity notes OR user flagged `requires-simplify: true`. Propose revised diff; return to 3.4 on change; with none needed, proceed to 3.4b (by its own gate), then 3.5.
4. **Observe and record**:
   - Run every `Observe` of the task's `Done when` and compare its result with the expected one, exit status included. The task is done only when each holds (by hand: 3.1). A part of it no `Observe` covers is checked all the same, and the `Done` line says how.
   - Replace the `Now` line with `- Done: {task} — {outcome}` by `node scripts/executor.js update-state --workspace={active-workspace} --done {task} --outcome "{outcome}"`, which also removes the task's `Open` lines: one line that says what was run and seen — `ran and passed`, `measured` only for what was, `reasoned` or `not run` for what was not — and, in a clause, what its checks did not reach (a check that could not run, a path no check enters); *should work* and *probably* are not an outcome. An outcome found wrong afterwards is corrected by the same call with `--correct`, which replaces the line where it stands — never by a second `--done`, never by hand; so is an `Open` line. A decision taken during the build is a `D{n}` of `memory/decisions.md` that names what it passed over and why (`Rejected`), so a later session does not weigh it again.
   - A task that cannot be done is a `- Open: {task} — {what blocks}; {command}` line that ends with the one command resolving it. It waits alone: the run goes on with the next ready task, and that command is the next step once none is left. Its `Now` line goes unless that is `run`. A line left without a command, such as one waiting for consent, is not a step for the finalization. `node scripts/executor.js update-state --workspace={active-workspace} --open {task} --text "{what blocks}" --command "{command} {workspace}"` writes it, the command given without `/magicspec`.
   - **Handoff**: that command is `/magicspec spec {workspace}` when a unit is ambiguous or leaves a question open, since only `spec` changes a unit (a case no unit mentions is 3.3's), and `/magicspec plan {workspace}` per Post-Task Replan (`CONSTITUTION.md §5`) when the plan no longer fits or the code has drifted from what the task assumes. This workflow changes no document of the set outside `memory/` except as Step 5 states.
5. **Milestone end**: when every `must` and `should` task of a milestone is done and its `Observed by` holds on what was built — run as the profile's `observe` row says — list its open `could` tasks in the Backlog of `plan.md`, then run `node scripts/executor.js mark-built M{n} --workspace={active-workspace}`, which records the milestone and the map, sets each change `built` once every milestone under its `Built by` is done, and removes the `Was` lines of the units now built. When it reports a change built, run `node scripts/executor.js check-log --workspace={active-workspace}`. An `Observed by` that does not hold is recorded as in Step 4, as the line `- Open: M{n} — {what does not hold}; {command}` that ends with the command resolving it, so the finalization names that command and not the observation again.
6. **Continue** with the next ready task of a milestone that has its task file. With none, the finalization names the next step.

### Dead-End Record

An approach tried and abandoned inside an open task is recorded in `memory/state.md` **at the moment it is abandoned** — never reconstructed later — so a fresh session does not repeat it. The list of moments is closed:

1. A **Verify or QA failure** (Step 3.5), or a doubt that proved right — recorded before the repair.
2. A **review verdict that returns work to Step 3** (3.4, 3.4b) — with the reviewer's reason.
3. An approach the executor **discards or reverts** on its own (Step 3).

The lines of a task are read at Task Start and again at every return to Step 3, before an approach is chosen. One physical line per dead end:

```plaintext
- Open: {task} — tried {what was tried} → {why it failed}; /magicspec run {workspace}
```

- One line, no raw tool output: the command, its exit status and at most three findings, compressed into the line (Evidence Capsule, `context.md §Read Hygiene`).
- Written by `node scripts/executor.js update-state --workspace={active-workspace} --dead-end {task} --text "{what was tried} → {why it failed}"`, never by hand.
- At most **five** lines for a task; a sixth removes the oldest (the writer does it), because the newest failures are the ones a resuming session is most likely to re-enter.
- A dead end that would bite **unrelated** future work — an anti-pattern rather than an episode — is a note of `/magicspec rule note`, or a rule when it earns one.
- The lines of a task leave with its `Done` line.

**Three returns.** A task goes back to its builder at most three times, whether a review (3.4, 3.4b) or a failed check (3.5) sent it. A fourth return is not made: the task is recorded `- Open: {task} — returned three times: {the finding that kept coming back}; /magicspec plan {workspace}` and its lines stay for the next session. Three attempts that fail on the same ground mean that the task, its units or the plan is wrong, not the builder. In goal mode the line is an open finding like any other and the three iterations without progress still bound the pursuit.

### The Builder's Report

A builder that is a subagent returns one line that begins with one of four words, then the evidence of its checks as Evidence Capsules (`context.md §Read Hygiene`), never the files or the logs themselves. A builder that is the agent itself writes the same line for itself before Step 3.4.

- `done` — every `Observe` of the task held, the capsules follow. The run goes on to the reviews.
- `done, with doubts` — as `done`, and each doubt in one sentence. The run reads them before any review: a doubt about correctness or about the boundary of the task is settled first, by a check or by a return with that doubt as the one difference; one that is an observation goes to the reviewers and into the `Done` line.
- `needs: {what}` — the pack lacked something, or a choice is open (3.3). The run supplies it from the documents, naming the file or the section, and returns the task to the same builder once. A lack that is not a one-off is a defect of the task file: `- Open: {task} — the pack lacks {what}; /magicspec task {workspace}`.
- `blocked: {why}` — the builder cannot finish. A missing context is supplied as for `needs`; a task too large for one pass or cut wrongly is `- Open: {task} — {why}; /magicspec task {workspace}`; a unit that cannot be built as it stands, or a plan that no longer fits, is the `- Open:` line of Step 4; a task that asks for more judgement than the builder had is dispatched again with the demand `deep`; an act that waits for a consent not yet given is the task's wait of 3.1d, never a defect of the task or of the plan. A builder that said it is stuck is never sent back with the same brief.

The report is the builder's claim. The reviews of 3.4 and 3.5 and the observations of Step 4 are the run's own, and a `done` the checks do not bear out is a return like any other.

## Chore Lane

A change that alters no specified behaviour — a test for behaviour that exists, tooling, the environment, a licence, a dependency bump, housekeeping, a cleanup that keeps behaviour — is carried here as one recorded task with its check. It has no unit, no milestone and no task file, and it writes nothing of the plan or the documents. It is reached by a quoted change that no task states (Argument Routing). The Pre-flight is `node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`: only the Scope Filter of `init.md §1` applies, since a chore reads no task, and a project with no plan runs a chore.

1. **Test it against the specifications.** Search the units' text for a statement of behaviour, interface, figure or rule that the change would alter, add to or contradict: `node scripts/executor.js memory-query "{topic}"`, then read the cited lines; search the text directly when the index is unavailable. The change is a chore only when no such statement exists, it adds no behaviour a person using the product would notice, and it does not repair a defect (a defect is `/magicspec fix`'s). A test for behaviour a specification states passes this test, because the statement exists; a cleanup passes only when its check shows the behaviour unchanged. A change in doubt is not a chore.
   - **Then look for its like** among the `Done` lines of `memory/state.md`, which the same query reads. When one stands there, read [references/rules/project-scripts.md](../references/rules/project-scripts.md); when its four conditions hold, do the chore by making the script it describes, or extending one that nearly fits, and running it. The run of the script is the chore's named check (step 3). With `--scope` the routine is named in the report instead.
2. **Hand it over when it fails the test.** Print `[Chore] Not a chore — {the statement it would alter, with its place, or the behaviour it adds}. Next: /magicspec goal "{change}".` Nothing is edited and nothing is recorded; the line is the whole result of the invocation.
3. **Name the check, then record the start.** Before the first edit, name the one check that shows the change done — a command and the result it must give, as a task's `Done when` does: the project's tests exit 0, the new test passes, a dependency resolves and the build passes, the file is present. Then record the chore in flight: `update-state --now "chore: {title}"` writes `- Now: chore: {title}`.
4. **Do it.** `@role:coder` makes the smallest change that does it, with no scope creep. The Diff Review (3.4), the Instruction Diff Review (3.4b) when the diff touches AI-facing instruction text, and the QA Review (3.5) apply as written, the named check standing for `Done when`; one track, no orchestrator. A step that would apply only because behaviour changed (3.1 and 3.2) shows the change was not a chore: stop as in step 5.
5. **Run the check.** Cite it as an Evidence Capsule (`context.md §Read Hygiene`). A check that fails because behaviour a specification states changed shows the change was not neutral: undo this chore's own edits and hand it over as in step 2. A check that fails for another reason is worked on within the chore; a chore that cannot meet its check is not done — record `- Open: chore: {title} — {what blocks}`, leave the change as it stands and end the run with that line.
6. **Record it done.** Replace the `Now` line with `- Done: chore: {title} — {outcome}; check: {command}, exit {n}` by `update-state --done "chore: {title}" --outcome "{outcome}; check: {command}, exit {n}"`. No unit, task or milestone is written for a chore, and `plan.md` and the task files stay as they were. The Finalization Protocol applies as written.

**An upgrade** of a dependency, a runtime or a tool is a chore while it alters no specified behaviour, and is done in this order:

- **What changes**: `@role:researcher` reads the release notes between the installed version and the target and lists what touches this project — removed, behaving differently with no error, changed in the build, pulled in with it — each with the places in the code it reaches. A target no longer maintained, or not yet released, is not chosen.
- **Hold the present**: the project's checks pass before the first edit. Where the upgrade reaches behaviour no check covers, that behaviour is recorded first (`@role:test-engineer`, *Protecting What Exists*).
- **One step at a time**: one major version, and one dependency or one group that must move together, per chore, the exact version pinned. In a project of several parts, one part goes first and what it taught is applied to the rest, the parts others depend on before those that depend on them.
- **The smallest change**: only what the upgrade needs. A change that behaves differently with no error is checked by a run, never by the build alone.

A chore left in flight — a `- Now: chore:` line — is resumed in this lane: step 1 runs again against the tree as it stands, then the work goes on. Select (Step 2 of the Task Execution) never gives such a line to a builder.

## Scope Path

`--scope {path}` keeps every edit of one invocation inside a path, for tasks and for a chore alike. The path is resolved against the project's root, written relative to it with forward slashes, and must lie inside the project and name neither the state folder nor the engine folder: one that does not is reported in one line and the run ends before any edit. A path that does not exist yet is accepted, since files may be created inside it. A folder is scoped with everything under it; a file alone.

- **What is an edit**: any change of a file by the agent — a write, an edit, a rename, a move, a deletion or a creation — by a tool or by a command. Reading is never limited. The exceptions, closed: the records of the engine's own workflows under the state folder, the ignored output of the project's own build and tests, and files outside the project's tree.
- **A blocked edit** is not made and is reported in one line, `[Scope] {path} — not edited: {file}.`; the work goes on inside the path.
- **A task that needs a file outside the path**: known at Select from its `Creates`, it is not started, stays as it was, and the run goes on with the next ready task that fits. Found while building, the work done inside the path stays, the task is an `- Open: {task} — scope path {path}: needs {file}; /magicspec run {workspace}` line, and the run ends. With no task that fits, the run ends with `[Scope] {path} — {N} tasks need files outside it: {files}`; a later `/magicspec run` without the path resumes them. The agent never widens the path, and a task is never recorded as blocked by the plan because of it.
- **It binds one invocation and is written nowhere**. A `freeze` guard held in the live memory (`guard.md`) binds as well, and an edit must be inside both.

## Finalization Protocol (Mandatory)

After all workflow steps and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=run --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with the version bump) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script, after the step it summarizes and before the Completion Checklist. The demand is advice for whoever chooses the model: never a warning and never a condition of running.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Run Completion Checklist

```
Checklist — {operation}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Gate: a set with findings was not handed to a builder, except as Step 1 states; a task that waits for an answer held back only itself
  ☐ Task Start: the `Now` line was written and the task packed before any file was edited
  ☐ Dead-End Record: every abandoned approach (Verify/QA failure, review return, discard/revert) recorded when it occurred
  ☐ Builder's Report: the builder's report was one of the four, `done, with doubts` read before any review, `needs` answered once from the documents, `blocked` never retried with the same brief
  ☐ Three returns: no task went back to its builder a fourth time; the third return's end is an `Open` line ending with `/magicspec plan {workspace}`
  ☐ Observations: every `Observe` of the task held before its `Done` line
  ☐ Chore Lane: a quoted change no task states was tested against the specifications' text before any edit; one that alters, adds to or contradicts a specified behaviour, or is in doubt, was handed to `/magicspec goal` with nothing edited or recorded; a chore named its check before its first edit, recorded its start and its end in the live memory, wrote no unit, task, milestone or plan
  ☐ Scope Path: with `--scope {path}`, no edit outside the path (the exceptions of Scope Path aside); a blocked edit reported in one line; a task that needed a file outside it not started or left as an `Open` line; the path never widened
  ☐ Scenario upkeep: a task that changed user-facing behaviour updated its affected scenarios in the same task; an out-of-date scenario recorded as the finding `scenario out of date`
  ☐ External Facts: an interface the project's code does not show in use was established by `@role:researcher` at the pinned version, its source in the `Done` line, or the line says it was used from memory
  ☐ One-Way Step: no act without a way back was performed before its way back was made or the person said yes to that act; a task that waits is an `Open` line
  ☐ Interface: an interface task was implemented in the `ui-ux-designer` stance and looked at as its `Done when` names, the method recorded in the `Done` line
  ☐ Game (conditional): a game task was implemented in the `game-developer` stance — its scene first, seeded rules, machine checks at their thresholds — and what only a person can judge recorded as waiting for a playtest, never as passed, with nothing waiting for it
  ☐ Stances (conditional): each role whose condition the task met — `security-engineer`, `service-engineer`, `data-engineer`, `ai-engineer`, `devops-engineer`, `tool-engineer`, `app-engineer` — was adopted by its card, and the `Done` line names what the card asks
  ☐ QA Review: @role:test-engineer audit performed before a task was recorded done
  ☐ Builder: the `Builder:` line said and followed for each task; with subagents @role:orchestrator enforced, shared files serialized
  ☐ Role Registry: All referenced role IDs resolve to cards in roles/
  ☐ Handoff Integrity: Handoff chains declared by card frontmatter respected
  ☐ Milestone end: a finished milestone recorded with `mark-built`, its change checked with `check-log`; an observation that did not hold recorded as an `Open` line with its command
  ☐ Engineer Posture: tasks executed and narrated; no Yes/No approval prompts inline
  ☐ Decision Autonomy: elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Replan** → `/magicspec plan`: name it, with the workspace, when an `Open` line says the plan no longer fits. Per `CONSTITUTION.md §5`, this is the user-visible next step after a drift — never propose /magicspec analyze or /magicspec spec proactively.
- **A fault in a task already `Done`** → `/magicspec fix`: the milestone gets the `Open` line that names it.
- **Decompose** → `/magicspec task`: name it, with the workspace, when no task is ready and a milestone not done whose `Needs` are done has no task file.
- **A change that alters specified behaviour** → `/magicspec goal`: the chore lane hands over a change that fails its test against the specifications, with the change as the goal's statement; nothing is written by this workflow.
