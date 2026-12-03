# Ship — Delivering Finished Work

This document explains the Ship workflow: the command that carries finished work out of the working tree, one stage per call, and the one way back.

## 1. Overview

**Triggers:** *"Commit this"*, *"Commit my changes"*, *"Push"*, *"Open a pull request"*, *"Take over this pull request"*, *"Merge it"*, *"Land the pull request"*, *"Is it still working after the deploy"*, *"Cut a release"*, *"Release a patch"*, *"Tag the release"*, *"Revert that"*, *"Go back to the last good commit"*, *"Ship it"*.

**Slash command:** `/magicspec ship [stage]`

> **Full implementation:** `skills/magicspec/workflows/ship.md` — the engine reads this file before executing any steps.

With no stage it takes the one the state calls for: uncommitted changes → `commit`; commits the remote lacks → `push`; a pushed branch with no pull request → `pr`; an open pull request → `land`.

## 2. The Stages

| Stage | What it does |
| --- | --- |
| `commit ["{message}"]` | Runs the project's tests, scans the change for secrets, splits it into commits that each build, and commits in the project's message convention |
| `push` | Pushes the current branch; never forced |
| `pr [{number}]` | Opens the pull request of the branch, warning (never refusing) on open tasks or a missing review; with a number, takes over that pull request on a new branch |
| `land [{pull request}]` | Merges once the required checks pass; a merge that starts a deploy asks consent first |
| `watch [{url or command}]` | Probes the product against the last measurement and names `revert` or `fix` for a confirmed failure |
| `release [patch\|minor\|major]` | Raises the version, writes the changelog, prepares the packages and tags locally; publishing asks consent |
| `revert {commit, tag or state}` | Goes back by a new commit, never by rewriting history |

Consent is asked only before publishing and deploying; naming a stage is the request for what it does. Ship writes version-control state and, in `release`, the version and `CHANGELOG.md`; it writes no code, test or record.

## 3. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Run** and **Fix** (`run.md`, `fix.md`) | Build and repair what `ship` carries; a failing test in `commit` names `fix` |
| **Review** (`review.md`) | `pr` warns when no review record covers the branch |
| **Measure** (`measure.md`) | `watch` compares with the last measurement |
| **Docs** (`docs.md`) | Release notes and migration guides; `CHANGELOG.md` belongs to `ship release` |

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) `memory/state.md` takes the place of `STATE.md`, and the open tasks `pr` warns of are the tasks of the milestones that it does not record as done, named by address. A commit message or a pull request may name an address; the changelog and the product files may not.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.34).
