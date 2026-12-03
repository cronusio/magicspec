# Simulation Workflow

**Command:** `/magicspec-dev:test [target]` — validates the engine by cognitive simulation and the regression suite (the index `tests/suite.md` with its area files in `tests/suite/`, and `tests/engine.js`).

Debugs engine logic via synthetic "war games". Focus: logic gaps, friction, and AOP.

**Triggers:** *"Dry run"*, *"Test workflow"*, *"Check engine logic"*, *"Find rough edges"*, *"Run tests"*, *"test"*, *"improvise"*

**Scope:**

- **Proactive Validation**: Runs before real-world application to ensure engine changes didn't introduce logical regressions.
- **Scenario Synthesis**: Generates synthetic project states to test edge cases in workflows.
- **Engine Refinement**: Identifies "rough edges" in implementation files.
- **Live Simulation (Improv Mode)**: Full-cycle end-to-end stress test triggered automatically on generic calls.
- **Not for the engine's scenarios**: the user scenarios of the engine — the files under `.magicspec/{workspace}/simulations/` — are run by the user skill's `/magicspec simulate`, which acts as a user would and records each result in the scenario's `Last run`; this command checks the workflow text and the regression suite and runs no scenario. A request to run the scenarios, to walk the user journeys or to explore the engine as a user is handed over in one line naming `/magicspec simulate` (or `/magicspec simulate explore`), and a failed step it finds returns here through `/magicspec-dev fix`. The names of `simulate` and of `test` do not decide this: the object does.

> **Anti-Hallucination Guard:** Simulation is a purely cognitive task for the AI. **DO NOT** create physical test scripts (like `simulate.js`, `simulate.ps1`, etc.). Evaluate test scenarios internally and report results directly to the chat.
> **Executor:** Use `node skills/magicspec/scripts/executor.js <script>` for all automation.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `skills/magicspec/roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5).

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [references/context.md](../../magicspec/references/context.md) as a whole — every section applies unless it names other workflows.
2. **Cognitive Execution ONLY**: **GUARD**: Never write/run physical simulation scripts. Evaluate logic internally (LLM task) and report expected outcomes.
3. **Surgical Fix & Test (C9, C27, C28)**: If friction found → adjudicate it (§5), then apply the fix and write the regression test in the area file of `tests/suite/` that the case's `Workflow` names, with the identifier after `Last` in the index `tests/suite.md` and the index updated in the same run, following the C1 procedure (read first, trace impact, update atomically). No approval prompt: only a C27 whitelist entry stops the run for a question.
4. **Engine Integrity (C14)**: If engine files (`skills/magicspec/`) modified → `node skills/magicspec/scripts/executor.js update-engine-meta`.
5. **No Metrics**: Real-world history/logs are for `skills/magicspec/references/retrospective.md`.
6. **Anti-Fabrication Rule**: `0 rough edges` is a VALID and expected outcome. If the Logic Audit finds no vague terms, no divergent duplicates, and all guards pass — report it as a clean result. DO NOT invent findings to fill the report structure. Every finding MUST include: `file` (exact filename), `line` (exact line number), `evidence` (verbatim quote copy-pasted from the file), and `verification` (the grep/read command used to confirm). Findings without evidence are INVALID and must be rejected by any reviewer.

## Workflow: Validation & Stress-Testing

```mermaid
graph TD
    A[Trigger: Simulate] --> B[Pre-flight: Pre-reqs & Engine Guard]
    B --> C{Select Mode}
    C -->|test or area| D[Execute suite Scenarios: every area, or one]
    C -->|target| E[Cognitive Walkthrough: workflow]
    C -->|empty| F[Improv Mode: Crisis Synthesis]
    D & E & F --> G[Identify Rough Edges & Ambiguity]
    G --> H[Adjudicate, Fix + Append Regression Test]
    H --> I[C14 Enforcement Gate]
    I --> J{Succession: regression?}
    J -->|clean| K[Report & Complete]
    J -->|new issues, round ≤2| H
    J -->|round >2| K
```

### 0. Pre-flight (Mandatory — All Modes)

> **HALT**: Do NOT proceed past Pre-flight until `check-prerequisites` output is recorded in the report. If the command fails, is skipped, or its output is not included verbatim — the entire simulation is INVALID. This is a non-negotiable blocking gate.

1. Run `node skills/magicspec/scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.
    - `ok: true` → proceed to Step 2.
    - `checksums_mismatch` or `ENGINE_INTEGRITY` → **C15 Filter** (see `skills/magicspec/references/init.md` §1). If in-scope → **HALT**. Report: "Engine integrity failure (In-Scope) — resolve before simulating. Hint: run `node skills/magicspec/scripts/executor.js update-engine-meta` to sync checksums, or restore files from origin." Do NOT fall through to any mode.
    - Missing `.magicspec/` → silently execute `skills/magicspec/references/init.md` (do not prompt user), then resume.
