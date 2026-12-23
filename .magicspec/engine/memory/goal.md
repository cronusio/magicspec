# Goal

<!-- Written by update-state only; this section is absent when no goal is recorded. -->

- **Goal:** repair the findings F1 to F4 of review R8 over the command that updates the engine
- **Without progress:** 0
- **Tasks done:** 5
- **Iterations:** 4
- **Phases done:** 1
- **Started:** 2026-12-23
- [met] each finding F1 to F4 of R8 is repaired — changes.md holds one change per finding, named under its Source, whose Status reads built, and each milestone under their Built by holds its Done line
- [met] a request to end sent to the command a person starts leaves a whole engine before the command ends — the harness case that signals the runner passes in a Linux container, for SIGTERM, SIGHUP and SIGINT
- [met] each repair is held by a check that fails without it — scripts/mutation-check.js over the four repairs reports each CAUGHT, none SURVIVED and none REFUSED, those of the signals in the container
- [met] the engine's checks pass — the whole harness exits 0; biome check, pnpm run typecheck, pnpm run audit, fallow dead-code, check-docs and update-engine-meta --check report nothing
