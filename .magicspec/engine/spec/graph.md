# graph — The specification graph

Depends on: kernel, diagnostics, doc_set, memory_index, audit

## Purpose

Turns the document sets of the state folder into a graph — workspaces, the files of their scopes, their units and the references between them — and derives from it the hotspots, an agent-readable wiki, the natural clusters of the code, the change between two snapshots, and answers to queries.

## Requirements

### graph.1 — Build

`build-spec-graph` builds the graph of every registered workspace; a folder the registry does not register contributes no unit. It prints the size of the graph, its units, the most connected nodes and, for each workspace with a map, its coverage: the share of the files of its scope that a map row holds, counted as audit.2 counts them. `--json --out` writes the whole graph, the files no row holds among it, to a file and prints one line.

- Accept: a file of the scope of a workspace that no map row holds is listed in its coverage and counted against it; `--json --out` prints one line naming the file
- Rev: 3 — C34

### graph.2 — The graph of a document set

The graph holds a node per unit of each set, contained by its workspace, an edge for each reference the checker resolves, and the files and folders of each workspace's scope as nodes of their own.

- Accept: the graph of a fixture set holds a node per component and an edge per dependency
- Rev: 2 — C27

### graph.3 — The wiki

`export-wiki` writes an index, a page per workspace and a page per document of a set under the state folder's graph area, and then refreshes the index of `memory_index`; a failure is a finding and leaves the earlier wiki in place.

- Accept: after `export-wiki` the wiki index links every workspace page
- Rev: 2 — C27

### graph.4 — Clusters of the code

`detect-communities` builds a dependency graph from the references between source files that the import statements of the languages it recognises make, and from the links between documents, groups it by label propagation, scores each group against the declared workspace scopes, flags a group misaligned with its workspace and suggests a split for one larger than a quarter of the graph; ignored files are not read.

- Accept: an ignored folder of a fixture contributes no member to any group

### graph.5 — Comparing snapshots and serving queries

`diff-spec-graph` compares two saved graphs and reports the nodes and edges added and removed and the change of hotspots; `serve-spec-graph` answers graph queries from an agent over the Model Context Protocol: JSON-RPC 2.0 messages, one per line, on its standard input and output.

- Accept: two snapshots differing by one unit report that node as added
- Rev: 2 — C27

### graph.6 — Rebuildable caches

`clean-cache` removes what the engine can rebuild under the state folder — the extraction cache, the query snapshot, the interactive page, the wiki, the finalization state, the index, the packs — and never a recorded finding, a feedback note or a saved snapshot; it follows no link and asks nothing.

- Accept: after `clean-cache` the diagnostics sink and the feedback notes are unchanged and the extraction cache is gone
- Rev: 2 — C32

