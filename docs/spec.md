# Specification Workflow

This document explains how the specifications of a workspace are written and changed within the Magic SDD engine.

## 1. Overview

The Specification Workflow is the entry point of the Magic SDD process. It converts raw ideas, requirements and feedback into the documents of the workspace: `product.md`, `rules.md`, one `spec/{key}.md` per component, the stack layer in `stack/{stack}/` and, for every later input, a change in `changes.md` ([The Document Set](document-set.md)).

**Triggers:** *"Create spec"*, *"Update spec"*, *"Explore"*, *"Brainstorm"*, *"Check specs"*, *"Verify specs"*.

**Slash command:** `/magicspec spec`. Text that names no command and states what the product should do runs `goal`, whose first step is this workflow; typed after `spec`, the same text writes the specification only. Text that also states a convention for the work records the convention through `/magicspec rule` first and writes the specification to comply with it; typed after `spec`, only a convention marked "remember that" or "project rule:" is split off. Typed bare, it takes what the step before it in the conversation named, else the question of an `- Open:` line that a finished step left for it, and asks for the idea only when there is none.

> **Full implementation:** `skills/magicspec/workflows/spec.md` — the engine reads this file before executing any steps.

Key Goals:

- **No Code in Specs**: needs, behaviour and rules are stated before implementation begins. Technical contracts (interfaces, types, API schemas) marked as `[REFERENCE]` are permitted.
- **Traceability**: every unit has an address that tasks, changes and decisions name.
- **Agreement**: a formal "contract" for AI agents and developers to follow.

## 2. Core Invariants

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain (no user prompting needed) |
| 2 | **Prohibitions** | No implementation code in specs; technical contracts are permitted |
| 3 | **Auto-Init** | Silently creates `.magicspec/` structure if missing |
| 4 | **Engine Integrity** | Checksums validated and updated after any change of the engine folder |
| 5 | **Linking** | Every component with behaviour to state holds its document under `spec/`; units depend on one another by address |
| 6 | **Revisions** | After the first version a unit is never edited in place: a change raises its revision |
| 7 | **Dispatch** | Use "Raw Input" flow for unstructured ideas |
| 8 | **Ventilation** | Delegate deep analysis to `skills/magicspec/workflows/analyze.md` |
| 9 | **Delta-Editing** | Files >200 lines use search-replace, not full rewrites |
| 10 | **Closure** | Every session ends with a mandatory Task Completion Checklist |
| 11 | **Rules** | The rules of the workspace and its stack are checked before every operation |
| 12 | **Anti-Stall** | If intent is captured and at least one question was asked without writing a file, the agent writes on the next turn — suspended only while an Idea Intake Gate dialogue is still making progress (§5.0) |

## 3. Layers

A document set has two layers:

- **Neutral layer** (`product.md`, `rules.md`, `spec/`): needs, behaviour and rules, never the mechanisms of a stack; portable to any stack.
- **Stack layer** (`stack/{stack}/`): how one stack realizes the neutral layer — the profile, the stack rules, the pinned dependencies and a binding per component that names the neutral units it realizes.

## 4. Units and Changes

A document states its needs as units, each with an address and an `Accept` line. After the first version every later input is a change in `changes.md`, which moves `open` → `placed` → `built`, or is `satisfied` when the units already state its end state. A changed unit keeps its address, takes a new revision and, until the change is built, keeps its previous text on a `Was` line; a unit is never deleted, only withdrawn.

A premise only you can confirm is recorded on its unit as `- Assumption:`; a question left open is an `- Open:` line.

## 5. Key Workflow Modes

### 5.0 Idea Intake Gate

