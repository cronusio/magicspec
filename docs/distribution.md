# MagicSpec Distribution: User vs Developer

This document describes which files and tools are included in MagicSpec for regular users versus engine developers.

## 1. User Bundle

The user bundle is one folder, `skills/magicspec/`, distributed two ways: as a plugin, from the marketplaces of the repository (§1.3), and as `magicspec-vX.Y.Z.zip` on GitHub Releases, whose folder you copy into your host's skills folder. The legacy npm and PyPI packages are frozen at `1.5.207` and are no longer part of the current distribution model.

### 1.1. The Skill Folder (`skills/magicspec/`)

| Path | Description |
| --- | --- |
| `SKILL.md` | The router, the one place that routes a command: the grammar `/magicspec <command> [argument]`, the command table (group, argument, what happens when it is missing) and a pointer to the workflow body. |
| `CONSTITUTION.md` | The source of the always-on rule (engine upgrade detection, graph use, finalization, archival, replan, containment, decision posture, bug reporting, the cold-context resume check). |
| `workflows/` | One body per command: `spec`, `plan`, `task`, `run`, `goal`, `resume`, `fix`, `simulate`, `review`, `measure`, `guard`, `ship`, `docs`, `analyze` (with the graph mode; `audit` and `graph` are its aliases), `rule`, `status`, `sync`, `update`, `help`. |
| `references/` | Shared modules the bodies name (`context`, `init`, `retrospective`) and, in `rules/`, the detail of the always-on rules. |
| `roles/` | The role cards the workflows activate, and in the folder of a card the parts read apart and the checks it carries, which only `role-check` starts. |
| `templates/` | File scaffolds for the state folder. |
| `scripts/` | The executor and its subcommands (`executor.js`, `check-prerequisites.js`, `init.js`, `finalize.js`, and the rest). |
| `commands/` | One entry per command for a plugin installation in Claude Code (`/magicspec:<command>`); each only runs the router with its command. Generated from the router's table. |
| `.version`, `.checksums` | The engine version and the integrity manifest of every other file in the folder. |

Every path in the folder is relative to the folder itself, so one copy works wherever a host puts it, and a link to it works the same as the folder.

### 1.2. What `init --host` Generates

Whatever must exist outside the folder for a host to find it is generated from it, by one command, and carries a marker line that says so:

| Generated file | For | Source |
| --- | --- | --- |
| `<host>/rules/magicspec.md` | Claude Code, Qwen Code | `CONSTITUTION.md`, with each command line of the runner written as a path from the project's root |
| a managed block in `AGENTS.md` | Codex, Antigravity | one line pointing at `CONSTITUTION.md` |
| `<host>/skills/magicspec` | any host that needs its own skills folder, unless the engine is a plugin installation | a link to the skill folder |

The rule written as a file names no folder of its own, so `node scripts/executor.js` of the source would not be found from the project. Its command lines carry the path of the host's skills folder instead, `node .claude/skills/magicspec/scripts/executor.js` for Claude Code and `node .agents/skills/magicspec/scripts/executor.js` for Qwen Code, and run as they stand; hosts whose rules folders are linked share one file and one path. In a plugin installation the project has no such folder, and the file equals its source.

A generated file that differs from what the engine generates from its source is reported as `PROJECTION_STALE`, with `init --host=<name>` as the remedy. A file at one of these paths that carries no marker belongs to you and is never overwritten. No per-command entry is generated in a project: a command entry left by a 3.0.x installation (it carries the entry marker) is reported as `PROJECTION_RETIRED`, and `init` removes exactly the marked ones. `remove` deletes exactly the marked files and the links, and leaves your `.magicspec/` workspace untouched.

In a plugin installation the folder lies in the host's store of installed plugins, which every update of the plugin replaces by a folder of another name. `init` then makes no link (the host loads the skill from the plugin) and says so; the pointer block and the pre-commit hook name the folder of the installed version, so after an update the pre-flight reports the block as `PROJECTION_STALE` and `init --host=<name>` brings both up to date.

### 1.3. The Plugin Channel

The repository root holds two marketplace files, each listing one plugin, `magicspec`, whose source is the branch `dist`: the engine folder's files at the root, one plugin manifest per host beside them, and nothing else of the repository. A release writes that tree with `node scripts/sync-plugin.js --dist <dir>` and adds it to the branch as one commit on top of the last release, so an earlier distribution stays in its history and can be restored. A file published with a version is never replaced: a mistake is corrected by the next version.

