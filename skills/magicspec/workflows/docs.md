---
description: Workflow for the product's documentation — one kind per call: sync corrects what a change made stale and reports coverage, write, diagram, notes, migration and onboarding write the pages, and any page takes an HTML form on request; a page never names the project's own records.
---

# Docs Workflow

Writes and keeps the product's documentation, one kind per call. `sync` corrects the facts and diagrams a change made stale and reports coverage per feature and kind of page; `write` writes a page; `diagram` draws in the format the project already uses; `notes` writes the release notes between two references or for one feature; `migration` writes the guide for the breaking changes between two versions; `onboarding` writes the setup and contributing guides and the issue and pull-request templates. Any page takes an HTML form on request. A change to documentation only is this command, and a named document that `goal` is working toward is handed to it. Every page states what the code does, is checked against it, and names none of the project's own records: a product whose subject is itself a specification-driven process may name that process's commands and concepts as its features, and nothing else.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: One Kind
- The Kinds
- The HTML Form
- Report
- On a 4.0 Workspace
- Finalization Protocol (Mandatory)
- Docs Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Update the docs"*, *"The docs are out of date"*, *"Document this feature"*, *"Write the documentation for"*, *"Write a guide for"*, *"Draw a diagram of"*, *"Add a diagram to the docs"*, *"Write the release notes"*, *"What changed between these versions"*, *"Write a migration guide"*, *"Write the setup guide"*, *"Write the contributing guide"*, *"Add an issue template"*, *"Add a pull request template"*, *"Make an HTML version of the docs"*.

**Trigger:** `/magicspec docs [kind] [target] [--html]`. The kind is optional. Arguments:

- *(empty)* — `sync`; the report says so
- `sync [{page, folder or feature}]` — correct the facts and diagrams a change made stale, and report coverage; the whole documentation when nothing is named
- `write {feature or topic} ["{guidance}"]` — write one page about a feature or a topic; `--kind overview`, `guide` or `reference` chooses its kind, and the kind the feature lacks most is taken otherwise
- `diagram {subject}` — draw a diagram of a flow, a structure, a sequence, a state machine or a data model, in the project's own diagram format
- `notes {from}..{to}` — release notes for the changes between two references; `notes {feature}` — the notes of one feature since it appeared
- `migration {from} {to}` — the guide for the breaking changes between two versions (two tags, or two references)
- `onboarding` — the setup guide, the contributing guide and the issue and pull-request templates
- `--html` — the page or pages in HTML form as well (The HTML Form); on a page named alone, that page's HTML form
- `{workspace} …` — any of the above in a specific workspace

Examples: `/magicspec docs`, `/magicspec docs sync docs/export.md`, `/magicspec docs write "report export" --kind guide`, `/magicspec docs diagram "the request path of the importer"`, `/magicspec docs notes v1.4.0..v1.5.0`, `/magicspec docs notes "report export"`, `/magicspec docs migration v1.9 v2.0`, `/magicspec docs onboarding`, `/magicspec docs write "report export" --html`, `/magicspec docs {workspace} sync`.

**Scope:**

- **Ownership**: this workflow writes the product's documentation — the pages, diagrams, release notes, guides and templates, in the places the project keeps them — and nothing else. It never writes source code (a comment or a docstring is code), a test, a specification, the plan, a task, a rule or anything under the state folder, and it does not touch `CHANGELOG.md`, which belongs to `/magicspec ship release`. A defect found in the code while documenting it is reported and handed to `fix`, never repaired here.
- **Reads**: the project's code, configuration and manifests, its existing pages and their format, the history of version control (`git log`, `git diff`, `git show`, tags), the specifications on the topic (found by searching their text, then reading the matching sections) for what a feature is for, and the constitution. A missing record of an earlier stage is reported and never guessed.
- **Asks nothing**: an absent kind runs its default and says which (E7); a fork is decided by the Consequence Forecast and narrated as one `[DR]` line (DA-4, DA-10).
- **Pipeline**: `docs` sits beside the pipeline and after it: it documents what `run` and `fix` built, and `ship` carries the pages out. One stage per invocation: this workflow ends by reporting and naming one next command, and never starts it.
- **Finalization**: after the pages are written and the report printed, run `node scripts/executor.js finalize --workflow=docs --workspace={active-workspace}` and display output verbatim. Never auto-commit. The finalization is the engine's own act, not a write of this workflow: it updates the session state. See `workflows/docs.md §Finalization Protocol`.

