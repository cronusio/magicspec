# Sync — Bring Derived State up to Date

This document explains the Sync workflow, the command that brings everything computed from other files back in line with its sources, and tells you where it stops and a judgement begins.

## 1. Overview

Some of a project's state is never written by hand: the copy of the always-on rules your coding agent loads, the specification graph and its wiki, the next step of live memory, a version written in more than one place, a block of documentation copied from another file. Each goes stale in a way no pipeline command repairs — after you replace the skill folder with a new release, after you edit a document outside the workflows, after a workflow was interrupted between two writes. `sync` recomputes all of it and rewrites only what differs.

**Triggers:** *"Sync"*, *"Sync the project"*, *"Bring derived state up to date"*, *"Refresh the projections"*, *"Update the version anchors"*, *"Sync the docs"*.

**Slash command:** `/magicspec sync [area|workspace] [--dry-run]`

> **Full implementation:** `skills/magicspec/workflows/sync.md` — the engine reads this file before executing any steps.

Key Goals:

- **Derived only**: it writes what is fully computed from other files, and never a requirement, a rule, a task, a plan or a decision.
- **Honest about judgements**: where two sources disagree and a person must decide, it lists the place, the difference and the one command that resolves it, and changes nothing there.
- **Idempotent**: a second run with nothing changed writes nothing.
- **Previewable**: `--dry-run` lists every write it would make and writes nothing.
- **No deletion**: a derived file that no source produces any more is listed with the command that removes it.

## 2. The Five Areas

They run in this order, the graph last, so that the wiki sees what the others wrote.

| Area | Source | What it writes |
| --- | --- | --- |
| `state` | the tasks and milestones of each set | the `Next` line of its `memory/state.md`; each checker finding is listed as a disagreement with the command of the stage that owns it |
| `projections` | the installed skill folder | the always-on rule file of each host, its command lines written with the path of that host's skills folder, and the managed block of each host, and the readme of the state folder (`.magicspec/README.md`), written when missing and rewritten when it carries the engine's marker and holds another text; a readme of your own, without the marker, is left as it is and not listed. A failed engine integrity check skips this area only, and the report says to restore the folder with `/magicspec update`, or from the release archive where that command does not |
| `versions` | the project's version file | the anchors you declared, and nowhere else |
| `docs` | the files you registered as sources | the blocks you registered, between their markers only |
| `graph` | the documents of each set | the wiki, then the artifact index, and only when a page changed |

`sync` does not finalize: it bumps no project version and writes no changelog entry. What it wrote is its own report.

In the engine's own repository, the one that holds `scripts/generate-checksums.js`, a run that names no area and no workspace is the repository's own synchronization: `scripts/sync.js` raises the engine version after a change of the engine folder, brings the files that carry the version, the links and the documentation in line, and runs this pass as one of its stages. `/magicspec sync --dry-run` previews it, and an area or a workspace runs the pass alone, as everywhere.

## 3. Arguments

| Input | Result |
| --- | --- |
| `/magicspec sync` | every area, every registered workspace |
| `/magicspec sync projections` | that area only (`state`, `projections`, `versions`, `docs` or `graph`) |
| `/magicspec sync {workspace}` | every area, that workspace |
| `/magicspec sync --dry-run` | with any of the above: the same computation, no write |

A word that is an area name runs that area; a workspace named like an area is reached with `--workspace {name}`.

## 4. The Report

```plaintext
[Sync] {w} written · {u} in sync · {d} disagreements · {s} stale
  written     {area}: {file} — {what changed}
  disagree    {location} — {difference} → {the command that resolves it}
  stale       {file} — no source → {the command that removes it}
Next: /magicspec {command} — {demand} reasoning
```

With nothing to write and nothing to report it is one line: `[Sync] in sync — nothing to write, nothing to report.` Under `--dry-run` the counts line says `(dry run)` and each write reads `would write`.

A file that another program holds for a moment — a virus scanner, an indexer, an editor — is waited for. When it stays held, or the system does not let it be read or written, the run ends with exit 1 and one `❌ sync failed:` line that names the file and the reason, in place of the report. That file keeps its content, also when the other program lets it be read and refuses only a change of it; what was written before it stays, and running `sync` again once the file is free does the rest.

A disagreement names `/magicspec spec`, `plan` or `task` for a finding of the checker, and `/magicspec update` before the release archive for a failed integrity check. `sync` never settles one by itself: picking a winner silently would bury an unreviewed edit.

## 5. Registering Version Anchors and Documentation Blocks

A version written in several places, and a block of documentation copied from another file, are registered in the `sync` section of `.magicspec/workspace.json`. Nothing is searched for: what is not registered is never touched.

```json
{
  "sync": {
    "versions": [
      { "file": "package.json", "json": "version" },
      { "file": "README.md", "marker": "version", "format": "v{version}" }
    ],
    "docs": [
      { "file": "docs/guide.md", "marker": "overview", "from": "docs/overview.md", "fromMarker": "overview" }
    ]
  }
}
```

- A `versions` entry names a `file` and either a `json` key path (the value is rewritten in place and the file's formatting is kept) or a `marker` (the text between the markers is replaced by `format`, `{version}` by default). The version is the one your project's version file holds.
- A `docs` entry fills the block `marker` of `file` from the project file `from`, whole, or from its own block `fromMarker`.
- A marker is a lowercase key of letters, digits and hyphens. In the file it reads `<!-- sync:version -->` … `<!-- /sync:version -->`; everything outside the pair is never touched.
- Generated content never carries a reference to the specification layer — a task identifier, a phase designator, a document or specification file name, a path into the state folder. A source that does is reported and nothing is written.
- An entry that cannot be used (a missing file or marker, a path that is a folder or leads through a file, a key that is not a string or occurs twice, a path outside the project) is reported once, with its place, and the other entries still run.

## 6. In the Engine's Own Repository

The maintenance command of the same name runs this pass as its project-state step and adds the steps only that repository has: the engine metadata, the version anchor in the README, the link check and the documentation sync. See [development.md](development.md).

## Sync Note

Synchronized with engine workflows on 2026-12-26 (v4.1.283).