| Host | Marketplace | Install | Plugin manifest |
| --- | --- | --- | --- |
| Claude Code | `.claude-plugin/marketplace.json` | `/plugin marketplace add cronusio/magicspec`, `/plugin install magicspec@magicspec` | `.claude-plugin/plugin.json` |
| Codex | `.agents/plugins/marketplace.json` (it also reads the Claude Code file) | `codex plugin marketplace add cronusio/magicspec` | `.codex-plugin/plugin.json` |
| Antigravity | — (installs from the folder's address) | `agy plugin install https://github.com/cronusio/magicspec/tree/dist` | `.antigravity-plugin/plugin.json` |

A host that namespaces a plugin's components still resolves the skill's own name: in a Claude Code plugin installation `/magicspec <command>` and `/magicspec <text>` reach the router as in a folder installation, and the entries of `commands/` add `/magicspec:<command>`, each handing its command to the router, so the router stays the one place that routes. Text with no command needs no entry and is typed `/magicspec <text>`. The entries are kept out of the model's own choice of skills. `/magicspec <command>` keeps working and is the form the engine prints.

The entries are written by `scripts/sync-plugin.js`, a maintenance tool that the engine version event runs before it writes `.checksums`, and the manifests by the same tool into the distribution tree; neither is edited by hand. The maintenance skill `skills/magicspec-dev/` is marked `metadata.internal`, so `npx skills add cronusio/magicspec` installs the engine alone.

### 1.4. The Vendors' Directories

Each vendor also keeps a directory of its own, which a maintainer submits to by hand after a release. The distribution branch carries what they check: a readme, the license, an icon and the listing fields of each manifest; the privacy statement is [PRIVACY.md](../PRIVACY.md).

| Directory | Where to submit | What is submitted | Needs |
| --- | --- | --- | --- |
| Claude (claude.ai, Cowork, Claude Code) | <https://claude.ai/directory/manage>, *Submit new* → *Plugin bundle* | repository `cronusio/magicspec`, branch `dist`, no plugin path | a paid claude.ai plan and a connected GitHub account with push access; the data-handling answers |
| ChatGPT and Codex | <https://platform.openai.com/plugins> | the asset `magicspec-codex-vX.Y.Z.zip` of the GitHub Release | a verified individual or business identity in the organization settings |
| Antigravity | <https://forms.gle/2EX5RFYPoJe1UgxR9> (partner intake) | the branch `dist` | Google lists partner integrations; until then the install is by address (§1.3) |

A release publishes the branch `dist` and attaches that archive by itself. To build it by hand, run `node scripts/sync-plugin.js --codex <dir>` and then, in `<dir>`, `python -m zipfile -c ../magicspec-codex.zip .codex-plugin skills assets README.md LICENSE`; Windows PowerShell's `Compress-Archive` can write entry names with backslashes, which the upload refuses.

After a first listing, the Claude directory follows the branch `dist` by itself. Choose the GitHub push webhook and *Auto-publish passing versions* at submission; without the second, an Anthropic reviewer publishes each version.

The Claude directory locks the icon at the first save of a submission and never lets a published plugin's name change.

## 2. Choosing Your Host

The host table was read from each host's own documentation and is the one place to correct if a host changes:

| Host | Skills (project) | Always-on rule | Command form |
| --- | --- | --- | --- |
| Claude Code | `.claude/skills/magicspec` | `.claude/rules/magicspec.md` | `/magicspec <command> [argument]` |
| Codex | `.agents/skills/magicspec` | pointer block in `AGENTS.md` | `$magicspec <command> [argument]` |
| Qwen Code | `.agents/skills/magicspec` or `.qwen/skills/magicspec` | `.qwen/rules/magicspec.md` | `/magicspec <command> [argument]` |
| Antigravity | `.agents/skills/magicspec` | pointer block in `AGENTS.md` | `/magicspec <command> [argument]` |

> [!NOTE]
> The router is the one place that routes: a project receives no per-command entry, and the command entries of a plugin installation (§1.3) only hand their command to it. A host invokes the skill by its name and hands it the rest of the line; `/magicspec` alone, or `/magicspec help`, lists the commands and offers them in the host's choice form where it has one (Claude Code: a question form of two to four choices, so the picker takes two steps) and in the chat where it has not (Codex, Qwen Code).

## 3. Dev Instruments

These files are kept in the main repository for maintainers. They are not part of the release archive.

### 3.1. Maintenance scripts (`scripts/`)

- `generate-checksums.js` — builds the folder's `.checksums`.
- `sync.js` — the lifecycle pipeline: engine metadata, version anchors, link validation, derived project state (the shipped `sync` pass), documentation.
- `sync-docs.js`, `sync-manifests.js`, `sync-engine-snapshot.js` — the steps of that pipeline.
- `validate-hardlinks.js` — checks the link inventory of the repository.
- `mutation-check.js` — proves that a harness case fails without the fix it guards.
- `tests/engine.js` — the script harness.

### 3.2. Service Workflows

- `/magicspec-dev <command>` — the maintenance commands `init`, `test`, `release`, `reverse` and `steward`, under `.agents/`.

## 4. Internal Repository Files (Maintainer)

These files are **never distributed** to end users. They exist only in the main `magicspec` repository.

- `.magicspec/` — the engine's own SDD workspace (specifications, plan, tasks, rules).
- `scripts/`, `tests/`, `package.json`, `skills/magicspec-dev/` — maintenance scripts, the harness, the repository manifest and the maintenance workflows.
- `.agents/` — maintainer-facing development workflows and skills.

> [!TIP]
> This separation keeps user projects clean from the engine's "meta-logic", providing only the folder and what is generated from it.
