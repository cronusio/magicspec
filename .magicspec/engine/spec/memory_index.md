# memory_index — The local index of the project's records

Depends on: kernel, diagnostics

## Purpose

Finds the sections of the project's records that bear on a question, ranked and cited, so an agent reads those sections instead of whole files. The index is derived and local; it sends nothing anywhere unless the person configures a semantic ranking.

## Requirements

### memory_index.1 — One row per section

`memory-index` keeps one row per section of the state folder's records with its file, heading path and kind; only files whose fingerprint changed are read again, so a run with nothing changed reads no file's text, and `--rebuild` builds from nothing. The index is a rebuildable cache.

- Accept: a second run with no file changed reads no file, and after one file changes only its sections are replaced

### memory_index.2 — Ranked, cited answers

`memory-query` brings the index up to date first, then lists the matching sections ranked, each with its file, heading path, line range and the cost of reading it; it never composes an answer. History kinds — archives, history tables, retrospectives, changelogs — are left out unless asked for.

- Accept: a query that matches one live section and one archived one lists only the live one, and with the history option both

### memory_index.3 — A cut list says so

When more sections match than are shown, the first line counts what matched in force and in history and names the next page, and a query narrowed by kind returns only that kind.

- Accept: a query with more matches than the page size prints the total and the offset of the next page

### memory_index.4 — An optional semantic ranking

When the person configures an embedding service — its address, model and dimension, and the name of a variable holding its key — sections with no vector are sent to it and the lexical and vector rankings are combined by reciprocal rank fusion; without a configuration, or with the key's variable unset, nothing leaves the machine and the ranking is lexical (P26).

- Accept: with no configuration no network request is made; with a configuration and the key variable unset the query ranks lexically and says why

### memory_index.5 — Failure falls back, never fails

When the store of the index is unavailable — it cannot be opened, is locked by another process, is damaged or lacks the search capability — a fallback that needs no store reads the files and answers the same query with the same lexical ranking; any failure of the index is a finding, and the line printed tells the reader to search the text instead. Two runs never write the index at the same time.

- Accept: with the store made unavailable the query still lists matching sections and exits 0
