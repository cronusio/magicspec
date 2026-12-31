# {Product name}

## Purpose

{Who it is for and what it does, at most five lines.}

## Scope

<!-- A document written from this template keeps none of its comments. A scope item is observed at its own priority or above: by a milestone of that priority or a higher one that closes one of its components, or by the milestone it names after `observed in`; a `could` item may wait in the plan's Backlog instead. Scope items, cross-cutting decisions and needs share one `P{n}` counter: an address is used once in the whole document. -->

- P{n} In ({must | should | could}): {capability} → {component keys}[; observed in M{n}]
- P{n} Out: {what the product deliberately does not do}

## People

<!-- Written by `@role:product-manager` where the worth of the product, or of a change, rests on what people other than the requester will do; without that, this section and the next are left out. The plan stage reads it. Its one Assumption line is the assumption that could sink the work; every other assumption stands on its unit. One Need line for each group of people with a need of its own. A later input appends its scope items and lines, each marked `(rev 1, C{k})`. -->

- P{n} Need: {who, at what moment, needs what} — {observed: source, or assumed: whose word}; now: {what they do or have instead, parts of this product included}; smaller: {what would meet part of it}; better: {in what}; not better: {in what, or for whom}
- Assumption: {what people will do, on which the worth rests} — if wrong: {what changes}; tried by: {scope item}; test: {what people do, without the build}; stop: {the result, and what is then proposed to be taken out}
- P{n} Measure: {what the person gets} — today: {value or `unknown`}; worked: {value}; observed by: {who, and how}; not worse: {what}

## Questions for people

- {question or task} — tests: {assumption}; changes the plan: {the answer that would}

## Glossary

- term:{word} — {one-line definition}

## Components

<!-- Key: small letters, digits and `_`, a letter first; it begins the addresses of the component. Kind: code, asset or existing. An existing component is present before the first milestone, at a pinned version its Responsibility names. A dependency of a component that only an optional integration (a product item) needs is marked `?` after its key. A component that exists only because of one stack is declared in that stack's profile, not here. -->

| Key | Kind | Responsibility (one line) | Depends on |
| --- | --- | --- | --- |
| {key} | {code, asset or existing} | {one line} | {keys, `?` after an optional one, or —} |

## Cross-cutting decisions

- P{n} {decision that constrains several components} — Why: {one line}

## External needs

<!-- An external need is a capability the product takes from outside its own code that a stack may meet with a library; what every stack provides by itself — reading a file, the local date and time, writing to the outputs — is not listed. With no external need the section holds the one line `- none`. -->

- P{n} Needs: {capability the product takes from outside} — for {component keys}
