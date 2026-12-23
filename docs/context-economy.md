# Context Economy

An agent turn re-reads the whole context, so the cost of a session is the sum, over its turns, of the context size at each turn. A long session at a large context is the expensive shape; the size of what was typed hardly matters. This page lists what the engine does about it and what is left to the session.

## 1. What the Engine Keeps Small

| Surface | Mechanism |
| --- | --- |
| Always-on rule | `CONSTITUTION.md` is a kernel (a size budget is pinned by the harness) that begins with the check for unfinished work, the one step no trigger can announce. Sections with a trigger live in `references/rules/` and are read when the trigger fires: finalization and archival, post-task replan, containment, bug reporting. |
| Command bodies | The text of a command is read whole at every start, so each body has a ceiling of its own, pinned by the harness. A body that would pass it moves detail into a module read when its condition holds. |
| Live memory | A command begins with the live lines of `memory/state.md` (`Now`, `Next`, `Open`, `Guard`), which `context-load` prints. The `Done` lines, one per finished task, are looked up by address and never loaded. |
| Working documents | `check-bloat` flags the product, the rules, the plan, the changes and the live memory of a workspace over 30 KB (`DOC_BLOAT`) or 60 KB (`DOC_DECOMPOSE`), each with what shortens it. No remedy removes an entry: other documents cite it. Override in `.magicspec/settings.json` under `bloat.doc` (`soft` and `hard`, in KB; `0` turns a tier off). |
| Component documents and task files | `SPEC_BLOAT` / `SPEC_DECOMPOSE` (300 / 500 lines) and `TASK_BLOAT` / `TASK_DECOMPOSE` (250 / 400 lines). A builder reads only the pack of its task. |
| Graph queries | `build-spec-graph --json --out` writes the graph to `.magicspec/.graph/query.json` and prints one line. Plain `--json` prints the whole graph, tens of thousands of tokens on a large project. |
| Content questions | `memory-query "{text}"` returns the few sections that bear on a question, ranked, each with its lines and a size estimate, instead of a read of every document that might hold the answer. A list that is cut says how many matched and names the next `--offset`. See [graph.md](graph.md) section 6. |
| Resuming | `resume-state` restores position from `memory/state.md`, so a fresh session loses nothing that was saved. |

## 2. What the Session Has to Do

- Start a new session (or `/clear`) at a workflow boundary rather than carrying one context through Spec, Task and Run.
- Keep unused plugins, skills and connectors off: the host lists every one of them on every turn.
- Prefer reading a section to reading a file; the Context Budget Guard in `references/context.md` says how.
- When a record and the tree disagree, look: the file or a command's output beats `memory/state.md`, and that beats a summary or a memory of the session. A wrong record is corrected where it stands, not annotated beside it, and a disagreement that looking cannot settle is one open item naming both sides.

## 3. Measuring (Engine Repository)

`scripts/token-audit.js` reads the usage that Claude Code records in its transcripts:

```bash
node scripts/token-audit.js --since 2026-10-29            # one row per session of this project
node scripts/token-audit.js --session <transcript.jsonl>  # context-size buckets, largest tool results
```

As a `UserPromptSubmit` hook it adds one line of advice once the context passes `TOKEN_AUDIT_WARN` (default 300000 tokens) and prints nothing before that:

```json
{
  "hooks": {
    "UserPromptSubmit": [
      { "hooks": [{ "type": "command", "command": "node scripts/token-audit.js --hook" }] }
    ]
  }
}
```

The agent has no reliable reading of its context size, so nothing rests on its guess. Two lines use the size the host records, and only that. `pack` says who builds a task: past the limit a subagent, which does not read the long session again at every step (see [Execution Modes](run.md#4-execution-modes)). Finalization only advises: where the host records the size of the session, as Claude Code does in its log, the closing report names it and says when to take the next step in a new session; on any other host it names no figure. The settings `nextSteps.session` and `nextSteps.freshAbove` switch the advice off and set its limit (see [run.md](run.md)).
