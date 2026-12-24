# MagicSpec

## Purpose

A specification-driven development engine for AI coding agents, shipped as one skill folder that a project installs. The agent drives it through one command, `/magicspec <command>`, to specify, plan, decompose, build, repair and audit a product, while the engine's own subcommands keep the project's records checked and its sessions resumable. This workspace also holds what develops the engine: its maintenance tools, its regression checks and its community files.

## Scope

- P1 In (must): one command surface that routes a typed command to its workflow and asks only for a missing required argument → router, workflows
- P2 In (must): the pipeline stages spec, plan, task and run, with fix, simulate, goal and resume beside them, each applying review lenses at its gates → workflows, roles, templates
- P3 In (must): setting a project up — the state folder, workspaces, the always-on rule, the pre-commit hook — and taking the engine out again → bootstrap, constitution, templates
- P4 In (must): engine integrity: one version and a manifest of file fingerprints, verified before every commit → integrity
- P5 In (must): findings recorded during a run and shown once as a digest; feedback about the engine drafted for its maintainers → diagnostics
- P6 In (must): resumable sessions: a record of the command in flight, the work in progress and a recorded goal → session
- P7 In (must): finalization after a workflow: project version, live memory and archival of finished phases → finalizer
- P8 In (must): audits of a project against its specifications: coverage, rationale kept only in code, document size → audit
- P9 In (must): the specification graph, its wiki and its community analysis → graph
- P10 In (must): a local ranked index over the project's records, with an optional semantic ranking → memory_index
- P11 In (must): the 4.0 document set: the checker, the computed context of a task and the record of built milestones → doc_set
- P12 Out: moving a project from the layout of an earlier engine; release v4.0.35 is the last that carries those moves (rev 2, C32)
- P13 In (must): bringing derived state back in line with its sources → sync
- P14 In (should): maintaining the engine's repository: the manifest builder, the release, the link and mutation checks, the maintenance commands, continuous integration and the stewardship of its issues and pull requests → maintenance, dev_skill, ci, steward
- P15 In (should): community health files and user documentation → community
- P16 Out: running or hosting a model; the engine works through whichever agent loads it
- P17 Out: changing single files of the engine folder inside a project that installed it; that project replaces the folder whole, by the update command (P29) or from a release, instead (rev 2, C144)
- P28 In (should): project scripts — a routine of the work on a project, done a second time, becomes a script the project keeps and the agent uses from then on (C96) → session, workflows, constitution
- P29 In (should): a newer engine is looked for and installed when the person asks, from the latest release or from the main line (C144) → bootstrap, router, workflows, constitution, community

## Glossary

- term:workspace — a named area of the state folder with its own specifications, plan, tasks and live memory, and a scope of project paths
- term:state-folder — the folder at the project root that holds the workspaces, the registry of workspaces, the settings file and the project scripts (rev 3, C96)
- term:engine-folder — the skill folder that holds the engine; read-only in a project that installed it
- term:projection — a file outside the engine folder and the state folder, generated from the engine folder and carrying a marker that names its generator (rev 2, C10)
- term:subcommand — an operation of the engine's runner, named first on its command line
- term:finding — a non-fatal observation recorded during a run, kept until a digest shows it
- term:stage — one step of the pipeline, run by one invocation, which ends by naming the next command
- term:document-set — the 4.0 form of a workspace: neutral documents, a layer per stack, a plan, task files, memory and recorded changes
- term:pack — the computed context of one task of a document set, assembled from the fields of the task
- term:manifest — the list of every engine file with its fingerprint, shipped beside the version
- term:project-script — a program file of the state folder that does one routine of the work on the project and says in its header what it does; never a part of the product (C96)

## Components

