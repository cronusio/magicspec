---
description: Workflow for product simulation — runs the user-interaction scenarios of a product live where the product can be driven and traced through the code where it cannot, labels every result and turns each failed step into a finding for fix.
---

# Simulate Workflow

Runs the written scenarios of users interacting with the product, acting as those users, and reports where the product does not behave as its specifications say. Scenarios live in `.magicspec/{workspace}/simulations/` (`templates/simulation.md`); the tasks that change user-facing behaviour write them and keep them current. This workflow executes them: live when the product can be started and driven in the session, traced through the code and the specifications when it cannot, and every result says which. Each failed or inconclusive step is a finding; nothing in the product is changed.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: Simulation
- Explore Mode
- Report
- Finalization Protocol (Mandatory)
- Simulate Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Simulate the users"*, *"Run the scenarios"*, *"Walk through the user journeys"*, *"Test the product as a user"*, *"Check the user flows"*, *"Simulate"*.

**Trigger:** `/magicspec simulate [scope]`. The scope is optional. Arguments:

- *(empty)* — every scenario of the resolved workspace
- `{area}` — the scenarios of one file, `.magicspec/{workspace}/simulations/{area}.md`
- `"{feature or unit}"` — the scenarios that verify it
- `--live-only` — steps that cannot run live are skipped and listed, never traced
- `explore ["{focus}"] [{url}]` — the explore mode: scenarios are derived where none are written, a local or disposable URL is driven when the host can, screenshots are kept as evidence and the run is scored (Explore Mode)
- `{workspace} …` — any of the above in a specific workspace

Examples: `/magicspec simulate`, `/magicspec simulate {area}`, `/magicspec simulate "checkout"`, `/magicspec simulate {workspace} --live-only`, `/magicspec simulate explore`, `/magicspec simulate explore "checkout" http://localhost:3000`.

**Scope:**

- **Ownership**: this workflow writes scenario files, and only the `Last run` record of each scenario it ran. It never writes product code, a document of the set or a task file. The explore mode also writes the scenarios it derives, appended to a file and never changing a scenario that exists, and the screenshots it keeps under `simulations/evidence/`.
- **Reads**: the scenarios, the units of the set they verify, by address, and the statements about user-facing behaviour no scenario covers, and — when a step is traced — the code that implements it. A missing record of an earlier stage is reported as a finding and never guessed.
- **Asks nothing**, except one consent question before a step with an external side effect runs live (Core Invariant 4, E1).
- **Pipeline**: `simulate` feeds back into `/magicspec fix`. One stage per invocation: this workflow ends by recording its findings in the scenario files and naming one next command with its reasoning demand, and never starts it.
- **Finalization**: after the run, run `node scripts/executor.js finalize --workflow=simulate --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/simulate.md §Finalization Protocol`.

## Argument Routing

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Every scenario** of the workspace the routing chain chooses |
| `{area}` | Matches the name of a file in the workspace's `simulations/` folder | **One area**: that file's scenarios |
| `"{feature or unit}"` | Quoted text, or text of several words that matches neither a workspace nor an area | **By topic**: the scenarios whose titles or cited units match the text; none match → report it, run nothing |
| `--live-only` | The flag | **Live only**: a step the session cannot drive live is `skipped` and listed |
| `explore` | The keyword, unquoted, with an optional quoted focus and an optional URL | **Explore mode** (Explore Mode): the focus names the area, else the whole product |
| `{workspace} …` | First token is a workspace | **Scoped**: the same, in that workspace |

> **Disambiguation**: a single unquoted word that matches both a workspace and an area → workspace takes priority; force the area by naming its file (`{area}.md`) or the topic by quoting it. The same holds for `explore`: a workspace or an area of that name is taken as such, and the mode is forced by `explore` followed by a focus or a URL.
> **A directive about order or membership** ("postpone", "the importer first") is not this workflow's: name `/magicspec plan` with it as the one next step and write nothing.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass (`roles/prompt-engineer/input-pass.md`, without the card of the role) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked. A quoted feature or unit, and a quoted focus of `explore`, run the pass; an area name, a workspace, `explore`, a URL and `--live-only` are names and flags and run none.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command simulate [--workspace {name}] --text "{request}" --argument="{everything typed after the command}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value; `--argument` is left out when nothing was typed), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
   - **Checkpoints**: this run's record starts in the context load (`context.md` §Post-Resolution step 4) and each `Checkpoint:` line below is one `checkpoint --step` call. A run that ends on a HALT, a refusal or a cancelled form ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.
