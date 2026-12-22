# graph — binding for node

## Interface

The subcommands `build-spec-graph.js`, `export-wiki.js`, `detect-communities.js`, `diff-spec-graph.js`, `serve-spec-graph.js` and `clean-cache.js` under `skills/magicspec/scripts/`, with `lib/doc-set-graph.js`, `lib/doc-set-wiki.js`, `lib/wiki-text.js` and `lib/graph-nodes.js`. Everything it writes lives under `.magicspec/graph/` and `.magicspec/.cache/`.

## Units

### graph.b1 — The graph

`build-spec-graph.js` adds a node per registered workspace and per file or folder of its scope, then, through `lib/doc-set-graph.js` (`docSetGraph`), a node per unit of each document set with a `references` edge per reference the checker resolves; it prints the size of the graph, the count of its nodes by type, the god nodes and, through `compareMap` and `projectFiles` of `lib/doc-set-coverage.js`, the coverage of each workspace with a map. `--json --out` writes `.magicspec/.graph/query.json` and prints one line.

- Defines: docSetGraph
- Visibility: interface
- Realizes: graph.1, graph.2
- Accept: `biome check` of the two files reports nothing
- Rev: 3 — C34

### graph.b2 — The wiki

`export-wiki.js` writes `.magicspec/.graph/wiki/index.md`, one page per workspace and one per document of a set (`lib/doc-set-wiki.js`), with the link helpers of `lib/wiki-text.js` (`slugify`, `joinMarkdown`), then refreshes the memory index; a failure is a finding and leaves the earlier wiki.

- Defines: slugify, joinMarkdown
- Visibility: internal
- Realizes: graph.3
- Accept: `biome check` of the three files reports nothing
- Rev: 3 — C27

### graph.b3 — Clusters, snapshots and queries

`detect-communities.js` reads the import and require statements of the languages it recognises and the Markdown links between documents, groups the graph by label propagation (`--max-iter`, default 50), scores each group by Jaccard against the workspace scopes and suggests a split for one over a quarter of the nodes. `diff-spec-graph.js` compares the nodes, edges and god nodes of two saved snapshots. `serve-spec-graph.js` answers MCP requests, JSON-RPC 2.0 one message per line on stdin and stdout, using `topNodesByDegree` of `lib/graph-nodes.js`.

- Defines: topNodesByDegree
- Visibility: interface
- Realizes: graph.4, graph.5
- Accept: `biome check` of the four files reports nothing
- Rev: 2 — C27

### graph.b4 — Rebuildable caches

`clean-cache.js` deletes the entries `rebuildableCaches` lists — the extraction cache, `.graph/query.json`, `.graph/graph.html`, the wiki under `.graph/`, `finalize-state.json`, the memory index and the packs — never `diagnostics.jsonl`, `feedback.json` or a saved snapshot, following no link.

- Defines: rebuildableCaches
- Visibility: interface
- Realizes: graph.6
- Accept: `biome check skills/magicspec/scripts/clean-cache.js` reports nothing
- Rev: 3 — C32

### graph.b5 — The page

`toHTML` of `build-spec-graph.js` writes `.magicspec/.graph/graph.html` for `--html`. The data stand in the page as JSON escaped for a script; vis-network draws them, loaded from unpkg.com at `VIS_NETWORK_VERSION` with `VIS_NETWORK_INTEGRITY`. A node carries its own colour and no `group`, since the library lays the colours of a group over it at each update. A search runs 150 ms after the last key and makes one `update` of the edges and one of the nodes, each with every item, because each call redraws the graph; an edge that touches no match is `hidden`. The library's keys are bound to its own frame (`bindToWindow: false`), which has a role, a name and a focus outline. Names have a stroke in the colour of the page. With `prefers-reduced-motion` the physics stop once the layout is done.

- Defines: —
- Visibility: internal
- Realizes: graph.7
- Accept: the cases of graph.7 run the script of a built page against a stand-in of the library and count its updates; `biome check skills/magicspec/scripts/build-spec-graph.js` reports nothing
- Rev: 1 — C125
