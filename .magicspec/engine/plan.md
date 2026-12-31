# Plan

## M1 — A project set up on the engine

- Priority: must
- Works after it: a project is set up on the engine and taken out again: `init` creates the state folder and its first workspace from the forms, writes the always-on rule and the skill link for a host, and a second run changes nothing; findings and feedback notes are recorded
- Observed by: in an empty temporary folder, `init` for one host creates the state folder, the first workspace and the projections and a second run creates nothing (bootstrap, templates, constitution); the runner refuses an unknown subcommand and answers help before any effect (kernel); a recorded finding and a feedback note appear in their stores (diagnostics)
- Needs: —
- Closes: kernel, templates, constitution, diagnostics, bootstrap

## M2 — Integrity and the document set checked

- Priority: must
- Works after it: an installed engine is verified against its manifest, a workspace passes its pre-flight, and a document set is checked without a model
- Observed by: the integrity check passes on the unchanged engine and the pre-flight passes on a fresh project (integrity); the checker reports no finding on the clean fixture set and its findings on the faulty ones (doc_set)
- Needs: M1
- Closes: doc_set, integrity

## M3 — Sessions that resume and finalize

- Priority: must
- Works after it: a mutating command leaves a resumable record, finalization raises the project version, writes the changelog and the live memory and prints one next step
- Observed by: the harness modules of session and finalizer pass
- Needs: M1, M2
- Closes: session, finalizer

## M4 — Audit, index and graph

- Priority: must
- Works after it: a project is measured against its specifications, its records are searchable by section, and the specification graph and its wiki are built
- Observed by: the harness modules of audit and memory_index pass; on a fresh project the graph builds and the wiki is written (graph)
- Needs: M1, M2
- Closes: audit, memory_index, graph

## M5 — Sync and migration

- Priority: must
- Works after it: derived state is brought back in line with its sources, projects move from the earlier layout and workspaces to the document set, and every subcommand keeps the command-line contract
- Observed by: the harness modules of sync and migration pass, and the command-line contract modules of `kernel` pass for every subcommand
- Needs: M1, M2, M3, M4
- Extends: kernel — the command table for every subcommand and the contract pinned by the harness
- Closes: sync, migration

## M6 — The command surface

- Priority: must
- Works after it: the person types `/magicspec <command>` and the router hands it to its body, which runs its stage with its review lenses
- Observed by: the shipped-text modules of workflows and router pass, and the role registry of the pre-flight reports no missing, dormant or dangling card (roles)
- Needs: M1, M2, M3, M4, M5
- Closes: roles, workflows, router

## M7 — The repository that maintains the engine

- Priority: should
- Works after it: the engine's version event regenerates its manifest, the repository syncs, releases and checks its links, continuous integration runs the checks, and the community files are in place
- Observed by: the harness modules of maintenance, dev_skill, ci and community pass
- Needs: M1, M2, M5
- Integrates: integrity+maintenance
- Closes: maintenance, dev_skill, ci, community

## M8 — A bare goal follows the remaining chain

- Priority: should
- Works after it: `/magicspec goal` with every milestone done and work left in the chain asks one question about the stage to end at and runs the chain to it
- Observed by: the shipped-text module of workflows passes with the pins of the chain
- Needs: M6
- Revises: workflows — a bare goal on a finished set follows the chain of remaining work (C1)

## M9 — The manifest in byte order

- Priority: should
- Works after it: the manifest of the engine folder lists its paths in the byte order of their UTF-8 form, whatever the locale
- Observed by: the harness module of manifest passes with the case of the order
- Needs: M7
- Revises: maintenance — the manifest is ordered by bytes (C2)

## M10 — The registry row of a document set

- Priority: should
- Works after it: `/magicspec sync` writes into the global registry row of a document set the number of its component files
- Observed by: the harness module of sync passes with the case of the row
- Needs: M5
- Revises: sync — the row of a document set is counted (C3)

## M11 — A 4.0 project carries no 3.x root files

- Priority: should
- Works after it: a new project is set up with only the registry of workspaces and a first workspace in the document set format, the engine snapshot is kept in the registry of workspaces, and a project whose workspaces are all in the format moves its leftover 3.x files under the archive of its state folder
- Observed by: in an empty temporary folder, `init` for one host leaves in the state folder only the registry of workspaces, with the first workspace in the format, and that workspace's live state, and on that project the pre-flight, `status`, `sync` and the graph report no missing registry or constitution (bootstrap, templates, sync); `migrate --to 4` on this repository plans the move of its global registry, constitution, context file and earlier task archives, and after its apply the state folder holds only the registry of workspaces with the engine snapshot, the project version, the caches, the graph, `archives/3x/` and the workspace folder (migration, integrity); the drift line of the always-on rules and the analysis read and write the snapshot in the registry of workspaces (constitution, workflows), and the repository sync writes it there (maintenance)
- Needs: M6, M7
- Revises: bootstrap — `init` and `create-workspace` write a workspace in the format and no 3.x root file (C4); templates — the 3.x forms serve only workspaces on that layout (C4); constitution — the snapshot is read from the registry of workspaces (C4); workflows — `analyze` writes the snapshot there (C4); integrity — the version event writes it there in this repository, and the pre-flight of a project in the format requires no global registry or constitution (C4, bootstrap.1); sync — no global registry is created (C4); migration — the move archives the 3.x root files and carries the snapshot over (C4); maintenance — the snapshot writer targets the registry of workspaces (C4)

## M12 — Finalization counts the work on a document set

- Priority: must
- Works after it: a mutating command on a workspace in the document set format raises the project version and writes its changelog entry when it changed the documents of the set
- Observed by: on this repository, after an edit of `changes.md` of the engine workspace, finalization of a `spec` run reports a significant change and raises the project version, and a run that changed only a file outside its patterns still reports the skip naming them (finalizer)
- Needs: M3
- Revises: finalizer — each mutating workflow has its patterns for the documents of a set (C6)

## M13 — The command surface covers the lifecycle

- Priority: should
- Works after it: the person reaches review, measurement, delivery, documentation and session limits through one command each; a request that names no command is offered the command the plan names for it; in the engine's repository the maintenance skill takes every engine defect
- Observed by: the router's table lists every command with its body, `audit` and `graph` as aliases, and the two routers measure at most 16200 characters and 25 commands; a request to change built behaviour that no planned task holds is offered `goal` first, and with a planned task that holds it `run` (router); `review`, `measure`, `ship`, `docs` and `guard` each run their body, which writes only its own records, and the shipped-text modules and the cognitive suite pass (workflows); the containment section states its one exception (constitution); the maintenance skill states the precedence of the engine's repository and its `fix` takes a lint finding (dev_skill); finalization of a `review`, `measure`, `ship` or `docs` run that changed its records is significant (finalizer)
- Needs: M6, M7, M12
- Extends: finalizer — the patterns of the new mutating workflows (C5)
- Revises: router — five commands, the graph alias, the not-for cells and the reading against the plan (C5); workflows — the five new bodies and the revised spec, plan, run, fix, simulate, goal, resume, analyze, rule, status and help (C5); constitution — the containment exception (C5); dev_skill — the precedence of the engine's repository and the inputs and port of `fix` (C5)

## M14 — The next step follows the Open lines

- Priority: must
- Works after it: on a document set an `- Open:` line that ends with a command becomes the next step in place of repeating an observation recorded as not holding, finalization of that command moves the line on to the stage that follows, and recording a milestone as built removes its Open lines
- Observed by: on a set whose one milestone has its task done and whose live state holds `- Open: M1 — {blocker}; /magicspec migrate --to 4 docs`, the next step names that command and not the observation of M1, a task with an Open line ending with a command is not ready, and an Open line naming no command leaves the step as it was; after finalization of `plan` an Open line ending with `/magicspec plan docs` ends with `/magicspec task docs`, the rest of the line kept; the harness module of the finalizer passes with these cases (finalizer); after `mark-built M1` the Open lines of M1 and of its tasks are gone and a second run changes no byte, and the harness module of the document set passes with that case (doc_set); the plan body's section for the document set names the Open line of a revised milestone and the task body's selects that milestone, the run body's states that an Open line ends with the command that resolves it, and the migrate body's apply step names the Open line it answers, with the shipped-text modules passing (workflows); the form of the live state shows an Open line with its address and its command (templates)
- Needs: M6
- Revises: finalizer — an Open line ending with a command is the next step, and finalization of that command moves it to the following stage (C7); doc_set — `mark-built` removes the Open lines of the milestone and of its tasks (C7); workflows — `plan`, `task`, `run` and `migrate` write and answer Open lines that end with the resolving command (C7); templates — the live state form shows an Open line (C7)

## M15 — The workspaces block from the registry of workspaces

- Priority: should
- Works after it: the repository sync writes the workspaces block of the contribution guide from the registry of workspaces, one row per registered workspace with its description and no path into the state folder, whether or not a global registry exists
- Observed by: in a temporary copy holding only the registry of workspaces with one workspace and the contribution guide, the documentation sync exits 0 and writes between the workspaces markers a `| Workspace | Description |` table with that workspace and its description, no placeholder and no link; on this repository after the sync the block lists `engine` with its description; the harness module of the community files passes with that case (maintenance)
- Needs: M7
- Revises: maintenance — the documentation sync reads the registry of workspaces for the guide's workspaces block (C8)

## M16 — The repository steward and the tracker's housekeeping

- Priority: should
- Works after it: the maintainer runs `/magicspec-dev steward` to triage, answer, review and merge, keep the board and see the release readiness; a release tags only a commit whose checks passed and publishes its changelog section; the reminders, the branch cleanup, the readiness and the dependency updates run without an agent
- Observed by: the harness module of the steward passes, running the scripts against fixture repositories with a stub of the hosting service's client — the readiness with the engine version and one section per maintained line, the refusals of a message without disclosure or marker or with a credential, of a locked path, of a lock-file package with a foreign integrity and of an engine change with a stale manifest, the ecosystem reported as used and available —, and its negative controls are caught (steward); the release cases pass — the tag check refuses a tag other than the engine version and a changelog without its section, the notes script prints one section — and the release without `--yes` changes nothing (maintenance); the release job runs the tag check and takes its notes from the notes script, and the housekeeping definitions parse and name their script or label (ci); no feature request form is left and the pull request template holds its sections and the AI notice (community); the maintenance skill's table and workflow folder name the same seven commands (dev_skill)
- Needs: M6, M7
- Extends: ci — the housekeeping of the tracker (C9)
- Revises: maintenance — the release waits for the test run and checks its tag (C9); ci — the release job checks the tag and publishes the changelog section (C9); community — the duplicate feature form withdrawn and the pull request template stated (C9); dev_skill — the seventh command (C9); router — the two routers bounded at 26 commands (C9)
- Closes: steward

## M17 — The state folder says what it is

- Priority: should
- Works after it: a person who obtains a project's files finds in its state folder a readme that says what the folder is, which engine keeps it, what the records are for, and where to get and how to install that engine; `init` writes it, `sync` brings it to a project set up by an earlier engine and keeps it in step with the installed one, the move from the earlier layout writes it, and a readme of the project's own is left as it is
- Observed by: in an empty temporary folder, `init` for one host writes the readme into the state folder beside the registry of workspaces and the first workspace, with the marker and the repository address of the engine folder, and a second run changes no byte; a readme without the marker is left byte-identical and reported, a marked one with another text is rewritten to the form's, one that differs only by a carriage return before each line feed is left byte-identical, and with the address taken out of the engine folder no readme is written and one finding is recorded; after `remove` the readme is still there (bootstrap); filling the form's one placeholder leaves no placeholder and one marker (templates); on a project without the readme, `sync --dry-run` lists it and changes no byte, `sync` writes it and a second `sync` writes nothing, and a readme without the marker is byte-identical and absent from the report (sync); the dry run of the move from the earlier layout lists the readme and its apply writes it into the renamed state folder, and the move of a workspace to the document set leaves it byte-identical (migration); the harness modules of these components pass with these cases, the case that pinned the contents of a fresh state folder listing the readme too
- Needs: M5
- Extends: bootstrap — `init` writes the readme of the state folder (C10); templates — the form of the readme (C10); sync — the readme in the projections area (C10)
- Revises: bootstrap — the state folder `init` creates holds the readme too (C10); migration — the move from the earlier layout writes the readme and names it in its plan, and the move to the document set leaves it in place (C10)

## M18 — A game developer for products that are games

- Priority: should
- Works after it: on a product that is a game, the spec, task and run bodies call the game developer: a mechanic is specified as a hypothesis with its parameter ranges and its feel in measures, each mechanic is first built in a scene of its own from data, and what only a person can judge is left waiting for a playtest
- Observed by: the shipped-text modules pass with the pins of the game developer's card — the pillars and anti-pillars, the hypothesis with what shows it, the ranges, the feel targets as measures, the order of mechanics, menus and the on-screen display handed to the interface designer, the engine version read from the project, the scene per mechanic with its parameters in data, the seeded rules, the scripted players of a game with discrete rules, feel never recorded as passed, the stop after three tuning rounds, the asset record and the slice's goal, win, loss and restart — and the role registry of the pre-flight reports no missing, dormant or dangling card (roles); the spec body activates the card at its game design gate, the task body at its game task gate and the run body at its game implementation gate, and the coder's card names the stance (workflows); the user guide's specification page describes the game design of a specification (community)
- Needs: M6, M7
- Extends: roles — the game developer's card (C11); workflows — the game gates of spec, task and run and the coder's stance for game work (C11); community — the specification page names the game design (C11)

## M19 — The end user judges the experience

