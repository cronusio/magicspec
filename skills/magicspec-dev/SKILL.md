---
name: magicspec-dev
description: Maintains the MagicSpec engine repository, with `init` to rebuild the agent links and projections, `test` to validate the engine by simulation and the regression suite, `sync` to synchronize versions, metadata and documentation, `release` to validate and trigger a release, `fix` to carry error feedback about the engine to a verified repair, and `reverse` to perfect an area of the engine by experiment against reference projects. Use when working in the engine's own repository to set up the development environment, to check the engine after a change, to bring the repository's generated files up to date, to cut a release, to work through an engine bug report or a pending feedback note, or to research and perfect a mechanic of the engine, and when the user types `magicspec-dev` followed by a command.
---

# MagicSpec Maintenance

One skill, six commands, for the developer repository only. It is not part of the engine archive. Every command is a workflow in `workflows/`; this file only routes to it, and the executable parts live in the repository's `scripts/` and `tests/`.

**Paths.** Paths in this skill are relative to the repository root unless they start with `workflows/` or `references/`, which are relative to this folder.

## Commands

The grammar is `/magicspec-dev <command> [argument]`. The colon spelling `/magicspec-dev:<command>`, typed as text, is read as that command too and is never printed by this router.

| Command | What it does | Body |
| --- | --- | --- |
| `init` | Rebuilds the agent-facing links and the projections of the engine skill, per agent | `workflows/init.md` |
| `test` | Validates the engine by cognitive simulation and the regression suite; not for running the engine's scenarios, which are `/magicspec simulate` | `workflows/test.md` |
| `sync` | Runs `/magicspec sync`, then the engine-only stages: engine metadata, version anchors, links and documentation | `workflows/sync.md` |
| `release` | Validates, versions and triggers a GitHub Release | `workflows/release.md` |
| `fix` | Carries error feedback about the engine — a pasted engine bug report, a pending feedback note, a failing harness case, lint findings, a failure seen in another platform's build log, a failed step of the engine's own scenarios — to a verified repair, ported to each maintained release line | `workflows/fix.md` |
| `reverse` | Perfects an area of the engine by experiment: baseline, references studied in reverse, criteria written first, clean-context replay, a held-out gate, and a specification input | `workflows/reverse.md` |

## Precedence

In this repository both skills are present, so a request can name the wrong one. These rules apply before the dispatch below, whichever skill or command was typed:

1. **An engine defect is `fix`.** A request that reports the engine as wrong — a pasted engine bug report, an error or stack trace from the engine, a failing harness case, lint findings, a failure in another platform's build log, a failed step of the engine's own scenarios — is `fix` of this skill, including when it was typed as `/magicspec fix`. There the engine is the product being repaired, not a project's product.
2. **The engine's scenarios run through `/magicspec simulate`.** Running the user scenarios of the engine, as a user would, is the user skill's `simulate`; `test` checks the engine's own workflow text and its regression suite and never runs scenarios. A failed step goes on to `fix` of this skill.
3. **A new feature is never `reverse`.** A request to add or change what the engine does goes through `/magicspec goal` or `/magicspec spec`; `reverse` perfects a mechanic that exists, by experiment, and changes no file.

## Dispatch

1. Take the command from the first word after `magicspec-dev` (or `/magicspec-dev`); the rest is its argument.
2. Read `workflows/<command>.md` in full before doing anything else, and follow it.
3. Automation goes through the scripts the body names; do not invent scripts.