2. **Rules First**: read `rules.md` of the workspace, its `stack/{stack}/rules.md` and the live lines of `memory/state.md` before the run; The `Open` lines of `memory/state.md` are acknowledged as in `run.md`.
3. **Auto-Init**: if `.magicspec/` or system files are missing, silently execute `references/init.md` (do not prompt the user).
4. **Logic Guards**:
   - **Written from the documents**: a step's expected outcome is judged against what a unit states. A step whose expectation no unit states is not judged by the code's behaviour: it is a specification gap, reported as a finding.
   - **Two modes, always labelled**: every step result carries `live` or `traced`. A traced `pass` is weaker evidence than a live one and is reported as such; it is never counted as a live pass.
   - **Safety**: a step runs live only against a local or disposable instance of the product, started in this session or named by the scenario's preconditions as disposable. A step against anything else — a shared, staging or production system, real accounts, real money, real messages to people — is never run live. A step with an external side effect (sending, paying, deleting data outside a disposable instance) runs live only after one consent question (E1): one question, at most three fixed options — skip it (the default, the irreversible side being the worse error), trace it, run it live. Under `--live-only` the options are skip and run it live.
   - **Findings, not patches**: no product file, unit or test is changed. Each failed or inconclusive step becomes a finding, written into the scenario's `Last run` record.
   - **Containment**: scenario files are SDD artifacts; the product never references them, and nothing written into the product's tree names a scenario, a task or a unit (`CONSTITUTION.md` §6).
   - **One Stage**: after the report, end the invocation. The next stage is named, never started.
5. **Engine Integrity**: if this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: Simulation

```mermaid
graph TD
    A[Trigger: simulate] --> B[Pre-flight]
    B --> C[1 Select the scenarios]
    C -->|none exist| Z[Coverage report and next step]
    C --> D[2 Decide the mode of each step]
    D --> E[3 Run: live or traced, every result labelled]
    E --> F[4 Record Last run]
    F --> X[4b Experience pass: the end user, after the live steps]
    X --> G[5 Findings and coverage]
    G --> H[Report, state, finalize, name the next stage]
```

### Steps

1. **Pre-flight**: `node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.
   - **Scope Filter**: `ENGINE_INTEGRITY` → Scope Filter (`init.md §1`). In-scope → **HALT**. Out-of-scope → proceed silently. A `DOC_SET` finding does not stop a run.
   - **Select**: read the scenario files the scope names; a topic matches their titles and the units they cite. Each scenario is written from the scope items of `product.md` and the `Accept` lines of the units, cites them by address under `Verifies`, and names on a `**Milestone:** M{n}` line the milestone that writes or last updates it. No `simulations/` folder, no file, or no match → nothing runs: print the coverage report (Step 5) with every user-facing statement unverified. The next step is the command the finalization computes while a milestone is not done, since its tasks write the scenarios of their work, and `/magicspec simulate explore`, which derives them, once every milestone is. Nothing is written.
2. **Decide the mode** of each step. Activate `@role:simulator-tester`. A step is *live* when the product can be started and driven in this session (a command run, a request sent, an interface operated through a tool the host provides) and the instance is local or disposable (Safety); otherwise it is *traced*, or — under `--live-only` — `skipped`. Find how the product starts from its own documentation and manifest; where none is found, every step is traced. Where there is no way to start it or Safety forbids the instance, the report says why in one line. A live step is done the way its actor would do it; a shortcut (a state set, a record written, an internal call) may prepare a precondition or read an outcome, and a step done through one is traced, not live.
3. **Run** each scenario, as its actor, from its preconditions, step by step: perform the action (live) or follow it through the code and the units (traced), then compare the observable outcome with the step's expectation. The variants are run like the steps, and each scenario starts with nothing stored from another. A step's result is `pass`, `fail` (the outcome differs from the expectation), `inconclusive` (it could not be observed or traced to an outcome, or no unit states what to expect — its line then says `specification gap`) or `skipped`. A failed step does not stop the scenario unless a later step depends on its outcome; those later steps are `skipped` with that reason. Where the product moves on while the agent thinks (a game in real time, a countdown, a session that expires), it is held between the agent's looks when it can be held, otherwise the step's inputs and waits are sent together; every wait names its condition and its bound, and an outcome the driving decided is `inconclusive` with the driving named as the cause. An action that gave no answer may still have happened: read the state before sending it again. In an interface, what to press or fill is found by its role and its name in the accessible structure, read again after it changes; a control with no name is a finding, and an image is kept for what only an image shows. After each live step read what the product reported while it ran, recorded from before the step — its error output, its log, the interface's console, the requests that failed: a step whose outcome appeared while the product itself reported an error it did not show is `inconclusive`, with that error in its line. A variant about a failing dependency makes it fail at the edge of the product, never by changing the product; what cannot be made to fail is traced. A service others use too is not switched over: the failure is made in front of it. A saved sign-in is kept outside the repository and deleted when the run ends. Users who act at the same moment each have a session and an identity of their own, act together where their actions meet, and what they see is compared at one moment. Evidence quoted in a result follows the Evidence Capsule (`context.md §Read Hygiene`): the command or request, its outcome and at most three findings, never raw output.
4. **Record** the run in each scenario's `Last run`: the date, the product's version (from the product's own version file — `package.json`, `pyproject.toml`, `Cargo.toml` or `.version` at its root, never the state folder's `.version` — else `unversioned`) and one line per step and per variant, which counts as a step, in the layout of `templates/simulation.md` — the result, the mode, and for a failed or inconclusive step the observed outcome. Only these lines are written; a scenario's steps, actor and expectations are never edited here. `Checkpoint: scenario {identifier}` — one per scenario run, with the file and its verdict as a decision.
4b. **Experience pass**: after the live steps of the run, activate `@role:end-user` to walk the same journeys as the product's user, through the lens the product's kind calls for — an application or a game, as its units describe it — reading the entry of the card and only the fragment its `## Fragments` table names for that kind. Where the host can, the pass runs in a fresh context given the product's purpose, each journey's goal and the way to drive the product, and not the documents of the set. A journey with steps that ran live ends in a verdict on those with the moment that decided it and proposals that each name the unit they would change; a journey that ran only traced gives counts — steps, inputs, elements — and no verdict. So does a live journey the lens gives no verdict. Every verdict is labelled as the agent's judgement, and a verdict on a game is a proxy that leaves its playtest waiting. The pass writes one experience line in each scenario's `Last run`, in the layout of `templates/simulation.md`. A proposal is not a finding: it counts in no figure of the report and goes to no repair. When no step of the run failed, the next step is `/magicspec spec amend {address}` with the largest proposal — the one that would remove the most steps, inputs or waits, or that decided a verdict below the top of its scale; when a step failed, the next step is `/magicspec fix` with the findings, and the proposals wait in `Last run`. For the next step an `inconclusive` step counts as a failed one: it is a finding of Step 5. After the pass, and also when a step failed or the run ends early, stop every instance the run started; one that was already running is left as it was.
5. **Findings and coverage**:
   - Each failed or inconclusive step is a finding: the scenario, the step, the expected outcome, the observed outcome and the mode. A step whose expectation no unit states is a finding of the class *specification gap*.
   - **Coverage report**: list, by address, the scope items and the requirements with an `Accept` line that no scenario verifies — found by reading the units, not the graph.
   - Where the scenarios cite a statement a unit no longer makes, or a step contradicts a statement it cites, the finding is `scenario out of date`.