- Priority: should
- Works after it: after the live steps of a simulation run, the end user walks the same journeys as an application's user or as a player and records a verdict with its deciding moment and proposals that name a specification, labelled as the agent's judgement; a card whose lenses never meet keeps them in a folder the pre-flight checks
- Observed by: the shipped-text modules pass with the pins of the end user's entry file, its table of fragments and its two fragments — what it knows when it judges, each lens's criteria and verdicts, the proposal that names a specification, the label of the agent's judgement, a traced journey that gives only counts — and the game developer's card hands a built mechanic to it (roles); the simulate body runs the experience pass after a run's live steps and names the amendment of the largest proposal as the next step of a run with no failed step (workflows); the scenario form shows an experience line in its last run (templates); the pre-flight reports `ROLE_FRAGMENT_MISSING` on a fixture whose card folder lacks a named fragment and `ROLE_FRAGMENT_UNLISTED` on one holding an unnamed file, and neither on this repository (integrity); the user guide's simulation page describes the experience pass (community)
- Needs: M18
- Extends: roles — the end user's card in a folder of fragments, and the rule for a card's folder (C12); workflows — the experience pass of simulate (C12); templates — the experience line of a scenario's last run (C12); integrity — the pre-flight checks the fragments of a card (C12); community — the simulation page names the experience pass (C12)

## M20 — A report about the engine reads as its issue, and the person can ask for one

- Priority: should
- Works after it: a report about the engine reaches the person as the issue it would become — the title, then the body in the sections of the issue form — whether the agent met an engine bug or the person asked to report a problem or send a wish; the person's request is drafted at once and offered in the same turn, marked as theirs
- Observed by: `feedback note --from=person` followed by `feedback draft` prints a report that says the person asked for it, and `--from` with another value is rejected naming the two (diagnostics); the bug-reporting rule's template holds the title and the section headings in the order of the draft's sections, equal to the labels of the issue form, and the rule states the request path with the `draft` and `off` channels (diagnostics); the constitution's bug-reporting section names the person's request and stays under its byte bound (constitution); the router reads a report or a wish about the engine itself as the bug-reporting rule's, within the bound of the two routers (router); the contribution guide says the agent drafts such a report on request (community)
- Needs: M1, M6
- Extends: diagnostics — the request path and the origin of a note (C13)
- Revises: diagnostics — the template of the emitted report (C13); router — the reading of a report or a wish about the engine (C13)

## M21 — The engine installs as a plugin

- Priority: should
- Works after it: Claude Code, Codex and Antigravity install the engine from the repository as a plugin that holds only the engine folder; in Claude Code each command is `/magicspec:<command>` and runs through the router; `init` in a plugin installation writes the rule and no link to the plugin's folder; Antigravity is a host of `init`
- Observed by: each marketplace lists one plugin, `magicspec`, with the source `./skills/magicspec`, every plugin manifest of the engine folder carries the engine version and names the folder as its skill, the maintenance tool run twice writes nothing the second time and the maintenance skill is marked internal (maintenance); the entries of `commands/` are exactly the commands of the router's table, each with its row's description and argument hint, each running the router with its own command, and the router's sentence on the colon spelling exempts an entry's form (router); `init --host=claude` with the engine in a plugin store writes the rule, no link, a `plugin` line and no ignore line for a link, and `--host=antigravity` writes the pointer block of `AGENTS.md` (bootstrap); the readme's installation section names the plugin route of each host (community)
- Needs: M1, M6, M7
- Extends: maintenance — the plugin channel (C14); router — the command entries of a plugin (C14)
- Revises: router — the colon spelling of an entry (C14); bootstrap — a plugin installation and the Antigravity host (C14)

## M22 — Text after `/magicspec` that names no command runs as a specification, a rule or both

- Priority: should
- Works after it: `/magicspec <text>` with no command runs `spec` for a statement of what the product should do, `rule` for a convention about the work, `spec` that hands the convention to `rule` first for text that holds both, and `fix` for a defect report, each with one decision line and its override; a misspelt command and a request for another command's act still open the help with that command offered first; `/magicspec spec` and `/magicspec rule` typed with their text keep their reading; in a plugin installation the same text is typed as `/magicspec <text>`, never as `/magicspec:magicspec`
- Observed by: the shipped-text modules pass with the pins of the router's dispatch — text that names no command read into `spec`, `rule`, both and `fix`, text read both ways being a specification, the acts that still open the help, a misspelt command being no word of the text's language — and with the pins of the constitution's command-intake sentence, the help body's entry for typed text and the rule body's entry, and the two routers measure at most 16200 characters (router); the spec body hands a convention the router's reading found to `rule` before it writes (workflows); no shipped text prints `/magicspec:magicspec`, the readme and the distribution page name `/magicspec <text>` in a plugin installation, and in Claude Code with the engine folder as a plugin directory `/magicspec {an idea}` loads the plugin's skill (router)
- Needs: M6, M21
- Revises: router — text that names no command runs as a specification, a rule or both, and a plugin installation types it as `/magicspec <text>` (C15); workflows — `spec` hands a convention the router's reading found to `rule` (C15)

## M23 — The state folder keeps the engine's folders apart from the workspaces, and a workspace name is always safe

- Priority: must
- Works after it: the folders the engine keeps at the root of the state folder — the graph and the archives of the earlier layout, besides the caches — begin with a full stop, so no workspace can share a name with one of them; a project on the earlier names is moved by `sync` with its baselines and its archives intact and a registered workspace of that name is left alone; the engine's version is 4.1.0; a workspace name that a file system reserves for a device is refused by every command that takes a name, and an unreadable registry ends a run with one line that names the remedy
- Observed by: `export-wiki` and `migrate --to 4 --apply` in a scratch project leave only dotted folders beside the workspaces at the root of the state folder; `sync` on a scratch project holding `graph/` and `archives/3x/` moves both, a second `sync` writes nothing, and a registered workspace named `graph` keeps its folder (sync); `create-workspace --name=con` and `--workspace=AUX` exit 1 and write nothing (bootstrap, kernel); a truncated `workspace.json` ends a command with one line that names the file (kernel)
- Needs: M1, M5
- Revises: kernel — the folders of the engine at the root of the state folder, the names of workspaces and the unreadable registry (C16, C17); graph — the folder of the graph, its wiki and its caches (C16); sync — the layout area (C16); migration — the root archive (C16); bootstrap — the refusals of a creation (C17)

## M24 — The writers keep their records whole and the checks speak in the terms of the project

- Priority: must
- Works after it: three finalizations at once raise the project version three times; `mark-built` refuses a milestone with a task not done; `release-changelog` refuses an empty, a repeated and a lower release; a diagnostic with a code that breaks the form is dropped and a long message is cut; the pre-flight of a document set reports the set's documents, no drift of a moved constitution, a reserved workspace name and an engine folder under its earlier name; the scans leave out the engine's copy; every subcommand answers `-h`
- Observed by: three `finalize` runs started together print three different versions (finalizer); `mark-built` on a fixture with a must task not done exits 1 and changes no byte (doc_set); `release-changelog` refuses its three cases with the changelog byte-identical (finalizer); `record-diagnostic --code lower-case` is dropped and a 20000-character message is stored as 500 (diagnostics); the structured pre-flight of a fresh project names `product.md` (integrity); a fixture with a committed engine copy gives a scan with none of its files (kernel); the help run of every subcommand answers `-h` (kernel)
- Needs: M23
- Revises: kernel — the guarded records, the short help and the scan floor (C18, C19); finalizer — the step of the version and the refusals of a release (C18); doc_set — the precondition of `mark-built` (C18); diagnostics — the form of a finding (C18); integrity — the pre-flight of a document set (C19)

## M25 — The run of the scenarios is repaired and the engine decides what it left to the person

- Priority: must
- Works after it: a first version written from an idea that names no stack holds a stack layer; `init` writes the ignore block; the picker runs an optional default; the checker reports an unrealized requirement and an extending task not after its creator; `mark-built` lists only the units its tasks build; a project without version control lists the task file it wrote; a simulation with findings names `fix`; a finished goal is not announced
- Observed by: the document-set cases of the new checks, of `mark-built` over an unbuilt change and of a dollar sequence pass (doc_set); the `init` case writes, keeps and leaves the block (bootstrap); the finalization cases of a simulation with findings and of a project without git pass (finalizer); the resume case of a met goal prints nothing (session); the shipped-text cases that pin the new sentences pass (workflows)
- Needs: M24, M6
- Revises: bootstrap — the ignore block and the work in flight (C20); doc_set — three checks and the map (C20); audit — the map rows of tests (C20); finalizer — the artifacts of a project without git, the bullet, the step (C20); session — a finished goal and the empty files option (C20); workflows — the stack layer, the run gate, the status, the picker (C20); router — the swapped letters (C20); constitution — the consent kinds (C20); diagnostics — the report in the chat has its binding (C20)

## M26 — An idea is specified and built without stopping

- Priority: must
- Works after it: text that says what the product should do runs `goal`; another command's act runs that command; a bare `goal` on a project with nothing written asks what to build; the picker recommends `goal` for a pipeline stage; the constitution restores the safety default and the relayed `HALT:` line within its budget
- Observed by: the shipped-text cases of the router's reading, the goal body, the help, the constitution and the rule template pass, and the two routers and the constitution stay within their budgets (router, workflows, constitution)
- Needs: M25
- Revises: router — the reading runs goal and another command's act (C21); workflows — goal on an empty project, the picker recommends goal (C21); constitution — the command intake and the safety default (C21)

## M27 — The builder reads the dead ends and a built repair is run again

- Priority: should
- Works after it: the builder of a task is given the Open lines that name it; the finalization names `simulate` once the repair of a failing scenario step is built
- Observed by: the document-set case of the next step after a built repair passes and the shipped-text case of the run body passes (workflows, finalizer)
- Needs: M26
- Revises: workflows — the builder reads the dead ends (C22); finalizer — the step after a built repair (C22)

## M28 — A stopped goal restarts its count and init leaves a 3.x workspace alone

- Priority: should
- Works after it: a goal stopped for no progress is continued from a count of zero; `init` over a workspace of the earlier layout writes nothing into it
- Observed by: the shipped-text case of the goal body passes and the `init` case over a 3.x workspace passes (bootstrap, workflows)
- Needs: M27
- Revises: bootstrap — init leaves an earlier layout alone (C23); workflows — a stopped goal restarts its count (C23)

## M29 — The map row lists a file once and two texts stop contradicting their entries

- Priority: should
- Works after it: a new map row names a file created by two tasks once; the first-time analysis of a workspace holding `next/` takes the reverse mode; a scenario run records the version of the product
- Observed by: the map-row case of `mark-built` passes and the shipped-text case of the analysis and the scenario run passes (doc_set, workflows)
- Needs: M2
- Revises: doc_set — one listing of a created file (C24)

## M30 — The engine snapshot has a writer and a pre-flight warning names its stage

- Priority: should
- Works after it: `record-engine-snapshot` sets the snapshot the audit records; a `DOC_SET` warning of the pre-flight names the stage that owns its finding
- Observed by: the case of the script passes and the pre-flight case passes (constitution, integrity)
- Needs: M2
- Revises: constitution — a writer of the snapshot (C25); integrity — the stage a warning names (C25)

## M31 — A workspace of the 3.x layout is stopped with the move

- Priority: should
- Works after it: a command on a 3.x workspace ends with one line naming `migrate --to 4`; the move, the help and the analysis of a workspace being moved run as before
- Observed by: the case of the resolver passes (bootstrap, workflows)
- Needs: M1, M6
- Revises: bootstrap — the choice stops on the 3.x layout (C26); workflows — a body ends there (C26)

## M32 — The engine works on the document set alone

- Priority: should
- Works after it: the workflow bodies, the subcommands, the forms, the constitution, the references and the user guides describe and read only the document set; a workspace of the 3.x layout is read only by the move and the analysis that writes its set; the cases of the 3.x layout are gone and the move keeps its own
- Observed by: the whole harness passes, a search of the engine folder for the 3.x files (`INDEX.md`, `PLAN.md`, `TASKS.md`, `STATE.md`, phase workbooks) finds them only in the move and its readers, and a fresh project runs spec, plan, task and run (kernel, templates, constitution, finalizer, session, integrity, audit, sync, workflows, doc_set, graph)
- Needs: M1, M2, M3, M4, M5, M6
- Revises: kernel — a workspace without the format is read only by the move, no phase reader (C27); templates — no form of the 3.x layout (C27); constitution — no phase archival (C27); finalizer — the step from the set alone, no phase archival (C27); session — the set's state and goal only (C27); integrity — no registry, ledger or constitution checks (C27); audit — component and task files, coverage and rationale from the map of a set (C27); graph — the document sets alone (C27); sync — no registry count (C27); workflows — each body describes the set alone (C27); doc_set — the not-a-set line names the move (C27)

## M33 — One file of settings

- Priority: should
- Works after it: `.magicspec/settings.json` holds every setting a person may change with its default, `init` writes it, `settings` shows what is in force and where it came from, the record of the command in flight can be switched off, and `sync` moves the settings an earlier registry held
- Observed by: the settings case passes and `init` in an empty folder writes the settings file (kernel, templates, bootstrap)
- Needs: M1
- Observed after: M32
- Extends: kernel — the settings file (C28)
- Revises: templates — the registry of workspaces holds no setting (C28); bootstrap — `init` writes the settings file (C28)

## M34 — The commands beside the next step

- Priority: should
- Works after it: finalization shows, set apart before the handoff line, up to three optional commands worthwhile at that moment with their reasons, and the settings file can switch the list off
- Observed by: the finalize case of a milestone recorded done with uncommitted work prints `ship commit` and `measure health` before the handoff line (finalizer)
- Needs: M3
- Observed after: M33
- Extends: finalizer — the commands beside the next step (C29)

## M35 — The plugin manifests leave the engine folder

- Priority: should
- Works after it: the engine folder holds no host plugin folder; a release publishes a distribution branch with the engine's files and the manifests at its root, and the marketplaces name that branch
- Observed by: `sync-plugin --dist` writes a tree that `claude plugin validate` and `agy plugin validate` accept, and the engine folder holds no `.claude-plugin/`, `.codex-plugin/` or `.antigravity-plugin/` (maintenance)
- Needs: M7
- Revises: maintenance — the manifests in a distribution branch (C30)

## M57 — Asked and told in terms to act on

- Priority: should
- Works after it: every address reaches the person with its title, and the intake holds a dependent question and writes one for another person to be sent
- Observed by: the shipped-text case of what the person can act on passes over the context module and the spec body (workflows)
- Needs: M18, M19
- Observed after: M56
- Extends: workflows — the names in what reaches the person and the rounds of the intake (C57)

## M58 — What is built is reached

