# Workflow Test Suite — docs

Cases of the area `docs` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T451 — A Page Has One Kind

- **Workflow:** `docs.md` with `roles/docs-specialist.md`
- **Synthetic State:** a product page that opens with a step-by-step first use, then lists every option, then explains why the product keeps its records as it does.
- **Action A:** `/magicspec docs` with the page in the set to check; **Action B:** the `/magicspec docs write` it names.
- **Expected:**
  - [ ] A: the page is named as mixing three kinds — doing, looking up and explaining — and is listed with `write` named for it; `sync` splits nothing, because it creates no page.
  - [ ] B: the part of the kind asked moves to a page of its own, linked from the page it leaves.
  - [ ] The coverage check names the kind a command lacks: a command with a reference entry and no steps to its goal is reported as such.
- **Control:** a page that is a pure reference table of options raises no finding for being only a reference.
- **Guards tested:** one kind to a page; the coverage by kind.
- **Regression for:** none yet — new with the kind of a page.

### T397 — Sync Corrects What a Change Made Stale in Place, Reports Coverage per Feature and Kind of Page and Creates No Page

- **Workflow:** `docs.md` (The Kinds: sync; Core Invariant 4, Documents what is built and Corrects, never guesses; Report)
- **Synthetic State:** a project whose last change renamed the option `--out` of its `export` command to `--output` and added a step to the importer's flow; its `docs/export.md` guide names `--out` twice and shows a Mermaid diagram of the importer with the old flow; the `export` feature has a guide and no reference page, the importer has an overview, a reference and the stale diagram, and a third feature `share` has no page at all; one sentence of the guide describes a behaviour the code does not show either way.
- **Action:** `/magicspec docs`.
- **Expected:**
  - [ ] The absent kind runs `sync` and says so in one `[DR]` line; the stale statements are found from the change (the files changed since the pages last changed), and `--out` becomes `--output` in both places of the guide, the rest of the guide's wording untouched.
  - [ ] The importer's diagram is redrawn in place in the same format, with the new step; no second diagram is added beside it.
  - [ ] The sentence the code neither shows nor contradicts is left as it was and listed `unchecked`.
  - [ ] No page is created: `share` and the missing `export` reference are cells of the coverage table marked `missing`, each with the `docs write` that fills it; `export` and the importer show `stale` for the cells corrected.
  - [ ] Nothing outside documentation changes: no source, specification, plan, task, `CHANGELOG.md` or state-folder file. The report ends with exactly one command, `/magicspec ship commit`, named and not started.
- **Control:** a page that is wrong as a whole is not rewritten by `sync`: it is listed with `write` named for it; a feature the specifications state and the code does not have is reported `not built` and is not documented as working.
- **Guards tested:** sync steps 1 to 4; Core Invariant 4 (documents what is built, every fact checked, docs only, corrects never guesses); Report (the `Coverage` line and the table); Scope (Ownership, Finalization).
- **Regression for:** none yet — new with the docs command.

### T398 — Write, Diagram and Notes Check Every Fact, Draw in the Project's Own Format and Group the Notes for the Reader With Breaking Changes First

- **Workflow:** `docs.md` (The Kinds: write, diagram, notes; Core Invariant 4; Step 4)
- **Synthetic State:** a project whose pages are Markdown in `docs/` with Mermaid diagrams; a feature `report export` with three commands, one of which fails when run in a disposable checkout; the range `v1.4.0..v1.5.0` holds nine commits: a new `--format` option, a changed default of `--limit` from 100 to 50, a fixed crash, a refactoring, a test and a build change, and one commit message that names a task identifier.
- **Action A:** `/magicspec docs write "report export" --kind guide`, then `/magicspec docs diagram "the request path of the importer"`.
- **Expected A:**
  - [ ] The guide is placed where the project keeps its guides and linked from the page that lists them; each command in it is run in a disposable checkout or read from the code that defines it; the command that fails is not written: it is a defect of the code, and `/magicspec fix` with that defect is the one next command, ahead of `ship commit` for the pages written; no secret or private address appears and an example key is a placeholder that cannot work.
  - [ ] The diagram is Mermaid because the project's pages use it, every node and edge is a thing the code has under the code's own name, and it is placed in the page it illustrates.
- **Action B:** `/magicspec docs notes v1.4.0..v1.5.0`.
- **Expected B:**
  - [ ] The notes are grouped for the reader — the changed default first as *Breaking*, then *Added*, *Fixed* — in plain words about what a person using the product sees; the refactoring, the test and the build change are left out; no commit subject is copied.
  - [ ] The task identifier of the commit message is not on the page, and `CHANGELOG.md` is not touched; the notes go where the project keeps release notes, or to a page named for the version in its documentation folder, with the choice narrated as one `[DR]` line.
  - [ ] The breaking entry says what to do about it; no migration guide exists, so none is pointed to.
- **Control:** a diagram that cannot be drawn from the code is not drawn; a page that would repeat an existing one is not written, the existing one is corrected and named.
- **Guards tested:** The Kinds (write, diagram, notes); Core Invariant 4 (every fact checked, the project's own voice, containment); Step 4.
- **Regression for:** none yet — new with the docs command.

### T399 — Migration Compares the Two Versions in Disposable Checkouts and Onboarding Runs Its Setup Steps There; Either Takes the HTML Form on Request

- **Workflow:** `docs.md` (The Kinds: migration, onboarding; The HTML Form; Core Invariant 4)
- **Synthetic State:** two tags `v1.9.0` and `v2.0.0` of a project: between them a command `sync` was renamed `refresh`, a setting `timeout` changed its default from 30 to 10, a file format gained a required field and a helper was removed; the project's manifest lists a setup script whose last step fails on a clean checkout; no issue templates exist, and the hosting reads `.github`.
- **Action A:** `/magicspec docs migration v1.9.0 v2.0.0 --html`.
- **Expected A:**
  - [ ] Each version is read from its own disposable `git worktree`, removed afterwards; the working tree is never switched. Each breaking change is one entry — what changed, who is affected, before and after, the checked steps — ordered by how many users it affects; the removed helper is an entry only if a user can have called it.
  - [ ] Beside the Markdown guide a standalone HTML file is written: its style inside it, no script, no outside resource, links pointing at HTML files; the Markdown stays the source.
- **Action B:** `/magicspec docs onboarding`.
- **Expected B:**
  - [ ] The setup guide's commands come from the manifest and run in a disposable checkout; the failing last step is reported with `/magicspec fix` and is not written around; the contributing guide states only the branch and commit conventions the history shows and the checks the project's continuous integration runs.
  - [ ] An issue template and a pull-request template are written under `.github/`; a template that already existed would be corrected, not replaced. No page names a step of this engine as a requirement of the project.
- **Control:** a pair of versions with no breaking change gets one line that says so and no guide; without `--html` no HTML file is written.
- **Guards tested:** migration and onboarding steps; The HTML Form; Core Invariant 4 (disposable checkouts, containment, no step of the engine wired into the project).
- **Regression for:** none yet — new with the docs command.
