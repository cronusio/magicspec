# Retrospective Workflow

Feedback loop for SDD engine health. Diagnoses bottlenecks without altering core design files.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](context.md) as a whole — every section applies unless it names other workflows.
2. **Read-only Analysis**: Gather data from `.magicspec/` artifacts. NEVER modify specs, plans, or tasks. Writes are limited to `RETROSPECTIVE.md` and derived diagnostic snapshots (`graph/snapshot.json` / `graph/before.json`). These are not graph sources, so **no `export-wiki`** is required (graph-refresh exemption). Phase archival is NOT performed here — see §7.
3. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md` (do not prompt user).
4. **Actionable Output**: Recommendations must be concrete (e.g., "Add guard X", "Remove step Y"). No abstract advice.
5. **Level Separation**: L1 (Snapshot) is silent and fast. L2 (Full) is deep and analytical.
6. **Engine Integrity (C14)**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Levels

| Level | Goal | Trigger | Output |
| --- | --- | --- | --- |
| **L1** | Mini-snapshot | Phase Complete (all tasks Done) | Snapshots table row (archival is owned by `finalize`, see §7) |
| **L2** | Full audit | Plan Complete (`run.md` Plan Completion) | Deep analysis + recommendations |

## Steps (L1 & L2)

### 1. Pre-flight

`node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.

### 2. Collect

- **Inventory**: INDEX.md status counts (D/R/S) and spec count.
- **Health**: PLAN.md phase completion + TASKS.md metrics (Done/Blocked/Cancelled).
- **Growth**: RULES.md §7 entry count and history scan.
- **Drift**: cross-reference INDEX ↔ PLAN ↔ TASKS for orphans/phantoms.
- **Graph Snapshot**: `node scripts/executor.js build-spec-graph --json > .magicspec/.graph/snapshot.json` (create `.magicspec/.graph/` first if it is absent). If `.magicspec/.graph/before.json` exists, run `node scripts/executor.js diff-spec-graph .magicspec/.graph/before.json .magicspec/.graph/snapshot.json` to surface structural deltas (new/removed nodes, coverage shifts, god-node evolution). Rename snapshot to `before.json` after use (rolling baseline).

### 3. Analyze (L2 only)

- **Efficiency**: spec revisions-to-Stable ratio.
- **Friction**: recurrent blocking reasons in phase notes.
- **Deep Registry Audit**:
  - **Shadow Logic**: cross-reference `.magicspec/specifications/` with actual codebase. Trace implemented logic back to a `Stable` spec.
  - **Integrity**: check that `INDEX.md` statuses match file content (e.g., file says `Draft` but is fully implemented).

#### Signal Calculation

Before scoring, activate `@role:retrospective-analyst`. Re-examine collected data through a spec-quality lens, not an execution lens:

- Blocked tasks cluster around specific specs? → spec is likely underspecified.
- Shadow Logic exists? → implementation outpaced specification; spec debt accumulating.
- Blocked/Total ratio low but Retro L2 sessions increasing? → false green — team is compensating, not fixing root cause.

Signal must reflect the **health of the specification system**, not just delivery throughput.

### 4. Score & Signal

| Signal | Condition |
| --- | --- |
| 🟢 **Green** | `Blocked / Total < 0.1` AND 0 orphans/phantoms AND 0 shadow logic |
| 🟡 **Yellow** | `0.1 ≤ Blocked / Total ≤ 0.2` OR 1-2 non-critical drift items (stale refs, minor version mismatches) |
| 🔴 **Red** | `Blocked / Total > 0.2` OR any shadow logic OR any critical registry inconsistency |

**DORA Metrics**: collect `Deployment Frequency` and `Change Failure Rate` (record them when a CI hook or the user's notes supply them; otherwise `n/a` — never solicit them).

### 5. Report

Append to `RETROSPECTIVE.md` (create from `templates/retrospective.md` if missing).

## L1 Snapshot Execution

### 6. Append Row

Append to Snapshots table: `| Date | Phase N | D/R/S | Done/Blk/Can | Rules | Signal |`.

### 7. Archival (C8) — delegated, not performed here

Phase archival — moving `tasks/phase-N.md` → `archives/tasks/` and rewriting the `TASKS.md` link row to `Done (Archived)` — is owned **solely** by `finalize --workflow=run` / `archive-phases` during `/magicspec run` Phase Completion (see `run.md` Step 5 and `CONSTITUTION.md` §4). The retrospective performs **no** task or archival writes; it only appends the Snapshots row (Step 6). This avoids a double-move (the second pass would hit an already-moved file) and a conflicting link format.

## Retrospective Completion Checklist

```
Retro Checklist — {Level}
  ☐ Context: Zero-Prompt resolution; only RETROSPECTIVE.md and the graph snapshots (`graph/snapshot.json`, `graph/before.json`) modified
  ☐ Data: INDEX (statuses), PLAN (coverage), TASKS (metrics) analyzed
  ☐ Graph Snapshot: build-spec-graph --json saved to .magicspec/.graph/snapshot.json
  ☐ Graph Diff: diff-spec-graph executed if graph/before.json exists; structural deltas noted
  ☐ DORA Metrics: Delivery performance (DF/CFR) recorded for L2
  ☐ Deep Audit: Shadow logic and Logic-to-Spec parity verified
  ☐ Signal Calculation: `@role:retrospective-analyst` activated; Signal reviewed through spec-quality lens
  ☐ L1: Snapshot row appended (phase archival is performed by finalize/archive-phases during /magicspec run, not by the retro)
  ☐ L2: Actionable recommendations mapped to evidence; trends calculated
  ☐ Integrity: No speculative claims; all findings reference specific files
  ☐ Engine Meta: C14 bump if files of this skill folder were modified
```
