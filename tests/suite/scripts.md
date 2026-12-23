# Workflow Test Suite — scripts

Cases of the area `scripts` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T80 — Engine Integrity Mandatory HALT

- **Workflow:** `check-prerequisites.js` with the workflows that run it (`rule.md`, `simulate.md`, `analyze.md`, `goal.md`, the chore lane of `run.md`)
- **Synthetic State:**
  - `skills/magicspec/workflows/spec.md` is modified manually (hash mismatch).
- **Action:** `/magicspec rule "…"`.
- **Expected:**
  - [ ] `ok: false` in the JSON output.
  - [ ] `warnings` contain a warning of type `ENGINE_INTEGRITY` naming the file.
  - [ ] The workflow applies the Scope Filter and, in scope, HALTs before it writes.
- **Guards tested:** Engine Integrity Mandatory HALT (C1).

### T282 — A Release Whose Security Policy Does Not Support Its Line Is Blocked

- **Workflow:** `scripts/release.js` and the release workflow (`check-security-policy.js`)
- **Synthetic State (Test A):** the version being released is `3.1.0`; `SECURITY.md` lists `3.0.x` as supported and no `3.1.x` row.
- **Action A:** the maintainer runs `node scripts/release.js`, then `node scripts/release.js --yes`.
- **Expected A:**
  - [ ] The plan names the blocker: the security policy does not match this release, the 3.1 line is not listed, and `3.0.x` is listed as supported although only the latest minor line is.
  - [ ] `--yes` refuses; nothing is committed, tagged or pushed.
- **Synthetic State (Test B — control):** the table lists `3.1.x` as supported and every earlier line as not supported.
- **Expected B:**
  - [ ] The plan is clean of this blocker, and the release workflow runs the same check before it builds the archive.
- **Guards tested:** HF-7: the supported-versions table is checked against the version at release.
- **Regression for:** none yet — new with the community health files.

### T290 — The Handoff Line Names the Reasoning Demand of the Next Command, Read From the Router

- **Workflow:** `finalize.js` (handoff line) with the router `SKILL.md` (Demand column)
- **Synthetic State:** four finished stages in turn — `spec` (next: `plan`), `plan` (next: `task`), `task` (next: `run`), `run` with a drift signal (next: `plan`).
- **Action:** each stage runs the Finalization Protocol.
- **Expected:**
  - [ ] The lines read `Next: /magicspec plan engine — deep reasoning`, `Next: /magicspec task engine — standard reasoning`, `Next: /magicspec run engine — standard reasoning` and `Next: /magicspec plan engine — deep reasoning`: the demand is the row of the next command, not of the stage that just ended.
  - [ ] The line is printed once, by the script, after the summary and before the Completion Checklist; the agent does not restate it.
  - [ ] The demand is advice: the line is not a condition and the next stage runs on any model.
- **Control:** the router table changes the demand of `task` to `light`: the line follows the table with no edit to `finalize.js`.
- **Guards tested:** PS-4 demand declared once; PS-7 one line; derived-not-copied (one parser of the router).
- **Regression for:** none yet — new with the four stages.

### T312 — A Submission Finds a Duplicate and Creates Nothing; an Unshown Draft Is Refused

- **Workflow:** `scripts/lib/feedback-submit.js` through `feedback submit`
- **Synthetic State:** a draft was shown in full; an open issue already carries its fingerprint. A second draft was created but never shown.
- **Action:** `feedback submit d1` and `feedback submit d2`, with the person's yes to the first only.
- **Expected:**
  - [ ] The first reports `duplicate found` with the issue's address and creates nothing; the draft stays; `--new` would file another.
  - [ ] The second is refused, naming `feedback draft d2` as the step that shows it.
  - [ ] No argument names a repository, a host or a label; the destination is the one the skill folder states.
  - [ ] A creation the tracker confirms reports `created` with the address and removes the draft and its notes; an answer without an address reports `unknown`, never `created`.
- **Control:** no tracker client is installed: `not created`, with the recovery step `feedback keep {id}`; the draft stays.
- **Guards tested:** EF-2 submission is separate, explicit and bound to a shown draft; EF-3; EF-8; §5.3 outcomes.
- **Regression for:** none yet — new with the feedback channel.

### T314 — In the Engine's Repository the Notes Are Fix Candidates and Nothing Is Offered