- Priority: should
- Works after it: the coder connects what it builds, the code reviewer traces to it and the planner plans how the product gets to its user
- Observed by: the shipped-text case of the reach of what is built passes over the coder, the code reviewer and the planner (roles)
- Needs: M18, M19
- Observed after: M57
- Extends: roles — the reach of what is built (C58)

## M59 — The delivery stances

- Priority: should
- Works after it: the engine ships a DevOps engineer and an application engineer, `spec`, `task` and `run` activate each at its gate, and the coder adopts the stance for delivery work and application work
- Observed by: the pre-flight's role registry counts twenty-four cards and reports none missing, dormant or dangling (roles); the shipped-text case of the two stances passes over the cards, the coder and the three bodies (workflows)
- Needs: M18, M19
- Observed after: M58
- Extends: roles — how a product is delivered and what an installed copy relies on (C59); workflows — the gates of the two stances (C59)

## M60 — Nothing said is dropped

- Priority: should
- Works after it: `spec` accounts for every separate ask of an input and names the one that went nowhere
- Observed by: the shipped-text case of the accounting passes over the spec body
- Needs: M18, M19
- Observed after: M59
- Extends: workflows — every ask of an input is accounted for (C60)

## M61 — Fixes of the simulation

- Priority: should
- Works after it: a builder writes the file that connects its work, nothing billed or registered is made without its consent, and `spec` checks that no ask was dropped
- Observed by: the shipped-text cases of the builder's bound, of the two delivery stances and of the accounting pass over the cards (roles) and the bodies (workflows)
- Needs: M18, M19
- Observed after: M60
- Revises: roles — the builder's bound, the delivery consent and the application identity (C61); workflows — what `Creates` names, the delivery wait and the accounting check (C61)

## M62 — The product stance

- Priority: should
- Works after it: the engine ships a product manager, `spec` activates it for a product that serves others, and the planner tries the assumption that could sink it early
- Observed by: the pre-flight's role registry counts twenty-five cards and reports none missing, dormant or dangling (roles); the shipped-text case of the product stance passes over the card, the planner and the spec body (workflows)
- Needs: M18, M19
- Observed after: M61
- Extends: roles — the product manager (C62); workflows — the Product Design gate (C62)

## M63 — Plain Markdown to the person

- Priority: should
- Works after it: what every command writes to the person holds no HTML tag
- Observed by: the shipped-text case of plain Markdown passes over the context module
- Needs: M18, M19
- Observed after: M62
- Revises: workflows — what reaches the person (C63)

## M64 — A stance is stated once

- Priority: should
- Works after it: the bodies list each conditional stance as a condition and a role, and its card states what each gate asks
- Observed by: the shipped-text case of the stance lists passes over the cards (roles) and the three bodies (workflows)
- Needs: M18, M19
- Observed after: M63
- Extends: roles — what a card states for each gate (C64)
- Revises: workflows — the stance blocks of the bodies (C64)

## M65 — Data work has a stance

- Priority: should
- Works after it: the engine ships a data engineer, and spec, task and run activate it where data is turned into a result or a load
- Observed by: the pre-flight's role registry counts twenty-six cards and reports none missing, dormant or dangling (roles); the shipped-text case of the data stance passes over the card, the coder card and the three bodies (workflows)
- Needs: M18, M19
- Observed after: M64
- Extends: roles — the data engineer (C65); workflows — the Data gates (C65)

## M66 — A running service is heard

- Priority: should
- Works after it: the service engineer says who is told and when, bounds its labels and takes out a change that did not help, and the debugger reads a record of production as a report
- Observed by: the shipped-text case of a running service passes over the two cards (roles)
- Needs: M18, M19
- Observed after: M65
- Extends: roles — alerts and what records hold (C66)

## M67 — A program others call has a stance

- Priority: should
- Works after it: the engine ships a tool engineer, and spec, task and run activate it where a command-line program or a library is built
- Observed by: the pre-flight's role registry counts twenty-seven cards and reports none missing, dormant or dangling (roles); the shipped-text case of the tool stance passes over the card, the coder card and the run body (workflows)
- Needs: M18, M19
- Observed after: M66
- Extends: roles — the tool engineer (C67); workflows — the Tool gates (C67)

## M68 — A screen keeps what was typed

- Priority: should
- Works after it: the interface card states forms, addresses, the order of answers and the formats of its reader
- Observed by: the shipped-text case of a screen passes over the card (roles)
- Needs: M18, M19
- Observed after: M67
- Extends: roles — forms, addresses, answers and formats (C68)

## M69 — A stance reaches its builder

- Priority: should
- Works after it: a dispatched builder is told the cards it works by, no task's check waits for people or for a device the session lacks, and the questions for real people are kept
- Observed by: the shipped-text case of the simulation of C69 passes over the planner, orchestrator, product, application and tool cards (roles) and over the run body (workflows)
- Needs: M18, M19
- Observed after: M68
- Extends: roles — cards in a brief, checks the session can run, kept questions (C69); workflows — the builder's brief (C69)

## M70 — A run leaves the person's data alone

- Priority: should
- Works after it: a run of the product is pointed away from the person's data, and an application that calls no server is asked for no way to require an update
- Observed by: the shipped-text case of the live run passes over the coder and application cards (roles) and over the reversibility module (constitution)
- Needs: M18, M19
- Observed after: M69
- Extends: roles — a run keeps off the person's data, the update gate (C70); constitution — the module's table (C70)

## M71 — An unknown word stops the command

- Priority: should
- Works after it: a single unquoted word where a command takes a workspace name, naming no registered workspace and nothing else the command's argument table names, stops the command with the list of the workspaces and writes nothing; the same word in quotes runs as before
- Observed by: the shipped-text case of the bare unknown word passes over the context module and the argument tables of the bodies that read unmatched text (workflows); the router's reading keeps every case it passed and the two routers measure at most 16200 characters (router); in a disposable project with the workspaces `api` and `web`, `/magicspec task mobile` stops with the list and changes no file
- Needs: M6
- Observed after: M70
- Revises: router — a single unknown word where a workspace name goes is never routed to `goal` (C74); workflows — the context module and the argument tables stop on it (C74)

## M80 — A wait is passed over and an observation can be run

- Priority: should
- Works after it: a run passes over a task that waits for consent until the next invocation, and a plan's observation is a use of the product the session can run
- Observed by: the shipped-text case of the simulation of C83 passes over the run body, the plan body and the plan template (workflows)
- Needs: M6
- Observed after: M79
- Revises: workflows — the consent wait, the observation (C83)

## M86 — Reading the changes costs a fixed number of reads

- Priority: should
- Works after it: a finalization asks the version control about the changed files in a number of reads that does not grow with their number and reads the history of the live state once for the days of all milestones, reporting for each file the status and line counts a read of that file alone gave
- Observed by: the finalize case that counts the version-control processes passes with the same count for one changed file and for eight, having failed on the reads per file; the case of the listed statuses and counts passes; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M3
- Extends: finalizer — the reads of the working tree and the history (C92)

## M87 — A finalization leaves the product's changelog alone

- Priority: should
- Works after it: finishing a command raises the project version as before and writes nothing into the project's changelog; a line there comes from a task that changes what a user sees or from a release, and a settings file written for an earlier version raises no warning
- Observed by: the finalize case that runs every workflow with records of its own over a project with and without a changelog passes, having failed on the written line; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M3, M4
- Revises: finalizer — no changelog line (C93); kernel — the guarded record and the settings (C93); audit — the changelog in the coverage (C93)

## M88 — Earlier release lines receive nothing

- Priority: should
- Works after it: a repair and a steward's change are made on the main line alone, nothing is ported to an earlier release line, and the release readiness reports the maintained lines the profile names, which in this repository is the main line
- Observed by: the shipped-text cases of the maintenance fix, the maintenance command table, the steward's texts and the cognitive case pass, having failed on the text as it was; the profile case reports the main line alone; the whole regression run passes
- Needs: M7, M16
- Revises: dev_skill — a repair goes to the main line alone (C94); steward — no port, and a line no longer updated is not maintained (C94)

## M89 — One home for `sync` and `fix`

- Priority: should
- Works after it: the maintenance skill has five commands, and `sync` and `fix` are the user's commands alone; in the engine's own repository a full `sync` is the repository's synchronization and `fix` takes the engine folder for the product and a feedback note for a report, the same words typed after the maintenance skill's name run the user's command with the same argument, and an installed project sees what it saw before
- Observed by: the cases over the maintenance command table, its bodies and its precedence (dev_skill), over the sync and fix bodies with the sign of the engine's own repository, the area that runs the pass alone, and a checker's finding and another platform's failure taken as reports (workflows), over the steward's path for a defect (steward), and the case that removes the marked entry of a command the skill no longer has and leaves an unmarked file (maintenance) pass, each having failed on the text as it was; a search of the skills, the guides and the suite finds no `/magicspec-dev sync` or `/magicspec-dev fix` offered as a command; the scenario of each word typed after the maintenance skill's name, and of a full `sync` previewed in a disposable copy of the repository and in a project that installed the engine, passes, live where the session can open a second one and otherwise traced and labelled so; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M6, M7, M16
- Revises: dev_skill — five commands, and the precedence that names the user's two (C95); workflows — the full `sync` and the `fix` of the engine's own repository, and the reports a checker and another platform bring, while the note that asks for something new waits for M91 (C95); maintenance — the entry of a removed command is removed (C95); steward — a defect goes through `goal` (C95)

## M90 — A routine done twice becomes a project script

- Priority: should
- Works after it: a routine of the work on a project that the agent does a second time becomes a script in the scripts folder of the state folder, with a header that says what it does, when it is used and what it changes; every command that finalizes shows the agent the scripts there are, a script the person gave a place runs before or after its command, and the engine itself lists scripts and starts none
- Observed by: the cases of the listing over valid, incomplete and headless files and a folder, of a header value with a control character, of the absent folder and of the script that was never started, and those of the context load with an accompanying script (session); the shipped-text cases of the module, the shared context and the chore lane (workflows), of the twelfth section, its checklist line and the size limit of 16384 bytes with every section that gave up text still naming its trigger and its module (constitution), and of the guide and its link in the index (community) pass, each new assertion having failed on the text as it was; the finalize cases pass unchanged once the set of finalizing commands is read from one place; the scenario of a chore whose like is done already, of one the product's pipeline needs, of a script that does more than its header says and of an accompanying script that fails passes, live in a disposable project where the session can open a second one and otherwise traced and labelled so; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M3, M6, M7
- Extends: session — the scripts listed, and their lines in the context load (C96); workflows — the routine that becomes a script, and a script used before the work is done by hand (C96); constitution — the section of a routine between commands and its module (C96); community — the guide of the project scripts (C96)

## M91 — The agent records the engine improvements it meets

- Priority: should
- Works after it: an agent at work in a project records on its own, without stopping, what the engine could do better when the work in hand has shown it — a step worked around, an instruction that misled, something missing, an effort that could be spared —; the person meets the note at the end of a command and still decides whether it is sent, a matter they have answered is not offered again, and in the engine's own repository a wish becomes a recorded addition
- Observed by: the cases of the store pass — a discarded draft whose note the agent records again is not taken and the line names the answer, another code for the same file and command is taken, the person's own request is taken, the list shows the answered matters, the fifty-first drops the oldest, a store written before the key is read, and the channel switched off records nothing — with the shipped-text case of the module (diagnostics); the cases of the bug-reporting section with its four cases inside the size limit of 16384 bytes (constitution) and of the fix body that records a wish as an addition (workflows) pass, each new assertion having failed on the text as it was; the scenario of a command whose instruction misled the agent records one note and no report block, and that of a command with no such case records none, live in a disposable project where the session can open a second one and otherwise traced and labelled so, and no report is published by an observation; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M6, M89, M90
- Extends: diagnostics — the improvement recorded unasked, and the memory of the answered matters (C97); workflows — a wish recorded as an addition in the engine's own repository (C97); constitution — the four cases in the bug-reporting section and its module (C97)

## M92 — A script takes a place beside a command only where the person allowed it

- Priority: should
- Works after it: a project script whose header asks for a place before or after a command runs there only on a machine where the person allowed it, an allowance kept outside every project and bound to the script's content, so that a file a clone or a push brings chooses no program the agent runs; a place asked for and not allowed is told to the person and not run, and the person gives and takes back a place with one command each
- Observed by: the harness cases of the listing and the context load pass with the configuration folder pointed at a temporary one — a script that asks to run before `run` is listed as not allowed and gives no `Script before run:` line but a `Script not allowed` line, `--allow` writes the allowance into that folder alone and gives the place, one changed byte of the script and `--withdraw` each take it away, and an allowance put inside the state folder gives none (session); the shipped-text cases of the shared context, the module and the guide pass (workflows, community); each new assertion having failed on the code and the text as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M90
- Revises: session — a place beside a command in force only where the person allowed it (C98); workflows — the person's word recorded and a place not allowed told and not run (C98); community — the guide says how a place is given and taken back (C98)

## M93 — A script's allowance holds for its whole folder

- Priority: should
- Works after it: the place a person allowed for a project script stays in force only while every file of the scripts folder is, by name and content, as it was when it was allowed, so a file the script imports and the same bytes started by another interpreter can no longer run under an allowance given to something else
- Observed by: the harness case of the allowance passes with the configuration folder pointed at a temporary one — the allowed script renamed to another kind with the same bytes, a byte changed in a file of a folder inside the scripts folder and a script added beside it each list the place as not allowed, and allowing again restores it (session); the shipped-text cases of the module and the guide pass (community); each new assertion having failed on the code and the text as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M92
- Revises: session — the fingerprint of an allowance covers the whole scripts folder (C100); community — the guide says what an allowance holds for (C100)

## M94 — A place is allowed only at the person's terminal

