---
name: magicspec-dev
description: Maintains the MagicSpec engine repository — `init` rebuilds the agent links and projections, `test` validates the engine by simulation and the regression suite, `release` validates and triggers a release, `reverse` perfects an area of the engine by experiment, and `steward` works the repository's issues and pull requests. Use when working in the engine's own repository, to set up the development environment, check the engine after a change, cut a release, perfect a mechanic, or triage issues and merge pull requests; and when the user types `magicspec-dev` followed by a command.
metadata:
  internal: true
---

# MagicSpec Maintenance

One skill, five commands, for the developer repository only. It is not part of the engine archive. Every command is a workflow in `workflows/`; this file only routes to it, and the executable parts live in the repository's `scripts/` and `tests/`.

**Paths.** Paths in this skill are relative to the repository root unless they start with `workflows/` or `references/`, which are relative to this folder.

## Commands

The grammar is `/magicspec-dev <command> [argument]`. The colon spelling `/magicspec-dev:<command>`, typed as text, is read as that command too and is never printed by this router.

| Command | What it does | Body |
| --- | --- | --- |
| `init` | Rebuilds the agent-facing links and the projections of the engine skill, per agent | `workflows/init.md` |
| `test` | Validates the engine by cognitive simulation and the regression suite; not for running the engine's scenarios, which are `/magicspec simulate` | `workflows/test.md` |
| `release` | Validates, versions and triggers a GitHub Release | `workflows/release.md` |
| `reverse` | Perfects an area of the engine by experiment: baseline, references studied in reverse, criteria first, clean-context replay, a held-out gate, a specification input | `workflows/reverse.md` |
| `steward` | Works the issues and pull requests: triage, replies, reviews, merges, the board, the release readiness | `workflows/steward.md` |

## Precedence

In this repository both skills are present, so a request can name the wrong one. These rules apply before the dispatch below, whichever skill or command was typed:

1. **An engine defect is `/magicspec fix`.** A request that reports the engine as wrong — a pasted engine bug report, an error or stack trace from the engine, a failing harness case, lint findings, a failure in another platform's build log, a failed step of the engine's own scenarios — is the user skill's `fix`, whose product here is the engine. `/magicspec-dev fix {report}` runs `/magicspec fix {report}`.
2. **A synchronization is `/magicspec sync`.** A request to bring versions, metadata, links or documentation in line is the user skill's `sync`, which here runs the repository's own program. `/magicspec-dev sync {argument}` runs `/magicspec sync {argument}`.
3. **The engine's scenarios run through `/magicspec simulate`.** Running the user scenarios of the engine, as a user would, is the user skill's `simulate`; `test` checks the engine's own workflow text and its regression suite and never runs scenarios. A failed step goes on to `/magicspec fix`.
4. **A new feature is never `reverse`.** A request to add or change what the engine does goes through `/magicspec goal` or `/magicspec spec`; `reverse` perfects a mechanic that exists, by experiment, and changes no file.

## Dispatch

1. Take the command from the first word after `magicspec-dev` (or `/magicspec-dev`); the rest is its argument. `fix` and `sync` are commands of the user skill (Precedence 1 and 2): run them there with that argument, whole and unchanged, and say in one line which command ran.
2. Read `workflows/<command>.md` in full before doing anything else, and follow it.
3. Automation goes through the scripts the body names; do not invent scripts.