- **Workflow:** `finalize.js` (pending notes) in the engine's repository
- **Synthetic State:** the maintenance tooling is present; two notes are pending; the plan has an open task.
- **Action:** a workflow ends with `finalize`.
- **Expected:**
  - [ ] The output has `### Feedback notes — fix candidates`, listing both and saying nothing is drafted or offered for submission; no note is marked offered.
  - [ ] The next step is `/magicspec fix {workspace}` with the number of notes, and the handoff line names its demand.
  - [ ] When the plan state says `Run /magicspec plan …` (a stale plan, a pending directive), that step keeps its place.
- **Control:** an installation without the maintenance tooling: the notes are offered once and the next step is the plan state.
- **Guards tested:** EF-12 work queue; EF-10; EF-11.
- **Regression for:** none yet — new with the feedback channel.

### T338 — A Changed File Is Re-indexed Before the Answer

- **Workflow:** `scripts/memory-query.js`, `scripts/memory-index.js` and `scripts/export-wiki.js`
- **Synthetic State:** a built index; afterwards a specification gains the word `zebra`, a new specification is added and another is deleted.
- **Action:** `memory-query "zebra"` with no `memory-index` run before it; then another edit followed by `export-wiki`, then `memory-index`.
- **Expected:**
  - [ ] The query answers from the edited text and the new specification, and no result comes from the deleted one.
  - [ ] After the edit and `export-wiki`, `memory-index` reports `0 indexed`: the export left the index current.
  - [ ] A run with nothing changed reads no file's text (`0 indexed`, every file `unchanged`).
- **Control:** `export-wiki --out {folder}` and `export-wiki --from-file {graph.json}` leave the index as it was.
- **Guards tested:** AM-5; AM-1 (the index is rebuilt from the files).
- **Regression for:** none yet — new with the artifact index.

### T339 — History Stays Out of the Results Unless Asked For

- **Workflow:** `scripts/memory-query.js` (`--history`, `--kind`)
- **Synthetic State:** a word that occurs only in a history table, a changelog entry and a retrospective; a second word that occurs in a milestone of the plan and in the changelog.
- **Action:** `memory-query` for each word with no option, with `--history`, and with `--kind=changelog`.
- **Expected:**
  - [ ] With no option the first word returns nothing and the second returns only the milestone.
  - [ ] With `--history` the history, changelog and retrospective sections are returned, each labelled with its kind.
  - [ ] `--kind=changelog` returns the changelog section without `--history`: a named kind is what was asked for.
- **Control:** the comparison set of a review (T336) never contains a history section.
- **Guards tested:** AM-6.
- **Regression for:** none yet — new with the artifact index.

### T340 — With No Provider Nothing Leaves the Machine, and the Query Says It Ran Lexically

- **Workflow:** `scripts/memory-index.js`, `scripts/memory-query.js` and `lib/memory-embed.js`
- **Synthetic State:** a project with no `memory.embeddings` in `workspace.json`; then the same project with a provider configured and a key named by `apiKeyEnv`.
- **Action:** `memory-index` and `memory-query "retry rule"` in each state.
- **Expected:**
  - [ ] With no provider, no network call is made, `memory-index` prints no `Sent` line and the first line of the query is `modes: lexical`.
  - [ ] With a provider, `memory-index` sends the sections that have no vector yet and prints exactly one line with the host and the count; a second run sends nothing; the query's first line is `modes: lexical + vector`.
  - [ ] When the provider answers an error, the query returns the lexical results as before, a warning `MEMORY_EMBEDDINGS_FAILED` is recorded and the index is not reported unavailable.
- **Control:** changing the model or the dimensions sends every section again; the key never appears in a project file or in any output.
- **Guards tested:** AM-4; AM-7; AM-8.
- **Regression for:** none yet — new with the artifact index.

### T341 — An Index That Cannot Be Built Leaves the Workflow on Text Search with One Diagnostic

- **Workflow:** `scripts/memory-index.js`, `scripts/memory-query.js` and `scripts/export-wiki.js` with `finalize.js`
- **Synthetic State:** both index files are folders, so neither backend can open its file; a separate case with the indexer crashing when `export-wiki` runs it.
- **Action:** `memory-query "retry"` during a review, `memory-index`, then `finalize`; `export-wiki` with the crashing indexer.
- **Expected:**
  - [ ] Both commands exit 0, print one line saying the index is unavailable and telling the reader to search the text directly, and record the warning `MEMORY_INDEX_UNAVAILABLE`; the review goes on by text search.
  - [ ] The finalize digest shows the finding once, with its remedy; the workflow it follows is not marked failed.
  - [ ] With the crashing indexer `export-wiki` leaves the wiki written, exits 0 and prints `[Index-Refresh]` with the same advice.