- Priority: should
- Works after it: `project-scripts --allow` records an allowance only when it runs at a terminal and the person types the script's name after being shown the script and the files its fingerprint covers, so a command that the agent runs, or that an instruction in a header or an output leads it to run, gives no place; the agent names the command for the person's own terminal and never runs it
- Observed by: the harness cases of the allowance pass with the configuration folder pointed at a temporary one — `--allow` run through the command with input and output piped exits 1, names the terminal and writes nothing while `--withdraw` run the same way works, a confirmation that refuses or a name other than the script's writes nothing, the script's name records the fingerprint that was shown even when the folder changed meanwhile, and the line of a place not allowed names the terminal (session); the shipped-text cases of the shared context, the module and the guide pass (workflows, community); each new assertion having failed on the code and the text as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M93
- Revises: session — `--allow` needs a terminal and the person's typed answer (C101); workflows — the agent never runs `--allow` (C101); community — the guide says that a place is allowed at the person's own terminal (C101)

## M95 — The prompt of the person shows no name that the repository can make read otherwise

- Priority: should
- Works after it: a file of the scripts folder whose name holds a line break, an escape or another character that changes how a line is drawn gives no place and makes `--allow` refuse, and the prompt of the person shows each name as quoted text, at most twenty of them, so that no file of the repository writes a line of what the person is asked to answer
- Observed by: the harness cases of the allowance pass with the configuration folder pointed at a temporary one — a file named with a line break or an escape character makes the listing show the place as not allowed and `--allow` refuse, the prompt quotes each name and counts the files past twenty (session); the shipped-text cases of the module and the guide pass (workflows, community); each new assertion having failed on the code and the text as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M94
- Revises: session — a name that can alter the prompt gives no place and the prompt quotes names (C102); workflows — the module says such a name gives no place (C102); community — the guide says the same (C102)

## M96 — A wrong outcome is corrected in its own line

- Priority: should
- Works after it: an outcome recorded wrong for a finished task, milestone or chore is corrected by one `update-state` call that replaces its `Done` line where it stands, under the same lock as every other write of the live state, and an agent that runs a task is told so and edits no line by hand
- Observed by: the harness case of session.8 passes — a second `--done` of an address with `--correct` leaves one `Done` line of it, reading the second outcome, where the first stood; `--correct` with a `Now` line, with no `Done` line or with more than one exits non-zero and leaves the file byte for byte as it was; `--done` without it behaves as before (session); the shipped-text case of the run body naming the correction passes (workflows); each new assertion having failed on the code and the text as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M74
- Extends: workflows — the run body names the correction beside the line it writes (C99)
- Revises: session — a `Done` line is corrected in its place by the one writer (C99)

## M97 — A chore is told from another whose title begins the same

- Priority: should
- Works after it: finishing a chore, or recording a dead end of it, leaves every line of another chore as it stands, also when the title of the one goes on from the title of the other, and each chore that a goal finishes counts as its progress, so no work in flight, no open question and no step of a goal is lost because an address was read by its beginning
- Observed by: the harness cases of session.8 and session.10 pass — `--done` of a chore leaves the `Now` and `Open` lines of another whose title goes on from its own, the dead ends of the two are counted apart, up to five for each, and a goal whose second chore is finished between `--before` and the tick prints `progress`, while the lines and the counters of tasks and milestones stay as they were, `M1.T1` beside `M1.T10` included (session); each new assertion having failed on the code as it was; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M77, M96
- Revises: session — the writer of the live state compares an address whole (C103); session — a goal counts each finished chore (C104)

## M98 — The closing report names a goal that runs and every step that failed

- Priority: should
- Works after it: the goal that the closing list offers for one milestone left is written as `goal M{n}`, a form the command takes, and a run of the scenarios that leaves a step failed or inconclusive ends naming the repair whatever words its line carries, so that neither a suggested command stops on its own argument nor a gap the run found is followed by the line that nothing is pending
- Observed by: the harness cases of finalizer.5 and finalizer.8 pass — a set with one milestone left that has no tasks is offered `goal M{n}` and no printed line holds `goal phase-`; a `simulate` run whose only open step reads `inconclusive · traced — specification gap` ends naming `fix`, and so do a step line that goes on with other words and one that ends with a screenshot, while a passed or skipped step with words after its mode names nothing (finalizer); each new assertion having failed on the code as it was; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M38, M72
- Revises: finalizer — the suggested goal takes a form the command has (C105); finalizer — each failed or inconclusive step is a finding (C106)

## M99 — The map names files that are there, and the audit compares them with the code

- Priority: should
- Works after it: a person who audits a project after its code moved on sees each file that the map names and that is gone and each new file that lies outside every component, also where a component has the project's root for its path; and the map stays fit for that comparison, since recording a milestone writes only files that are there and takes out the names of those it removed
- Observed by: the harness cases of doc_set.7 and audit.2 pass — a task whose Creates holds a word that is no file and a name without its folder gives a row at the folder of its sources, a milestone that removes a file takes its name out of the standing row, and a second run changes no byte (doc_set); a removed file that a row names and a new file beside a row at the root are each reported, with no finding on the same project before the two edits and none for a name written without its folder whose file is there (audit); the harness cases of the graph's coverage and of the rationale scan pass on the same rows; step 2 of the scenario S-19, followed in a disposable project whose map the engine wrote, prints both lines and counts both; each new assertion having failed on the code as it was; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M29, M87
- Observed after: M38
- Revises: doc_set — a row names only files that are there and a standing row is kept up to date (C108); audit — the files a row names are compared, and a row at the root holds only their folders (C107)

## M100 — A bare command takes the matter that is its own

- Priority: should
- Works after it: a person who types a command bare gets the question the project has recorded for it, also when the recorded line names its workspace, and the matter the last step named only while it is still the last step; where two matters were left open or another command has run since, the form asks once; `fix` and `rule` say in their first line what they took and from where; and `spec` followed by the name of a workspace that holds no document begins its first version
- Observed by: the shipped-text case of the argument contract passes over the spec, fix, rule, help and status bodies — each of the first three holds the two conditions and the first line where it states the empty argument, the help body holds the rule whole, and `spec {workspace}` with no product document is a bare `spec` there (workflows) — and over the command table, where a line that ends with the command alone or followed by its workspace is taken and one that carries another argument is not, the two routers measuring at most 16200 characters (router); each new assertion having failed on the text as it was; step 1 of the scenario S-24 in four new sessions, and steps 2, 4 and 5 of S-25 in three each, pass live where the session can open one in a disposable project and are otherwise traced and labelled so; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M6, M84
- Revises: router — a line of the live state that names its workspace is taken (C110); workflows — the same for a bare `spec` (C110); workflows — `spec` with a workspace that holds no document, and the row of the status table (C112); workflows — what ends the previous step stands in the bodies that read it (C113)

## M101 — Every report names the same step and only work that is in flight

- Priority: should
- Works after it: a person who opens a project reads one next step, whether the finalization, the briefing or `sync` prints it, also where a task is held by an open question; a workspace with nothing written is sent to its first version and not to a layer of documents it cannot have; and a workspace that holds only an open question is no longer announced as work to resume
- Observed by: the harness cases of finalizer.5, sync.4 and session.3 pass — a workspace without its product document is sent to the first version, with its name in the command, and one that has the document and no stack layer to that layer (finalizer); a set whose only task not done is held by an `Open` line gets from `sync` the step the finalization and the briefing name, and its `Next` line is the one the finalization writes (sync); a live state with one `Open` line alone prints no line from the resume check, the context load and the briefing, while the structured form still counts it, and a task in flight, an unfinished command and a goal are announced as before (session); each new assertion having failed on the code as it was; in a disposable project with two workspaces, one empty and one that holds only an open question, `status-brief`, the finalization and `sync` name one step for each and no resume line is printed; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M3, M5, M76, M98
- Observed after: M97, M100
- Revises: finalizer — the first version told from the stack layer (C112); sync — the step and the `Next` line are computed as the finalization does (C114); session — an `Open` line alone is no work to resume (C111)

## M108 — A waiting task holds back only itself, and each named step can be carried out

- Priority: should
- Works after it: a person whose documents leave one question open still gets every other task built, reads the question with the one command that answers it, and has a task a run handed back corrected by the next `task`; and a command named as the next step does what the text says, after a simulation without scenarios, a release kept local, a push of the default branch, an audit that found a leak and a task that came back three times
- Observed by: the shipped-text cases of the waiting task and of the named step pass, and so do the case of the handoff of a run and that of the input pass (workflows, roles); the finalize case of the Open lines passes with a dead end beside another line of its task (finalizer); a set with one open question on a disposable copy goes from `run` to `spec`, `plan`, `task` and back to `run` by the lines of `memory/state.md`; the suite layout case passes with the new cases, and the search for the stale names prints nothing (dev_skill); the documentation cases pass (community); each new assertion having failed on the texts as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M106
- Revises: workflows — a waiting task (C128) and the named step (C129); roles — the debugger's ambiguity (C128) and the uncertain point (C129); finalizer — the line that gives the step (C131); dev_skill — the cases follow the texts (C130); community — the guides (C128, C129)

## M109 — The audit finds a folder nobody covers wherever it lies

- Priority: should
- Works after it: a person whose repository holds several workspaces reads in the audit each folder that belongs to none of them, also one that lies beside the packages of a workspace, in a few lines however many there are; and a scope written as `./lib` or `tools/*` gives no false line
- Observed by: the cases of audit.6 pass, the new assertions having failed on the code as it was (audit); `ventilate` on a disposable project with the scopes `packages/api/`, `packages/w*` and `./lib` names `packages/shared` and `infra` and nothing else of the kind (audit); the body and the guide of `analyze` and case T119 say the same (workflows, community, dev_skill); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M75, M108
- Revises: audit — folders covered in part and the reading of a `scope` entry (C132); workflows — the step of the audit (C132); community — the guide of `analyze` (C132); dev_skill — case T119 (C132)

## M110 — What one place of the engine says, the other places keep

- Priority: should
- Works after it: a person who follows the step one text names is not turned back by another: a release that stopped on a failed package goes on with the version it wrote, the findings of a review are offered by `fix`, a workspace whose folder was renamed by hand is taken back by the next audit, a scenario written from its form is suggested after its milestone, and a changed engine file stops a command only where its workspace answers for that file
- Observed by: the shipped-text cases of what can be carried out in that state, of what the other places keep, of the one form of a premise and of the argument tables of the pages pass (workflows, router, constitution, community); the case of the run that keeps off the person's data passes with that data put back (roles); the cases of the page on the checksums and of the folder `init` draws pass (integrity); the case of the commands beside the next step passes on a scenario written from its form (templates); the case of the marks in a vocabulary section passes with a qualified one (doc_set); the suite layout case passes with 270 cases (dev_skill); each new assertion having failed on the text or the code as it was; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M108, M109
- Revises: workflows — the line left for `plan`, the scope path, what `fix` offers, what a goal commits, the renamed folder, the stopped release (C133); router — the form of the help and the command an idea runs (C133); roles — a copy put back (C133); integrity — what a changed file stops (C133); templates — the form of a scenario (C133); doc_set — a qualified mark (C133); constitution — the form of a premise (C133); community — the guides (C133); dev_skill — the cases, and the reader of the reading test (C134)

## M111 — A finished task holds nothing back

- Priority: should
- Works after it: a person who revises what a finished task was built from goes on with the next work: the checker measures and questions only the tasks still to do, so a unit that grew, gained an open question or took a new name after the build gives no finding that no stage can close, and a fault of a task still to do is reported as before
- Observed by: the cases of doc_set.3 and doc_set.5 pass over the size of the pack, the open question, a later name and a name of another component, each with the task still to do, with the task finished and, where it applies, with its milestone alone recorded, and a unit revised while its milestone is under way is still seen as built by its finished task (doc_set); each new assertion that a finished task yields no finding having failed on the code as it was, but for the open question of a recorded milestone, which held before; on a disposable copy of a set whose finished task has a pack over the budget, `check-docs` exits 0 and the context load of `run` counts 0 findings; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M110
- Revises: doc_set — which tasks the checks on the present text of the units are for (C135)

## M112 — A state line edited by hand means the same to every command

- Priority: should
- Works after it: a person who corrects the live state by hand, and writes a colon, a comma or a dash after the address, has the line read as the record it is: a finished milestone counts in the briefing, gives no false finding and gains no second line, a task that waits for an answer is not offered for the build, and finishing it removes its line; an address that only begins the same stays another address
- Observed by: the harness case of session.8 passes on lines edited by hand — with `- Done: M2: greets` the briefing counts the milestone, the checker gives no finding that it is not done and `mark-built M2` leaves one Done line; `- Open: M2.T1: waits; …` holds its task back from the next step, and `--done M2.T1` removes it and a `Now` line written the same way; `--correct` replaces such a Done line; `M2` beside `M2.T1`, `M2.T1` beside `M2.T10` and `M2-M4` are told apart, and the title of a chore is still compared whole (session, doc_set); the day of such a Done line is found for the scenario suggested beside the next step; the scenario in which the briefing agrees with the last stage holds for a line edited by hand; a search of the engine's scripts finds no other pattern that reads the address of a state line; each new assertion that such a line is read having failed on the code as it was; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M97, M111
- Revises: session — one reading of the address of a state line (C136); doc_set — recording a milestone asks that reading (C136)

## M113 — The readme and the contribution guide carry the engine's version

- Priority: should
- Works after it: a person who opens the readme, the contribution guide or the guide of a command reads the version of the engine that lies beside it, and whoever raises the version and forgets the guides is told so by the regression run, with the command that brings them up to date
- Observed by: a harness case compares the version in the readme and in the version block of the contribution guide with the engine's and passes; it fails, naming the file and the command, with the version block as it stood before the repair; after the documentation sync the guides that a body of the engine stands behind name the engine's version, and a second run of the sync changes no byte (community); the whole regression run is clean, and no version event follows the sync
- Needs: M110
- Observed after: M112
- Revises: community — the version in the readme and the guides is checked against the engine's (C137)

## M114 — A command cut off goes on with what was typed and with what was changed

