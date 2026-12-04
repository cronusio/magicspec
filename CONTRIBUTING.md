# Contributing to magicspec

Thank you for contributing to **magicspec** (engine <!-- generated:version -->v4.0.35<!-- /generated:version -->).
This guide tells you, in order, how to report a bug, how to propose a change, how to run the repository's checks, what a pull request must contain, and which conventions a change follows.

## 1. Report a bug or propose a change

1. Search the open and closed issues for the same report.
2. Open the issue form that fits: **Bug report**, **Change proposal** or **Agent feedback**. Blank issues are disabled.
3. Report one bug or one proposal per issue.
4. For a bug, give the engine version (the content of `skills/magicspec/.version`), your host and operating system, the exact command you typed, numbered steps to reproduce, what you expected and what happened.
5. Use **Agent feedback** when an AI agent drafted the report. Its sections match the report an agent submits itself. To have one drafted, tell your agent what you want to report or wish for in the engine: it shows you the title and the body, and sends the report only after your yes.
6. Report a security vulnerability privately, as [SECURITY.md](SECURITY.md) says. Never open a public issue for it.

## 2. Set up the repository and run its checks

1. Install the Node.js version that `engines` in `package.json` requires.
2. Clone the repository and enter it:

    ```bash
    git clone https://github.com/cronusio/magicspec.git
    cd magicspec
    ```

3. Run the regression harness. It needs no installation and takes about ten minutes:

    ```bash
    node --test tests/engine.js
    ```

    If you changed JavaScript or JSON, also run the code checks (`pnpm install` once; see [docs/development.md](docs/development.md#the-toolchain)): `pnpm run lint` and `pnpm run typecheck`.

4. Check that the engine folder matches its integrity manifest:

    ```bash
    node skills/magicspec/scripts/executor.js update-engine-meta --check
    ```

5. Check that the linked agent files share one file:

    ```bash
    node scripts/validate-hardlinks.js
    ```

6. After you change anything inside `skills/magicspec/`, update the version and the manifest before you run the harness:

    ```bash
    node skills/magicspec/scripts/executor.js update-engine-meta
    ```

[Developing the Engine](docs/development.md) explains the layout, the command tables and the release.

## 3. Open a pull request

1. Branch from `master` and open the pull request against `master`.
2. Keep one change per pull request.
3. State what changed and why, and link the issue it answers.
4. Add a line to the `Unreleased` section of [CHANGELOG.md](CHANGELOG.md) for every change a user can see.
5. Add or update a harness case for every change in behaviour. A case that does not fail without your change does not prove it.
6. Update the documentation a user reads when the change alters a command, an option or a file.
7. Confirm that every check of section 2 passes before you request a review.
8. Expect the first review from an AI assistant that works the repository on behalf of the maintainers. It says so in each comment, and it merges a pull request only after the checks pass; a change to the shipped engine folder, the workflows or the release scripts always waits for a maintainer.

## 4. Follow the conventions

1. Follow the project's conventions, which govern how specifications, plans and the engine are changed and which the engine loads into each session. This guide does not copy them.
2. Write code, comments, documentation and commit messages in English.
3. Describe a behaviour change in a specification before you implement it: `/magicspec spec` records it, and `/magicspec status` shows where the work stands.
4. Keep the shipped engine folder, `skills/magicspec/`, free of anything that only maintains the repository.
5. Write JavaScript with JSDoc on every function, following the style of the file you edit.

### Commands

The engine is used through one command. This table is generated from the router.

<!-- generated:commands -->
| Command | Description |
| --- | --- |
| `/magicspec spec` | Creates, amends and checks specifications and the registry, from a raw idea through status promotion; it ends at the specification, and building it is `goal` |
| `/magicspec plan` | Plans and replans: which specifications are built in which phase, in what order, and what waits in the backlog |
| `/magicspec task` | Turns a planned phase into atomic tasks, tracks and verify lines, and keeps their recorded state in step with the plan |
| `/magicspec run` | Executes the planned tasks of the active phase, in parallel tracks when they are independent; a quoted change that alters no specified behaviour runs as one chore with its check |
| `/magicspec goal` | Pursues a goal through the pipeline without pausing between steps, stopping on a closed list of conditions and reporting once; the command for a change to behaviour |
| `/magicspec resume` | Continues interrupted work — a command cut off, a task in flight, a recorded goal — from its last checkpoint, and keeps session notes; not for where the project stands (`status`) |
| `/magicspec fix` | Triages and repairs reported defects: reproduces each, classifies it by a closed rule, repairs it with a regression check left behind; not for a revert (`ship revert`) |
| `/magicspec simulate` | Runs the product's user scenarios, live or traced and always labelled, each failed step a finding; `explore` derives them where none are written; not for scores (`measure`) |
| `/magicspec review` | Judges without changing: scores an idea, a specification or the plan through four lenses, or checks a diff through five passes, and writes only its record; not for auditing the records (`analyze`) |
| `/magicspec measure` | Scores health, security and performance, each against its baseline, and keeps the debt register; not for user scenarios (`simulate`) |
| `/magicspec guard` | Sets the advisory limits of a session: `careful` warns before a destructive command, `freeze` keeps edits inside a path, `off` clears them |
| `/magicspec ship` | Delivers finished work, one stage per call: `commit`, `push`, `pr`, `land`, `watch`, `release`, and `revert`, the one way back; not for building or repairing (`run`, `fix`) |
| `/magicspec docs` | Writes and checks the product's documentation, one kind per call: `sync`, `write`, `diagram`, `notes`, `migration`, `onboarding`; not for derived blocks (`sync`) |
| `/magicspec analyze` | Audits the project against its registry, rules and engine integrity, reverse-engineers specifications from code, and in its `graph` mode maps the specification knowledge graph; not for judging one change (`review`) |
| `/magicspec rule` | Adds, amends or removes a project convention in the constitution, global or per workspace, and keeps notes apart from the conventions |
| `/magicspec status` | Briefs a session on where the project stands, read-only; `retro` renders a retrospective, written only with `save` |
| `/magicspec migrate` | Moves a project from the earlier layout to this skill folder, or one 3.x workspace to the 4.0 document set: a dry run, one consent question, then the apply step |
| `/magicspec sync` | Brings derived state — registries, projections, graph, version anchors, registered documentation blocks — back in line with its sources, and reports what needs a judgement instead of settling it |
| `/magicspec help` | Lists the commands, explains one and offers to run one, in the host's choice form or in the chat |
<!-- /generated:commands -->

### Workspaces

This table is generated from the registry.

<!-- generated:workspaces -->
| Workspace | Description |
| --- | --- |
| engine | Magic SDD core engine logic, workflows, rules, and history. |
<!-- /generated:workspaces -->

## 5. Expected conduct

1. Be respectful and constructive in every issue, review and discussion.
2. Assume good faith, and ask when something is unclear.
3. Keep feedback about the work, never about the person.