- **Control:** once the folders are removed, the next run builds the index and the finding is not recorded again.
- **Guards tested:** AM-8; AM-1.
- **Regression for:** none yet — new with the artifact index.

### T345 — A Recorded Goal Survives Sync

- **Workflow:** `scripts/lib/sync-state.js` with `scripts/lib/doc-set-sync.js`
- **Synthetic State:** a recorded goal with criteria in `memory/goal.md`, and a stale `Next` line in `memory/state.md` beside hand-written `Open` and `Done` lines.
- **Action:** `/magicspec sync state`.
- **Expected:**
  - [ ] The `Next` line is recomputed from the tasks and milestones.
  - [ ] `memory/goal.md` and every other line of `memory/state.md` are byte for byte as they were.
  - [ ] With the line already current, the file is not written.
- **Control:** a project with no recorded goal gets the same recomputation.
- **Guards tested:** SY-1; SY-3; the goal record's one writer.
- **Regression for:** none yet — new with the sync command.

### T346 — A Disagreement That Needs a Judgement Is Reported With Its Command and Left Alone

- **Workflow:** `scripts/lib/doc-set-sync.js`
- **Synthetic State:** a set with a finding of each stage — a unit address that resolves nowhere, a change with no milestone, a task file naming a unit it does not build — and a stale `Next` line.
- **Action:** `/magicspec sync`.
- **Expected:**
  - [ ] Each finding is listed with its place and the one command of the stage that owns it: `/magicspec spec`, `plan` or `task`.
  - [ ] No document of the set is changed; the stale `Next` line is still written.
  - [ ] The `Next:` line names the command of the first disagreement.
- **Control:** after the owning command repairs a finding, `sync` no longer lists it.
- **Guards tested:** SY-2.
- **Regression for:** none yet — new with the sync command.

### T347 — A Version Reaches the Declared Anchors and Nowhere Else

- **Workflow:** `scripts/lib/sync-versions.js` with `scripts/lib/sync-config.js`
- **Synthetic State:** the project's version file reads `2.5.0`; the registration declares a JSON key in a manifest and a marker in the README; the README also holds the text `0.0.1` outside the marker, and the manifest holds a second key with the same old value.
- **Action:** `/magicspec sync versions`, then again.
- **Expected:**
  - [ ] The manifest key and the marker content read `2.5.0`; the manifest keeps its formatting and its other key; the README text outside the marker is untouched.
  - [ ] The second run writes nothing.
  - [ ] A declared marker missing from its file, a key that is not a string and a pair that occurs twice are each reported with the file and left as they are.
- **Control:** with no `sync` section in the registration, the area writes and reports nothing.
- **Guards tested:** SY-4; SY-2.
- **Regression for:** none yet — new with the sync command.

### T348 — A Stale Derived File Is Reported With Its Command and Kept

- **Workflow:** `scripts/lib/sync-projections.js`, `scripts/lib/sync-graph.js`
- **Synthetic State:** a retired command entry an earlier release wrote into a host folder; a wiki page of a document that was removed.
- **Action:** `/magicspec sync`.
- **Expected:**
  - [ ] Each is listed as stale with the command that removes it (`init --host {host}` for the entry, `export-wiki` for the page).
  - [ ] No file is deleted by `sync`; the rest of the run completes.
- **Control:** after the person runs the listed commands, `sync` lists nothing stale.
- **Guards tested:** SY-5.
- **Regression for:** none yet — new with the sync command.

### T349 — A Registered Documentation Block Is Rewritten Between Its Markers Only and Carries No SDD Reference

- **Workflow:** `scripts/lib/sync-docs.js` with `scripts/lib/sync-markers.js`
- **Synthetic State:** a page holding a registered block between `<!-- sync:{key} -->` markers; a source file holding the block's text; later, a source that mentions a task identifier, a phase designator, a registry file name, a specification file name or a path into the state folder.
- **Action:** `/magicspec sync docs`.
- **Expected:**
  - [ ] The text between the markers equals the source; every byte outside the markers, line endings included, is identical.
  - [ ] A source carrying any of the five classes is refused: the page is as it was and the report names the class and the source.
  - [ ] A missing source, a missing page and a missing marker are each reported and nothing is written.
- **Control:** removing the reference from the source and running `sync docs` again writes the block.
- **Guards tested:** SY-6; SY-2.
- **Regression for:** none yet — new with the sync command.

### T350 — A Preview Writes Nothing, the Wiki and the Index Included

