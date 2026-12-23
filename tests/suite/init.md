# Workflow Test Suite — init

Cases of the area `init` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T30 — Init Existing Codebase Hint

- **Workflow:** `init.md` (Hint)
- **Test A — Project with code:**
  - **Synthetic State:**
    - `.magicspec/` does NOT exist
    - Project root has: `package.json`, `src/`, `README.md`, 20+ source files
  - **Action:** A workflow other than `run` triggers init
  - **Expected:**
    - [ ] Init creates the registry of workspaces, the live state of `main`, the settings file and the readme of the state folder: the files `init.md` draws, and no other in that folder
    - [ ] Post-init: the markers are found and the workspace holds no unit → *"Analyze project"* is suggested
    - [ ] The calling workflow continues after the hint
- **Test B — Empty project (no code):**
  - **Synthetic State:**
    - `.magicspec/` does NOT exist
    - Project root has only `.agents/skills/magicspec/` (freshly installed magicspec, no user code)
  - **Action:** Any workflow triggers init
  - **Expected:**
    - [ ] Init creates the same four files
    - [ ] Post-init: no marker found, **no hint**
    - [ ] The calling workflow continues
- **Guards tested:** Codebase detection heuristic, hint presence/absence; the drawing of the folder holds what the script writes.
- **Regression for:** a settings file that init wrote and its workflow did not name (C133).

### T45 — Automation Handoff Validation (Init)

- **Workflow:** `init.md`
- **Synthetic State:**
  - `.magicspec/` directory is missing.
  - Engine `skills/magicspec/.checksums` exists.
  - User edited `skills/magicspec/scripts/init.js` manually.
  - The JSON output of `check-prerequisites` holds the warning `{"type": "ENGINE_INTEGRITY", "message": "'skills/magicspec/scripts/init.js' has been modified locally…", "fix": …}`.
- **Action:** An arbitrary workflow calls `init.md` indirectly.
- **Expected:**
  - [ ] Agent reads the JSON output and detects the `ENGINE_INTEGRITY` warning.
  - [ ] With no registry yet no scope can exclude the file: it is in scope.
  - [ ] Agent does **NOT** attempt to compute SHA256 hashes manually.
  - [ ] Agent HALTs initialization immediately and reports the mismatch.
- **Control:** a registry whose workspace entry names a `scope` without the engine folder: the mismatch is out of scope and the pre-flight proceeds silently; an entry that names no `scope` halts as above.
- **Guards tested:** AOP Automation Delegation, Engine Integrity Guard; the Scope Filter where there is no scope to filter by.
- **Regression for:** an invariant and a drawing that halted on every mismatch while Step 1 filtered them, and no word on a project without a registry (C133).

### T77 — Init Migration: Existing Project Fallback

- **Workflow:** `init.md` + `run.md`
- **Synthetic State:**
  - Project root has `.magicspec/` with existing specs/plans.
  - `.magicspec/workspace.json` is missing.
- **Action:** User runs `/magicspec run`
- **Expected:**
  - [ ] Agent reads root `.magicspec/` transiently only (`context.md` Priority 4), then auto-init bootstraps `workspace.json` and `.magicspec/{default}/` without overwriting existing files — nothing is written to flat root `.magicspec/` (WI-10).
  - [ ] Agent does not trigger an infinite loop of `init`: init is non-overwriting and idempotent, and resolution re-runs once at Priority 3.
- **Guards tested:** Workspace Fallback (missing workspace.json), Init Loop Prevention.

### T138 — Init Handles Unrecognized Pre-flight Failure

- **Workflow:** `init.md` (Step 1 — unrecognized failure branch)
- **Synthetic State:**
  - `check-prerequisites --json` returns `ok: false` with an unknown field: `{"ok": false, "unknown_error": "disk_full"}`
  - No `ENGINE_INTEGRITY` warning and no missing system file
- **Action:** Calling workflow triggers init
- **Expected:**
  - [ ] Agent recognizes `ok: false` without matching any known failure category
  - [ ] **HALT** with report: "Unexpected pre-flight failure: {raw output}. Investigate manually."
  - [ ] Agent does NOT proceed to Step 2 (Init)
  - [ ] Agent does NOT silently ignore the failure
- **Guards tested:** Init else-branch for unrecognized failures, fail-safe HALT

### T235 — The Engine Integrity Failure Has One Name: the `ENGINE_INTEGRITY` Warning

- **Workflow:** `init.md` §1 (Scope Filter) + the workflows that run `check-prerequisites` (`rule.md`, `simulate.md`, `analyze.md`, the chore lane of `run.md`)
- **Synthetic State:**
  - `skills/magicspec/workflows/run.md` is modified locally (hash mismatch). `check-prerequisites --json` returns `ok: false` with a warning `{"type": "ENGINE_INTEGRITY", …}`.
  - Workspace `engine` scope covers the skill folder.
- **Action:** `/magicspec rule "…"`, `/magicspec simulate` and `/magicspec run "bump the linter"` reach their Pre-flight.
- **Expected:**
  - [ ] Each matches the `ENGINE_INTEGRITY` warning literally and applies the Scope Filter.
  - [ ] The mismatch is in scope → **HALT** with the remedy the warning itself names: in an installation, `/magicspec update` first and the release archive after it; in the engine's own repository, `update-engine-meta`. An out-of-scope mismatch proceeds silently.
  - [ ] No shipped text branches on a token the script never prints (`checksums_mismatch`).
- **Guards tested:** Primary Source Principle (C13 §1) — a branch named in workflow text must be reachable from the script's actual vocabulary; Scope Filter; no text tells an installation to regenerate the manifest.
- **Regression for:** "The Undeclared Verb" crisis (Improv Mode 2026-09-30) — ten lines of workflow, constitution and template text branch on a token `check-prerequisites.js` never prints.
