# diagnostics — binding for node

## Interface

`skills/magicspec/scripts/lib/diagnostics.js` and `skills/magicspec/scripts/record-diagnostic.js`; `skills/magicspec/scripts/feedback.js` with `lib/feedback.js`, `lib/feedback-draft.js` and `lib/feedback-submit.js`.

## Units

### diagnostics.b1 — The sink and the digest

`lib/diagnostics.js` appends one JSON line per finding — `ts`, `severity` (`error`, `warning` or `fix`), `source`, `code`, `message`, optional `locus` and `remedy` — to `.magicspec/.cache/diagnostics.jsonl`; a malformed finding — a code that is not capital letters, digits and underscores (`CODE_RE`) — is dropped with one warning on stderr, a message over `MESSAGE_MAX_CHARS` (500) is cut (`cutMessage`) and a write error is swallowed. `MAX_SINK_ENTRIES` is 200: the 201st finding becomes one suppression marker. `drain` reads and empties the sink, `formatDigest` renders it. `record-diagnostic.js` is the agent's entry: it maps its options to one finding and exits 0 whatever happens.

- Defines: SEVERITIES, MAX_SINK_ENTRIES, drain, formatDigest
- Visibility: interface
- Realizes: diagnostics.1, diagnostics.2, diagnostics.3, diagnostics.4
- Accept: `biome check` of the two files reports nothing
- Rev: 2 — C18

### diagnostics.b2 — Feedback notes, drafts and submission

`feedback.js` dispatches the actions `note`, `list`, `draft`, `submit`, `keep` and `discard` and always exits 0. `lib/feedback.js` keeps the notes in `.magicspec/.cache/feedback.json` (`addNote`, `pendingBlock` for the finalization report), each with its origin `from` — `agent` by default, `person` when the person asked for the report (`--from`); `lib/feedback-draft.js` builds a report in the engine's bug-report format with project names scrubbed and a fingerprint (`scrubText`: a path begins where `PATH_START` matches and ends where `pathEnd` says, at the closing quote or bracket around it or after the words `unquotedEnd` adds within `PATH_REACH`, cut by `beforeCredential` before a word the redactions of `MARKED_BY_WORD` match; the spaces inside a redacted name never end it; a name is matched with `NAME_LETTER` boundaries; a secret told by its name is matched by `ASSIGNMENT`), and records that a draft was shown in full; `lib/feedback-submit.js` publishes a shown draft with `gh issue create` at the repository the skill folder's manifest names, after a `gh issue list` search for the fingerprint, reporting only the outcome `gh` confirmed; the channel setting `draft` publishes nothing. The draft it writes is also the report shown in the chat as the issue it would become (`feedback draft`), which is how the engine realizes the report in the chat. The store also holds `answered`, at most 50 entries of `{ fingerprint, kind, code, summary, answer, answeredAt }`, the oldest dropped first: submitting, keeping or discarding a draft, and discarding a note outside the engine's own repository, adds one for each matter whose notes have a code; `addNote` with the origin `agent` refuses a note that has a code and whose fingerprint is there, `feedback list` prints the entries under their own heading, and a store without the key is read as one with none. `loadStore` renames a store that does not parse to `feedback.json.corrupt-{time}`, the time written as `backupCorrupted` of `lib/project-version.js` writes it, through `patiently` and says so after the rename, with that name; a rename that fails to the last is thrown with both reasons, so no caller goes on with an empty store.

- Defines: addNote, pendingBlock
- Visibility: interface
- Realizes: diagnostics.5, diagnostics.6, diagnostics.7, diagnostics.8, diagnostics.9
- Accept: `biome check` of the four files reports nothing; the diagnostics harness case of the draft passes, and so does that of two damaged stores, those of the paths that hold spaces and of the marked-up credentials
- Rev: 8 — C198