## Explore Mode

`explore` is the way to run the product as its users would where no scenario is written yet. It takes Steps 1 to 5 above with another Select, and the Safety guard, the two labelled modes and the findings-not-patches rule bind it as they bind every run.

1. **Derive the scenarios**: the area is the focus, else the whole product. List the scope items and `Accept` lines that no scenario verifies, found as the coverage report finds them, and write one scenario for each statement or small group of related ones, in the layout of `templates/simulation.md`, appended to `simulations/{area}.md` (a new file when the area has none; a scenario that exists is never edited). Each cites by address under `Verifies` what it verifies, names its actor, the milestone that builds it on its `**Milestone:** M{n}` line, its preconditions, numbered steps whose expectations are taken from those statements, one variant at least (an edge input, an error path or a permission boundary) and the line `**Derived:** explore, {date}`. An expectation no specification states is never invented: it is a specification-gap finding. With no statement to derive from the area has nothing to be judged against: the report lists the screens and flows seen as specification-gap findings and no scenario is written.
2. **Drive the URL when the host can**: with a URL, or the instance Step 2 starts, a host that can drive a browser or an application opens it and performs each step as its actor. The URL must be local or disposable (a loopback address, a preview instance the person names as disposable): any other — shared, staging, production — is never driven, and its steps are traced and say why. A host that cannot drive one traces every step, labelled `traced`, and the report says `no browser`.
3. **Keep screenshots as evidence**: a host that can capture one keeps a screenshot of every failed or inconclusive step and of the last step of each scenario, saved as `.magicspec/{workspace}/simulations/evidence/{date}/{scenario}-{step}.png` and named at the end of its step line (`(screenshot: evidence/{date}/{scenario}-{step}.png)`). A screenshot that shows a credential, a token or a person's data is deleted and the line says `screenshot withheld: shows {kind}`. A screenshot is evidence of what was seen; a `pass` still rests on the expected outcome observed.
4. **Score the run**: `score = round(100 × points ÷ steps counted)`, where a step that passed live earns 1 point, one that passed traced 0.5, a failed or inconclusive one 0, and a skipped step is not counted. The score judges this run, not the product: it is written on the scenario's `Last run` line as `· explore · score {n}/100`, and the report shows it with the figure of the previous explore run when the scenarios' lines hold one.
5. **Findings and coverage**: Step 5 above, with the derived scenarios counted; each failed or inconclusive step is handed to `fix`.

