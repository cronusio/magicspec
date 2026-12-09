# 🪄 MagicSpec — The SDD Operating System

MagicSpec is an agentic, Specification-Driven Development (SDD) workflow system. It acts as an operating system for AI coding agents, enforcing a rigorous, structured pipeline that ensures **no code is written until a specification is defined, reviewed, and planned.**

## 🧭 Core Philosophy

1. **Specs First, Code Later**: The AI agent is strictly forbidden from writing implementation code from raw user input. All ideas must first be synthesized into a Specification (`.magicspec/{workspace}/spec/*.md` in a 4.0 document set, `specifications/*.md` in the 3.x layout).
2. **Deterministic Process**: The system enforces a strict pipeline: *Thought → Spec → Plan → Task → Run → Code*.
3. **Governance via Rules**: All logic is governed by the engine's always-on constitution and the project's own rules (`rules.md` of a 4.0 workspace, `RULES.md` in the 3.x layout), and enforced by rigorous **Code Quality & Engineering Standards** (SOLID, DRY, KISS, YAGNI) during execution.
4. **Resilience & Integrity**: Continuous validation via SHA256 checksums and automated versioning (C14).
5. **Continuous Self-Improvement**: Built-in auto-retrospectives analyze actual usage data after every phase.

> For a deep dive into the SDD philosophy — Two-Layer Specification Model, Integrity by Design, Silent Orchestration, and the Self-Improving Feedback Loop — see [**SDD Philosophy**](conception.md).

## 🔗 The Workflow Pipeline

Magic operates through **4 core workflows** and **15 auxiliary workflows**, forming a complete lifecycle from raw idea to implemented code.

```mermaid
graph TD
    IDEA["💡 Idea"] --> INIT{"🏗️ Auto-Init"}
    INIT -->|.magicspec/ exists| SPEC
    INIT -->|.magicspec/ missing| CREATE["Create .magicspec/ structure"] --> SPEC
    INIT -.->|"existing code detected"| ANALYZE["🔬 Analyze"]
    ANALYZE -->|"proposals approved"| SPEC
    SPEC["📋 Specification"] <--> RULE["📜 Rule"]
    SPEC --> PLAN["🗺️ Plan"]
    PLAN --> TASK["✅ Task"]
    TASK --> RUN["⚡ Run"]
    TASK -.->|"a finding goes back"| PLAN
    RUN -.->|"drift goes back"| PLAN
    RUN --> CODE["🚀 Code"]
    RUN -.->|"auto: phase done"| RETRO["🔍 Retrospective"]
    RETRO -.->|Feedback loop| SPEC

    style INIT fill:#1e1e2e,stroke:#fab387,stroke-dasharray: 5 5
    style ANALYZE fill:#1e1e2e,stroke:#74c7ec,stroke-dasharray: 5 5
    style RULE fill:#1e1e2e,stroke:#9399b2,stroke-dasharray: 3 3
    style RETRO fill:#1e1e2e,stroke:#9399b2,stroke-dasharray: 3 3
```

### Core Workflows

| # | Workflow | Primary File | Purpose | Documentation |
| ---: | --- | --- | --- | --- |
| **1** | **Specification** | `spec.md` | Converts thoughts into structured specs. Manages lifecycle (Draft → RFC → Stable). | [Detailed Guide](spec.md) |
| **2** | **Plan** | `plan.md` | Reads Stable specs, builds dependency graphs and writes `PLAN.md`: phases, order and backlog. The one command for replanning. | [Detailed Guide](plan.md) |
| **3** | **Task** | `task.md` | Decomposes the planned phase into atomic tasks in `TASKS.md` and the phase workbooks, and hands findings back to the plan. | [Detailed Guide](task.md) |
| **4** | **Run** | `run.md` | Executes tasks sequentially or in parallel. Triggers automatic retrospectives at phase completion. | [Detailed Guide](run.md) |

### Auxiliary Workflows

