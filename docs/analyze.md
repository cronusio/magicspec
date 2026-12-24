# Analyze — Project Analysis Workflow

This document explains the Project Analysis workflow for auditing a project against its documents and writing the documents from existing code.

## 1. Overview

The Analyze workflow bridges the gap between an existing project and the SDD system. It audits the document set of a workspace against the code, and for a project that has code and no documents it writes the set from the code.

**Triggers:** `/magicspec analyze [arg]`, *"Ventilate"*, *"Analyze project"*, *"Scan project"*, *"Re-analyze"*.

**Slash command:** `/magicspec analyze [arg]`

> **Full implementation:** `skills/magicspec/workflows/analyze.md` — the engine reads this file before executing any steps.

Key Goals:

- **Discovery**: detect the tech stack, architecture and key modules from existing code.
- **Writing from code**: `first-time` writes the documents of a project that has none.
- **Re-Analysis**: compare the evolved code with the documents to find gaps and drift.
- **Ventilation**: audit of the set, the map, engine integrity and containment.
- **Safety**: the audit writes no document of the set and no product file.

## 2. Core Invariants

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain |
| 2 | **Auto-Init** | Silently creates the `.magicspec/` structure if missing |
| 3 | **Read-Only** | The audit writes no document of the set and no product file; only deterministic engine-config drift is repaired, and narrated |
| 4 | **Depth Control** | <50 files: auto-scan; 50–500: Full, narrated; >500: Focused or Quick chosen by forecast, narrated, nothing asked |
| 5 | **Gitignore Safety** | Read `.gitignore` before any scan; exclude matched paths |
| 6 | **Engine Integrity** | Checksums validated and updated after any change of the engine folder |

## 3. Argument Routing

| Input | Mode | Behavior |
| --- | --- | --- |
| *(empty)* | Full | Mode C (Ventilation) of the resolved workspace |
| `{workspace}` | Workspace | Mode C scoped to that workspace |
| `"text"` | Focused (D) | Targeted analysis on a specific area or concern |
| `{workspace} "text"` | Workspace + Focus | Mode D scoped to the workspace |
| `first-time` | First-time (A) | Writes the documents of a workspace with code and no `product.md` |
| `graph [visualize]` | Graph | The specification knowledge graph ([graph.md](graph.md)) |

```
/magicspec analyze                             # Full project audit
/magicspec analyze {workspace}                 # Scoped to one workspace
/magicspec analyze "check API coverage"        # Focused analysis on APIs
/magicspec analyze first-time                  # Write the documents from the code
```

> **Disambiguation**: If an unquoted word matches a workspace name, the workspace takes priority. Wrap it in quotes to force focus interpretation.

## 4. Analysis Modes

### Mode A — First-Time Analysis

*Trigger: `/magicspec analyze first-time` — the step an audit names for a workspace with no `product.md`.*

The code is the source: the engine writes `product.md`, `rules.md` and `spec/`, reviews them with a reader of another stack, writes the stack layer, plans it and writes its tasks. Instead of building, it replays every task's `Done when` against the existing code. What holds is recorded as done; what fails or cannot be observed is an `- Open:` line. A rule of the domain is written with its values; what only a comment claims, and what the code does that looks like a defect, are `- Open:` lines with the question that settles them, never intended behaviour. No product file is changed.

### Mode B — Re-Analysis (Delta Mode)

*Trigger: the workspace has documents and the request asks what drifted.*

Checks the set, compares the map with the code and reads whether the behaviour a built unit states still holds where its code changed, then reports what drifted since the documents were written.

### Mode C — Project Ventilation (Deep Audit)

*Trigger: `/magicspec analyze`, `/magicspec analyze {workspace}`, "Ventilate".*

1. **Self-Check**: compare the engine folder against its `.checksums`.
2. **Engine Surface**: command table against workflow files, command mentions, settings nobody reads, broken links.
3. **The Set**: `check-docs`, each finding with the stage that owns it (`spec`, `plan` or `task`).
4. **The Map and the Code**: `analyze-coverage` — a requirement no task observes or no scenario checks, a mapped file that is missing, a file with no map row.
5. **Drift**: where the code of a built unit changed, whether its behaviour still holds.
6. **Containment**: references from product files into the SDD records (`SDD_REFERENCE_LEAK`), and product builds, CI or packaging that depend on the engine (`SDD_SCAFFOLD_COUPLING`).
7. **Quality and Coherence**: a prompt-quality sweep of the AI-facing texts and a cross-document check for contradictions, duplicated definitions, interaction gaps and ordering conflicts.
8. **Graph and Boundaries**: the knowledge graph's god nodes, wiki staleness, workspace boundary alignment and, with more than one workspace, folders no workspace's `scope` covers — also beside the scoped ones, such as `packages/shared/` next to `packages/api/`.
9. **Rule Validation**: the code is checked against the rules, and retirement candidates are reported as advisories — `RULE_RETIRE_CANDIDATE` and `RULE_BLOAT`. Analysis never edits a rule.

### Mode D — Focused Analysis

*Trigger: a quoted text or a word that is no workspace name.*

Narrow analysis of the area the text names, matched against folder names, unit titles and module names. No match ends with a suggestion to narrow it.

## 5. Pre-Advisory Audit (Auditor Persona)

Before generating recommendations, the engine adopts an **Auditor** persona to review all findings:

- **Severity Calibration**: Is each finding classified at the correct severity?
- **Systemic Pattern**: Do multiple findings point to a single root cause?
- **Blind Spots**: Are there directories that should have been flagged but weren't?

## 6. Advisory Report

Appended to every analysis report, with actionable recommendations and the command for each. The engine snapshot in `workspace.json` is written only here, so the next session knows which engine version the project was last checked against.

## 7. Workspace Targeting

Pass a workspace name to scope the analysis; otherwise it resolves through the standard priority chain. The analysis respects the `scope` of the workspace in `workspace.json`.

## 8. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Spec** (`spec.md`) | Partner — drift in a unit is amended there |
| **Plan** and **Task** | Own the findings of `plan.md` and the task files |
| **Rule** (`rule.md`) | Consumer — analysis writes no rules; it only names candidates and retirements |

## Sync Note

Synchronized with engine workflows on 2026-12-24 (v4.1.273).