## Argument Routing

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Sync** of the whole documentation; narrate `[DR] Taking sync — no kind named. (Override: /magicspec docs {kind})` |
| `sync`, `write`, `diagram`, `notes`, `migration`, `onboarding` | The keyword, unquoted | **That kind** |
| a path of an existing page or folder, or a feature | After `sync` | **The target** of the sync |
| a feature or a topic, in words | After `write` or `diagram` | **The subject** of the page |
| `{from}..{to}` or a feature | After `notes` | **The span** of the notes: a range of two references, or one feature |
| two references | After `migration` | **The two versions** |
| `--kind overview`, `--kind guide`, `--kind reference` | With `write` | **The kind of page** |
| `"{text}"` after a kind | Quoted text | **Guidance**: the reader, the angle or the emphasis |
| `--html` | The flag | **HTML form** as well (The HTML Form) |
| `{workspace} …` | First token is a workspace | **Scoped**: the same, in that workspace |

> **Disambiguation**: a single unquoted word that matches both a workspace and a kind → workspace takes priority; force the kind by writing `docs {kind}` after the workspace. A word that is neither a kind, a workspace nor a target of a kind is reported in one line and nothing is written.
> **A directive about order or membership** ("postpone", "plan the docs") is not this workflow's: name `/magicspec plan` with it as the one next step and write nothing.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5). Quoted guidance runs the pass; a kind, a path, a feature name, a reference, a version, a workspace and the flags are names and run none.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js resolve-workspace --command docs [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace and print its `Narration:` line once.
2. **Rules First**: read the constitution (`RULES.md`, global and workspace) and `STATE.md` before writing; a rule about documentation is applied and cited when a page is held to it. `Blockers` and `Blocking Constraints` are acknowledged as in `run.md`.
3. **Auto-Init**: if `.magicspec/` or system files are missing, silently execute `references/init.md` (do not prompt the user).
4. **Logic Guards**:
   - **Documents what is built**: a page states what the code does, read from the code, the configuration and the product run in a safe form. A feature a specification states and the code does not have yet is not documented as working: it is listed as `not built` in the report. Where a specification and the code disagree, the page follows the code and the disagreement is reported.
   - **Every fact checked**: a command, a flag, an option, a setting, a path, a name, a version and a figure on a page is checked against the code or the output of the command, and a diagram's every node and edge against the code it draws. A command a page tells the reader to run is run in a safe form (read-only, or in a disposable checkout that is removed afterwards) or read from the code that defines it; one that can be checked neither way is not written, and is listed `unchecked` in the report. Nothing is written from memory or from a specification alone.
   - **Docs only**: only documentation is written (Scope: Ownership). A page that would need a change of code to be true is not written untrue; it is reported with `fix` or `run`.
   - **The project's own voice**: a page takes the language, the tone, the structure, the heading style, the file format and the place of the pages the project already has; where it has none, the plain Markdown of a `docs` folder, with a short README as its entry, and the choice is one `[DR]` line.
   - **Containment**: every page is a product file, so it never names the project's own records — a task identifier, a phase designator, `PLAN.md`, `TASKS.md`, `INDEX.md`, `RULES.md`, a specification file name, a path into the state folder, and on a 4.0 workspace an address or a short form of the set (`CONSTITUTION.md` §6; `references/rules/containment.md`). One exception: a product whose subject is itself a specification-driven process may name that process's commands and concepts in its pages as its features, the kind of record and never an instance of this project's own. The subject is read from what the product is — its specifications and its own README — and never from a page's wish to cite; a product that only uses a specification-driven process is not one, and its pages keep the rule whole. A page written for such a product is held to the same test as any other: a sentence that describes what the product does for its users reads the same once the state folder is gone. The scaffold is never wired into the project's build, packaging or continuous integration, and documents the project builds from are never read from the state folder.
   - **No secrets and no private data**: a key, a token, a password or a private address found in code or configuration is never copied onto a page; an example uses a placeholder that cannot work. A command that needs a shared, staging or production system is not run for a page.
   - **Corrects, never guesses**: `sync` changes only the statements that are wrong and the diagrams that no longer match, keeping the rest of a page as written; a statement it cannot verify either way is left as it was and listed `unchecked`.
   - **One Stage**: after the report, end the invocation. The next stage is named, never started.
