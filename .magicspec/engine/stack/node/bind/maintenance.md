# maintenance — binding for node

## Interface

The maintenance scripts under `scripts/`, run directly or through `scripts/executor.js`; the root manifest `package.json` with `pnpm-lock.yaml` and `pnpm-workspace.yaml`; the checker settings `biome.json`, `tsconfig.json` and `.fallowrc.json`; `.gitattributes` and `.editorconfig`. Nothing here ships.

## Units

### maintenance.b1 — The guard and the engine path

`scripts/cli-guard.js` holds `MAINTENANCE_COMMANDS`, the usage and options of every maintenance script, and `guardCli`, which every script calls first to answer `--help` and refuse an unknown option before any effect. `scripts/engine-path.js` holds the one place of the engine folder in the repository (`ENGINE_DIR`, `enginePath`). `scripts/executor.js` routes a maintenance command to its script with `process.execPath`; `scripts/init/` (`project-dev-skill.js`, `agents.json`, `setup_unix.sh`, `setup_windows.ps1`) makes the maintenance skill reachable for the hosts named.

- Defines: MAINTENANCE_COMMANDS, guardCli, ENGINE_DIR, enginePath
- Visibility: interface
- Realizes: maintenance.6
- Accept: `biome check scripts` reports nothing

### maintenance.b2 — The manifest builder

`scripts/generate-checksums.js` walks the engine folder, skips `.checksums` itself, `.version` and every path `.gitignore` excludes, hashes each file with SHA-256 and writes `.checksums` as one JSON object from relative path to hash, the keys sorted by the byte order of their UTF-8 form (a comparison of two paths as `Buffer` values, not `localeCompare`; D3), `/` separating folders, indented by two spaces and ending with a line feed.

- Defines: —
- Visibility: interface
- Realizes: maintenance.1
- Accept: two runs on an unchanged folder leave `.checksums` byte-identical
- Rev: 2 — C2

### maintenance.b3 — The repository sync

`scripts/sync.js` runs `update-engine-meta`, `scripts/sync-manifests.js` (the engine version into the README badge markers and the package descriptions it lists), `scripts/validate-hardlinks.js` (tolerant unless `--strict-links`), the engine's `sync` and `scripts/sync-docs.js` (the marked blocks of `CONTRIBUTING.md` from `scripts/templates/contributing.md`, the router and `.magicspec/workspace.json` — the workspaces block a `| Workspace | Description |` table with one row per key of its `workspaces`, in their order, and no link —, and the Sync Note lines of `docs/`), each with `execFileSync` on `process.execPath`, stopping at the first failure. `scripts/sync-engine-snapshot.js` writes the engine version into the `engineVersion` key of `.magicspec/workspace.json`. `validate-hardlinks.js` (`validateAgentsLinks`, `validateDirectoryLinks`) checks that `CLAUDE.md`, `CODEX.md`, `GEMINI.md` and `QWEN.md` are hard links of `AGENTS.md` and that the skill links are junctions or directory symlinks.

- Defines: validateAgentsLinks, validateDirectoryLinks
- Visibility: interface
- Realizes: maintenance.2, maintenance.4
- Accept: `node scripts/sync.js --dry-run` exits 0 and changes no file
- Rev: 3 — C8

### maintenance.b4 — The release

`scripts/release.js` without `--yes` prints the plan and every blocker; with `--yes` it runs the quality gate, the version event and the sync, commits, pushes the branch, polls `gh run list --workflow test.yml --commit {sha}` until that run completes or its time limit passes, and only after a `success` conclusion runs `scripts/release-set.js v{version}` and tags and pushes `v{version}`. `scripts/release-set.js` (`checkReleaseTag`) checks that the tag equals `v` and the content of `skills/magicspec/.version`, does not exist locally or on `origin`, and points at the tip of the branch on `origin`, and that the notes can be extracted; with `--tagged`, in the release job, it checks instead that the tag exists and that a branch of `origin` holds its commit, and `--root {dir}` names the repository it reads; `scripts/release-notes.js` (`extractSection`) prints the section `## [{version}]` of `CHANGELOG.md` without its heading, up to the next `## [` heading, and exits non-zero when it is missing or empty. `scripts/archive-composition.js` holds the one list of what the release archive holds (`ROOT_FILES`, `REQUIRED`, `isAllowed`, `listRelease`, `check`), read by the release job and its smoke check; `scripts/check-security-policy.js` (`checkPolicy`) requires `SECURITY.md` to support exactly the minor line being released; `scripts/skill-frontmatter.js` (`checkProjection`) checks a skill header against the hosts' limits.

