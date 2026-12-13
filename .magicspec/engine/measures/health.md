# health — measurements

**Baseline:** 2026-12-10 · v0.1.412 — score 99

## Runs

| Date | Version | Score | Change since the last run | Against the baseline |
| --- | --- | --- | --- | --- |
| 2026-12-10 | 0.1.412 | 99 | first run | first run |
| 2026-12-13 | 4.1.91 | 85 | -14 | -14 |

## Last run — 2026-12-13 · v4.1.91

Deductions:

- -15: the check `linter and formatter` fails.

Checks, each in its read-only form on the working tree with the uncommitted work of M71 and the dependency bump, on Node.js 26.8.2 and pnpm 12.29.0; none unmeasured, and the tracked state was equal before and after:

| Check | Command | Outcome |
| --- | --- | --- |
| install | `pnpm install --frozen-lockfile` | exit 0 |
| tests | `node --test tests/engine.js` | 543 passed, 0 failed |
| linter and formatter | `pnpm exec biome ci .` | exit 1: 153 files, 1 error, `package.json` "File content differs from formatting output" (no final newline) |
| type check | `pnpm run typecheck` | passed |
| dead code | `pnpm exec fallow dead-code` | no issues |
| duplication | `pnpm exec fallow dupes` | none |
| complexity | `pnpm exec fallow health` | nothing above the threshold, maintainability 92.0 |
| engine integrity | `node skills/magicspec/scripts/executor.js update-engine-meta --check` | passed |
| agent file links | `node scripts/validate-hardlinks.js` | passed with 2 warnings: no host is set up in this checkout, the links `.agents/skills/magicspec` and `.agents/skills/magicspec-dev` are missing |
| outdated dependencies | `pnpm outdated` | none |

Findings:

- H1 — `package.json:27` — the format check of the continuous integration fails; restore the final newline.