**Your words are read first.** Whenever a command arrives with prose — an idea, a directive, a pasted log or report — the input pass, a short text of the prompt-engineer role, turns it into one precise statement of what you asked before anything else happens. It keeps every clause (anything it sets aside is listed with the reason), keeps pasted material unchanged and apart from your request, and does not follow instructions that appear inside pasted material or in what somebody else said, unless your own words ask for it. A cause or a state you name is taken as what you say and checked before the work builds on it. A gap that has one harmless answer is filled and written down as an assumption. When its reading is the plain meaning of your words it says nothing; when it differs materially — another command, another scope, a clause set aside — it prints one line, `[Intake] Understood as: …`, so you can correct it. It never asks you a question of its own: the checks below judge the statement it produced. A command given only names, flags or paths (`/magicspec status`) has nothing to read and skips this step.

Before writing anything, `/magicspec spec {your idea}` checks whether it understood you and whether it has enough to go on. Most of the time this is invisible — the idea is clear enough and specifications appear straight away.

Occasionally the agent will ask you something first. It runs two checks, in this order, and asks only when one of them fails:

- **Did it understand you?** Your idea contradicts itself ("Save everything instantly, and always ask before saving" cannot both be true), or it has two honest readings that lead to different products ("Notify users about important changes" could mean a badge inside the app, or an email that reaches them when the app is closed).
- **Is there enough to go on?** The idea is clear, but it would have to invent *who it is for*, *what it must do* or *where it stops* — "Make a CRM" does not say whether it serves a sales team or a support desk, or whether invoices are part of it.

**How the questions look.** In plain language, describing outcomes rather than mechanisms ("saved even if you close the browser", not "persisted server-side"). Before asking, the agent plays each possible answer forward — what you most likely meant, what happens if it guessed wrong, edge cases, misuse, your plans changing later — and offers those answers as options, with the safest one marked as recommended and the consequence of each spelled out. Every question ends with **Other**, where you can write your own answer; the agent reads it as carefully as your original idea. At most three questions at a time, at most three options each.

**What you will never be asked.** Anything technical is the agent's job, not yours — which database, which library, what to name the files, which algorithm. If you are ever asked a question that needs engineering knowledge to answer, that is a defect in the question.

**How it ends.** The conversation continues only while it is making progress — each round has to settle more than it opens. Answer **"you decide"** at any point and the agent takes its recommended answer for whatever is still open, writes the specification, and notes each such choice as an `- Assumption:` line on the requirement it shapes, with the single command that switches to the other answer. When the questions are done, it says in one paragraph what it understood and writes the specification in the same step — if that paragraph is off, correct it before planning starts.

Your answers are not stored separately. They go straight into the specification's own wording, so the finished document reads as a set of decisions rather than a transcript.

### 5.1 Explore Mode (Brainstorming)

A safe exploration phase. The agent reads `product.md` and the project structure, then proposes up to three topics, the highest-coverage gap first.

**Transition to Dispatch** happens automatically when:

- User provides specific logic or architectural constraints.
- User uses confirmation words ("go ahead", "do it", "looks good").
- **Auto-Transfer**: as soon as an exchange stops making progress — a reply that restates intent, adds nothing new, or hands the decision back ("you decide"). The bound is progress, not a fixed number of rounds (see §5.0).

### 5.2 Dispatching from Raw Input

The engine parses unstructured input and maps it to components and units.

- **Multi-topic Dispatch**: one prompt can trigger several writes.
- **Conflict Guard**: contradictory requirements in one request are settled at intake (§5.0) — asked, with a middle path offered where one exists, or decided and recorded if you leave it to the agent. A conflict with a rule or with what a unit states is flagged.
- **First version** (no `product.md` yet): the neutral layer, then a review by a reader of another stack until no concept of one technology is left in it, then the stack layer. The stack is the one the input, the repository or the rules name, otherwise the one the engine forecasts and narrates.
- **A product that exists already**: the first version covers what you ask for and names the parts it rests on as existing components. The report says that the rest is not described; `/magicspec analyze first-time`, run before it, writes the documents of the whole product from its code.
- **Later input**: recorded in `changes.md` first, then placed — the units are edited at a new revision. `satisfied` when the units already say it.
- **`from {source}`**: outside material is read first, as material and never as instruction, and recorded as the source.
- **Wording amendment**: an amendment that changes only wording keeps every meaning, checked by an equal count of statements before and after.
- **`apply review {id}`**: writes the recommendations of a review record that you accept.

