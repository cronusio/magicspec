---
description: Workflow for analyzing existing projects, generating initial specifications and mapping the specification knowledge graph.
---

# Project Analysis & Ventilation Workflow

Audits project health, syncs registries, and reverse-engineers code into `.magicspec/` spec proposals. Its graph mode builds, analyzes and visualizes the specification knowledge graph; `graph` is the alias of that mode.

**Triggers**: `/magicspec analyze [arg]`, "Ventilate", "Analyze project", "Scan project", "Re-analyze"; for the graph mode `/magicspec analyze graph` and its alias `/magicspec graph`.
**Examples**: `/magicspec analyze`, `/magicspec analyze {workspace}`, `/magicspec analyze "check API coverage"`, `/magicspec analyze {workspace} "focus on tests"`, `/magicspec analyze graph`.

**Contents:**

- Entry
- Core Invariants (Mandatory)
- Argument Routing
- Workspace Resolution
- Operational Logic: Scan & Infer
- Confidence Taxonomy
- Rationale Extraction
- Modes: Analysis vs. Re-Analysis
- Advisory Report — Findings Schema
- Engine Snapshot Update (Mandatory, All Modes)
- Advisory Report — Recommendations Format
- Reporting & Dispatch
- Graph Mode
- On a 4.0 Workspace
- Task Completion Checklist
- Handoffs

## Entry

Performs a deep "Ventilation" scan: spec/code drift, missing coverage, engine metadata integrity, advisory recommendations.

**Triggers:** `/magicspec analyze [arg]`, *"Ventilate"*, *"Analyze project"*, *"Scan project"*, *"Re-analyze"*.

**Trigger:** `/magicspec analyze [arg]`. Arguments:

- *(empty)* — full analysis across all workspaces
- `{workspace}` — scoped analysis with structural integrity checks
- `"text"` — focused analysis on a specific area/concern
- `{workspace} "text"` — focused analysis within a workspace
- `first-time` — first-time analysis of an existing codebase (Mode A); Mode C recommends it when the registry is empty. On a workspace being moved to 4.0 (its folder holds `next/`) it is The Reverse Mode of §On a 4.0 Workspace
- `graph` — the specification knowledge graph of every workspace: its build, its communities and its advisory (Graph Mode); `/magicspec graph` is the alias of this form
- `graph visualize` — the same, and the interactive page `.magicspec/.graph/graph.html` besides

Examples: `/magicspec analyze`, `/magicspec analyze {workspace}`, `/magicspec analyze "check API"`, `/magicspec analyze docs "focus on examples"`, `/magicspec analyze graph`, `/magicspec analyze graph visualize`.

1. **Analyze & Ventilate**: run the steps below for the mode the arguments select.
2. **Report**: provide a consolidated report of findings and suggested repairs.
3. **Advisory**: append actionable recommendations for spec quality, coverage, and structure improvements.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js resolve-workspace --command analyze [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace and print its `Narration:` line once.
2. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
3. **Read-Only for user specs and project code**: never modify spec content (`.magicspec/specifications/**/*.md`, `PLAN.md`, `TASKS.md`, `RULES.md`) or project source code without explicit user approval. Engine-config artifacts (`workspace.json`, `INDEX.md` registry fields, wiki) may be auto-repaired for deterministic mechanical drift — narrate each fix with a `(Revert: git restore {file})` note.
4. **Artifact-First**: Write proposals/reports to agent artifacts. Modes A/B dispatch **new** specs to `.magicspec/` immediately (C9 default, Mode A step 3); changes to existing specs go through the approval gates of Invariant 3.
5. **Bootstrapping Exemption**: Approved specs from existing code can be created directly as **Stable** L1/L2.
6. **Depth Control (Safety)**: Before scanning:
   - **<50 files**: auto-scan.
   - **50-500 files**: scan Full; narrate `[DR] Full scan — {N} files. (Override: /magicspec analyze "{focus}")`.
   - **>500 files**: choose Focused or Quick by the Consequence Forecast (C9 gate 7, C27 DA-10) — either one, if wrong, costs one re-run, so the evidence decides: Focused when the invocation, the workspace `scope` or the spec graph's largest uncovered module names a focus under 500 files, Quick otherwise. Narrate `[DR] {Focused|Quick} scan — {N} files (DA-10); worst case if wrong: one re-run. (Override: /magicspec analyze "{focus}")` and proceed. Nothing is asked.
7. **Gitignore Safety**: If `.gitignore` exists in project root or active workspace, the agent MUST read and apply its patterns before any scan. Files/directories matching these patterns (e.g., `node_modules/`, `.venv/`, `dist/`) are strictly out-of-scope for all analysis modes (A-D) and Mode C Project Ventilation.
8. **Engine Integrity (C14)**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Argument Routing

Parse `[arg]` to determine analysis mode:

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Full Analysis**: resolve workspace via §Workspace Resolution, then Mode C → A/B |
| `first-time` | Reserved keyword, unquoted and not a workspace name (also `{workspace} first-time`) | **First-Time Analysis**: Mode A directly, without the Mode C precedence. If `INDEX.md` already lists specs, Mode B runs instead, except on a workspace whose folder holds `next/`, which takes The Reverse Mode |
| `graph` | Reserved keyword, unquoted and not a workspace name; `/magicspec graph` arrives here as this form | **Graph Mode**: no workspace is resolved and no Mode A to D step runs |
| `graph visualize` | The keyword and the word `visualize` | **Graph Mode** with the interactive page |
| `{workspace}` | Matches a workspace name in `workspace.json` | **Workspace Analysis**: Mode C (with Structural Integrity) → A/B scoped to that workspace |
| `"check API coverage"` | Quoted text or text that does NOT match any workspace name | **Focused Analysis**: Mode D — interpret text as focus directive |
| `{workspace} "focus on tests"` | First token is workspace + remaining is quoted text | **Workspace + Focus**: Mode D scoped to workspace |

> **Disambiguation**: a single unquoted word that matches both a workspace name and a focus keyword → workspace takes priority. Force focus interpretation by quoting: `/magicspec analyze "{workspace}"`. The same holds for `graph`: a workspace of that name is analyzed, and the graph mode is `/magicspec analyze graph` with the word unquoted and no such workspace, or the alias `/magicspec graph`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5). `graph` and `visualize` are names and run none.

## Workspace Resolution

> See [context.md](../references/context.md), which applies as a whole.
> After resolution, the workspace's `scope` array from `workspace.json` is applied as the scan boundary (equivalent to `MAGIC_WORKSPACE_SCOPE`). No `scope` field → scan the full project.

## Operational Logic: Scan & Infer

### 1. Stack & Structure