5. **Engine Integrity (C14)**: if this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: One Kind

```mermaid
graph TD
    A[Trigger: docs] --> B[1 Resolve the kind and find the documentation]
    B --> C[2 Find the facts in the code]
    C --> D[3 Run the kind]
    D --> E[4 Check every fact and scan the pages]
    E -->|a fact fails| F[Correct it or list it unchecked]
    F --> E
    E --> G[5 HTML form, on request]
    G --> H[Report and the one next command]
```

### Steps

1. **Resolve the kind and find the documentation**. Read the constitution and `STATE.md`. Find where the project keeps its documentation (a `docs` folder, a README, a wiki folder, the hosting's template folders, the configuration of a documentation generator), the format and the language of its pages, the diagram format they use and the place its release notes already take. The kind named, or `sync` by default.
2. **Find the facts in the code**. For the feature or the span of the kind: its commands, options, settings, interfaces, data and behaviour, read from the code and from a run in a safe form; what it is for, from the specifications on its topic, found by searching their text. The features of the product are the ones its specifications name; where they name none, its public surface — the commands, the endpoints and the exported interfaces.
3. **Run the kind** (The Kinds below). Each kind writes only pages.
4. **Check every fact and scan the pages**. Check each statement as Core Invariant 4 states, correct or drop what fails, and list what could not be checked. Then scan the text of every page written or changed for the classes of `references/rules/containment.md` — with its one exception applied as Core Invariant 4 states it — and remove what is found. Nothing is reported as done with a failing fact or a leak in it.
5. **HTML form**, only on `--html` (The HTML Form).

## The Kinds

### sync

1. **Scope**: the target named, or the whole documentation. The facts that can be stale are found from the change: the files changed since the pages last changed (`git log` and `git diff` since the last commit that touched them, or since the last tag when the pages are untracked), then every page that names a changed command, option, setting, interface, path, name or figure, and every diagram that draws a changed part.
2. **Correct**: each stale statement is corrected where it stands and each stale diagram is redrawn in its own format, keeping the page's wording elsewhere. A page that is now wrong as a whole is not rewritten: it is listed, with `write` named for it.
3. **Coverage**: the features of the product against the kinds of page. A feature is covered by an `overview` (what it is for), a `guide` (how to do a task with it), a `reference` (every command, option and setting of it) and a `diagram` where its structure or flow is not obvious from words. Each cell is `present`, `stale` (a fact of it is wrong and was corrected) or `missing`. The project-level pages follow: the setup and contributing guides, the release notes of the last version and, when the last version broke something, its migration guide.
4. Sync writes no page that did not exist: a `missing` cell is reported with the `write` that fills it.

### write

One page about a feature or a topic, of the kind asked, or of the kind the feature lacks most (an `overview` before a `guide` before a `reference`). Its shape is the project's own for that kind. An overview says what the feature is for and what it does; a guide takes a reader through one task, step by step, each command and result checked; a reference lists every command, option and setting with its default and effect, from the code. The reader is the project's user unless the guidance names another. The page is placed where the project keeps pages of that kind and linked from the page that lists them. A page that would repeat an existing one is not written; the existing page is corrected and named.

### diagram

A diagram of the subject, drawn from the code: a flow, a structure, a sequence, a state machine or a data model, whichever the subject calls for. The format is the one the project's pages already use (Mermaid, PlantUML, Graphviz, an image the project renders); with none, Mermaid in a fenced block of Markdown, which most hosting renders (`[DR]`). Each node and edge is a thing the code has, named as the code names it; a diagram that cannot be drawn from the code is not drawn from imagination. It goes into the page it illustrates, or into a page of its own listed from the pages that name it, and a changed diagram is redrawn in place rather than added beside the old one.

### notes

- **A range** `{from}..{to}`: the release notes for the changes between two references. The changes are read from the commits and merged pull requests of the range, then grouped for the reader — *Added*, *Changed*, *Fixed*, *Removed* and, first when there is one, *Breaking* — in plain words about what a person using the product sees, never a commit subject copied. A change with no effect on a user (a refactoring, a test, a build change) is left out. A breaking change is stated with what to do and points to the `migration` guide when one exists.
- **A feature**: the notes of one feature since it appeared — when it arrived, what changed in it at each version, what was removed — read from the history of its code.
- **The place**: where the project keeps release notes, or, when it has none, a page named for the version in the documentation folder (`[DR]`). The notes never go into `CHANGELOG.md`, and the commits of the range may name a task or an address as git metadata but the notes never do.

### migration

The guide for the breaking changes between two versions. The two are compared in a disposable checkout of each (`git worktree`, removed afterwards; the working tree is never switched): the commands and their options, the settings and their defaults, the interfaces and their signatures, the formats of files and data, the minimum requirements, and what was removed. Each breaking change is one entry — what changed, who is affected, the before and the after, and the steps that move from one to the other — ordered by how many users it affects, with the steps checked. A change that breaks nothing is left out; a pair of versions with no breaking change gets one line that says so and no guide. A guide is written for the span of versions as named, never extended to versions the person did not name.

### onboarding

- **The setup guide**: the requirements, how to get the code, install, configure, run and test it, each command found from the project's own manifests, scripts and continuous-integration files and run in a disposable checkout; a step that fails there is a finding and is reported with `fix`, never written around.
- **The contributing guide**: how to propose a change — the branch and commit conventions the project's history shows, the checks its continuous integration runs and how to run them locally, how a change is reviewed. It states only what the project enforces or shows.
- **The templates**: the issue templates and the pull-request template, in the place the project's hosting reads them from (for a hosting that uses `.github`, `.github/ISSUE_TEMPLATE/` and `.github/pull_request_template.md`); a bug report asks for what a maintainer needs to reproduce, a pull request asks what changed and how it was checked. A template already there is corrected, not replaced.
- A page written for onboarding names no step of this engine as a requirement of the project (Core Invariant 4), unless the product is the exception's.

## The HTML Form

On `--html` each page written or corrected is also rendered as a standalone HTML file next to its Markdown source, in the folder the project's pages already render to, or an `html` folder beside the pages when it has none. The file is self-contained: its style is in the file, it loads no script and no outside resource, and every link between pages points at the HTML files. The Markdown stays the source and is the page that is corrected by the next `sync`; the HTML is regenerated each time and is never edited by hand. `docs --html` with a page named renders that page and changes nothing else.

## Report

End the invocation with one report in this layout, then the finalization output:

```plaintext
[Docs] {kind} — {what it did, in one line}
  Pages: {n} written, {m} corrected — {the paths}
  Facts: {k} checked, {u} unchecked, {b} not built
  Coverage: {covered} of {cells} cells present — {s} stale and corrected, {x} missing
Next: {one command}
```

The `Coverage` line is printed by `sync`, followed by the table of features against kinds of page, one row per feature; the other kinds omit it. `Facts` lists each `unchecked` and `not built` item by name below the line when there is one. A kind that wrote nothing says why as its first line. The `Next:` line is exactly one command, named and not started: after a kind that wrote or corrected pages, `/magicspec ship commit`; after a `sync` that found a missing cell and left nothing stale, `/magicspec docs write {the feature with the most missing cells}`; when a defect of the code was found or a step of a guide failed, `/magicspec fix "{the defect}"`; when a feature is stated and not built, `/magicspec run`. A kind with nothing to hand on ends `Next: nothing to hand on — {the statement}` and names no command.

## On a 4.0 Workspace

Taken when the resolved workspace's entry in `workspace.json` carries `"format": "4"`; the notes below refine the steps above, and every other section of this body applies unchanged. On any other workspace this section is skipped.

The features and their purpose are read from the units of the set, found by searching their text and read at the matching unit; a set has no registry and no `STATE.md`, and `memory/state.md` takes the place of `STATE.md`. A page never cites a unit by its address or a file of the set, and the short forms and the files of the set are forbidden on a page as `CONSTITUTION.md` §6 states for a project that holds one — except, for a product whose subject is itself a specification-driven process, the commands and concepts of that process named as features. A commit that carries the pages may name an address as git metadata, as `ship` states.

## Finalization Protocol (Mandatory)

After the report and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=docs --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with version bump + CHANGELOG entry) or `⏭️ No significant changes detected`. A page is a product file in a place the project chooses, so no fixed path names it and the usual result is the skip, which lists `(none)`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line of the pipeline state — advice for whoever chooses the model, never a warning and never a condition of running. The report's own `Next:` line stays the command this stage names; where the two differ, follow the report's. The finalization commits nothing.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/workspace.json`.

## Docs Completion Checklist

```
Docs Workflow Checklist — {kind}
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Input Pass: quoted guidance passed through `@role:prompt-engineer`; kinds, paths, feature names, references, versions and flags ran none
  ☐ An absent kind took its default (`sync`), and the one `[DR]` line said so; nothing was asked
  ☐ The constitution and `STATE.md` read; the project's documentation, its format, language and places found before any page was written
  ☐ Every fact on a written or corrected page checked against the code or a safe run; each diagram's nodes and edges against the code; what could not be checked is listed `unchecked` and was not written; a feature stated and not built is listed `not built` and was not documented as working
  ☐ Sync: stale statements and diagrams corrected in place, the rest of each page kept; coverage reported per feature and kind of page; no page created that did not exist
  ☐ Write: one page of the kind asked or the kind most lacking, in the project's own shape and place, linked from the page that lists its kind
  ☐ Diagram: drawn in the project's own format (Mermaid when it has none) from the code, placed in the page it illustrates or listed from the pages that name it
  ☐ Notes: grouped for the reader, breaking changes first and pointed to the migration guide, nothing written into `CHANGELOG.md`
  ☐ Migration: the two versions compared in disposable checkouts, never in the working tree; each breaking change with who is affected, before and after, and checked steps
  ☐ Onboarding: setup commands run in a disposable checkout; contributing guide limited to what the project enforces or shows; templates in the place the hosting reads them, an existing one corrected not replaced
  ☐ HTML form: only on `--html`, self-contained, no script or outside resource, regenerated and never edited by hand
  ☐ Containment: every written page scanned for the project's own records (task identifiers, phase designators, system files, specification file names, state-folder paths, addresses and short forms of a set) and none left; the one exception applied only to a product whose subject is a specification-driven process, naming its commands and concepts and no instance of the project's own records; the scaffold wired into no build, packaging or continuous integration
  ☐ No secret value or private address on any page; no command run against a shared or production system
  ☐ Only documentation written: no source, test, specification, plan, task, rule, `CHANGELOG.md` or state-folder file changed
  ☐ Report printed in the layout above; exactly one next command named and not started
  ☐ Finalization: `finalize --workflow=docs --workspace={active-workspace}` ran after the report and before this checklist, its output displayed verbatim; nothing was committed by it; a non-zero exit was a warning and blocked nothing
  ☐ Engine Meta: C14 bump performed if files of this skill folder were modified
  ☐ One stage: the next command was named and not started
  ☐ Engineer Posture (C25): decisions made and narrated; no "Go" prompts
  ☐ Decision Autonomy (C27): elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2, E4), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Pages written or corrected** → `/magicspec ship commit`: the pages are carried out of the working tree with the commit stage's checks.
- **A named document of a goal** → `goal` hands it here: a document a goal's acceptance names is written by this command, and the goal's step ends with its report.
- **A missing page** → `/magicspec docs write {feature}`: the `missing` cell with the most weight, named by `sync`.
- **A defect found in the code, or a step of a guide that fails** → `/magicspec fix "{the defect}"`: the page is not written around it.
- **A feature stated and not built** → `/magicspec run`: the work the specifications state is carried by `run`; the page follows once it exists.
- **Nothing to hand on** → end with the statement; a later `/magicspec docs sync` keeps the pages true after the next change.
