# Init Workflow

Silent pre-flight check for `.magicspec/` setup. Auto-called by Step 0 of all workflows.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](context.md) as a whole — every section applies unless it names other workflows.
2. **Engine Integrity**: HALT if `check-prerequisites --json` returns integrity warnings (Checksums / Ghost Registry).
3. **Silent Default**: Run autonomously. Report only brief status or fatal failure.
4. **Non-Overwriting**: Skip existing files. Never mutate user state.
5. **Versioning (C14)**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: Setup & Verification

```mermaid
graph TD
    A[Trigger: Any Workflow] --> B{Pre-reqs OK?}
    B -->|Yes| C[Proceed]
    B -->|No| D[Engine Integrity Match?]
    D -->|No| E[HALT: Tampered Engine]
    D -->|Yes| F[Run node scripts/executor.js init]
    F --> G[Verify Artifacts]
    G --> H[Check Existing Codebase?]
    H --> I[Suggest: /magicspec analyze]
```

### Steps

#### 1. Check — Pre-flight + C15 Filter

Run `node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`. Branch on result:

- `ok: true` → skip silently; return control to caller.
- `ok: false` + `ENGINE_INTEGRITY` / `GHOST_REGISTRY` warnings → apply **C15 Filter** (below). `checksums_mismatch`, the name the constitution uses for an engine-checksum failure, is the `ENGINE_INTEGRITY` warning — `check-prerequisites` prints no token of that name.
- `ok: false` + missing system files (no integrity warnings) → proceed to Step 2 (Init).
- `ok: false` + unrecognized reason → **HALT**. Report: `"Unexpected pre-flight failure: {raw output}. Investigate manually."`
- Output contains `CONFIG_DRIFT` (any branch) → log non-blocking advisory `"RULES.md was modified outside workflow."` Auto-proceed; do NOT halt or prompt.

**C15 Filter** (canonical — referenced as `init.md §1` by every other workflow):

1. Cross-reference each mismatched file against `workspace.json` `scope` for `{active-workspace}`.
2. **All** mismatches out-of-scope → proceed silently. Log: `"Integrity drift detected in out-of-scope files; ignoring per C15"`.
3. **Any** mismatch in-scope → **HALT**. Report: `"Engine integrity failure (In-Scope): {warning_type}. Run \`node scripts/executor.js update-engine-meta\` or restore from origin."`

#### 2. Init

Run `node scripts/executor.js init`. It creates the registry of workspaces (`.magicspec/workspace.json`, from `templates/workspace.json`), which registers the first workspace, `main`, in the 4.0 document set format (`"format": "4"`), and that workspace's live state, `.magicspec/main/memory/state.md` — the one file the workspace holds until the first `/magicspec spec` writes its documents — and the readme of the state folder, `.magicspec/README.md`, from `templates/readme.md`: what the folder is, which engine keeps it, and where to get and how to install that engine. A readme without the engine's readme marker is the project's own and is left as it is; a marked one whose text differs from the installed engine's is rewritten; when the engine folder states no repository address, no readme is written and the finding `README_NOT_WRITTEN` is recorded. It creates no global registry, no global constitution and no context file. With `--host` it also writes each named host's always-on rule and skill link, and in a git repository it installs the pre-commit hook.

`STATE.md` is **not** created here. On a workspace still in the 3.x layout it is bootstrapped lazily by `update-state.js`, from `templates/state.md`, the first time a mutating workflow runs its post-command state update — that step already owns template instantiation (placeholder substitution, default field values), and duplicating it here would be two code paths doing one job. Nothing downstream assumes `STATE.md` exists immediately after `init`.

#### 3. Verify

Ensure the artifacts listed in Step 2 exist: `.magicspec/workspace.json` and the live state of the default workspace. HALT on failure. A missing readme is not a failure: the finding `README_NOT_WRITTEN` already says why. `STATE.md` is not among them — its absence directly after `init` is the expected state, not a failure.

#### 4. Hint

If `package.json`, `pyproject.toml`, `src/`, or `lib/` detected AND the workspace holds no specification yet (no unit under `spec/` of a document set, an empty or missing `INDEX.md` of a 3.x workspace) → suggest *"Analyze project"*. **Suppress this hint when `init` runs as a sub-step of an execution workflow (`/magicspec run`)**: per `run.md` and `CONSTITUTION.md` §5, `/magicspec analyze` is never named as a next step in the run context.

### Structure Created

`init` provisions a per-workspace layout, never a flat root: the registry of workspaces, the readme of the state folder and the folder of the default workspace, in the 4.0 document set format.

```plaintext
.magicspec/
├── README.md           (What the folder is and where to get the engine — kept under version control)
├── workspace.json      (Registry of workspaces — the first one registered with "format": "4")
└── {workspace}/        (Per-workspace artifacts; default name: main)
    └── memory/
        └── state.md    (Live state — "- Next: none" until the first spec writes the set)
```

The rest of the document set is written by the stages: the first `/magicspec spec` writes `product.md`, `rules.md`, `spec/` and, once the stack is named, `stack/{stack}/`; `/magicspec plan` writes `plan.md` and `/magicspec task` the tasks under `stack/{stack}/tasks/`.

> **WI-10 (Workspace Intent Routing)**: every claim this file makes about what `init` produces — the diagram, the Steps narrative, and the Completion Checklist — is authoritative, and any deviation is a release blocker. A claim about *when* an artifact appears is bound exactly as a claim about *whether* it appears: an agent deciding what to verify after `init` acts on both. New projects always bootstrap into `.magicspec/{default}/`, never directly under `.magicspec/`. Additional workspaces are added via `create-workspace` (below), not by re-running `init`.

### Workspace Creation (Post-Bootstrap)

For projects that already have `.magicspec/`:

```bash
node scripts/executor.js create-workspace --name={name} [--description="..."] [--default]
```

Per Workspace Intent Routing WI-6 the script atomically: (1) validates `{name}` against the workspace name regex; (2) provisions `.magicspec/{name}/` with only its live state, as `init` writes it; (3) adds an entry under `workspace.json#workspaces.{name}` in the document set format; (4) leaves `default` unchanged unless `--default` is passed. When a step fails, the earlier ones are undone.

`/magicspec spec` invokes this automatically when `context.md` Step 0 emits `create:{name}` (per WI-2 signal classes). Manual invocation is reserved for users who prefer to author the workspace config explicitly before authoring specs.

## Init Completion Checklist

```
Init Checklist
  ☐ .magicspec/workspace.json present and valid
  ☐ Engine integrity verified (no checksum mismatch)
  ☐ Default workspace provisioned (memory/state.md)
  ☐ Existing codebase check performed; analyzer suggested if applicable
```