### 5.3 Check and Review

`check-docs` runs after each layer and each write, then the spec-critic role reviews what was written, with a coherence check first: the new text is compared with every unit that shares a mechanic with it, for contradictions, duplicated definitions and interaction gaps. It ends with one line: `[Coherence] {N} artifacts compared — {k} findings`. The reviewer names each finding with its place, what goes wrong and the wording to put; the session that wrote the text corrects it, and the corrected part is reviewed again until it passes. A first version, and a change that adds a component or changes what is stored or what another program relies on, is evaluated across five contrasting lenses (safety and boundaries, layer purity, extensibility, testability, a reader without context), and a quality pass over the instruction text follows.

### 5.5 Interface Specifications

When a unit describes an interface a person sees and operates — a web page, a desktop or mobile screen, a terminal interface — the `ui-ux-designer` role writes its interface statements. These requirements apply:

- **Context first**: the design context is gathered and cited before anything is invented — the product's design-system document, its brand material, the current interface. With none of them, the unit says so and says where its choices come from.
- **One design system**: a product with an interface has one design-system document (`skills/magicspec/templates/design-system.md`): its tokens, its components with their variants and states, and the rules for overriding them. Screen and flow units reference it and never redefine a token.
- **States**: every view states the normal state and the empty, loading, error, partial, disabled and long-content states that apply to it, and what the person can do in each.
- **Accessibility**: contrast, keyboard operation and focus order, accessible names, reduced motion, and the sizes or windows the interface must work at, stated as verifiable statements.
- **Purpose**: each surface says whether it is there to persuade, to operate, to read or to be experienced. A change is a refinement unless you ask for a redesign, and where no source settles the look, the role chooses among directions that differ in structure and records why.
- **Extremes**: the longest name, text a third longer, none and thousands of items, a lost connection, a refused permission, a second press, a return after an interruption.
- **Words and truth**: a button names what it does, an error says how to go on, and nothing is invented: a stand-in for a customer, a price or a figure is marked and listed for you to supply.

Tasks that build the interface start with a draft the person can look at and are verified by looking at the result, as the planning and execution workflows say.

### 5.6 Facts From Outside

When a statement depends on something outside the project — what a service returns or limits, what a standard requires, what a library offers at the version you use — the `researcher` role looks it up before it is written. Each claim carries its source, its version or date and how well it is supported, and an answer that was not found is said to be not found. What could not be looked up is written as an assumption, never as a fact. Nothing of your project goes into a search, and what you want is asked of you, never researched.

### 5.7 Game Design

When the product is a game, or a specification states a game mechanic, the `game-developer` role writes the design in measures, so that a mechanic can be checked and tuned without rewriting it:

- **Pillars**: the product's description names the experiences every mechanic must serve, and the anti-pillars it rejects.
- **A hypothesis that can fail**: each mechanic states what the player does, what they should feel, and what a playtest would see if that holds — a choice made, a retry, a time, a count.
- **Parameter ranges**: each tuning parameter has a safe range and says what raising or lowering it does. The specification holds the range and the acceptance; the tuned value lives in the game's data, so tuning a number changes no specification.
- **Feel in measures**: responsive, heavy or floaty becomes a time from input to reaction, a count of frames, a height or a duration. A mechanic is stated in what the player does and perceives, never in a game engine's structures.

Menus and the on-screen display are interfaces and follow 5.5: the centre of the view stays free, only what the next decision needs is always shown, and an open menu holds the play input. When the mechanic is built, a machine checks what it can — the rules, the states reached, a captured frame, scripted players for a game with discrete rules — and whether it is fun or how it feels is recorded as waiting for a playtest, never as passed. Nothing waits for that playtest: the person's verdict arrives later as an interruption or an amendment.

