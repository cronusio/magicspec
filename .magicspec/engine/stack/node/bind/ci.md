# ci — binding for node

## Interface

The GitHub Actions workflows `.github/workflows/test.yml`, `release.yml`, `steward-readiness.yml`, `steward-stale.yml` and `branch-cleanup.yml`, and `.github/dependabot.yml`; no code of their own.

## Units

### ci.b1 — The checks on every change

`test.yml` runs on push and pull request two jobs: `toolchain` on Node.js 24 — `pnpm install --frozen-lockfile`, `pnpm exec biome ci .`, `pnpm run typecheck`, `pnpm exec fallow dead-code` — and `harness`, `node --test tests/engine.js` on each pairing of `ubuntu-latest` and `windows-latest` with Node.js 18 and 24.

- Defines: —
- Visibility: interface
- Realizes: ci.1
- Accept: the file parses as YAML and names those commands and both matrices

### ci.b2 — The release job

`release.yml` runs on a pushed `v*` tag: it reads `skills/magicspec/.version`, runs `scripts/release-set.js {tag} --tagged` on a checkout with `fetch-depth: 0` and `scripts/check-security-policy.js --version`, builds `magicspec-v{version}.zip` from the list `scripts/archive-composition.js list` prints, smoke-checks the archive with `scripts/archive-composition.js check`, writes its notes from `scripts/release-notes.js {version}` followed by the installation text, and creates the GitHub release with `gh release create --notes-file`, the archive attached. When the release exists, `gh release view --json assets` decides: a listed file stays, a missing one is added by `gh release upload`. The distribution step clones the branch `dist` when `git ls-remote` finds it, rebuilds the tree in the clone, commits what differs and pushes without force.

- Defines: —
- Visibility: interface
- Realizes: ci.2
- Accept: the file parses as YAML, its build and smoke steps both call `scripts/archive-composition.js`, and it calls `scripts/release-set.js` and `scripts/release-notes.js`
- Rev: 3 — C48

### ci.b3 — The housekeeping definitions

`steward-readiness.yml` runs `bash scripts/steward/readiness.sh --default-branch master --publish` on a push to `master`, weekly, on a published release and by hand, with `issues: write` and a full clone; `steward-stale.yml` runs `actions/stale` daily on the label `status: needs-info` (14 days to the reminder, 7 to the close as not planned, pull requests never closed), each message carrying the AI disclosure and the steward's marker; `branch-cleanup.yml` runs `bash scripts/steward/prune-branches.sh` when a pull request of this repository is merged, weekly, and by hand as a dry run by default; `dependabot.yml` proposes weekly, with a cooldown of 14 days, the `github-actions` updates grouped with the commit prefix `ci` and the `npm` updates of the root manifest with the prefix `build(deps)`.

- Defines: —
- Visibility: interface
- Realizes: ci.3
- Accept: each file parses as YAML and names the script or the label above
- Rev: 1 — C9
