# Graph — Specification Knowledge Graph

This document explains the graph mode of the Analyze workflow, which turns the `.magicspec/` artifact set into a navigable graph and reports what the structure reveals.

## 1. Overview

The units of a document set refer to one another: which rule a binding realizes, which requirement a task builds, which units everything leans on, where the real module boundaries sit versus where the workspace config says they sit. The Graph workflow extracts those relationships and reports them.

**Analysis triggers:** `/magicspec analyze graph`, its alias `/magicspec graph`, *"Build graph"*, *"Spec graph"*, *"Graph analysis"*, *"Knowledge graph"*, *"Community detection"*, *"Workspace discovery"*.

**Visualization triggers:** `/magicspec analyze graph visualize`, *"Visualize graph"*, *"Graph HTML"*, *"Show graph"*, *"Open graph visualization"*.

> **Full implementation:** `skills/magicspec/workflows/analyze.md`, section Graph Mode. `graph` is an alias of `analyze`, not a command of its own.
>
> **Read-only**: this workflow changes no document of a set; it writes only derived files under `.magicspec/.graph/`. Findings hand off to the Spec or Rule workflows. Whether a set's references resolve is the report of `check-docs`, not of the graph.

## 2. Node Types

The graph is built from the document sets of every registered workspace:

| Type | Source |
| --- | --- |
| **Workspace** | Entries in `workspace.json` |
| **Unit** | Each addressed unit of a set (product items, rules, stack rules, components and their requirements, bindings, milestones, tasks, changes, decisions, terms, map entries), contained in its workspace and linked by the references between units |
| **File** | A path a workspace scopes |

## 3. Analysis

```bash
node skills/magicspec/scripts/executor.js build-spec-graph
```

Reports the graph size, the count of units and the **God Nodes** — the highest-degree units; architectural hotspots that deserve the closest checks. For each workspace with a map it also reports **coverage**: the share of the files of its scope that a map row holds, and `--json` lists the files none holds.

To clear every cache the engine can rebuild — the wiki, the page and the query snapshot of the graph, the artifact index of section 6, the packs, and the state files of `finalize` and, in the engine's own repository, of the documentation sync — run:

```bash
node skills/magicspec/scripts/executor.js clean-cache --dry-run   # list each path with its size; remove nothing
node skills/magicspec/scripts/executor.js clean-cache             # remove them
```

The command asks nothing: each cache is rebuilt by the command that owns it. It never removes recorded findings, feedback notes or saved graph baselines.

## 4. Community Detection

```bash
node skills/magicspec/scripts/executor.js detect-communities --include-md
```

Label propagation over the combined code and Markdown dependency graph finds clusters that actually cohere, then scores each against the declared workspace boundaries.

- **Community listing** — node count, cohesion, and best-matching workspace with a Jaccard score.
- **Workspace alignment** — average Jaccard per workspace, signalled `WELL ALIGNED` or `LOW ALIGNMENT`.
- **`BOUNDARY_DRIFT`** — any community scoring below 0.3 against its best workspace: its members are not where the config says they are.
- **Split suggestions** — a community exceeding a quarter of the graph is partitioned further, and the sub-clusters are proposed as workspace names.

> Read the alignment score in context. A single-workspace project whose `scope` covers the whole repository will always score low, because every cluster is a small fraction of one large declared set. Low alignment is a signal to investigate, not a defect by itself.

## 5. Wiki Export

```bash
node skills/magicspec/scripts/executor.js export-wiki
```

Generates `.magicspec/.graph/wiki/` — an article per document of a set with an index, listing the references each unit makes and receives. Agents navigating the wiki find the structure at a fraction of the token cost of reading the documents.

The wiki is a derivative artifact: any change of a document invalidates it. Re-export after writing to `.magicspec/`. An audit reports `WIKI_STALE` when the index is older than its sources. Each export also refreshes the artifact index of section 6 as its last step.

## 6. Artifact Index

The graph answers questions about structure. Questions about content — *which component already defines the retry rule*, *has a decision about the lock been recorded* — are answered by searching the text, and the text is large. `memory-query` searches it for you: it finds the sections of your documents, rules, plan, tasks and decisions that bear on a question, ranked, each with its file, its heading, the lines it occupies and what reading it costs.

```bash
node skills/magicspec/scripts/executor.js memory-query "retry rule"
node skills/magicspec/scripts/executor.js memory-query "check-prerequisites" --kind=spec,rules --k=5
node skills/magicspec/scripts/executor.js memory-query "check-prerequisites" --offset=10   # the next page
node skills/magicspec/scripts/executor.js memory-query "retry rule" --history --json
node skills/magicspec/scripts/executor.js memory-index              # build or refresh the index
node skills/magicspec/scripts/executor.js memory-index --rebuild    # delete it and build from nothing
```

```plaintext
modes: lexical · 1-10 of 79 in force, 220 more in history — next: --offset=10 (--k up to 50), --history for history
 1. 12.4  .magicspec/ws/spec/retry.md:12-24 › ## retry.2   (spec, ~220 tokens)
      … a failed call is retried three times with a pause …
```

