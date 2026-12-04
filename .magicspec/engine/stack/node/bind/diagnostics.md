# diagnostics — binding for node

## Interface

`skills/magicspec/scripts/lib/diagnostics.js` and `skills/magicspec/scripts/record-diagnostic.js`; `skills/magicspec/scripts/feedback.js` with `lib/feedback.js`, `lib/feedback-draft.js` and `lib/feedback-submit.js`.

## Units

### diagnostics.b1 — The sink and the digest

`lib/diagnostics.js` appends one JSON line per finding — `ts`, `severity` (`error`, `warning` or `fix`), `source`, `code`, `message`, optional `locus` and `remedy` — to `.magicspec/.cache/diagnostics.jsonl`; a malformed finding is dropped with one warning on stderr and a write error is swallowed. `MAX_SINK_ENTRIES` is 200: the 201st finding becomes one suppression marker. `drain` reads and empties the sink, `formatDigest` renders it. `record-diagnostic.js` is the agent's entry: it maps its options to one finding and exits 0 whatever happens.

- Defines: SEVERITIES, MAX_SINK_ENTRIES, drain, formatDigest
- Visibility: interface
- Realizes: diagnostics.1, diagnostics.2, diagnostics.3, diagnostics.4
- Accept: `biome check` of the two files reports nothing

### diagnostics.b2 — Feedback notes, drafts and submission

`feedback.js` dispatches the actions `note`, `list`, `draft`, `submit`, `keep` and `discard` and always exits 0. `lib/feedback.js` keeps the notes in `.magicspec/.cache/feedback.json` (`addNote`, `pendingBlock` for the finalization report), each with its origin `from` — `agent` by default, `person` when the person asked for the report (`--from`); `lib/feedback-draft.js` builds a report in the engine's bug-report format with project names scrubbed and a fingerprint, and records that a draft was shown in full; `lib/feedback-submit.js` publishes a shown draft with `gh issue create` at the repository the skill folder's manifest names, after a `gh issue list` search for the fingerprint, reporting only the outcome `gh` confirmed; the channel setting `draft` publishes nothing.

- Defines: addNote, pendingBlock
- Visibility: interface
- Realizes: diagnostics.5, diagnostics.6, diagnostics.8
- Accept: `biome check` of the four files reports nothing
- Rev: 2 — C13
