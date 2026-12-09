# graph — binding for node

## Interface

The subcommands `build-spec-graph.js`, `export-wiki.js`, `detect-communities.js`, `diff-spec-graph.js`, `serve-spec-graph.js` and `clean-cache.js` under `skills/magicspec/scripts/`, with `graph-cache.js` and `lib/doc-set-graph.js`, `lib/doc-set-wiki.js`, `lib/wiki-text.js` and `lib/graph-nodes.js`. Everything it writes lives under `.magicspec/graph/` and `.magicspec/.cache/`.

## Units

### graph.b1 — The graph and its cache

`build-spec-graph.js` builds nodes and edges from the registries, each specification's Canonical References (the kernel's shared reader), parent and rule references, and prints the god nodes, uncovered files and missing parent links; `--json --out` writes `.magicspec/graph/query.json` and prints one line. `graph-cache.js` keys each extraction by the SHA-256 of the body with its frontmatter stripped (`stripFrontmatter`) and the extractor version, and prunes what a build did not touch (`pruneUnused`). On a document set `lib/doc-set-graph.js` (`docSetGraph`) builds the graph from components, units, milestones and tasks.

- Defines: fileHash, loadCached, saveCached, pruneUnused, stripFrontmatter, docSetGraph
- Visibility: interface
- Realizes: graph.1, graph.2
- Accept: `biome check` of the three files reports nothing

### graph.b2 — The wiki

`export-wiki.js` writes `.magicspec/.graph/wiki/index.md`, one page per workspace and one per specification (on a document set one per document, `lib/doc-set-wiki.js`), with the link helpers of `lib/wiki-text.js` (`slugify`, `joinMarkdown`), then refreshes the memory index; a failure is a finding and leaves the earlier wiki.

- Defines: slugify, joinMarkdown
- Visibility: internal
- Realizes: graph.3
- Accept: `biome check` of the three files reports nothing
- Rev: 2 — C16

### graph.b3 — Clusters, snapshots and queries

`detect-communities.js` reads the import and require statements of the languages it recognises and the Markdown links between documents, groups the graph by label propagation (`--max-iter`, default 50), scores each group by Jaccard against the workspace scopes and suggests a split for one over a quarter of the nodes. `diff-spec-graph.js` compares two saved snapshots. `serve-spec-graph.js` answers MCP requests, JSON-RPC 2.0 one message per line on stdin and stdout, using `topNodesByDegree` of `lib/graph-nodes.js`.

- Defines: topNodesByDegree
- Visibility: interface
- Realizes: graph.4, graph.5
- Accept: `biome check` of the four files reports nothing

### graph.b4 — Rebuildable caches

`clean-cache.js` deletes the entries `rebuildableCaches` lists — the extraction cache, `.graph/query.json`, `.graph/graph.html`, the wiki under `.graph/`, `finalize-state.json`, the memory index and the packs — never `diagnostics.jsonl`, `feedback.json`, a saved snapshot or a migration backup (`findBackups` names those), following no link.

- Defines: rebuildableCaches, findBackups
- Visibility: interface
- Realizes: graph.6
- Accept: `biome check skills/magicspec/scripts/clean-cache.js` reports nothing
- Rev: 2 — C16
