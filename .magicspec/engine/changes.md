# Changes

## C1 — A bare goal on a finished set follows the chain of remaining work

- Source: a request: `/magicspec goal` ended on one line that nothing was pending while a chain of commands was still known (a manifest order, a registry counter, scenarios to rewrite and run); the goal should follow the chain or ask at which stage to end
- Kind: revision
- Status: built
- Affects: workflows.7
- Changes: workflows.7 — a bare `goal` with every milestone done and work left in the chain asks one stage question and runs the chain to the chosen stage; with the chain empty it keeps its one line
- Built by: M8
- Evidence: workflows.7 — its sentence on `goal` names the stated goal, a phase, a range, the plan and a task count, and the Accept sentence says nothing of a set whose milestones are all done
- Why: a mode meant to work without pausing must not end on a line while it knows the next commands

## C2 — The manifest is ordered by the byte order of its paths

- Source: the decision D3 and the cross-stack review of the move to 4.0
- Kind: revision
- Status: built
- Affects: maintenance.1, maintenance.b2
- Changes: maintenance.1 — the paths of the manifest are in the byte order of their UTF-8 form; maintenance.b2 — `scripts/generate-checksums.js` compares the two paths as byte strings in place of `localeCompare`
- Built by: M9
- Evidence: maintenance.1 — it states the byte order; `scripts/generate-checksums.js` still sorts with `localeCompare`
- Why: one order that every stack reproduces without a locale

## C3 — The row of a document set in the global registry holds its component count

- Source: `/magicspec sync` left the row of the `engine` workspace at the count of its 3.x specifications after the move to the document set
- Kind: fix
- Status: built
- Affects: sync.1, sync.b2
- Changes: sync.1 — the row of a document set holds the number of its component files and `sync` keeps it current; sync.b2 — `lib/sync-registry.js` counts the files under `spec/` in place of leaving the cell
- Built by: M10
- Evidence: sync.1 — it states a registry count kept current and is silent about a document set, whose row `lib/sync-registry.js` leaves as it stood
- Why: a derived number with an owner must not be edited by hand
