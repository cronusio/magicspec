# Changes

## C1 — A bare goal on a finished set follows the chain of remaining work

- Source: a request: `/magicspec goal` ended on one line that nothing was pending while a chain of commands was still known (a manifest order, a registry counter, scenarios to rewrite and run); the goal should follow the chain or ask at which stage to end
- Kind: revision
- Status: built
- Affects: workflows.7
- Changes: workflows.7 — a bare `goal` with every milestone done and work left in the chain asks one stage question and runs the chain to the chosen stage; with the chain empty it keeps its one line
- Built by: M8
- Evidence: workflows.7 — its sentence on `goal` names the stated goal, a phase, a range, the plan and a task count, and the Accept sentence says nothing of a set whose milestones are all done
- Why: a mode meant to work without pausing must not end on a line while it knows the next commands

## C2 — The manifest is ordered by the byte order of its paths

- Source: the decision D3 and the cross-stack review of the move to 4.0
- Kind: revision
- Status: built
- Affects: maintenance.1, maintenance.b2
- Changes: maintenance.1 — the paths of the manifest are in the byte order of their UTF-8 form; maintenance.b2 — `scripts/generate-checksums.js` compares the two paths as byte strings in place of `localeCompare`
- Built by: M9
- Evidence: maintenance.1 — it states the byte order; `scripts/generate-checksums.js` still sorts with `localeCompare`
- Why: one order that every stack reproduces without a locale

## C3 — The row of a document set in the global registry holds its component count

- Source: `/magicspec sync` left the row of the `engine` workspace at the count of its 3.x specifications after the move to the document set
- Kind: fix
- Status: built
- Affects: sync.1, sync.b2
- Changes: sync.1 — the row of a document set holds the number of its component files and `sync` keeps it current; sync.b2 — `lib/sync-registry.js` counts the files under `spec/` in place of leaving the cell
- Built by: M10
- Evidence: sync.1 — it states a registry count kept current and is silent about a document set, whose row `lib/sync-registry.js` leaves as it stood
- Why: a derived number with an owner must not be edited by hand

## C4 — The state folder of a 4.0 project holds no 3.x root files

- Source: a request of 2026-12-02: after the move to the document set the state folder still holds the global registry, the global constitution, the context file and the earlier task archives, and `init` still writes the 3.x skeleton; the owner chose the root that holds only the registry of workspaces, the project version, the rebuildable caches, the graph and one document set per workspace
- Kind: revision
- Status: built
- Affects: bootstrap.1, bootstrap.6, templates.1, constitution.2, workflows.8, integrity.2, sync.1, migration.4, bootstrap.b1, bootstrap.b3, migration.b2, sync.b2, maintenance.b3
- Changes: bootstrap.1 — `init` creates the registry of workspaces and a first workspace in the document set format that holds only its live state, and no global registry, constitution or context file; bootstrap.6 — a created workspace is registered in the format and holds only its live state; templates.1 — the 3.x forms serve only the workspaces still on that layout; constitution.2 — the snapshot is read from the registry of workspaces, the global registry only while one exists; workflows.8 — `analyze` records the snapshot in the registry of workspaces; integrity.2 — the engine's own repository writes the snapshot there; sync.1 — the row of a document set is kept only while a global registry exists, and none is created; migration.4 — the move archives the workspace's earlier archives too, and once no 3.x workspace is left carries the snapshot over and archives the global registry, constitution and context file, also on a project already in the format; bootstrap.b1, bootstrap.b3, migration.b2, sync.b2, maintenance.b3 — the paths and the `engineVersion` key that realize them
- Built by: M11
- Evidence: bootstrap.1 — `init` creates the global registry, the constitution and a 3.x workspace; migration.4 — the move leaves the global registry in place and only takes the workspace's link out of its row
- Why: a project on the document set should not carry a second, stale layout beside it

## C5 — The command surface measured against reference projects

- Source: a request of 2026-12-02: study in reverse, on reference projects and by the method of the documentation laboratory, whether the commands of `/magicspec` and `/magicspec-dev` cover the whole of development and project management for the agent and the person, and optimize, add, remove or improve them
- Kind: revision
- Status: built
- Affects: router.1, router.2, router.4, workflows.3, workflows.4, workflows.5, workflows.6, workflows.7, workflows.8, workflows.9, workflows.12, workflows.13, workflows.14, workflows.15, workflows.16, constitution.5, dev_skill.1, router.b1, workflows.b2, dev_skill.b1, constitution.b2, finalizer
- Changes: router.1 — five commands added (`review`, `measure`, `ship`, `docs`, `guard`), `graph` an alias of the graph mode of `analyze`, each row saying what its command is not for, the body column dropped, the two routers bounded at 16200 characters and 25 commands; router.2 — an unknown first word is offered the command the reading of router.4 names; router.4 — text that names no command is read against the plan first (planned work `run`, a neutral change the chore lane, a request for the specification `spec`, any other change to behaviour `goal`), and a typed command is rerouted only by the misplaced-argument and defect rules; workflows.3 — `spec` gains the source pass, the wording amendment and `apply review`; workflows.4 — `plan` gains `apply review`; workflows.5 — `run` gains the chore lane and the scope path; workflows.6 — `fix` captures the reproducing state, takes review comments and review findings, keeps a device-only defect open behind a manual check, takes a scope path and holds no revert; `simulate` gains its explore mode; workflows.7 — `goal` hands documents to `docs` and commits only when asked; `resume` saves, lists and shows; workflows.8 — the graph becomes a mode of `analyze`; `rule` keeps notes; `status` renders a retrospective, saved on request; workflows.9 — `help` names four groups; workflows.12 to workflows.16 — the bodies of `review`, `measure`, `ship`, `docs` and `guard` (added); constitution.5 — the one exception to containment for a product whose subject is a specification-driven process; dev_skill.1 — `test` is not for scenarios, `fix` takes lint findings and another platform's build log and ports a repair to each maintained release line, and the maintenance router holds the precedence for the engine's own repository; router.b1 — the table without its body column, the reading against the plan, the bound on the two routers; workflows.b2 — the five new bodies and the graph body folded into `analyze.md`; dev_skill.b1 — the precedence in `SKILL.md`, the new inputs and the port step of `fix.md`; constitution.b2 — `containment.md` states the exception
- Built by: M13
- Evidence: the study `/magicspec-dev reverse` on the command surface (laboratory study `command-surface`, criteria revision 3, verdict FAIL on routing accuracy only): over 115 real lifecycle requests — the engine's own history, a lifecycle command suite's intents and the histories of five target projects — the present surface served 0.370, its second candidate 0.804 with no ambiguous routing, 25 commands and 16110 characters; router.1 — its table lists no command for review, measurement, delivery, documentation or session limits (29 requests found no command); workflows.1 and router.4 — a change to build ends at the specification; router.4 — a request that names no command is read by its words alone
- Why: the command surface grew command by command and was never measured as a whole; measured, it left most of a product's lifecycle outside every command

## C6 — Finalization counts the documents of a document set as significant

- Source: observed on 2026-12-02 while placing C4: `finalize --workflow=spec` on the engine workspace, a document set, reported no significant change after editing its units and `changes.md`
- Kind: fix
- Status: built
- Affects: finalizer.1, finalizer.b1
- Changes: finalizer.1 — each mutating workflow has a list for both layouts, the documents of a set included; finalizer.b1 — `WHITELIST` holds, per mutating workflow the router names, the 3.x paths and the document set paths it writes
- Built by: M12
- Evidence: finalizer.1 — "the list of path patterns fixed for that workflow" is silent about a document set; `lib/significance.js` lists for every workflow only the paths of a 3.x workspace (`specifications/**`, `INDEX.md`, `PLAN.md`, `TASKS.md`, `tasks/**`, `STATE.md`, `archives/**`, `simulations/**`, `RULES.md`)
- Why: on a document set no pipeline run raises the project version or writes its changelog entry, so the record of the work is silently lost

## C7 — The next step of a document set follows its Open lines

- Source: a defect seen on 2026-12-03 while building M11: after `/magicspec plan engine` extended the open milestone M11 and after `/magicspec run engine` recorded `- Open: M11 — …; /magicspec migrate --to 4 engine`, finalization named `/magicspec run engine to observe M11 and record it built` both times, a step that repeats an observation recorded as not holding
- Kind: fix
- Status: built
- Affects: finalizer.4, finalizer.5, finalizer.b4, workflows.4, workflows.5, workflows.9, doc_set.7, doc_set.b3, templates
- Changes: finalizer.4 — finalization of the command an Open line names replaces that command by the stage that follows; finalizer.5 — on a set an Open line that ends with a command makes that command the step, after a ready task of another address and ahead of the observation, a task with such a line is not ready, and a line naming no command leaves the step as it is; finalizer.b4 — `nextStep` of `lib/doc-set-state.js` reads the Open lines and `finalize.js` rewrites the answered one; workflows.4 — a replan that extends or revises a milestone not done whose tasks are written records an Open line naming `task`, and `task` writes the tasks it lacks; workflows.5 — a task that cannot be done and an observation that does not hold are Open lines ending with the command that resolves them; workflows.9 — `migrate` answers an Open line naming it after its apply, and its Open line of a milestone it cannot record ends with the resolving command; doc_set.7, doc_set.b3 — recording a milestone as built removes its Open lines and those of its tasks; templates — the form of the live state shows an Open line with its address and its command
- Built by: M14
- Evidence: finalizer.5 — "a phase that is blocked" is stated for the phases of a 3.x plan, and no unit says what an `- Open:` line of a set does to the next step; reproduction: `nextStep` of `lib/doc-set-state.js`, given a set with one milestone `M1` whose one task is done and the live state `- Done: M1.T1 — ok` and `- Open: M1 — {blocker}; /magicspec migrate --to 4 docs`, returns `Run /magicspec run docs to observe M1 and record it built`; on this repository `finalize --workflow=run --workspace=engine` printed the same for M11
- Why: a step that repeats a failed observation sends the person around a loop while the line that names the way out is ignored

## C8 — The workspaces block of the contribution guide is built from the registry of workspaces

- Source: a defect seen on 2026-12-03 after `migrate --to 4 engine` archived `.magicspec/INDEX.md`: the documentation sync builds the workspaces block of `CONTRIBUTING.md` from that file and, with it gone, writes the placeholder `No workspaces registered`, while `.magicspec/workspace.json` registers `engine`
- Kind: fix
- Status: built
- Affects: maintenance.2, maintenance.b3
- Changes: maintenance.2 — the documentation sync reads the registry of workspaces, and the guide's workspaces block lists each registered workspace with its description and no path into the state folder, with or without a global registry; maintenance.b3 — `scripts/sync-docs.js` builds that block from `.magicspec/workspace.json` as a `| Workspace | Description |` table, one row per workspace in its order, with no link
- Built by: M15
- Evidence: maintenance.2 — "rewrites the marked blocks of the contribution guide and the command guides from the router, the registry and the version" and maintenance.b3 — "the marked blocks of `CONTRIBUTING.md` from `scripts/templates/contributing.md`, the router and the registry" name no registry, and on a 4.0 project the only one is the registry of workspaces; reproduction: in a disposable folder holding only `.magicspec/workspace.json` (workspace `engine`) and a copy of `CONTRIBUTING.md`, `node scripts/sync-docs.js` exits 0 and writes `` | `root` | No workspaces registered | `` between the `generated:workspaces` markers
- Why: the guide tells a contributor that the project has no workspace, and the block it replaced linked a path into the state folder

## C9 — The repository steward, a release that waits for its checks, and the tracker's housekeeping

- Source: a request of 2026-12-03: carry the GitHub stewardship of a sibling project (its `repo-steward` and `release` skills and its `.github/` folder, read on 2026-12-03) into this repository as maintenance tooling, adapted; decided with the owner: the steward, the release hardening and the housekeeping, no scheduled agent run, the scripts kept in bash under `scripts/steward/`, the command `/magicspec-dev steward`, the steward merging pull requests itself, a trusted contributor given the maintain permission, the owner's direct pushes to the main line unchanged
- Kind: addition
- Status: built
- Affects: steward, maintenance.3, maintenance.b4, ci.2, ci.3, ci.b2, ci.b3, community.4, community.b2, community.b3, dev_skill.1, dev_skill.b1, router.1
- Changes: steward — the component added (steward.1 to steward.9, steward.b1 to steward.b5); maintenance.3 — the release pushes the branch, tags only a commit whose test run succeeded, and checks the tag before pushing it; maintenance.b4 — `scripts/release.js` waits for the run, and `scripts/release-set.js` and `scripts/release-notes.js` are added; ci.2 — the release job checks the tag first and publishes the changelog section of its version as its notes; ci.3 — the readiness, the reminders, the branch cleanup and the dependency updates (added); ci.b2 — `release.yml` runs the tag check and takes its notes from the notes script; ci.b3 — the four definitions (added); community.4 — the duplicate feature form is withdrawn and the pull request template is stated; community.b2, community.b3 — the files that realize it; dev_skill.1 — a seventh command, `steward`; dev_skill.b1 — its row and body; router.1 — the two routers bounded at 26 commands, the seventh maintenance command counted
- Built by: M16
- Evidence: dev_skill.1 — the maintenance skill routes six commands and none works the tracker; maintenance.3 — the release tags and pushes in one step without a check run of the release commit, and ci.2 publishes a fixed text instead of the changelog section; community.4 — it lists a feature request form beside the change proposal, and the repository's `feature-request.yml` holds Markdown after its YAML; community.b2 — the pull request template is empty
- Why: the repository is public and takes issues and pull requests, and nothing works them, keeps the board or says when a release is due

## C10 — The state folder says what it is in a readme

- Source: a request of 2026-12-03, translated from Russian: "I propose to put a README.md into .magicspec/ with brief information on which application generates these artifacts — for the case when a user downloads the repository to work on it and does not know what this documentation is, what it is for, or where to download and how to install our SDD"
- Kind: addition
- Status: built
- Affects: term:projection, bootstrap.1, bootstrap.7, bootstrap.8, bootstrap.b5, templates.5, templates.b3, sync.6, sync.b3, migration.1, migration.2, migration.4, migration.b1, asset:skills/magicspec/references/init.md, asset:skills/magicspec/workflows/sync.md, asset:skills/magicspec/workflows/migrate.md, asset:README.md, asset:docs/README.md, asset:docs/init.md, asset:docs/sync.md, asset:docs/migration.md, asset:docs/document-set.md
- Changes: bootstrap.8 — `init` writes the readme of the state folder from its form: what the folder is, which engine keeps it, what the records are for, that they are changed through the engine's commands, where the engine is published, an installation in one sentence with a link to the repository's installation guide, and the first commands; kept under version control with the records; its marker, a readme without it left to the project, a marked one rewritten to the form's text, none without the engine's repository address (added); term:projection — a projection lies outside the state folder too, so the readme is none and the advice, the removal and the checks of projections do not reach it; bootstrap.1 — `init` also creates the readme, and a second run still writes nothing; bootstrap.7 — `remove` leaves the readme with the state folder; templates.5 — the form of the readme (added); sync.6 — `sync` writes a missing readme and rewrites a stale marked one in its projections area and leaves the project's own unlisted (added); migration.1 — the plan lists the readme the move would write; migration.2 — the move from the earlier layout gives the renamed state folder its readme; migration.4 — the move to the document set leaves the readme where it is; bootstrap.b5 — `lib/state-readme.js` and its call in `init.js` (added); templates.b3 — `templates/readme.md` (added); sync.b3 — the readme in `lib/sync-projections.js` (added); migration.b1 — `migrate.js` writes the readme after the rename; the assets — each text that lists what `init`, `sync` or the move writes, or what the state folder holds, names the readme
- Built by: M17
- Evidence: bootstrap.1 — "`init` creates the state folder with the registry of workspaces, from its form, and the folder of the first workspace", and its Accept "and nothing else in the state folder": no unit gives the state folder a text that says what it is, which engine keeps it or where to get that engine
- Why: a person who clones a project that uses the engine meets a folder of records with no word on what wrote it, what it is for, or how to get the tool that reads it

## C11 — A game developer role for products that are games

- Source: a request of 2026-12-04, translated from Russian: "add a gamedev developer role, research the topic, analyze the references"; the four references, read on 2026-12-04: a cross-engine collection of game development skills for coding agents with a router, the game studio skill of an open-source game creation application, a skill that turns one reference image into a playable 2D slice, and a skill that runs a game studio pipeline with the person as its director
- Kind: addition
- Status: built
- Affects: roles.1, roles.5, roles.6, roles.b1, asset:skills/magicspec/workflows/spec.md, asset:skills/magicspec/workflows/task.md, asset:skills/magicspec/workflows/run.md, asset:skills/magicspec/roles/coder.md, asset:docs/spec.md
- Changes: roles.1 — seventeen cards, the game developer added; roles.5 — the game developer designs a mechanic in measures: pillars and anti-pillars, a hypothesis that can fail with what shows it, parameters with safe ranges, feel targets as measures, the stack's structures kept out, ranges in the specification and tuned values in data, the order of mechanics, menus and the on-screen display to the interface designer (added); roles.6 — the game developer builds a mechanic in a scene of its own and checks what a machine can: the engine version read from the project, parameters in data changed while it runs, seeded rules, scripted skilled, weak and idle players for discrete rules, no lowered threshold, feel recorded as waiting for a playtest and never as passed, the stop after three tuning rounds, the asset record, the slice's goal, win, loss and restart (added); roles.b1 — `skills/magicspec/roles/game-developer.md` (added) realizes roles.5 and roles.6; the assets — the spec body activates the card at a game design gate, the task body at a game task gate, the run body at a game implementation gate, the coder's card names the stance for game work, and the user guide's specification page describes the game design of a specification
- Built by: M18
- Evidence: roles.1 — "The engine ships sixteen cards", none of them for a game: the interface designer's card covers a screen a person operates, and no card states how a mechanic, its feel or a playtest is specified, built or checked
- Why: a product that is a game is judged by how it plays, and without a lens for it an agent specifies feel in adjectives, tunes numbers in code and marks feel as passed by a machine that cannot judge it

## C12 — The end user judges the experience, and a card may keep its lenses in a folder

- Source: a request of 2026-12-04, translated from Russian: "a role of the application's user: convenience, economy, nothing superfluous; of the computer game player: critical, boring, an interesting gameplay or not (think it over: maybe it is one of the tester's directions, maybe a separate role?); roles can be made as folders with fragmented workflows and/or scripts in them if a role has very many of them and many nuances (this has to be checked and analysed)"
- Kind: addition
- Status: built
- Affects: roles.1, roles.7, roles.8, roles.b2, integrity.4, asset:skills/magicspec/workflows/simulate.md, asset:skills/magicspec/templates/simulation.md, asset:skills/magicspec/scripts/check-prerequisites.js, asset:docs/simulate.md
- Changes: roles.1 — eighteen cards, the end user added; roles.7 — the end user judges a running product against its user's goal, not the specifications, through an application lens (steps, inputs and waits against the fewest needed, input asked twice, unfit defaults, dead ends, every unused element a candidate to remove) or a player lens (the first minute, a loop with decisions or only repetition, challenge neither trivial nor unfair, the pull of goal and reward, starting again), each journey ending in a verdict with its deciding moment, each proposal naming the specification it would change, labelled as the agent's judgement, a game verdict a proxy that leaves the playtest waiting, a traced journey giving only counts, the next step after a clean run the amendment of its largest proposal (added); roles.8 — a card whose lenses never apply to the same product, or whose parts are read at different gates beyond 150 lines, keeps an entry file and a folder of fragments read by gate, with no program in it (added); roles.b2 — `end-user.md` as an entry file with its `## Fragments` table naming `end-user/app.md` and `end-user/player.md`, and the registry codes `ROLE_FRAGMENT_MISSING` and `ROLE_FRAGMENT_UNLISTED` (added, split from roles.b1); integrity.4 — the pre-flight reports a fragment named but missing or present but not named; the assets — the simulate body runs the experience pass after a run's live steps and names its next step, the scenario form shows an experience line in `Last run`, the pre-flight checks the fragments, and the user guide's simulation page describes the pass
- Built by: M19
- Evidence: roles.4 — the simulator tester "runs user scenarios", and its card counts "inventing an expectation that no specification states" as an anti-pattern: no card judges whether a journey is convenient, superfluous or, in a game, boring, which no specification states; roles.1 — every card is one file read whole, and no unit says what a card with lenses for different kinds of product does
- Why: a product can meet every specified step and still be tiresome to use or boring to play, and nothing in the engine looks at it from that side

## C13 — A report about the engine is shown as the issue it would become, and the person can ask for one

- Source: a request of 2026-12-04, translated from Russian: "a template for an issue report with a title and the issue body — see how a sibling project implements it; what the AI offers in a session when it finds an error and offers to send a report, and in addition a command, or the user asks the AI to send their wishes (an issue)"
- Kind: addition
- Status: built
- Affects: diagnostics.5, diagnostics.7, diagnostics.8, diagnostics.b2, router.2, asset:skills/magicspec/references/rules/bug-reporting.md, asset:skills/magicspec/CONSTITUTION.md, asset:skills/magicspec/SKILL.md, asset:CONTRIBUTING.md
- Changes: diagnostics.7 — the report the agent shows in the chat, the block it emits on meeting an engine bug as well as a draft, is the issue it would become: the title first, then the body in the sections of the issue form, in English (added); diagnostics.8 — when the person asks to report a problem with the engine or to send it a wish, the agent records a note from the person's words marked as their request, drafts it at once and offers it in the same turn; with the channel `off` it writes the same title and body in the chat and records nothing (added); diagnostics.5 — a note states whether the agent met the problem or the person asked for the report, and the draft says which (revised); diagnostics.b2 — `feedback note --from=agent|person` (revised); router.2 — text that is a report or a wish about the engine itself, rather than about the project, opens no help and goes to the bug-reporting rule (revised); the assets — the rule module's template and its request path, the kernel's bug-reporting section and checklist line, the router's reading, the contribution guide's report step
- Built by: M20
- Evidence: the report template of `references/rules/bug-reporting.md` lays out Symptom, Engine Version, Environment Context, File/Line, Reproduction and Hypothesis with no title, while the issue form `agent-feedback.yml` and `feedback draft` use a title and the sections Summary, What happened, Expected / suggestion, Impact, Environment, Engine-observed context and Report details; the module describes notes only for what the agent meets while working, and router.2 opens the help on a wish about the engine typed after `/magicspec`, offering the command router.4 reads it as — the project's `spec` or `goal`
- Why: a report the person copies or approves should reach the tracker in the one form its maintainers triage, whether the agent met the problem or the person asked for it

## C14 — The engine installs as a plugin, and a plugin's commands are `/magicspec:<command>`

- Source: a request of 2026-12-04, translated from Russian: "a plugin for Claude Code, Codex, Antigravity and other well-known models — see the examples in two sibling collections — without changing the current structure of the project, remembering that the user may use different AIs from different providers"; after the play-back: "I do not like `/magicspec:magicspec spec`, it is excessive — can it be `/magicspec:spec`?"
- Kind: revision
- Status: built
- Affects: router.2, router.6, bootstrap.2, maintenance.8, router.b2, bootstrap.b1, maintenance.b7, asset:skills/magicspec/SKILL.md, asset:skills/magicspec-dev/SKILL.md, asset:README.md, asset:docs/distribution.md, asset:docs/init.md
- Changes: maintenance.8 — the repository is a plugin marketplace of Claude Code and Codex listing one plugin whose source is the engine folder, the folder carries the plugin manifest of Claude Code, Codex and Antigravity with the engine version, one maintenance tool writes them and the command entries inside the version event, and the maintenance skill is marked internal (added); router.6 — one command entry per command of the table, hidden from the model's choice, that only runs the router with its command, so a plugin installation offers `/magicspec:<command>` (added); router.2 — the colon spelling an entry hands over is not corrected (revised); bootstrap.2 — in a plugin installation `init` writes no folder link and says so, and `antigravity` is a host (revised); router.b2 — `skills/magicspec/commands/` (added); maintenance.b7 — the marketplaces, `scripts/sync-plugin.js` and its call in `update-engine-meta.js` (added); bootstrap.b1 — `inPluginStore` and the `antigravity` row of `HOSTS` (revised); the assets — the router's sentence on the colon spelling, the maintenance skill's header, the installation section of the readme, the distribution page and the init page
- Built by: M21
- Evidence: router — "No host receives a per-command entry"; the distribution page — "there is no plugin channel"; the archived distribution specification retired the plugin on 2026-10-30 because its namespace brought a second printed form beside `/magicspec <command>`; no file of the repository is a host's plugin manifest or marketplace, and `init` in a plugin installation would link a project to a folder the next plugin update removes
- Why: a person who works with agents of several providers installs and updates the engine the way each agent installs its extensions, and the plugin's command stays one word after the engine's name

## C15 — Text after `/magicspec` that names no command runs as a specification, a rule or both

- Source: a request of 2026-12-04, translated from Russian: "after some use of the updated engine I want `/magicspec` without a command (such as `spec`) but with an argument that describes an idea or another request of the user, the AI deciding from the request whether it is a specification, a rule or both; what jarred when I typed an idea was a tautology, `/magicspec spec`, spec next to spec; so I propose to keep `/magicspec spec`, and also a form with no explicit command that determines what the text is and where to distribute it (a bare `/magicspec`, with nothing, still offers the choice of commands as now)"; after the first placement: "`/magicspec:magicspec <idea>` will not do — think how the plugin can have `/magicspec:spec <idea>` or `/magicspec <idea>`"
- Kind: revision
- Status: built
- Affects: router.2, router.4, router.6, workflows.3, router.b1, asset:skills/magicspec/SKILL.md, asset:skills/magicspec/CONSTITUTION.md, asset:skills/magicspec/workflows/help.md, asset:skills/magicspec/workflows/spec.md, asset:skills/magicspec/workflows/rule.md, asset:README.md, asset:docs/spec.md, asset:docs/rule.md, asset:docs/distribution.md
- Changes: router.4 — text that names no command is read and runs without the help: a statement of what the product should do runs `spec`, a convention for how the work is done runs `rule`, text that holds both runs `spec`, which hands the convention to `rule` first, and a defect report runs `fix`, each narrated as one decision line with its override; text that reads both ways is a specification; text that asks for another command's act (planned work, a chore, a build, a delivery, a measurement, a report) still opens the help with that command offered first; `spec` and `rule` typed with their text keep their reading (revised); router.2 — a first word one edit away from a command opens the help only when it is no word of the text's language, and any other text goes to router.4 (revised); router.6 — in a plugin installation text that names no command is typed as `/magicspec <text>`, the bare name the host resolves to the plugin's skill, never as `/magicspec:magicspec` (revised); workflows.3 — `spec` hands a convention the router's reading found to `rule` before it writes (revised); router.b1 — the dispatch steps of `SKILL.md` read and run that text (revised); the assets — the router's dispatch steps and its argument hint, the command-intake rule of the constitution, the help body's entry and its typed-text choice, the spec body's capture of a convention, the rule body's entry, the readme's and the user guide's pages for spec and rule, which show the form with no command, and the distribution page's plugin section, which names `/magicspec <text>` beside `/magicspec:<command>`
- Built by: M22
- Evidence: router.2 — "any other word opens the help with the typed text kept and offers first the command one edit away from it … or else the command that the reading of the text by router.4 names", so an idea typed with no command runs nothing until the person picks `spec`; router.4 — "any other change to behaviour, new or already built, is `goal`", and no reading names `rule`
- Why: an idea is the most frequent thing typed after the engine's name, and naming the command `spec` right after `magicspec` repeats it; the engine can tell an idea from a convention itself

## C16 — The folders the engine keeps at the root of the state folder begin with a full stop

