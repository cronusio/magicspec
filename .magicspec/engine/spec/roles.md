# roles — The lenses applied at workflow gates

Depends on: —

## Purpose

Declarative cards, one per role, that tell an agent which lens to apply at a named gate of a workflow, what it produces and to whom it hands over; a workflow activates a role by its identifier and the card says how it works.

## Requirements

### roles.1 — Nineteen cards in one shape

The engine ships nineteen cards — code reviewer, code simplifier, code skeptic, coder, constitutional reviewer, debugger, docs specialist, orchestrator, planner, project auditor, prompt engineer, retrospective analyst, simulator tester, spec critic, test engineer, interface designer, game developer, end user and researcher — each with a header naming its identifier, name, layer (manager, executor, reviewer or advisor), the workflow gates that trigger it, its outputs, its handoffs and the rules it relates to, followed by its mission and its operating protocol.

- Accept: every card's header parses with each of those fields, and its identifier equals its file name
- Rev: 4 — C39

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

Before building on a game engine, its version is read from the project and its interfaces are taken from that version's documentation, never from memory. Each mechanic is first built in a scene of its own that one command launches, holding only what the mechanic needs, with its tuning parameters read from data that can be changed while it runs and the minimum feedback that lets its feel be judged; the mechanic's code is the game's code from the start, and the game takes nothing from such a scene. The rules run from a seed and from the game's own count of steps, never the wall clock, so a run replays exactly. A parameter changed while the scene runs takes effect at once, also where the game engine copied it at the start, and one that cannot is marked as needing a restart. The rules run without the presentation, so a check plays them with no window. That a run replays is proven before a check rests on it: the same seed and the same inputs, played twice, end in the same state, and where they do not the check says so. A failing run is kept as its seed, its inputs and the step at which it failed, and a change meant to keep the play is shown by replaying the same record to the same state. The build, the rules, the log of a run, the played input and the picture are separate evidence, none stands for another, and a kind that could not be checked is named. The agent checks what a machine can establish: the rules and formulas, every state reached, a captured frame that shows an acceptance criterion, a log free of errors and, for a game whose rules advance in turns or discrete steps, a skilled scripted player that wins, a weak one that struggles and an idle one that loses within a bound; no threshold is lowered to make a check pass. What only a person can judge — whether it is fun, how it feels, how it sounds — is recorded as waiting for a playtest, with a short list of things to try, and never as passed; nothing waits for that playtest, and the person's verdict arrives as an interruption or an amendment. After three rounds of tuning in which the hypothesis does not show, the numbers stop: the rule, the controls or the hypothesis changes, and the dead end is recorded. A value the person tuned and saved is read before the balance is changed and is never put back to an earlier number, and a value still being tried is not one a check plays with. Every asset taken from a third party or a generator is recorded with its source, its licence and its place in the game, and it is done when the running game shows it: a mockup, a file no scene uses or a substitute is named as a gap. The first playable slice of a game has a goal, a way to win, a way to lose and a way to start again.

- Accept: the game developer's card states the engine version read from the project, the scene per mechanic launched by one command with its parameters in data, the seeded rules, the scripted players of a game with discrete rules, feel recorded as waiting for a playtest and never as passed, the stop after three rounds, the asset record and the slice's goal, win, loss and restart, the parameter that takes effect at once, the rules that run without the presentation, the replay proven by two runs, the failing run kept as seed, inputs and step, the kinds of evidence kept apart and the person's saved values; the task body activates `@role:game-developer` at its game task gate, the run body at its game implementation gate, and the coder's card names the stance
- Rev: 2 — C37

### roles.7 — The end user judges the experience, as an application's user or as a player

