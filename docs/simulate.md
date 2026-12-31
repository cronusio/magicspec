# Simulate Workflow

This document explains how Magic SDD checks a product from the user's side: written scenarios of people using it, run by an AI acting as those people, with every failed step handed to `fix` as a finding.

## 1. Overview

Tests check the code against what the developer understood when the code was written. Nothing in the pipeline checks the product against a person's journey through it: a feature built from ten tasks can pass all ten and still fail the user at the seam between them. `/magicspec simulate` closes that gap. It runs scenarios — short, written journeys of one actor through the product — live where the product can be driven in the session, traced through the code where it cannot, and says which for every step.

**Triggers:** *"Simulate the users"*, *"Run the scenarios"*, *"Walk through the user journeys"*, *"Test the product as a user"*, *"Check the user flows"*, *"Simulate"*.

**Slash command:** `/magicspec simulate [scope]`

> **Full implementation:** `skills/magicspec/workflows/simulate.md` — the engine reads this file before executing any steps.
>
> This is the product command. The engine's own test workflow, for maintainers of the engine, is described in [dev-test.md](dev-test.md).

Key Goals:

- **Written from the specifications**: a scenario's expected outcomes come from what a specification says, so it tests intent; the code is never the oracle.
- **Planned and kept with the work**: the tasks of a milestone that change user-facing behaviour write its scenarios, and every later task that changes that behaviour updates them. Such a task is done after its scenario was walked, every step and variant, on the product started the way your users start it; where it cannot be started the walk is traced through the code, and the record says so.
- **Honest about evidence**: every result says `live` or `traced`, and a traced pass is reported as the weaker evidence it is.
- **Findings, not patches**: a run changes no product code; each failed step is a finding for `/magicspec fix`.

## 2. Scenarios

Scenarios live beside the other working files, in `.magicspec/{workspace}/simulations/{area}.md`, one file per area of the product. They are instructions for an agent written from the specifications, so they stay out of the product's own tree. A scenario names who acts (a role the product has, from an anonymous visitor to an administrator), the state it starts from, numbered steps each stating an action and the outcome a person can observe, the specification statements it verifies, by address, the milestone that writes or last updates it, and its variants (edge input, error path, permission boundary, interruption). A step describes the observable surface only: no code, no selectors tied to markup, no internal function names.

```
## S-1: Pay by card

**Actor:** returning customer
**Verifies:** checkout.2, checkout.5
**Milestone:** M3
**Preconditions:** one item in the cart, a saved card

**Steps:**

1. Open the cart and choose "Pay" → expect: the order summary with the saved card
2. Confirm → expect: a confirmation page with an order number

**Variants:** error path — the card is declined; the page says so and the cart is kept

**Last run:** 2026-11-12 · v1.4.0

- Step 1: pass · live
- Step 2: fail · live — observed: the confirmation page shows no order number
- Step 2: pass · live — variant: the card is declined; observed: the page says so and the cart is kept
```

The template is `skills/magicspec/templates/simulation.md`. Only the `Last run` lines are written by a run. A step whose expected outcome no specification states is not invented: it is reported as a specification gap. A step that contradicts the statement it cites is judged by the statement: `inconclusive`, with the words `scenario out of date`, where the product does what the statement says, and `fail` where it does not.

## 3. Argument Routing

The scope is optional. Left out, every scenario of the workspace runs, and the first line says so.

| Input | Mode | Behavior |
| --- | --- | --- |
| *(empty)* | Everything | Every scenario of the resolved workspace |
| `{area}` | One area | The scenarios of one file |
| `"feature or specification"` | By topic | The scenarios that verify it |
| `--live-only` | Live only | A step that cannot run live is skipped and listed, never traced |
| `explore ["{focus}"] [{url}]` | Explore | Scenarios are derived where none are written, a local or disposable URL is driven when the host can, screenshots are kept and the run is scored (The explore mode, §4) |
| `{workspace} …` | Scoped | Any of the above in a specific workspace |

```
/magicspec simulate
/magicspec simulate checkout
/magicspec simulate "refunds"
/magicspec simulate {workspace} --live-only
/magicspec simulate explore "checkout" http://localhost:3000
```

## 4. How a Run Goes

1. **Select** the scenarios the scope names. None exist → nothing runs and nothing is written: the report lists the user-facing statements no scenario verifies and names the next step: while a milestone is not done, the command its state calls for, because the tasks write the scenarios of their work; once every milestone is done, `/magicspec simulate explore`, which derives them.
2. **Decide the mode** of each step. A step is *live* when the product can be started and driven in the session and the instance is local or disposable; otherwise it is *traced* through the code and the specifications (or *skipped*, under `--live-only`). A live step is done the way its actor would do it: setting a state or calling something internal may prepare a step, never stand for it.
3. **Run** each scenario as its actor, step by step. A step is `pass`, `fail` (the outcome differs from the expectation), `inconclusive` (it could not be observed or traced to an outcome, or no specification states what to expect) or `skipped`. A product that moves on while the agent thinks — a game in real time, a countdown — is held between the agent's looks, or gets the inputs and waits of a step together; an outcome the driving decided is `inconclusive`, not `fail`. An action that gave no answer is not repeated before the state is read. After each live step the role also reads what the product reported while it ran — its log, the console, the requests that failed — and a step whose outcome appeared while the product reported an error it did not show is `inconclusive`. Users who act at the same moment each have a session of their own.
4. **Record** the run in each scenario's `Last run`: the date, the product's version and one line per step and per variant.
5. **Report** the findings and the coverage: the user-facing statements that no scenario verifies.