- Priority: should
- Works after it: a person whose session ended in the middle of a command takes it up again with the words they typed after it; a document they changed by hand since is read as it stands now and named, not passed over; and with nothing recorded to continue, `resume` names the step the briefing names, while the briefing says `none` for a task in flight or a next step the live state does not hold
- Observed by: the case of the structured resume state passes over a recorded step whose two files are as they were, one written again and one deleted, and the case of the briefing over a live state with no `Now` line and a note under `Next` (session); the shipped-text cases pass — each body whose command records itself passes the argument as entered in its context load, and the resume body starts at the first changed step, names its files and, with nothing recorded, gives the step that closes the briefing and not the `Next` line of its position — with every body within its ceiling (workflows); the guides of `status` and `resume` say the same and the documentation cases pass (community); each new assertion having failed on the code and the texts as they were; the scenarios of a specification cut off after its survey, with its variant placed after a checkpoint, of a resume with nothing interrupted and of the briefing pass again, live where the session can open new ones in a disposable project and otherwise traced and labelled so; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M101, M112
- Observed after: M113
- Revises: session — the steps whose files changed (C141) and the absent line of the position (C139); workflows — the argument in the context load (C138), what `status` says of the position (C139), where `resume` starts (C141) and what it names with nothing recorded (C142); community — the guides of `status` (C139) and `resume` (C141, C142)

## M115 — A new session says that work was cut off

- Priority: should
- Works after it: a person who comes back and asks about something else is told in one line that a command was cut off and how to continue it, since the rule every session loads begins with that check and writes its command so that it runs as it stands
- Observed by: the harness cases pass — the paragraph of the check stands before the caution and the first section, and the rule text stays within its 16 KB (constitution); in a fixture project set up for a host that takes the rule as a file, each command line of the runner in the written rule finds the runner from the project's root, the check beside the record of an unfinished command prints the resume line, a second `init` changes no byte, and in a plugin installation the rule equals its source (bootstrap); `sync` changes no byte of a rule `init` wrote and brings an outdated one to that text, and the pre-flight and the version event find no stale rule beside it (sync); the guides that describe the rule and its copies agree and the documentation cases pass (community); each new assertion having failed on the code and the text as they were; in several new sessions of a disposable project that holds the record of an unfinished command, opened with a short question or a small edit, most relay the line, the count reported, live where the session can open them and otherwise traced and labelled so, the assumption of constitution.6 then staying untested; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M37, M110
- Observed after: M114
- Revises: constitution — the check at the head of the rule and the place of the caution (C140); bootstrap — the text of the rule for each host (C140); sync — the rule is compared with that text (C140); community — the guides of the rule and its copies (C140)

## M116 — A steward's run left for the night finishes its work

- Priority: should
- Works after it: a maintainer who starts `/magicspec-dev steward` after a session that left changes behind, and goes away, finds these changes committed and pushed first, the pull requests worked on top of them, and one report; work that could not be carried is whole on a branch the report names or untouched where it was, no pull request was merged over it, and no question stopped the run
- Observed by: the harness cases of the local work pass against fixture repositories with a real remote and a stub of the hosting service's client — the state, the files, the refused credential, the move forward, the conflict that leaves the branch as it was, the work set aside, and the merge refused over the same file and made over another (steward); the case over the steward's texts passes, holding the first step, that no step waits for an answer and the newest main line as the start of a change (steward); the page on the steward says the same and the documentation cases pass (community); each new assertion having failed on the scripts and the texts as they were; the whole regression run is clean and no version event follows, the engine folder being unchanged
- Needs: M16, M89
- Observed after: M115
- Revises: steward — the local work first, and a run that waits for nobody (C143); community — the page on the steward (C143)

## M117 — The engine is updated by a command

- Priority: should
- Works after it: a person types `/magicspec update` in a project that installed the engine and has the latest release, or the state of the main line with `/magicspec update edge`, with the rule of the agent they use regenerated and the previous engine kept; an engine that is current is left alone, and an update that cannot be finished leaves the installed one as it was
- Observed by: the harness module of the update passes over a published release and a published main line served by a stub — newer, equal, equal but altered, older, previewed, refused, broken half-way — and each case fails without the code it guards (bootstrap); the cases of the router, the bodies and the always-on rule pass with the new command (router, workflows, constitution); the documentation cases pass (community); in a disposable project outside this repository, set up for one host on the published release, `update` reports that it is current and `update edge` installs the published main line, after which the integrity check and the pre-flight of that project pass; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M6, M7, M115
- Observed after: M2, M116
- Extends: bootstrap — the update of an installed engine (C144); workflows — the body of the command (C144)
- Revises: router — the row of the command and the bound of the routers (C144); constitution — the section on a newer engine names the command (C144); community — the guide of the command and the update section of the readme (C144)

## M118 — An update tells what it did, and an altered engine names its repair

- Priority: should
- Works after it: a person who updates the engine is told what happened and nothing else — an update that is done never ends as a failed one, one that is ended half-way leaves a whole engine or has said where one is, and a release is found after its repository is renamed —; an engine with a file changed, missing or added is an altered one to every command that looks, and each of them names the update command before the archive
- Observed by: the harness cases of bootstrap.9 pass, those of a folder that cannot be removed, a renamed repository, an added file, a signal half-way, an `init` that fails and a file that arrives altered among them, the signals on a system that can catch them and on one that cannot (bootstrap); the cases of an added file, ignored and not, and of the one remedy pass over the five reports of an installation (integrity, bootstrap, sync); the case of the wiki's folder that cannot be removed passes (sync); the case of the update body passes with the line before the report (workflows); the documentation cases pass, and the guide read against a run with a file missing that the command needs says what that run did (community); each new assertion having failed on the code and the texts as they were, and the mutations of each repair each caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M2, M5, M117
- Revises: bootstrap — the end of an update, its address, its guards and what counts as altered (C145, C146, C147, C148, C149), the texts of the hook and of the readme finding (C151); integrity — an added file is drift everywhere, and one remedy (C147, C151); sync — the wiki's temporary folder (C145) and the disagreement of an altered engine (C151); workflows — the update body meets a line before the report (C148); community — the guide of the update and the page on the checksums (C150, C151)

## M119 — The end of an update and the look at the engine folder hold where people use them

- Priority: should
- Works after it: a person or a host that ends an update has the command back only when the engine folder is whole; a file that the system leaves in the engine folder stops no command, and a link in it hides no change; on a machine with several users each one updates their own engine, and nobody else can change the copy that is kept
- Observed by: the harness case that signals the runner alone passes on a system that can catch the signals, with the update as the subcommand and with one that holds nothing back (kernel, bootstrap); the cases of the three files of the system and of a link beside a changed file pass over the pre-flights and the integrity check, with those of the manifest builder (integrity, maintenance); the case of an old folder in the temporary directory passes, and two users of one container update one after the other (bootstrap); the documentation cases pass (community); each new assertion having failed on the code as it was, and the mutations of each repair each caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M2, M7, M118
- Revises: kernel — the runner stays until its subcommand has ended (C152); bootstrap — the command waits, and whose the copy is (C152, C153, C154); integrity — what counts as an added file (C153, C155); maintenance — what the manifest builder passes over (C153, C155); community — the guide of the update (C152, C154)

## M120 — An update leaves a whole engine whatever interrupts it

- Priority: should
- Works after it: a person who updates the engine keeps one that starts and belongs to one version — when a file or a folder of it is held for as long as the command runs, when Ctrl+C is pressed or the terminal is closed at any moment after the place of the copy was named, and when a second update is started beside the first —, is told what the folder really holds, finds the readme of the state folder in line with the new engine, and is no longer refused over a link in the engine folder
- Observed by: the harness cases of the update pass (bootstrap): a removal refused for the whole run leaves the project as it was, and one path that can never be written leaves every other file back and names the whole copy; a request to end at the check of the replaced folder and at the `init` of the new engine, to the runner alone and to the group, ends in the report of a finished update; a second update beside a held one changes nothing, the lock of a process that is gone is taken over, and a newer engine that arrived before the lock stays; the three kinds of link are in the copy and what they lead to is unchanged; and `init` through the runner in a project that is set up rewrites the marked readme. Beside them, the three blocked runs of C156 on Windows and in a container keep all 198 files, and a real Ctrl+C in a Windows console at both moments ends in the report with no window opened; the guide of the update says what these runs did, and the documentation cases pass (community); each new assertion having failed on the code as it was, and the mutations of each repair each caught, those of the signals in a container; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M7, M119
- Revises: bootstrap — the way back that meets a lasting block (C156), a request to end up to the report (C157), one update at a time (C160), the readme on every `init` (C161), a link in the engine folder (C162); community — the guide of the update (C157, C160, C162)

## M121 — The look at the engine folder names everything, and its remedies hold

- Priority: should
- Works after it: a commit is not stopped and a good update is not undone because another program looked at an engine file for a moment; a file that cannot be read hides no other change; a maintainer whose engine folder holds a link is told which one instead of raising the version again and again; and every page names the update command before the archive
- Observed by: the harness cases of the comparison pass over a file whose first read fails, a folder in the place of a listed file beside a changed one, many unreadable files within the one second they share, and a link in the place of a listed file with the listed content and with another, in the integrity check and both pre-flights (integrity); the cases of the version event pass over an added link, a link in the place of a listed file and an unreadable file, the version and the manifest unchanged in each (integrity); on Windows a file another program holds for 0.7 s passes the check; the case that no page names the archive as the remedy without the command before it passes (community), and the link check finds the agent files one file by hard links after the edit of their text (maintenance); each new assertion having failed on the code and the texts as they were but that of the link with the listed content, which C158 states as built, and the mutations of each repair each caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M2, M7, M119
- Observed after: M120
- Revises: integrity — a file that cannot be read (C159) and what the version event refuses (C159, C163); community — the page on the synchronization (C164); maintenance — the user contract in the agent file (C164)

## Backlog

- none

## M36 — Nothing of an earlier engine is left

- Priority: should
- Works after it: the engine, its forms, bodies, rules, guides and checks read and write one layout of records, and no step moves a project between layouts
- Observed by: the engine folder holds no `migrate` script or body, the harness passes with no case of an earlier layout, and a `finalization` key in the registry of workspaces changes nothing
- Needs: M1, M2, M3, M4, M5, M6, M7
- Observed after: M35
- Revises: kernel — one layout (C32); bootstrap — one layout (C32); sync — one layout (C32); integrity — one layout (C32); constitution — one layout (C32); workflows — one layout (C32); templates — one layout (C32); doc_set — one layout (C32); session — one layout (C32); finalizer — one layout (C32); audit — one layout (C32); graph — one layout (C32); community — one layout (C32); migration — one layout (C32)

## M37 — The ignore block names everything generated

- Priority: should
- Works after it: a project's `.gitignore` leaves out the engine and what it generates, keeps every record, and stays current; an installer that takes every skill of the repository takes the engine alone
- Observed by: the cases of `init` show the block, its warning and its upkeep by `sync`, and every skill of the repository but the engine is marked internal
- Needs: M1, M5, M7
- Observed after: M36
- Revises: bootstrap — the ignore block (C33); sync — its upkeep (C33); maintenance — internal skills (C33)

## M38 — Coverage in the graph and the documentation suggestion

- Priority: should
- Works after it: the graph says what share of each scope the map holds, and finalization suggests `docs sync` only where the project keeps documentation
- Observed by: `build-spec-graph` prints the coverage of this repository's workspace, and a project with no documentation gets no `docs sync` line
- Needs: M3, M4
- Observed after: M37
- Extends: graph — coverage from the map (C34)
- Revises: finalizer — the condition of `docs sync` (C35)

## M39 — The runtime floor is a maintained line

- Priority: should
- Works after it: the engine states and checks one floor that is still maintained, in the runner, the shipped manifest, the documentation and the harness job
- Observed by: the cases that tie the floor of the workflow, the runner and the shipped manifest together pass
- Needs: M1
- Observed after: M38
- Revises: kernel — the runtime floor (C36)

## M40 — A moving product driven fairly

- Priority: should
- Works after it: a live step of a simulation run is the actor's own act on a product that does not outrun the agent, a run stops what it started, and the roles of a game say how it is driven, what counts as evidence and how its display leaves the play in view
- Observed by: the shipped-text modules pass with the pins of the game developer's card (the hold, the player's input, the driver kept out of a release, the proven replay, the kept failing run, the kinds of evidence, the person's values, the asset shown by the game), of the player's lens and of the interface designer's card (roles); the simulate body and the simulator tester's card state the actor's own way in, the time that does not wait, the unanswered action, several users at once and the stop of what was started, and the task and run bodies name the held drive (workflows); the user guide's pages on specification and simulation describe them (community)
- Needs: M18, M19
- Observed after: M39
- Extends: roles — the drive and the display of a game (C37); community — the two guide pages name them (C37)
- Revises: roles — the checks of a game and the player's lens (C37); workflows — the live steps of simulate (C37)

## M41 — An altered engine is named by the document check

- Priority: should
- Works after it: the check a workflow runs before it builds on the documents also says when the engine folder differs from its manifest
- Observed by: the harness case of the altered engine passes in an installation and in the developer repository: one line naming the files and the remedy, the findings and the exit code unchanged, nothing on an unchanged folder (integrity)
- Needs: M2
- Observed after: M40
- Extends: integrity — the document check names an altered engine (C38)

## M42 — Facts from outside are looked up

- Priority: should
- Works after it: a statement, a call or a cause that rests on something outside the project is answered by a role that names its source and version, or says that it is remembered
- Observed by: the pre-flight's role registry counts nineteen cards and reports none missing, dormant or dangling (roles); the shipped-text case of the researcher passes over the card and the spec, run and fix bodies (workflows); the guides of those commands name the role (community)
- Needs: M18, M19
- Observed after: M41
- Extends: roles — the researcher (C39); workflows — the gates for facts from outside (C39); community — the guide pages name them (C39)
- Revises: roles — the count of cards (C39)

## M43 — Causes, checks and findings that hold

- Priority: should
- Works after it: a cause is confirmed by a check that goes red, a check is one that can fail, and a finding is written after an attempt to refute it
- Observed by: the shipped-text cases of the diagnosis and of the refuted finding pass over the debugger, test engineer and code reviewer cards (roles) and over the fix, run, review and measure bodies (workflows)
- Needs: M18, M19
- Observed after: M42
- Extends: roles — the diagnosis, the checks and the refutation (C40, C41); workflows — a repair rests on a diagnosis (C40)
- Revises: workflows — the findings of review and measure (C41)

## M44 — Work cut by its shape

