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

### graph.7 — The page of the graph

On request `build-spec-graph` writes one page that a browser opens: the graph, a legend, a summary, a search and an inspector that shows a node with all it is joined to. The colour and the shape of a node say its type, as the legend shows them, and stay so whatever is searched.

A search says how many nodes match or that none does, lists the first fifty, the nearest first, and sets the other nodes and the edges between them back; a match opened from the list is brought to the middle and shown in the inspector, so every node can be reached without a pointer. A thousand nodes are searched within a second of the last key. Keys typed into a field act on the field alone, and the graph takes keys only while it has the focus. Text has a contrast of 4.5, and a part of the interface or a line of the graph 3; a name stays readable where it lies over another node. For a person who asked for less motion the graph is laid out and then still.

The page holds the data and loads the library that draws them from a public address, one release of it held by its hash. Without the library the page says so and still shows the summary.

- Accept: on the page of a graph of a thousand nodes the last key of a word is answered within a second, and after the search is emptied each node has the colour of its type; the search of a word no node holds says that none matches; a node is found, opened and read with the keyboard alone; `-` typed into the field leaves the graph as it was; the contrast check passes for each colour of the page; with reduced motion two pictures taken a second apart after the layout are equal
- Rev: 1 — C125
