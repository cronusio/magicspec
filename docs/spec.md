# Specification Workflow

This document explains the lifecycle, structure, and management of project specifications within the Magic SDD engine.

## 1. Overview

The Specification Workflow is the entry point of the Magic SDD process. It converts raw ideas, requirements, and feedback into structured, versioned documents located in `.magicspec/specifications/`.

**Triggers:** *"Create spec"*, *"Update spec"*, *"Explore"*, *"Brainstorm"*, *"Review registry"*, *"Check specs"*, *"Verify specs"*.

**Slash command:** `/magicspec spec`, or `/magicspec` followed by the idea itself: text that names no command and states what the product should do runs this workflow with one `[DR]` line whose override is `/magicspec rule "{text}"`. Text that also states a convention for the work records the convention through `/magicspec rule` first and writes the specification to comply with it; typed after `spec`, only a convention marked "remember that" or "project rule:" is split off.

> **Full implementation:** `skills/magicspec/workflows/spec.md` — the engine reads this file before executing any steps.

Key Goals:

- **No Code in Specs**: Technical requirements are defined before implementation begins. Technical contracts (interfaces, types, API schemas) marked as `[REFERENCE]` are permitted.
- **Traceability**: Every requirement links to its implementation layer.
- **Agreement**: A formal "contract" for AI agents and developers to follow.

## 2. Core Invariants

The engine enforces 12 mandatory invariants during every spec operation:

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain (no user prompting needed) |
| 2 | **Prohibitions** | No implementation code in specs; technical contracts are permitted |
| 3 | **Auto-Init** | Silently creates `.magicspec/` structure if missing |
| 4 | **Engine Integrity (C14)** | Checksums validated and updated after any `skills/magicspec/` modification |
| 5 | **Linking** | Every spec must be registered in `INDEX.md` |
| 6 | **Status** | Enforce Draft → RFC → Stable → Deprecated lifecycle |
| 7 | **Dispatch** | Use "Raw Input" flow for unstructured ideas |
| 8 | **Ventilation** | Delegate deep analysis to `skills/magicspec/workflows/analyze.md` |
| 9 | **Delta-Editing** | Files >200 lines use search-replace, not full rewrites |
| 10 | **Closure** | Every session ends with a mandatory Task Completion Checklist |
| 11 | **Rules** | `RULES.md` is the project constitution; check before every operation |
| 12 | **Anti-Stall** | If intent captured and >=1 question asked without writing a file, the agent must write a Draft spec on the next turn — suspended only while an Idea Intake Gate dialogue is still making progress (§5.0) |

## 3. Specification Layers

Magic uses a two-level layering system:

- **Layer 1 (Concept)**: Abstract, technology-agnostic requirements and business logic.
- **Layer 2 (Implementation)**: Concrete realization of a Layer 1 concept in a specific technology stack (e.g., Node.js, Python). Must reference its parent via the `Implements:` field.

> **Layer Respect**: A Layer 2 spec cannot transition to **Stable** unless its Layer 1 parent is also **Stable**.

## 4. Status Lifecycle (Encapsulated)

Specifications move through a lifecycle. In **Trust Mode (C9)**, transitions are hidden from the user:

1. **Draft**: Initial exploration and mapping.
2. **RFC (Request for Comments)**: Completed design, open for feedback. Transient in Trust Mode.
3. **Stable**: Approved/finalized design. **Auto-Stabilization** occurs if no conflicts detected.
4. **Deprecated**: Superseded or removed functionality.

> **Autonomous Mode**: The engine may auto-promote statuses (`Draft -> Stable`) silently if no architectural risks or `RULES.md` contradictions exist.
>
> **Minimum Viable Completeness (MVC)**: For auto-promotion, a spec needs `Overview` + at least one substantive design section. Missing optional sections do not block promotion.
>
> **Amendment Rule**: When a Stable spec receives substantive new requirements (minor or major version bump), its status reverts to `RFC`. Typo-only patches (0.0.X) do not require a status change.

## 5. Key Workflow Modes

### 5.0 Idea Intake Gate

**Your words are read first.** Whenever a command arrives with prose — an idea, a directive, a pasted log or report — the prompt-engineer role turns it into one precise statement of what you asked before anything else happens. It keeps every clause (anything it sets aside is listed with the reason), keeps pasted material unchanged and apart from your request, and does not follow instructions that appear inside pasted material. When its reading is the plain meaning of your words it says nothing; when it differs materially — another command, another scope, a clause set aside — it prints one line, `[Intake] Understood as: …`, so you can correct it. It never asks you a question of its own: the checks below judge the statement it produced. A command given only names, flags or paths (`/magicspec status`) has nothing to read and skips this step.

Before writing anything, `/magicspec spec {your idea}` checks whether it understood you and whether it has enough to go on. Most of the time this is invisible — the idea is clear enough and specifications appear straight away.

Occasionally the agent will ask you something first. It runs two checks, in this order, and asks only when one of them fails:

- **Did it understand you?** Your idea contradicts itself ("Save everything instantly, and always ask before saving" cannot both be true), or it has two honest readings that lead to different products ("Notify users about important changes" could mean a badge inside the app, or an email that reaches them when the app is closed).
- **Is there enough to go on?** The idea is clear, but it would have to invent *who it is for*, *what it must do* or *where it stops* — "Make a CRM" does not say whether it serves a sales team or a support desk, or whether invoices are part of it.

**How the questions look.** In plain language, describing outcomes rather than mechanisms ("saved even if you close the browser", not "persisted server-side"). Before asking, the agent plays each possible answer forward — what you most likely meant, what happens if it guessed wrong, edge cases, misuse, your plans changing later — and offers those answers as options, with the safest one marked as recommended and the consequence of each spelled out. Every question ends with **Other**, where you can write your own answer; the agent reads it as carefully as your original idea. At most three questions at a time, at most three options each.

**What you will never be asked.** Anything technical is the agent's job, not yours — which database, which library, what to name the files, which algorithm. If you are ever asked a question that needs engineering knowledge to answer, that is a defect in the question.

**How it ends.** The conversation continues only while it is making progress — each round has to settle more than it opens. Answer **"you decide"** at any point and the agent takes its recommended answer for whatever is still open, writes the specification, and notes each such choice under *Constraints & Assumptions* as *Assumption (forecast)*, with the single command that switches to the other answer. When the questions are done, it says in one paragraph what it understood and writes the specification in the same step — if that paragraph is off, correct it before planning starts.

Your answers are not stored separately. They go straight into the specification's own wording, so the finished document reads as a set of decisions rather than a transcript.

### 5.1 Explore Mode (Brainstorming)

A safe exploration phase. The agent scans `INDEX.md` and project structure, then proposes "Creative Sparks" (topics for new specs or refinement).

**Transition to Dispatch** happens automatically when:

- User provides specific logic or architectural constraints.
- User uses confirmation words ("go ahead", "do it", "looks good").
- **Auto-Transfer (C9)**: as soon as an exchange stops making progress — a reply that restates intent, adds nothing new, or hands the decision back ("you decide"). The bound is progress, not a fixed number of rounds (see §5.0).

### 5.2 Dispatching from Raw Input

The engine parses unstructured user chat and maps it to specification domains.

- **Multi-topic Dispatch**: A single user prompt can trigger multiple spec operations simultaneously.
- **Conflict Guard**: Contradictory requirements in one request are settled at intake (§5.0) — asked, with a middle path offered where one exists, or decided and recorded if you leave it to the agent. A conflict with `RULES.md` or an existing Stable spec is flagged.
- **Auto-Stabilization**: Specs that pass all checks (no RULES.md conflicts, no circular dependencies, MVC satisfied) are auto-promoted to Stable.
- **Registry Entry**: A spec's row in `INDEX.md` carries a short description: what the spec is for and when to open it, in at most two sentences. An amendment leaves it unchanged unless that purpose changed; the change history stays in the spec's own Document History. To find which spec covers a mechanic, search the spec text.

### 5.3 Post-Update Review (C24 — Critic Persona)

After every spec update, the engine switches to a **Critic Persona** and re-reads the spec for:

- **Coherence with the other specifications** — checked first. The new or amended text is compared with every other specification that shares a mechanic with it, found by the names it uses and not only through the specifications it lists as related, for contradictions, duplicated definitions and interaction gaps (something produced that nothing consumes, or the reverse). A contradiction or gap blocks promotion to Stable until one side is amended, the new text is revised, or a precedence is decided and recorded as an assumption; a duplicate definition is replaced by a link. A change that deliberately overrides another specification declares it in its Implementation Notes and is reported as superseding instead of blocking. The check ends with one line: `[Coherence] {N} artifacts compared — {k} findings`.
- Internal contradictions and logical gaps.
- Compliance with `RULES.md` conventions.
- Missing or broken cross-references.

### 5.4 Batch Stabilization

Multiple specs can be promoted to Stable in a single pass (L1 specs first, then their L2 dependents), preserving layer dependency order.

### 5.5 Interface Specifications

When a specification describes an interface a person sees and operates — a web page, a desktop or mobile screen, a terminal interface — the `ui-ux-designer` role writes its `## Interface` section (the template `skills/magicspec/templates/spec.md` carries it, optional). Four requirements apply:

- **Context first**: the design context is gathered and cited before anything is invented — the product's design-system specification, its brand material, the current interface. With none of them, the specification says so and says where its choices come from.
- **One design system**: a product with an interface has one design-system specification (`skills/magicspec/templates/design-system.md`): its tokens, its components with their variants and states, and the rules for overriding them. Screen and flow specifications reference it and never redefine a token.
- **States**: every view states the normal state and the empty, loading, error, partial, disabled and long-content states that apply to it, and what the person can do in each.
- **Accessibility**: contrast, keyboard operation and focus order, accessible names, reduced motion, and the sizes or windows the interface must work at, stated as verifiable statements.

Tasks that build the interface start with a draft the person can look at and are verified by looking at the result, as the planning and execution workflows say.