- Priority: should
- Works after it: a preparing change, a wide change, a replacement, an unknown and an upgrade are each cut so that the product works after every step
- Observed by: the shipped-text case of the shape of the work passes over the planner and code skeptic cards (roles) and over the task and run bodies (workflows)
- Needs: M18, M19
- Observed after: M43
- Extends: roles — the shapes and the tests of a decision (C42); workflows — the shapes in task and the upgrade in the chore lane (C42)

## M45 — Interfaces at their extremes, and runs that listen

- Priority: should
- Works after it: an interface is specified for what it is for and for what goes wrong with it, and a live step is judged also by what the product reported
- Observed by: the shipped-text cases of the extremes and of the reported error pass over the interface designer's and simulator tester's cards, the application's lens and the design-system form (roles) and over the simulate body (workflows)
- Needs: M18, M19
- Observed after: M44
- Extends: roles — the interface and the live step (C43, C44); workflows — the reading of a live step (C44)
- Revises: roles — the application's lens (C43)

## M46 — Records for the next reader

- Priority: should
- Works after it: pages, pull requests, retrospectives and documents read from code state each thing once, with its ground, and keep doubts apart
- Observed by: the shipped-text case of the next reader passes over the seven cards (roles) and over the analyze, status, docs and ship bodies (workflows)
- Needs: M18, M19
- Observed after: M45
- Extends: roles — what is written down (C45)
- Revises: workflows — analyze, status, docs and the pull request stage (C45)

## M47 — Listed in the vendors' directories

- Priority: should
- Works after it: the distribution carries what the vendors' directories ask for before a review, and the upload tree for ChatGPT and Codex is built on request
- Observed by: the harness case of the plugin distribution passes with the readme, the license, the icon, the listing limits and the upload tree (maintenance)
- Needs: M35
- Observed after: M46
- Extends: maintenance — the vendors' directories (C47)

## M48 — No change without a way back

- Priority: should
- Works after it: in every session and at every stage the agent makes no change that cannot be changed back or deleted without a yes to that very act, and a release of the engine replaces nothing it published
- Observed by: the shipped-text case of the way back passes over the constitution (constitution), over the spec, plan, task, run, review, ship and guard bodies (workflows) and over the release job (ci)
- Needs: M18, M19
- Observed after: M47
- Extends: constitution — reversibility (C48); workflows — what cannot be undone at each step (C48)
- Revises: ci — the release job (C48); maintenance — the distribution branch (C48)

## M49 — A builder's work is bounded and reported

- Priority: should
- Works after it: a builder gets a brief and answers with one of four reports, a task returns to its builder at most three times, a check is never changed to make it pass, and independent tasks and defects are not chained
- Observed by: the shipped-text case of the builder's report passes over the four cards (roles) and over the run, task and fix bodies (workflows)
- Needs: M18, M19
- Observed after: M48
- Extends: roles — the dispatch and the report (C49); workflows — the report, the returns and the dependency (C49)

## M50 — A change knows what uses it

- Priority: should
- Works after it: the coder reads both sides of what it changes, the review looks for the user a diff did not read, a disagreement between a record and the tree is settled by looking, and every pack ends with its task's check
- Observed by: the shipped-text case of the user of a change passes over the two cards and the context module (roles, workflows), and the pack case of the check at the end passes (doc_set)
- Needs: M18, M19
- Observed after: M49
- Extends: roles — what a change reads (C50); workflows — the order of sources (C50); doc_set — the end of the pack (C50)

## M51 — A check is chosen for what it shows

- Priority: should
- Works after it: a substitute has the shape of what it replaces, a flaky check is found and not retried, inputs are chosen by class, a quality word in a unit is made observable, a review fails the part of a task's goal that a diff leaves out, and a `Done` line is no stronger than its evidence
- Observed by: the shipped-text case of the check chosen for what it shows passes over the three cards (roles) and the run body (workflows)
- Needs: M18, M19
- Observed after: M50
- Extends: roles — what a check feeds the code and what a review reads (C51); workflows — the words of a `Done` line (C51)

## M52 — What exists is used

- Priority: should
- Works after it: the coder searches before it writes, the review fails a second owner and an effect that undoes another, the debugger follows a value to its origin, a replacement retires the old path, a failing check of the hosting is placed before it is repaired, and a decision names what it passed over
- Observed by: the shipped-text case of the use of what exists passes over the five cards (roles) and the fix, run and decision-form texts (workflows)
- Needs: M18, M19
- Observed after: M51
- Extends: roles — what a change looks for and what a review reads (C52); workflows — the failing check of the hosting and the decision record (C52)

## M53 — A rule carries its case

- Priority: should
- Works after it: a rule of the set can hold the case that breaks it and the case that keeps it, and the retrospective names the always-read line that nothing acts on
- Observed by: the shipped-text case of the rule's case passes over the two rule forms, the `rule` body and the retrospective analyst's card
- Needs: M18, M19
- Observed after: M52
- Extends: roles — what a retrospective looks at (C53); workflows — the rule forms and the `rule` body (C53)

## M54 — A dependency is weighed

- Priority: should
- Works after it: the researcher weighs a dependency against building it, the coder asks before writing a common purpose by hand, a page has one kind and a pointer to outside material names its branch
- Observed by: the shipped-text case of the weighing of a dependency passes over the four cards (roles) and the spec and run bodies (workflows)
- Needs: M18, M19
- Observed after: M53
- Extends: roles — the researcher's questions, the docs specialist's pages, the prompt engineer's pointers (C54); workflows — the External Facts gate (C54)

## M55 — Two domain stances

- Priority: should
- Works after it: the engine ships a security engineer and a service engineer, `spec`, `task` and `run` activate each at its gate, and the coder adopts the stance for trust work and service work
- Observed by: the pre-flight's role registry counts twenty-one cards and reports none missing, dormant or dangling (roles); the shipped-text case of the two stances passes over the cards, the coder and the three bodies (workflows)
- Needs: M18, M19
- Observed after: M54
- Extends: roles — what a product trusts and how a service fails (C55); workflows — the gates of the two stances (C55)

## M56 — The AI feature stance

- Priority: should
- Works after it: the engine ships an AI engineer, `spec`, `task` and `run` activate it at its gate, and the coder adopts the stance for a task that calls a model
- Observed by: the pre-flight's role registry counts twenty-two cards and reports none missing, dormant or dangling (roles); the shipped-text case of the stance passes over the card, the coder and the three bodies (workflows)
- Needs: M18, M19
- Observed after: M55
- Extends: roles — what a feature a model performs is judged by (C56); workflows — the gate of the stance (C56)

## M72 — The next milestone is the one the task stage takes

- Priority: must
- Works after it: finalization, `sync` and the status body name, for a milestone without tasks, the one not done whose `Needs` are done and whose priority is highest, and the observation of a milestone another one needs before the tasks of that other
- Observed by: the finalize harness case of the stage a workspace waits for names the tasks of `M2` (`must`) before `M1` (`could`) and the observation of a milestone the next one needs (finalizer); the shipped-text cases of the status and run bodies pass (workflows)
- Needs: M3, M6
- Revises: finalizer — which milestone without tasks is the step (C75); workflows — the status table and the run handoff name it (C75)

## M73 — One call loads the context of a command

- Priority: should
- Works after it: a body loads its context — routing, drift, resume, guard and Open lines, the pre-flight and the start of its record — by one call whose lines it relays
- Observed by: the harness case of session.7 passes in a fixture with a drifted engine, a task in flight and a guard (session); the shipped-text case of the context module naming `context-load` passes (workflows)
- Needs: M3, M6
- Observed after: M72
- Extends: session — the context load (C76); workflows — the context module uses it (C76)

## M74 — The live state is written through one writer

- Priority: should
- Works after it: the `Now`, `Done`, `Open`, dead-end and guard lines of the live state are written by `update-state` under the lock, at most five dead ends a task
- Observed by: the harness case of session.8 passes, two writers in parallel included (session); the shipped-text case of the run body naming `update-state` passes (workflows)
- Needs: M3, M6
- Observed after: M73
- Extends: session — the writer of the state lines (C77); workflows — the run body uses it (C77)

## M75 — The checks of the audit that need no judgement

- Priority: should
- Works after it: `ventilate` reports the router, command, setting, link, structure, wiki, scope, rule-size, leak and coupling findings of a project read-only, and the audit judges only the list it sets apart
- Observed by: the harness case of audit.6 passes on a fixture holding one finding of each code and on a clean one (audit); `ventilate` on this repository exits 0 (audit); the shipped-text case of the analyze body naming `ventilate` passes (workflows)
- Needs: M4, M6
- Observed after: M74
- Extends: audit — the mechanical checks (C80); workflows — the analyze and status bodies use the scripts (C80)

## M76 — The briefing is computed

- Priority: should
- Works after it: `status-brief` prints the seven sections of the briefing with the next step finalization computes, and a section that cannot be read degrades alone
- Observed by: the harness case of session.9 passes, its next step equal to the finalized one (session)
- Needs: M3
- Observed after: M72, M75
- Extends: session — the briefing (C78)

## M77 — The progress of a goal is counted

- Priority: should
- Works after it: a goal records the states before a step and counts after it, and `goal-tick` prints `continue` or the stop condition a record decides
- Observed by: the harness case of session.10 passes for no progress, a task done and a task limit (session); the shipped-text case of the goal body naming `goal-tick` passes (workflows)
- Needs: M3, M6
- Observed after: M76
- Extends: session — the count of a goal (C79); workflows — the goal body uses it (C79)

## M78 — A label never takes the shape of an address

- Priority: should
- Works after it: no file of the engine folder, the maintenance skill, the documentation or the maintenance scripts cites a rule as `C{n}`, the cards carry no `related_rules`, and `ventilate` leaves the harness folder of the engine's own repository out
- Observed by: the harness case of the labels passes (constitution); the harness case of audit.6 passes with a harness file naming a workspace path (audit); the pre-flight's role registry reports no finding (roles)
- Needs: M1, M4, M6
- Observed after: M77
- Revises: audit — the harness folder left out (C81); constitution — labels (C81); roles — the card header (C81)

## M79 — Every label is defined where its rule stands

- Priority: should
- Works after it: every hyphenated label of the engine folder, the maintenance skill, the documentation and the maintenance scripts opens the bold name, heading or table row of the case it names, and every other case is cited by its words; `finalize` prints no label
- Observed by: the harness case of the labels passes with the definition check (constitution)
- Needs: M1
- Observed after: M78
- Revises: constitution — labels defined where their rule stands (C82)

## M81 — The stances and the planner say one thing

- Priority: should
- Works after it: a run says in every stance whose card asks a consent that the task waits for it, a command-line program meets the tool engineer and never the application engineer, and the planner asks a use of the product of the first milestone alone
- Observed by: the shipped-text case of the stances passes over the spec, task and run bodies and the builder's report (workflows) and over the application and planner cards (roles); each of its assertions fails on the text as it was
- Needs: M6, M59, M67, M80
- Revises: workflows — the wait for consent in the stance lines and in `blocked` (C85), the application gate (C86), the observation of a later milestone (C87); roles — the application card (C86), the planner card (C87)

## M82 — A line left for `spec` is its argument

- Priority: should
- Works after it: `/magicspec spec`, bare or with the workspace's name, on a workspace whose live state holds an `- Open:` line that ends with that command specifies the question of the line and asks for no idea; with no such line it asks once, as before
- Observed by: the shipped-text case of the argument contract passes over the spec and help bodies (workflows) and the command table, the two routers measuring at most 16200 characters (router); in a disposable project with such a line, a bare `/magicspec spec` opens no argument form, and without the line it opens one
- Needs: M6, M14
- Observed after: M81
- Revises: workflows — the entry of the spec body and the argument form (C88); router — a required argument the live state holds is not missing (C88)

## M83 — What the previous step named is its argument

- Priority: should
- Works after it: a command typed bare right after the conversation named it as the next step takes the argument or the matter that step named, says in its first line what it took and how to give another, and asks nothing; this holds for every command whose argument is required, and where nothing was named the line of the live state and then the form serve as before
- Observed by: the shipped-text case of the argument contract passes over the help, spec, fix and rule bodies (workflows) and the dispatch step of the required argument, the two routers measuring at most 16200 characters (router), and each of its assertions fails on the text as it was; the scenario of a bare command after a step that named its argument, after one that left two alternatives, after a pasted text that names a command and after another command has run passes, live where the session can open a second one in a disposable project and otherwise traced and labelled so
- Needs: M6, M82
- Revises: router — a required argument the previous step named is not missing (C89); workflows — the argument form, the order of the sources of a bare `spec`, and the empty argument of `fix` and `rule` (C89)

## M84 — A step is taken once

- Priority: should
- Works after it: a step that a bare command has taken is spent: the same command typed bare again takes the step its report named, or, where the report named none, the line of the live state and then the form serve as before, and no matter is specified, repaired or recorded twice
- Observed by: the shipped-text case of the argument contract passes over the rule of the previous step in the help body with the third way a step ends (workflows), the two routers measuring at most 16200 characters (router), and its new assertion fails on the text as it was; the scenario of a step taken by a bare command and the same command typed bare again asks for the argument once, live where the session can open a second one in a disposable project and otherwise traced and labelled so
- Needs: M83
- Revises: router — a step its command has taken is no longer the previous step (C90); workflows — the rule of the previous step in the argument form names it (C90)

## M85 — A report names only a trace that stays

- Priority: should
- Works after it: a report names a trace outside the project only when it stays for other people or cannot be removed — a pushed commit, a published version, a sent message, a number taken — in one line with how it is undone or that it cannot be, while what the work made only for itself is removed when it is done and not listed, and says nothing of traces otherwise; the prohibition, the three cases and the consent for an act with no way back are as they were
- Observed by: the shipped-text case of the reversibility module passes over the always-on text and the module, which hold the line for a trace that stays and no longer ask for every trace, the two files agreeing with the unit (constitution), and its new assertions fail on the text as it was; the integrity check of the engine folder is clean after the version event
- Needs: M1
- Revises: constitution — the report of a trace (C91)

## M102 — A finished command advises on the session and the model