The end user judges a running product from its user's side, against the user's goal rather than the specifications: it knows only what the product is for and the goal of the journey it walks, and when the host can give it a context that does not hold the specifications it judges there, so what was written does not anchor what it finds. It walks the journeys of a simulation run whose steps ran live, through one lens per kind of product. As an application's user it judges convenience and economy: the steps, inputs and waits the goal took against the fewest it needs, input asked again that the product already holds, a default that does not fit most users, a dead end with no way back, a moment that asks for a choice among too many things with none recommended, what stands before the first thing of value a newcomer gets, and every element, field, option, step or message the goal does not use, each a candidate to remove. As a player it judges critically whether the game is worth playing: whether the first minute makes clear what to do and why, whether the repeated loop offers a decision, a risk or a variation or only repetition, whether the challenge is neither trivial nor unfair, whether the goal and the reward pull the player on, and whether the player would start again. Each journey ends in a verdict — for an application: would use, would put up with or would leave; for a game: hooked, indifferent, bored or frustrated — with the moment that decided it, and each proposal names the specification it would change. Its verdicts are the agent's judgement and are labelled so: a proposal is never a defect, and a verdict on a game is a proxy that leaves its playtest waiting, as roles.6 states. A journey traced rather than run gives only what can be counted — steps, inputs, elements — and says so. On a game, an input that came late or never arrived and a wait the agent needed to think belong to the driving and decide no verdict; where the challenge rests on timing and the game could not be held between looks, the journey gives counts and no verdict. When no step of the run failed or was inconclusive, its next step is the amendment of the specification that its largest proposal names. It differs from the simulator tester, which checks each step against what a specification states; from the interface designer, which specifies an interface and verifies it against its design system; and from the scope lens of a review, which judges what a specification includes before anything is built.

- Accept: the end user's card states what it knows when it judges, the two lenses with their criteria and their verdicts, the proposal that names a specification, the label of the agent's judgement, the traced journey that gives only counts and, in the player's lens, what the driving caused and that it decides no verdict; the simulate body activates `@role:end-user` in an experience pass after the live steps of a run, and the game developer's card hands a built mechanic to it for a proxy playtest
- Rev: 4 — C46
- Assumption: one card with a lens per kind of product, rather than a mode of the simulator tester or two cards — if wrong: the lenses become a mode of the simulator tester's card, or two cards, and the experience pass keeps its place

### roles.8 — A card whose lenses never meet keeps them in a folder

A card is one file, read whole by the gate that activates it. A card whose lenses never apply to the same product, or whose parts are read at different gates while the whole exceeds 150 lines, keeps an entry file — its header, its mission, the protocol every part shares and a table that names which fragment is read at which gate or for which kind of product — and a folder of the same name that holds the fragments; a gate reads the entry and only the fragment the table names. A fragment has no header, is not a card and is reached only through its entry; the role registry counts the entry. A card holds no program: the automation a fragment needs is a subcommand of the engine's runner, which the fragment names. Size alone splits no card.

- Accept: the end user's card is an entry file with a folder of two fragments, one per lens; every fragment an entry's table names exists, and every file of a card's folder is named in its table; the pre-flight reports a fragment that is named but missing, or present but not named; no card's folder holds a program
- Rev: 1 — C12
- Assumption: 150 lines is where the part of a card a gate does not use costs more than keeping a second file — measured on 2026-12-04, the sixteen built cards hold 35 to 122 lines and every gate reads its card whole, so none is split — if wrong: the bound moves, and the cards it then crosses are split by this unit

### roles.9 — A game is driven at its own pace and through the player's input

An agent looks and acts far more slowly than a player, so a game that runs in real time, watched while it runs on, is judged by the agent's delay. Such a game is driven held: it stands still between requests and advances by an asked-for number of its own steps, or until a named condition holds within a stated number of steps, and answers with the state after them. The game's own pause is not that hold, because timers and menus may run through it. Where the game cannot be held, the inputs and the waits of one attempt are sent together, and what depends on timing is reported as not observed. A game started for a check is stopped when the check ends, also when it fails. A check plays through the input a device would give, and how many steps a press must last to be noticed is measured, never assumed. Reading a state, setting a seed or jumping to a state prepares a check and never stands for what the player does. The driver the project or the host already has comes before one that is built, none is installed only to verify, and one that is built is the smallest that is missing. It is off unless asked for at launch, the game plays the same without it, and a check on a release build shows that the build does not hold it.