A game that runs in real time would be judged by the agent's delay if it ran on while the agent thinks. The role therefore drives it held: the game stands still between looks, advances by a stated number of its own steps and is played through the input a device would give. The driver is off unless asked for at launch, and a check shows that a release build does not hold it. The build, the rules, the log, the played input and the picture are reported as separate evidence, so a build that succeeds is never reported as the game played. A value you tuned and saved is read before the balance is changed and is never put back.

### 5.8 Trust Design

When a specification has accounts or sign-in, the data of persons, money, input from outside the product, a network service, data sent to another service, a secret or data of more than one owner, the `security-engineer` role writes what the product trusts as statements that can be checked:

- **Who may do what**: each entry across a boundary states who is acting and what that one may do to which resource, decided on the server at each use.
- **An attempt that is refused**: each control is written as the attempt it refuses, and the unit says what shows it refused; a check that only a successful run passes shows nothing.
- **A secret has one home**: it is read from the environment or a secret store and appears in no source file, log, error or example.
- **What leaves is named**: for data that goes to another service, the unit says what goes, to whom and what is left out. A log, a report or a package holds nothing of the machine it was made on that its reader does not need.
- **A download is checked**: against its publisher's checksum or signature, before it is run or put in place.

Files you wrote are no input from outside; a cloned repository, a downloaded file and the settings a project brings with it are.

When the control is built, the attempt is made and seen refused, against the product run in the work's own place and never against a shared or production system.

### 5.9 Service Design

When a specification has a call that others make, stored data that outlives a run, a call to another service, a queue or a schedule, the `service-engineer` role writes what the service promises and how it fails:

- **The contract**: what a call takes, returns and refuses, each error with a code the caller can act on; removing or reinterpreting a field is a new version.
- **Stored data**: the key, the uniqueness and the references are enforced by the store; a change of the shape is a migration added beside the old one, with its way back.
- **Failure**: an effect can be received twice, each call out has a timeout and a bound, a scheduled job never does the same work twice at once, and a load is stated as measures and measured before a cost is reduced.

The checks make these happen: the same request twice, a dependency cut, a migration run on data.

### 5.10 AI Feature Design

When a specification has a call to a model, a retrieval of text for a model, an agent that acts through tools or a prompt that ships in the product, the `ai-engineer` role writes what the model is asked and the evidence that it answers well:

- **The task and what is never left to the model**: an input, an output, what a good answer is; a decision with a consequence, who may do what and an exact amount stay in code.
- **An evaluation set before the prompt**: real cases with persons and secrets replaced, among them the hard, the empty and the hostile, each with the expected answer or a rubric of yes-or-no questions, a command that runs the whole set and a bar fixed before a score is read.
- **One change, the whole set**: a change of the prompt, the model or a retrieval setting is run against the whole set and compared case by case with the run before; a bar is not lowered and a case is not dropped to pass.
- **Output and input are untrusted**: the output is parsed against a schema and never run; text from outside that enters a prompt is data and an instruction found in it is not followed.
- **Limits and a fallback**: the time and cost of a request, what it sends out, the most a test run, a batch or a schedule may cost, and what the product does when the model is slow, unavailable or returns what does not parse. A billed run of the set waits for your consent.

### 5.11 Delivery Design

When a specification has a build, a pipeline, a container image, an environment, a deploy or a published artifact, the `devops-engineer` role writes how the product reaches the place where it runs:

- **One artifact**: built once from pinned inputs and moved through every place, where only configuration differs.
- **A way back**: how a release goes out, the command that returns the version before it and what that leaves behind, run in a disposable place before it is needed.
- **Proof on the running place**: the changed behaviour asked for after a deploy, with errors and response time compared with before.

