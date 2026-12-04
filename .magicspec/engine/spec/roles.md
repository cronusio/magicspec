# roles — The lenses applied at workflow gates

Depends on: —

## Purpose

Declarative cards, one per role, that tell an agent which lens to apply at a named gate of a workflow, what it produces and to whom it hands over; a workflow activates a role by its identifier and the card says how it works.

## Requirements

### roles.1 — Eighteen cards in one shape

The engine ships eighteen cards — code reviewer, code simplifier, code skeptic, coder, constitutional reviewer, debugger, docs specialist, orchestrator, planner, project auditor, prompt engineer, retrospective analyst, simulator tester, spec critic, test engineer, interface designer, game developer and end user — each with a header naming its identifier, name, layer (manager, executor, reviewer or advisor), the workflow gates that trigger it, its outputs, its handoffs and the rules it relates to, followed by its mission and its operating protocol.

- Accept: every card's header parses with each of those fields, and its identifier equals its file name
- Rev: 3 — C12

### roles.2 — Every card is reachable and every handoff lands

Each card is activated by at least one workflow body, every gate a card names exists in the body it names, and every handoff names an existing card.

- Accept: the pre-flight's role registry reports no missing, dormant or dangling card

### roles.3 — Execution roles

The planner builds and reviews a plan adversarially before it is written; the orchestrator runs independent tracks in parallel and unblocks them; the coder builds a task within its declared files and the containment rules; the debugger finds a cause by reproduction before any repair; the docs specialist keeps documentation in step with what changed.

- Accept: each of those cards states its gate and its handoff on success and on failure

### roles.4 — Review and governance roles

The code reviewer, simplifier, skeptic and test engineer review a task's change at the gates of a run; the spec critic, project auditor, constitutional reviewer, retrospective analyst and prompt engineer review specifications, audits, rules, retrospectives and instruction text; the prompt engineer also turns prose that arrives with a command into an intent statement; the simulator tester runs user scenarios; the interface designer carries an interface from design context to verification by looking.

- Accept: the prompt engineer's card holds an input pass section that ends in an intent statement and resolves a finding without asking

### roles.5 — The game developer designs a mechanic in measures

When the product is a game, or the work at hand specifies a game mechanic, the game developer writes the design down. The product's description states its pillars, the experiences every mechanic must serve, and its anti-pillars, the ones it rejects. Each mechanic states a hypothesis that can fail — if the player does this, they feel that, and it shows in something a playtest can see — its rules, its tuning parameters, each with a safe range and what raising or lowering it does, and its feel targets as measures: a word such as responsive, heavy or floaty becomes a time from input to reaction, a count of frames, a height or a duration. A mechanic is stated in what the player does and perceives, never in the structures of a game engine, which belong to the stack. The specification holds each parameter's range and the acceptance it must meet, and the tuned value lives in the game's data, so tuning a number changes no specification. The mechanic the player repeats most often comes first in the order, then each mechanic after the one it stands on, and within a layer the riskiest first. Menus and the on-screen display are interfaces and go to the interface designer.

- Accept: the game developer's card states the pillars and anti-pillars, the hypothesis with what shows it, the parameters with their ranges, the feel targets as measures with no unmeasured adjective, the order of mechanics and the handoff of menus and the on-screen display to the interface designer; the spec body activates `@role:game-developer` at its game design gate
- Rev: 1 — C11
- Assumption: one card carries a mechanic from its design to its check, beside the interface designer, rather than separate design, programming and testing cards — if wrong: the card splits into a design card and a verification card, and the three gates keep their places

### roles.6 — The game developer builds a mechanic apart and checks what a machine can

Before building on a game engine, its version is read from the project and its interfaces are taken from that version's documentation, never from memory. Each mechanic is first built in a scene of its own that one command launches, holding only what the mechanic needs, with its tuning parameters read from data that can be changed while it runs and the minimum feedback that lets its feel be judged; the mechanic's code is the game's code from the start, and the game takes nothing from such a scene. The rules run from a seed and from the game's own count of steps, never the wall clock, so a run replays exactly. The agent checks what a machine can establish: the rules and formulas, every state reached, a captured frame that shows an acceptance criterion, a log free of errors and, for a game whose rules advance in turns or discrete steps, a skilled scripted player that wins, a weak one that struggles and an idle one that loses within a bound; no threshold is lowered to make a check pass. What only a person can judge — whether it is fun, how it feels, how it sounds — is recorded as waiting for a playtest, with a short list of things to try, and never as passed; nothing waits for that playtest, and the person's verdict arrives as an interruption or an amendment. After three rounds of tuning in which the hypothesis does not show, the numbers stop: the rule, the controls or the hypothesis changes, and the dead end is recorded. Every asset taken from a third party or a generator is recorded with its source and its licence. The first playable slice of a game has a goal, a way to win, a way to lose and a way to start again.

