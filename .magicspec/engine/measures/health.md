# health — measurements

**Baseline:** 2026-12-10 · v0.1.412 — score 99

## Runs

| Date | Version | Score | Change since the last run | Against the baseline |
| --- | --- | --- | --- | --- |
| 2026-12-10 | 0.1.412 | 99 | first run | first run |
| 2026-12-13 | 4.1.91 | 85 | -14 | -14 |
| 2026-12-17 | 4.1.137 | 100 | +15 | +1 |
| 2026-12-24 | 4.1.240 | 84 | -16 | -15 |

## Last run — 2026-12-24 · v4.1.240

Deductions:

- 15 — the tests failed in one of two whole runs (H1)
- 1 — one open debt entry: `@biomejs/biome` 2.6.11, 2.6.12 is published

Checks, each in its read-only form on the working tree with the uncommitted work of milestones M117 to M121, on Windows with Node.js 26.8.2 and pnpm 12.30.1; none unmeasured, and the tracked state was equal before and after:

| Check | Command | Outcome |
| --- | --- | --- |
| install | `pnpm install --frozen-lockfile` | exit 0 |
| tests | `node .magicspec/.scripts/parallel-suite.cjs` | first run, beside the other checks: one case failed (H1); second run, alone: 734 passed, 0 failed, 1 skipped, which needs a system that can catch signals |
| linter and formatter | `pnpm exec biome ci .` | 177 files, no finding |
| type check | `pnpm run typecheck` | passed |
| dead code | `pnpm exec fallow dead-code` | no issues |
| duplication | `pnpm exec fallow dupes` | none |
| complexity | `pnpm exec fallow health` | nothing above the threshold, maintainability 91.6 |
| engine integrity | `node skills/magicspec/scripts/executor.js update-engine-meta --check` | passed |
| agent file links | `node scripts/validate-hardlinks.js --strict` | passed |
| security policy | `node scripts/check-security-policy.js --version 4.1.240` | passed |
| archive composition | `node scripts/archive-composition.js list`, read by `check` | 200 files, passed |
| outdated dependencies | `pnpm outdated` | one: `@biomejs/biome` |

Debt: one open entry. The search for `TODO`, `FIXME` and disabled tests found no other: the only marker is a list of words the engine looks for.

Findings:

- H1 — `skills/magicspec/scripts/lib/project-version.js` (`writeVersion`), seen by the case of `tests/engine/finalize-session.js` that starts three finalizations together — under load on Windows one of them ended with `Finalization failed: UNKNOWN: unknown error, open '….magicspec/.version'`, exit 1. The lock lets one run at a time write the file, so another program held it for a moment is the likely cause, not shown; the write is not tried again. The case passed 36 times of 36 alone and in the second whole run. The code is older than the uncommitted work, and review R9 met a case of `finalize` that failed once in the same way of running. A person would see a finalization that failed and has to be run again.