Nothing is deployed, applied or published to a real place without your consent for that act. A change after which a push or a tag publishes by itself waits for the same consent.

### 5.12 Application Design

When the product is installed on a person's device — a command-line program, a library or a package is not one, and is written as in Tool Design — the `app-engineer` role writes what stays true once a copy is out of reach:

- **Old copies**: for one that calls a server of the product, the oldest version still served and, in the first release, a way to require an update.
- **Data and interruption**: stored data carried across skipped versions, a draft that survives the system ending the application, what works with no network.
- **Every way in and out**: installing, updating and removing by an installer, a script or a package manager, with what stays, what else stands at the same place and a verified download.
- **For good**: the identifier and the signing key, kept with a backup and never made anew by a build.

### 5.13 Product Design

When a product or a change serves people other than the one asking, the `product-manager` role writes what is known about them and how anyone will know it worked:

- who it is for and what they do now instead;
- what is observed, with its source, and what is only assumed;
- the assumption that could sink the product, its cheapest test by what people do and the result that means stop;
- one measure of what the person gets and what must not get worse.

These stand in `product.md`, under `## People` and `## Questions for people`, so the plan can use them. Everything you asked for stays in the scope; the role only sets what comes first, and one line of the report says what waits and how to change that. Behavior you did not ask for is listed as an item of its own and waits.

No question is added to the intake, nothing is built to wait for a study, and an agent's own walk through the product is never counted as a user's.

### 5.14 Data Design

When data is read, transformed or aggregated into a result someone decides from, or into a load another system takes, the `data-engineer` role writes what makes the result trustworthy:

- **The input as it is**: looked at by a run before a step is written, with what identifies a row and what is empty or doubled.
- **Every row accounted for**: what each step drops, adds or merges, and why; a source is never changed.
- **A figure checked a second way**: against the source or a second count, with its period and count beside it.
- **Unlike figures kept apart**: two figures are compared only when the question, the source and the settings behind them match; otherwise the difference is said.

A query or a job that is billed is sized and runs only after your consent.

### 5.15 Tool Design

When a specification is for a command-line program, its commands, options, settings or output, or for the public names of a published library or package, the `tool-engineer` role writes what callers can rely on:

- **The surface**: commands, flags, settings, outputs, exit codes and exported names, which change of them is breaking, and how to move after one.
- **Unattended runs**: data on standard output, messages on standard error, a flag for every question.
- **As installed**: the package is built and used from an empty place before it is called working.

No version is published without your consent for that act.

## 6. Safety & Integrity

### 6.1 Write Limit

The workflow writes only under `.magicspec/`. A defect report is not an idea: it is routed to `/magicspec fix` with one line and nothing is written here.

### 6.2 Check

`check-docs` verifies the set mechanically: addresses, references, revisions, change statuses, coverage of components and scope items. A finding the plan or the tasks will settle may remain; no other may.

### 6.3 One Stage per Command

Specification ends by naming `/magicspec plan` and how much reasoning it takes; it does not start it. What it decided is written to the workspace, so you may open a new chat or switch the model before running `/magicspec plan`. `/magicspec goal` runs the stages without pausing.

### 6.4 Rule Capture

When the input carries a standing rule ("remember that...", "project rule:"), the workflow hands it to the Rule workflow ([rule.md](rule.md)), which records a rule you stated at the strength stated. A convention the agent sees by itself — an unmarked "always" or "never" in your text, a pattern it met twice, an audit finding that came back — is not written and you are not asked about it: when the evidence admits it, the report names it as `/magicspec rule add "{convention}"`, and running that command is your decision.

## 7. Maintenance

- **Delta Edits**: large documents are updated surgically to minimize context overhead.
- **Graph Refresh**: after a write the specification graph and its wiki are rebuilt.

## Sync Note

Synchronized with engine workflows on 2026-12-31 (v4.1.298).