### 5.6 Game Design

When the product is a game, or a specification states a game mechanic, the `game-developer` role writes the design in measures, so that a mechanic can be checked and tuned without rewriting it:

- **Pillars**: the product's description names the experiences every mechanic must serve, and the anti-pillars it rejects.
- **A hypothesis that can fail**: each mechanic states what the player does, what they should feel, and what a playtest would see if that holds — a choice made, a retry, a time, a count.
- **Parameter ranges**: each tuning parameter has a safe range and says what raising or lowering it does. The specification holds the range and the acceptance; the tuned value lives in the game's data, so tuning a number changes no specification.
- **Feel in measures**: responsive, heavy or floaty becomes a time from input to reaction, a count of frames, a height or a duration. A mechanic is stated in what the player does and perceives, never in a game engine's structures.

Menus and the on-screen display are interfaces and follow 5.5. When the mechanic is built, a machine checks what it can — the rules, the states reached, a captured frame, scripted players for a game with discrete rules — and whether it is fun or how it feels is recorded as waiting for a playtest, never as passed. Nothing waits for that playtest: the person's verdict arrives later as an interruption or an amendment.

## 6. Safety & Integrity

### 6.1 Consistency Check (Pre-flight)

Before any plan is generated, the workflow verifies:

- **Path Validity**: Target spec file exists on disk.
- **Layer Integrity**: L2 spec's L1 parent is Stable.
- **Registry Sync**: Spec is registered in `INDEX.md`.
- **Version Drift (RE-1)**: Spec `Version:` header matches `INDEX.md` record.
- **Engine Integrity**: `skills/magicspec/` checksums are valid (C15 Filter).
- **Cross-Workspace Parity**: Detects spec name collisions across workspaces. At creation a colliding name is renamed with the workspace after the layer prefix (`l1-auth.md` → `l1-{workspace}-auth.md`).
- **File-Header Parity**: Status and version in file header match `INDEX.md`.
- **Stale References**: A `Related Specifications` or `Implements` link to a `Deprecated` spec is reported as `STALE_REFERENCE` — an advisory, never a HALT.

### 6.2 Version Drift Guard (RE-3)

If `VERSION_DRIFT` is detected on the target spec, the engine **HALTs** before writing changes, preventing corruption of the audit trail from untracked external edits.

### 6.3 Quarantine Cascade (C12)

If a Layer 1 spec drops status (e.g., Stable → RFC), all dependent Layer 2 specs are automatically quarantined and their tasks blocked.

### 6.4 One Stage per Command

Specification ends by naming `/magicspec plan` and how much reasoning it takes; it does not start it. What it decided is written to the workspace, so you may open a new chat or switch the model before running `/magicspec plan`. `/magicspec goal` runs the stages without pausing.

### 6.5 T4 Rule Capture with Tier Routing

When user input contains a standing-rule signal ("remember that...", "project rule:"), the Spec workflow captures it as a T4 trigger and hands it to the Rule workflow's pipeline (see [rule.md](rule.md)) instead of guarding it itself:

1. **Tier Routing**: Global vs. workspace-scoped target file selection.
2. **Admission**: a rule the user wrote is recorded at the strength stated; a rule the agent composed is admitted only on evidence.
3. **Guards and reviews**: duplication, the §1–6 Constitutional Guard (contradiction → **HALT**), then the constitutional and wording reviews — all before anything is written.

If the update halts first (version drift, cross-workspace parity, or a missing file), the T4 rule is queued behind that HALT by a single rule and handed to the Rule workflow once the HALT is resolved — never written early, never dropped.

## 7. Maintenance

- **Version Bumping**: Semantic Versioning (Major.Minor.Patch). Minor for additions; Major for breaking changes; Patch for typos.
- **Document History**: Every change recorded in the file's internal history table.
- **Delta Edits**: Large specs updated surgically to minimize context overhead.
- **Structural Refactor**: When merging or splitting specs, the agent performs a Refactoring Sweep updating all T-IDs in `TASKS.md`.

## On a 4.0 Workspace

On a workspace in the 4.0 layout ([The 4.0 Document Set](document-set.md)) there is no registry, no Layer 1 and Layer 2 and no status lifecycle; each document is written from its template in `templates/set/`.

- **First version** (no `product.md` yet): the neutral layer (`product.md`, `rules.md`, one `spec/{key}.md` per component), then a review by a reader of another stack until no concept of one technology is left in it, then the stack layer (`stack/{stack}/`: profile, stack rules, pinned libraries, one `bind/{key}.md` per component) once the stack is named.
- **Every later input** is a change in `changes.md`, never an edit in place: it is recorded `open` (or `satisfied` when the units already say it), then placed: the units are edited at a new revision, and the text of the built revision is kept beside them until the change is built.
- A premise only you can confirm is an `- Assumption:` line on its unit; a question left open is an `- Open:` line.
- `check-docs` runs after each layer and each step, and `@role:spec-critic` reviews what was written. The stage ends by naming `/magicspec plan`, or `/magicspec spec` with what is still missing.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.35).