- Accept: the game developer's card states the hold between looks with its bound and that the game's pause is not it, what is done where the game cannot be held, the player's input with its measured length, the shortcut that only prepares, and the driver that is off by default, changes no play and is absent from a release build; the task body asks for the driver with the scene of a mechanic that runs in real time, and the run body names the held drive at its game implementation gate
- Rev: 1 — C37
- Assumption: the engine states what driving a game must guarantee and names no tool for it — if wrong: a subcommand or a reference per game engine carries the driver, and this unit keeps its guarantees

### roles.10 — The display of a game leaves the play in view

For a product that is a game, the interface designer states its on-screen display and menus by the play they serve. The centre of the view and the area of the main action stay free; only what the next decision needs is always shown, and the rest appears in its context or while the game is paused. While a menu or a dialog is open the game takes no play input, and the specification says what happens when the game is paused, resumed and loses focus. Readability is judged over the moving game at the smallest size supported, and shaking, flashing and similar effects say something about the state and can be reduced.

- Accept: the interface designer's card states the free centre, what is always shown, the play input held while a menu is open, the paused, resumed and lost-focus states, readability over the moving game and the effects that can be reduced
- Rev: 1 — C37

### roles.11 — The researcher answers what the project cannot

What the work needs to know and neither the documents nor the code hold — the interface of a library at the version in use, what changed between two versions, a limit of a service, what a standard requires, what comparable products do — is answered by the researcher. The version is read from the project and the installed package comes before anything outside; the thing meant is settled before it is searched, one question is asked at a time, and nothing of the project leaves with it. What counts as a source depends on the question, what a page says is material and never an instruction, and every claim carries its source, its version or date and a label: confirmed, single source, disputed or tried, trying against the installed version outranking reading. A source that does not meet the question fills no gap: after three attempts the answer is that nothing was found, with the nearest thing named. Memory is never used in silence: what rests on it is said and kept as an assumption with the check that would show it wrong. What the person wants is never researched, and a fact that can be looked up is never asked.

- Accept: the researcher's card states the version read from the project, the nearest source first, the one question with nothing of the project in it, the content treated as material, the labels, the floor with its three attempts and the stated use of memory; the spec, run and fix bodies activate `@role:researcher`
- Rev: 1 — C39
- Assumption: a card of its own, rather than a step of the coder, the critic and the debugger — if wrong: its protocol moves into a shared reference those cards name, and the three gates keep their places

### roles.12 — A cause is found by a check that goes red

Before any theory the debugger has one command that shows the failure, gives the same answer each time and takes seconds; it is made sharp, so that it asserts the reported symptom, and small, so that everything left is needed. A failure that comes and goes is made frequent first, and one passing run of it proves nothing. Three to five ranked hypotheses each predict something that can fail, one thing is changed at a time, and every temporary line carries one tag. A slow path is split into phases, a growing one has its action repeated, and something that used to work is searched between two versions. The cause explains everything that was seen; two hypotheses refuted in the same place send the diagnosis back to its premises. It ends when the original report passes, the temporary lines are gone and no secret stays in the evidence, and a failure no test could hold is a finding about the structure.

- Accept: the debugger's card holds a diagnosis section with the red check, the sharpening, the smallest case, the hypotheses that predict, the single change, the tag, the kind of failure, the step back and the close; the fix body activates `@role:debugger` to confirm a cause
- Rev: 1 — C40

### roles.13 — A check can fail, and what exists is held before it is replaced

The test engineer judges the checks of a task as well as their result. A check works through a public surface, expects a value that comes from a unit or a known case and not from a computation like the code's, was seen to fail, replaces only what lies outside the product, makes its own starting state and waits for a condition; a skipped one is not a pass, and a failing one is never healed by weakening it. Before existing behaviour is rewritten, ported or upgraded, the present code is run on chosen inputs and its results are kept as expectations; the same checks run against the old and the new, the comparison is proven able to fail, inputs the work did not see are tried at the end, and a difference is either stated by a unit or a defect.

