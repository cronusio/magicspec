# Conception of MagicSpec

## 🧠 The SDD Philosophy

> *"No code without a spec. No spec without a plan."*

MagicSpec is built around a single conviction: **AI agents write better code when they are forced to think before they act.** Left unconstrained, they jump straight to implementation — producing code that is fragile, misaligned, and expensive to refactor. MagicSpec installs a structured pipeline that makes this impossible.

### Autonomous Partner (The "Magic" in MagicSpec)

The core design goal is to **keep humans out of the loop as much as possible** — without sacrificing control over what actually matters. In its latest evolution, MagicSpec moves from a "Manual Gateway" model to an **Autonomous Partner** model.

#### The Two User Profiles

MagicSpec is designed to support two fundamental modes of operation:

- **Type A — "AI Trust" (High Velocity)**: The user types the idea in plain words after `/magicspec`. The engine asks only what the idea leaves open, then runs the whole pipeline (`spec → plan → task → run`, then the scenarios and their repairs) through `goal` without stopping, and reports once. It asks nothing else but consent for what cannot be undone or goes outside the project.
- **Type B — "Expert Audit" (High Rigor)**: The user is a senior engineer who wants full transparency. They can inspect the `.magicspec/` workspace at any time to review the product description, the rules, the component specifications, the plan and the changes. Every fact has one address, so every decision can be traced to the unit it rests on.

#### Trust Mode

Once you describe what you want, the engine takes over:

- **Checked Documents**: The checker (`check-docs`) reads the document set without a model: unresolved and duplicate addresses, neutral units that use a stack's words, packs over their budget, changes without a status. A set with findings is not handed to a builder.
- **One Task, One Pack**: The builder of a task reads the pack computed for that task and nothing else of the documents, so its context stays small and complete.
- **Zero-Prompt Orchestration**: Tasks are decomposed, prioritized and planned without interrupting the user. Questions are reserved for consent (destructive or irreversible actions, releases) and for an idea too vague to specify.
- **Recorded Progress**: Each stage ends by recording its result in `memory/` and naming the next command; a milestone is recorded as built only when its `Observed by` holds on what was built.

Everything else is automated. The agent does the engineering. You approve the direction.

### Two-Layer Model

Every workspace in the 4.0 layout separates two layers, and the separation is checked:

**The neutral layer** (`product.md`, `rules.md`, `plan.md`, `spec/`)
Technology-agnostic. Describes *what* the product is and does: its purpose and scope, its components and their behaviour, how work is done on any stack. It is the permanent source of truth, and it names no technology.

*Example: If you move from Node.js and PostgreSQL to Go and MongoDB, the neutral layer stays as it is. You write a new stack layer and new tasks for the same behaviour.*

**The stack layer** (`stack/{stack}/`)
Stack-specific. Describes *how* one stack realizes the neutral layer: its tools and notions (`profile.md`), its own rules, its pinned libraries, and the names, signatures and paths of each component (`bind/`). The tasks of each milestone live here too.

This separation prevents a common failure mode in AI-assisted development: mixing "what we want" with "how we build it" in a single document, which leads to specifications that are impossible to reuse, validate or evolve independently. Before its first use the neutral layer is read by a reviewer of another stack, and every concept of one technology found in it is rewritten.

**Changes after the first version**
Nothing is edited in place once a version is built. A request, a defect report or a release note becomes a change in `changes.md`, with a kind (addition, revision, fix, withdrawal, stack or clarification) and a status that only moves forward: `open`, `placed`, `built`, or `satisfied` when the units already say it. A small fix takes the same path as a feature, with less in it.

> **The 3.x layout** keeps its own model: Layer 1 (concept) and Layer 2 (implementation) specifications in `specifications/`, a status lifecycle (`Draft → RFC → Stable`), Micro-specs for changes under 50 lines (C16), and a plan and task ledger. A 3.x workspace keeps working unchanged until `/magicspec migrate --to 4` moves it.

### Integrity by Design

The engine actively protects the integrity of the documents throughout the project lifecycle:

- **One Fact, One Address**: Every fact lives in one unit (a rule is `R1`, a behaviour of the component `hello` is `hello.1`, a task is `M2.T1`). Everything else refers to it, and the checker reports an address that resolves to nothing or to two units.
- **Observable Checks**: A requirement has an `Accept` line, a task a `Done when` with the way to observe it, a milestone an `Observed by`. Nothing is done until it is observed.
- **Ordered History**: `check-log` reads the committed history of `changes.md` and reports a change whose status went back.
- **Engine Integrity**: Core engine files are checksummed. Any untracked modification halts all workflows until the engine state is reconciled.

> **The 3.x layout** adds its own guards: the Quarantine Cascade blocks the tasks of Layer 2 specifications whose Layer 1 parent left `Stable`, Registry Parity requires every specification on disk to be registered in `INDEX.md` and planned, and Rules Parity flags a task plan written under older rules.

### Self-Improving Feedback Loop

`/magicspec status retro [{range}] [save]` looks back over a stretch of the work (days, weeks, two dates, two git references or a milestone) and says what it delivered, what was decided, what was found and what got in the way, each observation citing the commit, file or record it rests on. It writes nothing unless `save` is given; then it appends the retrospective to `RETROSPECTIVE.md` of the workspace. Its `Change` observations feed back into the rules and the specifications, closing the loop between what was planned and what was actually built.

> **The 3.x layout** also takes a retrospective automatically: a snapshot after every phase and a full retrospective, with DORA metrics, when the plan is complete ([Retrospective](retrospective.md)).
