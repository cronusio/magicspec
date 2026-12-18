# Rules

## R1 — Read before changing

Read every file a change will touch in full before editing it, trace where the changed text is referenced, and change every referencing file in the same change.

- Applies to: all
- From: M1
- Checked by: review
- Why: the bodies, scripts, templates and documentation name each other, and a change to one alone leaves the others wrong

## R2 — Every engine change is a version event

After any change inside the engine folder, run the version event at once: the patch version rises, the manifest is regenerated and the projections that exist are refreshed; a change outside the folder leaves the version alone.

- Applies to: templates, constitution, roles, workflows, router and every code component shipped in the engine folder
- From: M2
- Checked by: the integrity check of the pre-commit hook and of continuous integration
- Why: the manifest is how an installed project finds a damaged engine, so it must always match the folder

## R3 — The shipped engine stands alone

The engine folder builds and runs without the maintenance tools: it starts one only as a separate program, after checking that it is present, finishes what an installed project needs before that point, and warns and carries on when it is absent.

- Applies to: every code component shipped in the engine folder
- From: M1
- Checked by: review and the regression checks of the engine folder's layout
- Why: an installed project receives the engine folder alone

## R4 — A fix leaves a check behind

A change that repairs a defect adds a regression check that fails without the repair, and the proof that it fails is kept with the case.

- Applies to: an action: repairing a defect
- From: M1
- Checked by: the mutation driver and review
- Why: a case that passes with and without the repair proves nothing

## R5 — The records stay out of the product

No product file names a task, a phase, a plan, a specification file or any path of the state folder, and no build, test or packaging step of the product depends on the state folder.

- Applies to: every file outside the state folder
- From: M1
- Checked by: the containment scan of the audit and review
- Why: the records are scaffolding, removed before the product ships

## R6 — Shipped text is held to its checks

A change to a body, a card, a template or the constitution keeps every sentence the regression checks pin, or changes those checks in the same change, and the whole regression run passes before the change is reported done.

- Applies to: templates, constitution, roles, workflows, router
- From: M1
- Checked by: the regression run
- Why: the bodies are the engine's behaviour, and a reworded sentence can drop a guard

## R7 — Code is checked before it is reported

A change to code, or to a configuration file a program reads, passes every check the stack's toolchain offers for formatting, lint findings, types where the build does not already enforce them, and dead or duplicated code; a finding on code written in the change is fixed in the same change, never suppressed.

- Applies to: every code component
- From: M1
- Checked by: the stack's checkers, run locally and in continuous integration
- Why: findings left on new code accumulate and hide the next real one

## R8 — One project language

Write everything in the project in English (code, comments, strings, test data, file names, specifications, plans, rules, histories and documentation) unless the owner names another language by amending this rule. Text in any other language lives only in the `.drafts/` folder or in a documentation file of its own whose name carries the language suffix (`*.{lang}.md` or `*-{lang}.md`, for example `README.ru.md`), and a request quoted from another language is quoted in translation, marked as translated.

- Applies to: all
- From: M1
- Checked by: review
- Why: every contributor and agent reads one language, and a translation lives beside the original instead of inside it

## R9 — A label is never an address

A label the project's text gives a case of a rule (`E1`, `DA-10`) never takes the shape of a record's address — one of the letters of the short forms followed by a number, as a change's `C{n}` — and a rule is cited by its words or its section, never by the number of a retired rule set. A label exists only where other text cites a case by it, and it opens the bold name, the heading or the table row that defines that case.

- Applies to: all
- From: M78
- Checked by: the regression run
- Why: a label shaped like an address reads as a record of the reader's own set, and the containment scan can only set it apart for judgement

## R10 — Work goes to the main line alone

Every repair and every change is made on the main line. Nothing is ported to an earlier release line, no defect is checked again on one, and a report that names an earlier version is reproduced on the current tree only, with the answer that its line is not updated.

- Applies to: an action: repairing or changing the engine
- From: M89
- Checked by: review
- Why: the owner does not update earlier lines, and a port to one is work that is never released
- Rev: 1 — C95
