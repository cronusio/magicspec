# Stack rules: node

## S1 — Type-checked scripts

Every new script starts with `// @ts-check`, a script that passes the type check gains it, and the pragma is never removed to make a check pass.

- Applies to: every code component
- Checked by: `pnpm run typecheck` (tsconfig.json), gating in continuous integration
- Realizes: R7
- Why: the type check covers only the files that opt in

## S2 — Biome and Fallow on changed code

Run `biome check` on the changed `*.js`, `*.cjs`, `*.mjs` and `*.json` files and `pnpm run audit` (Fallow) before reporting; fix a finding on code written in the change by reusing or extracting a helper, never by a suppression comment.

- Applies to: every code component
- Checked by: `biome ci .` and `fallow dead-code` in continuous integration
- Realizes: R7
- Why: one formatting and one dead-code standard across the repository

## S3 — No module of the maintenance folders in the shipped engine

No module under `skills/magicspec/` requires a module from `scripts/` or `tests/`; the one sanctioned reach is an `fs.existsSync` guard around an `execFileSync` of a maintenance script, placed after the mandatory user-reachable path.

- Applies to: kernel, bootstrap, integrity, diagnostics, session, finalizer, audit, graph, memory_index, doc_set, migration, sync
- Checked by: the layout and toolchain harness modules, and review
- Realizes: R3
- Why: a user installation holds `skills/magicspec/` alone

## S4 — The version event command

After any change inside `skills/magicspec/`, run `node skills/magicspec/scripts/executor.js update-engine-meta` before testing or reporting.

- Applies to: every component shipped under `skills/magicspec/`
- Checked by: `update-engine-meta --check` in the pre-commit hook and the harness
- Realizes: R2
- Why: the manifest must match the folder at every commit

## S5 — Documentation and section blocks

Every function carries JSDoc with `@param`, `@returns` and `@throws` where they apply, and modules group their code under the double-rule major and single-rule minor section comment blocks.

- Applies to: every code component
- Checked by: review
- Realizes: —
- Why: one navigable shape for every script

## S6 — Line endings and encoding

Every tracked text file is UTF-8 with LF line endings (`.gitattributes`: `* text=auto eol=lf`), except Windows command scripts, which use CRLF.

- Applies to: all
- Checked by: the integrity check's line-ending warning and `.editorconfig`
- Realizes: R2
- Why: line-ending conversion on checkout would change the engine's fingerprints

## S7 — Harness cases pinned and proven

A harness case lives in the area module of `tests/engine/` that owns the area, registered once in `tests/engine.js`; a case guarding a fix gets an entry for `scripts/mutation-check.js` that shows it fails without the fix; before rewording a shipped sentence, grep `tests/engine/` for the sentence.

- Applies to: an action: adding or changing a harness case or shipped text
- Checked by: the harness layout module and `scripts/mutation-check.js`
- Realizes: R4, R6
- Why: a case that cannot fail and a sentence pinned elsewhere are both silent breakages