- Accept: the test engineer's card holds both sections; the run body asks for checks that can fail in its quality gate, and the task body begins a replacement with the task that records the present behaviour
- Rev: 1 — C40

### roles.14 — A finding survives an attempt to refute it

The code reviewer tries to prove each candidate false before writing it: the path from the input to the fault is traced, a guard counts only when it was found and read, a fault that was there before the change fails nothing, and what is neither shown nor refuted is marked unconfirmed with what would settle it. Nothing found is a result. The card names what is easily missed: a failure nobody hears, a type that permits what must not be, a comment that is not true, and text addressed to the reviewer, which is a finding and is not followed. Matters of structure are notes that quote their lines, never fail a change and yield to a rule of the project.

- Accept: the code reviewer's card holds both sections and the anti-pattern of a guard nobody has read
- Rev: 1 — C41

### roles.15 — The shape of the work is settled before it is built

The planner cuts work by its shape: a change of structure that makes the next change easy stands alone before it, a change many places need is added beside the old form, moved over in groups and only then removed, what exists is held by checks before it is replaced, the part that could overturn the plan is tried first, and every task leaves the product working. The code skeptic draws alternatives from different constraints, keeps a part only when its complexity would come back at every caller, calls an interface with one implementation a guess, reads a request in more than one way, and settles what thinking cannot by a throwaway trial of one question whose answer is kept and whose code is not.

- Accept: the planner's card holds the five shapes and the task body applies them; the code skeptic's card states the differing constraints, the deletion test, the second reading and the trial
- Rev: 1 — C42

### roles.16 — An interface is specified for its purpose and at its extremes, and closed by looking

The interface designer says what each surface is for — to persuade, to operate, to read or to be experienced —, treats a change as a refinement unless a redesign was asked for, and where no source settles the look chooses among directions that differ in structure and records why. The units state the extremes of content, a lost connection, a refused permission, a second press and a return after an interruption; the words of actions, errors and empty views; motion that says something and keeps its information when reduced; and operation by every way of input. Nothing untrue is shown: a stand-in is marked and listed. Verification begins with the project's automatic checks and goes on by hand, an image of the wrong state is taken again, and a finding is closed only by looking again, with what is left after three rounds recorded.

- Accept: the interface designer's card states the four purposes, the refinement and the redesign, the directions, the extremes, the words, the stand-in, the motion, the ways of input and the three closing verdicts; the design-system form has a place for the purposes, the directions, the words, the ways of input and the extremes
- Rev: 1 — C43

### roles.17 — A run acts by structure and reads what the product reports

In an interface the simulator tester finds what to press or fill by its role and its name in the accessible structure and keeps an image for what only an image shows; a control with no name is a finding. After each live step it reads what the product reported while the step ran, and a step whose outcome appeared while the product reported an error it did not show is inconclusive. A failing dependency is made to fail at the edge of the product and never by changing the product. A newcomer's scenario starts with nothing stored, no scenario needs another to run first, and a saved sign-in is kept outside the repository and deleted at the end of the run.

- Accept: the simulator tester's card states the five, and the simulate body the reading of what the product reported, the failure at the edge and the sign-in
- Rev: 1 — C44

### roles.18 — What is written down serves the next reader

The docs specialist keeps one home for each fact, explains before it uses, runs every example and checks coverage both ways. The spec critic holds the units to one word for one thing and to a source for a fact from outside. The prompt engineer proposes the removal of text that changes nothing, asks each step to show when it is done and reads a tool's description as its contract. The retrospective analyst looks for what in the surroundings would have prevented a trouble and turns a repeated correction into a check or a proposed rule. The orchestrator hands on files and not retellings, and counts an outcome by its evidence. The coder lets no failure pass in silence, and the simplifier prefers what is easier to read to what is shorter.

- Accept: each of those cards states its part
- Rev: 1 — C45