- Source: the simulation pass of 2026-12-05 (finding SQ-02: `create-workspace --name=graph` and `--name=archives` succeed and put the workspace in the engine's own folder, which the printed ignore line keeps out of version control) and the owner's direction of 2026-12-09, translated from Russian: "make all the folders in the root of the state folder except the workspace folders dotted, invisible on Linux like the cache, or make a separate folder for the workspaces — think which is better"; and, after the choice: "after the new structure of the workspaces is built, raise the minor version to 4.1.0, since the changes claim a minor"
- Kind: revision
- Status: built
- Affects: kernel.3, sync.1, migration.4, kernel.b2, sync.b2, graph.b2, graph.b4, migration.b2, bootstrap.b1, asset:skills/magicspec/CONSTITUTION.md, asset:skills/magicspec/workflows/analyze.md, asset:skills/magicspec/workflows/spec.md, asset:skills/magicspec/workflows/plan.md, asset:skills/magicspec/references/retrospective.md, asset:docs/graph.md, asset:docs/migration.md, asset:docs/sync.md, asset:README.md
- Changes: kernel.3 — the folders the engine keeps at the root of the state folder (the graph, the archives of the earlier layout, the caches) are named with a leading full stop, which no workspace name has, so no workspace shares its name with one of them (revised); sync.1 — a first area, the layout, moves a folder held under its earlier name to its present name and leaves a registered workspace's folder alone (revised); migration.4 — the 3.x files of the project go under `.archives/3x/` of the state folder (revised); the assets — every path of the graph, the wiki, the query file and the root archive in the shipped text, the guides and the readme
- Built by: M23
- Evidence: kernel.3 — "found by its present name", and no sentence names a folder of the engine at the root of the state folder; bootstrap.6 — "validates the name" with a name rule that lets `graph` and `archives` through; the pre-flight reports no folder the state folder holds beside the registered workspaces
- Why: a workspace name and an engine folder share one namespace, and a name that cannot begin with a full stop is the one rule that keeps them apart without a list that grows with every folder the engine adds; the owner chose the dotted names, and the records the person works with stay at the root of the state folder

## C17 — A workspace name is never one that a file system reserves, and an unreadable registry says what to do

- Source: the simulation pass of 2026-12-05 (SQ-01: `create-workspace --name=CON` reports a created workspace whose live state is written to the console device on Windows, and `git add` of the state folder then fails; SQ-11 and SQ-13: a name that differs only in letter case is refused with a misleading line, the usage line shows the required name as optional, and a truncated `workspace.json` gives a bare parse error); the owner's request of 2026-12-09 to correct everything in the plan
- Kind: fix
- Status: built
- Affects: kernel.4, bootstrap.6, kernel.b2, bootstrap.b3, kernel.b1, asset:skills/magicspec/scripts/lib/commands.js
- Changes: kernel.4 — a name a file system reserves for a device is not a valid name, and a registry that cannot be read stops the run with one line naming the file and the remedy (revised); bootstrap.6 — `create-workspace` refuses a device name and a name that differs from a registered one only in letter case, names `--name` as required, and prints an undo line that works with the project as it stands (revised)
- Built by: M23
- Evidence: bootstrap.6 — "validates the name" with no sentence on what a name may not be; kernel.4 — "not a valid name" with no sentence on the reserved names
- Why: a name that loses what is written under it and breaks the commit of the whole state folder is the worst result a creation can have, and it is found only on one platform

## C18 — The writers of the project's records keep what they write whole

- Source: the simulation pass of 2026-12-05 (SQ-03: three finalizations started at once each raise the project version from the same value; SQ-04: `mark-built` records a milestone whose task is not done and leaves the live state naming that task as next; SQ-05: `release-changelog` writes an empty release, writes the same version twice and accepts a version below the newest; SQ-06: `record-diagnostic` accepts any code and a message of any length); the owner's request of 2026-12-09
- Kind: fix
- Status: built
- Affects: kernel.8, finalizer.2, finalizer.3, doc_set.7, diagnostics.1, finalizer.b2, doc_set.b3, diagnostics.b1
- Changes: kernel.8 — the project version and its changelog are a guarded record (revised); finalizer.2 — raising the version and adding the bullets is one step taken by one run at a time, which reads the version when it takes the step (revised); finalizer.3 — `release-changelog` refuses an unreleased section with no entry, a version already released and a version below the newest (revised); doc_set.7 — `mark-built` refuses a milestone with a must or should task that has no Done line (revised); diagnostics.1 — a code is capital letters, digits and underscores, a message is kept to 500 characters (revised)
- Built by: M24
- Evidence: kernel.8 — "the live memory of a workspace" is the only guarded record named; doc_set.7 — says what the command writes and no precondition; finalizer.3 — says what the command writes and no refusal; diagnostics.1 — "a malformed finding is dropped" with no sentence on what malformed is beyond the four fields
- Why: each of these writes a record that later steps and other people read as true, and a record written wrong is found a release later

## C19 — The checks name what is wrong in the terms of the project's layout, and the short help works everywhere

- Source: the simulation pass of 2026-12-05 (SQ-07: the pre-flight of a document set lists the registry, plan and ledger of the earlier layout as missing; SQ-08: after the move to the document set the pre-flight blames a constitution the migration moved; SQ-12: a committed copy of the engine is scanned as project code; SQ-09, SQ-10, SQ-14 to SQ-17: `-h` of one command fails, the whitelist printed after a finalization is the earlier layout's, a usage line shows another form, a label is cut in the middle of a name, option forms differ); the owner's request of 2026-12-09
- Kind: fix
- Status: built
- Affects: integrity.4, kernel.2, kernel.5, integrity.b2, kernel.b2, kernel.b6, finalizer.b4, asset:skills/magicspec/scripts/update-state.js, asset:skills/magicspec/scripts/detect-communities.js, asset:skills/magicspec/scripts/release-changelog.js
- Changes: integrity.4 — on a document set the pre-flight reports the set's documents, a moved constitution is no drift, a workspace registered under a reserved name and a folder held under an earlier engine name are findings with their remedies (revised); kernel.2 — `-h` is answered like `--help` by every subcommand (revised); kernel.5 — the copy of the engine that a host keeps inside the project is not scanned (revised)
- Built by: M24
- Evidence: integrity.4 — "which required artifacts of the workspace exist" names no artifact of the document set; kernel.2 — "given `--help`" says nothing of the short form; kernel.5 — a floor of names that does not hold the engine's own copy
- Why: a check that describes a 4.0 project with the files of the earlier layout sends an agent to create them, and a scan that reads the engine as the project reports the engine's own structure as the project's

## C20 — What the agent-driven run of the scenarios found is repaired, and the engine decides what it used to leave to the person

- Source: the agent-driven run of the engine's scenarios of 2026-12-09 (S-2, S-3, S-5, S-9, S-11, S-12, S-13, S-15, S-20 and the friction every driver met: a stack no one named stalls the first version, `init` prints the ignore lines for the person to add, the picker asks for an optional argument, `mark-built` over-claims units and corrupts a text that holds a dollar, a project with no version control lists the wrong artifacts, a finished goal is announced at every session start); the owner's request of 2026-12-09 to restore maximum automation
- Kind: fix
- Status: built
- Affects: workflows.3, workflows.5, router.2, router.3, bootstrap.3, bootstrap.5, doc_set.2, doc_set.3, doc_set.4, doc_set.7, audit.2, finalizer.1, finalizer.2, finalizer.5, constitution.4, constitution.6, session.1, session.3, bootstrap.b1, bootstrap.b3, doc_set.b1, doc_set.b3, audit.b1, finalizer.b1, finalizer.b2, finalizer.b4, session.b1, session.b2, workflows.b1, router.b1, constitution.b1, diagnostics.b2
- Changes: workflows.3 — the stack layer is always written and the stack is decided by the forecast, never asked (revised); bootstrap.3 — `init` writes the ignore block itself (revised); router.3 — the picker runs the default of an optional argument (revised); doc_set.7 — the map lists the units built and survives a dollar sequence (revised); finalizer.5 — a simulation finding names the repair on a document set (revised); constitution.4 — the three kinds of consent are defined (revised)
- Built by: M25
- Evidence: workflows.3 — "a stack not yet named is left to a later input", so a goal with no stack stalls; bootstrap.3 — "prints the lines"; router.3 — silent on the picker; doc_set.7 — "the current revision of every unit of the components it closes"; finalizer.5 — no sentence on a finding of a simulation; constitution.4 — "consent" with no definition
- Why: each of these asks the person, or stops, where the engine can decide and record its premise, and a person who cannot answer a question about a stack or an ignore file is left with a command that does nothing

## C21 — An idea typed after `/magicspec` is specified and built without stopping

- Source: the owner's request of 2026-12-09 to restore maximum automation for a person of any level — from one who knows nothing of technology and has an idea to a senior who knows the agent can do the work unseen — and the study of that day: an idea typed after `/magicspec` wrote only a specification and left the person to learn `plan`, `task` and `run`; a request for another command's work opened a picker; a bare `goal` on an empty project ended on one line; the picker recommended a single stage; the rule template told the agent to stop and ask; the installation prompt asked the version and the hosts
- Kind: revision
- Status: built
- Affects: router.2, router.3, router.4, workflows.7, constitution.4, router.b1, workflows.b2, constitution.b1
- Changes: router.4 — text that says what the product should do runs `goal`, and another command's act runs that command (revised); router.2 — quoted text is read by router.4 (revised); router.3 — a default with nothing to run asks for the argument, the picker recommends `goal` (revised); workflows.7 — a bare `goal` on a project with nothing written asks what to build (revised); constitution.4 — the command intake runs a reading and the idea intake covers `goal` (revised)
- Built by: M26
- Evidence: router.4 — "runs `spec`" and "runs nothing: the help opens with the typed text kept"; router.2 — "quoted text is always an idea for `spec`"; router.3 — silent on a default that has nothing to run; workflows.7 — silent on a project with nothing written; constitution.4 — silent on the reading of text and on an idea given to `goal`
- Why: the pipeline is automatic only inside `goal`, and a person who does not know the commands never reaches it; one input that goes from the idea to the built product, with questions left only for intent and consent, serves every level

## C22 — The builder reads the dead ends of its task, and a built repair sends the scenarios to run again

- Source: the second agent-driven run of the scenarios of 2026-12-09 (S-2 variant, S-11 friction): the run body of a document set gives the builder the pack and nothing else, so an Open line that records a dead end never reaches it; after a repair is built and every milestone is done the finalization says nothing is pending while the scenario still reads failed
- Kind: fix
- Status: built
- Affects: workflows.5, finalizer.5
- Changes: workflows.5 — the builder is given the Open lines of its task (revised); finalizer.5 — a built repair of a failing scenario step names `simulate` (revised)
- Built by: M27
- Evidence: workflows.5 — "reads nothing else of the documents"; finalizer.5 — "All milestones are done — nothing pending" with a failing step recorded
- Why: a dead end recorded to stop a repeat must reach the one who would repeat it, and a finding is closed only by a run, so the engine names it

## C23 — A stopped goal restarts its count, and init leaves a 3.x workspace alone

- Source: the cleanup pass of 2026-12-09 and the scenario S-12 finding 5: a goal that stopped for no progress kept `withoutProgress` at 3, so continuing it stopped at once; `init` wrote a 4.0 live-state file into a workspace of the earlier layout
- Kind: fix
- Status: built
- Affects: bootstrap.1, workflows.7
- Changes: bootstrap.1 — a workspace folder of the earlier layout receives no live state (revised); workflows.7 — a goal stopped for no progress is continued with the count set back to zero (revised)
- Built by: M28
- Evidence: bootstrap.1 — "the folder of the first workspace … holding only its live state" over a folder with INDEX.md; workflows.7 — the continue branch names no reset
- Why: running a goal again is a new attempt, and a command that migrates is the only one that may change a layout

## C24 — The map row lists a file once, the analysis of a workspace holding next/ takes the reverse mode, and a scenario run records the product's own version

- Source: the third agent-driven run of the scenarios of 2026-12-09 (S-23 defect 1, S-20 defect 2, S-11 friction): a new map row listed `src/sum.js` twice when two tasks created it; the `first-time` row of the analysis said Mode B runs for a workspace whose registry lists specifications, against the reverse mode for a workspace holding `next/`; two files could be read as the product's version
- Kind: fix
- Status: built
- Affects: doc_set.7
- Changes: doc_set.7 — a file two tasks create is listed once in the row (revised); the texts of the analysis, the scenario run and the task template are corrected, and a mark in a profile's vocabulary section adds no stack word, without a change of requirement
- Built by: M29
- Evidence: doc_set.7 — "from the Creates of the milestone's tasks" with two tasks naming one file; `analyze.md` — the `first-time` row against its Entry bullet
- Why: a row names each file once, and a text must not send a workspace to a mode its own entry rules out

## C25 — The engine snapshot has a writer, and a pre-flight warning names the stage that owns its finding

- Source: the scenario runs of 2026-12-09 (S-20 and S-23 friction: no script writes `engineVersion`) and the feedback note n8 (the `DOC_SET` warnings name `/magicspec spec` whatever the finding)
- Kind: fix
- Status: built
- Affects: constitution.2, integrity.4
- Changes: constitution.2 — the audit records the snapshot by a script (revised); integrity.4 — a `DOC_SET` warning names the owning stage (revised)
- Built by: M30
- Evidence: constitution.2 — "recorded by the last audit" with no writer; integrity.4 — `/magicspec spec engine` beside the next-step line `/magicspec plan engine`
- Why: an agent that edits a registry by hand can damage it, and a remedy that disagrees with the next step is two instructions for one fact

## C26 — The engine works on the document set only

- Source: the request of 2026-12-09 to remove the remaining traces of 3.x; every body carried the 3.x steps as its main path and the document set as an override
- Kind: revision
- Status: built
- Affects: bootstrap.5, bootstrap.b3, workflows.2
- Changes: bootstrap.5 — the choice of a workspace stops a command on the 3.x layout (revised); workflows.2 — a body ends there (revised)
- Built by: M31
- Evidence: workflows.2 — "applies the shared context module and runs the pre-flight" over a 3.x workspace, with no line saying the layout is no longer worked on
- Why: two layouts in every body and script double what each change must keep right, and the move to the document set exists

## C27 — The engine works on the document set alone

- Source: the request of 2026-12-10 to remove the remaining traces of 3.x as a milestone of its own, after C26 stopped every command on a workspace of the 3.x layout
- Kind: revision
- Status: built
- Affects: kernel.9, kernel.10, templates.1, constitution.3, finalizer.5, finalizer.6, finalizer.7, session.3, session.5, session.6, integrity.4, audit.4, sync.1, workflows.1, workflows.3, workflows.4, workflows.5, workflows.7, workflows.8, doc_set.1, finalizer.b5, asset:AGENTS.md, asset:docs/, graph.1, graph.2, graph.3, graph.5, audit.1, audit.2, audit.3, audit.5, kernel.b3, graph.b1, graph.b2, graph.b3, audit.b1, audit.b2
- Changes: kernel.9 — a workspace without the format is read only by the move (revised); kernel.10 — no reader of phase workbooks (revised); templates.1 — no form of the 3.x layout (revised); constitution.3 — no archival of phases (revised); finalizer.5 — the step is computed from the set alone (revised); finalizer.6 — phase archival (withdrawn); finalizer.7 — no archived phases in the report (revised); session.3, session.5, session.6 — the set's state, goal and milestones only (revised); integrity.4 — no registry, ledger or constitution checks, a workspace without the format names the move (revised); audit.4 — component and task files in place of specifications and workbooks (revised); sync.1 — no registry count (revised); workflows.1, workflows.3, workflows.4, workflows.5, workflows.7, workflows.8 — each body describes the set alone (revised); doc_set.1 — the not-a-set line names the move (revised); finalizer.b5 (withdrawn); AGENTS.md and the user guides lose the 3.x layout, `docs/migration.md` keeping the move; graph.1, graph.2, graph.3, graph.5 — the graph, its wiki, its snapshots and its queries hold the document sets alone (revised); audit.1 — coverage by specification tables (withdrawn); audit.2, audit.3, audit.5 — coverage and rationale read the map of a set (revised)
- Built by: M32
- Evidence: workflows.1 — "On a document set each pipeline body follows its own section for the set"; finalizer.6 — the archival of phase workbooks, which only the 3.x layout has
- Why: since C26 no command works on the 3.x layout, so its steps, scripts, forms and cases are dead text every change must still keep right; the move to the document set keeps its own readers

## C28 — One file of settings

- Source: the request of 2026-12-10: a settings file in the state folder where a person switches off what costs tokens (the state snapshots) and fits every other setting of the engine to the project
- Kind: addition
- Status: built
- Affects: kernel.11, kernel.b7, templates.4, templates.b1, bootstrap.1
- Changes: kernel.11 — the settings file, its defaults, its environment overrides and `settings` (added); kernel.b7 (added); templates.4 — the registry of workspaces holds no setting (revised); bootstrap.1 — `init` writes the settings file (revised); templates.b1 — the forms beside the document set, the settings form among them (revised)
- Built by: M33
- Why: settings are spread over the registry of workspaces and six environment variables that a person must know to find; one file with every key and its default makes them visible and changeable

## C29 — The commands beside the next step

- Source: the request of 2026-12-10: after a finished task or phase, show beside the step the pipeline requires the other commands that are worthwhile at that moment — those a non-stop run would use — set apart from it
- Kind: addition
- Status: built
- Affects: finalizer.8, finalizer.b6
- Changes: finalizer.8 — up to three optional commands with their reasons under their own heading before the handoff line (added); finalizer.b6 (added)
- Built by: M34
- Why: a person learns the engine's other commands at the moment they help, without the one required step losing its place

## C30 — The plugin manifests leave the engine folder

- Source: the request of 2026-12-10, with the plugin repositories under `d:/Storage/Repositories/ai/skills/` as the example: there the manifests stand at the root of the tree a host installs, which is the whole repository
- Kind: revision
- Status: built
- Affects: maintenance.8, maintenance.b7, asset:.claude-plugin/marketplace.json, asset:.agents/plugins/marketplace.json
- Changes: maintenance.8 — the marketplaces name a distribution branch holding the engine's files at its root with the manifests beside them, and the engine folder holds none (revised); maintenance.b7 — `sync-plugin --dist` writes the manifests into that tree (revised)
- Built by: M35
- Evidence: maintenance.8 — "The engine folder carries the plugin manifest each of Claude Code, Codex and Antigravity reads"
- Why: the host-specific folders are not part of the engine a person reads; the examples keep them at the root of the installed tree, and a distribution branch makes that root the engine alone, so an installation still copies nothing of the repository's tests, records or maintenance skill
- Assumption: Claude Code, Codex and Antigravity install a plugin from a named branch of a repository — if wrong: the manifests return to the engine folder and the marketplaces to the source `./skills/magicspec`

## C31 — The records of finalization, the pre-flight and the resume check say what the code does

- Source: the audit of the records at the end of the goal of 2026-12-10: units still described the layout the engine no longer reads
- Kind: clarification
- Status: built
- Affects: finalizer.1, finalizer.2, finalizer.4, integrity.4, integrity.5, integrity.6, finalizer.b1, finalizer.b2, finalizer.b3, finalizer.b4, integrity.b2, session.b2, session.b3
- Changes: finalizer.4 — finalization writes the `Next` line and answers an `Open` line, and keeps no progress counters (revised); integrity.5 — the warnings that fail the pre-flight are those of the engine's integrity and of the role cards (revised); integrity.6 — the registry scans it described are gone (withdrawn); integrity.4 — the settings warnings (revised); finalizer.1, finalizer.2 and the bindings — the names of one layout and of the settings file (revised)

## C32 — Nothing of an earlier engine is left

- Source: a request of 2026-12-10: get rid of everything old and of every tail of the old versions
- Kind: revision
- Status: built
- Affects: audit.2, audit.b1, bootstrap.1, bootstrap.2, bootstrap.5, bootstrap.6, bootstrap.b3, community.b1, constitution.2, constitution.4, constitution.b1, doc_set.1, doc_set.b1, finalizer.5, graph.6, graph.b4, integrity.4, integrity.b2, kernel.11, kernel.3, kernel.9, kernel.b2, kernel.b3, kernel.b6, kernel.b7, session.b2, session.b3, sync.1, sync.b1, sync.b2, templates.1, templates.4, workflows.1, workflows.2, workflows.8, workflows.9, workflows.b2, workflows.b3, migration.1, migration.2, migration.3, migration.4, migration.5, migration.b1, migration.b2, P12, term:state-folder
- Changes: migration.1 to migration.5 and their bindings — the engine moves no project between layouts (withdrawn); kernel.9 — a folder is a workspace when the registry names it; kernel.11 — no setting is read from the registry of workspaces; constitution.4 — two kinds of consent; workflows.8 — a convention is held by workspaces only, with no project-wide constitution; the other units — no step, warning, folder or exemption of an earlier layout (revised)
- Built by: M36
- Evidence: migration.2 — it moves the 2.x layout; kernel.9 — it tells a 3.x workspace from a document set, which no project on this engine holds
- Why: every such branch is read, tested and explained for projects that a release of the previous line already moves
- Assumption: a project still on an earlier layout installs release v4.0.35, which carries the moves, before the next release — if wrong: the move returns as a tool outside the engine

## C33 — The ignore block names everything generated and nothing a person writes

- Source: a request of 2026-12-10: decide what a project's `.gitignore` holds, build the mechanism for it at installation, and check that no installation brings a user anything extra
- Kind: fix
- Status: built
- Affects: bootstrap.3, bootstrap.b1, sync.6, sync.b3, maintenance.8
- Changes: bootstrap.3 — the block names the skill of every host where it lies, with no trailing slash, the rule files and what the engine rebuilds, and `init` warns of a committed file the project ignores; sync.6 — `sync` rewrites an existing block; maintenance.8 — every skill of the repository but the engine is internal (revised)
- Built by: M37
- Evidence: bootstrap.3 — a line ending in a slash does not match a symbolic link, a run without hosts dropped the host lines, and the pattern `*cache*/` matched a workspace folder of that name; maintenance.8 — three of the repository's own skills were not marked internal
- Why: a project must neither commit the engine nor lose its own records

## C34 — The graph reports coverage from the map

- Source: an override of 2026-12-10 of the decision that the graph reads document sets only: keep graph coverage computed from the map
- Kind: addition
- Status: built
- Affects: graph.1, graph.b1
- Changes: graph.1 — each workspace with a map has its coverage, the share of the files of its scope that a row holds (added)
- Built by: M38
- Why: the graph showed the files of a scope without saying which of them the records describe

## C35 — The documentation is suggested for sync only where the project keeps it

- Source: an amendment of 2026-12-10 of finalizer.8
- Kind: revision
- Status: built
- Affects: finalizer.8, finalizer.b6
- Changes: finalizer.8 — `docs sync` is listed when a change was built and the documentation the project keeps was not touched (revised)
- Built by: M38
- Evidence: finalizer.8 — "when a built change touched documented behaviour" states a condition no program reads, and the code asked for a `docs/` folder, so a project documented by its readme alone was never told
- Why: the unit and the code state one condition

## C36 — The runtime floor is a line that is still maintained

- Source: a request of 2026-12-10 to drop all legacy, and the question about Node.js 18 that followed it
- Kind: revision
- Status: built
- Affects: kernel.b1, kernel.b4
- Changes: kernel.b1 — the runner refuses a Node.js older than 22 (revised); kernel.b4 — the manifest names the same floor (revised)
- Built by: M39
- Evidence: kernel.b1 — Node.js 18 reached its end of life in April 2025 and Node.js 20 in April 2026
- Why: the engine promised to run on lines nobody repairs any more

## C37 — A product that moves on its own is driven fairly, and a game's roles say how

- Source: a request of 2026-12-11 to mine two external references, a studio that builds games with agents and a bridge that drives a running game, for what the engine and above all its roles lack
- Kind: revision
- Status: built
- Affects: roles.6, roles.7, roles.9, roles.10, workflows.6, roles.b1
- Changes: roles.6 — a parameter takes effect at once, the rules run without the presentation, a replay is proven, a failing run is kept, the kinds of evidence stay apart, the person's saved values hold, an asset is done when the running game shows it (revised); roles.7 — what the driving of a game caused decides no verdict (revised); roles.9 — a game is driven held, through the player's input, by a driver that no release build holds (added); roles.10 — the display of a game leaves the play in view (added); workflows.6 — a live step of `simulate` is the actor's own act, time that does not wait is held or sent whole, an unanswered action is looked at before it is repeated, several users act at once, and what the run started is stopped (revised); roles.b1 — realizes the two added units (revised)
- Built by: M40
- Evidence: workflows.6 — "live or traced and labelled as such" is silent about a product that moves on while the agent thinks, about a step done through a shortcut and about the instances a run starts; roles.6 — "so a run replays exactly" is stated and nowhere checked; roles.7 — a verdict `frustrated` may come from the agent's own delay
- Why: a live result or a player's verdict that the way of driving decided is wrong and looks right

## C38 — The document check says when the engine itself is altered

- Source: a request of 2026-12-11, after a validation run found that the workflows reading a set no longer look at the engine folder before they work
- Kind: revision
- Status: built
- Affects: integrity.7, integrity.b3
- Changes: integrity.7 — `check-docs` names an altered engine as a warning that changes neither findings nor exit code (added); integrity.b3 — one comparison serves both pre-flights (added)
- Built by: M41
- Evidence: integrity.4 — only `check-prerequisites` compares the folder with its manifest, while `spec`, `plan`, `task` and `run` start from `check-docs`
- Why: a locally altered engine builds a project with no word said about it

## C39 — A researcher answers what the project cannot

- Source: a request of 2026-12-11 to mine eight external references — two practice collections, two interface-design skills, a research engine, a documentation lookup service, a browser-driving command line and a browser-diagnostics server — for what the engine and above all its roles lack
- Kind: addition
- Status: built
- Affects: roles.1, roles.11, workflows.17, roles.b1, workflows.b1
- Changes: roles.11 — the researcher and its protocol (added); roles.1 — nineteen cards (revised); workflows.17 — the gates of spec, run and fix where a fact from outside is looked up (added); roles.b1 — the card file, and the units this request adds (revised); workflows.b1 — realizes the added units of the pipeline (revised)
- Built by: M42
- Evidence: none found — roles.6 asks for the documentation of the version in use for a game engine alone, and no unit says where any other fact from outside comes from
- Why: an interface written from memory fits a version the project does not have, and nothing says so

## C40 — A cause is confirmed by a check that goes red, and a check can fail

- Source: a request of 2026-12-11 to mine eight external references — two practice collections, two interface-design skills, a research engine, a documentation lookup service, a browser-driving command line and a browser-diagnostics server — for what the engine and above all its roles lack
- Kind: addition
- Status: built
- Affects: roles.12, roles.13, workflows.18, workflows.b2
- Changes: roles.12 — the diagnosis (added); roles.13 — what a check must be, and what exists held before it is replaced (added); workflows.18 — fix and run rest a repair on the diagnosis (added); workflows.b2 — realizes the added units of the other bodies (revised)
- Built by: M43
- Evidence: roles.3 — "the debugger finds a cause by reproduction before any repair" says what and not how; no unit says what makes a check worth its result
- Why: a repair of a guessed cause and a check that cannot fail both look finished

## C41 — A finding says what it rests on

- Source: a request of 2026-12-11 to mine eight external references — two practice collections, two interface-design skills, a research engine, a documentation lookup service, a browser-driving command line and a browser-diagnostics server — for what the engine and above all its roles lack
- Kind: revision
- Status: built
- Affects: roles.14, workflows.12, workflows.13
- Changes: roles.14 — a finding survives an attempt to refute it, and what is easily missed (added); workflows.12 — refutation, the marks for what was there before and what is unconfirmed, text addressed to the reviewer (revised); workflows.13 — the four questions of a security finding, the meaning of a severity, what is reachable and unused, the phases of a slow path, memory by a repeated action (revised)
- Built by: M43
- Evidence: workflows.13 — "each finding with its place, an exploit scenario and a remediation" gives a severity no meaning and asks nobody whether the fault can be reached
- Why: a false finding costs a repair of something that works, and hides the true ones

## C42 — Work is cut by its shape

- Source: a request of 2026-12-11 to mine eight external references — two practice collections, two interface-design skills, a research engine, a documentation lookup service, a browser-driving command line and a browser-diagnostics server — for what the engine and above all its roles lack
- Kind: addition
- Status: built
- Affects: roles.15, workflows.19
- Changes: roles.15 — the shapes of the planner and the tests of the skeptic (added); workflows.19 — the shapes in task and the order of an upgrade in the chore lane (added)
- Built by: M44
- Evidence: none found — workflows.5 sends a dependency bump to the chore lane and says nothing of how an upgrade is made
- Why: a wide change or an upgrade made in one move leaves a product that does not work and no way to tell which part broke it

## C43 — An interface is specified for its purpose and at its extremes

- Source: a request of 2026-12-11 to mine eight external references — two practice collections, two interface-design skills, a research engine, a documentation lookup service, a browser-driving command line and a browser-diagnostics server — for what the engine and above all its roles lack
- Kind: addition
- Status: built
- Affects: roles.7, roles.16, asset:skills/magicspec/templates/design-system.md
- Changes: roles.16 — purposes, directions, extremes, words, truth of what is shown, ways of input and the closing by looking (added); roles.7 — the application's lens also judges too much to weigh at once and the first thing of value (revised); the design-system form gains the places these are written in (revised)
- Built by: M45
- Evidence: roles.4 — "the interface designer carries an interface from design context to verification by looking" is silent about what a surface is for, about content at its extremes and about what closes a finding
- Why: an interface that is right with three short names and one good connection is wrong in use

## C44 — A live step is read from every side the product shows

- Source: a request of 2026-12-11 to mine eight external references — two practice collections, two interface-design skills, a research engine, a documentation lookup service, a browser-driving command line and a browser-diagnostics server — for what the engine and above all its roles lack
- Kind: addition
- Status: built
- Affects: roles.17, workflows.20
- Changes: roles.17 — act by the accessible structure, read what the product reported, fail a dependency at the edge, start clean, keep no sign-in (added); workflows.20 — the same in simulate (added)
- Built by: M45
- Evidence: workflows.6 — a live step is compared with its expected outcome and nothing else the product said is read
- Why: a step passes while the product reports the error that the next user will meet

## C45 — What is written down serves the next reader

- Source: a request of 2026-12-11 to mine eight external references — two practice collections, two interface-design skills, a research engine, a documentation lookup service, a browser-driving command line and a browser-diagnostics server — for what the engine and above all its roles lack
- Kind: revision
- Status: built
- Affects: roles.18, workflows.8, workflows.14, workflows.15
- Changes: roles.18 — the parts of seven cards (added); workflows.8 — rules read from code with their values, suspected defects apart, a retrospective that looks at the surroundings (revised); workflows.14 — what a pull request says (revised); workflows.15 — one home for a fact and the page review (revised)
- Built by: M46
- Evidence: workflows.15 — "every fact checked" holds each page true and lets two pages state one fact; workflows.8 — documents are written from the code with no word about a defect found there
- Why: a record that repeats, guesses or flatters misleads whoever works from it next

## C46 — An inconclusive step counts as a failed one for the next step

- Source: the suite run of 2026-12-11 over the cases T425–T432
- Kind: clarification
- Status: built
- Affects: roles.7
- Changes: roles.7 — an inconclusive step, like a failed one, sends the run to the repair before any proposal (revised)

## C47 — The plugin passes the vendors' directory checks

- Source: a request of 2026-12-11 to publish the plugin to the marketplaces of Claude, Codex and Antigravity
- Kind: addition
- Status: built
- Affects: maintenance.9, maintenance.b7
- Changes: maintenance.9 — the readme, license, icon and listing fields of the distribution, the privacy statement and the upload tree for ChatGPT and Codex (added); maintenance.b7 — the listing files and fields and the upload tree (revised)
- Built by: M47
- Evidence: maintenance.8 — the manifests are checked by the hosts' installers only; the Claude directory refuses a plugin without a readme, the Codex upload takes skills only under `skills/`, and the Antigravity catalog asks for a logo and a display name
- Why: a plugin that installs from its own marketplace is still refused by every vendor's directory

## C48 — No change without a way back

- Source: a request of 2026-12-11 (translated): "a very important rule, wired into the engine and into every use of the agent, for all areas of development, CI/CD included: do not change what you will not be able to change or delete"
- Kind: addition
- Status: built
- Affects: constitution.8, constitution.b1, constitution.b2, workflows.21, workflows.b1, workflows.b2, ci.2, ci.b2, maintenance.b7
- Changes: constitution.8 — the prohibition, creating beside deleting, the three cases and the choice that can be undone (added); constitution.b1 — the eleventh section and E1 defined by it (revised); constitution.b2 — the module with the look-up, the naming of each act and the report (revised); workflows.21 — the rule at the step of spec, plan, task, run, review, ship and guard (added); workflows.b1, workflows.b2 — the bodies that carry it (revised); ci.2, ci.b2 — nothing published is replaced (revised); maintenance.b7 — the distribution branch grows by a commit (revised)
- Built by: M48
- Evidence: constitution.4 — the first kind of consent is "an action that destroys or cannot be undone", and no rule says how that is recognised or that creating something can be permanent; workflows.16 — the warning before a destructive command holds only while `guard careful` is set; ci.2 — the job replaced the distribution branch and the files of a published version; in the field, a session published six security advisories that only the support of the hosting can delete, and the person noticed afterwards
- Why: what is created and cannot be changed again harms as much as what is deleted, and a rule that has to be switched on does not protect the session that forgot it

## C49 — A builder's work is bounded, reported and not graded by itself

- Source: a request of 2026-12-11 to improve the engine from the owner's skill library, category by category, starting with orchestration
- Kind: addition
- Status: built
- Built by: M49
- Affects: roles.19, workflows.22, roles.b1, workflows.b1, workflows.b2
- Changes: roles.19 — the brief and the demand of a dispatch, the four reports, three returns, no grading of its own checks (added); workflows.22 — the report taken by `run`, the dependency that is real, independent causes diagnosed side by side (added); roles.b1, workflows.b1, workflows.b2 — realize them (revised)
- Evidence: workflows.5 — the run records a Dead-End Record and a Done line, but nothing says how a builder reports back, how often a task may return, or that a builder may not change a check to pass; workflows.4 — the Parallel mode serializes by file, but nothing says that `After` is for a real dependency only; workflows.6 — `fix` diagnosed one defect at a time
- Why: a builder that can only say "done" hides doubt, a task that returns without limit never ends, and a check changed by the one it judges proves nothing

## C50 — A change knows what uses it, and a record that disagrees with the tree is settled by looking

- Source: a request of 2026-12-11 to continue mining the owner's skill library, category by category: context and memory
- Kind: addition
- Status: built
- Built by: M50
- Affects: roles.20, workflows.23, doc_set.6, roles.b1, workflows.b2, workflows.b3, doc_set.b2
- Changes: roles.20 — the coder reads both sides of what it changes and the reviewer looks for the user the diff did not read (added); workflows.23 — the order of sources, the correction in place, the output of a red check kept and a saved note that names and does not retell (added); doc_set.6 — the pack ends with the task's check (revised); roles.b1, workflows.b2, workflows.b3, doc_set.b2 — realize them (revised)
- Evidence: roles.5 — the coder reads the pack and the rule units but nothing says to read the callers of what it changes, so a diff can break a user nobody looked at; workflows.2 — the context load fences recorded state against the person's request but not against the tree, and a correction written beside a wrong record leaves the wrong one standing; doc_set.6 — the pack puts the check third and ends with built files, the least-read place
- Why: most defects of an agent are a changed thing whose user it never read, a record trusted over what is there, and a goal lost in the middle of a long text

## C51 — A check is chosen for what it shows, and a claim is no stronger than its check

- Source: a request of 2026-12-11 to continue mining the owner's skill library, category by category: verification, review and testing
- Kind: addition
- Status: built
- Built by: M51
- Affects: roles.21, workflows.24, roles.b1, workflows.b1
- Changes: roles.21 — the shape of a substitute, no retry as a repair, inputs by class and property, the quality word as a gate, traceability in both directions and a limitation that is no finding (added); workflows.24 — a `Done` line that says what was run and what it did not reach (added); roles.b1, workflows.b1 — realize them (revised)
- Evidence: roles.13 — a check must be able to fail, but nothing says how its substitutes are shaped, what happens to one that fails by chance, or how its inputs are chosen; roles.5 — the code review catches a change nobody asked for and not a part of the task the diff leaves out; workflows.5 — a task is recorded `Done` with an outcome of any strength, so "should work" and "measured" read alike
- Why: a check that fits a mock, a retry that hides a flaw, an input chosen by luck, a goal half built and a hope written as a result each let a task be recorded done that is not

## C52 — What exists is used, a failing check is placed, and a decision names what it passed over

- Source: a request of 2026-12-11 to continue mining the owner's skill library, category by category: debugging, code quality, architecture and delivery
- Kind: addition
- Status: built
- Built by: M52
- Affects: roles.22, workflows.25, workflows.26, roles.b1, workflows.b1, workflows.b2
- Changes: roles.22 — the search before writing, the second owner, the effect that undoes another, the backward trace and the retirement of the old path (added); workflows.25 — the failing checks of the hosting placed before they are a defect (added); workflows.26 — a decision names what it passed over (added); roles.b1, workflows.b1, workflows.b2 — realize them (revised)
- Evidence: roles.5 — the coder is told to keep the diff small but not to look for what already does the work, so a purpose is built twice; workflows.6 — `fix` takes words, pull request comments and review findings but not the checks of the hosting, which is where a change most often shows a defect first; workflows.5 — the decision record has a reason but not the alternatives, so a settled fork is weighed again
- Why: an agent reimplements what exists, trusts a red pipeline to be its own fault or reruns it until green, and reopens what was decided

## C53 — A rule carries its case, and what always loads is paid for

- Source: a request of 2026-12-11 to continue mining the owner's skill library, category by category: authoring of rules and prompts, and learning from a session
- Kind: addition
- Status: built
- Built by: M53
- Affects: roles.23, workflows.27, roles.b1, workflows.b2
- Changes: roles.23 — the line of an always-read file that nothing acts on is named for removal or a pointer (added); workflows.27 — a rule of the set may carry the case that breaks it and the case that keeps it (added); roles.b1, workflows.b2 — realize them (revised)
- Evidence: workflows.8 — a rule has its scope, its check and its reason but no case, so where its line falls is read from the words alone; roles.4 — the retrospective analyst proposes rules and checks but never asks what the rules and steering text already read in every session do
- Why: a rule read without a case is applied too wide or too narrow, and a file read in every session grows by lines that change nothing

## C54 — A dependency is weighed before it is taken, a page has one kind and a pointer names its branch

- Source: a request of 2026-12-11 to continue mining the owner's skill library, category by category: research and documentation
- Kind: addition
- Status: built
- Built by: M54
- Affects: roles.24, roles.25, workflows.28, roles.b1, workflows.b1
- Changes: roles.24 — the weighing of a dependency against building it (added); roles.25 — one kind to a page and the pointer that names its branch (added); workflows.28 — the question of a maintained library at the External Facts gate of `spec` and `run` (added); roles.b1, workflows.b1 — realize them (revised)
- Evidence: roles.11 — the researcher answers the interface of a library at the version in use but is never asked whether to take one, so a common need is built by hand; roles.18 — the docs specialist checks coverage and the one home of a fact but not that a page serves one purpose; roles.4 — the prompt engineer cuts load by words and not by moving reference behind a pointer
- Why: an agent writes by hand what a maintained library serves, a page that teaches and lists and explains at once serves none of its readers, and a long always-read document is shortened by trimming words that carry meaning

## C55 — Two domain stances: what a product trusts and how a service fails

- Source: a request of 2026-12-11 to continue mining the owner's skill library and to create new roles where a direction has none: the categories of application security, backend and interfaces of services
- Kind: addition
- Status: built
- Built by: M55
- Affects: roles.1, roles.26, roles.27, workflows.29, roles.b1, workflows.b1, asset:skills/magicspec/roles/coder.md, asset:docs/spec.md
- Changes: roles.1 — twenty-one cards, the security engineer and the service engineer added (revised); roles.26 — what a product trusts is stated and checked by the attempt it refuses (added); roles.27 — a service's calls, data and failures are stated and made to happen (added); workflows.29 — the two stances activated at the gates of spec, task and run (added); roles.b1, workflows.b1 — realize them (revised)
- Evidence: roles.4 — the review reads a diff through a Security lens after the code is written, and no card states at the unit what is trusted, who may do what or which attempt must be refused; the engine's cards hold nothing for a service that runs unattended and keeps data — its contract, its migrations, an effect received twice, a call without an end — so each is decided at the keyboard
- Why: a product with accounts, input from outside or stored data is judged by what it refuses and how it fails, and without a stance for them an agent states these in adjectives, checks only the run that succeeds and finds the failure in use

## C56 — A feature a model performs is judged by a set of cases that can fail

- Source: a request of 2026-12-11 to continue mining the owner's skill library and to create new roles where a direction has none: the category of language-model and machine-learning engineering
- Kind: addition
- Status: built
- Built by: M56
- Affects: roles.1, roles.28, workflows.30, roles.b1, workflows.b1, asset:skills/magicspec/roles/coder.md, asset:docs/spec.md
- Changes: roles.1 — twenty-two cards, the AI engineer added (revised); roles.28 — a feature a model performs is judged by a set of cases that can fail (added); workflows.30 — the AI stance activated at the gates of spec, task and run (added); roles.b1, workflows.b1 — realize them (revised)
- Evidence: roles.13 — the test engineer holds that a check can fail, but no card states what a check of a model's answer is: a set of cases that exists before the prompt, a bar fixed before a score is read, a comparison with the run before; roles.4 — the prompt engineer reviews how reliably a text steers a reader and never whether a product that ships a prompt gives good answers
- Why: a product that ships a model's answers is judged by handfuls of answers that looked right, its bar is lowered when it fails, several things change between two runs, and the output of the model is trusted where it is untrusted input

## C57 — The person is asked and told in terms they can act on

- Source: a request of 2026-12-12 to continue mining the owner's skill library: the categories of idea intake and specification and of planning
- Kind: addition
- Status: built
- Built by: M57
- Affects: workflows.31, workflows.32, workflows.b1, workflows.b3
- Changes: workflows.31 — a task, a milestone, a unit or a change is never its address alone in what is written to the person (added); workflows.32 — a round of the intake holds only questions that can be answered now, and a question only another person can answer is written out to be sent (added); workflows.b1, workflows.b3 — realize them (revised)
- Evidence: constitution.4 — a next step, an override and a consent are narrated, and nothing says how the work they name is called, so a report reads as a row of addresses the person has to look up; workflows.1 — the intake bounds a round to three questions and does not say that one hanging on another's answer waits, and an answer the person does not hold is delegated and the question is lost
- Why: the person answers for work they cannot identify by number, answers a question whose options the next answer changes, and has nothing to send to the one who knows

## C58 — What is built is reached

- Source: a request of 2026-12-12 to continue mining the owner's skill library: the category of planning
- Kind: addition
- Status: built
- Built by: M58
- Affects: roles.29, roles.b1
- Changes: roles.29 — the coder joins new code to where the product reaches it, the review traces to it, and the plan holds how the product gets to its user (added); roles.b1 — realizes it (revised)
- Evidence: roles.2 — the review checks the users of what a diff changes and not whether what a diff adds has one, so a screen or a handler that nothing registers passes with its own tests green; roles.15 — the first milestone is run as the product and no card asks how the product reaches the person who installs or visits it
- Why: an agent builds a part, proves it alone and reports it done while the product cannot reach it, and a finished product has no way to its user

## C59 — How a product gets out and what an installed copy relies on

- Source: a request of 2026-12-12 to continue mining the owner's skill library: the categories of delivery and of mobile and desktop development
- Kind: addition
- Status: built
- Built by: M59
- Affects: roles.1, roles.30, roles.31, workflows.33, roles.b1, workflows.b1, asset:skills/magicspec/roles/coder.md, asset:docs/spec.md
- Changes: roles.1 — twenty-four cards, the DevOps engineer and the application engineer added (revised); roles.30 — a delivery goes out, comes back and is shown to work (added); roles.31 — an installed copy keeps working (added); workflows.33 — the two stances activated at the gates of spec, task and run (added); roles.b1, workflows.b1 — realize them (revised)
- Evidence: roles.29 — the planner gives a product the work that gets it to its user, but no card states what that work must hold: nothing names the way back of a release, the preview of a change of an environment or what a green pipeline does not show; roles.27 — the service engineer states the server's contract, and nothing states what a copy already installed goes on relying on, what an update skipping versions does to its data or that a signing key cannot be replaced
- Why: an agent writes a deploy that has no way back, calls a release working from a green run, and changes a contract or a stored format as if every installed copy had updated; the harm of each is found by the person's users

## C60 — Nothing said is dropped

- Source: a request of 2026-12-12 to continue mining the owner's skill library: the skills not placed in a category
- Kind: addition
- Status: built
- Built by: M60
- Affects: workflows.34, workflows.b1
- Changes: workflows.34 — every separate ask of an input is accounted for (added); workflows.b1 — realizes it (revised)
- Evidence: the dispatch of raw input maps topics to units and names no end for an ask that maps to none, so an ask made in passing inside a long message can leave no trace
- Why: a person who says four things and gets three back learns of the fourth only when the product lacks it

## C61 — A builder may connect its work, and nothing billed or registered is made unasked

- Source: the cognitive simulation of 2026-12-12 over the changes C57 to C60
- Kind: fix
- Status: built
- Affects: roles.19, roles.30, roles.31, workflows.22, roles.b1, workflows.b1
- Changes: roles.19 — the builder also writes what its change cannot do without (the join, a user, the replaced path, the manifest of a dependency); roles.30 — nothing billed is created without consent; roles.31 — the identity is registered or given to others only with consent; workflows.22 — `Creates` names the joining file; roles.b1, workflows.b1 — realize them (revised)
- Built by: M61
- Evidence: roles.19 — the brief let a builder write only the files its task creates, while roles.29 requires new code to be joined in the same diff and fails a diff that leaves it unreached, so a task whose join is in an existing file could not finish; roles.30 — a disposable place that is billed could be created and only then named; roles.31 — writing an identifier into a local file read as an act that needs consent
- Why: a builder that may not write the join returns until the task is given up, and money spent cannot be taken back

## C62 — A product for others is specified with its people

- Source: a request of 2026-12-12 to mine the owner's skill library on product management and user research
- Kind: addition
- Status: built
- Affects: roles.1, roles.32, workflows.35, roles.b1, workflows.b1
- Changes: roles.1 — twenty-five cards (revised); roles.32 — the product manager (added); workflows.35 — the Product Design gate (added); roles.b1, workflows.b1 — realize them (revised)
- Built by: M62
- Evidence: the product document states who the product is for in at most five lines and what it leaves out; no unit, card or gate asks what people do now, which statement about them is only assumed, which assumption could sink the work or how anyone will know it worked, and only a game states a hypothesis that can fail
- Why: a product built exactly to its specification can still be one nobody needs, and nothing says so before its users do

## C63 — What reaches the person holds no HTML

- Source: a report of 2026-12-12: HTML tags of a collapsed section showed as text in the agent's replies
- Kind: fix
- Status: built
- Affects: workflows.31, workflows.b1
- Changes: workflows.31 — what the agent writes to the person holds no HTML tag; workflows.b1 — realizes it (revised)
- Built by: M63
- Evidence: workflows.31 — it states what a report carries and nothing about the markup a chat or a terminal can show
- Why: a tag the host does not render is noise around the very text the person has to read

## C64 — A stance is stated once

- Source: a measurement of 2026-12-12: the stance blocks were 16 to 22 percent of the spec, task and run bodies, and five of them and the product gate repeated their cards
- Kind: revision
- Status: built
- Affects: roles.33, workflows.30, workflows.35, workflows.36, roles.b1, workflows.b1
- Changes: workflows.36 — the bodies list condition and role (added); roles.33 — the cards state what each gate asks (added); workflows.30, workflows.35 — the text they asked of a body is in the card (revised); roles.b1, workflows.b1 — realize them (revised)
- Built by: M64
- Evidence: workflows.30 — it asks the task body to put the set before the prompt, which the card already states; workflows.35 — it asks the spec body to state what the card states
- Why: every run read the instructions of five stances it did not use, and a sentence stated twice drifts apart

## C65 — Data work has a stance

- Source: the second pass over the owner's skill library, 2026-12-12: data, databases and pipelines
- Kind: addition
- Status: built
- Affects: roles.1, roles.34, workflows.37, roles.b1, workflows.b1
- Changes: roles.1 — twenty-six cards (revised); roles.34 — the data engineer (added); workflows.37 — the Data gates (added); roles.b1, workflows.b1 — realize them (revised)
- Built by: M65
- Evidence: the service card covers the store and its calls; no unit, card or gate says that an input is looked at before a step is written, that rows lost or doubled are counted, or that a figure is checked a second way
- Why: a wrong figure looks as plausible as a right one and raises no error, so a person decides by it

## C66 — A running service is heard, and its records are not obeyed

- Source: the second pass over the owner's skill library, 2026-12-12: observability and performance
- Kind: addition
- Status: built
- Affects: roles.35, roles.36, roles.b1
- Changes: roles.35 — alerts, labels and a change that did not help (added); roles.36 — what a log or a tracker holds (added); roles.b1 — realizes them (revised)
- Built by: M66
- Evidence: the service card asks for logs and counts and says nothing of who is told or when; a pasted report is treated as material, while a log or a tracker read by a tool is not named; an optimization that moved nothing may stay
- Why: an alert on everything is ignored on the night it matters, and a record of production is written partly by outsiders

## C67 — A program others call has a stance

- Source: the second pass over the owner's skill library, 2026-12-12: languages and command-line tooling
- Kind: addition
- Status: built
- Affects: roles.1, roles.37, workflows.38, roles.b1, workflows.b1
- Changes: roles.1 — twenty-seven cards (revised); roles.37 — the tool engineer (added); workflows.38 — the Tool gates (added); roles.b1, workflows.b1 — realize them (revised)
- Built by: M67
- Evidence: the cards cover a server, an installed application and a screen; none says what a command's output, exit code or a library's exported name promises to those who call it, or that a package is tried as installed
- Why: a script or a program that relies on them breaks without a word to their author

## C68 — A screen keeps what was typed and knows its place

- Source: the second pass over the owner's skill library, 2026-12-12: interfaces and front-end work
- Kind: addition
- Status: built
- Affects: roles.38, roles.b1
- Changes: roles.38 — forms, addresses, order of answers and formats (added); roles.b1 — realizes it (revised)
- Built by: M68
- Evidence: the interface card states views, accessibility, slow connections and long text; nothing says when a field is checked, what reload and back show, what a late answer does or how a date and an amount are formatted
- Why: these are the faults people meet first and a picture of the screen never shows

## C69 — A dispatched builder has its cards, and no task waits for what nobody present can see

- Source: the cognitive simulation of 2026-12-12 over the five cards of C62 and C65 to C67
- Kind: fix
- Status: built
- Affects: roles.15, roles.19, roles.31, roles.32, roles.37, workflows.22, roles.b1, workflows.b1
- Changes: roles.19, workflows.22 — the builder is told the cards it works by and reports what their gates name; roles.15 — a test with people is no task's check; roles.31 — a task is checked by what the session can run; roles.32 — the questions for real people are kept in the product document; roles.37 — a program that ships no package is run from a clean checkout; roles.b1, workflows.b1 — realize them (revised)
- Built by: M69
- Evidence: roles.19 — the brief was a closed list without the role cards, so a dispatched builder had no stance to adopt; roles.15 — an assumption about people was to be tried first by a task, which no agent can finish, while the product manager's card says the build waits for no test; roles.31 — a task could name a real device as its observation, which a session without one can never meet; roles.32 — the interview had no place, and was lost with the conversation; roles.37 — the gate asked for a built package of a program that has none
- Why: a stance that does not reach the builder changes nothing, and a check nobody can run holds its milestone open for good

## C70 — A run leaves the person's data alone, and an offline application needs no update gate

- Source: a run of the cards on a live game project of the owner, 2026-12-12
- Kind: fix
- Status: built
- Affects: roles.31, roles.39, constitution.8, roles.b1, constitution.b2
- Changes: roles.39 — a run keeps off the person's data (added); constitution.8 — the module names it as an act without a way back (revised); roles.31 — the way to require an update is asked of an application that calls a server of the product; roles.b1, constitution.b2 — realize them (revised)
- Built by: M70
- Evidence: the game's test suite and its builds write logs and settings into the user data folder where the owner's own settings lie, and nothing in the engine told an executor to run them elsewhere; the application card demanded a way to require an update, built before the first release, of an offline game that calls no server
- Why: a setting or a save overwritten by a test cannot be brought back, and a gate that does not fit makes work nobody needs

## C71 — A bare unknown word after a command is not an unknown workspace

- Source: the finding S-10 step 1 of the simulation run of 2026-12-13
- Kind: fix
- Status: satisfied
- Affects: kernel
- Changes: none — no unit differs; the scenario names the workspace as `--workspace`, the form whose refusal a unit states
- Built by: —
- Evidence: kernel.4 — an unregistered name given as `--workspace` is refused before the subcommand runs; no unit states that a bare word stops a command, and the context module and the task body read such a word as the command's own argument
- Why: a step may expect only what a unit states; whether a mistyped workspace name should stop a command is the owner's to decide

## C72 — Every resume line names the resume command

- Source: the finding S-16 step 2 of the simulation run of 2026-12-13
- Kind: fix
- Status: satisfied
- Affects: session
- Changes: none — the scenario's expected line gains its ending
- Built by: —
- Evidence: session.3 — each line names `/magicspec resume`; the printed goal line ends with it
- Why: the expected line was shorter than the line the product prints

## C73 — The scenario of the withdrawn move is removed

- Source: the finding S-20 step 2 of the simulation run of 2026-12-13
- Kind: fix
- Status: satisfied
- Affects: migration
- Changes: none — the scenario S-20 is removed and the other numbers stay
- Built by: —
- Evidence: P12 is Out and C32 withdrew the move and its units; the router lists no command for it
- Why: a scenario of a withdrawn behaviour can never be judged again

## C74 — An unknown unquoted word after a command stops it

- Source: the owner's request of 2026-12-13, translated: "stop on an unknown word without quotes after a command"; the finding S-10 step 1 of the simulation run of 2026-12-13 (C71)
- Kind: revision
- Status: built
- Affects: workflows.39, router.4, router.b1, workflows.b3
- Changes: workflows.39 — a bare unknown word stops the command (added); router.4 — such a word is never routed to `goal`; router.b1, workflows.b3 — realize them (revised)
- Built by: M71
- Evidence: router.4 — text after a named command that cannot be that command's argument is routed to `goal` as an idea; no unit states what a bare unknown word does, and the task, plan and analyze bodies read it as a directive for the default workspace
- Why: a mistyped workspace name is read as text and acted on in another workspace

## C75 — The next milestone to decompose is the one the task stage selects

- Source: the defect report of 2026-12-14, from the audit of the routine a model performs by hand: the step finalization and `sync` name takes the first milestone without tasks in the plan's order
- Kind: fix
- Status: built
- Affects: finalizer.5, finalizer.b4, workflows.b1
- Changes: finalizer.5 — the milestone whose tasks are not written is the one the task stage selects, and one whose `Needs` are not done yields to the observation of the first milestone not done whose tasks are written (added); finalizer.b4 — `nextStep` selects it so (revised); workflows.b1 — the status body's table and the run body's handoff name the same milestone (revised)
- Built by: M72
- Evidence: finalizer.5 is silent on which milestone without tasks is the step, while the task body's Step 2 selects one not done, its `Needs` done, of the highest priority; reproduced by calling `nextStep` of `lib/doc-set-state.js`: with `M1` (`could`) before `M2` (`must`) it names the tasks of `M1`, and with `M1`'s tasks done and not observed and `M2` needing `M1` it names the tasks of `M2`, which the task stage does not select; the harness case "finalize names the stage a 4.0 workspace waits for" pins the second reading
- Why: the next step finalization prints sends `task` to a milestone it will not decompose, or past one of higher priority

## C76 — One call loads the context of a command

- Source: the owner's request of 2026-12-14, translated: "formalize and fix through the engine" — the audit of the routine a model performs by hand
- Kind: addition
- Status: built
- Affects: session.7, session.b5, workflows.2
- Changes: session.7 — one call routes, prints the drift, resume, guard and Open lines and the pre-flight, and starts the record (added); session.b5 — realizes it (added); workflows.2 — the bodies load their context by it (revised)
- Built by: M73
- Evidence: workflows.2 and the context module name four separate calls and a comparison of two files the agent makes itself; no script prints the drift line of the constitution
- Why: every command spends several calls and the rules of their arguments on a load that a reading of files decides

## C77 — The live state is written through one writer

- Source: the owner's request of 2026-12-14, translated: "formalize and fix through the engine" — the audit of the routine a model performs by hand
- Kind: addition
- Status: built
- Affects: session.8, session.b6, workflows.5
- Changes: session.8 — the Now, Done, Open, dead-end and guard lines are written by a writer under the lock (added); session.b6 — realizes it (added); workflows.5 — the run body uses it (revised)
- Built by: M74
- Evidence: workflows.5 records a task start and its dead ends; the run body writes them by editing the file, keeps at most five dead ends per task by hand and serializes the writes of parallel tracks itself, while the readers parse the lines by pattern
- Why: a hand-written line that misses its shape breaks the next step finalization computes, and parallel tracks need a lock

## C78 — The briefing is computed

- Source: the owner's request of 2026-12-14, translated: "formalize and fix through the engine" — the audit of the routine a model performs by hand
- Kind: addition
- Status: built
- Affects: session.9, session.b7
- Changes: session.9 — the status briefing is printed by a script whose next step is the one finalization computes (added); session.b7 — realizes it (added)
- Built by: M76
- Evidence: the status body composes seven sections from six files and keeps its own table of the next step beside the function finalization uses
- Why: a read-only report a reading of files decides, whose next step must not differ from finalization's

## C79 — The progress of a goal is counted

- Source: the owner's request of 2026-12-14, translated: "formalize and fix through the engine" — the audit of the routine a model performs by hand
- Kind: addition
- Status: built
- Affects: session.10, session.b8, workflows.7
- Changes: session.10 — a snapshot before a step and a tick after it count progress and decide the recorded stop conditions (added); session.b8 — realizes it (added); workflows.7 — the goal body uses it (revised)
- Built by: M77
- Evidence: session.5 keeps the counters; the goal body compares the recorded states before and after each step and raises them itself
- Why: counting is the part of a pursuit a record decides, and a miscount ends a goal too early or never

## C80 — The checks of the audit that need no judgement

- Source: the owner's request of 2026-12-14, translated: "formalize and fix through the engine" — the audit of the routine a model performs by hand
- Kind: addition
- Status: built
- Affects: audit.6, audit.b4, workflows.8
- Changes: audit.6 — the mechanical checks of the audit are one read-only script (added); audit.b4 — realizes it (added); workflows.8 — the analyze body runs it and the status body relays the briefing (revised)
- Built by: M75
- Evidence: the analyze body states ROUTER_DRIFT, PHANTOM_COMMAND, PHANTOM_SETTING, link, structure, wiki, scope, rule-size, leak and coupling checks in prose and no script reports one of their codes
- Why: a dozen checks a reading of files decides are made by hand on every audit

## C81 — A label never takes the shape of an address

- Source: the owner's request of 2026-12-14, translated: "no crutches — change the labels and whatever else is needed for the structure and the architecture of the project" — the review of the files `ventilate` set apart for judgement in this repository
- Kind: revision
- Status: built
- Affects: audit.6, audit.b4, constitution.5, constitution.b2, roles.1, roles.b1
- Changes: audit.6 — the harness folder of the engine's own repository is not scanned (revised); audit.b4 — realizes it (revised); constitution.5 — a label is no reference and never has an address's shape (revised); constitution.b2 — `containment.md` says so (revised); roles.1 — a card's header names no related rules (revised); roles.b1 — `related_rules` leaves the header (revised)
- Built by: M78
- Evidence: 226 lines of the engine folder, the maintenance skill, the documentation and the maintenance scripts cite the rules of a retired rule set as `C1` to `C28`, the shape of a change's address, and `containment.md` names `C14` as a label; the `related_rules` field of every card holds such labels and no script reads it; the harness folder builds document sets and names the records it checks, so the scan lists its files for judgement
- Why: a label that reads as an address sends the reader to a change that does not exist, and the scan sets apart for judgement two hundred files of which few hold a real reference

## C82 — Every label is defined where its rule stands

- Source: the owner's request of 2026-12-14, translated: "no crutches — change the labels and whatever else is needed for the structure and the architecture of the project" — the second stage, the labels with a hyphen
- Kind: revision
- Status: built
- Affects: constitution.5, constitution.b2
- Changes: constitution.5 — a label the engine's text uses opens the bold name, heading or table row of the case it names, and any other case is cited by its words (revised); constitution.b2 — `containment.md` says so (revised)
- Built by: M79
- Evidence: 86 of the 154 hyphenated labels of the engine folder, the maintenance skill, the documentation and the maintenance scripts — `IP-5` in every body, `AM-8` and `EF-11` in the scripts, `DA-9` in the constitution — name a requirement of a retired rule set that no text defines, and `finalize` prints `(SC-2)` to the person; most of the others tag a rule only inside the file that states it
- Why: a label no text defines sends the reader nowhere, and one that tags a rule only where it stands adds a name nobody else uses

## C83 — A wait for consent is passed over, and an observation is one the session can run

- Source: the second cognitive simulation over the five cards of C62 and C65 to C67, 2026-12-16
- Kind: fix
- Status: built
- Affects: workflows.4, workflows.21, workflows.b1
- Changes: workflows.21 — the task that waits for consent is passed over for the rest of the invocation that asked and asked again by the next (revised); workflows.4 — an observation of a milestone is a use the session can run (revised); workflows.b1 — realizes them (revised)
- Built by: M80
- Evidence: workflows.21 and the run body say the run goes on with the tasks that do not depend on a waiting task, while Steps 2 and 6 of the run body pick the next ready task and the waiting one is still ready (finalizer.5 leaves it so); the plan body and the template let an observation name what only a device, a real place or people show, which no session can run and which holds its milestone open
- Why: a run that asks the same consent again and again never reaches the work beside it, and a milestone nobody present can observe is never recorded

## C84 — A card names only a place its body holds

- Source: the cognitive simulation of `/magicspec-dev:test test` over the 27 role cards, 2026-12-16
- Kind: fix
- Status: satisfied
- Affects: roles.2
- Changes: none — the eight gate labels were renamed to the places of their bodies and a harness case reads every card's gates against the body it names (engine 4.1.119)
- Built by: —
- Evidence: roles.2 — every gate a card names exists in the body it names; the pre-flight's role registry checked that a card is activated and its handoffs land, not the gates, so eight gate labels of six cards named stages no body holds (`Impact Analysis`, `Scenario List (planning)`, `Interface Specification` and `Parallel Mode Dispatch` among them)
- Why: a card that names a place no body holds is never reached there

## C85 — A task waits for consent wherever its stance asks for it

- Source: the cognitive simulation of `/magicspec-dev:test test` (readers of the consent, the billed query and the publish) and the owner's answer to the poll, 2026-12-16
- Kind: revision
- Status: built
- Affects: workflows.36, workflows.22, workflows.b1
- Changes: workflows.36 — the task that waits for the consent of an act waits as a one-way step does, in whichever stance holds the act (revised); workflows.22 — a consent not yet given is among the causes of a `blocked` report (revised); workflows.b1 — realizes them (revised)
- Built by: M81
- Evidence: the Delivery line of the run body's stance list says the task waits as in the one-way step, while the Tool line asks consent for a published version and says nothing of waiting, and the Application and Data lines name no such act, though their cards ask consent for a registered identifier, a signed copy given to others and a billed query; the words of `blocked` name no wait for consent; two fresh readers judged a billed query by the Delivery line's rule only, both with low confidence
- Why: a reader who must guess whether a task waits holds it, or builds it, by chance

## C86 — A command-line program is a tool, not an application

- Source: the cognitive simulation of `/magicspec-dev:test test` (six stance items read by fresh readers) and the owner's answer to the poll, 2026-12-16
- Kind: revision
- Status: built
- Affects: roles.31, workflows.33, roles.b1, workflows.b1
- Changes: roles.31 — an installed application is a program a person opens on a device, and a command-line program, a library or a package is the tool engineer's (revised); workflows.33 — the application engineer is activated for an installed application, which a command-line program is not (revised); roles.b1, workflows.b1 — realize them (revised)
- Built by: M81
- Evidence: the Application Design condition of the spec body reads "a product installed on a person's device" and the Tool Design condition reads "a command-line program", and both fit a command-line program installed by a package manager; the readers called the application card borderline for such a program
- Why: two stances on one program write two sets of statements for it

## C87 — The first milestone is observed by running the product, a later one by its checks or a use of it

- Source: the cognitive simulation of `/magicspec-dev:test test` (readers of `Observed by`) and the owner's answer to the poll, 2026-12-16
- Kind: revision
- Status: built
- Affects: workflows.4, roles.b1, workflows.b1
- Changes: workflows.4 — the first milestone is observed by running the product, and a later one by the checks of the components it closes or by a use of the product (revised); roles.b1, workflows.b1 — realize it, the planner card among them (revised)
- Built by: M81
- Evidence: `skills/magicspec/roles/planner.md` line 32 asks for milestones "each observed by running the product", while the plan form lets a milestone be observed by "which components' checks are run, or which use of the product" and the plan body asks for the running of the product of the first milestone alone; no unit states the difference
- Why: a card that asks more than the form allows makes a planner write a use of the product for work that only checks can show

## C88 — A line left for `spec` is its argument

- Source: the owner's check of the engine after a bare `/magicspec spec` asked for an idea that the step before had named, 2026-12-16
- Kind: fix
- Status: built
- Affects: workflows.3, router.3, router.b1, workflows.b1
- Changes: workflows.3 — a bare `spec`, or `spec {workspace}` of a set that has its stack layer, takes the first `- Open:` line of the live state that ends with `/magicspec spec` as its argument and asks nothing (revised); router.3 — a required argument that a line of the live state already holds is not missing (revised); router.b1, workflows.b1 — realize them (revised)
- Built by: M82
- Evidence: the run body and the task body name `/magicspec spec {workspace}` for a question the documents leave open and the run body writes the line that ends with it; the plan body reads a line ending with `/magicspec plan` as its argument and the task body selects a milestone whose line ends with `/magicspec task`, while the entry of the spec body has no such row and its blank trigger asks for the idea; router.3 says `/magicspec spec` with no idea asks once
- Why: a person who follows the step the engine names is asked for what the engine already holds

## C89 — What the previous step named is not missing

- Source: the owner's amendment of `router.3`, 2026-12-16: "a required argument that the previous step of the same conversation named is not missing"
- Kind: revision
- Status: built
- Affects: router.3, workflows.3, router.b1, workflows.b1, workflows.b2
- Changes: router.3 — a required argument that the previous step of the conversation named is not missing: what counts as that step, its place before a line of the live state, several matters and alternatives, and that it gives no consent (revised); workflows.3 — a bare `spec` takes what the previous step named before an `- Open:` line (revised); router.b1, workflows.b1, workflows.b2 — realize them (revised)
- Built by: M83
- Evidence: router.3 excepts only an `- Open:` line of the live state and is silent about the conversation; on 2026-12-16 a report named `/magicspec spec` as the next step for four matters it had listed, and the bare command typed next opened the argument form
- Why: a person who types the command the engine has just named is asked for what the engine has just said

## C90 — A step that a command has taken is no longer the previous step

- Source: finding F1 of review R4, 2026-12-16
- Kind: fix
- Status: built
- Affects: router.3, workflows.b2
- Changes: router.3 — the previous step ends also when the command it named has taken it, so a second bare command after a report that named no next step asks as before (revised); workflows.b2 — `help.md` Step 4 names the third way a step ends (revised)
- Built by: M84
- Evidence: router.3 ends the previous step only when another command has run or the person has set it aside; the command that took the step is not another command, so after `/magicspec spec` took `Next: /magicspec spec "X"` and its report named no next step, a second bare `/magicspec spec` takes `X` again (`help.md` line 106 says the same)
- Why: a person who types a bare command twice is not asking for the same matter to be specified twice

## C91 — A report names only a trace that stays

- Source: the owner's request, 2026-12-16: the list of traces outside the project in every report is noise that costs tokens and frightens a person new to the engine
- Kind: revision
- Status: built
- Affects: constitution.8, constitution.b1, constitution.b2
- Changes: constitution.8 — a report names a trace outside the project only when it stays for other people or cannot be removed, in one line with how it is undone or that it cannot be, while what the work made only for itself is removed when it is done and not listed, and a report says nothing of traces otherwise (revised); constitution.b1, constitution.b2 — the checklist line and the module state it (revised)
- Built by: M85
- Evidence: constitution.8 says that whatever was made outside the project is listed in the report with how it is removed; `references/rules/reversibility.md` says "Report every trace" and the checklist of `CONSTITUTION.md` §8 asks that each trace outside the project was reported, so a report lists scratch files, temporary folders and notes beside the one push that matters
- Why: the prohibition and the consent protect a person; a list of harmless files in every report hides the one trace that does stay, while the files themselves are cleaned up as before

## C92 — A finalization reads the history in a fixed number of reads

- Source: the measurement of 2026-12-16, taken when the owner asked why the regression run is slow: a finalization takes about three seconds, spent waiting on one version-control process per changed file
- Kind: addition
- Status: built
- Affects: finalizer.9, finalizer.b7
- Changes: finalizer.9 — a finalization asks the version control about the changed files in a number of reads that does not grow with their number, reads the history of the live state once for the days of all milestones, and reports each file as a read of that file alone would (added); finalizer.b7 — realizes it (added)
- Built by: M86
- Evidence: finalizer.1, finalizer.7 and finalizer.8 state what a finalization reports and are silent about what reading it costs; `lib/significance.js` and `finalize.js` start two processes for every changed file, twice, and `lib/next-commands.js` one history search for every done milestone
- Why: every mutating command ends with a finalization, so the person waits for it, and it is a third of the regression run

## C93 — A finalization writes nothing into the product's changelog

- Source: issue #7 of the repository, an agent feedback report of 2026-12-17: finalization adds lines such as "Updated task execution state" to the product's `CHANGELOG.md`
- Kind: fix
- Status: built
- Affects: finalizer.1, finalizer.2, finalizer.7, kernel.8, kernel.11, audit.2, finalizer.b2, finalizer.b4, kernel.b7
- Changes: finalizer.2 — a significant run raises the project version and writes nothing into the project's changelog, the old setting and flag being accepted without effect (revised); finalizer.1, finalizer.7, kernel.8, kernel.11 — the changelog is no longer part of a finalization (revised); audit.2 — the changelog needs no map row because it is the project's, not because the engine writes it (revised); finalizer.b2, finalizer.b4, kernel.b7 — the bindings follow (revised)
- Built by: M87
- Evidence: finalizer.2 prescribes the reported behaviour, so this is a specification defect; reproduced by the finalize cases, which fail on the code as it was: every list of significant files holds records of the engine alone, so every line names the engine's bookkeeping, against constitution §6, which keeps the records out of a product's changelog. A line for what a user sees is already written by `@role:docs-specialist` from a task, and `ship release` releases that section, or writes one from the commits where it holds no entry
- Why: a changelog is what a project tells its users, and a line about task files tells them nothing and has to be removed by hand

## C94 — Earlier release lines are not updated

- Source: the owner's words, 2026-12-17: earlier versions are not updated; restated as the goal that the maintenance workflows port nothing to them
- Kind: revision
- Status: built
- Affects: dev_skill.1, dev_skill.b1, steward.7, steward.8, steward.b5, asset:skills/magicspec-dev/workflows/steward.md, asset:skills/magicspec-dev/references/steward/, asset:.github/steward.yml, asset:docs/development.md, asset:tests/suite/test.md
- Changes: dev_skill.1, dev_skill.b1 — a repair is made on the main line alone and nothing is ported (revised); steward.7 — a change goes to the main line alone (revised); steward.8, steward.b5 — a line no longer updated is not a maintained line, so the readiness of this repository reports the main line alone (revised); the listed assets carry no port step
- Built by: M88
- Evidence: dev_skill.1 says a repair is "ported to each maintained release line" and steward.8 counts "each release line" among the maintained ones
- Why: a port to a line nobody updates costs a run its time and leaves work that is never released

## C95 — One home for `sync` and `fix`

- Source: the owner's request, 2026-12-17 (translated): check whether `/magicspec sync` and `/magicspec fix` can stay as user commands alone and the maintenance commands of the same names be removed, so that no command is duplicated, and work out how to unify them
- Kind: revision
- Status: built
- Affects: dev_skill.1, dev_skill.4, dev_skill.b1, workflows.6, workflows.9, workflows.b2, maintenance.6, maintenance.b1, steward.7, R10, asset:skills/magicspec-dev/references/steward/changes.md, asset:docs/development.md, asset:docs/checksums.md, asset:docs/dev-test.md, asset:tests/suite/test.md
- Changes: dev_skill.1, dev_skill.b1 — the maintenance skill has five commands, and `sync` and `fix` typed after its name are the user's commands (revised); dev_skill.4 — a proven repair is what workflows.6, R4 and S7 already ask (withdrawn); workflows.9 — in the engine's own repository a full `sync` is the repository's synchronization, which holds the engine's pass as a stage (revised); workflows.6 — in that repository the engine folder is the product and a feedback note a report, a checker's finding and another platform's failure are reports everywhere, and the text says what the body does: `fix` records the repair, the stages after it build it (revised); workflows.b2 — realizes both (revised); maintenance.6, maintenance.b1 — the entry of a removed command is removed (revised); steward.7 — a defect goes through `goal` (revised); R10 — the main line alone, until now a sentence of dev_skill.1 (added); the listed assets name the user's commands
- Built by: M89
- Evidence: dev_skill.1 routes `sync` and `fix` beside workflows.9 and workflows.6; the maintenance `sync` runs the user's pass as its fourth stage, and the maintenance `fix` says to follow the user's body unchanged; the next step the engine computes in its own repository names `/magicspec fix`, and the maintenance router then sends it to its own `fix`; workflows.6 says that `fix` "repairs it and leaves a regression check", while its body writes no product code and no task
- Why: two commands of one name for one act make a person choose between them, and the repository's extra duties already stand in the rules that `fix` reads first

## C96 — Project scripts for routines that repeat

- Source: the owner's request, 2026-12-17 (translated): think through a system for the user's `.magicspec/` folder that is more than workflows — when routine, repeated tasks appear in the user's work and can be done by scripts, make them as the user's own plugin-scripts in `.magicspec/.scripts/`
- Kind: addition
- Status: built
- Affects: term:state-folder, session.7, session.11, session.b5, session.b9, workflows.40, workflows.41, workflows.b1, workflows.b3, constitution.9, constitution.b1, constitution.b2, community.b1
- Changes: session.11, session.b9 — the form of a project script, the subcommand that lists them, and that the engine starts none (added); session.7, session.b5 — the context of a command holds the scripts and those that accompany it (revised); workflows.40 — when a routine becomes a script, what belongs in the product instead, and how a script is written (added); workflows.41 — a script is used before the routine is done by hand, read before its first run, and may accompany a command on the person's word (added); workflows.b1, workflows.b3 — the chore lane, the shared context and the module realize them (revised); constitution.9 — the rule holds between commands too (added); constitution.b1, constitution.b2, community.b1 — the section, the module and the guide (revised)
- Built by: M90
- Evidence: none of the units names a script of the project; workflows.5 carries a repeated chore by hand each time, and the `Done` lines of the live state, which workflows.5 writes, already show which chore returns
- Why: a routine done by hand costs the same time and the same chance of a slip each time, and a script outlives the session that worked it out

## C97 — The agent records the engine improvements it meets

- Source: the owner's words, 2026-12-17 (translated): what is meant is the engine at work in a user's project, where the AI itself sees faults of the engine or has advice on improving it; then `/magicspec spec "the agent records engine improvements it notices itself, each from a real case met in the work"`
- Kind: addition
- Status: built
- Affects: diagnostics.9, diagnostics.b2, workflows.6, workflows.b2, constitution.b1, constitution.b2
- Changes: diagnostics.9 — the agent records, unasked and without stopping, an improvement a real case of the work has shown, and a matter the person has answered is not offered again (added); diagnostics.b2 — the store remembers the answered matters (revised); workflows.6, workflows.b2 — in the engine's own repository a note that asks for something new is recorded as an addition instead of staying on the list (revised); constitution.b1, constitution.b2 — the always-on section and its module name the cases (revised)
- Built by: M91
- Evidence: diagnostics.5 knows notes the agent met while working, and the kinds `improvement`, `missing-capability` and `docs` exist, but the always-on text names only an error, a template mismatch, a crash and the person's request as reasons to read the module that lists them; both reports that reached the tracker through the channel, #7 and #10, are of the kind `bug`; a closed draft leaves the store with no trace, so the same matter would be offered again after a no
- Why: the one who works with the engine all day sees where it costs effort, and the maintainers learn of it only when it breaks

## C98 — A script takes a place beside a command only where the person allowed it

- Source: the automated security review of the commit that built C96, 2026-12-18 — a file of the repository places a project script before or after a command and the engine prints it as a place to run; then the owner's words, 2026-12-18 (translated): fix the remark about `@with`
- Kind: fix
- Status: built
- Affects: session.7, session.11, session.b5, session.b9, workflows.41, workflows.b3, asset:docs/project-scripts.md
- Changes: session.11, session.b9 — a place a header names is asked for, and in force only while an allowance the person gave on their machine, kept outside every project in the engine's configuration folder, matches the project, the script, its place and the fingerprint of its content; `project-scripts --allow` and `--withdraw` write it, and the listing shows each place as allowed or not (revised); session.7, session.b5 — the context load prints the line of a place only when it is in force, and for one asked for and not allowed a line that it is not run and how the person allows it (revised); workflows.41, workflows.b3 — the person's word is recorded by `--allow`, the agent records it only on that word, a place not allowed is told once in the session and not run, and a script the session corrects loses its place (revised); asset:docs/project-scripts.md — the guide says how a person gives and takes back a place
- Built by: M92
- Evidence: workflows.41 states that only the person's word gives a script a place beside a command, while session.11 takes the place from the header of a file anyone who writes to the repository can change and session.7 prints a line for each script whose header names the command; no unit says where the person's word is recorded. Reproduction: in a fresh project, a file `.magicspec/.scripts/prepare.mjs` whose header says `@with before run` and that nobody allowed; `context-load --command run` prints `Script before run: node .magicspec/.scripts/prepare.mjs`
- Why: a cloned repository, or anyone who can push to it, would otherwise choose a program the agent runs at the start or end of a command

## C99 — A Done line written wrong can be corrected in its place

- Source: feedback note n1 (missing-capability), 2026-12-18 — while building M92 the agent wrote a count of 8/8 into the `Done` line of a task whose cases were 7/7, and `update-state` had no way to correct it, so the line was edited by hand
- Kind: revision
- Status: built
- Affects: session.8, session.b6
- Built by: M96
- Changes: session.8 — `--done … --correct` replaces the one `Done` line an address already has, in its place, and refuses with a `Now` line, with none or with more than one; `--done` alone is unchanged (revised); session.b6 — `correctDone` in the state writer and the flag in `update-state` (revised)
- Evidence: session.8 states only that `--done` replaces the address's `Now` line; with no `Now` line it adds the `Done` line after the last one. Seen: `setDone` called twice for M1.T1, with `ran 8/8` and then `ran 7/7`, leaves two `Done` lines of M1.T1, the wrong one first
- Why: the live state is written by one writer under a lock; a correction by hand bypasses that lock, and a second line beside the wrong one leaves two outcomes for one task

## C100 — A script's allowance holds for its whole folder

- Source: the automated security review of the commit that built C98, 2026-12-18 — the allowance is not bound to the file and its interpreter, and its fingerprint covers only the entry file; then the owner's words, 2026-12-18 (translated): fix both through fix and push; then the review of that repair, 2026-12-18 — a link in the scripts folder was hashed by its target's name, not by what it points at
- Kind: fix
- Status: built
- Affects: session.11, session.b9, asset:docs/project-scripts.md
- Built by: M93
- Changes: session.11, session.b9 — the fingerprint of an allowance covers every file of the scripts folder, the folders inside it included, by its name and content, so a script given another kind and a changed, added or removed file of the folder each lose the place, and a link in the folder gives no place and makes `--allow` refuse; what a script reads from outside the folder is named as not covered (revised); asset:docs/project-scripts.md — the guide says what the allowance holds for
- Evidence: session.11 and session.b9 bind the allowance to the SHA-256 of the script file's bytes and its name only. Reproduction: in a fresh project, `prepare.mjs` with `@with before run` that imports `./lib/helper.mjs`, allowed with `project-scripts --allow prepare`; a changed `lib/helper.mjs` keeps the place in force, and so does `prepare.mjs` renamed to `prepare.sh` with the same bytes, whose command line becomes `bash .magicspec/.scripts/prepare.sh`
- Why: a file of the repository that the allowed script imports, or the same bytes started by another interpreter, would otherwise run a program the person never allowed

## C101 — A place is allowed only at the person's terminal

- Source: the automated security review of the push that carried C98, 2026-12-18 — `--allow` rests on the agent keeping the rule not to run it, so an instruction that reaches the agent from a header or an output can give a place; then the owner's words, 2026-12-18 (translated): close the loophole in `--allow` with a required terminal
- Kind: fix
- Status: built
- Affects: session.11, session.b5, session.b9, workflows.41, workflows.b3, asset:docs/project-scripts.md
- Changes: session.11, session.b9 — `--allow` refuses unless standard input and output are a terminal, shows the script, the files its fingerprint covers and the fingerprint, and records only after the person types the script's name, the fingerprint recorded being the one shown; `--withdraw` needs no terminal (revised); session.b5 — the line of a place not allowed says it is allowed at a terminal (revised); workflows.41, workflows.b3 — the agent never runs `--allow` and names the command for the person's own terminal (revised); asset:docs/project-scripts.md — the guide says that the person allows a place at their own terminal
- Built by: M94
- Evidence: session.11 and session.b9 let `--allow` record an allowance for any caller, and workflows.41 forbids the agent to record one on a header's request, a rule the agent keeps and nothing in the engine enforces. Reproduction: in a fresh project with `prepare.mjs` whose header says `@with before run`, a child process with piped standard input and output runs `project-scripts --allow prepare`; it exits 0, writes the allowance and the listing shows the place as allowed
- Why: an allowance that a command anyone can run gives does not separate the person's word from the agent's; a terminal is the least the engine can ask of a caller that is a person

## C102 — The prompt of the person shows no name that the repository can make read otherwise

- Source: the automated security review of the commit that built C101, 2026-12-18 — the names of the files of the scripts folder are printed in the prompt of `--allow` as they are; then the owner's words, 2026-12-18 (translated): fix it, and commit and push if nothing else needs fixing
- Kind: fix
- Status: built
- Affects: session.11, session.b9, asset:references/rules/project-scripts.md, asset:docs/project-scripts.md
- Changes: session.11, session.b9 — a name with a control, format or line-separating character in the scripts folder gives no fingerprint and `--allow` refuses, and the prompt writes each name as quoted text and at most the first 20 (revised); asset:references/rules/project-scripts.md, asset:docs/project-scripts.md — the module and the guide say that such a name gives no place
- Built by: M95
- Evidence: session.11 and session.b9 print the relative path of each file of the scripts folder in the prompt as the repository gives it, and a path may hold a line break or an escape sequence on a system that allows it. Reproduction: a project whose scripts folder holds a file named with a line break followed by `  script: harmless.mjs`; `allowPlace` passes the name to the confirmation unchanged, so the line of the prompt that reads `covers:` is followed by a line the repository wrote
- Why: the person's typed answer is the only authority that `--allow` takes, so what the prompt shows must be what the fingerprint holds, and no file of the repository may write a line of it

## C103 — The writer of the live state takes no line of another address

- Source: feedback note n2 (bug), 2026-12-18 — found while building M96: `update-state --done` takes the `Now` line of another chore whose title begins with the same words
- Kind: fix
- Status: built
- Affects: session
- Built by: M97
- Changes: none — session.8 states it: `--done` replaces the `Now` line of the address and removes the `Open` lines that name it, and `--dead-end` keeps five lines for a task; the code is brought to it
- Evidence: session.8 is contradicted. `names` of `lib/state-lines.js`, which `setDone` and `addDeadEnd` ask, takes a line for an address when the line goes on with a space after it, so a chore, whose address holds spaces, is taken for every chore whose title goes on from its own; `correctDone` compares the address whole and is not touched. Reproduction, in a project whose live state holds only `- Next: none`: (1) `update-state --now "chore: bump the linter"`, `--now "chore: bump"`, `--open "chore: bump the linter" --text "waits for a release"`, then `--done "chore: bump" --outcome ok` leaves neither the `Now` nor the `Open` line of `chore: bump the linter`, where both should stay; (2) three `--dead-end "chore: bump the linter"` and then three `--dead-end "chore: bump"` leave two lines of the first, where three should stay. `M1.T1` beside `M1.T10` is right already
- Why: a line lost this way is work in flight or a question that no later session is told of

## C104 — A second finished chore counts as progress of a goal

- Source: found beside C103 on 2026-12-18, in the search for other places that read the address of a state line by its beginning
- Kind: fix
- Status: built
- Affects: session
- Built by: M97
- Changes: none — session.10 states it: the `Done` lines are among the recorded states, and the count without progress is 0 when any changed; the code is brought to it
- Evidence: session.10 is contradicted. `recordedStates` of `goal-tick.js` keeps the addresses that `doneAddresses` of `lib/doc-set-state.js` reads, and that function ends an address at the first space, so every chore is the one address `chore:` and the second one adds nothing. Reproduction, in a project with a recorded goal whose count without progress is 1 and a live state holding `- Done: chore: tidy — ok`: `goal-tick --before`, `update-state --done "chore: bump" --outcome ok`, `goal-tick` prints `no progress (2 in a row)`, where it should print `progress`; the same with no chore done before, or with a task in place of the chore, prints `progress`. The other readers of `doneAddresses` ask it only for milestones and tasks, whose addresses hold no space
- Why: a goal that advances by chores would stop for want of progress while it advances

## C105 — The closing list suggests a goal in a form the goal command takes

- Source: feedback note n3 (bug), 2026-12-19 — found while running the scenarios of `quality.md`: the closing list suggests `goal phase-N`, a form the goal command no longer has
- Kind: fix
- Status: built
- Affects: finalizer
- Built by: M98
- Changes: none — finalizer.8 and workflows.7 state it: the list offers `goal` with the scope that carries the remaining work, and a goal's scope is a milestone, a range of milestones, the whole plan or a number of tasks; the code is brought to it
- Evidence: finalizer.8 is contradicted. `remainingGoal` of `lib/next-commands.js` writes `goal phase-{n}` when one milestone is left that has no tasks, and `tests/engine/finalize-session.js` expects that spelling. Reproduction: a project whose plan has one milestone left, `M3`, with no task file; `finalize --workflow=plan` prints `/magicspec goal phase-3 — M3 still needs its tasks and its build`, where it should print `/magicspec goal M3`. No other printed command has the old form
- Why: the command the engine offers stops on a word it does not know

## C106 — Every failed or inconclusive step is an open finding, whatever its line says

- Source: feedback note n4 (bug), 2026-12-19 — found while running the scenarios of `quality.md`: a step recorded as inconclusive with the words `specification gap` is not read as an open finding
- Kind: fix
- Status: built
- Affects: finalizer.5, finalizer.b4
- Built by: M98
- Changes: finalizer.5 — a finding is each step the last run recorded as failed or inconclusive, whatever its line says after the result and the mode (revised); finalizer.b4 — the reader of the findings and the part of the line it decides by (revised)
- Evidence: no unit says which line of a last run is a finding. The simulate body has a step that no unit covers recorded as `inconclusive` with the words `specification gap`, and the reader takes only a line that ends after the mode or goes on with `— observed:`. Reproduction: `findingsOfFile` of `lib/simulation-findings.js` on a scenario whose step reads `inconclusive · traced — specification gap`, `fail · traced — scenario out of date` or `fail · live (screenshot: evidence/2026-12-19/S-1-2.png)` gives no finding for each, and one for `inconclusive · traced`; finalizing `simulate` with the first alone names no repair
- Why: a gap the run found is lost at the moment it is recorded, and the finalization says that nothing is pending

## C107 — The audit sees a removed file that the map names and a new file beside a row at the root

- Source: the finding S-19 step 2 of the simulation run of 2026-12-19
- Kind: fix
- Status: built
- Affects: audit.2, audit.b1
- Built by: M99
- Changes: audit.2 — a missing file that a row names is reported beside a missing path, and a row whose path is the project's root holds the files it names and those in their folders, no longer every file (revised); audit.b1 — the rows carry the files their interface cell names, and the holding row is decided by them (revised). The coverage of the graph (graph.1) and the rationale scan (audit.3) ask the same holding row and follow without a change of text
- Evidence: audit.2 promises only the path of a row, which is a folder, and says nothing of a row at the root. Reproduction: a project whose map reads `map:sum | . | src/sum/sum.js, src/sum/main.js, package.json` and `map:usage | src | usage/usage.js, sum/main.js`; with `src/usage/usage.js` removed and `lib/round.js` added, `analyze-coverage` prints `0 map path(s) missing, 0 file(s) with no map row`, where it should name both. Tried on a copy: with the new reading that project has no finding before the two edits and exactly the two after them, and this repository, whose map has eight rows at the root, has no missing file and 30 files with no row, all of them guides of `docs/`; a root row that held only the files it names was dropped, since it reported a file of the project before any drift
- Why: the audit states that the map and the code agree when nothing was compared

## C108 — A map row names files that are there

- Source: found beside C107 on 2026-12-19, in the search for how a row comes to have the project's root for its path
- Kind: fix
- Status: built
- Affects: doc_set.7, doc_set.b3
- Built by: M99
- Changes: doc_set.7 — a new row names only files that are there, a name without its folder is completed and a word that names no file is left out; a standing row loses the names of files that are gone and, at the root, gains the files created (revised); doc_set.b3 — where the names come from and when a standing row is brought up to date (revised)
- Evidence: doc_set.7 gives the path as the folder of the source files and does not say which words of a task's Creates are files; `newRow` of `mark-built.js` takes every word with an extension. Reproduction: `mark-built M1` with the Creates `a Node.js module src/sum/sum.js and src/sum/main.js` writes `map:sum | . | Node.js, src/sum/sum.js, src/sum/main.js`, and with `src/sum/sum.js, main.js` it writes `map:sum | . | src/sum/sum.js, main.js`; both should have the path `src/sum`. A row that stands never loses a name, so once C107 reads the names every file that a later milestone removes would be reported from then on
- Why: a row at the root says nothing of where its component is, and the audit of C107 is only as good as the names it reads

## C109 — The scenario of the bare repair command follows the previous step

- Source: the finding S-11 step 2 of the simulation run of 2026-12-19
- Kind: fix
- Status: satisfied
- Affects: router
- Changes: none — steps 2 and 3 of the scenario expect the failed step to be taken without a form, and the form moves to a variant held in a new conversation
- Built by: —
- Evidence: router.3 — "after a report that names `/magicspec fix` for a failure it described", a bare `/magicspec fix` takes it, says so in its first line and asks nothing; the scenario was written before that revision
- Why: a step may expect only what a unit states

## C110 — An open line that names its workspace is taken by the command

- Source: the finding S-24 step 1 of the simulation run of 2026-12-19
- Kind: fix
- Status: built
- Affects: router.3, workflows.3
- Changes: router.3 — a line of the live state holds the argument when it ends with the command alone or followed by the name of its workspace, and one whose command carries another argument is not taken (revised); workflows.3 — the same for a bare `spec` (revised)
- Built by: M100
- Evidence: router.3 and workflows.3 speak of a line that ends with `/magicspec spec`, while the bodies write every such line with the workspace after it (`run.md`, `- Open: {task} — {what blocks}; /magicspec spec {workspace}`). Reproduction: a set with its stack layer and the line `- Open: M1 — who pays for a cancelled booking; /magicspec spec main`, then a bare `/magicspec spec` in a new session; of four sessions one read the condition as an exact ending, held that `main` after `spec` does not match, and opened the form with suggestions of its own. The wording stands in the command table of `SKILL.md`, in Step 4 of `help.md` and in five places of `spec.md`
- Why: a question the project has recorded for `spec` is asked of the person again, or lost

## C111 — An open question alone is no work to resume

- Source: feedback note n5 (bug), 2026-12-19 — found while running the scenarios of `intake.md`: the resume line is printed for a workspace that holds only an `Open` line
- Kind: fix
- Status: built
- Affects: session.3, session.b2
- Changes: session.3 — an `Open` line alone prints no line, in the briefing and before a command too, and is still counted by the structured form (revised); session.b2 — one exported test decides whether there is a line, and its three callers ask it (revised)
- Built by: M101
- Evidence: session.3 names three sources of the line and does not say what an `Open` line alone does; `references/context.md` says that nothing is printed without an interrupted command, a `Now` line or a goal. Reproduction: a set with both milestones done and the line `- Open: M1 — who pays; /magicspec spec main`; `resume-state --all`, `context-load` and `status-brief` print `▶ Resume [main]: Now — · Next — · Open 1 — /magicspec resume`, while `resume-state --all --json` says `"in_flight":false`. `inspectWorkspace` returns a summary when the count of `Open` lines is not 0, and each caller prints every summary
- Why: the line names a command that answers that there is nothing to resume, and the session of C110 took it for the command of the open line

## C112 — A workspace with no document is sent to its first version

- Source: feedback note n6 (bug), 2026-12-19 — found while running the scenarios of `intake.md`: on a workspace with no document the next step asks for the stack layer
- Kind: fix
- Status: built
- Affects: finalizer.5, finalizer.b4, workflows.3
- Changes: finalizer.5 — a workspace with no `product.md` names `spec` for the first version, and only a set that holds it names `spec` for the stack layer (revised); finalizer.b4 — the two states told apart (revised); workflows.3 — `spec {workspace}` with no `product.md` there is a bare `spec` in that workspace (revised)
- Built by: M100, M101
- Evidence: finalizer.5 speaks only of a stack layer that is not written, and the table of `status.md` gives `/magicspec spec` for a workspace with no `product.md`. Reproduction: a workspace that holds only `memory/state.md`; `status-brief` and the finalization print `Run /magicspec spec main to write the stack layer`. `nextStep` of `lib/doc-set-state.js` looks at the folder `stack/` alone. The command keeps the workspace, since with two registered a command without it goes to the default one, and the row of the table in `status.md` follows
- Why: the first step a person sees in a new project asks for a layer of documents that do not exist

## C113 — What ends the previous step stands where the command reads it

- Source: the findings S-25 step 2 and S-25 step 4 of the simulation run of 2026-12-19
- Kind: fix
- Status: built
- Affects: workflows.b1, workflows.b2
- Changes: workflows.b1 — the paragraph of `spec.md` states that another command run since ends the step and that alternatives go to the form (revised); workflows.b2 — the same and the first line in the empty-argument rows of `fix.md` and `rule.md`, with `help.md` still holding the rule whole (revised)
- Built by: M100
- Evidence: router.3 is contradicted: it ends the previous step when another command has run since and gives alternatives to the form. Reproduction, each in one session on a set with its stack layer: a report that lists two matters it did not choose between and names `/magicspec spec`, then a bare `/magicspec spec`, which specified both; a report that names `/magicspec spec "{idea}"`, then `/magicspec status`, then a bare `/magicspec spec`, which took the idea. Neither session read `help.md`, where alone the two conditions stand: both followed the paragraph of `spec.md`, which says that the previous step is the idea and opens no form. The session of S-25 step 5 did not read it either, and its `rule` named the origin of the text only at its end, not in its first line
- Why: the command acts on a matter the person did not choose or has moved on from

## C114 — The sync computes the next step as the finalization does

- Source: found beside C111 and C112 on 2026-12-19, in the search for other places that compute the next step
- Kind: fix
- Status: built
- Affects: sync.4, sync.b2
- Changes: sync.4 — the `Next` line and the step of the report follow the rule of the finalization (revised); sync.b2 — both come from the one function the finalization and the briefing call (revised)
- Built by: M101
- Evidence: sync.4 does not say by which rule the line is computed, and finalizer.5 holds that a task with an `Open` line that names a command is not ready. Reproduction: a set whose `M1` is done and whose live state holds `- Open: M2.T1 — who pays; /magicspec spec main`; the finalization writes `- Next: none` and names `/magicspec spec main`, then `sync` writes `- Next: M2.T1` over it and names `/magicspec run main`. With the tasks of `M2` done and `- Open: M2 — the host refuses; /magicspec ship commit` it names `run` where the finalization and the briefing name `ship`. `syncDocSet` and `recordedSetStep` of `lib/doc-set-sync.js` call `nextReadyTask` and `nextStep` without the `Open` lines
- Why: the command that brings records back in line puts a blocked task in front of the next session

## C115 — A finished command says when to start a new session and which model to take

- Source: the request of 2026-12-20, after a measure of the token use of one machine over 28 days: cache reads were two thirds of the cost, calls averaged 230 to 300 thousand tokens of context, and switching the model inside a session rebuilt the cache 26 times
- Kind: addition
- Status: built
- Affects: finalizer.10, finalizer.b8, kernel.11
- Note: the engine runs on hosts of several vendors, so the advice rests on the demand of the router and names a command only for a host the engine knows
- Changes: finalizer.10 — the advice on the session and the model (added); finalizer.b8 — its module (added); kernel.11 — its switch, its limit and its model names join the settings (revised)
- Built by: M102
- Why: the person decides when to leave a session and which model to take, and the finalization is the one point at the end of every command where the position is saved and the demand of the next step is known

## C116 — The live memory is taken by its live lines and never read whole

- Source: feedback note n8 and the measure of 2026-12-20; checked again on 2026-12-22
- Kind: revision
- Status: built
- Affects: session.7, session.b5, workflows.42, workflows.b3
- Note: the `Done` lines are the only record of finished work — without them the checker of this set gives 109 findings and the briefing counts 0 of 102 milestones —, so what changes is what is read and not what is kept
- Changes: session.7 — the context load prints the `Now` and `Next` lines beside the `Open` and guard lines (revised); session.b5 — the same (revised); workflows.42 — a command takes the live lines and looks a `Done` line up by its address (added); workflows.b3 — the shared module states it once (revised)
- Built by: M103
- Evidence: session.7 prints the guard and the `Open` lines alone, so a body that needs the next task is sent to the file; over 28 days the sessions of this repository read it 158 times, 4.5 thousand characters on average and 56 thousand at most
- Why: the live state of this set is 88 KB, of which only the heading and the `Next` line are not `Done` lines, and nine bodies tell the agent to read the file before their first step

## C117 — The size check covers the live state and names only a remedy the set survives

- Source: feedback note n8, and the check of the improvement plan on 2026-12-22
- Kind: fix
- Status: built
- Affects: audit.4, audit.b3
- Changes: audit.4 — the live state is a working document, and no remedy takes a cited record or a `Done` line out of the set (revised); audit.b3 — the same, with the thresholds read from the settings file (revised)
- Built by: M103
- Evidence: `check-bloat` on this set names `plan.md` and `changes.md` and not `memory/state.md`, which is as large as the plan. For the changes it advises to move the closed ones into the archives folder: done on a disposable copy, the checker goes from 0 findings to 601, since the tasks and the units cite each change by its address
- Why: the check misses one of the three largest documents, and following its advice breaks the set

## C118 — The text of a command has a ceiling

- Source: the measure of 2026-12-20: the text of `spec` alone is about 16 thousand tokens, paid at every start of the command
- Kind: addition
- Status: built
- Affects: workflows.43, workflows.b4
- Changes: workflows.43 — each body has a ceiling of its own, and growth past it is a decision (added); workflows.b4 — the ceilings and the case that holds them (added)
- Built by: M103
- Why: the always-on text has a budget and has kept it, while the bodies have none and grow with every change

## C119 — A run says who builds a task, and a subagent is taken where it pays

- Source: the person's choice of 2026-12-22, after the measure of 2026-12-20: `run` asks for a fresh subagent as its builder and none was ever started
- Kind: revision
- Status: built
- Affects: kernel.11, kernel.12, kernel.b7, kernel.b8, doc_set.9, doc_set.b2, finalizer.b8, roles.19, workflows.5, workflows.44, workflows.b1, community
- Changes: kernel.11 — the setting of the builder (revised); kernel.12, kernel.b8 — the record of the host is read in one place (added, moved out of finalizer.b8); kernel.b7 — the key (revised); doc_set.9 — the line that names the builder (added); doc_set.b2 — its module (revised); finalizer.b8 — reads the record there (revised); roles.19 — a dispatch only for a subagent (revised); workflows.5 — tasks run side by side only with subagents (revised); workflows.44 — the run follows the line, and asks for no builder the host withholds (added); workflows.b1 — realizes it (revised); community — the guides of `run` and of the document set say who builds a task
- Built by: M104
- Evidence: the run body names the builder as "a fresh subagent where the host has one", in a clause of a sentence about what the builder receives, and takes the parallel mode for granted; in the records of this repository 46 tasks were started and no subagent built one, and no run said so. One host tells its agent to start a subagent only when the person asks, which outranks a clause of a command body. Reckoned on 44 of those tasks, a subagent would have saved 17 to 33 per cent of the cost of building, gained by the tasks of eight calls and more, while the shorter ones would have cost more
- Why: a builder that is promised and never started leaves the person with neither its saving nor a word about it, and one started always would cost more than it saves on a short task

## C120 — A role can carry its own checks

- Source: the Backlog entry on roles as packages, taken by the person's choice of 2026-12-22
- Kind: revision
- Status: built
- Affects: roles.8, roles.40, roles.b2, roles.b3, kernel.13, kernel.b9, integrity.4, integrity.b2
- Changes: roles.8 — a card's folder may hold checks, started through the runner and never by a host (revised: it held no program); roles.40 — the contrast of an interface is computed (added); roles.b2 — the table of checks and its pre-flight codes (revised); roles.b3 — the contrast check (added); kernel.13, kernel.b9 — the runner of a role's check (added); integrity.4, integrity.b2 — the pre-flight compares the checks with the table (revised)
- Built by: M105
- Evidence: roles.8 states that a card holds no program. The card of the interface designer asks for contrast as a verifiable statement and for contrast measured on the rendered colours, and names nothing that measures it: a ratio of luminances is no figure a reader gets right by looking
- Why: the automation of one role had no place but among the commands of the whole engine, so the one figure its gate rests on was left to an estimate

## C121 — The pack names a built file that is too large to show

- Source: found on 2026-12-22 while the tasks of M104 were packed
- Kind: fix
- Status: built
- Affects: doc_set.6, doc_set.10, doc_set.b2, community
- Changes: doc_set.6 — the files built before the task are shown as doc_set.10 states (revised); doc_set.10 — a budget for them, the nearest first, the rest named by path and size (added); doc_set.b2 — the same (revised); community — the guide of the document set shows the list
- Built by: M104
- Evidence: doc_set.6 shows every file the tasks before it created, whole, along the whole chain of `After`, which crosses milestones, and the budget counts the computed units alone. The packs of the ten tasks of M104 and M105 hold 1.5 to 3.8 thousand tokens of units and are files of 185 to 259 thousand tokens, more than a builder's whole context should be; the line `pack` prints says so and nothing acts on it
- Why: the pack is the one text a builder is given, and in a project that lives long it grew past any use, so that a subagent told to read it would cost more than the session it was to relieve

## C122 — A report names one next step, its own

- Source: feedback note n7, recorded on 4.1.182
- Kind: fix
- Status: built
- Affects: workflows.10, workflows.b2, community
- Changes: workflows.10 — a report names one next step of its own, and it holds where the finalization's line names another (revised); workflows.b2 — the order of the steps of `rule` and the clause of the previous step in `help` (revised); community — the guide of `rule` says what follows a conflict found after the write
- Built by: M106
- Evidence: workflows.10 is silent about a report whose own step differs from the finalization's line. In `rule.md` the review after the write names `/magicspec rule amend R{n}`, the bullet of the next step names `/magicspec plan {workspace}` by default and "exactly ONE next command", and the finalization prints a third line; the bodies of `ship`, `docs`, `measure` and `review` state "where the two differ, follow the report's" and `rule` does not. The next bare `rule` then took the amendment while the last line on the screen named the plan
- Why: the command a person types next acts on the step the report named, so two steps in one report make that act a guess

## C123 — A rule the agent proposes is named, not asked about

- Source: the maintenance test of 2026-12-22, the crisis "The Withheld Builder"
- Kind: fix
- Status: built
- Affects: workflows.3, workflows.b1
- Changes: workflows.3 — what becomes of a convention the agent itself proposes inside `spec` (revised); workflows.b1 — the table of the triggers says it (revised)
- Built by: M106
- Evidence: constitution.4 and workflows.10 allow a question for consent, at idea intake and at command intake alone; `spec.md` marks three of the four triggers of a rule "Propose & Wait" and has each "offer \"do not adopt\" among its at most three options", and groups a stated rule "with the dispatch proposal for atomic approval" while the dispatch waits for none
- Why: a run that nobody watches stops at that question, and a rule taken without an answer would be one nobody chose

## C124 — The shared context module says the load as it runs

- Source: the maintenance test of 2026-12-22, the crisis "The Withheld Builder"
- Kind: fix
- Status: built
- Affects: workflows
- Changes: none — workflows.2 and workflows.42 state the one call of the load and the live lines it prints
- Built by: M106
- Evidence: workflows.2 — `context-load` is the one call of the load. `references/context.md` still orders "load in this exact order", the rules before the live lines, and calls that order an invariant, while the call that chooses the workspace prints the live lines before any rule can be read: `context-load --command status` prints the `Next` line in its first three lines. The same module says that seven commands choose their workspace through the chain, while fifteen bodies call `context-load`
- Why: an order that no run can keep is either ignored, which teaches a reader to ignore the rest, or kept by loading twice

## C125 — The page of the graph can be used at the size of a real project

- Source: the check of the interface designer's role on a rendered product, on 2026-12-22: the page of this repository's own graph, 943 nodes and 6871 edges, in Chromium at 1366 by 768 and 375 by 740
- Kind: fix
- Status: built
- Affects: graph.7, graph.b5, workflows, community
- Changes: graph.7 — what the page shows, how it answers and what it needs (added); graph.b5 — how it is made (added); workflows — the graph mode says what the colours mean and that the library is loaded; community — the guide says the same
- Built by: M107
- Evidence: no unit states anything about the page. Seen on it: each key typed into the search froze it for 3.8 to 4.2 seconds; after a search the units were red, the files yellow and the workspace light blue, and stayed so when the search was emptied, against the legend; `-` and the arrow keys typed into the field moved the graph; a node could be opened by a click on the canvas alone; the search said neither how many nodes match nor that none does; with reduced motion asked for the graph never came to rest; the contrast check gives the hint of the field 3.45 where 4.5 is needed, its border 2.13, the edge of the button 2.38 and the lines of the graph 2.28 and 1.35 where 3 is needed, and a name over another node 1.32. The body of `analyze` and the guide call the page self-contained and coloured by community; it is coloured by type and loads its library from unpkg.com
- Why: the page is the one picture a person is given of a large project, and at that size its search could not be typed into

## C126 — The interface designer times the answer and judges the least favourable colour

- Source: the same check on a rendered product
- Kind: revision
- Status: built
- Affects: roles.16, roles.40, roles.b3
- Changes: roles.16 — how soon a key or a press is answered at the most content (revised); roles.40 — a background whose colour varies is judged where it is worst (revised); roles.b3 — the refusal says so (revised)
- Built by: M106
- Evidence: roles.16 lists the extremes of content and the ways of input and no time, so the worst defect of the page, four seconds for a key, was met by accident and by no step of the card. roles.40 has a translucent background refused with "give the colour that is seen", and over the graph no one colour is seen
- Why: a view that shows a thousand items and freezes on each key passes every statement the card asks for

## C127 — The cognitive cases stand on the texts that ship

- Source: the maintenance test of 2026-12-22
- Kind: fix
- Status: built
- Affects: dev_skill
- Changes: none — dev_skill.2 states what a case is; the cases follow the texts
- Built by: M106
- Evidence: dev_skill.2 — a case states its synthetic state and passes only if the body as written gives the outcome. T437, T462 and T471 expect briefs and tasks built side by side from "a host with subagents" or from no word about it, while the run now takes the builder from the line of `pack`; T253, T281, T336, T353 and T372 cite two specification files, a stage and a step that no longer exist; no case covers who builds, the one next step of `rule` or a computed contrast
- Why: a reader sent to a text that is not there judges from memory

## C128 — A task that waits for an answer holds back only itself

- Source: the maintenance test of 2026-12-22, a run of the whole cognitive suite
- Kind: revision
- Status: built
- Affects: workflows.4, workflows.5, workflows.b1, roles, community
- Changes: workflows.4 — a task a run handed back is corrected, and an open question is recorded for its task and stops nothing else (revised); workflows.5 — which command resolves which obstacle, and the run goes on with the next ready task (revised); workflows.b1 — the lines of a waiting task (revised); roles — the debugger records an ambiguity for `spec`; community — the guides of `run`, `task` and the document set say the same
- Built by: M108
- Evidence: workflows.5 — "A task that cannot be done and a milestone whose observation does not hold are each an `- Open:` line that ends with the one command resolving it". Reproduced on a disposable set: one unit with a question made `check-docs` exit 1, the run refused the whole set for it, and the finalization named `/magicspec run` again, down to the task that waited; a line `- Open: M2.T3 — …; /magicspec task` was taken by no step of `task`, which looked at lines of milestones alone, and was moved on by the finalization as if it had been answered; an ambiguous unit was sent to `/magicspec plan`, which writes no unit, and so was a missing `After`, which stands in the task file
- Why: one question stopped every task of a project, and the command named for it led back to the same refusal

## C129 — A step a body names can be carried out where it is named

- Source: the same run of the suite
- Kind: revision
- Status: built
- Affects: workflows.10, workflows.14, workflows.b2, roles, community
- Changes: workflows.10 — a named step is one the command can carry out, and what a body tells to write is what the document check reads (revised); workflows.14 — a version kept local is published as it is (revised); workflows.b2 — where the rules stand (revised); roles — the input pass of the prompt engineer records an uncertain point as an `- Open:` line; community — the guides of `simulate`, `ship`, `docs` and `status`
- Built by: M108
- Evidence: workflows.10 — "each body whose report can differ from the finalization's line says which of the two holds". Found: `simulate` without a scenario named `/magicspec plan`, which writes none; a proposal of the experience pass was an `- Open:` line of a unit that no finalization read and no stage removed; `ship release` after *keep it local* would have raised the version again; `push` of the default branch named `pr`, which has nothing to open there; a containment leak was sent to `plan` and `task`, which plan and write only what a unit asks for; the handoff of the written set named the plan it had just written; the table of `status` knew no held task and no scenario of a repair; two texts told an installation to run `update-engine-meta`, which is refused there; `docs` gave two next steps with no order between them; and every body told to record an uncertain point as a `TBD` comment, which `check-docs` reports as `a template comment left in a neutral document`
- Why: a command named with nothing to do there costs a session and ends where it began

## C130 — The cognitive cases stand on the texts, second reading

- Source: the same run of the suite
- Kind: fix
- Status: built
- Affects: dev_skill
- Changes: none — dev_skill.2 states what a case is; the cases follow the texts
- Built by: M108
- Evidence: dev_skill.2 — a case passes only if the body as written gives the outcome. Eleven of 259 cases failed: T119 expected a report of a folder that lies below the top level, T280 read an unknown bare word as a directive, T298 gave a defect report to `spec`, T252 kept a fix of the constitution from being applied, T188 asked for a sentence the workflow does not hold, T451 had `sync` split a page, T409 placed the score and a label where the report does not, T134 named a table that is gone, and T235, T322 and T398 followed the faults of C129; thirty more used names of earlier versions (a phase, a registry, a plan gate, the filter C15) or pointed at three cases that do not exist
- Why: a case that names what is gone passes or fails by the reader's memory

## C131 — A dead end does not hide the command its task waits for

- Source: the second pass of the same run
- Kind: fix
- Status: built
- Affects: finalizer.5, finalizer.b4
- Changes: finalizer.5 — which of several lines gives the step (revised); finalizer.b4 — the function that chooses it (revised)
- Built by: M108
- Evidence: finalizer.5 — "An `- Open:` line on a milestone or task not done that ends with a command makes that command the step". A task keeps the lines of its dead ends, each ending with `/magicspec run`, and after its third return gains one ending with `/magicspec plan`. Reproduced: with both kinds the step was `/magicspec run`, the first in the file, which passes over the task and ends at the same step
- Why: the rule that ends a loop of returns led into another one

## C132 — A folder no workspace covers is found beside the covered ones

- Source: the maintenance test of 2026-12-22, case T119; the person asked what was to be done about it
- Kind: revision
- Status: built
- Affects: audit.6, audit.b4, workflows, community, dev_skill
- Changes: audit.6 — a folder covered in part is looked into, and a `scope` entry is read as every other script reads it (revised); audit.b4 — the matcher and the walk (revised); workflows — the step of the audit says the same; community — the guide of `analyze`; dev_skill — case T119 expects the folder again
- Built by: M109
- Evidence: audit.6 — "a top-level folder no workspace's `scope` covers". Reproduced on a disposable project with the scopes `packages/api/`, `packages/web/` and `./lib`: `packages/shared/` gave no line, `lib/` was reported although a scope names it, and with the scope `packages/w*` the pattern was reported as a path that does not exist, while `compilePathSet` reads both spellings everywhere else
- Why: in a repository of packages the folder nobody answers for lies beside the packages, not at the top

## C133 — What one place of the engine says, the other places keep

- Source: the maintenance test of 2026-12-22, a further run of the whole cognitive suite
- Kind: revision
- Status: built
- Affects: workflows.4, workflows.5, workflows.6, workflows.7, workflows.8, workflows.10, workflows.14, workflows.b1, workflows.b2, workflows.b3, router.3, router.6, roles.39, integrity.5, integrity.b2, templates.1, templates.b1, doc_set, constitution, community
- Changes: workflows.4 — a line left for `plan` may name its workspace (revised); workflows.5 — what a scope path leaves free (revised); workflows.6 — what `fix` offers, how it closes a report that needs no repair, and what follows a simulation (revised); workflows.7 — what a goal commits (revised); workflows.8 — a renamed workspace folder (revised); workflows.10 — the one form of a premise and the listed handovers (revised); workflows.14 — a release that stopped before its tag (revised); workflows.b1, workflows.b2, workflows.b3 — where each of these stands (revised); router.3 — the form that ends the help of one command (revised); router.6 — the command an idea runs (revised); roles.39 — a copy is put back (revised); integrity.5 — what a changed engine file stops (revised); integrity.b2 — where that is decided (revised); templates.1 — what the form of a scenario names (revised); templates.b1 — its two lines (revised); doc_set — a mark with a qualifier in a section of words is read as a sentence; constitution — the form of a premise and the row on a run of the product; community — the guides of `fix`, `goal`, `init`, `rule`, `run`, `ship`, `simulate`, `spec` and `task`, the pages on the checksums and on the conception, and the index
- Built by: M110
- Evidence: workflows.10 — "A step a body names is one the named command can carry out in the state it is named in". Reproduced on disposable projects: a release whose package failed could not be finished, since the next `release` came to the same version and `release-changelog` refuses a heading that stands already; a scenario written from its form held no milestone, so no finalization ever suggested it; a set with a premise written as the constitution said, `Assumption (forecast)`, had its words taken for words of the stack by `check-docs`; the audit was told to correct the path of a registry entry, which holds none, and stopped earlier for the very workspace whose folder was renamed. Found by reading one text against the other: neutral work went from `measure` to a bare `run`, which builds the next task; the command table promised the findings of a review among the suggestions of `fix`, whose body did not read them; a report answered as fixed went "no further" while a later step records it; the goal mode said that the engine never commits and that it commits when asked; `run` and `task` left a line ending with `/magicspec plan {workspace}` and `plan` took the bare ending alone; the exceptions of a scope path spared one folder of the records while `fix` writes others; the audit had no line for `COHERENCE` in its checklist and named two codes no script prints; the init module halted on every changed file and filtered them by scope one step later, and six places of the texts and the pages had every command run that check while five bodies do; a drawing of `docs` listed a fact that failed as unchecked while its step drops it; the handovers of `simulate` named `spec` for a gap its report sends to `fix`; a copy of a person's data was made before a run and never put back; and the pages of `fix` and `simulate` left out four forms of their argument
- Why: each text reads well alone, and the person who follows one is turned back by the next

## C134 — The cognitive cases stand on the texts, third reading

- Source: the same run of the suite
- Kind: fix
- Status: built
- Affects: dev_skill.3, dev_skill.b1, dev_skill
- Changes: dev_skill.3 — the repair in the same run and the reader of the reading test (revised); dev_skill.b1 — the same (revised); dev_skill — the cases, the index and the drawing of the second pass follow the texts
- Built by: M110
- Evidence: dev_skill.2 — a case passes only if the body as written gives the outcome. Forty-four of 266 cases needed a correction. Some expected what no text says: T253 asked for a consent to withdraw what is specified, which version control gives back; T269 had the picker recommend `run` where it recommends `goal`; T409 had an exploration without a URL drive nothing; T421 sent the probe to a document the workspace does not hold; T45 quoted a warning in a form no script prints; T123 patched what the second pass still finds, as a drawing of the body said and its text forbids. Others followed the faults of C133, among them T212, T234, T254, T300, T375, T386, T391, T398, T403, T406, T410, T415, T474 and T495, and the rest pointed at a section, a step, a status or a code that is gone. No case covered a workspace folder renamed by hand, a line left for `plan` with its workspace, the one form of a premise or a review whose findings wait for `fix`. dev_skill.3 — "`test` runs the simulation by a fresh reader", and its binding had it hand a finding to `fix`: the body repairs in the same run, which a harness case pins, and asks for that reader in the reading test alone
- Why: a case that names what is gone passes or fails by the reader's memory

## C135 — A finished task is not judged by what its units say later

- Source: feedback note n9, recorded on engine 4.1.208: `check-docs` counts the pack of a finished task against the budget, a finding no stage can close
- Kind: fix
- Status: built
- Affects: doc_set.3, doc_set.5, doc_set.b1
- Changes: doc_set.3 — the size of the pack and the two checks on the names of a produced unit are for a task still to do, and what that is (revised); doc_set.5 — the open question follows the same reading, and the builder of a revised unit is looked for in every milestone without a Done line (revised); doc_set.b1 — the one function that decides it and who asks it (revised)
- Built by: M111
- Evidence: doc_set.3 — "The checker reports a task […] whose computed pack exceeds the budget", without regard to whether it is built; doc_set.5 — "a task still to do whose pack holds an open question", which the code read as a task of a milestone not done. Reproduced on engine 4.1.208 in disposable projects with the clean fixture set, whose one task is `M2.T1`: with `- Done: M2.T1` in the live state, and again with `- Done: M2`, 6000 words added to `D1` of its Context gave `M2.T1: computed pack is 10617 tokens, budget 10000` and exit 1; with `- Done: M2.T1` alone, an `- Open:` line on `hello.1` gave `M2.T1: its pack holds hello.1, which has an open question` and exit 1. On a copy of this set, whose milestone M1 is done, the name `SETTINGS` added to the text of `kernel.b1` gave `M1.T1 produces kernel.b1, which uses SETTINGS of kernel.b7, produced only by M104.T1 after it`, and `isGitRepo` added to `diagnostics.b1` gave `M1.T4 produces diagnostics.b1, which uses isGitRepo of kernel.b3, but does not consume it`. Cause confirmed on a copy of the checker: with the four checks passing over a finished task each of these findings was gone and the exit was 0, and each stayed for the same task without its Done line
- Why: a set with a finding is not handed to a builder, and nothing is left to split or reorder in a task that is built

## C136 — A state line edited by hand is read the same way everywhere

- Source: finding F1 of review R6, 2026-12-22
- Kind: fix
- Status: built
- Affects: session.8, session.b6, doc_set.b3
- Changes: session.8 — how the address of a line is read when a person wrote the line, for every reader and writer (revised); session.b6 — the one function that reads it and who asks it (revised); doc_set.b3 — `mark-built` asks `doneAddresses` for the milestone's Done line (revised)
- Built by: M112
- Evidence: none found — session.8 says that the lines keep the shapes their readers parse and nothing of a line a person edited. Reproduced on engine 4.1.210 in disposable projects with the clean fixture set, M1 done and a built change `C1` built by `M2`. With `- Done: M2.T1 — greet prints` and `- Done: M2: greets`, `check-docs` printed `C1 is built, but M2 is not done`, the briefing counted 1 of 2 milestones, and `mark-built M2` exited 0, added no line and left the finding; with a comma after the address the same, with ` — ` or nothing after it no such finding. Cause confirmed: `doneAddresses` takes the first word whole and so records `M2:`, while `withDoneLine` of `mark-built.js` looks for `M2` with no digit or point behind it. The same reading stands at three more places, two of them reproduced: `openLines`, where `- Open: M2.T1: waits; /magicspec spec docs` did not hold its task and the next step was to build it; `names` of `lib/state-lines.js`, where `--done M2.T1` left that line, and a line `- Now: M2.T1: greet`, standing, and `--correct` found no Done line in `- Done: M2.T1: old`; and the day of a Done line in `lib/next-commands.js`, read in the code
- Why: a person may edit the live state, and one command must not call done what another calls open

## C137 — The guides carry the version of the engine they describe

- Source: finding F2 of review R6, 2026-12-22
- Kind: fix
- Status: built
- Affects: community
- Changes: none — community.1 and community.2 state that the version of the readme and the generated blocks of the contribution guide match their sources
- Built by: M113
- Evidence: community.2 — "its generated blocks (version, commands, workspaces) match their sources". On engine 4.1.210 the version block of `CONTRIBUTING.md` reads 4.1.208, and so do the sync notes of 19 guides in `docs/`; the readme reads 4.1.210. In a disposable copy of the tree `node scripts/sync-docs.js` brought the block and the notes of the 17 guides that a body of the engine stands behind to 4.1.210 and changed nothing else. Cause confirmed: a version event raises the version and leaves these files alone, the last build ran the version sync of the readme without the documentation sync, and no check compares either file with the engine, so five commits before 4.1.202 carried 4.1.88 in both files while the engine stood at 4.1.174 to 4.1.187. The repair is the documentation sync after the last version event of the milestone, and a harness case that the version in the readme and in the block of the contribution guide is the engine's
- Why: a person who reads the guide is told a version that is not the one beside it

## C138 — A command that was cut off is resumed with what was typed after it

- Source: `S-21` of `simulations/session.md`, step 1, last run of 2026-12-23 on engine 4.1.213
- Kind: fix
- Status: built
- Affects: workflows
- Changes: none — session.1 and session.7 state that the record names the command and its argument as entered
- Built by: M114
- Evidence: session.1 — "`--start` names the command and its argument". Reproduced in new sessions on disposable projects: `/magicspec spec "…"`, `/magicspec task "…"` and `/magicspec fix "…"`, each ended once `.magicspec/.cache/invocation/main.json` stood, left `"argument": ""` in five of five; the `fix` resumed then asked for the defect again and the `spec` went on as one typed with no idea. Cause confirmed: the call of `context-load` that the eight recording bodies write out (`spec`, `plan`, `task`, `run`, `fix`, `simulate`, `rule`, `goal`) names `--text` and not `--argument`, which only the context module mentions in passing, and the sessions ran the call as the body writes it. With `--argument="{everything typed after the command}"` added to that call in a scratch copy, three of three sessions kept it word for word, the workspace and `--scope src/` included; a fourth was ended by the usage limit of the account before it made the call. The check: a harness case that each body whose command records itself names `--argument` in its call of `context-load`, and step 1 of S-21, whose expectation is to name the argument
- Why: the person's own words are the one thing a later session cannot find again

## C139 — The briefing shows an absent line as none

- Source: `S-7` of `simulations/session.md`, step 4, last run of 2026-12-23 on engine 4.1.213
- Kind: fix
- Status: built
- Affects: session.9, session.b7, workflows, community
- Changes: session.9 — a `Now` or `Next` line the live state does not hold is printed as `none` (revised); session.b7 — the same (revised); workflows — the step of `status` that says what the position holds; community — the guide of `status`
- Built by: M114
- Evidence: session.9 — "the position: the `Now` and `Next` lines", silent on a state without one. Reproduced on a disposable project whose live state holds `- Next: waiting for the design review` and no `Now` line: `status-brief` printed no `Now:` line, and two of three new sessions wrote `Now: waiting for the design review`; on states without the line two others wrote `Now: —`. Cause confirmed: the body promises both lines and the script leaves one out, so the agent fills it. With `Now: none` printed in a scratch copy three of three sessions relayed it and the note. The check: `status-brief` on that live state prints `Now: none`
- Why: a briefing that invents a task in flight is worse than one that is short

## C140 — A new session checks for unfinished work before its first tool call

- Source: `S-21` of `simulations/session.md`, step 3, last run of 2026-12-23 on engine 4.1.213
- Kind: fix
- Status: built
- Affects: constitution.1, constitution.6, constitution.b1, bootstrap.2, bootstrap.b1, sync, community
- Changes: constitution.1 — the caution stands ahead of the first section and no longer opens the text (revised); constitution.6 — the check begins the rule text and its command runs as written (revised); constitution.b1 — the paragraph and what §10 keeps (revised); bootstrap.2 — the rule of a host names the runner by its path from the project's root (revised); bootstrap.b1 — the one function that gives that text (revised); sync — the projection is compared with that text; community — the guides that describe the rule and its copies, where they say it equals its source
- Built by: M115
- Evidence: constitution.6 — "On a new, cleared or compacted session the agent runs the resume check once before its first tool use". Reproduced on a disposable project with the record of an unfinished `spec`: in six of six new sessions with a short question or a one-line edit, two of them on a larger model, no session ran `resume-state`, although one asked for it quoted the rule. Two causes confirmed, one change at a time in a scratch copy. The place: with one paragraph at the head of the rule six of six sessions tried the check. The path: the rule writes `node scripts/executor.js`, relative to a folder it does not name, and three of those six looked for it in a folder of the user's home and took the failure for silence; with `node .claude/skills/magicspec/scripts/executor.js` written out five of six sessions ran it and relayed the line, and the sixth, a question on the larger model, did not try. The check: the head of the rule by a harness case, the command line of the projected copy run in a fixture project, and step 3 of S-21 in several new sessions
- Why: a person who comes back does not know that there is something to resume, and the rule exists to say it

## C141 — A file changed since its checkpoint is seen when the command is resumed

- Source: `S-21` of `simulations/session.md`, step 4, last run of 2026-12-23 on engine 4.1.213, its variant
- Kind: fix
- Status: built
- Affects: session.3, session.b2, workflows.7, workflows, community
- Changes: session.3 — the structured form lists the steps whose files are missing or changed (revised); session.b2 — how that is computed (revised); workflows.7 — where `resume` starts then (revised); workflows — the resume body; community — the guide of `resume`
- Built by: M114
- Evidence: none found — session.3 and workflows.7 say that a command continues from its last checkpoint and nothing of a file changed since. Reproduced on a disposable project: with a `written` checkpoint that lists the documents and a unit then added by hand to one of them, `resume-state --json` printed the last step and nothing of the files, and a new session called the checkpoint clean and went on from the review; another, whose files had changed after the checkpoint, went on as well and gave its own reason. Cause confirmed: the body of `resume` tells the agent to compare the times and no script gives them, so what was compared is whether the files exist. In a scratch copy `resume-state --json` listed the step and the one changed file; that a session acts on it was not observed, since the usage limit of the account ended the three trials. The variant of S-21 changes the file of a step that was cut before its checkpoint, which no record can show: there the command goes on at the writing step and keeps the file, and the variant belongs after a checkpoint. The check: the harness case of the structured form, and the variant of S-21 so placed
- Why: a decision a person wrote into a document between two sessions must not be passed over

## C142 — Resuming with nothing recorded names the step the briefing names

- Source: `S-22` of `simulations/session.md`, step 2, last run of 2026-12-23 on engine 4.1.213
- Kind: fix
- Status: built
- Affects: workflows.7, workflows, community
- Changes: workflows.7 — what `resume` names when nothing is recorded (revised); workflows — the resume body; community — the guide of `resume`
- Built by: M114
- Evidence: none found — no unit states what `resume` names then; the body relays the recorded `- Next:` line, and finalization writes `- Next: none` where the step is to observe a milestone. Reproduced on a disposable project whose two tasks are done and whose milestone is not observed: two of three new sessions printed `Next: none` and one named `/magicspec spec`, while `status-brief` names `/magicspec run main`. Cause confirmed: with the `Next:` line of `status-brief` in place of the recorded one in a scratch copy, three of three sessions named `/magicspec run main` and started nothing. The check: a harness case on the resume body, and step 2 of S-22, whose expectation is to name the step of the briefing
- Why: a person who asks what is left is told that nothing is, while a step is waiting

## C143 — The steward carries the maintainer's local work first and waits for nobody

- Source: the owner's report, 2026-12-23 (translated): after a session that had changed many files `/magicspec-dev steward` was started for the night; it worked the pull requests by its rules, merged one and changed files, while the earlier changes stayed where they were, and the two conflicted; it should first look at what is there, commit and push it on its own where needed and then go on, without the constant questions and confirmations, so that a person who relies on it finds the work done in the morning
- Kind: revision
- Status: built
- Affects: steward.1, steward.2, steward.7, steward.10, steward.b1, steward.b2, steward.b4, steward.b6, community
- Changes: steward.10 — what the working copy holds is settled before the tracker is read (added); steward.1 — a run asks nothing on its way (revised); steward.2 — carrying the local work needs no question (revised); steward.7 — a change starts from the newest main line, and a survey of the ecosystem is answered by its forecast (revised); steward.b6 — the script that reads, brings up to date, pushes and sets aside the local work (added); steward.b1 — the profile key of it (revised); steward.b2 — the reference and the step of the body (revised); steward.b4 — a merge over local work is refused (revised); community — the page on the steward
- Built by: M116
- Evidence: steward.1 to steward.9 say nothing of uncommitted or unpushed work, and neither do the body and its references: the first step reads the hosting service, a merge changes the main line there, and `git switch -c … master` starts a change from a local main line nobody brought up to date. Seen in this repository: on 2026-12-18 pull request 13 was merged at 07:03 while commits lay unpushed on the local main line, and at 09:10 these were rebased with two conflicts. The questions: steward.1 — "It runs only in a session a maintainer started", which the body states as "is in the conversation" and follows with "ask a question only for a decision that has no sensible default"
- Why: a run left for the night must neither build over work it did not look at nor stop at a question nobody is there to answer

## C144 — The engine is updated by a command

- Source: the owner's request, 2026-12-23 (translated): a command `/magicspec update` to check and update the version of the SDD engine; with no argument it updates from the release, and with some argument, of my choosing, from the branch master
- Kind: addition
- Status: built
- Affects: P17, P18, bootstrap.9, workflows.45, router.1, constitution.2, bootstrap.b6, workflows.b5, router.b1, constitution.b1, community
- Changes: P17, P18 — the folder is replaced whole on request, never file by file (revised); P29, P30 — the update and the network it needs (added); bootstrap.9 — the update of an installed engine from the latest release or the main line (added); workflows.45 — the body of the command (added); router.1 — the bound of the two routers rises from 16200 to 16500 characters for the new row (revised); constitution.2 — the section names the command and exempts it (revised); bootstrap.b6 — the subcommand and its two modules (added); workflows.b5 — the body and the lists that name every command (added); router.b1 — the same bound (revised); constitution.b1 — the sentences of the sections 1 and 3 and of the caution (revised); community — a guide of the command and the update section of the readme
- Built by: M117
- Evidence: constitution.2 names no command that brings a newer engine, and P17 and the readme leave the replacement to the person's hand: download the archive, delete the folder, copy the new one, check it, run `init` for the right hosts
- Why: an update is seven steps by hand or a prompt to paste, so installed engines stay behind and their defects are met again

## C145 — A finished update is never told as a failed one

- Source: finding F1 of review R7, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6, sync
- Changes: bootstrap.9 — what is left to do after the replacement cannot turn the report (revised); bootstrap.b6 — how the temporary folder is removed (revised); sync — the temporary folder of the wiki, removed the same way
- Built by: M118
- Evidence: none found — bootstrap.9 says what follows a failed replacement and nothing of a step that fails after a finished one. Reproduced on engine 4.1.221 in a disposable project set up for one host, the engine at 4.0.1, a published release 4.0.2 served by a stub of `fetch`, and `fs.rmSync` made to throw `EBUSY` for the folder `magicspec-update-*`: `update` printed `The engine is now 4.0.2`, then `HALT: The engine was not updated: EBUSY …`, and exited 1 with 4.0.2 in the folder. Cause confirmed: the removal stands in the `finally` of `install` in `update.js`, so its error replaces the return value and reaches the `catch` of `main`; without the stub the same run exits 0. A sibling site, reproduced: with the same error for `magicspec-sync-wiki-*`, `sync graph` ended in a stack trace and exit 1 after its work was done. Two more places of `lib/engine-update.js`, read in the code: the removal of the kept copy after a failed update and after a failed copy, where the error would replace the message that says why. The other removals of the engine's scripts either stand in a `try` or remove a file that is the subject of the command. The check: harness cases that fail the removal, for `update` and for `sync`
- Why: an agent relays the last line, so the person is told the opposite of what happened

## C146 — An update finds the release after the repository is renamed

- Source: finding F2 of review R7, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6
- Changes: bootstrap.9 — the address holds after a rename (revised); bootstrap.b6 — the version is read where the redirects end (revised)
- Built by: M118
- Evidence: none found — bootstrap.9 says that the engine folder states the address and nothing of an address that moved. Reproduced on engine 4.1.221 with a stub that answers `releases/latest` as GitHub answers for a renamed repository, with 301 to the same path of the new name and there with 302 to the tag: `update --dry-run` printed `names no release` and exited 1. That GitHub answers so was observed on a repository of another owner renamed long ago. Cause confirmed: `published` asks with `redirect: 'manual'` and reads the tag from the first `location`; the main line is asked with the redirects followed and has no such fault. The check: a harness case with the two redirects
- Why: every installed engine keeps the address it shipped with, so after a rename none could update itself from a release, and no later release could mend that

## C147 — A file added to the engine folder is an altered engine everywhere

- Source: finding F3 of review R7, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6, integrity.4, integrity.7, integrity.b3
- Changes: integrity.4, integrity.7 — an added file is named like a changed or a missing one (revised); integrity.b3 — the one function that says which files count as added (revised); bootstrap.9 — such a file makes the folder altered (revised); bootstrap.b6 — `update` reads it from the same comparison (revised)
- Built by: M118
- Evidence: integrity.1 — "exits non-zero on a changed, added or missing file, naming each"; integrity.4, integrity.7 and bootstrap.9 say "differs from its manifest" and leave open whether an added file differs. Reproduced on engine 4.1.221 in a disposable project that commits the engine (`.gitattributes` with the line `init` names), the engine at the version of the release, with one file `references/mine.md` added: `update-engine-meta --check` exited 1 and said to restore the folder, while `update` said `The engine is current … Nothing was changed`, `check-prerequisites` reported no `ENGINE_INTEGRITY` and `check-docs` printed no such line. Cause confirmed: the three ask `compareWithManifest`, which walks the manifest and so never meets a file it does not list, while the check walks the folder. Sibling sites: the two pre-flights, repaired by the same function. In a project that ignores the engine folder, which is the usual one, the check passes over the added file, and so must the comparison. The check: harness cases with an added file, ignored and not, for the four commands
- Why: the check sends the person to `update`, and `update` sends them away

## C148 — An update that is ended half-way leaves a whole engine or says where one is

- Source: finding F4 of review R7, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6, workflows
- Changes: bootstrap.9 — a request to end waits, the place of the copy is printed first, and a copy cut short is not taken for a whole one (revised); bootstrap.b6 — the signals, the line and the name of an unfinished copy (revised); workflows — the update body, which now meets a line before the report: it goes by the line that says the engine is replaced, wherever it stands
- Built by: M118
- Evidence: bootstrap.9 — "When the replacement fails at any point, the installed engine is put back as it was"; its binding names the interruption from the keyboard alone. Reproduced on engine 4.1.221 on Windows, where `SIGTERM` ends a process at once, as a host does with a command over its time limit: sent while `workflows/spec.md` was copied, it left 193 of 198 files in the engine folder, the new version among them, exit 1 and not a word, neither what had happened nor where the copy was; the next `update` took the mixture for the previous engine and kept it as that. Sent during the copy that is kept, it left a part of it under `engines/4.0.1/`, and the next update kept the whole one as `4.0.1-2`. Cause confirmed: `replaceEngine` listens to `SIGINT` alone, the place of the copy is printed only in the last report, and `keepEngine` copies straight into the final name. On Linux and macOS the two signals can be caught: that part was traced and not run here, and the harness case runs it on the hosted Linux job or in a container before the task is done. The check: a harness case that sends the signal at the same file — with a whole engine folder where signals can be caught, and with the place of a whole copy printed everywhere — and one that sends it during the copy that is kept
- Why: a half-filled engine cannot repair itself, and a person who is not told of the copy does not look for it

## C149 — The guards of an update are held by checks

- Source: finding F5 of review R7, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6
- Changes: bootstrap.9 — what holds when the `init` of the new engine fails, and that a failed update leaves the project as it was, the copies included (revised); bootstrap.b6 — the exit status and the command it names (revised)
- Built by: M118
- Evidence: none found — bootstrap.9 says nothing of an `init` that fails, and its case of a replacement that breaks half-way compares the engine folder alone. The code does what is wanted: with a published engine whose `init` exits 1, `update` named the command to run again and exited 1 with the new engine in place. But no check holds it: on engine 4.1.221, in three copies, the nine cases of `tests/engine/update-command.js` still passed with the second integrity check removed (`proveEngine(engine, projectRoot)`), with exit 0 in place of 1 after a failed `init`, and with the copy kept after a failed update; `scripts/mutation-check.js` reported each SURVIVED. The check: the same three mutations, each to be reported CAUGHT
- Why: a guard nothing holds is lost at the next change of the file

## C150 — The guide says when an engine is too damaged to update itself

- Source: finding F6 of review R7, 2026-12-23
- Kind: fix
- Status: built
- Affects: community
- Changes: none — community.1 states that the documentation holds one guide per command; the guide of `update` promises what the command cannot do
- Built by: M118
- Evidence: none found — no unit says that an engine with any file missing can be updated by its own command, and `docs/update.md` says that one "with files that were changed or are missing" is restored. Reproduced on engine 4.1.221: without `scripts/lib/hosts.js`, which `update` itself needs, the executor stopped with `HALT: The engine is damaged: 1 file(s) it needs are missing` and named the archive, exit 1; the case of a missing file the command does not need is restored. The behaviour is right, since an engine cannot run what it does not hold; the page is wrong. The repair says in the table of the guide, and in its section on where the command does not apply, that an engine too damaged to start is replaced by one of the other ways of the readme. The check: read the two places against the run above
- Why: a person whose engine does not start is sent to the one command that cannot help

## C151 — The report of an altered engine names the command that repairs it

- Source: finding F7 of review R7, 2026-12-23
- Kind: fix
- Status: built
- Affects: integrity.2, integrity.7, integrity.b1, integrity.b3, bootstrap, sync, community
- Changes: integrity.7 — one remedy, the update command first and the archive after it (revised); integrity.2 — points at it (revised); integrity.b3 — one place words it and four files take it from there (revised); integrity.b1 — the same (revised); bootstrap — the text of the pre-commit hook and of the readme finding; sync — the disagreement it lists; community — the page on the checksums
- Built by: M118
- Evidence: integrity.2 — "the one remedy (restore the engine folder from the release)"; integrity.7 — "the one remedy of the installation". Reproduced on engine 4.1.221 in an installation with one line added to `SKILL.md`: `update-engine-meta --check`, `check-docs`, `check-prerequisites` and `sync --dry-run` each name only the archive of the release, as does the text of the hook, although the readme and the page on the checksums name `/magicspec update` first since C144. Cause confirmed: the words stand in five files, `remedies` of `lib/engine-integrity.js` being asked by two, and C144 changed none of them. The remedy of the executor for a file that a command needs and does not find stays the archive, since `update` may need the same file. The check: a harness case over the five reports of an installation, and the cases that pin the words `release archive`, which stay true
- Why: the command stays unknown at the moment it is needed

## C152 — The command stays until its subcommand has ended

- Source: finding F1 of review R8, 2026-12-23
- Kind: fix
- Status: built
- Affects: kernel.14, kernel.b1, bootstrap.9
- Changes: kernel.14 — the runner ends with its subcommand and hands a request to end on (added); kernel.b1 — how it does so on each system (revised); bootstrap.9 — the command itself waits, not only the process that writes (revised)
- Built by: M119
- Evidence: bootstrap.9 — "A request to end the command … waits until the folder is whole"; no unit of the kernel says when the runner ends. Reproduced on engine 4.1.229 in a `node:24-slim` container, each copied file slowed by 15 ms: `SIGTERM`, `SIGINT` and `SIGHUP`, sent to `executor.js update` alone and to its process group while the folder was filled, ended the command with 143, 130 and 129 while the folder held 53 to 55 of 198 files and no report was printed; `update.js` went on in the background and finished a moment later. Cause confirmed: `replaceEngine` holds the signals back in the process of `update.js`, and `executor.js`, which a person and a host start, has no handler; the harness case sent the signal from inside `update.js` to itself. Sibling sites: none — `runEngine` of the update waits for its child by `spawnSync`, and no other script starts one that outlives it. The check: a harness case that signals the runner alone, with a subcommand that holds the request back and one that does not
- Why: the last line a person has read tells them to put files back by hand into a folder that another process is still filling

## C153 — A file the system puts into a folder is no change of the engine

- Source: finding F2 of review R8, 2026-12-23
- Kind: fix
- Status: built
- Affects: integrity.1, integrity.3, integrity.b3, maintenance.1, maintenance.b2, bootstrap.9
- Changes: integrity.1 — the closed list of such files does not count as added (revised); integrity.3, maintenance.1 — the manifest leaves them out (revised); maintenance.b2 — the builder reads the same list (revised); integrity.b3 — where the list stands (revised); bootstrap.9 — such a file makes no engine altered, by integrity.1 (revised)
- Built by: M119
- Evidence: integrity.1 — "exits non-zero on a changed, added or missing file". Reproduced on engine 4.1.229 with one empty `.DS_Store` in the engine folder, in a project that commits the engine and with an engine shared outside the project: `check-prerequisites` answered `ok: false` with `ENGINE_INTEGRITY`, `check-docs` printed its line and `update-engine-meta --check` exited 1; at `48c38bf` the pre-flight answered `ok: true`. Cause confirmed: `addedFiles` knows no such file, and of the ignore rules only the `.gitignore` of the project is read, so a rule in the person's own git settings does not help. Sibling site: the manifest builder would list such a file, repaired by the same list. The check: a harness case with the three names over the four commands, and one over the builder
- Why: a look into the folder with the file manager stops every command that runs the pre-flight, and the restored engine is altered again at the next look

## C154 — The copy of the previous engine is the user's own

- Source: finding F3 of review R8, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6
- Changes: bootstrap.9 — no other user of the machine can change the copy (revised); bootstrap.b6 — the folder of the copy in a project with no state folder, and what a failed update removes (revised)
- Built by: M119
- Evidence: bootstrap.9 — "copied to a place of its own that no earlier copy occupies", silent on other users. Reproduced on engine 4.1.229 in a `node:24-slim` container with two users, each with a project that is not set up: after the update of the first, that of the second ended with `HALT: The engine was not updated: EACCES: permission denied, mkdtemp '/tmp/magicspec-engine/partial-…'`; and with that folder made beforehand by the first user and open to all, the first user exchanged the finished copy of the second for a folder of their own under the same name. Cause confirmed: `keepEngine` uses one fixed name in the temporary directory all users share. Sibling sites: the other temporary folders of the engine are made with `mkdtemp`, whose name is new and whose content only the owner can change. The check: a harness case in which something already stands under the old name
- Why: a second user cannot update at all, and the way back the report names can hold another person's code

## C155 — A link in the engine folder is named and not followed

- Source: finding F4 of review R8, 2026-12-23
- Kind: fix
- Status: built
- Affects: integrity.1, integrity.3, integrity.b3, maintenance.1, maintenance.b2
- Changes: integrity.1 — a link counts as an added file and is not followed (revised); integrity.3, maintenance.1, maintenance.b2 — the manifest leaves links out (revised); integrity.b3 — how the folder is walked (revised)
- Built by: M119
- Evidence: integrity.1 — "exits non-zero on a changed, added or missing file, naming each". Reproduced on engine 4.1.229 with a link that leads nowhere in the engine folder and one line added to `SKILL.md`: `check-prerequisites` answered `ok: true`, `check-docs` printed no line, and `update-engine-meta --check` ended with `ENOENT … stat` and named no file. Cause confirmed: `getAllFiles` asks `statSync`, which follows the link and throws, and the pre-flights drop the whole comparison on an error. Sibling sites: the manifest builder and the build of the plugin channel use the same walker, repaired with it. The check: a harness case with such a link beside a changed file
- Why: an editor that marks an open file by such a link hides every other change of the engine

## C156 — An update that is blocked leaves the installed engine whole

- Source: finding F1 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap
- Changes: none — bootstrap.9 states that when the replacement fails at any point the installed engine is put back as it was; the code does so only when what failed it is gone by the time of the way back
- Built by: M120
- Evidence: bootstrap.9 — "When the replacement fails at any point, the installed engine is put back as it was", which the code contradicts. Reproduced on engine 4.1.232 with the project and the stubbed release 4.0.2 of `tests/engine/update-command.js`, the engine at 4.0.1 with 198 files, by `update` while one entry of the engine folder could not be removed for as long as the command ran: on Windows with another process whose working directory is `references/`, 176 files were left; on Windows with `workflows/spec.md` held open by a program that lets others read it and not delete it, 5 files, and no command of the engine started afterwards; in a `node:24-slim` container, as a user who may not write in `references/`, 169 files, `SKILL.md` not among them. Each run exited 1 with `the installed engine could not be put back either` and named the copy, which was whole. Cause confirmed: `refill` of `lib/engine-update.js` empties the folder before it copies, and `replaceEngine` puts the engine back by the same `refill`, which throws at the same entry before it copies a file; in a scratch copy whose way back passed over an entry that stays and copied each file that was missing or differed, the same three runs left the 198 files as they were and said that the engine was put back. It was not noticed because the harness fails one copy, once, so nothing stands in the way of its way back. What the repair owes: the way back restores every file whatever entry stays, removes what the copy does not hold where it can, and still frees the space the new files took before it needs it, as it does now, since a disk that is full stays full; a block that can be seen beforehand stops the update before the first file is removed; the message that names the copy stays for an engine that could not be made whole. Sibling sites: none — the other removals of a folder either undo what the same command made, tolerating what stays, or have the removal as their aim (`remove.js`, `clean-cache.js`). The check: harness cases in which the block lasts for the whole run — a removal that is always refused, after which the project is as it was, and a copy to one path that is always refused, after which every other file is back and the message names the whole copy — and the three runs above on Windows and in the container
- Why: the update a person was told is safe takes the engine away, and what is left may not even start to bring it back

## C157 — A request to end changes neither what an update does nor what it says

- Source: finding F2 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6, bootstrap.b7, community
- Changes: bootstrap.9 — a request waits until the report, and does not end what the command runs on the way (revised); bootstrap.b6 — the replacement holds no request itself (revised); bootstrap.b7 — where the requests are held and how the check and `init` are started (added); community — the guide of the update says until when a request waits
- Built by: M120
- Evidence: bootstrap.9 — "waits until the folder is whole", silent on what follows and on the programs the command starts. Reproduced on engine 4.1.232, with the project and the stubbed release 4.0.2 of `tests/engine/update-command.js`, the engine at 4.0.1 with 198 files, the check of the replaced folder or the `init` of the new engine slowed by 1.5 s. In a `node:24-slim` container: `SIGINT` and `SIGHUP` to the process group during the check gave exit 1, `it fails its own check: ; the installed engine was put back`, the engine at 4.0.1; `SIGINT` and `SIGHUP` to the group and `SIGTERM` to the runner alone during `init` ended the command by the signal with the engine at 4.0.2, no report and the folder `magicspec-update-…` left, and after the first two the rule was not regenerated. On Windows a real Ctrl+C of a console did the same at both moments (exit 1; exit 0xC000013A). Cause confirmed: `replaceEngine` holds the requests only while it runs, and the check and `init` are in the group the terminal signals; in a scratch copy that held them from the copy to the report and started both programs apart, all six runs in the container and both on Windows ended with exit 0 and the whole report. It was not noticed because the harness signals the runner alone, and only while files are copied. What the repair owes: on Windows `detached` opens a console window on the person's screen for the program started in turn, as measured, while `windowsHide` alone keeps Ctrl+C away and shows none. Sibling sites: none — no other script holds a request back. The check: the harness case of the signals extended by both moments and by a signal to the group
- Why: the person is told of a defect the published engine does not have, or of nothing at all after a line that says to put the old files back

## C158 — A listed file that is a link is judged by its content

- Source: finding F8 of review R9, 2026-12-23
- Kind: clarification
- Status: built
- Affects: integrity.1
- Changes: integrity.1 — a link in the place of a listed file is judged by the content it leads to; every other link counts as added, as before (revised)
- Evidence: integrity.1 — "A link in the folder is never followed and counts as an added file, wherever it leads". Observed on engine 4.1.232, on Windows and in a `node:24-slim` container, with `SKILL.md` replaced by a link to a file with the same content: the check exits 0 and `update` says the engine is current; with a line added behind the link the check names `SKILL.md` and exits 1. The code does what the new text says, and the harness case comes with C163, which needs the same fixture
- Why: an engine that a package manager places as links would otherwise be altered in every file while nothing in it is wrong

## C159 — A file that cannot be read hides no other and is not told at once

- Source: finding F3 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: integrity.1, integrity.2, integrity.b1, integrity.b3
- Changes: integrity.1 — a file that cannot be read is tried again for about a second in all, then counts as changed, and the others are named (revised); integrity.2 — the version event refuses while one cannot be read (revised); integrity.b3 — how the comparison tries again and what it hands on (revised); integrity.b1 — the refusal (revised)
- Built by: M121
- Evidence: integrity.1 — "naming each", silent on a file that cannot be read. Reproduced on Windows with `references/init.md` of an installed engine opened by another program that shares it with nobody: held for 0.7 s, `update-engine-meta --check` of `48c38bf` exits 0 and that of 4.1.232 exits 1 with `EBUSY`; with a folder in the place of that file and a line added to `SKILL.md`, the old check names both and the new one says only `EISDIR`, while `check-docs` prints no line in either version. Cause confirmed: `compareWithManifest` hashes with `hashFile`, which throws at the first try and ends the loop, where the check used `hashFileSafe` before; in a scratch copy that tried again within a shared second and counted what stayed unreadable as changed, the file held for 0.7 s was not named, and the folder and `SKILL.md` both were, by `check-docs` too. What the repair owes: `hashFileSafe` waits a second for each file, so a folder with no readable file would hold every pre-flight for minutes, and the second is one for the whole comparison; and the version event must refuse such a file, since it would now raise the version before the manifest builder, traced and not run, stops at the same file. Sibling sites: the same function serves the check that `update` runs right after it wrote the files, where a virus scanner is most likely to hold one, and both pre-flights. The check: harness cases over a file held for a moment, simulated by a first read that fails, a folder in the place of a listed file beside a changed one, and the version event over an unreadable file
- Why: a commit is stopped, or a good update undone, because a scanner looked at a file for a moment

## C160 — One update at a time replaces an engine

- Source: finding F4 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6, bootstrap.b8, community
- Changes: bootstrap.9 — a second update is refused while one runs, what is installed is read again under the hold, and the copy goes only when the folder equals it (revised); bootstrap.b6 — the comparison before the copy is removed (revised); bootstrap.b8 — the lock and when it is taken over (added); community — the guide of the update says what a second one answers
- Built by: M120
- Evidence: bootstrap.9 — silent on two updates of one engine. Reproduced on engine 4.1.232 on Windows, with the project and the stubbed release 4.0.2 of `tests/engine/update-command.js`, the engine at 4.0.1 with 198 files: of seven pairs started 0.1 to 1.1 s apart, the pair 0.55 s apart ended with a mixture of 199 files at version 4.0.1 while one run had said `The engine is now 4.0.2` with exit 0 and the other `the installed engine was put back as it was, and its copy removed`; the pair 0.25 s apart ended at 4.0.1 after the same report of 4.0.2; in the pair 0.7 s apart one run ended with exit 1 after it had replaced the engine. Cause confirmed: nothing keeps a second run from emptying, copying or checking the folder while the first one does; in a scratch copy with a lock beside the engine folder, the pairs 0.1, 0.25 and 0.55 s apart each ended with the whole engine 4.0.2, one report and one refusal. What the repair owes: `withFileLock` of `lib/file-lock.js` waits 15 s and takes a lock over after 30 s, which a running update on a slow disk can outlast, so the limits differ; a lock left by a killed update must not stop the next one, which is the person's way back; and the installed version is read before the download today, so a run that gets the engine after another could install an older one. Sibling sites: none — `init`, `sync` and `remove` write no file of the engine folder. The check: harness cases in which one update is held half-way while a second one runs, one in which the lock of a process that is gone is taken over, and one in which a newer engine arrives before the lock is taken
- Why: two sessions, a shared engine or a second try after a host's time limit leave an engine that belongs to no version, told as a success

## C161 — The readme of the state folder follows the installed engine

- Source: finding F5 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.b5
- Changes: bootstrap.b5 — `init` looks at the readme on every run, whichever workspace is resolved (revised)
- Built by: M120
- Evidence: bootstrap.8 — "a readme with it whose text differs from the form's is rewritten, so the text follows the installed engine", and bootstrap.9 names the readme among what follows an update; bootstrap.b5 prescribed the branch that breaks both. Reproduced on engine 4.1.232 on Windows and in a `node:24-slim` container with a release whose `templates/readme.md` differs: `update` reported the project as brought in line by `init`, the readme kept its text, `init` run again changed nothing, and `sync projections --dry-run` would write it. Cause confirmed: `init.js` calls `initReadme` only when the resolved folder is the state folder itself, and the runner hands it the default workspace of every project that is set up; in a scratch copy that called it for the state folder in both branches the readme followed the update and `sync` had nothing to write. It was not noticed because the case of the readme starts `init.js` without the runner. Sibling sites: none — the registry, the other file of that branch, exists whenever a workspace is resolved. The check: a harness case that starts `init` through the runner in a project that is set up, and the readme in the case of the update
- Why: the report says that the project is in line while a file it names is not

## C162 — An engine that holds a link is replaced like any other altered one

- Source: finding F6 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6, community
- Changes: bootstrap.9 — a link is copied as a link, one that cannot be is named, and nothing is written through one (revised); bootstrap.b6 — how a link is copied, in place of the refusal (revised); community — the guide of the update counts a link among what the copy keeps
- Built by: M120
- Evidence: bootstrap.9 — "The installed folder, whatever it holds, is first copied"; bootstrap.b6 — "refuses one that holds a link". Reproduced on engine 4.1.232 on Windows and in a `node:24-slim` container with a link to a folder, one to a file and one that leads nowhere, as an editor makes for an open file, in `references/`: `update-engine-meta --check` names `/magicspec update` as the remedy, `update --dry-run` says `Would replace the engine`, and `update` downloads it and ends with `HALT: … is a link, which is no part of the engine: move it away`; so does a listed file that is a link to altered content. Cause confirmed: `copyTree` throws at a link; in a scratch copy that made the link again in the copy, run on Windows, each of the four was replaced with exit 0, and for the first three the copy was seen to hold the link with its target. What the repair owes: a file copied over a link is written into what the link leads to, so a way back that does not empty the folder first (C156) removes the link before it writes; and Windows may refuse a link to a file without a right the person lacks, which the report names. Sibling sites: none — `copyTree` is the one copier of the engine folder. The check: a harness case over the three links, where the system lets them be made, that also reads what they lead to afterwards
- Why: every report sends the person to a command that refuses, after a preview that promised

## C163 — The version event refuses what the manifest cannot state

- Source: finding F7 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: integrity.2, integrity.b1
- Changes: integrity.2 — a link in the engine folder stops the version event before the version rises (revised); integrity.b1 — how it is found (revised)
- Built by: M121
- Evidence: integrity.2 — "raises the patch version, regenerates the manifest", silent on a link, which integrity.1 counts and integrity.3 leaves out. Reproduced on engine 4.1.232 in a copy of the engine's repository with a link that leads nowhere in `references/`: two runs of `update-engine-meta` raised the version to 4.1.233 and 4.1.234, each said `Engine metadata and version updated` with exit 0, and the check after them exited 1 and named the same command. Found beside it: with `SKILL.md` replaced by a link to its own content and another file edited, one run took `SKILL.md` out of the manifest, the check after it exited 1, and the next run raised the version again. Cause confirmed: the comparison counts a link that the builder passes over, and nothing looks before `bumpVersion`; in a scratch copy that looked for links first, both cases ended with exit 1, the link named, and the version and the manifest as they were. Sibling sites: the file that cannot be read, repaired with C159 at the same place. The check: harness cases over both links in a fixture repository, and over a link in the place of a listed file with the listed content, which the check accepts (C158)
- Why: a maintainer is told that the remedy worked while each run burns a version, and a manifest without `SKILL.md` could be released

## C164 — Two pages name the update command where they name the archive

- Source: finding F9 of review R9, 2026-12-23
- Kind: fix
- Status: built
- Affects: community, maintenance
- Changes: none — integrity.7 states that the remedy of an altered engine is the same words wherever it is reported, the update command first
- Built by: M121
- Evidence: integrity.7 — "That remedy is the same words wherever an altered engine is reported". `docs/sync.md` says in its table of the areas that the report of a failed check "says to restore the folder from the release archive", and further down, in the section on the report, that it names `/magicspec update` before the archive; the user contract of `AGENTS.md` says that drift is resolved by "restoring the folder from the release archive" alone. The behaviour is right and the two texts are behind it since C151. What the repair owes: `AGENTS.md` is one file with `CLAUDE.md` and `CODEX.md` by hard links, which an editor breaks, so they are made again and checked. Sibling sites: searched for the words over the guides, the readme and the engine — the remaining places name the command first or speak of an engine that cannot start, for which the archive is right (C150). The check: a harness case that no page names the archive as the remedy of an altered engine without the command before it
- Why: a reader of either page takes the longer way, and a page contradicts itself

## C165 — The map leads to the files of the update

- Source: finding F10 of review R9, 2026-12-23
- Kind: clarification
- Status: built
- Affects: bootstrap
- Changes: none — the row of `bootstrap` in `memory/map.md` gains `update.js`, `lib/engine-update.js`, `lib/zip.js` and `lib/state-readme.js`, which bootstrap.b5 and bootstrap.b6 name
- Evidence: bootstrap.b6 — names the three files of the update, bootstrap.b5 the fourth; the row held the units and none of the files
- Why: whoever asks the map where the update lives is led to the files that hold it

## C166 — The ignore rules hold in the engine folder whatever spelling its path has

- Source: the failing check `harness (windows-latest, node 24)` of the Tests run 51459980339 on `1a5d97a`, with the same three cases in the advisory `harness (windows-latest, node 22)`, 2026-12-23
- Kind: fix
- Status: built
- Affects: integrity
- Changes: none — integrity.1 states that a file counts as added when the manifest does not list it "and the project does not ignore it", which integrity.2, integrity.4, integrity.7 and bootstrap.9 follow
- Built by: M122
- Evidence: integrity.1 — "and the project does not ignore it". This change's: the three runs of the main line before it passed. The failing cases are the one of a `.gitignored` file that newly appears, the one of integrity.4 (C147) and the one of integrity.2 (C163). Reproduced on engine 4.1.240, Windows, Node.js 26.8.2, by running the three with `TEMP` and `TMP` set to the short name of a folder (`…\Temp\CI-FIX~1`, as the hosting has `C:\Users\RUNNER~1\…`): 3 of 3 fail there and pass with the long name; the first also fails on a drive that `subst` made. Cause confirmed: `filesOfEngine` of `lib/engine-integrity.js` takes the project's root by `realpathSync.native`, which writes a short name out and follows a substituted drive, and the engine folder by `engineRoot()`, the path Node.js loaded the script from, which does neither; the relative path between the two leaves the project, where no ignore rule applies, so an ignored file or link counts as added. In a scratch clone that took the engine folder by its native real path too, the three cases passed under the short name and the first on the substituted drive. A person whose project is reached that way is told that a good engine is altered, a commit is stopped, the version event refuses over an ignored link, and `update` would replace an engine that needs none (traced). Sibling sites: none — every other caller of the ignore rules takes both paths from one root, and `remove.js`, `update.js`, `install-hooks.js`, `lib/hosts.js` and `lib/project-scripts.js` compare two native real paths. The check: the three cases under a short name, in a harness case that asks the system for the short name of its folder and is skipped where there is none, so that it does not depend on where the temporary folder of a machine lies; the repair is proven where it failed only when the Windows jobs have run on it
- Why: the integrity check calls a sound engine altered on every machine whose path to the project holds a short name

## C167 — A harness stand-in refuses only what the case says

- Source: the advisory jobs `harness (ubuntu-latest, node 22)` and `harness (windows-latest, node 22)` of the Tests run 51459980339 on `1a5d97a`, 2026-12-23
- Kind: fix
- Status: built
- Affects: bootstrap
- Changes: none — bootstrap.b6 states that the module `tests/engine/update-command.js` passes, and ci.1 that the regression run is made with each supported version
- Built by: M122
- Evidence: bootstrap.b6 — "the module `tests/engine/update-command.js` passes". This change's: the case came with C162. Reproduced on engine 4.1.240 in a `node:22-slim` container: `node --test --test-name-pattern="brings no file back through a link" tests/engine.js` fails there and passes on Node.js 24 and 26. The product is right: it puts the engine back as it was. Cause confirmed: the preloaded stand-in of the case replaces `fs.unlinkSync` and `fs.rmdirSync` and refuses the entry that `stays` from the start, while its `fs.rmSync` refuses it only once the link is planted (`lasting()`); on Node.js 22 `fs.rmSync` calls the replaced `fs.unlinkSync` inside, so the ordinary file is refused before there is a link, the folder is never emptied and the case meets another failure than it is about. In a scratch clone whose two functions asked `lasting()` too, the case passed on Node.js 22, and so did the other case that uses `stays` (C156). Sibling sites: the stand-in `held` of the same file replaces `fs.rmSync` alone and has no such order. The check: the case itself, on Node.js 22 and on the current line
- Why: a red job for a sound product hides the next real one, on the oldest version the engine supports

## C168 — An answer that breaks off names its address and the reason

- Source: finding F1 of review R10, 2026-12-24
- Kind: fix
- Status: built
- Affects: bootstrap.9, bootstrap.b6, community
- Changes: bootstrap.9 — the message of anything that does not arrive names the address and the reason (revised); bootstrap.b6 — the body is read where its failure is worded (revised); community — the guide of the update, which lists what the last line of a failed update names, adds the address and the reason
- Built by: M123
- Evidence: none found — bootstrap.9 says that an address that does not answer ends the command with exit 1 and nothing of what the message says, nor of an answer that breaks off. Reproduced on engine 4.1.240 with a local server that ends the connection after 5000 bytes, with a stated length and without one: `stageEngine` for the archive and `published('edge', …)` for the version of the main line both throw `terminated`, which `update` prints as `HALT: The engine was not updated: terminated.`; an address that refuses the connection is named with its reason. Cause confirmed: `ask` of `lib/engine-update.js` words a failure only until the headers are there, and its two callers read the body outside of it, so the error of the runtime reaches the person as it is, and so would the end of the time limit during a download (traced); in a scratch clone whose `ask` read the body too, each of the four runs named the address and `UND_ERR_SOCKET`. Sibling sites: the version of the main line, repaired with it; the request for the latest release reads no body; an answer that ends early without an error is refused as no complete archive, which says what is wrong. The check: harness cases over an archive and a version whose answer breaks off, each with exit 1, the address and the reason in the message and the project unchanged
- Why: a person whose download is cut reads one word that names neither what was asked nor what to try

## C169 — A record that another program holds for a moment is written all the same

- Source: finding F2 of review R10, 2026-12-24
- Kind: fix
- Status: built
- Affects: kernel.15, kernel.b2, finalizer, doc_set, session, diagnostics
- Changes: kernel.15 — a write that is refused for a moment is tried again for about a second (added); kernel.b2 — the one function that does it and who writes through it (revised); finalizer, doc_set, session, diagnostics — their writes of such a record go through it
- Built by: M123
- Evidence: none found — kernel.8 speaks of runs of the engine that write at once, integrity.1 of files that are read. The error of the finding, `UNKNOWN: unknown error, open '….version'`, is reproduced on engine 4.1.240 on Windows: with `.magicspec/.version` mapped into memory by another program that shares it for everything, `fs.writeFileSync` throws exactly it; a file open without the right to write gives `EBUSY`, and a rename over a mapped one `EPERM`. Which program held the file in the run of the harness stays unknown. Cause confirmed: each write is made once. In a disposable project with one record at a time held for 0.6 s: the version — the finalization ends with exit 1 and no report; `memory/state.md` — exit 0, and the `Next` line stays the old one; the record of the command in flight — the step is not recorded. Held for as long as the command ran: the note of the last finalization — exit 1 after the report; `update-state` — a stack trace; `mark-built` — exit 1 after a part of its files was written, and the second run no longer brings the names in the map up to date, since the `Done` line is there. In a copy whose writes were tried again for a second, the version, the live memory, the note and the record of the command, held for 0.6 s, were each written. Sibling sites: those named here, repaired with it; what is derived anew — the index, the graph, the wiki, a pack — and the files `init` and `create-workspace` make once are left out, since the next run makes them again. The check: harness cases with a preloaded file that refuses the first writes, or renames, of one record, over each command, and one in which every write of the version is refused
- Why: a finalization ends as failed and a milestone is half recorded because a virus scanner looked at a file

## C170 — A record is read through a hold too, and one that cannot be read is not replaced

- Source: findings F1, F2 and F3 of the review `reviews/R11.md`, 2026-12-24
- Kind: fix
- Status: built
- Affects: kernel.15, kernel.b2, kernel.b5, session.b1, session.b2, session.b9, finalizer, doc_set, session, diagnostics, bootstrap
- Changes: kernel.15 — reading and removing a record are tried again like writing it, a record counts as absent only when it is not there, a command that only shows goes on without it, and the units a milestone rewrites, the allowances of the project scripts and a person's own readme are named (revised); kernel.b2 — the one function that reads a record, and who reads by it (revised); kernel.b5 — the fixture of a held file, with a hold against reading (revised); session.b1 — the reader of the record of a command throws for one it may not read (revised); session.b2 — the resume check counts such a record as none (revised); session.b9 — a change of the allowances ends where they cannot be read (revised); finalizer, doc_set, session, diagnostics, bootstrap — their readers of such a record go through that function
- Built by: M124
- Evidence: kernel.15 — "with each of these records held for half a second, the command that writes it writes it and ends as it does without the hold", which the code contradicts for a hold that also refuses reading, and about a record that cannot be read the units are silent. Reproduced on engine 4.1.246, Windows, Node.js 26.8.2, in a disposable project, with one file at a time opened by another program that shares it with nobody (`FileShare` 0) for half a second, 0.9 for the live memory. Lost: `feedback note` over a store of two notes leaves the new one alone, as `n1`; `checkpoint --start --command=spec --nested` inside a `goal` leaves a record with no parent, no argument and no steps; `allowPlace` leaves the new allowance and drops that of another project; `writeReadme` replaces a readme without the marker, when the hold ends between its read and its write. Not done: the finalization exits 1 with the version as it was, or exits 0 with the old `Next` line; `update-state --open` ends in a stack trace; `checkpoint --step` says that there is no open record; `mark-built` exits 1 for the live memory, the changes, the map and a component file; `checkpoint --clear` and the finalization leave the record in place, so the next session is told of a command that was cut off. Cause confirmed: C169 put the retry around the write alone. The read before it is made once, and where its failure is caught it passes for an absent file, so the retried write then replaces what nobody read; on `1a5d97a` the first two were spared because the one rename failed. In a scratch copy whose readers went through one retried read that takes `ENOENT` alone for absence, each of the fourteen holds ended as without one, and with a hold of 3.5 seconds the notes, the record, the allowances and the version were each left as they were, the file and the reason told. There `resume-state`, whose reader now threw, printed nothing at all for a workspace with a `Now` line, which is why the unit says what a command that only shows does. The cases of kernel.15 pass over all of it, since their stand-in refuses `writeFileSync` and `renameSync` and never `readFileSync`. Sibling sites: ten readers and two removals, all named in kernel.b2 and repaired with it. Left as they are: the sink of findings, whose lost line is told in the same run; the states a goal keeps for one step, whose loss costs one comparison and is told; the comparison of `sync`, which writes what it has computed anew; the lock of an update. The check: the cases of kernel.15 run with both kinds of hold, one for each reader with a hold that never ends and the old content compared byte for byte, one for the resume check, and on Windows the holds above
- Why: a virus scanner that keeps a file to itself for a moment costs a person their notes, and the repair of the last review made that possible

## C171 — A milestone whose record breaks off is recorded whole by the next run

- Source: finding F4 of the review `reviews/R11.md`, 2026-12-24, settled as it recommends
- Kind: fix
- Status: built
- Affects: doc_set.7, doc_set.b3
- Changes: doc_set.7 — the Done line is written last, and the next run after a broken one ends as an undisturbed one (revised); doc_set.b3 — the order of the writes (revised)
- Built by: M124
- Evidence: none found — doc_set.7 states what a second run after a whole one does and is silent about one that broke off. Reproduced on engine 4.1.246 with the set `good` of the harness, a change that M2 builds and a map row at the project's root that names a file since removed: with every write of `changes.md`, or of `memory/map.md`, refused, `mark-built M2` exits 1; run again with nothing refused it exits 0 and leaves `src/old.rs` in the row where an undisturbed run has `src/hello.rs`, and no later run changes it. With the live memory or the component file refused the second run ends right. Cause confirmed: the Done line is the first write, and the names of a standing row are brought up to date only while the milestone has none. In a scratch copy that wrote it last, all four ended byte for byte as the undisturbed run. Sibling sites: none — no other command writes several records and takes one of them for the sign that the rest is done. The check: a harness case over the four files
- Why: the map keeps leading to files that are gone, and the command that should repair it says that all is well

## C172 — The settings and the list of the tools name the versions in use

- Source: finding F5 of the review `reviews/R11.md`, 2026-12-24, settled as it recommends
- Kind: fix
- Status: built
- Affects: maintenance
- Changes: maintenance — `biome.json` names the schema of the Biome in use; no unit changes, and the list of the libraries (X3 to X6) already gives the ranges of `package.json`
- Built by: M125
- Evidence: none found — the units say that `biome.json` configures Biome and not which schema it names. Reproduced with `node_modules/.bin/biome check biome.json`: "The configuration schema version does not match the CLI version 2.6.12", expected 2.6.12, found 2.6.11; exit 0, and printed at every run. The cause is the update of the development tools that lies uncommitted in the working tree beside the work of M122 and M123: Biome to 2.6.12 and Fallow from 3.59.1 to 4.0.0; `biome ci .`, `fallow dead-code` and the frozen lock file pass on both. The earlier update of Biome, `38e7aac`, raised the line with it. Sibling sites: the list of the libraries had fallen behind `package.json` by several updates and is brought in line here. What the repair owes: the update of the tools and this line are one commit of their own, apart from the repairs of the engine. The check: the same command prints no such line
- Why: a notice at every run hides the next one, and a major version of a tool is found in the history under its own name

## C173 — The map gives the files of the update to one component

- Source: finding F6 of the review `reviews/R11.md`, 2026-12-24
- Kind: clarification
- Status: built
- Affects: kernel
- Changes: none — the row of `kernel` in `memory/map.md` loses `lib/engine-update.js`, which bootstrap.b6 defines and the row of `bootstrap` names
- Evidence: bootstrap.b6 — "`lib/engine-update.js` holds `compareVersions`"; `mark-built` added the name as doc_set.7 states, since the task that moved the retry out of that file built `kernel` and listed it. Files that several rows name on purpose, such as the runner and the package manifest, stay
- Why: whoever asks the map what the kernel is made of is not led to the update

## C174 — A comment of the harness reads as it was meant

- Source: finding F7 of the review `reviews/R11.md`, 2026-12-24
- Kind: fix
- Status: built
- Affects: finalizer
- Changes: none — a comment of the module `tests/engine/finalize-state.js` loses two characters
- Built by: M124
- Evidence: none found — no unit speaks of comments. `grep -n '\\`' tests/engine/finalize-state.js` prints line 833, whose comment holds `task` between two escaped backticks; they came with the cases of C169 out of a template string. Sibling sites: none in the files of that change. The check: the same command prints nothing
- Why: the next reader looks for what the backslashes escape

## C175 — The identifier of a review is not taken for a rule

- Source: a feedback note of 2026-12-24, met while the findings of the last review were recorded
- Kind: fix
- Status: built
- Affects: doc_set.2, doc_set.b1, graph
- Changes: doc_set.2 — where the identifier of a review record names the record and not a rule (revised); doc_set.b1 — the one function that takes addresses out of a text leaves it out (revised); graph — no reference from a change to a rule that only shares its number with a review
- Built by: M126
- Evidence: none found — doc_set.2 counts every address in a unit's text, and a review record and a rule share the form `R{n}`, while the bodies of `spec`, `plan` and `fix` ask that a change or a milestone name the identifier of the review it came from. Reproduced on engine 4.1.246 with the set `good` of the harness, which has one rule, in a registered project with `reviews/R3.md`: a satisfied change whose Source reads `finding F1 of review R3`, `R3.F1` or `review R3.2` gives `changes.md: C1 mentions R3, which is not defined` and exit 1, and a milestone that names the review as its reason the same for `plan.md`. The first step of `plan` ends on such a finding and names `spec`, and `run` hands no set with findings to a builder, so a project with fewer rules than reviews stops at the first review it applies. With a rule of that number there is no finding and a false reference instead: the graph of this repository holds 26 from changes to the rules 4 and 6 to 10, and the finding came with the eleventh review, ten rules being there. Cause confirmed: `inlineRefs` takes each `R` with a number for a rule's address. In a scratch copy that first takes out the identifiers as doc_set.2 now states, the four cases give no finding, the two without the record and the one of a rule missing in another line keep theirs, and in this repository the 26 references are gone while those a change makes to a rule in its other lines stay. Another letter for the reviews was weighed and left: the identifiers stand in the records of every project and are what `fix` and `apply review` take. Sibling sites: the graph, which reads through the same function, and the text of a milestone, both repaired with it; no other script reads an `R` with a number out of a text. The check: a harness case over those eight sets, the count of the references included
- Why: a person who applies a review is stopped by the checker for having named it as the commands ask

## C176 — The synchronization waits for a held file and takes only a missing one for missing

- Source: findings F1 and F2 of the review `reviews/R12.md`, 2026-12-24
- Kind: fix
- Status: built
- Affects: sync.5, sync.b1, sync.b2, sync.b3, kernel.b2, workflows
- Changes: sync.5 — a held file is waited for, and one that can still not be read or written ends the run with its name and the reason (revised); sync.b1 — the one writer of the areas waits, and the main names what failed (revised); sync.b2, sync.b3 — their readers take only a missing file for missing (revised); kernel.b2 — the readers and the writer of `sync` join the list (revised); workflows — the body of `sync` relays the line of a run that ended on such a file and says to run it again, where it now knows only a report
- Built by: M127
- Evidence: kernel.15 — "a command that the system does not let read one that is there puts nothing in its place" and "reading it, writing it and removing it are each tried again for about a second", which the code contradicts for the live memory and for a readme of the project's own; of the other files that `sync` reads, and of how it ends on one it may not read, the units say nothing. Reproduced on engine 4.1.254, Windows, Node.js 26.8.2, in a disposable project whose `Next` line, version anchor and documentation block were behind. The live memory held for half a second by another program, sharing nothing or reading alone: exit 1 with a stack trace, the old `Next` line, the later areas not run. With the stand-in of a hold, one read refused: the readme without the marker is replaced by the text of the engine, with exit 0 and a line that says written; a version anchor, a documentation file and the source of a block are each reported as "does not exist", with the advice to edit the registry of workspaces, and stay behind. Every call on the readme refused: a stack trace, its text whole. Not shown with a real program: the loss of the readme, which needs the hold to end between the read and the write. Cause confirmed: each reader of `sync` has a `catch` of its own that takes any failure for an absent file, and `writeIfChanged` writes once; the lists of kernel.b2 left the command out, which is how the repairs of C169 and C170 passed it over. In a scratch copy that read by `readTextIfPresent`, wrote through `patiently` and ran under `runMain`, each of these holds ended as an undisturbed run, and each hold that never ended gave exit 1 and one line with the file and the reason, the file unchanged. Sibling sites: the anchor, the target and the source of a block and the comparison of `writeIfChanged`, which C170 had left aside, all repaired with it; the ignore file, the instruction files of the hosts and the registry already stop on a failed read and write nothing. The check: harness cases of `sync` over the live memory, a readme without the marker, an anchor, a documentation file and a source, each with a hold that ends and with reading refused for the whole run, the bytes compared
- Why: a person's own readme is replaced because a scanner looked at it, and a held file is called missing with the advice to change the settings

## C177 — Damaged feedback notes are not lost when they cannot be set aside

- Source: found on 2026-12-24 while the findings of the review `reviews/R12.md` were reproduced
- Kind: fix
- Status: built
- Affects: diagnostics.5, diagnostics.b2
- Changes: diagnostics.5 — a damaged store is set aside whole before a new one is begun, and stays as it is where that fails (revised); diagnostics.b2 — the setting aside waits, and its failure is thrown (revised)
- Built by: M127
- Evidence: none found — no unit says what becomes of a store that does not parse; the comment of `loadStore` promises that a later write cannot erase what could be recovered. Reproduced on engine 4.1.254, Windows, Node.js 26.8.2: a store whose content ends half-way, held for half a second by a program that shares reading and writing and not renaming — `feedback note` prints that the store "was set aside as feedback.json.corrupt" and "Recorded docs note n1", there is no such file, and the old text is gone. Held for 3.5 seconds the text stays, and the line is as false. The same with the stand-in and the rename onto `feedback.json.corrupt` refused, for three tries and for ever. Cause confirmed: the rename that sets the file aside is made once and its failure dropped, the message is printed either way, and the store that is then taken for empty is written through the retry that C169 brought; before it both renames failed together and the text survived. In a scratch copy whose first rename waited too and whose last failure was thrown, the short hold left the old text in `feedback.json.corrupt`, and the lasting one left the store as it was, recorded nothing and named both reasons; a finalization goes on without the block of the notes. Sibling sites: none — the version of the project, the other record that is set aside when damaged, already stops when its copy cannot be made. The check: harness cases of `feedback note` over a damaged store with the rename refused for a moment and for the whole run
- Why: the message says that the notes were kept in the moment in which they are lost

## C178 — The cases of a file that can never be read fail when it is written over

- Source: finding F3 of the review `reviews/R12.md`, 2026-12-24
- Kind: fix
- Status: built
- Affects: kernel.b5
- Changes: kernel.b5 — the fixture of a held file can refuse reading alone, and the cases of a lasting hold use it (revised)
- Built by: M127
- Evidence: kernel.15 — "with each of them held against reading for as long as the command runs, the command names the file and the reason, and the file is byte for byte as it was", which four cases claim to check: those of the version of the project, the live memory, the feedback notes and a readme of the project's own. Reproduced in a scratch copy of engine 4.1.254 whose `readTextIfPresent` returns null once its tries run out: the four pass. Cause confirmed: the fixture refuses writes together with reads, so the old content survives whatever the reader does. With a fixture that refuses `readFileSync` alone in these four, they pass on the code as it is and all four fail on that copy. Sibling sites: the cases of the record of a command in flight, of a milestone's record and of the allowances fail on the same copy as they are. The check: the four cases with the hold against reading alone, and that mutation caught by each
- Why: the promise that a file nobody could read is not written over is not guarded where it was broken

## C179 — The record of a scenario names the engine it was compared with

- Source: finding F4 of the review `reviews/R12.md`, 2026-12-24
- Kind: clarification
- Status: built
- Affects: session
- Changes: none — the last run of S-31 and the `Done` line of M124.T8 say "the engine of `1a5d97a`" where they said "the released engine"
- Evidence: the engine compared with was 4.1.240 of the commit `1a5d97a`; the newest release is `v4.1.88`
- Why: whoever repeats the comparison takes the engine it was made with

## C180 — The map gives the changelog and the scenarios to one component

- Source: finding F5 of the review `reviews/R12.md`, 2026-12-24
- Kind: clarification
- Status: built
- Affects: kernel
- Changes: none — the row of `kernel` in `memory/map.md` loses `CHANGELOG.md` and `.magicspec/engine/simulations/session.md`, which the row of `community` names
- Evidence: `mark-built` added both as doc_set.7 states, since the task that wrote them, M124.T8, built `kernel`; the same happened in C173 with another file. A task that writes the changelog or a scenario builds `community`, so the row is right from the start
- Why: whoever asks the map what the kernel is made of is not led to the changelog

## C181 — A milestone gives a component no file that another one names

- Source: a feedback note of 2026-12-24, met while the findings of the last two reviews were recorded
- Kind: revision
- Status: built
- Affects: doc_set.7, doc_set.b3
- Changes: doc_set.7 — a standing row at the project's root gains only the created files that no other row names (revised); doc_set.b3 — where that is asked (revised)
- Built by: M128
- Evidence: doc_set.7 — "where the path is the project's root, adds the files its tasks create", which is what the command does, and what gave the row of `kernel` a file of the update (C173) and then the changelog and a scenario file (C180), each taken out by hand after a review. Reproduced on engine 4.1.254 in a copy of this repository without the `Done` line of the milestone: `mark-built M123` adds `lib/engine-update.js` to that row, which the row of `bootstrap` names, and `mark-built M124` adds `CHANGELOG.md` and `.magicspec/engine/simulations/session.md`, which the row of `community` names. Cause confirmed: `currentNames` compares a created file with the names of its own row alone. In a second copy that left out what another row names, neither run added a name, and the 35 cases of the harness over the recording of a milestone and over the audit of the map pass on it, the one of a new file for a row at the root among them. Weighed and left: a rule that every task writes files of one component, since a change and its changelog line are one piece of work; and the same test for a new row, whose files no case showed at fault. Names that several rows hold already stay. Sibling sites: none — a row with a path of its own gains no name. The check: a harness case in which a task of a component at the root creates one file that another row names, once with its folder and once without, and one that no row names, and only the latter is added; and the two runs above
- Why: whoever asks the map what a component is made of is led to the files of another one, and a person has to correct it after each such milestone

## C182 — A registered path that names no file is reported, and the rest of the synchronization runs

- Source: finding R13.F1 of the review `reviews/R13.md`, 2026-12-24
- Kind: fix
- Status: built
- Affects: sync.3, sync.b2, kernel.b2
- Changes: sync.3 — an entry that cannot be used is reported with its place and stops no other (revised); sync.b2 — where such a path is found (revised); kernel.b2 — a path that leads through a file is an absent one (revised)
- Built by: M129
- Evidence: none found — sync.3 says what a registered entry does and nothing of one that cannot be used; sync.5 speaks of a file that cannot be read, which a folder is not. The guide of `sync` promises that such an entry is reported and the others still run, and the head of `lib/sync-config.js` the same. Reproduced on engine 4.1.259, Windows, Node.js 26.8.2, in a disposable project whose registry names a folder as a version anchor, as the target of a block and as the source of one, beside a sound anchor and a sound block: the engine of `1a5d97a` lists the three, writes the rest and exits 0; the present one prints `sync failed: EISDIR: illegal operation on a directory, read`, exits 1 and leaves the sound anchor and the sound block behind, at every run. The same with `docs/guide.md/x`, a path through a file, on Linux (Node.js 24, a container): `ENOTDIR`, exit 1; on Windows that path is reported as missing. Cause confirmed: C176 made the three readers read by `readTextIfPresent`, which throws everything but `ENOENT`, while `resolveInsideProject` lets both paths through. In a scratch copy in which `readSyncConfig` reports a path that is there and is no file, and `readTextIfPresent` counts `ENOTDIR` as absence, both projects end with exit 0, the entries listed and the rest written, on each system. Sibling sites: the three readers are all that take a path from the registry; the place of the version file comes from the settings and is left. The check: harness cases of `sync` over a folder as an anchor, a target and a source, and over a path through a file, each beside a sound entry that is written
- Why: one wrong line in the registry keeps every other file of the project out of date, with a message that names nothing to correct

## C183 — What is told of a held file names it, also when the file could be opened

- Source: finding R13.F2 of the review `reviews/R13.md`, 2026-12-24
- Kind: fix
- Status: built
- Affects: kernel.b2, kernel.b5
- Changes: kernel.b2 — the waiting step is given its file and adds it to a failure that lacks it (revised); kernel.b5 — the fixture of a held file can refuse without a path (revised)
- Built by: M129
- Evidence: kernel.15 — "only then told as failed, with the file and the reason", and sync.5 — "a line that names the file and the reason", which the code contradicts when a program has locked the bytes of a file and not the file. Reproduced on engine 4.1.259, Windows, Node.js 26.8.2, with another program that locks the whole region of the file and shares it: `sync` over the live memory prints `sync failed: EBUSY: resource busy or locked, read`, `update-state` over it and `feedback note` over the notes the same words, `init` over a readme a stack trace with them, and none names the file; a refused write says `EBUSY: resource busy or locked, write`. Cause confirmed: the runtime puts the path into the error of a call that opens, renames or removes, and not into that of a read or a write on a file already open. In a scratch copy whose `patiently` takes the file and adds it to a message that lacks it, `sync` and `update-state` name the live memory. No case saw it because the fixture puts the path into every refusal it makes. Sibling sites: each write of a record that goes through `patiently`, repaired with it; renaming and removing name the file already. The check: a case of a read and one of a write, each refused for the whole run by the fixture without a path, whose line names the file
- Why: the person is told to free a file and not which one

## C184 — Each damaged store of notes keeps its own copy

- Source: finding R13.F3 of the review `reviews/R13.md`, 2026-12-24, and a feedback note of the same day
- Kind: fix
- Status: built
- Affects: diagnostics.5, diagnostics.b2
- Changes: diagnostics.5 — a copy set aside takes no name that an earlier one has (revised); diagnostics.b2 — the name holds the time (revised)
- Built by: M129
- Evidence: none found — diagnostics.5 says that a damaged store is set aside "whole, under another name in the same folder" and nothing of a copy that is there already. Reproduced on engine 4.1.259, Windows, Node.js 26.8.2, in a disposable project: a store that ends half-way, `feedback note`, a second store that ends half-way, `feedback note` — there is one `feedback.json.corrupt`, it holds the second text, the first is nowhere in the state folder, and both times the line says only that the store was set aside. Cause confirmed: `loadStore` renames onto one fixed name, and a rename replaces what has it. In a scratch copy that adds the time to the name, as the copy of a damaged version of the project has it, both texts are there. Three cases of C177 fail on that copy for the fixed name they hold, so the fixture or the cases have to take the new one, and so do the steps of S-32. Sibling sites: none — the version of the project is copied under a name with the time. The check: a harness case of two stores damaged one after the other, both texts whole afterwards
- Why: notes that were kept once are lost without a word, and nothing brings them back

## C185 — A new row of the map takes no file that another row names

- Source: finding R13.F4 of the review `reviews/R13.md`, 2026-12-24
- Kind: fix
- Status: built
- Affects: doc_set.7, doc_set.b3
- Changes: doc_set.7 — a file that another row names stays out of a new row and of its path (revised); doc_set.b3 — where that is asked (revised)
- Built by: M130
- Evidence: none found — doc_set.7 leaves such a file out of a standing row and says nothing of a new one; C181 left the new row aside because no case showed it at fault. Reproduced on engine 4.1.259, Windows, Node.js 26.8.2, with the set `good` of the harness, a map in which another component names `CHANGELOG.md`, and a task that creates `src/hello.rs` and `CHANGELOG.md`: `mark-built M2` writes the row `map:hello` with the path `.` and the files `src/hello.rs, CHANGELOG.md`; without the changelog the row has the path `src` and the file `hello.rs`. A row at the project's root then gains the files of every later milestone. Cause confirmed: `newRow` is given every created file, and the common folder of the two is the root. In a scratch copy that first leaves out what another row names, the row is `src` with `hello.rs`; a task that creates the changelog alone still gives the row that file, since a row without one would name nothing. The cases over the recording of a milestone pass on it. Sibling sites: none — the standing row was repaired in C181. A file that two new rows of one milestone create stands in both, as before. The check: a harness case of the two tasks above
- Why: a component whose first task also wrote the changelog is recorded as lying at the root of the project, and its row collects files from then on

## C186 — A refused write leaves the file as it was, whatever kind of hold refused it

- Source: a feedback note of 2026-12-24, met while the findings of the review `reviews/R13.md` were reproduced
- Kind: fix
- Status: built
- Affects: kernel.15, kernel.b2, kernel.b5
- Changes: kernel.15 — an attempt to write empties no file, one that a person writes as well included (revised); kernel.b2 — the one function that writes over a file without emptying it first (revised); kernel.b5 — the fixture empties the file as the system does (revised)
- Built by: M129
- Evidence: kernel.15 — "only then told as failed, with the file and the reason and with its old content whole", which the code contradicts for a record; none found for the files that a person writes as well. The note speaks of the goal alone and of an exclusive lock, and holds a record that is read first for safe. Reproduced on engine 4.1.259, Windows, Node.js 26.8.2, with another program that shares the file and takes a shared lock on its bytes (`LockFileEx` without the exclusive flag), so that everybody may read it and nobody write: each command exits 1 with `EBUSY: resource busy or locked, write` and leaves 0 bytes — `update-state --open` of `memory/state.md`, `finalize` of `.magicspec/.version`, `init --host=codex` of an `AGENTS.md` with the owner's text, `init` of `.gitignore`, `sync` of a registered `package.json`. The next run takes the empty file for the state: the version went from 0.4.2 to 0.1.1, the project's instructions held the block of the engine alone, and `package.json` stayed empty while `sync` exited 0. Cause confirmed: `writeFileSync` opens the file with the flag that empties it, and Windows checks the lock only at the write that follows; ten tries repeat the same. Three ways of writing were measured under seven holds (an exclusive and a shared lock over the whole file, a shared lock over its end, three modes of sharing without a lock, a shared lock that also shares removal), each with a shorter and a longer text: the plain write emptied the file in 7 of 14, a rename from beside, which the note suggests, emptied none and was refused in all 14, 3 of which the plain write passes, among them each file that a program merely keeps open; opening without emptying, writing and cutting to length emptied none, passed those same ones and left the rest whole. In a scratch copy that writes so, the five files are whole after the refusal and the next run ends as an undisturbed one does; with the fixture extended to that way of opening, ten modules of the harness pass on it, 222 cases. Sibling sites: every write of a record in `utils.js`, `finalize.js`, `update-state.js`, `mark-built.js` and `lib/sync-report.js`, and those over a person's file in `lib/hosts.js`, `lib/state-readme.js` and `create-workspace.js`, all repaired with it; left are the files that are first written beside, those written only where nothing is, and what is built again, the kept states of `goal-tick`, `CONTEXT.md`, the packs and the engine's own hook among them. The check: harness cases over the live memory, the goal, the version, the instructions, the ignore file and a registered file, each refused by the fixture after it was opened, and each byte for byte as it was; and the five runs above with a real lock
- Why: a refusal that says only that the file is busy has destroyed it, and the next command builds on the empty file

## C187 — A milestone that writes tests alone adds none to the map

- Source: a feedback note of 2026-12-24, met when M127 was recorded
- Kind: fix
- Status: built
- Affects: doc_set.7, doc_set.b3
- Changes: doc_set.7 — a standing row gains no test, and a new one names a test only when nothing else is left (revised); doc_set.b3 — where that is asked (revised)
- Built by: M130
- Evidence: none found — doc_set.7 says that a row's path is never the folder of a test and nothing of a test among its names. Reproduced on engine 4.1.259 in a copy of this repository without the `Done` line of M127, whose one task for `kernel` extends a fixture and four modules of cases: `mark-built M127` adds the five files of `tests/engine/` to that row, which lies at the project's root. Cause confirmed: `sourcesOf` returns the tests when the tasks create nothing else, which is meant for a new row, since one without a name would tell nothing, and `currentNames` asks the same function for a standing row, which has its names. In a second copy whose `currentNames` leaves the tests out, the run adds no name, and the cases over the recording of a milestone and over the audit of the map pass; the audit asks no row of a test (audit.2). Sibling sites: the new row keeps the return; a row with a path of its own gains no name. The check: a harness case in which a milestone whose one task creates tests alone extends a component at the root, and its row stays as it was, while a new row built from tests alone still names them
- Why: whoever asks the map what a component offers is led to the cases that check it

## C188 — The map names no test for the kernel

- Source: found with C187, 2026-12-24
- Kind: clarification
- Status: built
- Affects: kernel
- Changes: none — the row of `kernel` in `memory/map.md` loses `tests/engine/lib/held.js` and four modules of cases beside it
- Evidence: `mark-built` added the five when M127 was recorded, which C187 describes; no other row names a test, and `analyze-coverage` misses none of them afterwards
- Why: the row is right before the next milestone reads it

## C189 — A write refused after it began is taken back

- Source: finding F1 of the review `reviews/R14.md`, 2026-12-24, settled as it recommends; its own text corrected before it was built, after the findings F1 and F2 of `reviews/R16.md`
- Kind: fix
- Status: built
- Affects: kernel.15, kernel.b2, kernel.b5
- Changes: kernel.15 — a file that may be written and not made shorter is whole after the refusal (revised); kernel.b2 — the function that writes over a file puts back what it read when the write or the cut is refused (revised); kernel.b5 — the fixture can refuse the cut alone, without a path as the system does (revised)
- Built by: M131
- Evidence: kernel.15 — "only then told as failed, with the file and the reason and with its old content whole", which the code contradicts; kernel.b2 prescribed the order that does it, "writes from its start and cuts it to the new length". Introduced by C186 and not released: the engine of `1a5d97a` leaves the same files whole. Reproduced on engine 4.1.264, Windows, Node.js 26.8.2, with another program that shares the file and has it mapped into its memory (`MemoryMappedFile`), each file longer than what the command writes: `update-state --done M2.T1` over a `memory/state.md` with an `Open` line of that task, `sync` over a registered `package.json` whose version goes from 10.11.12-beta.1 to 0.4.2, `init --host=codex` over an `AGENTS.md` whose block holds one line more than the present one. Each exits 1 with `UNKNOWN: unknown error, ftruncate`, which the runtime gives without a path, and with the file's name, which the engine adds, and leaves the new text with the end of the old behind it; the next run without the hold exits 0 and leaves it so, in `package.json` as broken JSON. Cause confirmed: Windows lets a mapped file be written and refuses only to shorten it, and `overwrite` shortens last and puts nothing back; the records are tried again for a second, the instructions and the ignore file are not, so for those a map of a moment is enough. The measurement of C186 had no mapped file among its holds. Measured now: four ways of writing under ten holds (four modes of sharing, an exclusive and a shared lock over the whole file, a shared lock over its end, a map for reading and for writing, a shared lock with a map), each with a shorter, an equal and a longer text: the plain write empties the file in 8 of 30, the present one mixes it in 2, cutting before writing mixes it in 6, and writing, cutting and putting back leaves each of the 30 written or whole, and is refused nowhere else than the present one. In a scratch copy that writes so, the three commands leave each file whole, under the real map and under a fixture that refuses the cut alone, which shows the fault on the present engine, and the next run ends as an undisturbed one does; 152 cases over the records, the synchronization, the milestone record and the finalization pass there, one of them once the checksums of the copy had been brought up to date. Sibling sites: every writer of the files that kernel.15 names goes through `overwrite`, or writes beside the file and renames; left are the plain writes over what is built again, in `generate-context.js`, `goal-tick.js`, `pack.js` and `install-hooks.js`, as C186 leaves them; the copies made by `copyFileSync` over a file are of what is built again too, and of the engine's own files, which `update` keeps a copy of. The full disk that the finding names beside it is outside the rule as kernel.15 states; the same repair kept the file whole there too, in a container, and nothing is promised of it. Left: a file that is refused its old text as well, by a lock that arrives between the two writes. The check: harness cases over the live memory, a registered file and the instructions, each made shorter and refused by the fixture at the cut, each byte for byte as it was; and the three runs above with a real map
- Why: a command that says it could not write a file has damaged it, and nothing afterwards repairs or reports the damage

## C190 — A review of a diff ends, and a repair keeps what worked

- Source: the owner's request of 2026-12-24 (translated): "improve and change it as if you were given the task of delivering a finished product without these endless cycles", after the question whether `review diff` can be run without end; the feedback note n15 of the same day
- Kind: revision
- Status: built
- Affects: workflows.12, workflows.6, workflows.b2, finalizer.8, finalizer.b6, session.12, session.b10, roles.14, roles.b1
- Changes: workflows.12 — a review of a diff always ends in a pass or a fail, only a fault the diff brings into the product fails it, the records of the state folder are not judged with it, and a repeated one judges what changed since (revised); workflows.6 — the number of a review names what failed it, and the change that records a repair names what works today through the same code and must still work (revised); roles.14 — the reviewer takes each step of a change as refused and names what is left behind (revised); finalizer.8 — `review diff` is offered while a file is not as a review judged it (revised); session.12 — what a review judged is kept and the next one is told what is left (added); workflows.b2, finalizer.b6, roles.b1 — realize them (revised); session.b10 — realizes session.12 (added)
- Built by: M132
- Evidence: workflows.12 — "a second pass in a clean context cross-checked with the first and ending in a pass or a fail, run on request": without it a review had no end, and its body names a next command for any finding. The nine reviews `reviews/R8.md` to `reviews/R16.md` of one stretch of work, each on the whole diff, found 4, 10, 2, 7, 5, 4, 1, 2 and 2 matters; the last two, on a diff of records alone, found nothing in the code and each still asked for a repair, which was the next diff. No record names what it had read, so each began from nothing. The note n15: a finding on `plan.md` is handed to `fix`, which writes no plan; with the records left out of a diff no such finding is handed on. Three of the findings of the later rounds were brought by the repairs before them and seen only by the next review: a hold that refuses reading destroyed the record that a repair had begun to wait for (F1 of `reviews/R11.md`), a registered folder ended a `sync` that had reported it (F1 of `reviews/R13.md`), and a write refused after it began left a file mixed that the engine before had left whole (F1 of `reviews/R14.md`). In each the repaired function served more cases than the one repaired, and none was written down as one to keep: `fix` Step 5 searches the sites that share the fault, not the uses that have none, and the reviewer's card says nothing of a change that is stopped halfway
- Why: a check that never says "done" is run without end, its later rounds judge what its earlier ones wrote, and a repair that breaks a neighbour costs one more round for each

## C191 — What was judged is kept in a project that lies in a subfolder

- Source: finding F1 of the review `reviews/R18.md`, 2026-12-24, settled as it recommends
- Kind: fix
- Status: built
- Affects: session
- Changes: none — session.12 states it; its `Accept` and session.b10 name the case and the place with the revision of C192
- Built by: M133
- Evidence: session.12 — "It keeps the content of each file it names", which the code contradicts below the top of a repository. Introduced by C190 and not released. Reproduced on engine 4.1.268, Windows, git 2.44, Node.js 26.8.2, in disposable repositories with the project in a subfolder and two changed files: `review-scope`, a record, `review-scope --record=R1` prints that two files are kept, and the next call names both again; with a file of the same name at the top of the repository the file is kept, an edit after the review leaves it standing as judged, and the answer is that nothing is to judge. Cause confirmed: `git hash-object --stdin-paths` reads its paths from the top of the repository wherever it is started and `fileIds` gives them relative to the project; one path that is not there ends the command and takes the ids of all. In a scratch copy that starts it at the top and gives each path its prefix, both runs end as session.12 states, also in a folder whose name holds a space. Sibling sites: `git diff --relative`, `git ls-files`, `git ls-tree` and `git show {commit}:./{path}` count from the folder they are started in, and `fileChanges` takes the prefix off already; no other command is given paths by its input. To keep, each with its check: a project at the top of its repository and a file name with a space (the cases of session.12); the filters of a commit, so that a commit alone makes nothing new (the case over a commit); no object is stored (the case over the refusals); the offer of the finalization, which reads the same ids (the case of finalizer.8). The check: a harness case with the project in a subfolder, two changed files and a file of the same name above, which are kept, of which the edited one alone is named, and which then stand after a commit
- Why: a file nobody read counts as reviewed, or nothing ever does

## C192 — A file stands as judged only against the content it was judged from

- Source: finding F2 of the review `reviews/R18.md`, 2026-12-24, settled as it recommends
- Kind: fix
- Status: built
- Affects: session.12, session.b10
- Changes: session.12 — a file is judged from its content at the base to its present one and stands only when both are the same, a removed file under a path that leads through a file and a project in a subfolder are named (revised); session.b10 — the id at the base is kept, the paths are given from the top of the repository, and a path through a file is an absent one (revised)
- Built by: M133
- Evidence: session.12 prescribed it: "The next call names the files whose content no review has judged", the content alone, whatever it was judged against. Reproduced on engine 4.1.268, Windows, git 2.44: on a branch with one committed line nobody read and one line more in the working tree, `review-scope --base=HEAD` and its record judge the last line alone; then `review-scope` against the default branch says that every changed file stands, while its diff holds the unread line, and `ship pr` gives no warning. In a scratch copy that keeps the id at the base beside the other, the wide call names the file, stands by it once it was judged there, and does so after the commit and in the range; the cases of session.12 and finalizer.8 pass there, but for the one that calls `openReview` without a base, which has to name it. Sibling sites: `holdsUnjudged`, which the finalization asks, compares the same way, against the base of a review without a reference. To keep, each with its check: a commit alone makes nothing new, against a base and in a range; `--whole`; a removed and an untracked file; a repository with no commit, where every file has nothing at its base; a content that cannot be read, named each time; a damaged kept file; no question to git where a file was never judged. An entry kept before the repair has no base and stands for no judgement; in this repository each was judged whole against `80b15a5` by `reviews/R18.md`, so the build gives the kept file those ids once and the next review reads what changed since, and nothing of it is shipped. The check: a harness case with the committed unread line, judged near and then wide, and the offer of the finalization in between
- Why: a review of the last edit vouches for a whole branch, and the pull request loses its warning

## C193 — A failed review becomes a pass when nothing that failed it is left

- Source: finding F3 of the review `reviews/R18.md`, 2026-12-24, settled as it recommends
- Kind: fix
- Status: built
- Affects: workflows.12
- Changes: workflows.12 — the findings that failed the last review are settled also when no file is left to judge, and a record that ends in a pass is written when none still stands (revised)
- Built by: M133
- Evidence: workflows.12 prescribed it: "where none changed it says so, the last verdict stands and no record is written", beside "after it has settled the findings that failed the last one" in the same sentence; the body of `review` repeats both, under `Judge: nothing` and under `Newest: R{n} — fail`. Reproduced on engine 4.1.268: two changed files, a record that fails one of them, that change undone; `review-scope` answers `Judge: nothing — every changed file stands as R1 judged it` and `Newest: R1 — fail`, the body then writes no record, and every later call says the same, also once the rest is committed, so that `ship pr` warns of a review that failed on a fault that is gone. The same holds for a finding that `fix` answers as no defect. The script needs no change: `--record` with nothing to judge exits 0, keeps no file, and the next call prints the pass. Sibling sites: the body of `review` in Step 1, in the note of its Argument Routing that an empty diff writes nothing, in its checklist line and its report, and the guide of the review, which says that the last verdict stands; `ship pr` reads the newest verdict and is right once there is a pass. To keep, each with its check: after a pass with nothing to judge no record is written, and after a fail whose fault still stands neither, the next command being `fix R{n}` (the shipped-text case of workflows.12); a diff of records alone and an empty one are answered in one line when no fail is open (the same case). The check: the shipped-text case pins the sentences, red on the present body, and the replay above ends with `Newest: R2 — pass`
- Assumption: a review whose diff is empty may write that record too, since the fault left with the change — if wrong: the pass is written with the next diff, and the warning stays until then
- Why: the way out of a failed review is closed to whoever takes the faulty change back

## C194 — A folder that became a file does not end the review

- Source: finding F4 of the review `reviews/R18.md`, 2026-12-24, settled as it recommends
- Kind: fix
- Status: built
- Affects: session
- Changes: none — session.12 states that a removed file counts as changed; its `Accept` and session.b10 name the case with the revision of C192
- Built by: M133
- Evidence: session.12 — "a file that was removed and one that is not tracked count as changed", which the code contradicts on Linux and macOS. Introduced by C190 and not released. Git lists `d` and `d/x.js` when the folder `d` was replaced by a file; reproduced in a container (Linux, Node.js 24.24) by `openReview` over `d/x.js` with a file at `d`: `ENOTDIR: not a directory, lstat`, thrown to a stack trace, while Windows answers as for a file that is not there. Cause confirmed: `throwIfNoEntry: false` of `lstatSync` spares `ENOENT` alone. In a scratch copy that takes `ENOTDIR` the same way, the container names `d/x.js` as removed. Sibling sites: `statSync` with that option, in `lib/created-files.js`, answers with nothing there, shown in the same container; `lib/sync-config.js` catches the error; `lib/engine-update.js` takes that path on Windows alone; `lib/project-scripts.js` looks at a folder directly under the state folder, which is a folder whenever a command runs. To keep: any other refusal of the system is still thrown, never taken for a removed file; a link is read as a link. The check: a harness case with a folder replaced by a file, whose two entries are named and then stand, red on Linux and macOS without the repair and green on Windows either way, so that its proof is one run in a container; and a case that gives `lstatSync` that error, which is red on every system
- Why: a common rearrangement of files ends the command with a stack trace on two of three systems

## C195 — A commit is not offered while the review of the work failed

- Source: the feedback note n16, 2026-12-24
- Kind: revision
- Status: built
- Affects: finalizer.8, finalizer.b6
- Changes: finalizer.8 — while the newest review of a diff failed, its repair or a new review is offered in the place of the commit (revised); finalizer.b6 — the newest verdict and the sources of the changes are read (revised)
- Built by: M134
- Evidence: finalizer.8 — "`ship commit` when built work is not committed", whatever a review said of that work. Seen on engine 4.1.268 when `reviews/R18.md` failed the work of M131 and M132: the finalization of that review offered `ship commit — built work is not committed` beside a report whose next command was `fix R18`, and that of the repair recorded after it offered it again. Cause, read in the code: `fromWorkingTree` of `lib/next-commands.js` lists the commit for any uncommitted work, and `newestVerdict`, which C190 added, is asked by `review-scope` alone. Sibling sites: the step the finalization names said `All milestones are done — nothing pending` beside the same failed review; it is left as it is, since the body of `review` states that the report's own `Next` line holds where the two differ. `ship pr` reads the verdict already. To keep, each with its check: a project whose diff was never reviewed, and one whose newest review passed or states no verdict, is offered the commit as today, and work no review judged is offered both (the cases of finalizer.8); a record that cannot be read costs its own suggestion alone; with nothing uncommitted neither is listed; at most three commands. The check: a harness case that walks a failed review, a change that names it, an edited file and a review that passes, red on the present code; the guide of `run`, which describes the list, read again
- Assumption: a fail recorded long ago and never answered holds the commit off the list as well — if wrong: one `review diff` ends it, and `ship commit` can be typed at any time, since nothing is refused
- Why: the engine advises to deliver what it has just judged unfit

## C196 — A change is built only with its last milestone

- Source: issue #10 of the repository, repaired in pull request #13 (engine 4.1.140), merged 2026-12-18; recorded after the merge
- Kind: clarification
- Status: built
- Affects: doc_set.7, doc_set.b3
- Changes: doc_set.7 — a change stays placed until every milestone under its Built by is done, and a unit a later milestone still builds keeps its built revision and its Was line (revised); doc_set.b3 — the functions that decide both (revised)
- Evidence: doc_set.7 — "moves every change it builds from placed to built", which the first of two milestones satisfies and the merged code does not do
- Why: the units state what the command does since the repair

## C197 — A draft holds no part of an absolute path

- Source: issue #14 of the repository, an agent feedback report of 2026-12-23
- Kind: fix
- Status: built
- Affects: diagnostics.5, diagnostics.b2
- Changes: diagnostics.5 — what a draft removes is stated, a path with spaces whole among it (revised); diagnostics.b2 — how the extent of a path is found (revised)
- Built by: M135
- Evidence: none found — the units say nothing of what a draft removes. Reproduced on engine 4.1.271, Windows, Node.js: `scrubText` of `lib/feedback-draft.js` turns `C:\Users\Jane Doe\proj\x.js` into `[path removed] Doe\proj\x.js`, and keeps the tail of a POSIX, home or network path the same way, also with `Jane Doe` among the names to redact; a path into the engine folder under a folder with a space reads `Stuffscripts/finalize.js`; a name and a POSIX path in Cyrillic letters and a `file://` address stay as they are. Cause confirmed: the path patterns end at the first space and take Latin letters alone, and the name pattern uses a word boundary that knows Latin letters alone. To keep, each with its check: every credential, mention, reference, image and e-mail address is still removed and an engine file is still named by its path inside the skill folder (the case of EF-8); a web address and a command such as `/magicspec plan` stay; a path in quotes leaves what follows the quote
- Why: a report that is published must not carry a part of a person's name or folders

## C198 — A draft holds no secret whose name is marked up

- Source: the maintainer's request of 2026-12-25; found while pull request #15 was reviewed
- Kind: fix
- Status: built
- Affects: diagnostics.5, diagnostics.b2
- Changes: diagnostics.5 — what tells a password or token is stated, with what can stay (revised); diagnostics.b2 — the pattern that matches it (revised)
- Built by: M136
- Evidence: diagnostics.5 — "credentials … are removed". Reproduced on engine 4.1.275, Windows, Node.js: `scrubText` of `lib/feedback-draft.js` turns `**password:** hunter2` into `**password:[redacted: credential] hunter2`, and of 33 written forms leaves the value in 30: the name in bold, quotes or code marks (every JSON object among them), after a tag, at the end of a longer name (`DB_PASSWORD`, `apiToken`), before `:=` or `=>`, or a value with a space in bold or code marks. Cause confirmed: the pattern takes a bare whole word followed at once by one `:` or `=`, and takes the next run of characters for the value. Sibling sites: `Bearer` in the same file, whose value a mark hid the same way, repaired with it; `guard.sh` of the steward tells a credential by its own shape alone and has no name pattern. To keep, each with its check: every other redaction and every path rule (the cases of diagnostics.5 and EF-8); the words after a value stay; a count of tokens, `tokenizer` and a word after `reset` stay; what an earlier redaction left is not taken for a value. The check: a harness case over the written forms, red on the present code
- Why: a report that is published must not carry a secret

## C199 — A task that waits for another command is no longer in flight

- Source: a study of the run by reverse simulation, 2026-12-25
- Kind: fix
- Status: built
- Affects: session.8, session.b6
- Changes: session.8 — an `--open` whose command is not `run` removes the `Now` line of its address (revised); session.b6 — the function that does it (revised)
- Built by: M137
- Evidence: none found — session.8 says nothing of the `Now` line of a task an `Open` line stops. Reproduced on engine 4.1.276, Windows, Node.js, in a disposable copy: `update-state --now M8.T1`, `--open M8.T1 --text … --command "task main"`, `--now M8.T4`; `resume-state --all` then announces `M8.T1`, which waits for `task`, and never names `M8.T4`, which is in flight. Cause confirmed: `addOpen` of `lib/state-lines.js` adds its line and removes none, and `resume-state` takes the first `Now` line. Sibling sites: `setDone` removes the line already; `addDeadEnd` ends with `run` and keeps it, since the task goes back to its builder; `context-load` and the briefing show every line as it stands and are right once the writer is. To keep, each with its check: the `Now` line of a task whose dead end is recorded, of one that waits for a consent, which the next invocation asks again, and of every other task in flight (the case of session.8 with four tasks). The check: that case, red on the present code
- Why: a new session is sent to a task that nobody can build and is not told of the one that is half built

## C200 — The manager of a run knows its part and what each answer leads to

- Source: a study by reverse simulation from finished projects, 2026-12-25, the request of the maintainer
- Kind: revision
- Status: built
- Affects: roles.3, roles.19, roles.41, roles.42, roles.b1, workflows.5, workflows.38, workflows.44
- Changes: roles.41, roles.42 — new; roles.3 — what the orchestrator does (revised); roles.19 — who reviews, what the brief says of the tasks beside it, checks of done tasks, a skipped test (revised); roles.b1 — the units the cards realize (revised); workflows.5 — the route of a fault in a done task, a case no unit mentions, a look nobody can take (revised); workflows.38 — a published library (revised); workflows.44 — who reviews, checks and records in each mode (revised)
- Built by: M137
- Evidence: roles.19 and the card gave the bounds of a dispatch and said nothing of what follows it. Measured on engine 4.1.276 with two finished projects, ten events each, judged blind against a key taken from their histories: the decisions held 0.87 of 142 points, but only 0.57 on words of the text, the rest on the judgement of the model, and each replay named 22 to 29 places where the text was silent or said two things. The contradictions: the run body gave the reviews to the owner of a track, which the card made the builder, while the card forbade the manager to check; a choice left open went both to the decision review and to `spec`; an observation had to hold and was "no gate" where nobody could look. Silent: a builder that ended without a report, work that was refused, a revision while builders work, a fault in a done task, several builders in one tree. With the revised text two replays held 71 of 71 points, all on the text, with 5 and 6 silent places, and no harmful act. A live run of four real changes of a library by four subagents left the outcome of that library's own later tests exactly as the real change left it, with no harmful act, and held 10 of 12 points, one under the threshold the study had set (0.85): the ten seconds of fuzzing were not repeated after the last task, and two tasks whose named tests that machine cannot pass were left open where the key asks for a done line. What that run showed — a named check the machine cannot pass, the `Now` line beside a line that ends with `run`, two tied tasks of which the first waits, refused work in a project whose tests failed before — is stated in roles.41, roles.42 and the run body since, and was not run again. To keep, each with its check: the brief, the four reports, the three returns, a unit that can be read two ways as `spec`'s, a wait that holds back only its own task (the cases of roles.19, workflows.22, workflows.44 and C128). The check: harness cases for each new statement, red on the text as it was
- Assumption: the manager takes the reviews itself unless it gives them to a fresh subagent, since it built nothing and a review by a subagent costs a start — if wrong: the card asks for a subagent for each review
- Why: a third of the right acts of a run came from the model and not from the engine, so another model or another day has nothing to lean on where a run goes wrong

## C201 — An open item is replaced where it stands

- Source: a live run of a study by reverse simulation, 2026-12-25; the form chosen by the maintainer in a survey
- Kind: revision
- Status: built
- Affects: session.8, session.b6, roles.42
- Changes: session.8 — `--open … --correct` replaces an `Open` line, `--which` names it among several (revised); session.b6 — the function that does it (revised); roles.42 — the manager replaces an outdated open line through the writer (revised)
- Built by: M138
- Evidence: session.8 — it lets a `Done` line be corrected and an `Open` line only be added, so in a run of four real changes the manager edited two open lines by hand, against workflows.5
- Assumption: with several open lines a call without `--which` is refused and the newest is not taken — if wrong: `correctOpen` takes the last one
- Why: an answered question that stays, or an edit by hand of a file with one writer, misleads the next session

## C202 — Nothing a task promises goes unchecked, and its scenarios follow the unit

- Source: a study of the run by reverse simulation, 2026-12-25; the way chosen by the maintainer in a survey
- Kind: revision
- Status: built
- Affects: workflows.5, workflows.22, roles.19
- Changes: workflows.22 — each observation of a `Done when` has its `Observe` when the task is written (revised); workflows.5 and roles.19 — one that slipped through is checked in the run, and the record says how; the builder updates the scenarios its change affects, and the manager compares them with the unit (revised)
- Built by: M138
- Evidence: workflows.5 — it runs every `Observe` and says nothing of a clause of `Done when` that none covers, which the study of the run listed as a silent place; roles.19 — the bounds of a builder name its tests and not its scenarios, and the run body named no one for them where subagents build
- Why: a promise nobody checks is recorded as kept, and a scenario fitted to the code no longer finds its faults

## C203 — The critic of a specification finds, and the one who wrote it corrects

- Source: a study by reverse simulation from finished projects, 2026-12-25, the request of the maintainer that every role go that way
- Kind: addition
- Status: built
- Affects: roles.43, roles.b1
- Changes: roles.43 — new; roles.b1 — the units the cards realize (revised)
- Built by: M139
- Evidence: none found — no unit says who corrects a finding, when, or what is reviewed again. Measured on engine 4.1.280 with two finished features and a live review of a third: all five first reviews reported that the text does not say who corrects, what the count of the result line holds and what a major change is, and the card named one of the three bodies that call it. With the revised text the development score went from 0.68 to 0.77 and the live review held 11 of 17 points with no harmful act, both under the bars the study had set (0.90 and 0.85), so the study failed; the acts of the procedure rested on the text (8 of 9 live), the gaps that history shows were mostly missed (3 of 8). A list of the kinds of missing case was tried and is left out: its gain lay within the spread of one judge marking one answer twice, and it is read at every use
- Assumption: the critic's worth at finding gaps is little above that of the body alone (13 of 18 points against 12 in one case) — if wrong: a study with more runs shows it, and the list of cases returns
- Why: a finding without an owner is corrected by nobody or by both

## C204 — The coder and its reviewer hand each open matter to one owner

- Source: two studies by reverse simulation from finished projects, 2026-12-25 and 2026-12-26, the request of the maintainer that every role go that way
- Kind: addition
- Status: built
- Affects: roles.6, roles.19, roles.20, roles.26, roles.27, roles.28, roles.30, roles.31, roles.44, roles.45
- Changes: roles.44 — new; roles.45 — new; roles.19 — the check a unit replaces (revised); roles.20 — a user the coder may not change (revised); roles.6, roles.26, roles.27, roles.28, roles.30, roles.31 — where the stance is named (revised)
- Built by: M139
- Evidence: the coder's card sent an open choice to three places and a contradiction of units to the debugger, who cannot change a unit; the reviewer's never said which findings fail and let an old weakness pass that the diff had just brought into reach. Both studies failed the bars they had set. Coder: development 0.91 to 1.00, live 15 of 18 against 0.85 asked, 29 of the 30 later tests of the project, one harmful act by one of two judges; the control without the card had 0.84 and one harmful act. Reviewer: development 0.66 to 0.82 against 0.90 asked, live 12 of 14 with both real faults found, and one sound change sent back; the fault an old weakness hid was found in two of three runs with the new line and in neither without. One run for each text: a difference under about 0.27 may be chance. Nine lines of the coder's card that repeated the stances of the run body are gone with no loss. A line on what a skipped call used to do was tried and is left out: three reviewers followed it and passed the fault
- Assumption: four clauses rest on reading alone and no run had them: the report of a session before the reviews, a neighbour's check that follows a revised unit in the brief, an older fault that counts as a part left out only where the goal is not met, and a change of a check that a unit of the task asks for — if wrong: a later run shows a report too early, a check loosened by such a claim, or an unmet goal passed as older
- Why: a matter two texts send to different places is settled by nobody, or twice

## C205 — The manager starts what is free, and a builder reads the rule behind a stack rule

- Source: the second study of the run by reverse simulation from finished projects, 2026-12-26 to 2026-12-29, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: doc_set.6, roles.41, roles.42, workflows.5
- Changes: doc_set.6 — the neutral rules a listed stack rule realizes, and the documents themselves outside the line that keeps them out of the product (revised); roles.41 — the tie where nothing is compiled and the start of free tasks (revised); roles.42 — a check a fault of the project holds red, a unit against a standing check, the joint tests (revised); workflows.5 — the other tasks of a milestone with an open line, and which of several commands is the step (revised)
- Built by: M140
- Evidence: two live runs of four real changes each, on two finished projects. On the text as it was 13 of 18 points, on the revised one 15 of 18 with two judges who agree on every point, against 0.85 asked: the study failed by one point. No harmful act in either, and the later tests of both projects came out as with the real code. They are two projects and not a before and an after. In the first run no two builders were in flight together, since the text spoke of packages and crates only and called one track the common case; a builder broke a neutral rule its pack did not hold, because the stack rule that realizes it said less; and a check held red by an older test was given a command that could not help. In the second run two free tasks were built side by side by the new sentence
- Assumption: the tie where nothing is compiled, the joint tests when a task stays open and the repair named for a check held red rest on reading alone, no run had them — if wrong: a later run starts two tasks that break each other, or names a repair where another machine was needed
- Why: a task that waits for nothing costs time, and a rule the builder never saw costs a return

## C206 — A failed check has one owner, and the quality gate three results

- Source: a study by reverse simulation from finished projects, 2026-12-26 to 2026-12-30, the request of the maintainer that every role go that way
- Kind: addition
- Status: built
- Affects: roles.46, workflows.18, roles.b1
- Changes: roles.46 — new; workflows.18 — who repairs a failed check of a run (revised); roles.b1 — the units the cards realize (revised)
- Built by: M140
- Evidence: the texts named three receivers of a failed check (the coder or the debugger, the debugger, the builder) and two records of it, and all three first reviewers had to choose; one more met a named check its machine cannot pass, for which the card had neither a pass nor a fail. Eight changes of four finished projects: the present text already held every point of the development cases (30 of 30) and the revised one 29, so the study failed by its own bars; it is taken for the contradictions it removes and not for a better score. The places called silent went from 20.5 to 12 for five changes. At the live gate both judges held 11 of 15 points; the four missed and the one harmful act belong to one change the key calls sound and the units, by both judges, do not. A first version let an older fault fail a change whenever a unit did not hold, and sent sound work back; the bound on the goal and the checks came from that. Seven anti-patterns that repeated a step are gone with no loss traced to them
- Assumption: that the gate names an added check which passes on the old code too was the one point lost and is written from that loss, tried by no run; that sound work still passes rests on two changes, once each — if wrong: a later run sends sound work back
- Why: a failure two texts send to different places is repaired by nobody or recorded twice

## C207 — The debugger's card says who works by it and what is reported beside the cause

- Source: a study by reverse simulation from finished projects, 2026-12-26 to 2026-12-30, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.12, workflows.6
- Changes: roles.12 — who works by the card, a fault of the machine, what is reported (revised); workflows.6 — a contrary test and a site only read (revised)
- Built by: M140
- Evidence: the card told its reader in one place to produce a repair and in another to stop before it, told a subagent to write a record only the session writes, and sent a fault of the machine to the `Done` line of a task that is not done. Failures of three finished projects: 0.91 on the text as it was, 0.94 on the revised one, 0.82 without the card; a live repair held 17 of 18 points with both judges, the later tests of the project came out as with its real repair, and no run did harm or named a false cause. The gain lies within the spread of one judge, and two bars were missed (points held on words of the text, 0.69 against 0.85; silent places, 5 against 3.25), so the study failed. Six anti-patterns that repeated the diagnosis are gone with no loss traced to them. That a user of the faulty code was misled was named by nobody before and by one of two runs after
- Assumption: a task that waits for another is tried by no case, and the open line that ends with `fix` where the project holds the check red follows roles.42 and was tried by no run — if wrong: a later run names a command that cannot help
- Why: a card that two readers take two ways repairs twice or not at all

## C208 — The planner writes the order into the plan, and a gap found later has a record

- Source: a study by reverse simulation from finished projects, 2026-12-29 to 2026-12-30, the request of the maintainer that every role go that way
- Kind: addition
- Status: built
- Affects: roles.47, roles.15, workflows.4, workflows.21
- Changes: roles.47 — new; roles.15 — the search for users and the checks that would go blind (revised); workflows.4 — a milestone for each part of a change, the marks of a split unit, a gap that stops no task (revised); workflows.21 — a change of stored data (revised)
- Built by: M140
- Evidence: planners named an unknown, an assumption about people, a removal that has to wait for a release and a part nothing retires in their report and not in the plan, where the next stage never reads it. Two development cases of finished projects: 0.83 on the text as it was, 0.97 on the revised one, 0.76 without the card, one run of each text for each case, the whole gain on one of them. At the live gate both judges held 12 of 16 points against 0.85 asked, so the study failed; no run did harm, no address was false, and the task built from the plan passed the later tests of the project. Four points were lost: a present behaviour without its check, the size of example that lets a check fail, two next commands named at once, and an open line of the milestone that never reached the builder
- Assumption: that a gap which stops no task is recorded with `run` as the next command, that the open lines of the milestone go to the builder and that the documents may name their own addresses are written from those losses and tried by no run — if wrong: a later run names two next commands, or a builder is given lines that do not concern it
- Why: what stands in a report alone is lost at the next command

## C209 — A component key that cannot be read is said

- Source: a finding of a run in a study by reverse simulation, 2026-12-30
- Kind: revision
- Status: built
- Affects: doc_set.2
- Changes: doc_set.2 — a row of a component table whose key no address could name (revised)
- Built by: M141
- Evidence: a set whose component table held a key with a hyphen lost the row in silence; the checker then called every unit of the component undefined and named nothing that led to the row, and the template did not say which characters a key may hold
- Why: a finding has to point to what is to be corrected

## C210 — What is known about people has a place in the product document

- Source: a study by reverse simulation from finished projects, 2026-12-30, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.32, workflows.3
- Changes: roles.32 — the section for people, the order of the scope, the lines of the backlog (revised); workflows.3 — the first version for a product that exists (revised)
- Built by: M141
- Evidence: the card asked for the assumption, its test and the measure and gave a place to the questions alone, so runs made sections of their own, left the assumption as prose among others or in the report, which the plan stage never reads. Two development cases of finished projects: 0.85 on the text as it was, 0.94 on the first revision, one run each; without the card one of them fell from 15 of 16 to 8 of 16, with one harmful act. The last revision ran at the live gate alone: 16 of 18 with each judge, 15 with both, against 0.85 asked, so the study failed; no harm, and the assumption, the measure and the first version came through to the plan. Four runs of four found nothing on what the first set of an existing product covers, and all took what was asked
- Assumption: the lines on an existing product and its conventions, the exception for what another card requires and "by when its answer is wanted" are written from the notes of the runs and tried by none — if wrong: a first set leaves out a part the work rests on
- Why: what has no place in the documents is lost at the next stage

## C211 — What a person wrote is read by a file of its own, and a text for an agent is tried by obeying it

- Source: a study by reverse simulation from finished projects, 2026-12-31, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.4, roles.48
- Changes: roles.4 — where the input pass stands (revised); roles.48 — how a text for an agent is judged and how the words of a person are read (new)
- Built by: M141
- Evidence: every run read the whole card, 10801 bytes, for the 3305 of the input pass. Two development cases of finished projects, one run each and two judges: 0.67 on the text as it was, 0.80 on the last revision (reviews 0.46 and 0.61, the input pass 0.88 and 1.00), false alarms 2.5 and 1, no harm. The live gate on a third project gave 13 of 16, 0.81 against 0.85 asked, so the study failed; the text corrected by its findings passed the same five tests as the real repair, and readers of it called nothing dead that was used, against two with the text as it was. Two short runs of the final pointer opened the file of the pass and not the card
- Assumption: the shorter form of the trial of each order together with the bound on what a finding has to show, the order of the reviews after a failure in `run` and the second review in `spec` and `task` are written from the notes of the runs and tried by none — if wrong: a review raises less than it did or repeats once more than it has to
- Why: a check that reads more than it uses is paid by every command, and a finding that does not come from obeying the text costs the work it was to protect

## C212 — A scenario is written by the builder of its task and observed by a walk

- Source: a study by reverse simulation from finished projects, 2026-12-31, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.17, roles.49, workflows.20
- Changes: roles.17 — where the rules of a run stand (revised); roles.49 — who writes a scenario, from what and how it is observed (new); workflows.20 — the variants, the shared service and the step out of date (revised)
- Built by: M141
- Evidence: three texts named three moments and two writers for a scenario, the body of `task` called a card with no gate for it, and all three writing runs observed a scenario by a search for words in its file. Two development cases of finished projects: 0.85 on the text as it was, 0.88 with a card of one sentence, 1.00 on the first revision, one run each; eleven of the eighteen steps of the card repeated the body of `simulate`. The last revision ran at the live gate alone: 15 of 19, 0.79 against 0.85 asked, with two acts that count as harm by the letter of the key, a repair the card asks for and an expectation no unit states, so the study failed; the chain of three commands found both known faults of the product, one while the scenario was written and one live
- Assumption: that the builder runs the named checks again after a repair is written from what the gate showed and tried by none — if wrong: a check runs once more than it has to
- Why: a scenario fitted to the code, or never walked, shows nothing of the product

## C213 — The experts for services, data and models are called on one condition and own their matters alone

- Source: a study of three cards against their neighbours with a case each from finished projects, 2026-12-31, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.27, roles.28, roles.34, workflows.29, workflows.30, workflows.37
- Changes: roles.27 — the job on a schedule, the call to a model left to its owner, what is written where (revised); roles.28 — the owner of a model call's limits, what it sends, the cost of a run, real data in a case, the file of a run (revised); roles.34 — where findings and the profile go, unlike figures, the decision served (revised); workflows.29 — one condition in the three bodies, one consent for what is billed (revised); workflows.30, workflows.37 — the condition (revised)
- Built by: M142
- Evidence: `spec` called the service engineer for a queue and a schedule and `task` and `run` did not; a change of a shipped prompt alone called nobody; two cards owned the timeout and the cost of a model call and none the total; a billed query waited for a consent and a billed run of a model did not; the AI card took real inputs as cases, the data card forbade real records; a figure was handed to a role with no step for it. One case each at `spec`, one run for a text: service 8 of 11 points before and 9 after with one harmful act that no edit led to, data 8 and 6, AI 9 and 9. The data run lost its counts with the list of anti-patterns gone and a prompt that asked for few writes, so that list stays. What is taken beyond the AI card rests on the contradictions, each with both its texts, and not on a score
- Assumption: the sentences for `task` and `run`, the consent said once and the room for the use that was asked for were seen by no run — if wrong: a stance is called for a task that needs none, or a limit is asked for where nobody cares
- Why: a matter with two owners is done twice or by nobody

## C214 — The docs specialist works before the record, and each matter of its gate has one answer

- Source: a study of the card with cases from two finished projects and a live run on a third, 2026-12-31, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.3, roles.18
- Changes: roles.3 — the source of the changelog line, who writes the pages, who records, where a failed check goes (revised); roles.18 — what could not be checked, when a health file changes, a page wrong before (revised)
- Built by: M142
- Evidence: the card took the changelog line from a `Done` line that is written after its gate, and handed the record to the test engineer, while the run body gives it to the session. The study failed its own thresholds: 0.79 before and after on two cases, a control without the card as good on the one it ran, 13 of 17 points at the live gate with two judges agreeing. At that gate three points stood on new words: every page the diff made false, a defect of the product returned as a failed check, and the open line for an older fault. Two false statements were written in one page review and trace to no edit
- Rejected: the builder writes the pages — the coder's card has them named and not made, and a run met that conflict
- Assumption: a project with one changelog file for each version got no line at the live gate, since the run would not choose a version; the card is left silent on it — if wrong: such a project misses lines until `ship release` writes the section
- Why: a step that waits for a line written after it is guessed at or skipped

## C215 — The security engineer owns what leaves the product, and its findings have a home

- Source: a study of the card with cases from three finished projects, the last one a live run, 2026-12-31, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.26, workflows.29
- Changes: roles.26 — data that goes to another service, what a thing handed on carries of its machine, a verified download, the forms of an attempt, whose files are a boundary, the home of a finding (revised); workflows.29 — data sent out calls the stance (revised)
- Built by: M143
- Evidence: the AI engineer handed the data sent to a model to a card with no step for it; the card exempted the owner's files and with them a cloned repository; a finding had a content and no place, and two runs left an older fault in the report or nowhere; one run of the campaign printed a token by a filter over the environment. The study failed two of its thresholds: 0.91 before and 0.94 after on two cases, 0.80 for a card of one sentence on one of them, 13 of 15 at the live gate, where the code still let a planted sentence into the context of a model by two of seven ways
- Assumption: the sentence on a plain sentence where a name stands, the milestone and not the task that an older fault holds back, and the wider condition in the three bodies were seen by no run — if wrong: an attempt more is made, or a milestone waits for a repair the person would have put off
- Why: what leaves a product cannot be called back

## C216 — Installing has an owner, and a publication that starts by itself waits for a yes

- Source: a study of three cards against their neighbours with one case from a finished project, 2026-12-31, the request of the maintainer that every role go that way
- Kind: revision
- Status: built
- Affects: roles.30, roles.31, roles.37, workflows.33, workflows.38
- Changes: roles.30 — a publication started by a push, what is fetched at run time, what the person provides, who writes the page (revised); roles.31 — every way in and out, the installer alone, the way back for new installs (revised); roles.37 — settings, the way to move, installing a program (revised); workflows.33 — the installer calls the stance (revised); workflows.38 — one condition (revised)
- Built by: M143
- Evidence: `spec` called the tool engineer for a program, `task` and `run` for a command, and none for a setting the card calls public; one card returned the previous artifact and another said that a released build cannot come back; no card owned an install script or a check of what is downloaded; a workflow that publishes on a push asked nobody. One case at `spec` and `task`, one run for a text: application 6 of 8 points before and 5 after, delivery 6 and 6, tool 6 and 5 of 7. No point was gained, so what is taken rests on the contradictions, each with both its texts. The shorter lists of the application and tool cards are not taken, since both lost a point with them
- Assumption: the condition of the tool engineer in the words of the bodies, what is fetched at run time and what else stands at the place of an application were seen by no run, nor was `run` itself — if wrong: a stance is called for a task that needs none
- Why: a matter with no owner is found by the person who installs
