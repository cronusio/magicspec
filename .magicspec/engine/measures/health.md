# health — measurements

**Baseline:** 2026-12-10 · v0.1.412 — score 99

## Runs

| Date | Version | Score | Change since the last run | Against the baseline |
| --- | --- | --- | --- | --- |
| 2026-12-10 | 0.1.412 | 99 | first run | first run |
| 2026-12-13 | 4.1.91 | 85 | -14 | -14 |
| 2026-12-17 | 4.1.137 | 100 | +15 | +1 |

## Last run — 2026-12-17 · v4.1.137

Deductions: none.

Checks, each in its read-only form on the working tree with uncommitted work of two sessions, on Windows with Node.js 24.12.0 and pnpm 12.29.0; none unmeasured, and the tracked state was equal before and after:

| Check | Command | Outcome |
| --- | --- | --- |
| install | `pnpm install --frozen-lockfile` | exit 0 |
| tests | `node --test tests/engine.js` | 583 passed, 0 failed, 0 skipped |
| linter and formatter | `pnpm exec biome ci .` | 159 files, no finding |
| type check | `pnpm run typecheck` | passed |
| dead code | `pnpm exec fallow dead-code` | no issues |
| duplication | `pnpm exec fallow dupes` | none |
| complexity | `pnpm exec fallow health` | nothing above the threshold, maintainability 91.8 |
| engine integrity | `node skills/magicspec/scripts/executor.js update-engine-meta --check` | passed |
| agent file links | `node scripts/validate-hardlinks.js` | passed |
| outdated dependencies | `pnpm outdated` | none |

Debt: the register has no open entry. The search for `TODO`, `FIXME` and disabled tests found no debt: the only marker is test data, and each skip in the harness depends on the platform.

Findings: none.
