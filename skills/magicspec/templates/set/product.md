# {Product name}

## Purpose

{Who it is for and what it does, at most five lines.}

## Scope

<!-- A document written from this template keeps none of its comments. A scope item is observed at its own priority or above: by a milestone of that priority or a higher one that closes one of its components, or by the milestone it names after `observed in`; a `could` item may wait in the plan's Backlog instead. Scope items, cross-cutting decisions and needs share one `P{n}` counter: an address is used once in the whole document. -->

- P{n} In ({must | should | could}): {capability} → {component keys}[; observed in M{n}]
- P{n} Out: {what the product deliberately does not do}

## Glossary

- term:{word} — {one-line definition}

## Components

<!-- Key: small letters, digits and `_`, a letter first; it begins the addresses of the component. Kind: code, asset or existing. An existing component is present before the first milestone, at a pinned version. A dependency of a component that only an optional integration (a product item) needs is marked `?` after its key. A component that exists only because of one stack is declared in that stack's profile, not here. -->

| Key | Kind | Responsibility (one line) | Depends on |
| --- | --- | --- | --- |
| {key} | {code, asset or existing} | {one line} | {keys, `?` after an optional one, or —} |

## Cross-cutting decisions

- P{n} {decision that constrains several components} — Why: {one line}

## External needs

<!-- An external need is a capability the product takes from outside its own code that a stack may meet with a library; what every stack provides by itself — reading a file, the local date and time, writing to the outputs — is not listed. With no external need the section holds the one line `- none`. -->

- P{n} Needs: {capability the product takes from outside} — for {component keys}