When every match fits, the first line is only `modes: lexical`. When the list is cut, the first line says how many sections matched in force, how many more matched in history, and the `--offset` that returns the next page (`--k` stays at 50 or less, so a long list is read in pages). Treat a cut list as incomplete: take the next page, or narrow the query with a more specific name, `--kind` or `--workspace`, before you rely on the set.

| Option | Effect |
| --- | --- |
| `--kind=spec,rules` | Keep only these kinds: `spec`, `rules`, `plan`, `tasks`, `state`, and the history kinds `history`, `retrospective`, `changelog` |
| `--k=10` | Most results to print, 1 to 50 |
| `--offset=0` | Results to skip, for the next page of a cut list; the first line names the next offset |
| `--history` | Include history tables, retrospectives and changelogs, which are left out otherwise |
| `--json` | The same results as data |
| `--workspace={name}` | Only that workspace's sections |

How to read it:

- **A result is a citation, never an answer.** It names the section, the lines of the file it occupies, its kind, a score, a size estimate and a snippet. Read the cited lines, not the file, before relying on it: the index finds, the text decides. The size is the section's characters over four, to two significant figures: what reading that section costs, not a saving.
- **It reads the state folder only** — the Markdown of `.magicspec/` — not your product's code, and not what the engine derives from it (the graph folder, the caches, the generated context).
- **It is always current.** A file whose content changed is re-indexed before a query answers, so no result comes from a stale section; unchanged files are not read again. `export-wiki` refreshes the index after the wiki, so one refresh keeps graph, wiki and index current.
- **It is disposable.** The index lives in `.magicspec/.cache/` (`memory.sqlite`, or `memory.json` where the runtime has no SQLite module) and is rebuilt from your files at any time; `clean-cache` removes it and nothing is lost.
- **It is never in the way.** If the index cannot be built or opened, the command still exits 0, records a warning for the next `finalize` digest and prints one line telling you to search the text directly.

### Semantic search (optional)

Out of the box the ranking is lexical: it works on every installation and sends nothing anywhere. To add search by meaning, configure an embeddings provider in `.magicspec/settings.json` (the setting `memory.embeddings`):

```json
{
  "memory": {
    "embeddings": {
      "url": "https://example.com/v1/embeddings",
      "model": "your-model",
      "dimensions": 768,
      "apiKeyEnv": "EMBEDDINGS_API_KEY"
    }
  }
}
```

The provider must answer the widely implemented request: a JSON body with `model` and `input` (a list of texts), returning `{"data": [{"embedding": [...]}]}`. `apiKeyEnv` is optional and names an environment variable that holds a bearer key; the key itself is never written to a project file.

**Sharing it with a team.** The setting lives in `settings.json`, which goes into version control, so every developer who clones the project receives it; the key does not travel. Each developer sets the variable on their own machine. A machine where the variable is unset or empty sends nothing and ranks lexically, with one warning that names the variable, so a teammate without a key is never in the way and never uploads anything. Each developer builds their own index from the same files; nothing but the files and the setting is shared.

**What is sent, and when.** Nothing leaves the machine until you configure this. `memory-index` sends, for each section that has no vector yet, its heading path and its text (cut at 6000 characters), in requests of 32 sections, and prints one line with the host and the number of sections sent; a section is sent again only when its text changes, and every section is sent again when you change the model, its dimensions or the provider address (vectors from another address are never ranked against the current ones). A query sends its own text, once. Results then combine the lexical and the vector ranking, and the first line reads `modes: lexical + vector`; a cut list counts the pool as the lexical matches plus the sections that match by meaning only. If the provider fails, the lexical results are returned as before and a warning is recorded.

## 7. Visualization

Generated only on an explicit visualization trigger — never automatically.

```bash
node skills/magicspec/scripts/executor.js build-spec-graph --html
```

Output: `.magicspec/.graph/graph.html`, one page with the graph in it. Open it in a browser with a connection: the library that draws the graph is loaded from `unpkg.com`, and without it the page says so.

- **What you see**: colour and shape tell the type of a node (a workspace, a unit, a file), the size tells how many links it has, and the legend names them. Communities are in the wiki and in `communities` of the analysis, not on the page.
- **Finding a node**: type in the search field. The page says how many nodes match, lists the nearest first (the first 50) and dims the rest of the graph. Pressing one in the list goes to it and opens its links in the inspector; a click on a node does the same. In a graph of several hundred nodes the search is the way in, because the names overlap in the overview.
- **Keys**: `Tab` reaches the search, the list and the graph; the arrows move the graph and `=` and `-` scale it while it has the focus.
- **Reduced motion**: where your system asks for less motion, the graph settles once and stays still.

## 8. Advisory Signal

| Signal | Condition |
| --- | --- |
| 🟢 | Every community at a Jaccard score of 0.5 or more |
| 🟡 | A community at 0.3 to 0.5 |
| 🔴 | A community below 0.3, or an oversized community with a split suggestion |

## 9. Relationship to Other Workflows

| Workflow | Relationship |
| --- | --- |
| **Analyze** (`analyze.md`) | Consumer — ventilation runs the graph as one of its audit steps |
| **Spec** (`spec.md`) | Handoff — a god node that carries too much is spec work |
| **Rule** (`rule.md`) | Handoff — boundary drift and split suggestions are configuration or convention work |

## Sync Note

Synchronized with engine workflows on 2026-12-10 (v4.1.31).
