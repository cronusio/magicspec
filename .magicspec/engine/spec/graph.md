# graph — The specification graph

Depends on: kernel, diagnostics, doc_set, memory_index

## Purpose

Turns the records of the state folder into a graph — specifications, the files they cover, workspaces, conventions — and derives from it the hotspots, the uncovered files, an agent-readable wiki, the natural clusters of the code, the change between two snapshots, and answers to queries.

## Requirements

### graph.1 — Build with a cache

`build-spec-graph` extracts each specification's references, parent and conventions, keyed by a fingerprint of its body so that a change of its version, date or status alone keeps the cache; the version of the extraction is part of every key, so a changed reader retires old entries. It prints the most connected nodes, the uncovered files and the specifications missing their parent link; `--json --out` writes the whole graph to a file and prints one line.

- Accept: a second build with one specification's status changed reuses its cached extraction; `--json --out` prints one line naming the file

### graph.2 — The graph of a document set

On a document set the graph is built from its components, units, milestones and tasks instead of the registry.

- Accept: the graph of a fixture set holds a node per component and an edge per dependency

### graph.3 — The wiki

`export-wiki` writes an index, a page per workspace and a page per specification under the state folder's graph area, through the extraction cache, and then refreshes the index of `memory_index`; a failure is a finding and leaves the earlier wiki in place.

- Accept: after `export-wiki` the wiki index links every workspace page

### graph.4 — Clusters of the code

`detect-communities` builds a dependency graph from the references between source files that the import statements of the languages it recognises make, and from the links between documents, groups it by label propagation, scores each group against the declared workspace scopes, flags a group misaligned with its workspace and suggests a split for one larger than a quarter of the graph; ignored files are not read.

- Accept: an ignored folder of a fixture contributes no member to any group

### graph.5 — Comparing snapshots and serving queries

`diff-spec-graph` compares two saved graphs and reports the nodes and edges added and removed, the coverage shift and the change of hotspots; `serve-spec-graph` answers graph queries from an agent over the Model Context Protocol: JSON-RPC 2.0 messages, one per line, on its standard input and output.

- Accept: two snapshots differing by one specification report that node as added

### graph.6 — Rebuildable caches

`clean-cache` removes what the engine can rebuild under the state folder — the extraction cache, the query snapshot, the interactive page, the wiki, the finalization state, the index, the packs — and never a recorded finding, a feedback note, a saved snapshot or a migration backup; it follows no link and asks nothing.

- Accept: after `clean-cache` the diagnostics sink and the feedback notes are unchanged and the extraction cache is gone
