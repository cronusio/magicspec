---
description: Workflow for analyzing existing projects, generating initial specifications and mapping the specification knowledge graph.
---

# Project Analysis & Ventilation Workflow

Audits a project against its document set, and writes the set from the code of a project that has none. Its graph mode builds, analyzes and visualizes the specification knowledge graph; `graph` is the alias of that mode.

**Triggers**: `/magicspec analyze [arg]`, "Ventilate", "Analyze project", "Scan project", "Re-analyze"; for the graph mode `/magicspec analyze graph` and its alias `/magicspec graph`.
**Examples**: `/magicspec analyze`, `/magicspec analyze {workspace}`, `/magicspec analyze "check API coverage"`, `/magicspec analyze {workspace} "focus on tests"`, `/magicspec analyze graph`.

**Contents:**

- Entry
- Core Invariants (Mandatory)
- Argument Routing
- Workspace Resolution
- Operational Logic: Scan & Infer
- Modes: Analysis vs. Re-Analysis
- Advisory Report — Findings Schema
- Engine Snapshot Update (Mandatory, All Modes)
- Advisory Report — Recommendations Format
- Reporting & Dispatch
- Graph Mode
- Task Completion Checklist
- Handoffs

## Entry

Performs a deep "Ventilation" scan: drift between the documents and the code, requirements no task observes or no scenario checks, engine metadata integrity, advisory recommendations.

**Triggers:** `/magicspec analyze [arg]`, *"Ventilate"*, *"Analyze project"*, *"Scan project"*, *"Re-analyze"*.

**Trigger:** `/magicspec analyze [arg]`. Arguments:

- *(empty)* — full analysis of the workspace the chain chooses
- `{workspace}` — scoped analysis with structural integrity checks
- `"text"` — focused analysis on a specific area/concern
- `{workspace} "text"` — focused analysis within a workspace
- `first-time` — writes the set of a workspace with code and no `product.md` from the code (Mode A, the reverse mode); Mode C recommends it for such a workspace
- `graph` — the specification knowledge graph of every workspace: its build, its communities and its advisory (Graph Mode); `/magicspec graph` is the alias of this form
- `graph visualize` — the same, and the interactive page `.magicspec/.graph/graph.html` besides

Examples: `/magicspec analyze`, `/magicspec analyze {workspace}`, `/magicspec analyze "check API"`, `/magicspec analyze docs "focus on examples"`, `/magicspec analyze graph`, `/magicspec analyze graph visualize`.