- **Workflow:** `scripts/sync.js` with `scripts/lib/sync-graph.js`
- **Synthetic State:** a project with a stale `Next` line, a missing wiki and no artifact index.
- **Action:** `/magicspec sync --dry-run`, then `/magicspec sync`.
- **Expected:**
  - [ ] The preview's counts line reads `(dry run)` and each write reads `would write`, the wiki pages and the index refresh among them.
  - [ ] Not one byte of the project changed: no line of live memory, no wiki page, no index file, no extraction-cache entry, no `.cache` folder.
  - [ ] The real run then writes what the preview listed.
- **Control:** a second preview after the real run lists nothing and prints the one-line report.
- **Guards tested:** SY-7.
- **Regression for:** none yet — new with the sync command.

### T351 — A Failed Engine Integrity Check Skips Projections Only

- **Workflow:** `scripts/lib/sync-projections.js`
- **Synthetic State:** one file of the installed skill folder differs from its recorded checksum; the host's rule copy is older than the folder's rules; the `Next` line of the live state is stale.
- **Action:** `/magicspec sync`.
- **Expected:**
  - [ ] The report lists one disagreement naming the folder, the altered file and the remedy, `/magicspec update` before the release archive; the rule copy is not rewritten.
  - [ ] The `Next` line and the graph are still brought up to date.
- **Control:** after the folder is restored, `sync projections` rewrites the stale copy.
- **Guards tested:** SY-2; an integrity failure skips only the projections area.
- **Regression for:** none yet — new with the sync command.

### T355 — A Clone Whose Provider Setting Names a Key It Does Not Hold Ranks Lexically, Sends Nothing and Records One Diagnostic

- **Workflow:** `scripts/memory-index.js` and `scripts/memory-query.js` (`lib/memory-embed.js`)
- **Synthetic State:** a committed `workspace.json` whose `memory.embeddings` names `apiKeyEnv: "EMBEDDINGS_API_KEY"` and a provider that counts requests; the developer's environment has no such variable.
- **Action:** `memory-index`, then `memory-query "{name}"`, then the next `finalize`.
- **Expected:**
  - [ ] The provider receives no request from either command; the query's first line reads `modes: lexical` (or the cut line of a lexical list) and its results are the lexical ones.
  - [ ] One warning `MEMORY_EMBEDDINGS_FAILED` names the variable and never a value; the digest shows it once.
  - [ ] No workflow stops and nothing is asked: the missing key is not a finding of the review that ran the query.
- **Control:** with the variable set, the provider receives the requests with `Authorization: Bearer {value}`, the first line reads `modes: lexical + vector`, and a change of the provider address alone makes the next `memory-index` embed every section again while the query before it answers lexically.
- **Guards tested:** AM-7; AM-8; AM-4.
- **Regression for:** the unset key that sent section text with no authorization header (found by a reference-mining pass: a body of section text answered 401 on every refresh).

### T418 — A Case That Fails Without the Mutation Is Never Reported as Caught

- **Workflow:** `scripts/mutation-check.js` (maintenance; negative controls)
- **Synthetic State:** a mutation list whose entry names a case in a test file that no longer parses; a second entry names a healthy case that guards its line.
- **Action:** `node scripts/mutation-check.js {list.json}`.
- **Expected:**
  - [ ] The first entry is `REFUSED` and says the case fails without the mutation too; the run exits non-zero.
  - [ ] The second entry is `CAUGHT`, and every mutated file is byte-identical afterwards.
- **Control:** a case that passes with the file as it was and under the mutation is `SURVIVED`, and is run once.
- **Guards tested:** the baseline of a negative control.
- **Regression for:** six entries reported as caught against a test file with a syntax error.

### T424 — The Document Check Names an Altered Engine and Decides Nothing by It

- **Workflow:** `scripts/check-docs.js`; `references/context.md` (Post-Resolution)
- **Synthetic State:** a registered workspace whose set has no finding; `workflows/run.md` of the engine folder was edited by hand in a user installation.
- **Action:** `/magicspec run`.
- **Expected:**
  - [ ] The pre-flight `check-docs` prints one `[ENGINE_INTEGRITY]` line that names `workflows/run.md (modified)` and the remedy, `/magicspec update` before the release archive, and exits 0.
  - [ ] The run says it to the user in one line, once, and goes on to the ready task: the line is no finding of the set and no HALT.
  - [ ] No `update-engine-meta` is run or suggested in an installation.
- **Control:** an unchanged folder, or one that differs only in line endings, prints no such line.
- **Guards tested:** integrity.7.
- **Regression for:** the workflows that read a set started from a check that never looked at the engine folder.
