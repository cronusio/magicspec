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