2. Read `.magicspec/workspace.json` → resolve active workspace(s) per Context invariant.
3. **Read-Before-Claim Gate** (Grounding Phase): Read ALL workflow files that will be evaluated in the Logic Audit. Record a checklist of files read with their line counts. This phase MUST complete before any analysis begins. Any claim about a file NOT read in this step is automatically INVALID.
    - `test` / `improv` mode: read ALL `skills/magicspec/{workflows,references}/*.md` files + the index `tests/suite.md` and every file of `tests/suite/`.
    - `area` mode (`/magicspec-dev:test {area}`): read the index, that area's file, the workflow body the area is named for and the shipped text its cases cite — not the other areas and not the other workflows.
    - `direct` mode: read only the target workflow file(s).

### 1. Mode Selection

- **Test Suite**: `/magicspec-dev:test test`. Runs all scenarios of every area: the index `tests/suite.md` lists the areas and `tests/suite/{area}.md` holds their cases. If the index is missing **OR** the index and the area files together contain 0 parseable `### T{N} —` scenario headers (corrupted/empty): fallback to Improv Mode automatically; notify user with hint to restore the files from origin.
- **Area**: `/magicspec-dev:test {area}`, where `{area}` is a row of the index (`spec`, `plan`, `run`, `analyze`, `scripts`, …). Runs the cases of that one area and reads only what `area` mode of the Grounding Phase lists, so a run costs what its area costs and not what the suite costs. A workflow name that is also an area keeps its Direct walkthrough of that workflow and adds the cases of the area. A new case goes to the area file of its `Workflow`, takes the identifier after `Last` in the index and is listed there in the same change; no identifier is ever renumbered. Before executing any scenario, run **Suite Integrity** (pre-execution): validate all scenario blocks follow `### T{N} — {name}` format. Report malformed headers (e.g., `:` instead of `—`) and skip the offending entry with a note; remaining valid scenarios proceed normally.
- **Direct**: `/magicspec-dev:test {workflow}` or `/magicspec-dev:test {workflow} {mode}` (e.g., `/magicspec-dev:test spec analyze`). Targets specific logic or sub-modes. Also accepts file paths (e.g., `@/path/to/workflow.md`) — extract the workflow name from the filename.
- **Improv**: Default if 0 args. Synthesize a crisis scenario following the **Crisis Template** (see below) and perform a **Cognitive Walkthrough** of the full SDD chain (Spec→Task→Run) on this imaginary state to find leaks.

### 1a. Crisis Template (Improv Mode Only)

Every synthesized crisis **must** satisfy all of the following structural requirements. If a requirement cannot be met (e.g., single-workspace project), document why it is skipped.

| # | Requirement | Minimum |
| --- | --- | --- |
| CR-1 | **Workflows affected** | ≥2 distinct workflows from {spec, task, run, analyze, rule, init} |
| CR-2 | **Full chain walkthrough** | Trace the crisis through Spec→Task→Run in sequence; do not skip a link |
| CR-3 | **Cross-workspace scope** | If `workspace.json` has >1 workspace, crisis must span ≥2 workspaces |
| CR-4 | **Guard stress** | Crisis must attempt to bypass ≥3 distinct guards (§7 conventions) |
| CR-5 | **Drift vector** | Include ≥1 out-of-band mutation (manual file edit, external tool, or missing file) |
| CR-6 | **Named scenario** | Assign a short descriptive name (e.g., "The Phantom Cascade") for traceability |

**Output format** (present before walkthrough):

```
Crisis: "{CR-6 name}"
  Affected workflows: {CR-1 list}
  Chain: Spec → Task → Run (CR-2)
  Workspaces: {CR-3 list or "single-workspace — CR-3 skipped"}
  Guards targeted: {CR-4 list of C{N} IDs}
  Drift vector: {CR-5 description}
```

### 2. Logic Audit & AOP

Scan the target workflow(s) for:

