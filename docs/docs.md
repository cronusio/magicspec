# Docs — The Product's Documentation

This document explains the Docs workflow: the command that writes and checks the documentation of the product, one kind per call.

## 1. Overview

**Triggers:** *"Update the docs"*, *"The docs are out of date"*, *"Document this feature"*, *"Write the documentation for"*, *"Write a guide for"*, *"Draw a diagram of"*, *"Add a diagram to the docs"*, *"Write the release notes"*, *"What changed between these versions"*, *"Write a migration guide"*, *"Write the setup guide"*, *"Write the contributing guide"*, *"Add an issue template"*, *"Add a pull request template"*, *"Make an HTML version of the docs"*.

**Slash command:** `/magicspec docs [kind]`

> **Full implementation:** `skills/magicspec/workflows/docs.md` — the engine reads this file before executing any steps.

With no kind it runs `sync` over the whole documentation.

| Kind | What it writes |
| --- | --- |
| `sync [{page, folder or feature}]` | Corrects the facts and diagrams a change made stale, and reports coverage |
| `write {feature or topic}` | One page about a feature or a topic; `--kind overview`, `guide` or `reference` |
| `diagram {subject}` | A diagram of a flow, a structure, a sequence, a state machine or a data model, in the project's own format |
| `notes {from}..{to}`, `notes {feature}` | Release notes for a span of changes, or for one feature |
| `migration {from} {to}` | The guide for the breaking changes between two versions |
| `onboarding` | The setup guide, the contributing guide and the issue and pull-request templates |
| `--html` | The pages in HTML form as well |

## 2. What It Writes

Only pages: every fact is checked against the code before it is written, and a page never names the project's own records (its specifications, plan, tasks or state folder). It writes no source code, test, record or `CHANGELOG.md`, and a defect found while documenting goes to `fix`.

## 3. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Sync** (`sync.md`) | Regenerates the blocks derived from the engine's own sources; `docs` writes the product's pages |
| **Goal** (`goal.md`) | Hands a named document, or a breaking change with no migration guide, to `docs` |
| **Ship** (`ship.md`) | Carries the pages out; owns `CHANGELOG.md` |

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) the features are read from the units of the set. A page never cites a unit by its address or a file of the set.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.34).