- Defines: ROOT_FILES, REQUIRED, isAllowed, listRelease, checkPolicy, checkProjection, checkReleaseTag, extractSection
- Visibility: interface
- Realizes: maintenance.3
- Accept: `node scripts/release.js` without `--yes` changes no file and no git reference; `node scripts/release-notes.js {version}` prints the section of a version the changelog holds and exits non-zero for one it lacks
- Rev: 2 — C9

### maintenance.b5 — Negative controls and measurements

`scripts/mutation-check.js` (`checkMutations`) applies each entry of a JSON list — one exact replacement in one file — runs only the named harness case, expects it to fail, restores the original bytes in a `finally`, and refuses a target under `.magicspec/`. `scripts/token-audit.js` summarizes the tokens of recorded session transcripts by turn and context; `scripts/benchmark.js` compares answering architecture questions from the sources, the specifications and the graph.

- Defines: checkMutations, VERDICTS
- Visibility: interface
- Realizes: maintenance.5, maintenance.7
- Accept: `biome check` of the three files reports nothing

### maintenance.b6 — The root manifest and the checker settings

`package.json` is private CommonJS with `packageManager` pnpm 12, `engines.node` `>=24`, the scripts `lint`, `typecheck`, `audit` and `test`, and the development tools of deps.md as `devDependencies`; `biome.json` limits Biome to the code and JSON, `tsconfig.json` checks the files that begin with `// @ts-check` without emitting, `.fallowrc.json` configures Fallow, `.gitattributes` keeps LF line endings in the engine folder, `.gitignore` keeps the projections and caches out of version control, `.markdownlint-cli2.jsonc` configures the Markdown linter, `.env.example` names the release token variable without a value, and `AGENTS.md` is the anchor of the agent instruction files the dev initialization links.

- Defines: —
- Visibility: internal
- Realizes: —
- Accept: `pnpm install --frozen-lockfile` exits 0

### maintenance.b7 — The plugin channel

`.claude-plugin/marketplace.json` (Claude Code; the source a string) and `.agents/plugins/marketplace.json` (Codex; the source `{"source": "local", "path": …}`) at the repository root list the plugin `magicspec` whose source is the branch `dist` of the repository (Claude Code: `{"source": "github", "repo": "cronusio/magicspec", "ref": "dist"}`; Codex: `{"source": "url", "url": …, "ref": "dist"}`). `scripts/sync-plugin.js` exports `syncPlugin()`, which writes, from `skills/magicspec/.version` and the router table read through `lib/hosts.js` `readCommands`, the command entries of router.b2 inside the engine folder and, with `--dist <dir>`, the manifests `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json` (with `skills: "./"` and its `interface`) and `.antigravity-plugin/plugin.json` (with `skills: "./"`) into a copy of the engine folder at `<dir>`, which the release workflow commits as the tree of `dist`; removing an entry whose command left the table, writing only what differs, and returns the paths it wrote; run as a script it prints them. `update-engine-meta.js` calls it on its write branch after `bumpVersion` and before `runGenerateChecksums`, behind the same `maintenanceScript` guard as the snapshot sync. `skills/magicspec-dev/SKILL.md` carries `metadata: internal: true` in its header.

- Defines: syncPlugin
- Visibility: internal
- Realizes: maintenance.8, router.6
- Accept: `biome check scripts/sync-plugin.js` reports nothing; `node scripts/sync-plugin.js` run twice writes nothing the second time
- Rev: 2 — C30
- Was (rev 1): `.claude-plugin/marketplace.json` (Claude Code; the source a string) and `.agents/plugins/marketplace.json` (Codex; the source `{"source": "local", "path": …}`) at the repository root list the plugin `magicspec` with the source `./skills/magicspec`. `scripts/sync-plugin.js` exports `syncPlugin()`, which writes, from `skills/magicspec/.version` and the router table read through `lib/hosts.js` `readCommands`, the manifests `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json` (with `skills: "./"` and its `interface`) and `.antigravity-plugin/plugin.json` (with `skills: "./"`) inside the engine folder and the command entries of router.b2, removing an entry whose command left the table, writing only what differs, and returns the paths it wrote; run as a script it prints them. `update-engine-meta.js` calls it on its write branch after `bumpVersion` and before `runGenerateChecksums`, behind the same `maintenanceScript` guard as the snapshot sync. `skills/magicspec-dev/SKILL.md` carries `metadata: internal: true` in its header. Accept: `biome check scripts/sync-plugin.js` reports nothing; `node scripts/sync-plugin.js` run twice writes nothing the second time