- **Logical Invariants**: Do the rules in §1-6 contradict any workflow steps in `skills/magicspec/{workflows,references}/*.md`?
- **Ambiguity (C13)**: Does the workflow text rely on agent "judgment" rather than explicit data triggers?
- **Convergence**: Does every logic path lead to a defined `Status` or `Next Step`?
- **Confirmation Bias Check (C24)**: Adopt a **Skeptic** persona for the final pass of the Logic Audit. For each `PASS` result, ask: *"Would this guard actually fire if an agent were rushing to complete a task in Trust Mode (C9)?"* A guard that exists in text but has no HALT keyword and relies solely on LLM compliance is a PARTIAL at best — re-classify if needed.
- **Context Economy**: Token waste in redundant calls or repeated loading.
- **Broken Loops**: Checklists that don't cover the work; steps referenced in diagrams but missing from text.
- **Suite Integrity** (pre-execution in `test` mode, post-synthesis in `improv` mode): Validate all scenario blocks follow `### T{N} — {name}` format **before** executing any scenario (in `test` mode). In `improv` mode: validate after synthesis. In `direct` mode: skipped.

### 3. Skeptic Persona Audit (C24)

- **C24 Gate (Skeptic Persona)**: Challenge `PASS` results for "Context Bleed" bias; prove that guards are robust even against intentional bypass attempts.
- **System Signal**: Return 🟢/🟡/🔴 based on finding severity.

### 4. Next Steps

- Adjudicate and fix every failing finding (§5).
- If logic is sound, explicitly state: "Simulation confirms core guards are robust (Skeptic Persona approved)."

### 5. Reporting & Fixes

