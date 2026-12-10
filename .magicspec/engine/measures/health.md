# health — measurements

**Baseline:** 2026-12-10 · v0.1.412 — score 99

## Runs

| Date | Version | Score | Change since the last run | Against the baseline |
| --- | --- | --- | --- | --- |
| 2026-12-10 | 0.1.412 | 99 | first run | first run |

## Last run — 2026-12-10 · v0.1.412

Deductions:

- -1: one open entry of the debt register.

Checks, each in its read-only form, none failed and none unmeasured:

| Check | Command | Outcome |
| --- | --- | --- |
| tests | `node --test tests/engine.js`, on a clean checkout of the staged tree | 504 passed, 0 failed, on Node.js 24 |
| linter and formatter | `biome ci .` | 151 files, no findings |
| type check | `pnpm run typecheck` | passed |
| dead code | `pnpm exec fallow dead-code` | no issues |
| duplication | `pnpm exec fallow dupes` | none |
| complexity | `pnpm exec fallow health` | nothing above the threshold, maintainability 91.9 |
| engine integrity | `node skills/magicspec/scripts/executor.js update-engine-meta --check` | passed |
| agent file links | `node scripts/validate-hardlinks.js` | all groups linked |
