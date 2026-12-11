# Engine Test: Simulation & Debugging of the Engine

This document explains the maintenance workflow `/magicspec-dev test` (`skills/magicspec-dev/workflows/test.md`) for validating and stress-testing the Magic SDD engine. It is the engine's own test, for maintainers; the command that runs a product's user scenarios is `/magicspec simulate`, described in [simulate.md](simulate.md).

## 1. Overview

The Simulation Workflow acts as the "Debugger" for the Magic SDD engine itself. It runs synthetic "war games" against current workflow definitions to find logical gaps, contradictions, or friction points.

**Slash command:** `/magicspec-dev:test [target]`

> **Full implementation:** `skills/magicspec-dev/workflows/test.md` — repository-only file, NOT shipped to end users.
> **Dev-only**: This workflow is for engine maintainers; the runtime engine in `skills/magicspec/` does not contain it.

Key Goals:

- **Logical Verification**: Stress-testing engine logic against hypothetical project states.
- **Workflow Optimization**: Identifying "rough edges" or redundant steps in the SDD process.
- **Regression Testing**: Running a predefined test suite to catch regressions after engine changes.
- **Transparency**: Ensuring all core scripts and automations are properly integrated.

## 2. Core Invariants

The engine enforces 6 mandatory invariants:

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain |
| 2 | **Cognitive Execution ONLY** | Never write/run physical simulation scripts; evaluate logic internally (LLM task) |
| 3 | **Surgical Fix & Test** | If friction found → adjudicate it, then apply the fix and write the regression test in the area file of `tests/suite/` in the same run — no approval prompt |
| 4 | **Engine Integrity (C14)** | Checksums updated after `skills/magicspec/` modifications — blocking gate before reporting |
| 5 | **No Metrics** | Real-world history/logs are for `retrospective.md`, not simulation |
| 6 | **Anti-Fabrication** | `0 rough edges` is a valid outcome; every finding must include file, line, evidence, and verification command |

## 3. Modes of Operation

### 3.1 Direct Simulation

Simulate a specific workflow by name:

```
/magicspec-dev:test spec
/magicspec-dev:test task
/magicspec-dev:test run
```

The agent creates a synthetic scenario, "executes" the workflow logic step-by-step, and identifies rough edges. Also accepts file paths (e.g., `@/path/to/workflow.md`).

### 3.2 Improv Mode (Default)

Run an unpredictable, end-to-end stress test across all workflows:

```
/magicspec-dev:test
```

The agent synthesizes a crisis scenario following the **Crisis Template** and performs a Cognitive Walkthrough of the full SDD chain (Spec → Plan → Task → Run).

#### Crisis Template

Every synthesized crisis must satisfy all structural requirements:

| # | Requirement | Minimum |
| --- | --- | --- |
| CR-1 | **Workflows affected** | >=2 distinct workflows |
| CR-2 | **Full chain walkthrough** | Trace through Spec → Plan → Task → Run in sequence |
| CR-3 | **Cross-workspace scope** | If >1 workspace, crisis must span >=2 |
| CR-4 | **Guard stress** | Attempt to bypass >=3 distinct guards (rules of the constitution or of a workflow) |
| CR-5 | **Drift vector** | Include >=1 out-of-band mutation (manual edit, missing file) |
| CR-6 | **Named scenario** | Assign a short descriptive name for traceability |

### 3.3 Test Suite

Run the full predefined regression test suite:

```
/magicspec-dev:test test
```

Reads the index `tests/suite.md` and every area file in `tests/suite/`, and executes all predefined scenarios. If the index is missing, falls back to Improv Mode automatically.

To run one area only, name it:

```
/magicspec-dev:test spec-intake
```

This reads the index, that area's file and the text its cases cite, and not the other areas.

## 4. Pre-flight (Mandatory — All Modes)

Engine integrity verified via `check-prerequisites`. If checksums mismatch in-scope → **HALT** — simulating tampered files produces unreliable results.

**Read-Before-Claim Gate**: All workflow files that will be evaluated are read and checksummed before any analysis begins. Any claim about a file not read in this step is automatically invalid.

## 5. Logic Audit & AOP

The engine scans target workflows for:

- **Logical Invariants**: Do the rules of the constitution contradict any workflow steps?
- **Ambiguity (C13)**: Does the workflow rely on agent "judgment" rather than explicit data triggers?
- **Convergence**: Does every logic path lead to a defined next step?
- **Context Economy**: Token waste in redundant calls or repeated loading.
- **Broken Loops**: Checklists that don't cover the work; steps in diagrams but missing from text.
- **Suite Integrity**: Validated in test/improv modes; skipped in direct mode.