- Accept: the game developer's card states the engine version read from the project, the scene per mechanic launched by one command with its parameters in data, the seeded rules, the scripted players of a game with discrete rules, feel recorded as waiting for a playtest and never as passed, the stop after three rounds, the asset record and the slice's goal, win, loss and restart; the task body activates `@role:game-developer` at its game task gate, the run body at its game implementation gate, and the coder's card names the stance
- Rev: 1 — C11

### roles.7 — The end user judges the experience, as an application's user or as a player

The end user judges a running product from its user's side, against the user's goal rather than the specifications: it knows only what the product is for and the goal of the journey it walks, and when the host can give it a context that does not hold the specifications it judges there, so what was written does not anchor what it finds. It walks the journeys of a simulation run whose steps ran live, through one lens per kind of product. As an application's user it judges convenience and economy: the steps, inputs and waits the goal took against the fewest it needs, input asked again that the product already holds, a default that does not fit most users, a dead end with no way back, and every element, field, option, step or message the goal does not use, each a candidate to remove. As a player it judges critically whether the game is worth playing: whether the first minute makes clear what to do and why, whether the repeated loop offers a decision, a risk or a variation or only repetition, whether the challenge is neither trivial nor unfair, whether the goal and the reward pull the player on, and whether the player would start again. Each journey ends in a verdict — for an application: would use, would put up with or would leave; for a game: hooked, indifferent, bored or frustrated — with the moment that decided it, and each proposal names the specification it would change. Its verdicts are the agent's judgement and are labelled so: a proposal is never a defect, and a verdict on a game is a proxy that leaves its playtest waiting, as roles.6 states. A journey traced rather than run gives only what can be counted — steps, inputs, elements — and says so. When no step of the run failed, its next step is the amendment of the specification that its largest proposal names. It differs from the simulator tester, which checks each step against what a specification states; from the interface designer, which specifies an interface and verifies it against its design system; and from the scope lens of a review, which judges what a specification includes before anything is built.

- Accept: the end user's card states what it knows when it judges, the two lenses with their criteria and their verdicts, the proposal that names a specification, the label of the agent's judgement and the traced journey that gives only counts; the simulate body activates `@role:end-user` in an experience pass after the live steps of a run, and the game developer's card hands a built mechanic to it for a proxy playtest
- Rev: 1 — C12
- Assumption: one card with a lens per kind of product, rather than a mode of the simulator tester or two cards — if wrong: the lenses become a mode of the simulator tester's card, or two cards, and the experience pass keeps its place

### roles.8 — A card whose lenses never meet keeps them in a folder

A card is one file, read whole by the gate that activates it. A card whose lenses never apply to the same product, or whose parts are read at different gates while the whole exceeds 150 lines, keeps an entry file — its header, its mission, the protocol every part shares and a table that names which fragment is read at which gate or for which kind of product — and a folder of the same name that holds the fragments; a gate reads the entry and only the fragment the table names. A fragment has no header, is not a card and is reached only through its entry; the role registry counts the entry. A card holds no program: the automation a fragment needs is a subcommand of the engine's runner, which the fragment names. Size alone splits no card.

- Accept: the end user's card is an entry file with a folder of two fragments, one per lens; every fragment an entry's table names exists, and every file of a card's folder is named in its table; the pre-flight reports a fragment that is named but missing, or present but not named; no card's folder holds a program
- Rev: 1 — C12
- Assumption: 150 lines is where the part of a card a gate does not use costs more than keeping a second file — measured on 2026-12-04, the sixteen built cards hold 35 to 122 lines and every gate reads its card whole, so none is split — if wrong: the bound moves, and the cards it then crosses are split by this unit
