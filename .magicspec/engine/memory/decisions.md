# Decisions

## D1 — A harness module belongs to the latest component it exercises

- Layer: stack
- Why: the harness modules are cross-cutting; a module that also drives a later component's subcommand is observed with that component, and a fixture helper that runs a maintenance tool to make an engine copy consistent is scaffolding of the repository's harness, present wherever the harness runs, not an exercised component
- Affects: M1.T4, M2.T1, M2.T2, M3.T2, M4.T1, M4.T3, M5.T1, M5.T3, M6.T3, M7.T1, M7.T2
- Moves to: stays

## D2 — A component with no harness module of its own is observed by commands

- Layer: stack
- Why: the forms, the constitution, the role cards, the findings sink, the integrity subcommands and the graph have their regression cases in modules that drive later components (D1), so their own tasks are observed by running the shipped subcommands and file checks instead
- Affects: M1.T2, M1.T3, M1.T4, M2.T2, M4.T3, M6.T1
- Moves to: stays

## D3 — The manifest is ordered by the byte order of its paths

- Layer: neutral
- Why: the owner chose a stack-independent order over the default collation of the Unicode Collation Algorithm, which the Go reader of the cross-stack review could not reproduce; the existing code still sorts with `localeCompare`, so the order of the manifest's lines changes once when the code follows
- Affects: maintenance.1, maintenance.b2
- Moves to: maintenance.1

## D4 — The harness pins the shipped constitution form, not the repository's archived constitution

- Layer: stack
- Why: the move to 4.0 archived this repository's 3.x constitution under `.magicspec/archives/3x/`, where nothing amends it again, while the shipped form still serves the workspaces on 3.x; a case that compared the two word for word would fail on the next edit of the form and could pass only by editing an archive, so each statement is asserted on the form alone and the statements only the repository's constitution carried left their cases
- Affects: M11.T6
- Moves to: stays

## D5 — The workspaces block writes each workspace name bare

- Layer: stack
- Why: the harness case of WI-14 reads a workspace name of this repository in a code span inside a table cell as an example and spares a bare registry row; the block is the registry's own listing, so it writes the name as the global registry wrote it, bare, and the guide passes the case without an exemption for the block
- Affects: M15.T1
- Moves to: maintenance.b3

## D6 — The steward's scripts stay in bash

- Layer: stack
- Why: the owner chose on 2026-12-03 to carry the sibling project's steward scripts as bash and adapt only what names that project, so a repair in either repository reaches the other; bash is outside Biome and the type check (S1, S2 cover JavaScript), so the scripts are checked by `bash -n` and by their harness module, which runs them with the bash Git for Windows provides
- Affects: steward.b1, steward.b3
- Moves to: stays

## D7 — A part of the interface asked for at AAA is refused, not judged at AA

- Layer: stack
- Why: the binding gives the ratios of AAA for text and large text only, and WCAG 2.2 states the contrast of a part of the interface at AA alone; judging it at 3 would answer a question about AAA with the figure of AA, and inventing a figure would state a requirement nobody set
- Rejected: taking 4.5 as for large text; passing the pair at 3 with a note
- Affects: M105.T4, roles.b3
- Moves to: roles.b3

## D8 — A role's check is held by the type check and by Fallow through its harness case

- Layer: stack
- Why: the harness case of a check requires its file by a fixed path, so the type check follows it and Fallow reaches it with neither configuration changed; a check without a case is then reported as an unreachable file, which is wanted
- Rejected: the folder of the checks in the include of the type check and among the entry points of Fallow, which would widen the directories the type check is stated over and hide a check no case runs
- Affects: M105.T4, roles.b3
- Moves to: stays
