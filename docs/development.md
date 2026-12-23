# Developing the Engine

This repository is the engine's own source, and it builds itself: its SDD workspace (`.magicspec/`) specifies the engine, and the engine's commands plan and execute changes to it. This page is for someone who wants to change the engine; using it is in the [README](../README.md).

## What lives where

| Folder | What it is | Ships to users |
| --- | --- | --- |
| `skills/magicspec/` | The engine: router, workflows, references, roles, templates, scripts, the always-on rule, version and manifest | Yes |
| `scripts/`, `tests/`, `skills/magicspec-dev/` | Maintenance scripts, the regression harness, the maintenance skill | No |
| `.magicspec/` | The specifications and plan of the engine itself | No |

## First run

Node.js 22 or newer is required (development and CI use the current LTS). Nothing needs to be installed or linked to run the harness:

```bash
git clone https://github.com/cronusio/magicspec.git
cd magicspec
npm test        # node --test tests/engine.js — about ten minutes
```

To work with the engine's own commands in an agent session, create the host links and projections once (the Windows script makes junctions and hardlinks, the Unix script symbolic links; pass the hosts you use):

```bash
pwsh -NoProfile -File scripts/init/setup_windows.ps1 claude codex     # Windows
bash scripts/init/setup_unix.sh claude codex                          # Unix
```

## After any change inside `skills/magicspec/`

Run `update-engine-meta` before anything else; it bumps the patch version, regenerates the integrity manifest, refreshes the host projections that exist and the engine version snapshot in the registry:

```bash
node skills/magicspec/scripts/executor.js update-engine-meta
```

