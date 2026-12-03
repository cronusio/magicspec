# Measure — Scoring the Project

This document explains the Measure workflow: the command that scores the health, security and performance of a project, each against its baseline.

## 1. Overview

**Triggers:** *"Measure the project"*, *"How healthy is the project"*, *"Health check"*, *"Security audit"*, *"Check the security"*, *"Is it fast enough"*, *"Measure performance"*, *"Benchmark this branch"*, *"Score the project"*.

**Slash command:** `/magicspec measure [kind]`

> **Full implementation:** `skills/magicspec/workflows/measure.md` — the engine reads this file before executing any steps.

With no kind it measures all three, one after the other, each with its own report.

| Argument | What is measured |
| --- | --- |
| `health` | The project's own checks (build, tests, linter, formatter in check mode, type check, audit) and the debt register |
| `security` | The code, the dependencies, the build pipeline and the use of AI services; each finding with its place, an exploit scenario and a remediation |
| `performance` | The paths the specifications name with a figure; the page loads of a web application when none is named |
| `--baseline` | Keeps this run as the new baseline of each kind it measured |
| `--branch {ref}` | With `performance`: the branch against the commit it left |

## 2. What It Produces

Each kind is scored from 0 to 100, with its deductions, its change since the last run and its distance from the baseline. The reports are `.magicspec/{workspace}/measures/{kind}.md`, and `measures/debt.md` holds the debt register that `plan` reads. It writes nothing else: a check that would rewrite tracked files is never run in that form, and nothing is asked.

## 3. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Fix** (`fix.md`) | Takes a finding that is a defect |
| **Run** (`run.md`) | Its chore lane takes a finding that changes no specified behaviour |
| **Simulate** (`simulate.md`) | Runs the product's user scenarios; `measure` scores, it runs no scenario |
| **Ship** (`ship.md`) | `watch` probes against the last measurement |

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) the figures of `performance` are the ones the units of the set state, cited by address in the report. A finding that needs a unit changed is handed to `fix`.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.35).
