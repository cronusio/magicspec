# Init — Automatic Pre-flight Check

This document explains the automatic initialization process for the Magic SDD engine.

## 1. Overview

The Init workflow is an internal, non-user-facing process that ensures the `.magicspec/` directory and its core system files are correctly set up before any workflow executes.

> **Full implementation:** `skills/magicspec/references/init.md` — auto-called by Step 0 of all workflows.

Key Goals:

- **Reliability**: Ensuring all workflows have a valid environment to operate in.
- **Automation**: Automatically creating missing structures without user intervention.
- **Standardization**: Providing a consistent initial state for every Magic-powered project.
- **Engine Integrity**: Validating core workflow files against SHA256 checksums.

## 2. Core Invariants

The engine enforces 5 mandatory invariants:

| # | Invariant | Summary |
| ---: | --- | --- |
| 1 | **Context (Zero-Prompt)** | Automatic workspace resolution chain |
| 2 | **Engine Integrity** | HALT if `check-prerequisites` returns integrity warnings (checksums/ghost registry) |
| 3 | **Silent Default** | Run autonomously; report only brief status or fatal failure |
| 4 | **Non-Overwriting** | Skips existing files; never mutates user state |
| 5 | **Versioning (C14)** | Engine checksums updated after `skills/magicspec/` modifications |

## 3. Workflow Steps

### Step 1 — Check Prerequisites

`node skills/magicspec/scripts/executor.js check-prerequisites --json --workspace={active-workspace}`

| Result | Action |
| --- | --- |
| `ok: true` | Skip silently; return control to calling workflow |
| `ENGINE_INTEGRITY` / `GHOST_REGISTRY` (in-scope) | **HALT** — engine integrity failure |
| `ENGINE_INTEGRITY` / `GHOST_REGISTRY` (out-of-scope) | Proceed silently (C15 Filter) |
| Missing system files (no integrity warnings) | Proceed to Step 2 (Init) |
| `CONFIG_DRIFT` | Non-blocking advisory: log warning, auto-proceed |
| Unrecognized failure | **HALT** — investigate manually |

**C15 Filter**: Cross-reference mismatched files against `workspace.json` scope. Out-of-scope mismatches are ignored; in-scope mismatches trigger HALT.

**Project root**: every command acts on the project it is run in, from any subdirectory. The executor takes the root from the first of: `--root <dir>`, the `MAGIC_ROOT` environment variable, the nearest ancestor of the working directory that holds the state folder, the nearest ancestor that holds a `.git`, and the working directory itself (a project with neither yet, as at first install). A `--root` that is not a directory stops the command with one message. Paths typed on the command line are relative to the project root.

### Step 2 — Init

`node skills/magicspec/scripts/executor.js init`

Provisions a per-workspace layout, never a flat root: the readme of the state folder, the registry of workspaces and one workspace folder (default name `main`), registered in the [4.0 document set](document-set.md) format and holding only its live state:

```plaintext
.magicspec/
├── README.md           # What the folder is and where to get the engine
├── workspace.json      # Registry of workspaces (the first one with "format": "4")
└── {workspace}/        # Per-workspace artifacts
    └── memory/
        └── state.md    # Live state: "- Next: none" until the first spec
```

The readme tells someone who has just obtained the project's files what the folder holds, which engine keeps it and how to install that engine; it names no version and nothing of the project, and is kept under version control with the records. A readme without the engine's marker comment is yours and is left as it is; a marked one is rewritten when the installed engine ships another text, and `/magicspec sync` brings it to a project set up by an earlier engine. When the engine folder states no repository address, no readme is written and a finding says so. No global registry, global constitution or context file is created. The first `/magicspec spec` writes `product.md`, `rules.md`, `spec/` and, once the stack is named, `stack/{stack}/`; `/magicspec plan` writes `plan.md` and `/magicspec task` the tasks. With `--host` the command also writes each host's always-on rule and skill link — `claude`, `codex`, `qwen` or `antigravity` — and in a git repository it installs the pre-commit hook. When the engine is a plugin installation, it lies in the host's store of installed plugins and every update of the plugin replaces it by a folder of another name, so no skill link is made and each host's line says why; the host that installed the plugin loads the skill from it.

**STATE.md** (3.x workspaces only): not created by `init`. The first mutating command's state update (`update-state.js`) instantiates it from `skills/magicspec/templates/state.md`, filling in the workspace name and timestamp, with `Status: Active`, `Phase: 0 — Not Started` and `Next Action: Run /magicspec task`. It never overwrites an existing STATE.md, and nothing downstream assumes it exists right after `init`.

Another workspace is added later with `executor.js create-workspace --name={name}`, not by re-running `init`; it is registered in the same format and starts with only its live state.

### Step 3 — Verify

Ensure the artifacts listed in Step 2 exist. HALT on failure. A missing STATE.md directly after `init` is the expected state, not a failure.

### Step 4 — Hint

If `package.json`, `pyproject.toml`, `src/`, or `lib/` detected AND the workspace holds no specification yet → suggest: *"Analyze project"* (triggers the Analyze workflow, not the Spec workflow).

## 4. Key Properties

- **Silent Execution**: Embedded as Step 0 in every workflow. Skips silently if already initialized.
- **Idempotent**: Only creates missing files; never overwrites existing production data.
- **Cross-Platform**: Triggered via `node skills/magicspec/scripts/executor.js init` — works identically on Windows and Unix.

## 5. Security Note

Initialization involves writing systemic files to the local directory. The process is managed by core engine logic to prevent accidental corruption of design artifacts.

## Sync Note

Synchronized with engine workflows on 2026-12-03 (v4.0.32).