Then run the harness. A change to a shipped script that adds, renames or drops an option also changes its entry in `skills/magicspec/scripts/lib/commands.js` (the command table for the engine's scripts) or `scripts/cli-guard.js` (the table for the maintenance scripts); the harness compares each table with its scripts' source and fails when they differ.

## The toolchain

Four tools check the code. They are development dependencies of this repository (`pnpm install`); none ships, and an installed engine needs nothing but the runtime.

| Command | What it checks |
| --- | --- |
| `pnpm run lint` | Biome: formatting and lint of every `*.js` and `*.json` (Markdown and YAML are out of its scope). `pnpm run lint:fix` writes the fixes |
| `pnpm run typecheck` | The TypeScript check over the JSDoc, not strict, of the files that begin with `// @ts-check`; it changes nothing and compiles nothing. The sources stay JavaScript |
| `pnpm run audit` | Fallow on the files a change touched: dead code, duplication, complexity. The whole project: `pnpm exec fallow dead-code` |
| `npm test` | The regression harness, `node --test tests/engine.js` |

Continuous integration runs two jobs, because the tools need a recent Node (Fallow declares Node 22 or later, the root manifest Node 24 or later) while the engine's stated floor is Node 22 and the harness installs nothing: `toolchain` runs the frozen install, `biome ci`, the type check and Fallow on the current LTS line, and `harness` runs `node --test tests/engine.js` on Ubuntu and Windows on the floor and on the LTS line once `toolchain` has passed. A step is advisory (it reports and does not fail the job) until the work that makes it pass is done, and gating afterwards; Only the harness's floor entries are advisory today, the rest gate. The type check covers a set of files that only grows: a script that passes gains `// @ts-check` when you touch it, a new script starts with it, and the pragma is never removed to make a check pass.

## Commands

Every command takes `--help`, which prints its usage and writes nothing, and refuses an option it does not read before it touches anything:

```bash
node skills/magicspec/scripts/executor.js --help            # the list of commands
node skills/magicspec/scripts/executor.js remove --help
node scripts/sync.js --dry-run                              # preview the maintenance sync
```

## Maintenance commands

The repository has a second command, `/magicspec-dev <command> [argument]` (the colon spelling `/magicspec-dev:<command>` is read as text too). It is not part of the engine archive and the engine's `help` never lists it.

| Command | What it does |
| --- | --- |
| `init` | Rebuilds the agent-facing links and the projections of the engine skill, per agent. Name every agent you use: a bare run removes the managed links it does not recreate |
| `test` | Validates the engine by cognitive simulation and the regression suite; not for running the engine's scenarios, which are `/magicspec simulate` |
| `release` | Validates, versions and triggers a GitHub Release |
| `reverse` | Perfects one area of the engine by experiment: measures it as it is, studies reference projects in reverse, writes the pass criteria before any agent runs, replays the candidate with clean-context agents against a ground truth, gates it on a case never seen, and ends with a report and an input for the specification workflow. It changes no file of this repository; its studies live in the laboratory folder beside it. Not for a new feature |
| `steward` | Works the repository's GitHub issues and pull requests for its maintainer: first the local work of your copy, committed and pushed, then triage, replies, reviews and merges within the autonomy its profile `.github/steward.yml` sets, the board and the release readiness, through the bash scripts under `scripts/steward/` (the harness module `tests/engine/steward.js` checks their refusals). A contributor's change to the engine folder is merged only with its version event; the steward never tags or publishes a release. Setup and operation: [Repository Steward](repository-steward.md) |

Repairing the engine and synchronizing the repository are not maintenance commands: they are the user's `/magicspec fix` and `/magicspec sync`, which act on the engine when they run here. The sign they go by is `scripts/generate-checksums.js` at the project root, which no installed project has.

Both skills are loaded here, so the maintenance router states a precedence that holds whichever skill or command was typed: an engine defect is `/magicspec fix`, and a synchronization is `/magicspec sync`; either word typed after `magicspec-dev` runs the user's command with the same argument. The engine's own scenarios run through `/magicspec simulate`, and a failed step goes on to `/magicspec fix`; a new feature goes through `/magicspec goal` or `/magicspec spec`, never `reverse`.

## Repairing the engine

`/magicspec fix {report}` takes a pasted engine bug report, a pending feedback note (`node skills/magicspec/scripts/executor.js feedback list`), a failing harness case, a finding of `pnpm run lint`, `pnpm run typecheck` or `pnpm run audit`, a failure in another platform's build log (`gh run view {id} --log-failed`), a finding of `/magicspec-dev test` or a failed step of the engine's own scenarios. The triage is the one every project gets. A note that asks for something the engine does not do — the kinds `missing-capability` and `improvement` — is no defect: it becomes a change of the kind `addition` or `revision`, placed when the note names one place for it and otherwise left open for `/magicspec spec`, and the note is discarded once the change holds it. That discard is no answer of a person, so the same matter can be noted again. A repair of the engine owes more:

- **Search the whole shipped folder for siblings.** The same guard, parser, path computation, rule or wording is searched in all of `skills/magicspec/` — workflow bodies, role cards, references, templates and scripts, with the always-on rules — and in the maintenance scripts and cases that pin it.
- **Write the harness case first and run it red.** After the repair, `node scripts/mutation-check.js {list.json}` must report an entry that reverts it as `CAUGHT`. For a defect of shipped prose the case pins the sentence the agent obeys. Behaviour a person sees also gets its scenario under `.magicspec/{workspace}/simulations/`; the cognitive suite is not extended to restate it.
- **Run `update-engine-meta` at once** after any change inside `skills/magicspec/`, then the static checks on the files you changed.
- **Repair on `master` alone.** The earlier release lines `v3.0` and `v2.1` are not updated: nothing is ported to them, and a report that names such a version is reproduced on the current tree.
- **A failure of Linux on a Windows machine** is reproduced in a disposable container with the checkout under `/home`, not `/tmp`.
- **A failed scenario step** is reproduced in a disposable copy of the engine outside this repository, never in this repository's own state folder. A scenario that no longer matches its specification is itself repaired, and nothing in the shipped folder changes. The next `/magicspec simulate` run of the area closes the finding; the repair does not write the `Last run` record.
- **`AGENTS.md` and its links** are written in place; an editor that replaces the file breaks them. `node scripts/validate-hardlinks.js` checks them and `/magicspec-dev init` with the hosts you use restores them.

## Synchronizing the repository

`/magicspec sync` with no area and no workspace runs `node scripts/sync.js` here. A second run with no change of the sources writes nothing. Its stages, in order:

1. **Engine metadata** — after a change in `skills/magicspec/`, the version, the manifest and the host projections that exist.
2. **Version anchor** — the `**Active Development** (vX.Y.Z)` line of `README.md`; no other mention of a version is touched.
3. **Links** — the linked copies of `AGENTS.md` are one file with it. A difference is reported; `--strict-links` makes it a failure.
4. **Project state** — the `sync` pass every project has.
5. **Documentation** — the marked blocks of `CONTRIBUTING.md`, and in each page of `docs/` named like a workflow the `**Triggers:**` and `**Slash command:**` lines and the `## Sync Note`.

`--dry-run` previews every stage; `--skip-meta`, `--skip-links` and `--skip-docs` leave one out. `/magicspec sync {area}` runs the pass of stage 4 alone. Two files are kept by the program and not edited by hand: `skills/magicspec/.checksums` and `.magicspec/.cache/docs-state.json`.

## Releasing

`node scripts/release.js` prints the plan and what blocks it, and changes nothing. `node scripts/release.js --yes` publishes: the QA gate, `update-engine-meta` and the sync, one release commit of what they changed, the tag, and a push of the current branch and the tag. The tag push starts the public release workflow, so run it only when you mean to publish; the working tree must be clean and `CHANGELOG.md` must hold an entry for the version.