| Workflow | Primary File | Purpose | Documentation |
| --- | --- | --- | --- |
| **Review** | `review.md` | Judges an idea, a specification, the plan or a diff without changing it, and writes only its record; `spec`, `plan` and `fix` apply what is accepted. | [Detailed Guide](review.md) |
| **Measure** | `measure.md` | Scores health, security and performance against a baseline and keeps the debt register. | [Detailed Guide](measure.md) |
| **Guard** | `guard.md` | Sets the limits of a session: warns before a destructive command, keeps edits inside a path. | [Detailed Guide](guard.md) |
| **Ship** | `ship.md` | Delivers finished work one stage per call — commit, push, pull request, land, watch, release, revert — and asks consent only before publishing or deploying. | [Detailed Guide](ship.md) |
| **Docs** | `docs.md` | Writes and checks the product's documentation: sync, write, diagram, notes, migration, onboarding. | [Detailed Guide](docs.md) |
| **Fix** | `fix.md` | Takes a reported defect, reproduces it, classifies it against the specifications by a closed rule, repairs it and leaves a check that fails without the repair. | [Detailed Guide](fix.md) |
| **Simulate** | `simulate.md` | Runs the product's user-interaction scenarios live where the product can be driven and traced where it cannot, labels every result and hands each failed step to `fix`. | [Detailed Guide](simulate.md) |
| **Goal** | `goal.md` | Pursues a goal in words, a phase or a number of tasks through the pipeline without pausing between steps, queues what needs consent and stops on a closed list of conditions. | [Detailed Guide](goal.md) |
| **Rule** | `rule.md` | Manages the project's rules (`rules.md` of a 4.0 workspace, the constitution `RULES.md` in the 3.x layout). Add/Amend/Remove project conventions. | [Detailed Guide](rule.md) |
| **Retrospective** | `status.md` (`retro`) | Collects metrics and generates recommendations. Level 1 (Snapshot) vs Level 2 (Full). | [Detailed Guide](retrospective.md) |
| **Analyze** | `analyze.md` | Audits project health (Ventilation); bootstraps specs from code; detects coverage gaps and drift. | [Detailed Guide](analyze.md) |
| **Status** | `status.md` | Read-only resume briefing: position, progress, blockers, and the one next command; `retro` renders a retrospective, written only with `save`. | [Detailed Guide](status.md) |
| **Resume** | `resume.md` | Continues what a session left unfinished: an interrupted command from its last checkpoint, a task in flight or a recorded goal; `save`, `list` and `show` keep session notes. | [Detailed Guide](resume.md) |
| **Graph** | `analyze.md` (Graph Mode) | The graph mode of `analyze`, with `/magicspec graph` as its alias. Builds the Specification Knowledge Graph: god nodes, orphaned files, community detection, wiki export, and the artifact index (`memory-query`) that finds the sections bearing on a question, with their lines and size. | [Detailed Guide](graph.md) |
| **Sync** | `sync.md` | Brings derived state back in line with its sources — registry counts, rule projections, the graph and wiki, progress counters, declared version anchors and registered documentation blocks — and reports what needs a judgement instead of settling it. | [Detailed Guide](sync.md) |
| **Migrate** | `migrate.md` | Moves a 2.x project to the skill folder, or one 3.x workspace to the 4.0 document set: a dry run, one consent question, then the apply step. | [Detailed Guide](migration.md) |
| **Help** | `help.md` | Lists the commands, explains one and offers to run it; a bare `/magicspec` opens it. | — |

## 🏗️ Architecture & Directory Structure

Once installed, MagicSpec sets up a clear separation of concerns in your project:

```plaintext
your-project/
├── .agents/skills/magicspec/ # ⚙️ SDD Engine, one skill (a host reads its own folder: a link to it)
│   ├── SKILL.md            #    Router: command grammar and command table
│   ├── workflows/          #    One body per command (spec, task, run, ...)
│   └── scripts/            #    Initialization & health-check scripts
└── .magicspec/             # 📦 Project State & Artifacts (Generated)
    ├── README.md           #    What the folder is and where to get the engine (kept under version control)
    ├── workspace.json      #    Registry of workspaces ("format": "4" marks a document set)
    └── {workspace}/        #    One folder per workspace (default name: main)
        ├── product.md      #    What the product is: purpose, scope, components
        ├── rules.md        #    How work is done on any stack
        ├── spec/           #    The behaviour of each component
        ├── stack/{stack}/  #    How one stack realizes it: profile, rules, bindings, tasks
        ├── plan.md         #    Milestones and the backlog
        ├── changes.md      #    Every change after the first version
        └── memory/         #    Live state, decisions, the map of what was built
```

> **Two layouts**: the tree above is the [4.0 document set](document-set.md), which `init` gives every new workspace: small addressed units from which each task's reading is computed. A workspace created by an earlier engine keeps the 3.x layout (`INDEX.md`, `RULES.md`, `STATE.md`, `PLAN.md`, `TASKS.md`, `specifications/`) until `/magicspec migrate --to 4` moves it ([Migrating](migration.md#from-3x-to-40)). Each workspace is in one layout.