| Key | Kind | Responsibility (one line) | Depends on |
| --- | --- | --- | --- |
| kernel | code | The engine's runner: dispatches a subcommand by name, guards its command line, and holds the helpers every subcommand shares | — |
| templates | asset | The forms every artifact of a workspace is written from | — |
| constitution | asset | The always-on session rules loaded at the start of every session, and the rule references they point to | — |
| bootstrap | code | Sets a project up, updates its engine and takes the engine out: the state folder, workspaces, the workspace routing chain, the host projections and the pre-commit hook | kernel, templates, constitution, diagnostics |
| integrity | code | The engine version, the manifest check, the pre-flight check of a workspace and the version event after an engine change | kernel, bootstrap, diagnostics, doc_set, maintenance? |
| diagnostics | code | Records findings in one sink, renders them as a digest, and drafts or submits feedback about the engine | kernel |
| session | code | The record of the command in flight, the resume check, the goal block, the context summary, the list of the project scripts and what the reviews of a diff have judged | kernel, diagnostics |
| finalizer | code | The post-workflow pipeline: significance, project version, live memory update and the next step | kernel, diagnostics, session, bootstrap, doc_set |
| audit | code | Coverage by confidence, rationale kept only in code and document size advisories | kernel, bootstrap, doc_set |
| graph | code | Builds the specification graph with its cache, exports the wiki, detects communities, compares snapshots and serves queries | kernel, diagnostics, doc_set, memory_index, audit |
| memory_index | code | The local ranked index over the state folder's sections and its query | kernel, diagnostics |
| doc_set | code | The checker of a document set, the pack of a task, the record of a built milestone and the order check of changes | kernel |
| migration | code | Withdrawn: nothing moves a project between layouts | — |
| sync | code | Recomputes derived state by area and reports what needs a judgement | kernel, bootstrap, finalizer, doc_set, graph |
| roles | asset | The role cards: the lens an agent applies at a workflow gate | — |
| workflows | asset | The body of every command and the shared modules the bodies name | kernel, templates, roles, bootstrap, integrity, diagnostics, session, finalizer, audit, graph, memory_index, doc_set, sync |
| router | asset | The one entry of the skill: the command table, the dispatch rules and the argument contract | workflows |
| maintenance | code | The repository's own tools: the manifest builder, the documentation and manifest sync, the release, the link check, the mutation driver and their guards | kernel, integrity, sync |
| dev_skill | asset | The maintenance skill and its commands, the cognitive test suite, and the repository's own agent skills | maintenance |
| ci | asset | The continuous integration jobs that run the checks and build a release, and the housekeeping of the tracker | maintenance |
| community | asset | The user documentation, the readme, the contribution guide, the security policy, the code of conduct and the issue forms | — |
| steward | code | Works the repository's issues and pull requests for its maintainer: triage, replies, reviews, merges, the board and the release readiness | maintenance, ci, community |

## Cross-cutting decisions

- P18 The engine folder is read-only in a project that installed it, where it is only replaced whole by another published engine; only its own repository changes it, and every change there is a version event that regenerates the manifest — Why: a manifest a user regenerates would hide the corruption it exists to catch (rev 2, C144)
- P19 A subcommand answers a request for help or an unknown option before it reads or writes anything — Why: a mistyped option must never reach code that writes
- P20 The shipped engine builds and runs without the maintenance tools; it may start one as a separate program only after finding it present, and otherwise warns and carries on after finishing what an installed project needs — Why: an installed project has no maintenance folder
- P21 A non-fatal problem is a recorded finding shown in the next digest; only an objective integrity failure stops a run, naming one recommended path — Why: findings must survive a long transcript, and a stop must say how to resume
- P22 A file derived from sources is regenerated by the command that owns it, never edited by hand, and a file at a derived path that carries no marker belongs to the project — Why: a hand edit is lost at the next regeneration, and a project file must never be overwritten
- P23 A script never asks the person anything; questions belong to workflows and are reserved for consent, idea intake and command intake — Why: commands run unattended between those points

## External needs

- P24 Needs: the version-control history and working tree of the project — for kernel, bootstrap, integrity, finalizer
- P25 Needs: a store kept in a local file, with lexical full-text ranking over stored sections (term-frequency scoring such as BM25) — for memory_index
- P26 Needs: an embedding service reached over the network, used only when the person configures one — for memory_index
- P27 Needs: the issue tracker's command-line client, used only to submit feedback the person approved — for diagnostics
- P30 Needs: the published engine — its latest release and the archive of its main line — fetched over the network, only when the person asks for an update — for bootstrap