## 6. Skeptic Persona Audit (C24)

After the Logic Audit, the engine adopts a **Skeptic** persona for a final pass:

- For each `PASS` result, asks: *"Would this guard actually fire if an agent were rushing in Trust Mode (C9)?"*
- A guard that exists in text but has no HALT keyword and relies solely on LLM compliance is reclassified as PARTIAL.
- Challenges results for "Context Bleed" bias — proves guards are robust even against intentional bypass.

## 7. Cognitive Coverage Metrics

Three quantified metrics are reported:

| Metric | Formula | What It Measures |
| --- | --- | --- |
| **Instruction Density** (1–10) | `10 - (vague_count + dup_count)` | Unquantified qualifiers and divergent duplicates |
| **Guard Resilience** (1–10) | `Guards_Triggered / Guards_Expected × 10` | Mechanical (script-enforced) vs Instructional (LLM-text) guards |
| **Invariant Compliance** (1–10) | `Rules_Followed / Rules_Applicable × 10` | Workflow steps vs applicable Core Invariants |

**Vague terms** (closed list): "many", "often", "significant", "several", "various", "usually", "mostly", "reasonable", "appropriate", "high-confidence", "crystal clear", "strong/weak tier", "minimal", "substantial".

## 8. Rough Edge Correction

If simulation reveals a logical flaw, the engine decides and fixes it in the same run — a finding is never handed to you as a proposal:

1. **Adjudication**: evidence decides, rung by rung, until one is conclusive — *Reproduction* (a script, fixture or harness check fails today), *Dead end* (the engine's own plan is halted by its own guard), *Contradiction* (two statements, or a statement and its specification, test or page, cannot both hold), *Reading test* (the literal text and the specification's intent predict different actions). The outcome is **DEFECT**, **AMBIGUITY**, **NOT A DEFECT** (no change) or **VULNERABILITY** (a trust-boundary crossing, named in the report).
2. **Fix Selection**: the Consequence Forecast (DA-10) walks *no change*, the smallest wording patch and a structural rule through five scenarios — expected, wrong root cause, boundary, adversarial, change later. A candidate that fails the reproducing case or the harness, or loses an earlier guarantee, is dropped; then the lowest worst-case cost of being wrong wins, and exactly one does. Sibling sites are searched before the patch.
3. The winner is applied together with a new regression test in the area file of `tests/suite/` (listed in the index `tests/suite.md`), and proven: the reproducing case fails before the patch and passes after it, mutation controls catch each assertion, the harness stays green.
4. **C14 Enforcement Gate**: Checksums must be regenerated **before** reporting (blocking step).
5. **Succession**: Run `/magicspec-dev:test test` post-fix. Max 2 rounds — if second pass still finds new failures, report remaining issues and stop.

Each finding is reported as one Decision Record line, `[DR] {finding} → {verdict}: {decision} — {criterion}. (Override: git restore {files})`. When no fix candidate passes the harness, the defect is reported with the failing evidence and nothing is changed. Only a destructive or irreversible action, or a fix that needs an amendment of the core constitution, stops the run for a question.

> **Context Bleed Warning**: The LLM that just wrote fixes has inherent bias toward confirming they work. For unbiased verification, the engine recommends starting a new chat session and running `/magicspec-dev:test test` independently.

## 9. Maintenance

- **Post-Change Verification**: Simulation is mandatory after any significant `skills/magicspec/` modification.
- **Cross-Platform Check**: Every simulation verifies script calls use the universal `node executor.js` wrapper.
- **Regression Suite**: After major engine changes, run `/magicspec-dev:test test` to verify all scenarios pass.
- **Engine scenarios**: beside the suite the engine has user scenarios of its own, written as in any project — journeys a developer takes through an installed engine, in the `simulations/` folder of the engine's workspace (`.magicspec/{workspace}/simulations/`), one file per area. `/magicspec simulate` runs them, live only in a disposable project that holds its own copy of the engine and never in this repository's own state folder. The two divide the work: a scenario is judged against what a specification states and walks a journey across commands; a case of the suite is judged against what a workflow body says under a synthetic state and checks one guard, and `/magicspec-dev:test` repairs a failure in the same run. Neither restates the other. A failed scenario step ends the `simulate` run with `/magicspec fix` as its one next step, as in every project; in this repository the person repairs it through `/magicspec-dev fix`, the entry for error feedback about the engine (lint findings and a failure in another platform's build log included), which reproduces the step in a disposable copy of the engine, repairs the shipped folder and leaves the `simulate` run of the area to close the finding.

## Sync Note

Synchronized with engine workflows on 2026-10-29 (v3.0.0).
