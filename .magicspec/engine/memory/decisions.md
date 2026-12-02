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
