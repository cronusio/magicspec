# MagicSpec Distribution: User vs Developer

This document describes which files and tools are included in MagicSpec for regular users versus engine developers.

## 1. User Bundle

The user bundle is one folder, `skills/magicspec/`, distributed through GitHub Releases. Download `magicspec-vX.Y.Z.zip`, extract it, and copy the folder into your host's skills folder. The legacy npm and PyPI packages are frozen at `1.5.207` and are no longer part of the current distribution model.

### 1.1. The Skill Folder (`skills/magicspec/`)

| Path | Description |
| --- | --- |
| `SKILL.md` | The router and the only command surface: the grammar `/magicspec <command> [argument]`, the command table (group, argument, what happens when it is missing) and a pointer to the workflow body. |
| `CONSTITUTION.md` | The source of the always-on rule (engine upgrade detection, graph use, finalization, archival, replan, containment, decision posture, bug reporting, the cold-context resume check). |
| `workflows/` | One body per command: `spec`, `plan`, `task`, `run`, `goal`, `resume`, `fix`, `simulate`, `review`, `measure`, `guard`, `ship`, `docs`, `analyze` (with the graph mode; `audit` and `graph` are its aliases), `rule`, `status`, `migrate`, `sync`, `help`. |
| `references/` | Shared modules the bodies name (`context`, `init`, `retrospective`) and, in `rules/`, the detail of the always-on rules. |
| `roles/` | The role cards the workflows activate. |
| `templates/` | File scaffolds for the state folder. |
| `scripts/` | The executor and its subcommands (`executor.js`, `check-prerequisites.js`, `init.js`, `finalize.js`, and the rest). |
| `.version`, `.checksums` | The engine version and the integrity manifest of every other file in the folder. |

Every path in the folder is relative to the folder itself, so one copy works wherever a host puts it, and a link to it works the same as the folder.

### 1.2. What `init --host` Generates

Whatever must exist outside the folder for a host to find it is generated from it, by one command, and carries a marker line that says so:

| Generated file | For | Source |
| --- | --- | --- |
| `<host>/rules/magicspec.md` | Claude Code, Qwen Code | a byte copy of `CONSTITUTION.md` |
| a managed block in `AGENTS.md` | Codex | one line pointing at `CONSTITUTION.md` |
| `<host>/skills/magicspec` | any host that needs its own skills folder | a link to the skill folder |

A generated file that differs from its source is reported as `PROJECTION_STALE`, with `init --host=<name>` as the remedy. A file at one of these paths that carries no marker belongs to you and is never overwritten. No per-command entry is generated: a command entry left by a 3.0.x installation (it carries the entry marker) is reported as `PROJECTION_RETIRED`, and `init` removes exactly the marked ones. `remove` deletes exactly the marked files and the links, and leaves your `.magicspec/` workspace untouched.

## 2. Choosing Your Host

The host table was read from each host's own documentation and is the one place to correct if a host changes:

| Host | Skills (project) | Always-on rule | Command form |
| --- | --- | --- | --- |
| Claude Code | `.claude/skills/magicspec` | `.claude/rules/magicspec.md` | `/magicspec <command> [argument]` |
| Codex | `.agents/skills/magicspec` | pointer block in `AGENTS.md` | `$magicspec <command> [argument]` |
| Qwen Code | `.agents/skills/magicspec` or `.qwen/skills/magicspec` | `.qwen/rules/magicspec.md` | `/magicspec <command> [argument]` |

> [!NOTE]
> The router is the only command surface: no host receives a per-command entry, and there is no plugin channel. A host invokes the skill by its name and hands it the rest of the line; `/magicspec` alone, or `/magicspec help`, lists the commands and offers them in the host's choice form where it has one (Claude Code: a question form of two to four choices, so the picker takes two steps) and in the chat where it has not (Codex, Qwen Code).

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

- `/magicspec-dev <command>` — the maintenance commands `init`, `test`, `sync`, `release`, `fix`, `reverse` and `steward`, under `.agents/`.

## 4. Internal Repository Files (Maintainer)

These files are **never distributed** to end users. They exist only in the main `magicspec` repository.

- `.magicspec/` — the engine's own SDD workspace (specifications, plan, tasks, rules).
- `scripts/`, `tests/`, `package.json`, `skills/magicspec-dev/` — maintenance scripts, the harness, the repository manifest and the maintenance workflows.
- `.agents/` — maintainer-facing development workflows and skills.

> [!TIP]
> This separation keeps user projects clean from the engine's "meta-logic", providing only the folder and what is generated from it.
