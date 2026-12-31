# {Area}

<!-- One file per area of the product, at `.magicspec/{workspace}/simulations/{area}.md`. A scenario describes what a person can observe, never how it is built: no code, no selectors tied to markup, no internal function names. Every expected outcome comes from a statement a specification makes, cited under `Verifies` by its address: a unit (`checkout.2`) or a scope item of `product.md` (`P1`); a step whose expectation no specification states is not invented here, it is reported as a specification gap. `Milestone` names the milestone that writes or last updates the scenario. Only `Last run` is written by a run, and a run changes no product code. Every variant is run too, and its line has the form of a step's: the number of the first step it changes, then `variant`. A step whose expectation contradicts the statement it cites is judged by that statement: it is `inconclusive` with the words `scenario out of date` and the address where the product does what the statement says, and `fail` where it does not. Before the first run `Last run` reads `never` and has no step lines; a traced pass is weaker evidence than a live one and is labelled so. Delete this comment when the first scenario is written. -->

## S-{n}: {title}

**Actor:** {a role or persona the product has, from anonymous visitor to administrator}{; each other user who acts at the same moment}
**Verifies:** {address}, {address}
**Milestone:** M{n}
**Preconditions:** {the state the product and its data are in before step 1, and how it comes about}

**Steps:**

1. {user action} → expect: {observable outcome}
2. {user action} → expect: {observable outcome}

**Variants:** {edge input, error path, permission boundary or interruption} — {what changes and the outcome expected}

**Last run:** {YYYY-MM-DD} · v{product version}

- Step 1: {pass, fail, inconclusive or skipped} · {live or traced}
- Step 2: fail · live — observed: {what happened instead of the expected outcome}
- Step {n}: {result} · {mode} — variant: {variant}; observed: {outcome}
- Experience: {would use, would put up with or would leave | hooked, indifferent, bored or frustrated} · {app or player} · the agent's judgement — decided at: {the moment} — proposals: {address}: {change}; … (a journey that ran only traced, or one the lens gives no verdict: `counts only — {steps} steps, {inputs} inputs, {elements} elements`)
