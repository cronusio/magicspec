# Libraries: node

- X1 git (any release with `git ls-files`, `git diff` and `git show`) — realizes P24 — for kernel, bootstrap, integrity, finalizer, migration
- X2 gh, the GitHub CLI (signed in by the person; optional) — realizes P27 — for diagnostics
- X3 @biomejs/biome ^2.6.9 (pnpm-lock.yaml) — the formatter and linter run by the development checks — for maintenance, ci
- X4 fallow ^3.51.0 (pnpm-lock.yaml) — the dead-code, duplication and complexity audit — for maintenance, ci
- X5 typescript ^7.0.2 (pnpm-lock.yaml) — the check-only type check of `// @ts-check` files — for maintenance, ci
- X6 @types/node ^26.6.11 (pnpm-lock.yaml) — the runtime's type declarations for the type check — for maintenance, ci