The command ends with one report and one next step:

```
[Simulate] 3 scenarios, 11 steps → 9 passed, 1 failed, 1 inconclusive, 0 skipped (8 live, 3 traced)
  S-1 Pay by card step 2 — fail — expected: a confirmation page with an order number — observed: no order number — live
  Coverage: 14 user-facing statements verified, 2 with no scenario
Next: /magicspec fix — deep reasoning
```

The next step is `/magicspec fix` while any scenario still records a failed or inconclusive step; it reads those steps as its open findings. Otherwise it is the amendment the experience pass proposes, and with no proposal the command the pipeline state computes.

### The experience pass

A step can pass and the product still be a chore to use or a bore to play. After the live steps, the `end-user` role walks the same journeys again as the product's user, judging them against the user's goal rather than the specifications. It knows only what the product is for and what each journey is meant to achieve, and where the host can, it judges in a fresh context that does not hold the specifications.

- **An application** is judged on convenience and economy: the steps, inputs and waits the goal took against the fewest it needs, input asked for twice, defaults most users would change, dead ends, too many things to choose among at once, what stands before the first thing of value, and every element the goal never used, each a candidate to remove. The verdict is *would use*, *would put up with* or *would leave*.
- **A game** is judged critically: whether the first minute makes clear what to do, whether the loop offers a decision, a risk or a variation, whether the challenge is neither trivial nor unfair, whether the goal and the reward pull the player on, and whether the player would start again. The verdict is *hooked*, *indifferent*, *bored* or *frustrated*.

Each verdict comes with the moment that decided it and with proposals that each name, by its address, the statement they would change. It is the agent's judgement and is labelled so: a proposal is never a defect, a verdict on a game stands in for a playtest without replacing it, and a journey that was only traced gives counts and no verdict. What the agent's own delay caused in a game is named and decides no verdict; where the challenge rests on timing and the game could not be held, the journey gives counts and no verdict. The pass adds one `Experience` line to each scenario's `Last run` and one line to the report:

```
  Experience (app, the agent's judgement): S-1 would put up with — largest proposal: checkout.3 — drop the second address form
```

When no step failed, the next step is `/magicspec spec amend` with the largest proposal; when a step failed, the repair comes first and the next step stays `/magicspec fix`. An inconclusive step counts as a failed one here. The proposal is written in `Last run` alone and holds nothing back; where the last line of the finalization names another command, follow the report.

### The explore mode

`/magicspec simulate explore` runs the product as its users would where no scenario is written yet. For the area its focus names, or for the whole product, it lists the scope items of `product.md` and the `Accept` lines that no scenario verifies, and writes a scenario for each statement or small group of related ones, marked `**Derived:** explore, {date}`. A scenario that exists is never edited, and an expectation no unit states is not invented: it is reported as a specification gap.

The run then goes as described above, with three additions:

- **The URL is driven when the host can.** Only a local address, or one you name as disposable, is driven; the steps of any other are traced and say why. Without a URL the instance the run starts is driven, and a host that can drive no browser traces every step.
- **Screenshots are kept as evidence**, one of every failed or inconclusive step and one of the last step of each scenario, under `simulations/evidence/{date}/`. A screenshot that shows a credential, a token or a person's data is deleted, and the line of the step says so.
- **The run is scored** out of 100: a step that passed live earns a whole point, one that passed traced half a point, a failed or inconclusive one none, and a skipped step is not counted. The score judges the run, not the product, and the report shows it beside the score of the previous explore run when there is one.

## 5. Safety

- **Local or disposable only.** A step runs live only against an instance of the product started for the run or named by the scenario as disposable. A shared, staging or production system, a real account, real money and real messages to people are never touched.
- **One consent question** before a step with an external side effect (sending, paying, deleting data outside a disposable instance): skip it (the default), trace it, or run it live.
- **A failure is made at the edge.** A variant about a failing dependency refuses, delays or cuts the request; the product is not changed for it.
- **No sign-in kept.** A saved sign-in stays outside the repository and is deleted when the run ends.
- **No product change.** Nothing outside the scenario files and the screenshots kept beside them is written; a failed step is a finding, never a patch.
- **Nothing left running.** Every instance the run started is stopped when it ends, also after a failed step; one that was already running is left as it was.
- **Containment.** The product never refers to a scenario, a task or a specification.

## 6. Completion Checklist

- Scenarios selected by the scope; none found → nothing run, coverage reported, the command that writes them named
- Every result labelled `live` or `traced`; a traced pass never counted as live
- No step run live against anything but a local or disposable instance
- `Last run` written for every scenario that ran; nothing else of a scenario that exists edited
- Report printed; next command named, not started

## 7. What a Scenario Verifies

Scenarios are written from the scope items of `product.md` and the `Accept` lines of the units, cite them by address under `Verifies`, and name the milestone that writes them on a `**Milestone:** M{n}` line. An expected outcome is judged against what a unit states; an expectation no unit states is a specification gap. Each failed or inconclusive step is handed to `fix`, and the coverage report lists, by address, the scope items and the requirements that no scenario verifies.

## Sync Note

Synchronized with engine workflows on 2026-12-31 (v4.1.297).