> **Advanced Routing**: For large mono-repos, MagicSpec supports **Magic Workspaces**. By defining a `workspace.json`, you can host multiple isolated design environments (e.g. `.magicspec/core/`, `.magicspec/web/`) that all share the same engine without colliding.
>
> ```json
> {
>   "default": "core",
>   "workspaces": {
>     "core": { "description": "Backend services", "scope": ["src/core", "src/api"] },
>     "web":  { "description": "Web client",      "scope": ["src/web"] }
>   }
> }
> ```
>
> `default` selects the workspace when a command is given no argument. `scope` bounds every scan — analysis, coverage, and community detection ignore paths outside it. Omit `scope` to let a workspace see the whole project. Every command accepts a workspace name as its first argument to override the default (`/magicspec task web`).

**`.gitignore`**: `init --host` writes the skill folder and the files it generated from it into a managed block of your `.gitignore`, and keeps the block up to date on every run. To vendor the engine instead, add its folder to `.gitattributes` as `README.md` shows; `init` then leaves that folder out of the block.

## 🚀 Usage Guide

Talk to your AI agent (Claude Code, Codex, Qwen Code) using the following natural language triggers:

### 1. Authoring Specifications
>
> *"Analyze this idea and create a new specification."*
The agent will run the **Specification** workflow, writing the workspace's documents (`product.md`, `rules.md` and `spec/` of a document set; a file in `specifications/` and its `INDEX.md` row in the 3.x layout).

### 2. Planning Implementation
>
> *"Build an implementation plan for the stable specs."*
The agent will run the **Plan** workflow, writing the milestones to `plan.md` (`PLAN.md` in the 3.x layout); the **Task** workflow then decomposes the next milestone into atomic tasks. Each stage ends by naming the next command and how much reasoning it takes, so you can switch the model between stages.

### 3. Executing Tasks
>
> *"Start the implementation from the next task."*
The agent will run the **Run** workflow, picking the most prioritized task and implementing it.

All four core workflows support **argument routing** to scope operations to a specific workspace or provide directives:

```bash
/magicspec spec {workspace} "new features" # Author specs in one workspace
/magicspec plan {workspace}                # Plan only for one workspace
/magicspec plan "postpone phase 4"         # Guided replanning
/magicspec task "decompose phase-2"        # Guided decomposition of a phase
/magicspec run {workspace} "phase-1"       # Execute phase 1 in one workspace
/magicspec analyze "check API coverage"    # Focused analysis on a specific area
```

## ⚖️ Consistency & Safety

MagicSpec includes built-in "Pre-flight" checks:

- **Consistency Check**: Before planning, the engine verifies that specifications match the actual file structure and project configuration. **After updating the engine, it is highly recommended to run the `/magicspec analyze` command to ensure full synchronization.**
- **Engine Integrity**: All core logic files are validated against their stored hashes before execution.
- **Quarantine Cascade (C12, 3.x layout)**: Implementation tasks are automatically halted if their conceptual foundation (L1 Spec) is no longer stable.
- **One Stage per Command**: Spec → Plan → Task → Run runs one stage per command; each stage writes what the next needs and names it without starting it, so you can open a new chat or switch the model between stages and lose nothing. `/magicspec goal` runs the stages without pausing.
- **Agent Memory (`memory/state.md`, `STATE.md` in the 3.x layout)**: A live project state digest read first in every session. Tracks position, decisions, blockers, and constraints. Checkpointed automatically after every workflow: when a workflow reports `checkpoint saved`, ending the session loses nothing. Work left in flight (a task marked `In Progress`) is reported in one line at the start of the next session, with the dead ends already recorded against it.
- **Task Verification**: No task is marked complete without a confirmed completion checklist.

## 🔍 Self-Improving Engine (Retrospective)

The Retrospective system is Magic's heartbeat. It detects:

- **Recurring Bottlenecks**: Patterns that slow down development across phases.
- **Context Friction**: Redundant steps or complex rules that waste agent "brain" capacity.
- **Zombie Specs**: Outdated or inconsistent specifications.

It runs **automatically** after every phase completion, providing the user with a table of metrics and actionable recommendations to improve the workflow.

[Main Repository](https://github.com/cronusio/magicspec) | [The 4.0 Document Set](document-set.md) | [Migrating](migration.md) | [Distribution Guide](distribution.md) | [Developing the Engine](development.md) | [Context Economy](context-economy.md) | [Engine Integrity (Checksums)](checksums.md) | [Repository Settings](repository-settings.md) | [Repository Steward](repository-steward.md)
