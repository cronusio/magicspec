# Goal

<!-- Written by update-state only; this section is absent when no goal is recorded. -->

- **Goal:** Finalization reads the version-control state with a number of git processes that does not grow with the changed files or the done milestones, and reports the same as before
- **Without progress:** 0
- **Tasks done:** 1
- **Iterations:** 4
- **Phases done:** 1
- **Started:** 2026-12-17
- [met] a finalizer unit states it and its change is built — mark-built M86; check-docs 0 findings
- [met] finalize starts as many git processes with one changed file as with many, and reads the day of the done milestones once — the case passes; mutation driver 2 CAUGHT
- [met] the listed status and line counts are what one git call per file gave, for added, modified, deleted, renamed and untracked files and for a project in a subfolder of its repository — the listing case passes
- [met] the engine is whole after the change — harness 580/580; update-engine-meta --check clean
- [premise] where the old per-file reading was wrong (a moved file listed under its new name only, a non-ASCII name unread, a project in a subfolder) the report now gives what is true instead of the same as before - if wrong: the old listing is restored for that case — /magicspec spec amend spec/finalizer.md "the listing stays as it was"