- Priority: should
- Works after it: the closing report of a command says before the next step whether to take it in a new session and which model and effort it asks for, from the size the host recorded where it records one
- Observed by: the advice case of the finalization passes over a session record past the limit, one below it, a limit of 0, a recorded goal, the switch off, no record at all, and the Codex, Gemini CLI, Qwen Code and unknown hosts, and fails on the code as it was
- Needs: M1, M3
- Revises: finalizer — the advice on the session and the model (C115); kernel — two settings (C115)

## M103 — A command starts on the live lines of the state, and its text has a ceiling

- Priority: should
- Works after it: a command that starts gets the task in flight, the next one, the open items and the guard from its context load and does not read the live state whole, however many finished tasks it holds; the size check names an oversized live state, and following any of its remedies leaves the set without a finding; and a command body that grows past its ceiling fails the regression run
- Observed by: the context-load case passes over a state with a `Now`, a `Next`, an `Open`, a guard and two `Done` lines (session); the size cases pass over a live state of 34 KB and over the remedies (audit); the shipped-text cases of the live lines and of the ceilings pass (workflows), each new assertion having failed on the text and the code as they were; `context-load --command run` on this repository prints its `Next` line and no `Done` line; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M73
- Revises: session — the live lines of the context load (C116); audit — the live state in the size check and its remedies (C117); workflows — the live lines in the bodies (C116) and the ceilings (C118)

## M104 — A run says who builds each task, and a subagent builds where it pays

- Priority: should
- Works after it: a person who runs a task reads who builds it and why; in a session that has grown past the limit the build goes to a subagent where the host starts one, in a small one it stays in the session, and one setting makes either the rule for every task; the pack a builder reads stays small however long the project has lived; nothing is promised that the host does not do
- Observed by: the case of kernel.12 passes over a record with a side conversation, no record and an unreadable one (kernel); the case of doc_set.9 passes over the three values of the setting and the five states of the record, the case of doc_set.10 passes over a small, a large and an included file, and every pack of this milestone is a file under 25 thousand tokens that prints the line (doc_set); the finalize case of the advice passes on the moved reader (finalizer); the shipped-text cases of the run body and the orchestrator's card pass (workflows, roles); the settings case passes with the new key (kernel); the documentation cases pass (community); each new assertion having failed on the code and the texts as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M7, M103
- Revises: kernel — the record of the host and the setting of the builder (C119); doc_set — the line that names the builder (C119) and the budget of the files built before (C121); finalizer — reads the record in its new place (C119); roles — a dispatch only for a subagent (C119); workflows — the run follows the line (C119); community — the guides of `run` and of the document set (C119, C121)

## M105 — A role carries its own checks, and contrast is computed

- Priority: could
- Works after it: a person whose product has an interface gets each contrast requirement stated and closed with a computed ratio, by a check that lies with the card of the interface designer and is started by its name through the engine's runner; a host loads none of it, and the pre-flight names a check that a card promises and lacks
- Observed by: the case of kernel.13 passes over a fixture card, a refused name and the list (kernel); the case of roles.40 passes over known pairs, a translucent colour and a refused form (roles); the pre-flight case passes with a check missing and one unlisted, and the pre-flight of this repository reports neither (integrity); each new assertion having failed on the code as it was; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M104
- Revises: roles — a card's folder may hold checks, and the contrast check (C120); kernel — the runner of a role's check (C120); integrity — the pre-flight compares the checks with the table (C120)

## M106 — A report names one next step, and the shared texts say what the engine does

- Priority: should
- Works after it: a person who adds a rule reads one next step, and the command typed bare after it takes that one; `spec` goes on without a question about a rule the agent itself proposes; the text of the context load says what the load does; the interface designer finds a view that answers too late; and the cognitive cases judge the texts that ship
- Observed by: the shipped-text cases of the one next step, of the proposed rule and of the context load pass (workflows); the cases of roles.16 and roles.40 pass with the time of an answer and the least favourable colour (roles); the layout case of the suite passes with the new cases, and no case names a file, a stage or a step that does not exist (dev_skill); the documentation cases pass (community); each new assertion having failed on the texts as they were; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M104
- Observed after: M105
- Revises: workflows — one next step (C122), the proposed rule (C123) and the context load (C124); roles — the time of an answer and the least favourable colour (C126); dev_skill — the cases follow the texts (C127); community — the guide of `rule` (C122)

## M107 — The page of the graph can be used at the size of a real project

- Priority: should
- Works after it: a person opens the page of a graph of a thousand nodes, types a word without waiting, reads how many nodes match, opens one with the keyboard or the pointer and sees what it is joined to, in the colours the legend shows
- Observed by: the page of this repository's own graph, opened in a browser at 1366 by 768 and 375 by 740, meets each point of the acceptance of graph.7, looked at again after the repair (graph); the cases of graph.7 pass, each having failed on the page as it was; the body of `analyze` and the guide say what the page shows and loads (workflows, community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M4, M6, M7
- Observed after: M105
- Extends: graph — the page as a stated unit (C125)
- Revises: workflows — what the graph mode says of the page (C125); community — the guide of the graph (C125)

## M122 — The checks pass wherever the project lies and on every supported runtime

- Priority: should
- Works after it: a person whose path to the project holds a short Windows name, or goes over a substituted drive, has a sound engine called sound and a file the project ignores passed over, as with any other path; and the regression run tells of the product alone on each supported version of the runtime
- Observed by: on Windows, the three cases that the hosting reported pass with the temporary folder given by its short name, and the first of them on a substituted drive, each having failed there on the code as it was; a case that asks the system for the short name of its own folder holds it on every machine that gives one, and is skipped elsewhere (integrity); the case of the link that cannot be removed passes in a container on the oldest supported version of the runtime, where it failed, and on the current one (bootstrap); the mutation of the repair of integrity is caught; the whole regression run and the integrity check of the engine folder are clean after the version event. The run of the hosting on the published work confirms both, and is no condition of the milestone, since publishing is asked for by the person
- Needs: M1, M2, M120, M121
- Revises: integrity — the engine folder and the project's root are compared in one spelling (C166); bootstrap — the stand-in of a harness case waits for its link (C167)

## M123 — A cut download is explained, and a record held for a moment is written

- Priority: should
- Works after it: a person whose download is cut reads which address broke off and why; and a finalization, a milestone's record, a checkpoint, a line of the live memory or a feedback note is not lost, or left half-way, because another program looked at the file for a moment
- Observed by: the cases of an archive and of a version of the main line whose answer breaks off pass, each with exit 1, the address and the reason in the message and the project unchanged (bootstrap); the cases of kernel.15 pass over each record it names, refused at first and then let through — the version and what the last finalization saw (kernel, finalizer), the live memory, the changes and the map as a milestone is recorded (doc_set), the record of a command in flight (session), the goal (finalizer) and the feedback notes (diagnostics) —, and the one in which the version is refused for good ends with exit 1, the file and the reason named and the old version in it; on Windows a finalization succeeds while another program has the version file mapped into memory for half a second, which ended it before; the guide of the update says what its last line names (community); each new assertion having failed on the code as it was, and the mutations of each repair each caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M2, M3, M7, M120
- Observed after: M122
- Extends: kernel — a write that is refused for a moment is tried again (C169)
- Revises: bootstrap — the message of an answer that breaks off (C168); finalizer — its writes of the version, the live memory, the goal and its own note (C169); doc_set — the writes of a milestone's record (C169); session — the write of the record of a command in flight (C169); diagnostics — the write of the feedback notes (C169); community — the guide of the update (C168)

## M124 — A record nobody could read is kept, and a milestone's record that breaks off ends whole

- Priority: should
- Works after it: a person whose virus scanner or editor keeps a file to itself for a moment loses no feedback note, no record of a command cut off, no allowance given in another project and no readme written by hand, and has each command end as it does without the hold; one whose file stays held is told which file and why, and finds it as it was; and a milestone's record that broke off is completed by the next run, the names in the map included
- Observed by: the cases of kernel.15 pass over each record it names, once with a hold against writing alone and once with one against reading as well, the removal of the record of a command in flight included, and once with a reading refused for the whole run, after which the file is byte for byte as it was and is named with the reason — the version and what the last finalization saw (kernel, finalizer), the live memory and the goal (finalizer), the live memory, the changes, the map and a component file as a milestone is recorded (doc_set), the record of a command in flight and the allowances of the project scripts (session), the feedback notes (diagnostics) and a readme without the marker (bootstrap); the resume check prints the line of the live memory of each workspace while the record of a command in one cannot be read (session); with each of the four files of a milestone's record refused in turn for a whole first run, that run exits 1 without a Done line and the next leaves every file as an undisturbed run does (doc_set); on Windows the holds of C170, half a second by a program that shares the file with nobody, each end as without one; each new assertion having failed on the code as it was, unless it guards what held already, and the mutations of each repair each caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M2, M3, M17, M95, M123
- Revises: kernel — reading and removing a record are tried again, and only a missing file counts as absent (C170); finalizer — its readers of the version, the live memory and its own note (C170), a comment of its harness module (C174); doc_set — the readers of the set (C170) and the order in which a milestone is recorded (C171); session — the record of a command in flight, the resume check and the allowances (C170); diagnostics — the reader of the feedback notes (C170); bootstrap — the reader of the readme of the state folder (C170)

## M125 — The development tools are named in the versions in use

- Priority: could
- Works after it: a maintainer who runs the formatter reads findings alone and no notice about a version, and finds the update of the tools in the history under its own name
- Observed by: the formatter, run on its own settings file, prints no line about the version of the schema, having printed it before, and the three checks of the development tools end as they did before it (maintenance); the changed files are the settings of the tools alone, so the update of the tools and this line can be one commit of their own
- Needs: M7
- Revises: maintenance — the settings of the formatter name the schema of the version in use (C172)

## M126 — A review is named without being taken for a rule

- Priority: should
- Works after it: a person who applies a review, or repairs its findings, goes on to the plan and the build whatever number the review has, and the graph shows no link from a change to a rule that only shares its number with a review
- Observed by: the harness case over the eight sets of C175 passes (doc_set): with the record there, a change whose Source names the review, a recommendation or a finding of it and a milestone that names it as its reason yield no finding; without the record, and for a rule missing in another line, the finding stays; with a rule of the same number no reference to it is counted; in this repository the graph loses its 26 false references and keeps those a change makes to a rule in its other lines (graph); each new assertion having failed on the code as it was, unless it guards what held already, and the mutation of the repair caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M2, M4
- Observed after: M124
- Revises: doc_set — what the checker reads as the address of a rule (C175); graph — the references of a change that names a review (C175)

## M127 — A synchronization waits for a held file, and damaged notes are kept

- Priority: should
- Works after it: a person whose virus scanner or editor holds a file for a moment has `sync` bring everything in line as without the hold, keeps the readme written by hand, and is never told that a file which is there does not exist; one whose file stays held is told which file and why, and the next run does the rest; and notes whose file is damaged are still there after the next note is recorded
- Observed by: the fixture of a held file refuses reading alone, and the four cases of kernel.15 over a file that can never be read — the version, the live memory, the feedback notes, a readme of the project's own — pass with it and each fail when the waiting reader takes a file it could not read for a missing one, which they did not before (kernel); the cases of sync.5 pass over the live memory, a readme without the marker, a file that carries the version, a documentation file and the source of a block, each held for a moment, after which the run ends as an undisturbed one does, and each refused to reading for the whole run, after which the run exits 1 with one line that names the file and the reason, the file is byte for byte as it was, and the next run leaves the project as an undisturbed one does (sync); the cases of diagnostics.5 over a damaged store pass, its setting aside refused for a moment and for the whole run (diagnostics); on Windows the holds of C176 and C177 by another program, half a second long, each end as an undisturbed run does; the body of `sync` relays the line of a run that ended on such a file (workflows), and the guide of `sync` says what the person does then (community); each new assertion having failed on the code as it was, unless it guards what held already, and the mutations of each repair each caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M5, M6, M7, M124
- Observed after: M126, M128
- Revises: kernel — the readers and the writer of `sync` join those that wait (C176), the fixture of a held file refuses reading alone (C178); sync — its readers, its one writer and how it ends on a file it may not read or write (C176); workflows — what the body of `sync` relays when the run ends so (C176); diagnostics — a damaged store of notes is set aside whole or left as it is (C177); community — the guide of `sync` and the changelog (C176, C177)

## M128 — The map gives each file to the component that names it

- Priority: should
- Works after it: a person who asks the map what a component is made of finds its own files there after each milestone, and has no changelog, guide or scenario of another component to take out by hand
- Observed by: the harness case of C181 passes: of three files that a task of a component at the project's root creates, the two that the row of another component names, one with its folder and one without, stay out of its row, and the one that no row names joins it; a second run changes no byte, and the cases over the recording of a milestone and over the audit of the map pass as before (doc_set); in a copy of this repository without their Done lines, M123 and M124 recorded again add no name to the row of `kernel`, where they add one and two on the code as it was; the changelog has its line (community); the new assertion having failed on the code as it was, and the mutation of the repair caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M2, M7, M124
- Revises: doc_set — what a standing row at the project's root gains (C181); community — the changelog (C181)

## M129 — A held file is named and keeps its content, and a wrong entry stops nothing

