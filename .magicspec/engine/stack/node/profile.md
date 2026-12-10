# Stack: node

## Tools

JavaScript as CommonJS modules, run on Node.js: version 22 or later for the shipped engine (the runner refuses older), version 24 or later for the repository, whose continuous integration runs current releases. Tests run on Node.js's own test runner (`node:test`, `node:assert`). Node.js's built-in `node:sqlite` meets the full-text need (P25); git meets the version-control need (P24); the GitHub CLI `gh` meets the tracker need (P27). Development checks: pnpm 12, Biome, TypeScript in check-only mode, Fallow; versions pinned in deps.md.

## Notions

| Neutral notion | Here |
| --- | --- |
| component | a group of files: the shipped engine's scripts under `skills/magicspec/scripts/` (subcommand entry points at its root, shared modules in `lib/`), its Markdown assets under `skills/magicspec/`, the maintenance scripts under `scripts/`, the maintenance skill under `skills/magicspec-dev/` |
| interface | for a code component, the subcommands the executor dispatches and the functions a module exports through `module.exports`; for an asset component, the files themselves |
| manifest | `package.json` at the repository root (development) and `skills/magicspec/scripts/package.json` (the CommonJS boundary that ships) |
| optional integration | a runtime check for the presence of a file or a setting (`fs.existsSync`, a key of `workspace.json`), never a build switch |
| test | a harness module `tests/engine/{area}.js`, registered once in `tests/engine.js`; shared fixtures in `tests/engine/lib/`; the cognitive suite under `tests/suite/` |
| observe | `node -e "require('./tests/engine/{area}')()"` runs one harness module and exits 0 when every case passes; `node --test tests/engine.js` runs the whole harness; a subcommand runs as `node skills/magicspec/scripts/executor.js {name}`; a milestone's Observed by runs its use of the product in a temporary copy and the harness modules of the components it closes |

## Components

- none

## Vocabulary

node.js, javascript, commonjs, pnpm, npm, biome, fallow, typescript, jsdoc, sqlite, ts-check, module.exports