1. **Analyze & Ventilate**: run the steps below for the mode the arguments select.
2. **Report**: provide a consolidated report of findings and suggested repairs.
3. **Advisory**: append actionable recommendations for spec quality, coverage, and structure improvements.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command analyze [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
2. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
3. **Read-Only for the documents and project code**: the audit writes no document of the set (`product.md`, `rules.md`, `plan.md`, `changes.md`, `spec/`, `stack/`, `memory/`) and no project source; a change to what the documents say goes through the command the report names. Only the reverse mode writes the set, and it changes no product file. Engine-config artifacts (`workspace.json`, wiki) may be auto-repaired for deterministic mechanical drift — narrate each fix with a `(Revert: git restore {file})` note.
4. **Depth Control (Safety)**: Before scanning:
   - **<50 files**: auto-scan.
   - **50-500 files**: scan Full; narrate `[DR] Full scan — {N} files. (Override: /magicspec analyze "{focus}")`.
   - **>500 files**: choose Focused or Quick by the Consequence Forecast (DA-10) — either one, if wrong, costs one re-run, so the evidence decides: Focused when the invocation, the workspace `scope` or the graph's largest unaccounted module names a focus under 500 files, Quick otherwise. Narrate `[DR] {Focused|Quick} scan — {N} files (DA-10); worst case if wrong: one re-run. (Override: /magicspec analyze "{focus}")` and proceed. Nothing is asked.
5. **Gitignore Safety**: If `.gitignore` exists in project root or active workspace, the agent MUST read and apply its patterns before any scan. Files/directories matching these patterns (e.g., `node_modules/`, `.venv/`, `dist/`) are strictly out-of-scope for all analysis modes (A-D) and Mode C Project Ventilation.
6. **Engine Integrity**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Argument Routing

Parse `[arg]` to determine analysis mode:

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Full Analysis**: resolve workspace via §Workspace Resolution, then Mode C |
| `first-time` | Reserved keyword, unquoted and not a workspace name (also `{workspace} first-time`) | **First-Time Analysis**: Mode A directly, without the Mode C precedence. If the workspace already holds `product.md`, Mode B runs instead |
| `graph` | Reserved keyword, unquoted and not a workspace name; `/magicspec graph` arrives here as this form | **Graph Mode**: no workspace is resolved and no Mode A to D step runs |
| `graph visualize` | The keyword and the word `visualize` | **Graph Mode** with the interactive page |
| `{workspace}` | Matches a workspace name in `workspace.json` | **Workspace Analysis**: Mode C scoped to that workspace |
| `"check API coverage"` | Quoted text, or text of several words that matches no workspace name | **Focused Analysis**: Mode D — interpret text as focus directive |
| `{workspace} "focus on tests"` | First token is workspace + remaining is quoted text | **Workspace + Focus**: Mode D scoped to workspace |

> **Disambiguation**: a single unquoted word that matches both a workspace name and a focus keyword → workspace takes priority. Force focus interpretation by quoting: `/magicspec analyze "{workspace}"`. The same holds for `graph`: a workspace of that name is analyzed, and the graph mode is `/magicspec analyze graph` with the word unquoted and no such workspace, or the alias `/magicspec graph`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked. `graph` and `visualize` are names and run none.

## Workspace Resolution

> See [context.md](../references/context.md), which applies as a whole.
> After resolution, the workspace's `scope` array from `workspace.json` is applied as the scan boundary (equivalent to `MAGIC_WORKSPACE_SCOPE`). No `scope` field → scan the full project.

## Operational Logic: Scan & Infer

### 1. Stack & Structure

Identify tech stack via config files (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`, etc.). Build a high-level map using directory listing (depth 2 default; extend to depth 3 only for monorepo root directories with nested `packages/` or `apps/`).
**Gitignore Filtering**: apply the Gitignore Safety filters (Core Invariant 5) *before* building the map so build artifacts and ignored dependencies do not leak into architecture inference or coverage check.
**Isolation**: if `MAGIC_WORKSPACE_SCOPE` is defined, restrict scanning strictly to the specified directory paths.

### 2. Architecture Inference

| Pattern | Indicators |
| --- | --- |
| **MVC** | `controllers/`, `models/`, `views/` |
| **Clean** | `domain/`, `application/`, `infrastructure/` |
| **Feature** | `features/`, `modules/` |
| **Monorepo** | `packages/`, `apps/`, workspace configs |
| **API** | `routes/`, `handlers/`, `middleware/` |
| **UI** | `components/`, `pages/`, `hooks/` |

### 3. Module & Convention Detection

Group code by domain. Extract implicit conventions from configs (`.eslintrc`, `tsconfig.json`, `ruff`, etc.): the reverse mode records them as rule units of the stack, and an audit reports a convention no rule states as a candidate, never writing it.

## Modes: Analysis vs. Re-Analysis

Mode A writes the set from the code; Modes B, C and D are the audit of a set that exists. The audit writes no document of the set. A workspace with no `product.md` has nothing to audit: report it, narrate `[DR] Next: /magicspec analyze first-time — the workspace has no documents. (Override: stop here)` and stop. Mode A never starts inside the same invocation — the user may only want the audit — and is entered only through the explicit `first-time` argument.

### Shared Pre-flight

`node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.

- `ok: true` → proceed.
- `ENGINE_INTEGRITY` warnings → Scope Filter (`init.md §1`). In-scope → **HALT**: *"Engine integrity failure. {the remedy the warning names}"* Out-of-scope → proceed silently.
- `DOC_SET` findings are the audit's subject, not a reason to halt.
- A registered workspace has no folder → the layout repair (Mode C, step 13) comes first.
- Missing `.magicspec/` → silently execute `references/init.md` (do not prompt user), then resume.
- Unrecognized failure (`ok: false` with no matching category above) → **HALT**: *"Unexpected pre-flight failure: {raw output}. Investigate manually."*
- Apply Depth Control (Invariant 4): count source files and apply its thresholds before scanning.

### [Mode A] First-Time Analysis

*Trigger: `/magicspec analyze first-time` — the next step an audit narrates for a workspace with no `product.md`.*

`/magicspec analyze first-time` on a workspace with code and no `product.md` writes the set from the code, then replays its build against the code that exists. A workspace that holds `product.md` is not written this way (a change is `/magicspec spec`): Mode B runs instead. A workspace with no code has nothing to read: say so in one line and name `/magicspec spec {workspace}`. Depth Control applies. No product file is changed.

1. **Documents**: write the neutral layer, its cross-stack review and the stack layer as `workflows/spec.md` §First Version states, with the code as the source: a unit states what the code does, a premise only the requester can confirm is an `Assumption`, and behaviour the code leaves in doubt or that no check can observe is an `- Open:` line. A rule of the domain — a calculation, a limit, a permission, a date on which something changes — is stated with its values, and the binding names the file and the symbol where the code decides it. What only a comment or a name claims is not a rule: the code decides, and a disagreement between the two is an `- Open:` line. What the code does and looks like a defect is not written as intended behaviour: it is an `- Open:` line that states what happens, why it looks wrong and the one question whose answer settles it. Code is called unused only when no dynamic call, configuration or outside caller can reach it; otherwise the line says that it could not be shown.
2. **Memory**: write the missing files of `memory/` from `templates/set/` without their comments and placeholder entries (`map.md` keeps its table header and no row); `mark-built` records into them and is the map's one writer.
3. **Plan and tasks**: write the milestones by `workflows/plan.md`, then the tasks of every milestone, one after another, by `workflows/task.md`; a task's `Creates` names the existing files it accounts for and its tests, and `node scripts/executor.js pack {task} --workspace={active-workspace}` runs for each.
4. **Replay in place of a build**: for each milestone in order, and each of its tasks after the tasks it is `After`, run every `Observe` of its `Done when` against the existing code. Only when all hold, record `- Done: {task} — {outcome}` in `memory/state.md`; an observation that fails or cannot run is an `- Open:` line on the unit it concerns, never a change of the code, and the task stays not done.
5. **Milestones**: when every `must` and `should` task of a milestone is done and its `Observed by` holds, run `node scripts/executor.js mark-built M{n} --workspace={active-workspace}`.
6. **Check and report**: run `check-docs` after each layer and after the replay, and `analyze-coverage` once at the end for the files no row holds; refresh the wiki; the report lists what was observed, what is open and what stays undescribed. Name `/magicspec spec {workspace}` for an open question, and otherwise the step the set waits for. The record: before the first write `checkpoint --start --command=analyze`, then `Checkpoint: audited`, `Checkpoint: dispatched` after each layer with its files, and `checkpoint --clear` after the report.

### [Mode B] Re-Analysis (Delta Mode)

*Trigger: the workspace holds a set and the invocation asks what drifted ("Re-analyze").*

The Shared Pre-flight, then steps 3 to 5 of Mode C (the set, the map against the code, and the behaviour that changed), and the Advisory Report on what drifted since the documents were written.

### [Mode C] Project Ventilation

*Trigger*: `/magicspec analyze`, `/magicspec analyze {workspace}`, "Ventilate", "Ventilate {workspace}".

> **Audit Policy**: this mode collects ALL issues (drift, gaps, violations) before reporting, an `ENGINE_INTEGRITY` warning in scope among them. Depth Control does not apply (Core Invariant 4 — Mode C is read-only; size is noted, not used to choose a scan mode). An unrecognized pre-flight failure halts here as in every mode; past it, report delivery is the only HALT point.

1. **Self-Check**: compare this skill folder against `.checksums`. (Non-halting audit.)
1a. **The checks that need no judgement**: run `node scripts/executor.js ventilate` once. Its lines are the findings of Router Parity, Phantom Commands, Setting Parity, Link Integrity (`BROKEN_LINK`), the workspace entry (`STRUCTURE`), Wiki Staleness, the Scope Blind-Spot, the bloat test of Rule Retirement, the unconditional classes of step 6 and points 1-3 of step 6a, as the steps below define them: take them as printed and do not run those checks again by reading. Judge only what it sets apart under `For the self-containment test:` — the contextual sub-list of step 6, one line a file — and what no script decides: points 4-5 of step 6a and the rest of each step.
2. **Engine Surface Audit**:
   - **Router Parity** (`ROUTER_DRIFT`): assert that the command table of `SKILL.md` and the files of `workflows/` name the same set of commands. A table row whose file is missing → finding `ROUTER_DRIFT {cmd}: missing workflows/{cmd}.md`; a file in `workflows/` with no table row → finding `ROUTER_DRIFT {file}: not in the command table` (advisory). Shared modules in `references/` (`context.md`, `init.md`) are not commands and are exempt.
   - **Phantom Commands** (`PHANTOM_COMMAND`): the converse check. Scan the shipped engine and documentation text — this skill folder, `docs/`, `README.md` — for `/magicspec {cmd}` command mentions and assert that each resolves to a row of the command table in `SKILL.md`. A mention that does not → finding `PHANTOM_COMMAND {file}:{line}: /magicspec {cmd} is not in the command table` (advisory). A token counts as a command mention only when it stands as its own word — preceded by whitespace, a backtick or an opening quote — so file paths such as `CONSTITUTION.md` are never read as commands; `{cmd}` is a lowercase word (a hyphen ends the token, so `/magicspec run`-executable reads as `/magicspec run`); developer-facing `magicspec-dev:*` names are exempt. Shared modules in `references/` are not commands, so they must not be advertised to the user as commands.
   - **Setting Parity** (`PHANTOM_SETTING`): the third direction of the same check — a promise made to whoever writes a value must have a reader. A *setting* is a key meant to change what the engine does: a key of the settings form `templates/settings.json`, or a dotted key path (`{section}.{key}`) that a line of the shipped text — this skill folder, `docs/`, `README.md` — names together with `settings.json` or `workspace.json`. Assert that each has a *reader*: a script under `scripts/` other than `lib/settings.js` that takes it through the settings reader (by its key, or by its section and then the key) or from the parsed file, or a rule of the constitution (`CONSTITUTION.md`, `references/rules/`) that names it. A comment or a message that only names the key is not a read. A setting without a reader → finding `PHANTOM_SETTING {file}:{line} → {key} has no reader` (advisory, non-blocking). The converse is allowed: a script may read a key no shipped file names. Environment variables and executor flags are outside this check.
   - **Link Integrity**: scan `.magicspec/` and the files of this skill folder for broken relative links (404 targets). Exclude `templates/` from resolution — its paths are placeholders that resolve only once a template is instantiated into a user project; the exclusion is by file role, not by whether a target string looks like a placeholder. Templates stay in scope for every non-resolving structural check.
   - **Workspace entry**: the folder `.magicspec/{workspace}/` exists and the `scope` paths of its `workspace.json` entry exist on disk. Report violations as `STRUCTURE`.
3. **The Set**: `node scripts/executor.js check-docs --workspace={active-workspace}`. Each finding is reported with the stage that owns it: `plan` for `plan.md` and what a missing milestone causes, `task` for a task file and what a missing task causes, `spec` for the rest, an open question included.
4. **The Map and the Code**: `node scripts/executor.js analyze-coverage --workspace={active-workspace}`. A requirement `unobserved` is owned by `task`, one `unchecked` by `spec`. A line `map:{key}: {path} is missing` or `{file}: no map row` is a finding owned by `spec`, which records what changed; the audit never edits `memory/map.md`. A missing path whose file moved is named with its new place (RESCUE).
5. **Drift**: where the code of a built unit changed since its revision was built (`git log` on the paths of its map row), say whether the behaviour the unit states still holds; a behaviour that changed is `→ /magicspec spec amend {address}`.
6. **SDD Reference Containment Scan (`SDD_REFERENCE_LEAK`)**: scan product files in scope (respect Invariant 5 gitignore filters; skip the `.magicspec/` subtree always) for SDD-layer references per `CONSTITUTION.md` §6. The engine folder (this skill) and the host copies generated from it are additionally skipped **in a consumer project only** — there they are a vendored, never-authored drop. **In this engine's own repository, do not skip them**: they are the product under active authorship (the same reflexive flip step 6a already makes for structural containment), so a task ID or a unit address inside a shipped script's comment is a leak here exactly as in any consumer's product file:
   - **Precondition — the engine's own authored files in this engine's own repository only**: those files are written *about* the SDD layer, so there an occurrence inside a fenced code block or inline code span is a mention, not a reference — it does not match any class below. **In a consumer project the precondition does not apply**: documentation points at a path or an ID by quoting it, so an occurrence inside a code span or a fence in a markdown product file is **reported** — in the contextual sub-list when the passage reads as an illustration of a forbidden form rather than a use of it, judged by the self-containment test (does the passage still make sense once `.magicspec/` is gone? A passage that stops making sense uses the reference; one that reads the same only shows what a leak looks like) — and is never silently skipped. When it is unclear which, report it. This governs the markdown case only; it does not reach a token quoted as a string literal in source (e.g. fixture data a test writes into a temporary workspace) or an example filename in plain prose — those are semantic, not syntactic, and stay judged by that same test rather than by any stripping step.
   - Match classes (unconditional): those `references/rules/containment.md` §Reference Rule lists as always — `.magicspec/…` paths, a task `M{n}.T{k}`, a binding unit `{key}.b{n}`, `map:`, `term:` and `asset:` addresses.
   - Match classes (contextual): after the self-containment test, the short unit forms and a document of the set named without the state folder — if the sentence stops making sense with `.magicspec/` absent, it is a leak; if it reads fine, it is domain vocabulary. Report contextual hits in a separate sub-list so the user can triage them apart from unconditional ones.
   - **Do NOT bind the scan to a fixed-width or bracket-only literal.** Matching only `[T-XXXX]` misses every bare reference and every two-digit number.
   - Exemptions: git metadata and contributor-facing docs that document the SDD workflow itself (the reference IS the content); and, in a product whose subject is itself a specification-driven process, the commands and concepts of that process named in its pages as features — never an instance of the project's own records (`references/rules/containment.md` §The One Exception).
   - Report each finding as `SDD_REFERENCE_LEAK {file}:{line} → "{matched token}"` — advisory severity (warning). Product files are NEVER auto-edited here: ventilation is read-only and owns detection, not repair.
   - **Remediation path** (state it whenever the finding count > 0): `→ /magicspec run "remove the engine's records from {files}"`, a chore, since no unit changes, done under the Coder role — the same role that owns the write-time gate. A leak report without this path is incomplete: the finding is otherwise unowned and re-accumulates.
6a. **Scaffold Boundary Check (`SDD_SCAFFOLD_COUPLING`)**: the SDD workspace and the engine directories are development-time scaffolding — erected around the work, never load-bearing for it. The falsifiable form is the **scaffold-removal test**: with `.magicspec/`, the engine folder (this skill) and the host copies generated from it deleted, the product must still build, test, run, and package. Step 6's token scan cannot see a failure of this kind, because structural coupling leaves no SDD identifier behind — a build script calling the engine names no task and no unit. Inspect five points:
   1. **Build & lifecycle manifests** (`package.json` scripts, `Makefile`, `pyproject.toml`, `Cargo.toml`, `build.gradle`, `Taskfile`, `justfile`, …) → flag any target invoking `executor.js`, a `/magicspec <command>` workflow, or a path into the engine folder.
   2. **CI/CD configs** (`.github/workflows/`, `.gitlab-ci.yml`, `Jenkinsfile`, …) → flag any build, test, or release step gated on the engine or on `.magicspec/` state.
   3. **Packaging / include lists** (`package.json` `files`, `MANIFEST.in`, Cargo `include`, `Dockerfile` `COPY`, `.dockerignore`, `.gitattributes` `export-ignore`) → flag `.magicspec/` or an engine directory present in a shipped artifact.
   4. **Product source and tests** → flag reads of `.magicspec/` or engine paths at build or runtime, and tests asserting on SDD artifact structure.
   5. **Product toolchain manifests** → flag a runtime or dependency present solely to execute the engine (a Node runtime added to a Python-only project is coupling even where no file names the engine).
   - **Consumer projects only.** In this engine's own repository the engine directories *are* the product; `.magicspec/` remains scaffolding here as everywhere, so only points 3-5 apply to it.
   - **Exempt**: the git pre-commit hook `init.js` installs. `.git/hooks/` is neither committed nor packaged, and gating a *commit* is not gating a *build*. It stays behind when the scaffold is deleted, so it disarms itself: with the engine folder absent it says so once and lets the commit through.
   - Report each finding as `SDD_SCAFFOLD_COUPLING {file}:{line} → "{integration point}"` — advisory, read-only, on step 6's terms. Severity is higher than a reference leak (a leak dirties a shipped artifact; coupling can stop it building at all), but the remediation owner is unchanged: state `→ /magicspec run "uncouple {files} from the engine"` whenever the count > 0.
   - The check is deliberately a five-point inspection rather than an actual deletion rehearsal: the engine knows no consumer's build command, and a read-only audit must not perform a destructive verification. The rehearsal stays available to the user as a manual confirmation.
7. **Prompt Quality & Multi-Angle Audit**: activate `@role:prompt-engineer` and `@role:project-auditor` to sweep existing AI-facing artifacts (units of the set, shipped rules, tasks, role cards, workflow bodies, templates, adapter instructions) for the six defect types of the card — contradictions, ambiguity, persona/tone drift, cognitive load, semantic coverage gaps, composition conflicts. Applies **Blind Multi-Angle Review** to cross-evaluate critical findings across safety, layer purity, extensibility, testability, and usability lenses. Findings flow into the common findings pool where `@role:project-auditor` severity-ranks them for the Advisory Report. Audit-mode findings are advisory only — no artifact is rewritten during ventilation (Actionable Guard preserved).
7a. **Cross-Artifact Coherence (`COHERENCE`)**: the audit finds after the fact what the specification check and the plan check find before finalization, across every registered workspace. Compare each unit, and the plan of each workspace, with the other artifacts of the same kind that share a mechanic with it — found by the names it introduces or uses (headings, code-quoted tokens, addresses, file paths, command names) and by the graph's neighbours, not only through the addresses it names. Search each name with `node scripts/executor.js memory-query "{name}"`, which ranks the sections that hold it and cites each with its lines; read the cited lines, not the file, before relying on a result. When the first line counts more matches than it showed, the list was cut: take the next page it names (`--offset`) or narrow the query (a more specific name, `--kind`) before treating the set as complete; when the query prints that the index is unavailable, search the text directly. Read only the matching sections; archives and retrospectives are never part of the set. A finding is exactly one of a *contradiction* (two statements in force cannot both hold), a *duplicate definition* (one mechanic defined in two places), an *interaction gap* (a consumer with no producer, a producer with no consumer, a mismatched shape, order or name) or, in plans only, an *ordering conflict* (work scheduled before what it depends on, or two plans changing one mechanic in ways that cannot both land). It cites the exact text of both sides with file and section and is reported as `COHERENCE {class} {file-a} §{x} ↔ {file-b} §{y}`. A contradiction that a change in `changes.md` declares as a supersession — naming each unit it replaces — is reported as `COHERENCE superseded`, not as a contradiction. Resolution takes the same options as before finalization and goes through the command the Advisory Report names: `→ /magicspec spec amend {file}` to amend one side, revise it or record a precedence decided by the Consequence Forecast as an `Assumption`, a duplicate becoming a link; `→ /magicspec plan {ws}` for a plan finding that needs no change of a unit. Findings flow into the common findings pool; no artifact is rewritten during ventilation (Actionable Guard preserved).
8. **Knowledge Graph**: run `node scripts/executor.js build-spec-graph`.
   - Report God Nodes (top 5 by degree): architectural hotspots whose units deserve the closest checks.
   - **Wiki Staleness (`WIKI_STALE`)**: compare mtime of `.magicspec/.graph/wiki/index.md` against the newest mtime among the documents of every set — any newer source invalidates the wiki. If wiki is missing or older → emit `WIKI_STALE` advisory with sync path `→ node scripts/executor.js export-wiki`.
   - **Optional HTML**: if user requests a visual map, run with `--html` flag → outputs `.magicspec/.graph/graph.html` (colour and shape tell the type of a node; the library is loaded from `unpkg.com`). Never auto-generated.
9. **Workspace Boundary Analysis**: run `node scripts/executor.js detect-communities --include-md`.
   - Compare detected communities against `workspace.json` boundaries (Jaccard alignment score).
   - Any community Jaccard score < 0.3 → include `BOUNDARY_DRIFT` warning: community members are misaligned with their declared workspace.
   - Any community exceeds the oversized threshold (>25% of graph) and BFS partitioning reveals sub-clusters → suggest workspace split with proposed names.
10. **Documentation & Version Audit** (the engine's own repository only — skip when `scripts/generate-checksums.js` is absent):
    - Check `CONTRIBUTING.md` exists and contains all active commands of the command table in `SKILL.md`.
    - Check the community health files: `SECURITY.md` states the supported versions as a table, names the repository's private reporting place and links no channel the repository does not have (an issue template or a discussions page that is absent); `CONTRIBUTING.md` keeps its five sections in the contract order — report or propose, set up and checks, pull request, conventions, conduct — and its generated blocks (version, commands, workspaces) match their sources; `.github/ISSUE_TEMPLATE/` holds the bug report, change proposal and agent-feedback forms and a chooser with blank issues disabled. A mismatch is documentation drift: name the file and the section, and leave the repair to `@role:docs-specialist`.
    - Verify `README.md` version badge matches `.version`.
    - Verify `CONSTITUTION.md` points users to GitHub Releases and the current manual update folders.
    - Report drift as `DOC_SYNC` warning: *"Documentation/version drift detected. Recommend running `/magicspec sync`."*
11. **Scope Blind-Spot Check** (multi-workspace projects): compare the union of all workspace `scope` arrays against the project's folders, looking into a folder they cover in part. Report the folders no workspace covers as `UNSCOPED` warnings.
12. **Rule Validation**: the code is checked against the rule units of the workspace's `rules.md` and of `stack/{stack}/rules.md`.
    - **Rule Retirement**: report read-only advisories — `RULE_RETIRE_CANDIDATE {id}: {a|b|c}`: (a) the file or component named in an agent-originated rule's cited evidence no longer exists; (b) superseded: duplicated by a higher tier, a rule shipped in `CONSTITUTION.md` or a unit; (c) deadlock: an `- Open:` line names the rule as a condition the agent cannot satisfy with the tools, access and artifacts it has. And `RULE_BLOAT {id}` for a rule body over 10 non-empty lines. Next step: `→ /magicspec rule remove {id}`, or for RULE_BLOAT `→ /magicspec rule amend {id}`.
    - A user-stated rule, and a rule with no origin record, is checked on (b), (c) and the bloat test only. Ventilation edits nothing (Actionable Guard); Remove keeps its single confirmation.
13. **Auto-Repair**: apply deterministic fixes immediately and narrate; for ambiguous cases emit one recommended command — never an option menu. Each fix ends with `(Revert: git restore {file})`.
    - **Workspace layout drift** (exactly one registered workspace has no folder, and exactly one folder of `.magicspec/` with a `product.md` is not registered) → rename that entry of `workspace.json` to the folder's name, in `default` too; narrate `[Auto-Repair] Workspace '{ws}' renamed to '{folder}'. (Revert: git restore .magicspec/workspace.json)`. Any other `STRUCTURE` finding is reported as it stands.
    - **Wiki stale** → auto-run `node scripts/executor.js export-wiki`; narrate `[Auto-Repair] Wiki refreshed.`.
    - **Plan Sync needed** → emit `→ /magicspec plan` (no option menu).
    - **Bloat Advisory**: run `node scripts/executor.js check-bloat --json`. Report any issues as advisory signals (non-halting, token-economy concern), each with the `→` remedy the signal carries. A file read whole costs its size on each read. Include the summary in the Advisory Report under **Document Quality**.
14. **Report**: consolidated list of errors, warnings, and suggested repairs.
15. **Advisory**: activate `@role:project-auditor`, then the Advisory Report for the audited scope; each action proposal is the command of the stage that owns the finding.

### [Mode D] Focused Analysis

*Trigger: text argument provided (quoted string or non-workspace token).*

> **Scope**: if a workspace is also specified, focus is applied within that workspace's scope. Otherwise, focus applies **project-wide** (no workspace's scope is enforced — the focus directive itself acts as the scan boundary).
> **Depth Control**: exempt — targeted scan is narrow by definition. If focus resolves to >500 matched files, fall back to Invariant 4 thresholds.

1. **Parse Focus Directive**: extract the intent from the text argument (area, layer, concern).
2. **Targeted Scan**: instead of full project scan, narrow to directories/files relevant to the focus:
   - Match focus keywords against folder names, unit headings, module names, config sections.
   - No matches found → **HALT**: *"Could not map focus '{text}' to any project area. Try narrowing with a workspace: `/magicspec analyze {workspace} \"{text}\"`, or rephrase the focus."*
3. **Focused Report**: Mode C steps 3 to 5, only for the matched area.

### Pre-Advisory Audit

Before generating recommendations, activate `@role:project-auditor`. Review all findings collected in Modes A/B/C/D and ask:

- **Severity Calibration**: is each finding classified at the correct severity, or has familiarity with the project lowered the bar?
- **Systemic Pattern**: do multiple Gap/Drift findings point to a single root cause (e.g., a workspace scope misconfiguration, a naming convention drift) rather than isolated issues?
- **Blind Spots**: are there directories or units that were NOT flagged but should have been — e.g., high-churn paths with suspiciously clean results?

Only after this pass, proceed to generate the Advisory Report categories below.

## Advisory Report — Findings Schema

| Category | Logic |
| --- | --- |
| **Open** | `- Open:` lines, and the findings `check-docs` reports. |
| **Unaccounted** | Product files no map row holds (`{file}: no map row`). |
| **Gaps** | Requirements `unobserved` by any task or `unchecked`, stating no `Accept` check; units placed in no milestone. |
| **Drift** | A built unit whose code changed since its revision was built so that what it states no longer holds; a map path that is missing. |
| **SDD Leak** | Product files referencing SDD artifacts (`.magicspec/` paths, task IDs, unit addresses) — dead references once a release excludes `.magicspec/`. |
| **Scaffold Coupling** | `SDD_SCAFFOLD_COUPLING` — the product's build, CI, packaging, source, or toolchain depends on the SDD or engine directories, so it stops working once the scaffold is removed. Invisible to the SDD Leak scan: structural coupling names no SDD artifact. Consumer projects only. |
| **Rule Retirement** | `RULE_RETIRE_CANDIDATE` / `RULE_BLOAT` — a rule whose cause is gone, that a higher tier or a unit already covers, that deadlocks the agent, or whose body exceeds 10 lines. Advisory; user-stated and engine-owned rules are checked only as stated in Mode C step 12. |
| **Coherence** | `COHERENCE {class}` — a contradiction, duplicate definition or interaction gap between artifacts that share a mechanic (in plans also an ordering conflict), both sides quoted; a declared supersession is `COHERENCE superseded`. Resolved by `/magicspec spec amend` or `/magicspec plan`, never by the audit. |
| **Router Drift** | `ROUTER_DRIFT` — the command table of `SKILL.md` and the files of `workflows/` name different sets: a row with no file, or a file with no row. Shared modules in `references/` are exempt. |

### Advisory Report Criteria

- **Signal**: final report starts with 🟢/🟡/🔴 icon. 🟢 = no gap, no drift and no unaccounted file. 🟡 = open questions, gaps or unaccounted files. 🔴 = any core engine drift, or drift of a built unit.
- **Actionable**: each Gap and Drift item must have a "Sync Path" — `→ /magicspec spec "{requirement}"` for what no unit states, `→ /magicspec spec amend {address}` for a drifted unit, `→ /magicspec task {ws}` for a requirement no task observes, as the Action Proposals below list them.
- **Engine Bias**: if engine files (this skill folder) are drifting → priority = `BLOCKER`.

## Engine Snapshot Update (Mandatory, All Modes)

After every successful `/magicspec analyze` run (Modes A, B, C, and D — including read-only audits), set the `engineVersion` key of the registry of workspaces, `.magicspec/workspace.json`, to the current value of `.version`, by `node scripts/executor.js record-engine-snapshot`: it adds the key if missing, changes no other key of the file and writes nothing when the snapshot already holds the version. This command is the key's only writer and manual edits must not touch it, except that in this engine's own repository `update-engine-meta` also sets it on every version bump.

This is the contract consumed by [`CONSTITUTION.md` §1](../CONSTITUTION.md): the rule **narrates one informational drift line** recommending `/magicspec analyze` whenever the `engineVersion` snapshot diverges from `.version` (it never emits a `[y/n]` prompt). Skipping this step causes that drift line to re-narrate every session — by design, until `/magicspec analyze` runs.

This is a `.magicspec/` write — it does NOT run `update-engine-meta`.

Graph Mode is not one of these modes: it revalidates nothing against the engine, so it leaves the snapshot as it is and the drift line keeps recommending `/magicspec analyze` until a mode above has run.

## Advisory Report — Recommendations Format

*Appended to Mode A/B/C/D reports. Chat-only output — never written to files.*

> **Purpose**: actionable recommendations beyond fix/repair. Helps the user improve the documents, their checks and the project structure.

### Advisory Report Categories

1. **Document Quality**
   - Files over their size bound (the bloat summary) → the remedy each signal carries.
   - Units with no check, stated in unmeasured words, or empty → flag as incomplete.

2. **Coverage Strategy**
   - High-churn directories (≥10 commits in the last 30 days) no map row holds → a change that states what they do.
   - Requirements no scenario checks → scenarios (`/magicspec simulate explore`).

3. **Structural Improvements**
   - Workspace candidates: independent subdirectories that could benefit from their own workspace.
   - Rule retirement: rules the Mode C step 12 check finds obsolete, superseded, deadlocking or oversized → `RULE_RETIRE_CANDIDATE` / `RULE_BLOAT` findings with their next step.

4. **Action Proposals**
   - Each advisory item ends with a concrete next step:
     - `→ /magicspec spec "{requirement}"` for what no unit states.
     - `→ /magicspec spec amend {address}` for outdated units.
     - `→ /magicspec rule add "{convention}"` only for a candidate that cites an occurrence of divergence, passed the admission gate and is placed at rung 3 or 4 — never for an "uncodified pattern" alone; a candidate placed at rung 0-2 is not surfaced as a rule (ventilation writes nothing).
     - `→ /magicspec analyze {workspace}` for deeper focused checks.
   - **Auto-Dispatch**: all advisory items are surfaced as a single action log in the Advisory Report. The agent does NOT prompt for per-item approval — items are surfaced as `→` next-step links the user can run on demand. A hard-fork ambiguity is resolved by the Consequence Forecast (DA-10), its premise recorded.

### Output Format (Chat)

```
## 📋 Advisory Report

### Document Quality
- ⚠ `spec/engine.md` (342 lines) — over its bound
  → /magicspec spec "split the engine component"

### Coverage Strategy
- 💡 `scripts/` has 12 files, 47 recent commits, no map row
  → /magicspec spec "state what scripts/ does"

### Structural Improvements
- 🔧 Workspace `{workspace}` rule R2 duplicates a rule of `CONSTITUTION.md` (`RULE_RETIRE_CANDIDATE`, superseded)
  → /magicspec rule remove R2

### No Action Needed
- ✅ Every requirement is observed and checked
```

## Reporting & Dispatch

1. **The reverse mode** records itself: before the first write `node scripts/executor.js checkpoint --workspace={active-workspace} --start --command=analyze` (with `--argument` when the invocation had one), `Checkpoint: audited` with the report's findings as one decision, `Checkpoint: dispatched` after each layer, with its files.
2. **After a write**:
   - **Engine Snapshot**: run `node scripts/executor.js record-engine-snapshot`, which sets the `engineVersion` key of `.magicspec/workspace.json` to the value of `.version`. This snapshot is consumed by [`CONSTITUTION.md` §1](../CONSTITUTION.md) to detect when the engine has been upgraded since the last analysis. Add the key if missing.
   - Context Regeneration: `node scripts/executor.js generate-context`.
   - **Graph Refresh**: `node scripts/executor.js export-wiki` once after the writes. Best-effort — log `[Graph-Refresh] export-wiki failed: {err}. Wiki may be stale.` on failure and continue.
   - **Handoff (DA-6)**: compute the next step and narrate it as a Decision Record, then end the invocation — the next stage is named, never started: `[DR] Set written — {command} is next. (Override: any /magicspec <command>)`, the command being the one the check of the reverse mode names (its step 6). When the request's own words asked for the following stage too, run it and say in one line that the request asked for it. This is a Sequencing fork: narrated, never posed as "Proceed to Plan/Run?". A hard fork — incompatible architectural paths with no objective tiebreaker — is resolved by the Consequence Forecast (DA-10) like any other unsettled fork, its premise recorded on the unit as an `- Assumption:` line; nothing here pauses for user input.
   - `analyze` has no finalization: after the report, and on any HALT after the record started, `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.

## Graph Mode

`/magicspec analyze graph [visualize]`, and `/magicspec graph [visualize]` as its alias, builds the specification knowledge graph of the whole project, analyzes its structure and, on request, renders it. It is read-only in the sense of Core Invariant 3: it writes nothing but the derived graph files under `.magicspec/.graph/` and changes no document of a set. It resolves no workspace (one graph spans every registered workspace, so Core Invariant 1 does not apply), starts no checkpoint, finalizes nothing and runs no step of Modes A to D; it leaves the engine snapshot alone (Engine Snapshot Update).

**Analysis triggers:** *"Build graph"*, *"Spec graph"*, *"Graph analysis"*, *"Knowledge graph"*, *"Community detection"*, *"Workspace discovery"*. **Visualization triggers:** *"Visualize graph"*, *"Graph HTML"*, *"Show graph"*, *"Open graph visualization"*, *"Generate graph visualization"*; the argument `visualize` says the same. Step 3 runs only for these.

### Graph Step 1: Build the Specification Knowledge Graph

Run the full extract, build, analyze and export pipeline over the documents of every set:

```bash
node scripts/executor.js build-spec-graph
```

Every unit of a set is a node `unit:{workspace}:{address}`, contained by its workspace, with a `references` edge to each unit it names. Report the graph size, the count of units and the god nodes (top 5 by degree): architectural hotspots whose units deserve the closest checks. For structured traversal add `--json --out`: it writes `.magicspec/.graph/query.json` and prints one line, and you read only the part you need. Plain `--json` prints the whole graph. `node scripts/executor.js export-wiki` writes an article per document of a set, with the references each of its units makes and receives.

### Graph Step 2: Community Detection (Workspace Boundary Analysis)

Run label propagation on the code and Markdown dependency graph:

```bash
node scripts/executor.js detect-communities --include-md
```

Report each community with its node count, cohesion and best-matching workspace (Jaccard score); per workspace the average Jaccard and the signal `LOW ALIGNMENT` or `WELL ALIGNED`; for an oversized community (more than 25% of the graph) the sub-clusters a breadth-first partition finds, with proposed workspace names. A community with a Jaccard score below 0.3 raises the `BOUNDARY_DRIFT` advisory.

### Graph Step 3: Visualization (on request only)

Only for the visualization triggers or `visualize`; never generated otherwise:

```bash
node scripts/executor.js build-spec-graph --html
```

The output is `.magicspec/.graph/graph.html`, an interactive page: colour and shape tell the type of a node, the search counts and lists the nodes that match, and the inspector shows the links of the one opened. Tell the person where it is saved, that a browser opens it and that it loads its library from `unpkg.com`, so it needs a connection.

### Graph Step 4: Advisory

One consolidated advisory with a signal:

- 🟢 **Green**: every community with a Jaccard score of 0.5 or more.
- 🟡 **Yellow**: a community with a score from 0.3 to 0.5.
- 🔴 **Red**: a community below 0.3, or an oversized community with a split suggestion.

Whether a set's references resolve is the report of `check-docs`, not of the graph. Findings hand over to `/magicspec spec` (a unit a god node shows to carry too much), to `/magicspec rule` (boundary drift or a split suggestion: workspace boundaries or conventions) and to `/magicspec analyze` (the full ventilation). The report ends with one next command, named and not started.

## Task Completion Checklist

```
Analysis Checklist — Mode A (the reverse mode)
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Pre-flight check passed; Depth Control obeyed
  ☐ Documents, memory, plan and tasks written from the code; every `Observe` replayed, never a change of the code; milestones recorded by `mark-built`
  ☐ Graph: export-wiki run after the writes
  ☐ Engine Snapshot: `record-engine-snapshot` ran, so `engineVersion` in `.magicspec/workspace.json` is `.version`
  ☐ Advisory Report appended to output

Analysis Checklist — Mode C: Ventilation, and Mode B
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Depth Control noted (advisory only; Mode C never HALTs on file count — size is informational, not a gate)
  ☐ Self-check complete: engine integrity status noted (non-halting)
  ☐ Router Parity: ROUTER_DRIFT check run over the command table and `workflows/` (a row without a file, a file without a row; `references/` exempt)
  ☐ Phantom Commands: PHANTOM_COMMAND check run over this skill folder, `docs/` and `README.md` (every `/magicspec {cmd}` mention resolves to a row of the command table; `magicspec-dev:*` exempt)
  ☐ Setting Parity: PHANTOM_SETTING check run over the `settings.json` form and the shipped text (every setting has a reader under `scripts/` or in a rule of the constitution; environment variables and executor flags are outside it)
  ☐ Link Integrity and workspace entry: broken relative links of `.magicspec/` and this skill folder reported (`templates/` excluded); the folder and the `scope` paths of the active workspace exist, a violation reported as `STRUCTURE`
  ☐ The set: `check-docs` and `analyze-coverage` run, each finding with its owning stage; drift of built units judged
  ☐ Containment Scan: product files scanned for SDD references (CONSTITUTION.md §6 classes, bare forms included); SDD_REFERENCE_LEAK findings reported as advisory with a stated remediation path
  ☐ Scaffold Boundary: product build, CI, packaging, source, and toolchain inspected for dependence on the SDD or engine directories; SDD_SCAFFOLD_COUPLING findings reported as advisory (consumer projects only)
  ☐ Prompt Quality Audit: @role:prompt-engineer sweep over existing AI-facing artifacts performed; advisory only
  ☐ Coherence: units and plans that share a mechanic compared across every workspace; each COHERENCE finding quotes both sides and names its command
  ☐ Knowledge Graph: build-spec-graph and detect-communities run; God Nodes, Jaccard alignment and split suggestions reported; WIKI_STALE checked
  ☐ Documentation & Version Audit: DOC_SYNC check run (this engine's own repository only; skipped when `scripts/generate-checksums.js` is absent)
  ☐ Scope Blind-Spot: UNSCOPED check run for multi-workspace projects (folders outside every workspace `scope`)
  ☐ Rule validation against the rule units; rule retirement findings reported as advisory with their next step; nothing edited
  ☐ Bloat Advisory: check-bloat.js executed; its signals included in the Advisory Report
  ☐ Auto-Repair: deterministic fixes applied (workspace layout, wiki); single `→ /cmd` for ambiguous issues; zero option menus presented
  ☐ Report delivered: all findings consolidated before any HALT, `@role:project-auditor` applied
  ☐ Engine Meta: `update-engine-meta` not run (Mode C is read-only)
  ☐ Engine Snapshot: `record-engine-snapshot` ran, so `engineVersion` in `.magicspec/workspace.json` is `.version`
  ☐ Engineer Posture: findings narrated declaratively; advisory items as actionable links, not approval prompts; no option menus; an absent optional argument runs the default and is never asked for (E7)

Analysis Checklist — Mode D: Focused
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Focus directive parsed and matched to project area
  ☐ Targeted scan completed (not full project); the report covers the matched area only
  ☐ Engine Meta: `update-engine-meta` not run (Mode D is read-only)
  ☐ Engine Snapshot: `record-engine-snapshot` ran, so `engineVersion` in `.magicspec/workspace.json` is `.version`
  ☐ Engineer Posture: focus area findings narrated; no approval menus; an absent optional argument runs the default and is never asked for (E7)

Analysis Checklist — Graph Mode
  ☐ No workspace resolved and no Mode A to D step run; nothing written but the derived files under `.magicspec/.graph/`; the engine snapshot left as it was
  ☐ Graph Step 1: `build-spec-graph` executed; size, units and god nodes reported
  ☐ Graph Step 2: `detect-communities --include-md` executed; Jaccard alignment, `BOUNDARY_DRIFT` and the split suggestions of an oversized community reported
  ☐ Graph Step 3: `graph.html` generated only for `visualize` or a visualization trigger, and its place told
  ☐ Graph Step 4: the advisory signal issued; one next command named and not started
```

*Examples*: `/magicspec analyze "check API coverage"`, `/magicspec analyze {workspace} "focus on tests"`.

## Handoffs

Where this workflow may hand over, and when:

- **State what is missing** → `/magicspec spec`: write the changes for what no unit states. Condition: `gaps_detected`.
- **Plan repairs** → `/magicspec plan`: Name it as the next step to plan the repairs and the synchronization of the plan for discovered issues. Condition: `repairs_needed`.
- **Adjust workspace boundaries** → `/magicspec rule`: Graph Mode found boundary drift or a split suggestion; update `workspace.json` or the conventions. Condition: `boundary_drift`.
- **Run the full ventilation** → `/magicspec analyze`: Graph Mode shows only the graph; Mode C adds the set, the map, containment and the rules. Condition: `deep_audit_needed`.