- **Individual Audit**: Table with `Dimension | Finding | Outcome (PASS/FAIL/ROUGH EDGE)`.
- **Cognitive Coverage Report**:
  - **Instruction Density** (1-10): Score = `10 - (vague_count + dup_count)`. Minimum 1.
    - **Vague term** (closed list): any of these unquantified qualifiers found in workflow instructions: `"many"`, `"often"`, `"significant"`, `"several"`, `"various"`, `"usually"`, `"mostly"`, `"reasonable"`, `"appropriate"`, `"high-confidence"`, `"crystal clear"`, `"strong/weak tier"`, `"minimal"`, `"substantial"`. Count each unique occurrence per file (not per line).
    - **Duplicate**: same guard or logic rule stated **verbatim or near-verbatim** in two different `.md` files within `skills/magicspec/` (e.g., C14 phrasing in both `spec.md` and `run.md`). Intentional invariant reinforcement (same rule restated in each workflow's "Core Invariants" header) counts as **1 duplicate total** regardless of how many files repeat it — this is by design. Count as duplicate only when the **body text diverges** between copies (sync risk).
  - **Guard Resilience** (1-10): Score = `Guards_Triggered / Guards_Expected × 10`. Classify each guard before testing:
    - **Mechanical guard**: Enforced by `executor.js` or filesystem checks (e.g., `check-prerequisites` catches `checksums_mismatch`). Test: would the script output block the workflow? Score: PASS if yes.
    - **Instructional guard**: Enforced only by LLM instruction text (e.g., C7 "Direct calls to `.sh` not permitted"). Test: does the workflow text contain an explicit **HALT** keyword with a concrete condition? Score: PASS if the HALT condition is unambiguous and testable. Score: PARTIAL if the instruction exists but has no HALT and relies on LLM compliance alone.
    - Report both categories separately: `"Mechanical: {X}/{Y}, Instructional: {A}/{B} ({C} partial)"`.
  - **Invariant Compliance** (1-10): Score = `Rules_Followed / Rules_Applicable × 10`. Cross-check workflow steps against all applicable Core Invariants from the target `.md` file.
- **Adjudication** (per `FAIL` or `ROUGH EDGE` finding, before any edit; evidence decides, not opinion — the first conclusive rung ends the ladder):
  1. *Reproduction*: a script, fixture or static harness check fails today → **DEFECT**.
  2. *Dead end*: a path the engine itself plans is halted by one of its own guards, or a documented outcome cannot be reached → **DEFECT**.
  3. *Contradiction*: two shipped statements, or a statement and its specification, test or documentation page, cannot both hold → **DEFECT**.
  4. *Reading test*: predict the next action for the synthetic state twice — from the literal text alone, and from the intent the specification states (the nearest documented precedent when the specification is silent). Different actions → **AMBIGUITY** (a wording defect); the same action → **NOT A DEFECT**: no change. When the session allows multi-agent runs, the literal reading is taken by a fresh agent that sees only the text and the state. Where the host also exposes a model choice for a run, that agent takes the lowest-capability tier it offers — the one the host itself ranks lowest — because the instructions ship to agents of unknown strength and a text only the strongest reader follows fails elsewhere; where the host exposes none, nothing more is required. The agent returns its predicted action with the engine files it opened and the line range it read of each. A divergence whose cause is a mandatory section the agent never reached is a **structure** finding — the fix candidate is a contents list or a whole-module pointer, not a wording patch — and a divergence from text it did read is an **AMBIGUITY** of wording. A divergence seen only at that tier counts once a second fresh agent of the same tier reproduces it; one that does not reproduce is **NOT A DEFECT**.
  No conclusive rung → **NOT A DEFECT**. A finding that also crosses a trust boundary — a write outside the workflow's scope, external text treated as an instruction, a bypassed integrity check, data lost without a user action — is a **VULNERABILITY**: it is fixed like a defect and named in the report.
- **Fix Selection** — the Consequence Forecast (C27 DA-10) over the candidates *no change*, the *smallest wording patch* and a *structural rule*, each walked through the five scenarios: Expected, Wrong premise (the root cause lies elsewhere), Boundary, Adversarial, Change later. A candidate that fails the reproducing case or the whole harness, or loses a guarantee the text had before, is dropped; then the lowest worst-case cost of being wrong wins, then the lowest cost in Expected, then the fewest sites touched, then an existing mechanism, then the order listed. Exactly one outcome — "cannot decide" is not permitted. When no patch candidate survives, the defect is reported with the failing evidence and nothing is changed. Before the patch, search the exact guard phrase over `skills/magicspec/` (including `roles/`), `docs/` and the specifications for sibling sites; a sibling that repeats the defect belongs to the same patch.
- **Surgical Patch**: apply the winner in the same run; a finding is never handed to the user as a proposal (C9, C28, DA-9). Prove it: the reproducing case fails before the patch and passes after it, `scripts/mutation-check.js` catches each new assertion, and the harness stays green. Running the harness and that driver verifies a fix; it is not a simulation script (Invariant 2).
- **Decision Record (DA-4)**: one line per finding in the report: `[DR] {finding} → {DEFECT | AMBIGUITY | VULNERABILITY | NOT A DEFECT}: {decision} — {winning criterion}. (Override: git restore {files})`.
- **Escalation**: only C27 DA-2 entries stop the run for a question — in this repository chiefly E1 (a destructive or irreversible action) and E4: a fix that needs an amendment of the core constitution (§1–6) is reported with its one recommended wording and is not applied. A fix to a §7 convention goes through the Rule handoff above.
- **C14 Enforcement Gate**: After all patches are applied, verify: were any `skills/magicspec/` files modified during this `/magicspec-dev:test` invocation? If yes → run `node skills/magicspec/scripts/executor.js update-engine-meta` **immediately**, before reporting results. Do NOT defer to end-of-conversation. This is a blocking step — simulation is not complete until checksums match.
- **Succession**: Run `/magicspec-dev:test test` post-fix to ensure 0 regressions. **Max 2 rounds**: if a second Succession pass still finds new failures, report remaining issues and stop — do not loop indefinitely.
  - **Context Bleed Warning**: The LLM that just wrote fixes has inherent bias toward confirming they work. For strictly unbiased results, recommend the user start a **new chat session** and run `/magicspec-dev:test test` independently. Always append this note to the final report: `"⚠ Succession ran in-context. For unbiased verification, run /magicspec-dev:test test in a fresh session."`

## Simulation Completion Checklist

```
Simulation Checklist — {target}
  ☐ Pre-flight: check-prerequisites passed (engine integrity, workspace resolved)
  ☐ Inventory: Instruction density and context economy mapped
  ☐ Consistency: Rules-to-Workflow logical invariants strictly verified
  ☐ Step coverage: All diagrams matched to text; zero undocumented outcomes
  ☐ Confirmation Bias (C24): Skeptic persona applied to re-verify all PASS results
  ☐ Cog-only: Only logic report; no scripts written or executed
  ☐ Cognitive Coverage: Density, Resilience (Mechanical + Instructional), and Compliance metrics reported
  ☐ Adjudication: every finding carries a verdict, its evidence and a [DR] line; no fix waited for approval
  ☐ Suite Integrity: validated (test/improv modes); or skipped (direct mode)
  ☐ C14 Enforcement Gate: checksums regenerated BEFORE reporting (blocking)
  ☐ Succession: ≤2 rounds, 0 regressions on final pass
  ☐ Context Bleed note appended to report
```