- Priority: should
- Works after it: a person whose registry names a folder, or a path that leads nowhere, has `sync` name that entry with its place and bring everything else in line; one whose file another program holds, by whatever kind of hold, is told which file to free and finds it as it was, the version, the live memory, their own instructions and their ignore file among them, and the next run goes on from it and not from an empty file; and notes that were damaged once are still there after a second damage
- Observed by: the cases of sync.3 pass: a folder registered as a file that carries the version, as a documentation file and as the source of a block, and a path that leads through a file, each beside sound entries, after which `sync` exits 0, names each with its place and has written the others (sync), the path through a file also on Linux, in a disposable container, where the system calls it by another name than on Windows; the cases of kernel.15 and sync.5 pass with the fixture of a held file refusing without a path, one for a read and one for a write refused for the whole run, whose line names the file (kernel); the cases of kernel.15 over a file that opens and refuses only the change of its content pass: the live memory, the goal, the version, the instructions of the project, its ignore file and a registered file are each byte for byte as they were, the fixture emptying the file as the system does when a call empties it at its opening, and the cases of a hold that ends after a moment pass as before (kernel); the case of two note stores damaged one after the other finds both texts whole, and the three cases of a damaged store pass with the name the copy has now (diagnostics); on Windows, with another program that locks the bytes of the live memory and shares the file, `sync` and the writer of the live memory each end with one line that names it, and with another program that shares a lock on the bytes, so that everybody may read the file and nobody write it, the five runs of C186 and one over the goal each leave the file whole and the next run ends as an undisturbed one does; the guide of `sync`, the changelog and the scenario of a held file say the same (community); each new assertion having failed on the code as it was, unless it guards what held already, and the mutations of each repair caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M5, M7, M127
- Revises: sync — an entry that cannot be used stops no other (C182); kernel — a path that leads through a file is an absent one (C182), a failure names its file and the fixture can refuse without a path (C183), a refused write empties no file and the fixture shows one that would (C186); diagnostics — each damaged store keeps its own copy (C184); community — the guide of `sync`, the changelog and the scenario of a held file (C182, C183, C184, C186)

## M130 — A component is recorded where its own files lie, and with no test

- Priority: should
- Works after it: a person who asks the map where a new component lies is led to its own folder, also when its first milestone wrote the changelog or a guide of another component, and later milestones add neither a foreign file nor a test to its row
- Observed by: the harness case of C185 passes: a task that creates a source file and the changelog, which the row of another component names, gives a new row at the folder of the source file that names it alone, and a task that creates the changelog alone gives a row that names it; the case of C187 passes: a milestone whose one task creates tests alone leaves the standing row of a component at the project's root as it was, while a new row built from tests alone names them; a second run changes no byte, and the cases over the recording of a milestone and over the audit of the map pass as before (doc_set); in a copy of this repository without its Done line, M127 recorded again adds no name to the row of `kernel`, where it adds five on the code as it was; the line of the changelog on the map holds for a new row and for a test too (community); each new assertion having failed on the code as it was, unless it guards what held already, and the mutation of each repair caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M2, M7, M128
- Revises: doc_set — what a new row takes and where it lies (C185), and that a standing row takes no test (C187); community — the changelog (C185, C187)

## M131 — A file that may not be made shorter is whole after the refusal

- Priority: should
- Works after it: a person whose editor, search or scanner has a file mapped into its memory just as the engine makes it shorter is told which file could not be written and finds it as it was, their own instructions, a registered `package.json` and the live memory among them, and never a file that holds the new text with the end of the old behind it; the next run goes on from it as if nothing had held it
- Observed by: the fixture of a held file refuses the cut to a smaller length alone, what was written before it staying in the file as the system leaves it, and the cases of kernel.15 with it pass: the live memory, the instructions of the project and a registered file that carries the version, each made shorter by its command and refused at the cut for the whole run, are byte for byte as they were, the command exits non-zero with a line that names the file, and the same command without the hold then ends as an undisturbed one does; a live memory refused at the cut for a moment alone ends as without the hold; the cases of kernel.15 and sync.5 over every other hold pass as before (kernel); on Windows, with another program that has the file mapped, the three runs of C189 each leave the file whole and the next run ends as an undisturbed one does; the scenario of a held file has the variant, and the guide of `sync` and the line of the changelog on a refused change, read again, hold for it as they stand (community); each new assertion having failed on the code as it was, unless it guards what held already, and the mutations of the repair caught, one that puts nothing back and one that cuts before it writes, while the cut to the old length of a file that had grown has no case, since only a write that ends in its middle, as on a full disk, reaches it, and kernel.15 leaves that outside (R15.F1); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M1, M7, M129
- Revises: kernel — what a write puts back when it is refused after it began, and the fixture that refuses the cut alone (C189); community — the scenario of a held file (C189)

## M132 — A review of a diff ends, and a repair keeps what worked

- Priority: should
- Works after it: a person who has a diff reviewed is told whether the work can be delivered, with the faults that stop it apart from the notes that do not; one who runs the review again has only what changed since judged, and is told that nothing did when nothing did; the finalization stops offering a review of what was reviewed; and a repair is recorded with what it must not break
- Observed by: the harness cases of session.12 pass, each refusal among them, and that of finalizer.8 with a reviewed working tree; the shipped-text cases pin the sentences of workflows.12, workflows.6 and roles.14, and the cases over the bodies, their ceilings and their links pass; in a disposable repository with an engine of this version, a diff of two files is opened, recorded and opened again: the second call names nothing and the record, one file is edited and that one alone is named, and after the commit nothing is; in this repository a diff of records alone is answered so; the guides of the review, of `fix` and of `ship`, the readme's command table and the changelog say the same (community); each new assertion having failed on the code or the text as it was, and the mutations of the script caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M7, M13, M131
- Revises: workflows — how a review of a diff ends and what a repeated one judges and what a repair must keep (C190); finalizer — when a review is offered (C190); session — what a review judged (C190); roles — a change that is stopped halfway (C190); community — the guides and the changelog (C190)

## M133 — A judged file is remembered rightly, and a failed review has a way out

- Priority: should
- Works after it: a person whose project lies in a subfolder of its repository is asked to review each change once and never told that an unread one was judged; one who reviewed the last edit alone still gets the whole branch reviewed before its pull request; one who takes a faulty change back gets the pass that ends the failed review; and a folder replaced by a file ends no review on Linux and macOS
- Observed by: the harness cases of session.12 pass, the new ones among them: a project in a subfolder with a file of the same name above it, a committed unread line judged near and then wide with the offer of the finalization in between, a folder replaced by a file, and a refusal of the system that is no missing file; the last two pass in a Linux container too, where the folder's case fails on the code as it was (session); the shipped-text case pins the sentences of workflows.12, and in a disposable repository a review fails, its change is undone and the record that follows ends the call with `Newest: R2 — pass` (workflows); the guide of the review and the changelog say the same (community); each new assertion having failed on the code or the text as it was, unless it guards what held already, and the mutation of each repair caught; the next `review-scope` in this repository names only what changed since `reviews/R18.md`; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M7, M13, M132
- Revises: session — where the ids of a project in a subfolder are read (C191), what a file was judged from (C192), a path that leads through a file (C194); workflows — a failed review whose faults are gone (C193); community — the guide of the review and the changelog (C192, C193)

## M134 — A commit is not offered while the review of the work failed

- Priority: could
- Works after it: a person whose diff failed its review is offered the repair of that review, or a new review once the work changed, and never the commit, until a review passes
- Observed by: the harness case of finalizer.8 walks a failed review: `fix R{n}` in the place of `ship commit`, also beside a handoff to `fix`; neither once a change names the review; `review diff` alone once a file changed; both the commit and nothing of the review after one that passes; the cases of finalizer.8 for a project never reviewed pass as before (finalizer); the guide of `run` and the changelog say the same (community); each new assertion having failed on the code as it was, unless it guards what held already, and the mutations of the change caught; the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M133
- Revises: finalizer — what is offered while a review failed (C195); community — the guide of `run` and the changelog (C195)

## M135 — A feedback draft holds no part of a path

- Priority: should
- Works after it: a person who sends the engine a report no longer finds a part of their folders or their name in it, where a folder name holds a space or is not written in Latin letters
- Observed by: the harness case of diagnostics.5 with paths that hold spaces passes, the case of EF-8 with it, and `feedback draft` of a note whose text holds such a path prints no part of it
- Needs: M1, M7
- Revises: diagnostics — what a draft removes and where a path ends (C197); community — the changelog (C197)

## M136 — A feedback draft holds no secret whose name is marked up

- Priority: should
- Works after it: a person who sends the engine a report no longer finds a password or token in it where its name is in bold, in quotes or part of a longer one
- Observed by: the harness case of diagnostics.5 over the written forms of a name passes, those of the paths and of EF-8 with it
- Needs: M1, M135
- Revises: diagnostics — what tells a password or token (C198); community — the changelog (C198)

## M137 — The manager of a run knows its part and what each answer leads to

- Priority: should
- Works after it: a person whose run is built by subagents has every task reviewed by one that did not build it, loses no work when a builder stops, is refused or is touched by a neighbour, and finds in the live memory what really stands; a new session goes on with the task in flight and not with one that waits for another command
- Observed by: the harness cases of roles.3, roles.19, roles.41, roles.42, workflows.5 and workflows.44 pass, each new one having failed on the text as it was (roles, workflows); the case of session.8 with four tasks in flight passes, its three mutations caught (session); a run of four real changes of a library by real subagents, on the revised text, leaves the outcome of that library's own later tests as the real change left it; the guide of `run` and the changelog say the same (community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M7, M13
- Extends: roles — several builders in one tree and what comes back from a builder (C200)
- Revises: roles — the orchestrator's part and the bounds of a builder (C200); workflows — the routes of a run, the reach of the tool stance and who reviews (C200); session — an open line that takes a task out of flight (C199); community — the guide of `run` and the changelog (C199, C200)

## M138 — A run leaves no promise unchecked and no answered question standing

- Priority: should
- Works after it: a person whose run is built by subagents finds each promise of a task checked, the scenarios changed with the behaviour, and open items that say what stands now
- Observed by: the case of session.8 that replaces an open line passes, having failed on the code as it was, its mutations caught (session); the case of roles.19, roles.42, workflows.5 and workflows.22 passes, having failed on the text as it was (roles, workflows); the guide of `run` and the changelog say the same (community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M137
- Revises: session — an open line replaced where it stands (C201); roles — what the manager checks and who keeps the scenarios (C201, C202); workflows — a clause no check covers (C202); community — the guide of `run` and the changelog (C201, C202)

## M139 — The roles that write and judge work from one text, first part

- Priority: should
- Works after it: a person whose specification is reviewed gets each finding once, worded, corrected and reviewed again before the plan is named; one whose task is built has it changed wherever the units reach, and a review that fails for faults the change brings and for no older ones
- Observed by: the cases of roles.43, roles.44 and roles.45 pass, having failed on the text as it was (roles); the guides of `spec` and `run` and the changelog say the same (community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M138
- Extends: roles — who finds, who corrects and who owns a question (C203), what the coder and its reviewer hand on (C204)
- Revises: roles — the check a unit replaces, a user that may not be changed and where a stance is named (C204); community — the guides of `spec` and `run` and the changelog (C203, C204)

## M140 — The roles that run, test and diagnose work from one text

- Priority: should
- Works after it: a person whose run is built by subagents has free tasks built side by side, a builder that has read the rules behind its stack's rules, an open item whose command can help, a failed check that goes to the one who built the work, and a plan that holds what could overturn it and what it leaves behind
- Observed by: the case of doc_set.6 passes, having failed on the code as it was, its mutation caught (doc_set); the cases of roles.12, roles.15, roles.41, roles.42, roles.46, roles.47, workflows.4, workflows.5, workflows.6, workflows.18 and workflows.21 pass, having failed on the text as it was (roles, workflows); the guides of `run` and `task` and the changelog say the same (community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M139
- Extends: roles — the results of the quality gate and who gets each (C206), what a plan orders and records (C208)
- Revises: doc_set — what a pack holds (C205); roles — what starts together and what an open item names (C205), who works by the debugger's card (C207), the shapes of the work (C208); workflows — the milestone with an open item (C205), who repairs a failed check (C206), a contrary test in a repair (C207), the parts of a change, a split unit and a gap in the plan (C208); community — the guides of `run`, `plan` and `task` and the changelog (C205, C206, C207, C208)

## M141 — What a set says of people, and what of it cannot be read

- Priority: should
- Works after it: a person who asks for something that others will use finds in the product document who needs it, the one assumption that could sink it and how anyone will know; a component table with a key no address could name is told the row and the form of a key; the first step of every command reads the words of the person by a short text of its own and keeps a claim apart from a fact; a scenario is written with the behaviour it describes and walked before its task is done
- Observed by: the case of doc_set.2 on component keys passes, having failed on the code as it was, its mutation caught (doc_set); the cases of roles.32 and workflows.3 pass, having failed on the text as it was (roles, workflows); the case of roles.48 passes, having failed on the text as it was, and the pre-flight reports the fragment as listed (roles); the case of roles.49 and those of roles.17 and workflows.20 pass, the new one having failed on the text as it was (roles, workflows); the guides of `spec` and `simulate` and the changelog say the same (community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M140
- Revises: doc_set — the rows of a component table (C209); roles — what is known about people (C210), the review of a text for an agent and the input pass (C211), the scenarios (C212); workflows — the first version for a product that exists (C210), a run of the scenarios (C212); community — the guides of `spec` and `simulate` and the changelog (C209, C210, C211, C212)

## M142 — The experts are called on one condition, and the pages are brought in step before the record

- Priority: should
- Works after it: a person whose task changes only a schedule or a prompt gets the expert for it, and is asked before a run of a model that is billed; the pages a task makes false are corrected before it is recorded done, and a fault found on the way is not lost
- Observed by: the cases of roles.3, roles.18, roles.27, roles.28, roles.34, workflows.29, workflows.30 and workflows.37 pass, having failed on the text as it was (roles, workflows); the guide of `spec` and the changelog say the same (community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M141
- Revises: roles — the cards for services, data and models (C213), the docs specialist (C214); workflows — the conditions of the stances and the consent for what is billed (C213); community — the guide of `spec` and the changelog (C213)

## M143 — What leaves a product is named, and what installs it has an owner

- Priority: should
- Works after it: a person whose product sends data to another service reads in its specification what goes, to whom and what is left out, and an attempt shows it absent; nothing their product hands on tells about their own computer what its reader does not need; an installer is specified with what it leaves and what it checks, and a push that would publish by itself is asked about first
- Observed by: the cases of roles.26, roles.30, roles.31, roles.37, workflows.29, workflows.33 and workflows.38 pass, having failed on the text as it was (roles, workflows); the guide of `spec` and the changelog say the same (community); the whole regression run and the integrity check of the engine folder are clean after the version event
- Needs: M142
- Revises: roles — the security engineer (C215), the application, DevOps and tool engineers (C216); workflows — the conditions of their stances (C215, C216); community — the guide of `spec` and the changelog (C215, C216)
