# ci — binding for node

## Interface

The GitHub Actions workflows `.github/workflows/test.yml` and `.github/workflows/release.yml`; no code of their own.

## Units

### ci.b1 — The checks on every change

`test.yml` runs on push and pull request two jobs: `toolchain` on Node.js 24 — `pnpm install --frozen-lockfile`, `pnpm exec biome ci .`, `pnpm run typecheck`, `pnpm exec fallow dead-code` — and `harness`, `node --test tests/engine.js` on each pairing of `ubuntu-latest` and `windows-latest` with Node.js 18 and 24.

- Defines: —
- Visibility: interface
- Realizes: ci.1
- Accept: the file parses as YAML and names those commands and both matrices

### ci.b2 — The release job

`release.yml` runs on a pushed `v*` tag: it reads `skills/magicspec/.version`, runs `scripts/check-security-policy.js --version`, builds `magicspec-v{version}.zip` from the list `scripts/archive-composition.js list` prints, smoke-checks the archive with `scripts/archive-composition.js check`, and creates the GitHub release with `gh release create`, the archive attached.

- Defines: —
- Visibility: interface
- Realizes: ci.2
- Accept: the file parses as YAML and its build and smoke steps both call `scripts/archive-composition.js`