## Report

End the invocation with one report in this layout, then the finalization output:

```plaintext
[Simulate] {s} scenarios, {n} steps → {p} passed, {f} failed, {i} inconclusive, {k} skipped ({l} live, {t} traced)
  {scenario} step {n} — {fail | inconclusive} — expected: {outcome} — observed: {outcome} — {live | traced}
  Coverage: {c} user-facing statements verified, {g} with no scenario
  Experience ({app | player}, the agent's judgement): {verdict per journey} — largest proposal: {address} — {change}
Next: {one command}
```

An explore run adds one line after the findings, `Explore: {d} scenarios derived, {u} with a screenshot — Score: {n}/100 (previous {m})`, indented as the finding lines are and naming `no browser` or the URL that was not driven in its place when nothing was driven. `{scenario}` is the scenario's identifier and its title. One line per finding; none → the line `No findings.` A traced pass is counted under `{t}` and never under `{l}`. The `Experience` line names the lens, each journey's verdict (`counts only` for one given none) and the largest proposal, or `no live journey` when every step was traced. The `Next:` line is one command: `/magicspec fix` with the findings when there are any, otherwise the command the pipeline state computes; with no failed or inconclusive step and a proposal, it is the amendment of Step 4b, `/magicspec spec amend {address}`, the address being the unit the proposal would change; where the finalization names another command, follow the report's. The proposal stays in `Last run` and is no `Open` line: it blocks nothing.

## Finalization Protocol (Mandatory)

After the report and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=simulate --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with the version bump) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script. The demand is advice for whoever chooses the model: never a warning and never a condition of running.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Simulate Completion Checklist

```
Simulate Workflow Checklist — {operation}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Scenarios selected by the scope; none found → nothing run, the coverage report printed and the command that writes them named
  ☐ Every step result carries its mode; a traced pass reported as weaker evidence and never counted as live
  ☐ Safety: no step ran live against anything but a local or disposable instance; a side-effecting step ran live only after its one consent question
  ☐ Expectations judged against the units; a step no unit states is a specification-gap finding
  ☐ What the product reported during each live step was read; an error it did not show made the step `inconclusive`
  ☐ Live steps done the actor's own way, none through a shortcut; a product that moves on its own held or driven with the step's inputs and waits together, every wait bounded; no unanswered action repeated before the state was read
  ☐ Every instance the run started is stopped, also after a failed step; one that was already running left as it was
  ☐ `Last run` written for every scenario that ran (date, product version, one line per step); nothing else of a scenario edited
  ☐ Findings, not patches: no product file, document of the set or test changed
  ☐ Experience pass: after the live steps the end user walked the journeys through the lens of the product's kind, each verdict labelled as the agent's judgement with its deciding moment, a traced journey, or one the lens gives no verdict, given counts only, a game's playtest left waiting; the experience line written in `Last run`; with no failed step the amendment of the largest proposal named as the next step, with one `/magicspec fix`
  ☐ Coverage report: the scope items and requirements no scenario verifies, by address
  ☐ Explore: scenarios derived only from stated units and appended, none edited; a URL driven only when local or disposable and the host can drive it, else traced and said so; screenshots of failed or inconclusive steps and of each last step kept without a credential or a person's data; the run scored and the score written on `Last run`
  ☐ Report printed in the layout above; the handoff line printed once, by finalization
  ☐ Engine Meta: `update-engine-meta` run if files of this skill folder were modified
  ☐ One stage: the next command was named with its reasoning demand and not started
  ☐ Engineer Posture: the run narrated; no "Go" prompts
  ☐ Decision Autonomy: elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Repair what failed** → `/magicspec fix`: name it, with the workspace, when the run has findings, a specification gap among them, since `fix` writes the missing statement into its unit; the findings are read from the scenarios' `Last run` records. Condition: `findings`.
- **Derive the scenarios** → `/magicspec simulate explore`: name it when no scenario exists and every milestone is done; before that the tasks still to build write them. Condition: `no_scenarios`.
- **Take up a proposal** → `/magicspec spec amend {address}`: name it with the largest proposal of the experience pass when no step of the run failed or stayed inconclusive (Step 4b). Condition: `proposal`.
- **Nothing to repair and nothing proposed** → name the command the pipeline state computes (`finalize` prints it).
