# Goal

<!-- Written by update-state only; this section is absent when no goal is recorded. -->

- **Goal:** build change C98: a project script takes a place beside a command only where the person allowed it
- **Without progress:** 0
- **Tasks done:** 4
- **Iterations:** 3
- **Phases done:** 1
- **Started:** 2026-12-18
- [met] C98 is built — changes.md shows C98 with Status: built and its milestone has a Done line in memory/state.md
- [met] a place a header asks for is not in force until the person allows it — the harness cases of session.7 and session.11: an unallowed @with before run prints no 'Script before run:' line and a 'Script not allowed' line; after project-scripts --allow it prints 'Script before run:'; a changed byte or --withdraw removes it; a record inside the project gives no place
- [met] the engine's checks pass — node --test tests/engine.js, biome check, pnpm run typecheck, pnpm run audit and update-engine-meta --check report nothing