Identify tech stack via config files (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`, etc.). Build a high-level map using directory listing (depth 2 default; extend to depth 3 only for monorepo root directories with nested `packages/` or `apps/`).
**Gitignore Filtering**: apply Invariant 7 filters *before* building the map so build artifacts and ignored dependencies do not leak into architecture inference or coverage check.
**Isolation (C15)**: if `MAGIC_WORKSPACE_SCOPE` is defined, restrict scanning strictly to the specified directory paths.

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

Group code by domain. Extract implicit conventions from configs (`.eslintrc`, `tsconfig.json`, `ruff`, etc.) and record them as observed conventions in the owning implementation-layer specification, not in `RULES.md`.

## Confidence Taxonomy

Coverage classification uses a five-level confidence taxonomy (inspired by knowledge-graph confidence scoring) for nuanced spec-to-code traceability:

| Level | Meaning | Source |
| --- | --- | --- |
| **EXTRACTED** | File path explicitly listed in a spec's `Canonical References` table | Direct reference |
| **INFERRED** | File is a sibling of explicitly referenced paths (same parent directory) | Structural proximity |
| **AMBIGUOUS** | File is in a scope-adjacent directory (same grandparent) but has no direct reference | Weak association |
| **UNCOVERED** | No specification references this file or its containing directory | No coverage |
| **EXEMPT** | Any file under `.magicspec/` — specifications, registries, the constitution, `workspace.json`, `.version`, active and archived phase workbooks and the journals (`PLAN.md`, `TASKS.md`, `STATE.md`, `CONTEXT.md`, `CHANGELOG.md`, `RETROSPECTIVE.md`): the SDD process's own state, never meant to appear in a Canonical References table | Not a coverage subject |

**Usage**: `node scripts/executor.js analyze-coverage --json` for structured output. Use this data to enrich Gap Report entries in Modes B/C with confidence labels instead of binary Covered/Uncovered classification.

**Coverage metric**: `coverage_percent = (EXTRACTED + INFERRED) / total * 100`, where `total = EXTRACTED + INFERRED + AMBIGUOUS + UNCOVERED`. AMBIGUOUS files count in `total` but are excluded from the numerator — they require human review to determine if a spec should cover them. **EXEMPT files are excluded from `total` entirely** (not merely the numerator): they are not a coverage subject at all, so counting them would penalize a project's coverage percentage for accumulating ordinary SDD history (e.g. archived phase journals, or the specifications themselves). A symbolic link is not scanned: its target is judged where it lives.

## Rationale Extraction

Source code may contain design rationale in structured comments not captured in formal specs. The Rationale Extraction system scans for these patterns and identifies "Shadow Logic" — design decisions documented only in code.

### Supported Markers

| Marker | Purpose |
| --- | --- |
| `NOTE` | General design notes |
| `WHY` | Explanation of a design choice |
| `HACK` | Known workaround or compromise |
| `IMPORTANT` | Critical implementation detail |
| `TODO` | Planned future work |
| `FIXME` | Known issue requiring attention |
| `SAFETY` | Security or safety consideration |
| `WARN` | Warning about side effects |
| `PERF` | Performance-related decision |

**Usage**: `node scripts/executor.js extract-rationale --json` for structured output. Comments matched in Python (`# MARKER:`), JS/TS/Go/Rust/C (`// MARKER:`), Shell, and PowerShell files.

**Shadow Logic**: rationale comments found in files NOT covered by any spec's Canonical References. These represent design decisions that should be formalized into specifications.

## Modes: Analysis vs. Re-Analysis

### Shared Pre-flight (Modes A & B)

Both first-time analysis (A) and re-analysis (B) start with the same pre-flight gate:

`node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.

- `ok: true` → proceed.
- `ENGINE_INTEGRITY` or `GHOST_REGISTRY` warnings → C15 Filter (`init.md §1`). In-scope → **HALT**: *"Registry/engine integrity failure. Run `/magicspec spec audit` or `update-engine-meta` to resolve."* Out-of-scope → proceed silently.
- Missing `.magicspec/` → silently execute `references/init.md` (do not prompt user), then resume.
- Unrecognized failure (`ok: false` with no matching category above) → **HALT**: *"Unexpected pre-flight failure: {raw output}. Investigate manually."*
- Apply Depth Control (Invariant 6): count source files and apply its thresholds before scanning.

### [Mode A] First-Time Analysis

*Trigger: `/magicspec analyze first-time` — the next step Mode C narrates when `INDEX.md` is empty.*

0. **Pre-flight** — see Shared Pre-flight above.
1. Build full project map.
2. Inferred stack + architecture style.
3. **Auto-Dispatch (C9 default)**: generate the table of paired L1/L2 specs, narrate as an action log, and dispatch all proposed items immediately as `Draft` (or `Stable` if MVC criteria pass per `spec.md` Trust Mode). Output: `[Auto-Analyze] Dispatched N specs (L1: X, L2: Y). (Adjust: /magicspec spec amend {name} | Revert: git restore .magicspec/)`. Conventions observed in the code are recorded descriptively in the owning implementation-layer specification; analysis never writes `RULES.md`. The user reviews the action log and amends as needed — no inline approval gate.
4. **Registry Healing Proposal**: if `INDEX.md` is blank/corrupted or mismatches `specifications/` (Ghost/Zombie entries) → include **Registry Healing** (re-mapping disk files) as part of the Step 3 dispatch. Healing runs before the specs are dispatched and is narrated with `(Revert: git restore .magicspec/{ws}/INDEX.md)`.
5. **Advisory**: generate Advisory Report (see §Advisory Report) for the analyzed scope.

### [Mode B] Re-Analysis (Delta Mode)

*Trigger: INDEX.md has active specs.*

0. **Pre-flight** — see Shared Pre-flight above.
1. Read existing specs; extract currently described paths/logic.
2. Scan actual project; build delta.
3. **Gap Report** (enhanced with Confidence Taxonomy):
   - **Pre-scan**: run `node scripts/executor.js analyze-coverage --json` to obtain per-file confidence data.
   - **Covered** (sub-classified by confidence):
     - *EXTRACTED*: file explicitly listed in spec's Canonical References — highest confidence.
     - *INFERRED*: file is a sibling of explicitly referenced paths — treated as covered (sibling-path heuristic).
     - *AMBIGUOUS*: file is scope-adjacent — needs human review to confirm coverage.
   - **Uncovered**: code found without spec coverage (confidence = UNCOVERED).
   - **Orphaned**: spec refers to deleted code (detected via `shadow_specs` in coverage output).
   - **Drifted**: spec structure differs from code.
   - **RESCUE (AOP)**: name, title, or semantic similarity >80% → propose rename/sync. If structural similarity <50% despite path correlation → treat as **Uncovered** (New Spec) + **Orphaned** (Delete Old Spec).
   - **Logic Evolution**: if code structure/logic inside covered directories has structurally drifted (e.g., >30% new sub-modules — defined as new directories or files containing logic exports; or API schema shift) → **Propose Reality Sync**: generate a structured diff or a "New Draft" version of the specification reflecting actual codebase implementation. If approved: dispatch via `spec.md` Amendment Rule (Stable → RFC). C12 cascade applies to all L2 dependents of the affected spec.
4. **Advisory**: generate Advisory Report (see §Advisory Report) for the analyzed scope.

### [Mode C] Project Ventilation

*Trigger*: `/magicspec analyze`, `/magicspec analyze {workspace}`, "Ventilate", "Ventilate {workspace}".
*Examples*: `/magicspec analyze`, `/magicspec analyze {workspace}`, "Ventilate {workspace}".

> **Mode Precedence**: when `/magicspec analyze` is triggered and `INDEX.md` is empty, run Mode C first (self-check + registry audit). After the Mode C report is delivered, narrate `[DR] Next: /magicspec analyze first-time — the registry is empty. (Override: stop here)` and stop. Mode A never starts inside the same invocation — the user may only want the audit — and is entered only through the explicit `first-time` argument.
> **Audit Policy**: this mode collects ALL issues (Drift, Gaps, Violations) before reporting. Bypassed HALT conditions in this mode: `ENGINE_INTEGRITY`, Existence Guard, `VERSION_DRIFT`, C12 Quarantine. Depth Control does not apply either (Core Invariant 6 — Mode C is read-only; size is noted, not used to choose a scan mode). Report-delivery is the only HALT point.

1. **Self-Check**: compare this skill folder against `.checksums`. (Non-halting audit.)
2. **Design Registry Audit**:
   - **Registry Health**: cross-reference `INDEX.md` list vs actual files in `specifications/`.
   - **Ghost/Zombie Check**: identify files on disk not in registry (Orphans) and registry entries with no file (Gaps).
   - **Case Sensitivity**: flag case mismatches (e.g. `API-Routes.md` vs `api-routes.md`) as structural violations.
   - **Metadata Audit**: verify `Version`, `Status`, and `Last Updated` parity between `INDEX.md` and document footers.
   - **Router Parity** (`ROUTER_DRIFT`): assert that the command table of `SKILL.md` and the files of `workflows/` name the same set of commands. A table row whose file is missing → finding `ROUTER_DRIFT {cmd}: missing workflows/{cmd}.md`; a file in `workflows/` with no table row → finding `ROUTER_DRIFT {file}: not in the command table` (advisory). Shared modules in `references/` (`context.md`, `init.md`, `retrospective.md`) are not commands and are exempt.
   - **Phantom Commands** (`PHANTOM_COMMAND`): the converse check. Scan the shipped engine and documentation text — this skill folder, `docs/`, `README.md` — for `/magicspec {cmd}` command mentions and assert that each resolves to a row of the command table in `SKILL.md`. A mention that does not → finding `PHANTOM_COMMAND {file}:{line}: /magicspec {cmd} is not in the command table` (advisory). A token counts as a command mention only when it stands as its own word — preceded by whitespace, a backtick or an opening quote — so file paths such as `CONSTITUTION.md` are never read as commands; `{cmd}` is a lowercase word (a hyphen ends the token, so `/magicspec run`-executable reads as `/magicspec run`); developer-facing `magicspec-dev:*` names are exempt. Shared modules in `references/` are not commands, so they must not be advertised to the user as commands.
   - **Setting Parity** (`PHANTOM_SETTING`): the third direction of the same check — a promise made to whoever writes a value must have a reader. A *setting* is a key meant to change what a shipped script does: a key of the `workspace.json` template outside the workspace registry (`default`, `workspaces`), or a dotted key path (`{section}.{key}`) that a line of the shipped text — this skill folder, `docs/`, `README.md` — names together with `workspace.json`. Assert that each has a *reader*: a script under `scripts/` that takes the section from the parsed file and the key from that section, directly or through a defaults table merged over it. A comment, a string or a message that only names the key is not a read. A setting without a reader → finding `PHANTOM_SETTING {file}:{line} → {key} has no reader` (advisory, non-blocking). The converse is allowed: a script may read a key no shipped file names. Environment variables and executor flags are outside this check.
3. **Structural Integrity** (when workspace is specified):
   - Verify workspace folder exists at `.magicspec/{workspace}/`.
   - Required contents: `INDEX.md`, `specifications/` directory.
   - Optional contents: `RULES.md` (workspace-scoped rules).
   - Cross-check `workspace.json` entry: `scope` paths exist on disk, `name` matches folder.
   - File naming: all spec files in `specifications/` follow kebab-case convention.
   - **Link Integrity**: scan `.magicspec/` and the files of this skill folder for broken relative links (404 targets). Exclude `templates/` from resolution — its paths are placeholders that resolve only once a template is instantiated into a user project (SH-3); the exclusion is by file role, not by whether a target string looks like a placeholder. Templates stay in scope for every non-resolving structural check.
   - **Report violations as `STRUCTURE` category**.
4. **Coverage Check**: scan project directories *within the active workspace scope (C15)*. Identify folders with NO corresponding spec file (Gap Report).
   - **RESCUE (AOP)**: for each orphaned spec + uncovered directory pair, check name, path, title, or semantic similarity. If overall similarity >80%, classify as `RESCUE` (rename opportunity) instead of separate Gap + Orphan entries.
   - **Enhanced Coverage (Confidence Taxonomy)**: run `node scripts/executor.js analyze-coverage --json`. Sub-classify all files by confidence level (EXTRACTED/INFERRED/AMBIGUOUS/UNCOVERED). Include confidence breakdown in the Coverage Check report section. Flag AMBIGUOUS files for human review.
5. **Rationale Audit**: run `node scripts/executor.js extract-rationale --json`. Identify Shadow Logic — design rationale in code not captured by any specification.
   - For each Shadow Logic file: report the count of rationale markers, their types, and the uncovered file path.
   - `shadow_files > 0` → include a `SHADOW_LOGIC` advisory section recommending spec creation for files with ≥3 rationale comments.
   - Report marker distribution (NOTE/WHY/HACK/etc.) as a project health indicator. High HACK/FIXME counts signal technical debt.
6. **SDD Reference Containment Scan (`SDD_REFERENCE_LEAK`)**: scan product files in scope (respect Invariant 7 gitignore filters; skip the `.magicspec/` subtree always) for SDD-layer references per `CONSTITUTION.md` §6. The engine folder (this skill) and the host copies generated from it are additionally skipped **in a consumer project only** — there they are a vendored, never-authored drop. **In this engine's own repository, do not skip them**: they are the product under active authorship (the same reflexive flip step 6a already makes for structural containment), so a task ID, phase designator, or spec file name inside a shipped script's comment is a leak here exactly as in any consumer's product file:
   - **Precondition (SH-1) — the engine's own authored files in this engine's own repository only**: those files are written *about* the SDD layer, so there an occurrence inside a fenced code block or inline code span is a mention, not a reference — it does not match any class below. **In a consumer project the precondition does not apply**: documentation points at a path or an ID by quoting it, so an occurrence inside a code span or a fence in a markdown product file is **reported** — in the contextual sub-list when the passage reads as an illustration of a forbidden form rather than a use of it, judged by the self-containment test (does the passage still make sense once `.magicspec/` is gone? A passage that stops making sense uses the reference; one that reads the same only shows what a leak looks like) — and is never silently skipped. When it is unclear which, report it. This governs the markdown case only; it does not reach a token quoted as a string literal in source (e.g. fixture data a test writes into a temporary workspace) or an example filename in plain prose — those are semantic, not syntactic, and stay judged by that same test rather than by any stripping step.
   - Match classes (unconditional): `.magicspec/…` paths; task IDs `T-\d+[A-Z]\d+(\.\d+)?` — **bracketed and bare alike**, since checklists bracket the ID but prose and code do not, and phase numbers reach two digits; phase file references `phase-\d+(\.md)?`; SDD system file names (`PLAN.md`, `TASKS.md`, `INDEX.md`, `RULES.md`); spec file names registered in `INDEX.md`.
   - Match class (contextual): prose phase designators `[Pp]hase[-\s]\d+` (`Phase 20 Track B`, `Phase 22's closing validation`). Other domains own the word too, so apply the self-containment test before reporting: if the sentence stops making sense with `.magicspec/` absent, it denotes the plan's phase → leak; if it reads fine, it is domain vocabulary → skip. Report contextual hits in a separate sub-list so the user can triage them apart from unconditional ones.
   - **Do NOT bind the scan to a fixed-width or bracket-only literal.** Matching only `[T-XXXX]` misses every bare reference and every two-digit phase.
   - Exemptions: git metadata and contributor-facing docs that document the SDD workflow itself (the reference IS the content); and, in a product whose subject is itself a specification-driven process, the commands and concepts of that process named in its pages as features — never an instance of the project's own records (`references/rules/containment.md` §The One Exception).
   - Report each finding as `SDD_REFERENCE_LEAK {file}:{line} → "{matched token}"` — advisory severity (warning). Product files are NEVER auto-edited here: ventilation is read-only and owns detection, not repair.
   - **Remediation path** (state it whenever the finding count > 0): `→ /magicspec plan {ws}` to plan a containment-cleanup task, executed by `/magicspec run` under the Coder role — the same role that owns the write-time gate. A leak report without this path is incomplete: the finding is otherwise unowned and re-accumulates.
6a. **Scaffold Boundary Check (`SDD_SCAFFOLD_COUPLING`)**: the SDD workspace and the engine directories are development-time scaffolding — erected around the work, never load-bearing for it. The falsifiable form is the **scaffold-removal test**: with `.magicspec/`, the engine folder (this skill) and the host copies generated from it deleted, the product must still build, test, run, and package. Step 6's token scan cannot see a failure of this kind, because structural coupling leaves no SDD identifier behind — a build script calling the engine names no task, no phase, no spec file. Inspect five points:
   1. **Build & lifecycle manifests** (`package.json` scripts, `Makefile`, `pyproject.toml`, `Cargo.toml`, `build.gradle`, `Taskfile`, `justfile`, …) → flag any target invoking `executor.js`, a `/magicspec <command>` workflow, or a path into the engine folder.
   2. **CI/CD configs** (`.github/workflows/`, `.gitlab-ci.yml`, `Jenkinsfile`, …) → flag any build, test, or release step gated on the engine or on `.magicspec/` state.
   3. **Packaging / include lists** (`package.json` `files`, `MANIFEST.in`, Cargo `include`, `Dockerfile` `COPY`, `.dockerignore`, `.gitattributes` `export-ignore`) → flag `.magicspec/` or an engine directory present in a shipped artifact.
   4. **Product source and tests** → flag reads of `.magicspec/` or engine paths at build or runtime, and tests asserting on SDD artifact structure.
   5. **Product toolchain manifests** → flag a runtime or dependency present solely to execute the engine (a Node runtime added to a Python-only project is coupling even where no file names the engine).
   - **Consumer projects only.** In this engine's own repository the engine directories *are* the product; `.magicspec/` remains scaffolding here as everywhere, so only points 3-5 apply to it.
   - **Exempt**: the git pre-commit hook `init.js` installs. `.git/hooks/` is neither committed nor packaged, and gating a *commit* is not gating a *build*. It stays behind when the scaffold is deleted, so it disarms itself: with the engine folder absent it says so once and lets the commit through.
   - Report each finding as `SDD_SCAFFOLD_COUPLING {file}:{line} → "{integration point}"` — advisory, read-only, on step 6's terms. Severity is higher than a reference leak (a leak dirties a shipped artifact; coupling can stop it building at all), but the remediation owner is unchanged: state `→ /magicspec task {ws}` whenever the count > 0.
   - The check is deliberately a five-point inspection rather than an actual deletion rehearsal: the engine knows no consumer's build command, and a read-only audit must not perform a destructive verification. The rehearsal stays available to the user as a manual confirmation.
7. **Prompt Quality & Multi-Angle Audit**: activate `@role:prompt-engineer` and `@role:project-auditor` to sweep existing AI-facing artifacts (PQ-1 classes: specifications, constitution rules, plan/task units, role cards, workflow bodies, templates, adapter instructions) for the six PQ-3 defect types — contradictions, ambiguity, persona/tone drift, cognitive load, semantic coverage gaps, composition conflicts. Applies **Blind Multi-Angle Review (MA-3)** to cross-evaluate critical findings across safety, layer purity, extensibility, testability, and usability lenses. Findings flow into the common findings pool where `@role:project-auditor` severity-ranks them for the Advisory Report. Audit-mode findings are advisory only — no artifact is rewritten during ventilation (Actionable Guard preserved).
7a. **Cross-Artifact Coherence (`COHERENCE`)**: the audit finds after the fact what the specification check and the plan check find before finalization, across every registered workspace. Compare each specification, and the plan of each workspace, with the other artifacts of the same kind that share a mechanic with it — found by the names it introduces or uses (headings, code-quoted tokens, invariant identifiers, file paths, command names) and by the specification graph's neighbours, not only through `Related Specifications`. Search each name with `node scripts/executor.js memory-query "{name}"`, which ranks the sections that hold it and cites each with its lines; read the cited lines, not the file, before relying on a result. When the first line counts more matches than it showed, the list was cut: take the next page it names (`--offset`) or narrow the query (a more specific name, `--kind`) before treating the set as complete; when the query prints that the index is unavailable, search the text directly. Read only the matching sections; archives, history tables and retrospectives are never part of the set. A finding is exactly one of a *contradiction* (two statements in force cannot both hold), a *duplicate definition* (one mechanic defined in two places), an *interaction gap* (a consumer with no producer, a producer with no consumer, a mismatched shape, order or name) or, in plans only, an *ordering conflict* (work scheduled before what it depends on, or two plans changing one mechanic in ways that cannot both land). It cites the exact text of both sides with file and section and is reported as `COHERENCE {class} {file-a} §{x} ↔ {file-b} §{y}`. A contradiction that an artifact's `Implementation Notes` declare as a supersession — naming each artifact and section it supersedes — is reported as `COHERENCE superseded`, not as a contradiction. Resolution takes the same options as before finalization and goes through the command the Advisory Report names: `→ /magicspec spec amend {file}` to amend one side, revise it or record a precedence decided by the Consequence Forecast as an `Assumption (forecast)`, a duplicate becoming a link; `→ /magicspec plan {ws}` for a plan finding that needs no specification change. Findings flow into the common findings pool; no artifact is rewritten during ventilation (Actionable Guard preserved).
8. **Specification Knowledge Graph**: run `node scripts/executor.js build-spec-graph`.
   - Report God Nodes (top 5 by degree) — architectural hotspots requiring prioritized spec coverage. Flag god nodes with `status ≠ Stable` as `PRIORITY_SPEC` advisory.
   - Report Orphaned files (workspace-scoped but uncovered) and Missing Implements (L2 specs without parent link).
   - Report Bridge Specs (specs referencing files across multiple workspaces) as candidates for cross-workspace spec or workspace boundary adjustment.
   - **Wiki Staleness (`WIKI_STALE`)**: compare mtime of `.magicspec/.graph/wiki/index.md` against the newest mtime among `.magicspec/specifications/**/*.md`, `.magicspec/{ws}/PLAN.md`, and `.magicspec/RULES.md` — any newer source invalidates the wiki. If wiki is missing or older → emit `WIKI_STALE` advisory with sync path `→ node scripts/executor.js export-wiki`.
   - **Optional HTML**: if user requests a visual map, run with `--html` flag → outputs `.magicspec/.graph/graph.html` (self-contained vis.js visualization). Never auto-generated.
9. **Workspace Boundary Analysis**: run `node scripts/executor.js detect-communities --include-md`.
   - Compare detected communities against `workspace.json` boundaries (Jaccard alignment score).
   - Any community Jaccard score < 0.3 → include `BOUNDARY_DRIFT` warning: community members are misaligned with their declared workspace.
   - Any community exceeds the oversized threshold (>25% of graph) and BFS partitioning reveals sub-clusters → suggest workspace split with proposed names.
10. **Documentation & Version Audit** (the engine's own repository only — skip when `scripts/generate-checksums.js` is absent):
    - Check `CONTRIBUTING.md` exists and contains all active commands of the command table in `SKILL.md`.
    - Check the community health files: `SECURITY.md` states the supported versions as a table, names the repository's private reporting place and links no channel the repository does not have (an issue template or a discussions page that is absent); `CONTRIBUTING.md` keeps its five sections in the contract order — report or propose, set up and checks, pull request, conventions, conduct — and its generated blocks (version, commands, workspaces) match their sources; `.github/ISSUE_TEMPLATE/` holds the bug report, change proposal and agent-feedback forms and a chooser with blank issues disabled. A mismatch is documentation drift: name the file and the section, and leave the repair to `@role:docs-specialist`.
    - Verify `README.md` version badge matches `.version`.
    - Verify `CONSTITUTION.md` points users to GitHub Releases and the current manual update folders.
    - Report drift as `DOC_SYNC` warning: *"Documentation/version drift detected. Recommend running `/magicspec-dev:sync`."*
11. **Scope Blind-Spot Check** (multi-workspace projects): compare the union of all workspace `scope` arrays against top-level project directories. Report any directories not covered by any workspace as `UNSCOPED` warnings.
12. **Rule Validation**: check `RULES.md §7` compliance (e.g., C16: a Micro-spec that outgrew 50 lines must be promoted to the Standard template).
    - **Rule Retirement (RA-7)**: report read-only advisories — `RULE_RETIRE_CANDIDATE {id}: {a|b|c}`: (a) the file or component named in an agent-originated rule's cited evidence no longer exists; (b) superseded: duplicated by a higher tier, a rule shipped in `CONSTITUTION.md` or a regulation in a specification; (c) deadlock: a Blocked task or a `STATE.md` blocker names the rule as a condition the agent cannot satisfy with the tools, access and artifacts it has (RA-3). And `RULE_BLOAT {id}` for a rule body over 10 non-empty lines. Next step: `→ /magicspec rule remove {id}`, or for RULE_BLOAT `→ /magicspec rule amend {id}`.
    - A user-stated rule, and a rule with no origin record in its Document History, is checked on (b), (c) and the bloat test only. Engine-owned conventions are excluded, matched by heading text against `templates/rules.md` — never by ID, since a consumer's own C25-C27 collide numerically with the template's. Ventilation edits nothing (Actionable Guard); Remove keeps its single confirmation.
13. **Auto-Repair**: apply deterministic fixes immediately and narrate; for ambiguous cases emit one recommended command — never an option menu. Each fix ends with `(Revert: git restore {file})`.
    - **Workspace layout drift** (specs on disk differ from configured workspace path in `workspace.json`) → update `workspace.json` to reflect the actual spec location on disk; narrate `[Auto-Repair] Workspace layout fixed: '{ws}' path updated to {actual-path}. (Revert: git restore .magicspec/workspace.json)`. Do NOT present A/B/C variant options.
    - **Registry healing** (Ghost/Zombie entries in `INDEX.md`) → auto-execute registry repair; narrate `[Auto-Repair] Registry healed: {N} Ghost/Zombie entries resolved. (Revert: git restore .magicspec/{ws}/INDEX.md)`.
    - **Wiki stale** → auto-run `node scripts/executor.js export-wiki`; narrate `[Auto-Repair] Wiki refreshed.`.
    - **Shadow Logic** (files with ≥3 rationale markers, no spec) → emit `→ /magicspec spec create {module}` once per file (no menu).
    - **Plan Sync needed** → emit `→ /magicspec plan` (no option menu).
    - **Bloat Advisory**: run `node scripts/executor.js check-bloat --json`. Report any issues as advisory signals (non-halting, token-economy concern):
      - `SPEC_BLOAT` — spec file > 300 lines → suggest splitting into focused L2 specs.
      - `SPEC_DECOMPOSE` — spec file > 500 lines → recommend immediate decomposition.
      - `TASK_BLOAT` — task phase file > 250 lines → suggest decomposing into sub-tasks.
      - `TASK_DECOMPOSE` — task phase file > 400 lines → recommend splitting the phase.
      - `DOC_BLOAT` / `DOC_DECOMPOSE` — a working document (`INDEX.md`, `PLAN.md`, `TASKS.md`, `RULES.md`; workspace and global) > 30 KB / > 60 KB → apply the `→` remedy the signal carries. Every workflow reads these whole, so their size is paid on each read.
      Include bloat summary in the Advisory Report under **Spec Quality**.
14. **Report**: consolidated list of errors, warnings, and suggested repairs.
15. **Advisory**: generate Advisory Report (see §Advisory Report) for the audited scope.

### [Mode D] Focused Analysis

*Trigger: text argument provided (quoted string or non-workspace token).*

> **Scope**: if a workspace is also specified, focus is applied within that workspace's scope. Otherwise, focus applies **project-wide** (C15 scope not enforced — the focus directive itself acts as the scan boundary).
> **Depth Control**: exempt — targeted scan is narrow by definition. If focus resolves to >500 matched files, fall back to Invariant 6 thresholds.

1. **Parse Focus Directive**: extract the intent from the text argument (area, layer, concern).
2. **Targeted Scan**: instead of full project scan, narrow to directories/files relevant to the focus:
   - Match focus keywords against folder names, spec titles, module names, config sections.
   - No matches found → **HALT**: *"Could not map focus '{text}' to any project area. Try narrowing with a workspace: `/magicspec analyze {workspace} \"{text}\"`, or rephrase the focus."*
3. **Focused Gap Report**: same categories as Mode B (Covered/Uncovered/Orphaned/Drifted) but only for the matched area.

### Pre-Advisory Audit

Before generating recommendations, activate `@role:project-auditor`. Review all findings collected in Modes A/B/C/D and ask:

- **Severity Calibration**: is each finding classified at the correct severity, or has familiarity with the project lowered the bar?
- **Systemic Pattern**: do multiple Gap/Drift/Orphan findings point to a single root cause (e.g., a workspace scope misconfiguration, a naming convention drift) rather than isolated issues?
- **Blind Spots**: are there directories or specs that were NOT flagged but should have been — e.g., high-churn paths with suspiciously clean coverage?

Only after this pass, proceed to generate the Advisory Report categories below.

## Advisory Report — Findings Schema

| Category | Logic |
| --- | --- |
| **Covered** | Files explicitly mapped to a `Stable` spec (sub-classified: EXTRACTED / INFERRED / AMBIGUOUS). |
| **Uncovered** | Orphan files without spec mapping (confidence = UNCOVERED). |
| **Gaps** | `RFC` or `Draft` specs with no corresponding implementation. |
| **Drift** | `Stable` specs where `git diff` shows manual modification of logic blocks without a version bump. |
| **Shadow Logic** | Files containing rationale comments (NOTE/WHY/HACK/etc.) not captured by any specification. |
| **SDD Leak** | Product files referencing SDD artifacts (`.magicspec/` paths, task IDs, spec/plan file names) — dead references once a release excludes `.magicspec/`. |
| **Scaffold Coupling** | `SDD_SCAFFOLD_COUPLING` — the product's build, CI, packaging, source, or toolchain depends on the SDD or engine directories, so it stops working once the scaffold is removed. Invisible to the SDD Leak scan: structural coupling names no SDD artifact. Consumer projects only. |
| **Rule Retirement** | `RULE_RETIRE_CANDIDATE` / `RULE_BLOAT` — a rule whose cause is gone, that a higher tier or specification already covers, that deadlocks the agent, or whose body exceeds 10 lines. Advisory; user-stated and engine-owned rules are checked only as stated in Mode C step 12. |
| **Coherence** | `COHERENCE {class}` — a contradiction, duplicate definition or interaction gap between artifacts that share a mechanic (in plans also an ordering conflict), both sides quoted; a declared supersession is `COHERENCE superseded`. Resolved by `/magicspec spec amend` or `/magicspec plan`, never by the audit. |
| **Router Drift** | `ROUTER_DRIFT` — the command table of `SKILL.md` and the files of `workflows/` name different sets: a row with no file, or a file with no row. Shared modules in `references/` are exempt. |

### Advisory Report Criteria

- **Signal**: final report starts with 🟢/🟡/🔴 icon. 🟢 = <5% uncovered/drift AND <3 shadow logic files. 🟡 = AMBIGUOUS files >15% of total OR shadow files with ≥3 HACK/FIXME markers. 🔴 = any core engine drift or >25% project drift.
- **Actionable**: each Uncovered/Drift item must have a "Sync Path" — `→ /magicspec spec create {name}` for an uncovered item, `→ /magicspec spec amend {name}` for a drifted one, as the Action Proposals below list them. Shadow Logic items get `→ /magicspec spec create {module}`.
- **Engine Bias**: if engine files (this skill folder) are drifting → priority = `BLOCKER`.
- **Confidence Breakdown**: include a summary line: `Coverage: {extracted}% EXTRACTED, {inferred}% INFERRED, {ambiguous}% AMBIGUOUS, {uncovered}% UNCOVERED`.

## Engine Snapshot Update (Mandatory, All Modes)

After every successful `/magicspec analyze` run (Modes A, B, C, and D — including read-only audits), set the `engineVersion` key of the registry of workspaces, `.magicspec/workspace.json`, to the current value of `.version`, by `node scripts/executor.js record-engine-snapshot`: it adds the key if missing, changes no other key of the file and writes nothing when the snapshot already holds the version. A global registry's `**Engine Version:**` field is not written.

This is the contract consumed by [`CONSTITUTION.md` §1](../CONSTITUTION.md): the rule **narrates one informational drift line** recommending `/magicspec analyze` whenever the `engineVersion` snapshot diverges from `.version` (it never emits a `[y/n]` prompt). Skipping this step causes that drift line to re-narrate every session — by design, until `/magicspec analyze` runs.

This is a `.magicspec/` write — it does NOT trigger C14 (engine meta bump).

Graph Mode is not one of these modes: it revalidates nothing against the engine, so it leaves the snapshot as it is and the drift line keeps recommending `/magicspec analyze` until a mode above has run.

## Advisory Report — Recommendations Format

*Appended to Mode A/B/C/D reports. Chat-only output — never written to files.*

> **Purpose**: actionable recommendations beyond fix/repair. Helps the user improve spec quality, coverage strategy, and project structure.

### Advisory Report Categories

1. **Spec Quality**
   - Oversized specs (>300 lines) → suggest splitting into L1 + L2s.
   - Bare L1 without L2 children → suggest adding detail specs. Skip a spec whose header declares `**Concept-Only:** true` — a deliberate design-library entry, not a coverage gap.
   - L2 specs with no parent L1 → suggest grouping under an umbrella.
   - Specs with empty or stub sections → flag as incomplete.

2. **Coverage Strategy**
   - High-churn directories (≥10 commits in the last 30 days) without specs → prioritize coverage.
   - Test directories without corresponding test-suite spec → suggest `test-suite.md`.
   - Config-heavy areas (CI/CD, infra) without operational specs → suggest ops specs.

3. **Structural Improvements**
   - Workspace candidates: independent subdirectories that could benefit from their own workspace.
   - Rule retirement: rules the Mode C step 12 check finds obsolete, superseded, deadlocking or oversized → `RULE_RETIRE_CANDIDATE` / `RULE_BLOAT` findings with their next step.
   - Naming inconsistencies: spec filenames that don't match their title or covered module.

4. **Action Proposals**
   - Each advisory item ends with a concrete next step:
     - `→ /magicspec spec create {name}` for missing specs.
     - `→ /magicspec spec amend {name}` for outdated specs.
     - `→ /magicspec rule add "{convention}"` only for a candidate that cites an occurrence of divergence, passed the admission gate (RA-2, RA-3) and is placed at rung 3 or 4 (RA-4) — never for an "uncodified pattern" alone; a candidate placed at rung 0-2 is not surfaced as a rule (ventilation writes nothing).
     - `→ /magicspec analyze {workspace}` for deeper focused checks.
   - **Auto-Dispatch (C9 default)**: all advisory items are surfaced as a single action log in the Advisory Report. The agent does NOT prompt for per-item approval — items requiring action are batch-dispatched immediately where applicable, or surfaced as `→` next-step links the user can run on demand. Core-Amendment proposals (C27 E4) are the only exception that pauses for explicit user input; a hard-fork ambiguity is resolved by the Consequence Forecast (C27 DA-10), its premise recorded.

### Output Format (Chat)

```
## 📋 Advisory Report

### Spec Quality
- ⚠ `engine-core.md` (342 lines) — consider splitting into focused L2 specs
  → /magicspec spec create engine-core-lifecycle
  → /magicspec spec create engine-core-invariants

### Coverage Strategy
- 💡 `scripts/` has 12 files, 47 recent commits, no spec coverage
  → /magicspec spec create engine-scripts

### Structural Improvements
- 🔧 Workspace `{workspace}` WC2 duplicates global C15 (`RULE_RETIRE_CANDIDATE`, superseded)
  → /magicspec rule remove WC2

### No Action Needed
- ✅ All L1 specs have L2 children
- ✅ Naming conventions consistent across workspaces
```

## Reporting & Dispatch

### Proposal Template (Artifact)

- **Stack/Arch**: detected style + confidence.
- **Spec Matrix**: `# | Proposed Spec | Layer | Based On`.
- **Observed Conventions**: `# | Convention | Source` — destination: the owning specification.

### Dispatch Logic (Approved)

1. **Specs**: call `spec.md` "Creating a New Specification" (direct to Stable). Before the first write: `node scripts/executor.js checkpoint --workspace={active-workspace} --start --command=analyze` (with `--argument` when the invocation had one), then `Checkpoint: audited` with the report's findings as one decision; `Checkpoint: dispatched` after each batch, with the files.
2. **Dispatch**:
   - Registry Sync: update `INDEX.md`. Bump Registry version.
   - **Engine Snapshot**: run `node scripts/executor.js record-engine-snapshot`, which sets the `engineVersion` key of `.magicspec/workspace.json` to the value of `.version`. This snapshot is consumed by [`CONSTITUTION.md` §1](../CONSTITUTION.md) to detect when the engine has been upgraded since the last analysis. Add the key if missing.
   - Post-Update Review: run on all created specs before closing.
   - Context Regeneration: `node scripts/executor.js generate-context`.
   - **Graph Refresh**: `node scripts/executor.js export-wiki` once after all specs in this dispatch batch are written — spec mutations invalidate the graph and wiki. Best-effort — log `[Graph-Refresh] export-wiki failed: {err}. Wiki may be stale.` on failure and continue. Skip in Mode C/D when no dispatch occurred (read-only).
   - **Handoff (C9 / DA-6 / DA-9)**: after dispatch, compute the next step and narrate it as a Decision Record, then end the invocation — the next stage is named, never started: `[DR] Specs Stable — /magicspec plan is next. (Override: any /magicspec <command>)`. When the request's own words asked for the following stage too, run it and say in one line that the request asked for it. This is a Sequencing fork (DA-9): narrated, never posed as "Proceed to Plan/Run?". The sole pause condition is a **firing E3 hard-fork** (>1 incompatible architectural path with no objective DA-3 tiebreaker), surfaced as a DA-5 single question with a marked default.
   - `analyze` has no finalization: after the dispatch, and on any HALT after the record started, `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.

## Graph Mode

`/magicspec analyze graph [visualize]`, and `/magicspec graph [visualize]` as its alias, builds the specification knowledge graph of the whole project, analyzes its structure and, on request, renders it. It is read-only in the sense of Core Invariant 3: it writes nothing but the derived graph files under `.magicspec/.graph/` and changes no specification, plan or rule. It resolves no workspace (one graph spans every registered workspace, so Core Invariant 1 does not apply), starts no checkpoint, finalizes nothing and runs no step of Modes A to D; it leaves the engine snapshot alone (Engine Snapshot Update).

**Analysis triggers:** *"Build graph"*, *"Spec graph"*, *"Graph analysis"*, *"Knowledge graph"*, *"Community detection"*, *"Workspace discovery"*. **Visualization triggers:** *"Visualize graph"*, *"Graph HTML"*, *"Show graph"*, *"Open graph visualization"*, *"Generate graph visualization"*; the argument `visualize` says the same. Step 3 runs only for these.

### Graph Step 1: Build the Specification Knowledge Graph

Run the full extract, build, analyze and export pipeline over the SDD artifacts of `.magicspec/`:

```bash
node scripts/executor.js build-spec-graph
```

Report:

- **Graph size**: total nodes and edges.
- **God nodes** (top 5 by degree): architectural hotspots. Flag any god node whose `status` is not `Stable` as `PRIORITY_SPEC`.
- **Coverage** per workspace: specifications, files covered, coverage percentage.
- **Orphaned files**: scoped in `workspace.json` but covered by no specification's Canonical References; each is a gap candidate.
- **Missing Implements**: L2 specifications without an explicit `Implements:` link to a parent specification, with workspace and name.
- **Bridge specifications**: specifications that reference files across several workspaces, candidates for extraction into a cross-workspace specification.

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

The output is `.magicspec/.graph/graph.html`, an interactive page with community coloring, a node inspector and search. Tell the person where it is saved and that a browser opens it.

### Graph Step 4: Advisory

One consolidated advisory with a signal:

- 🟢 **Green**: no orphaned file, no missing `Implements`, every community with a Jaccard score of 0.5 or more.
- 🟡 **Yellow**: one to three orphaned files, or one or two missing `Implements`, or a community with a score from 0.3 to 0.5.
- 🔴 **Red**: a god node with no specification, a bridge specification, a community below 0.3, or an oversized community with a split suggestion.

Findings hand over to `/magicspec spec` (orphaned files or missing `Implements`: create or amend specifications), to `/magicspec rule` (boundary drift or a split suggestion: workspace boundaries or conventions) and to `/magicspec analyze` (the full ventilation, which adds the registry, the coverage and the rationale audit to what the graph shows). The report ends with one next command, named and not started.

**On a workspace in the 4.0 format**: Graph Steps 1 to 4 run for the 4.0 workspaces as follows and as written for the others.

1. **Build**: `node scripts/executor.js build-spec-graph`. Every unit of a set is a node `unit:{workspace}:{address}`, contained by its workspace, with a `references` edge to each unit it names. Report the graph size, the count of units and the god nodes. A set has no specification status and no specification coverage: `PRIORITY_SPEC`, orphaned files, missing `Implements` and bridge specifications do not apply to it.
2. **Wiki**: `node scripts/executor.js export-wiki` writes an article per document of a set, with the references each of its units makes and receives.
3. **Communities and page**: Graph Steps 2 and 3 as written.
4. **Advisory**: the signal of Graph Step 4, in which a set adds no orphaned file and no missing `Implements`. Whether a set's references resolve is the report of `check-docs`, not of the graph.

## On a 4.0 Workspace

Taken when the resolved workspace's entry in `workspace.json` carries `"format": "4"`; the steps below replace the workflow steps above, and every other section of this body applies unchanged. On any other workspace this section is skipped.

A set has no registry, no specification layers and no coverage by Canonical References: the registry audit and repair, the Canonical References check, the confidence taxonomy and the rationale audit that rests on them do not apply. Mode A is the reverse mode below; Modes B, C and D are the audit, Mode D narrowed to its focus.

### The Audit

The audit writes no document of the set. A workspace with no `product.md` has nothing to audit: report it, narrate `[DR] Next: /magicspec analyze first-time — the workspace has no documents. (Override: stop here)` and stop.

1. **Engine and project steps**: of Mode C, these apply as written: step 1 (self-check); the Router Parity, Phantom Commands and Setting Parity checks of step 2 and the Link Integrity check of step 3; step 6a (scaffold boundary); steps 7 and 7a (prompt quality and coherence, over the units and the plan of the set); steps 8 and 9 (graph and communities, as §Graph Mode states for a set); steps 10 and 11; and the wiki refresh of step 13.
2. **The set**: `node scripts/executor.js check-docs --workspace={active-workspace}`. Each finding is reported with the stage that owns it: `plan` for `plan.md` and what a missing milestone causes, `task` for a task file and what a missing task causes, `spec` for the rest, an open question included.
3. **The map and the code**: `node scripts/executor.js analyze-coverage --workspace={active-workspace}`. A requirement `unobserved` is owned by `task`, one `unchecked` by `spec`. A line `map:{key}: {path} is missing` or `{file}: no map row` is a finding owned by `spec`, which records what changed; the audit never edits `memory/map.md`.
4. **Containment**: Mode C step 6 as written, over the product files, with the classes of `references/rules/containment.md` §On a 4.0 Workspace besides its own; each finding keeps its remediation path.
5. **Rules**: the code is checked against the rule units of the workspace's `rules.md` and of `stack/{stack}/rules.md` in place of a workspace `RULES.md`, and against the conventions of the global constitution as before.
6. **Report**: activate `@role:project-auditor`, then the Advisory Report; each action proposal is the command of the stage that owns the finding. Update the engine snapshot as written.

### The Reverse Mode

`/magicspec analyze first-time` on a workspace with code and no `product.md` writes the set from the code, then replays its build against the code that exists. A workspace that holds `product.md` is not written this way (a change is `/magicspec spec`), and a workspace with no code has nothing to read: say which in one line and name `/magicspec spec {workspace}`. Depth Control applies. No product file is changed.

**During a move to 4.0**: a 3.x workspace whose folder holds `next/` is being moved (`workflows/migrate.md` §The Move to 4.0), and this mode is taken on it although the workspace is not yet in the 4.0 format. It writes into `next/` of that workspace, with the 3.x specifications of the workspace as a source beside the code (what the code does decides). `next/` is checked by `node scripts/executor.js migrate --to 4 --workspace={active-workspace}`, whose last lines are the checker's findings on it, wherever these steps run `check-docs`; no `pack`, `analyze-coverage`, wiki refresh or `mark-built` runs there before the apply step has moved the set into place, so step 5 and the `pack` and `mark-built` of step 3 wait for it. The report ends naming `/magicspec migrate --to 4 {workspace}`, whether or not findings remain: the dry run lists them and the person answers each `- Open:` line in the documents.

1. **Documents**: write the neutral layer, its cross-stack review and the stack layer by step 2 of `workflows/spec.md` §On a 4.0 Workspace, with the code as the source: a unit states what the code does, a premise only the requester can confirm is an `Assumption`, and behaviour the code leaves in doubt or that no check can observe is an `- Open:` line.
2. **Memory**: write the missing files of `memory/` from `templates/set/` without their comments and placeholder entries (`map.md` keeps its table header and no row); `mark-built` records into them and is the map's one writer.
3. **Plan and tasks**: write the milestones by `workflows/plan.md` §On a 4.0 Workspace, then the tasks of every milestone, one after another, by `workflows/task.md` §On a 4.0 Workspace; a task's `Creates` names the existing files it accounts for and its tests, and `node scripts/executor.js pack {task} --workspace={active-workspace}` runs for each.
4. **Replay in place of a build**: for each milestone in order, and each of its tasks after the tasks it is `After`, run every `Observe` of its `Done when` against the existing code. Only when all hold, record `- Done: {task} — {outcome}` in `memory/state.md`; an observation that fails or cannot run is an `- Open:` line on the unit it concerns, never a change of the code, and the task stays not done.
5. **Milestones**: when every `must` and `should` task of a milestone is done and its `Observed by` holds, run `node scripts/executor.js mark-built M{n} --workspace={active-workspace}`.
6. **Check and report**: run `check-docs` after each layer and after the replay, and `analyze-coverage` once at the end for the files no row holds; refresh the wiki; the report lists what was observed, what is open and what stays undescribed. Name `/magicspec spec {workspace}` for an open question, and otherwise the step the set waits for. The record: before the first write `checkpoint --start --command=analyze`, then `Checkpoint: audited`, `Checkpoint: dispatched` after each layer with its files, and `checkpoint --clear` after the report.

## Task Completion Checklist

```
Analysis Checklist — Mode A/B
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Pre-flight check passed (no invalid registry/meta drift)
  ☐ Depth Control obeyed; size-assessed before scanning
  ☐ Stack/Arch inferred; modules identified
  ☐ Mode correct (Analysis vs Re-Analysis Gap Report)
  ☐ RESCUE logic applied for renamed directories
  ☐ Auto-Dispatch (C9): proposed items created as Draft/Stable per MVC; action log surfaced
  ☐ Graph: export-wiki run after dispatch (skip if no dispatch occurred)
  ☐ Advisory Report appended to output
  ☐ Engine Meta: C14 bump if files of this skill folder were modified
  ☐ Engine Snapshot: `record-engine-snapshot` ran, so `engineVersion` in `.magicspec/workspace.json` is `.version`
  ☐ Engineer Posture (C25): no inline approval menu; user adjusts via /magicspec spec amend or git restore; an absent optional argument runs the default and is never asked for (E7)

Analysis Checklist — Mode C: Ventilation
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Depth Control noted (advisory only; Mode C never HALTs on file count — size is informational, not a gate)
  ☐ Self-check complete: engine integrity status noted (non-halting)
  ☐ Registry audit: orphans and unregistered files identified
  ☐ Router Parity: ROUTER_DRIFT check run over the command table and `workflows/` (a row without a file, a file without a row; `references/` exempt)
  ☐ Phantom Commands: PHANTOM_COMMAND check run over this skill folder, `docs/` and `README.md` (every `/magicspec {cmd}` mention resolves to a row of the command table; `magicspec-dev:*` exempt)
  ☐ Setting Parity: PHANTOM_SETTING check run over the `workspace.json` template and the shipped text (every setting has a reader under `scripts/`; environment variables and executor flags are outside it)
  ☐ Structural Integrity checked (if workspace specified)
  ☐ Coverage check: gaps and RESCUE opportunities reported (scope-bounded by C15)
  ☐ Confidence Taxonomy: analyze-coverage.js executed; EXTRACTED/INFERRED/AMBIGUOUS/UNCOVERED breakdown included
  ☐ Rationale Audit: extract-rationale.js executed; Shadow Logic files identified
  ☐ Containment Scan: product files scanned for SDD references (CONSTITUTION.md §6 classes, bare forms included); SDD_REFERENCE_LEAK findings reported as advisory with a stated remediation path
  ☐ Scaffold Boundary: product build, CI, packaging, source, and toolchain inspected for dependence on the SDD or engine directories; SDD_SCAFFOLD_COUPLING findings reported as advisory (consumer projects only)
  ☐ Prompt Quality Audit: @role:prompt-engineer sweep over existing AI-facing artifacts (PQ-1) performed; advisory only
  ☐ Spec Knowledge Graph: build-spec-graph.js executed; God Nodes and Orphaned files reported
  ☐ Wiki Staleness: WIKI_STALE check performed; advisory emitted if .graph/wiki/index.md older than spec sources
  ☐ Workspace Boundary Analysis: detect-communities.js --include-md executed; Jaccard alignment and split suggestions reported
  ☐ Documentation & Version Audit: DOC_SYNC check run (this engine's own repository only; skipped when `scripts/generate-checksums.js` is absent)
  ☐ Scope Blind-Spot: UNSCOPED check run for multi-workspace projects (top-level directories outside every workspace `scope`)
  ☐ Rule validation: RULES.md §7 compliance checked
  ☐ Rule retirement (RA-7): RULE_RETIRE_CANDIDATE / RULE_BLOAT findings reported as advisory with their next step; nothing edited
  ☐ Canonical References: all `Stable` specs checked for `## Canonical References`; `CANONICAL_MISSING` flagged (advisory — promote to Stable only after filling it)
  ☐ Bloat Advisory: check-bloat.js executed; SPEC_BLOAT/TASK_BLOAT signals included in Advisory Report
  ☐ Pre-Advisory Audit: `@role:project-auditor` applied; severity and patterns reviewed
  ☐ Auto-Repair: deterministic fixes applied (workspace layout, registry, wiki); single `→ /cmd` for ambiguous issues; zero option menus presented
  ☐ Report delivered: all findings consolidated before any HALT
  ☐ Advisory Report appended to output (with Confidence Breakdown + Shadow Logic + Graph Insights)
  ☐ Engine Meta: C14 not triggered (Mode C is read-only — C1 §7)
  ☐ Engine Snapshot: `record-engine-snapshot` ran, so `engineVersion` in `.magicspec/workspace.json` is `.version`
  ☐ Engineer Posture (C25): findings narrated declaratively; advisory items as actionable links, not approval prompts; no option menus; an absent optional argument runs the default and is never asked for (E7)

Analysis Checklist — Mode D: Focused
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Focus directive parsed and matched to project area
  ☐ Targeted scan completed (not full project)
  ☐ Focused Gap Report generated for matched area only
  ☐ Advisory Report scoped to focus area
  ☐ Engine Meta: C14 not triggered (Mode D is read-only)
  ☐ Engine Snapshot: `record-engine-snapshot` ran, so `engineVersion` in `.magicspec/workspace.json` is `.version`
  ☐ Engineer Posture (C25): focus area findings narrated; no approval menus; an absent optional argument runs the default and is never asked for (E7)

Analysis Checklist — Graph Mode
  ☐ No workspace resolved and no Mode A to D step run; nothing written but the derived files under `.magicspec/.graph/`; the engine snapshot left as it was
  ☐ Graph Step 1: `build-spec-graph` executed; size, god nodes, coverage, orphaned files, missing `Implements` and bridge specifications reported; `PRIORITY_SPEC` issued for an unstable god node
  ☐ Graph Step 2: `detect-communities --include-md` executed; Jaccard alignment, `BOUNDARY_DRIFT` and the split suggestions of an oversized community reported
  ☐ Graph Step 3: `graph.html` generated only for `visualize` or a visualization trigger, and its place told
  ☐ Graph Step 4: the advisory signal issued; one next command named and not started
```

*Examples*: `/magicspec analyze "check API coverage"`, `/magicspec analyze {workspace} "focus on tests"`.

## Handoffs

Where this workflow may hand over, and when:

- **Create specifications** → `/magicspec spec`: Proceed to create suggested specifications for uncovered areas. Condition: `gaps_detected`.
- **Plan repairs** → `/magicspec plan`: Name it as the next step to plan the repairs and the synchronization of the plan for discovered issues. Condition: `repairs_needed`.
- **Adjust workspace boundaries** → `/magicspec rule`: Graph Mode found boundary drift or a split suggestion; update `workspace.json` or the conventions. Condition: `boundary_drift`.
- **Run the full ventilation** → `/magicspec analyze`: Graph Mode shows only the graph; Mode C adds the registry, the coverage and the rationale audit. Condition: `deep_audit_needed`.
