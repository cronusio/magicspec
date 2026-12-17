# Goal

<!-- Written by update-state only; this section is absent when no goal is recorded. -->

- **Goal:** earlier release lines v3.0 and v2.1 are no longer updated: the maintenance workflows port nothing to them
- **Without progress:** 0
- **Tasks done:** 2
- **Iterations:** 4
- **Phases done:** 1
- **Started:** 2026-12-17
- [met] The maintenance fix repairs on master alone and the command table says so — harness cases over fix.md and SKILL.md
- [met] The steward ports nothing and the release readiness lists master alone — harness cases over the steward texts and the profile
- [met] The cognitive suite case and the guides expect no port — harness case over the suite case
- [met] The units state it and are built — mark-built M88, check-docs 0 findings
- [met] The whole regression run passes — node --test tests/engine.js: 582 of 582
- [premise] A line that is no longer updated is not a maintained line: release.lines holds master alone — /magicspec spec amend spec/steward.md "the release readiness still reports v3.0 and v2.1"
