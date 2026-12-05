# Simulation QA — MagicSpec engine 4.0.60 (2026-12-05)

## 1. Operator note

> текущий проект

No authorization statement was given: load and destructive steps are gated (§8, Safety 1).

## 2. Scope and environment

- **Target**: the current project, `cronusio/magicspec` at `c414f29` (clean `master`), product = the release kernel `skills/magicspec/` (engine 4.0.60). Layer 2 (`scripts/`, `tests/`, `skills/magicspec-dev/`) is maintenance tooling, not the product, and was not driven (its `release.js` pushes and tags).
- **Product classes**: CLI (`executor.js` and 33 subcommands), stdio MCP server (`serve-spec-graph`), git pre-commit hook, and a skill of Markdown workflow bodies executed by an LLM host.
- **Instance**: disposable sandbox projects under the session scratchpad (`…/scratchpad/sim/{proj,mig,vend,vendclone,vendclone2,fresh,hosts,broken,"dir with space ünï проект"}`), each a fresh `git init` with the engine copied to `.claude/skills/magicspec/` (a user install: no `scripts/generate-checksums.js`). The repository itself was only read.
- **Runtime**: Windows 11 Pro 10.0.22635, Node v24.12.0, Git 2.56.1 (global `core.autocrlf=true`).
- **Reference inputs**: specification — `.magicspec/engine/spec/*.md` (21 components); scenarios — `.magicspec/engine/simulations/*.md` (6, not executed); design reference — none (CLI: judged against the command table, `--help` texts and consistency); tests — `tests/engine.js` harness (not run in this pass), CI `.github/workflows/test.yml` (Node 18 and 24, Ubuntu and Windows); fixtures — `tests/engine/fixtures/document-set/sets/good` and `fixtures/migrate-to-4` (copied, synthetic).
- **Tools**: `drive.js` (spawns the executor per case, records exit, stdout, stderr and a SHA-1 tree diff of the sandbox), shell scripts `phase4.sh`, `phase5.sh`, piped JSON-RPC for MCP, `textcli.js` (every `executor.js <cmd> --opt` written in shipped text checked against the command table), a link checker over `README.md` and `docs/`; static checks `biome check`, `pnpm run typecheck`, `pnpm exec fallow dead-code`.

## 3. Role ladder

The CLI has no authentication; it collapses to one actor with three installation rungs:

| Rung | Reached by | Must not |
| --- | --- | --- |
| Not initialized | engine copied, no `.magicspec/` | write anything on `--help`; create state on a read command |
| User install | `init --host=…` | regenerate `.checksums` or bump `.version` (`update-engine-meta` write branch); commit a tampered engine |
| Developer install | `scripts/generate-checksums.js` present | — (not driven: the repository is the only developer install) |

Negative tests run: `update-engine-meta` (write mode) on a user install changed nothing — pass; a tampered `scripts/utils.js` was refused by the pre-commit hook — pass.

## 4. Coverage matrix

| Surface | Steps | Pass | Fail | Not run / gated |
| --- | --- | --- | --- | --- |
| Entry: `--help`, `-h` of all 33 commands, before init, tree diff | 66 | 65 | 1 | 0 |
| Entry: names, flags, root, workspace guards | 22 | 22 | 0 | 0 |
| Bootstrap: `init` (hosts, idempotency, bad host), `create-workspace` (16 names) | 24 | 19 | 5 | 0 |
| Pre-flight, integrity, hook, CRLF clone, Unicode path | 14 | 12 | 2 | 0 |
| Document set: `check-docs`, `check-log`, `pack`, `mark-built`, `sync`, coverage, bloat | 20 | 19 | 1 | 1 (`check-log` with a regressing history) |
| Memory: `memory-index`, `memory-query` (k, offset, kind, injection) | 10 | 10 | 0 | 0 |
| Graph: `build-spec-graph`, `export-wiki`, `detect-communities`, `diff-spec-graph`, MCP (9 requests) | 16 | 15 | 1 | 1 (`diff-spec-graph` on two real snapshots) |
| Live state: `checkpoint`, `resume-state`, `update-state` | 12 | 12 | 0 | 2 (`--nested`, valid `--goal-file`) |
| Finalization and release: `finalize` (×8, 3 in parallel), `release-changelog` (×6), `archive-phases` | 17 | 13 | 4 | 0 |
| Diagnostics and feedback: `record-diagnostic`, `feedback note/list/draft/keep/discard` | 17 | 15 | 2 | 1 (`feedback submit` — external publish) |
| Migration: `migrate`, `migrate --to 4` dry run, apply, rerun | 7 | 6 | 1 | 1 (2.x → current: no fixture driven) |
| Removal | 2 | 2 | 0 | 1 (`remove` without `--dry-run` — needs authorization) |
| Concurrency (functional, not load): 6 parallel `record-diagnostic` | 1 | 1 | 0 | 0 |
| Shipped text: 250 executor invocations vs command table; 97 local links | 2 | 2 | 0 | 0 |
| Workflow bodies (`/magicspec spec … goal`, 19 commands) | 0 | — | — | 19 |
| **Total** | **≈230** | **≈213** | **17** | **27** |

Completion of the planned checklist: ≈89 % of the CLI and MCP surface; 0 % of the LLM-executed workflow bodies.

## 5. Findings by severity

Each finding is a fix specification (§9). IDs `SQ-nn` are used by the remediation plan (§10).

### SQ-01 — High — A workspace named after a Windows device (CON, AUX, NUL, PRN, COM1–9, LPT1–9) is "created" and its files vanish

- **Problem**: `create-workspace --name=CON` reports success, but on Windows its `memory/state.md` is written to the console device, and the folder then breaks `git add` for the whole state folder.
- **Evidence**: `fresh/`: `✅ Created workspace 'CON' - .magicspec/CON/memory/state.md`, exit 0; `ls .magicspec/CON/memory` is empty while `fs.existsSync` answers `true`; `git add .magicspec` → `error: open(".magicspec/CON/memory/state.md"): No such file or directory … fatal: adding files failed`. `--name=aux --dry-run` is accepted the same way. The name rule is `/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/`.
- **Impact**: Windows users and every Windows teammate of a project that has such a workspace (Git for Windows refuses those paths on checkout); silent loss of everything written to the workspace, and no commit of `.magicspec/` until the folder is removed. Rare name, severe result.
- **Proposed fix**: extend the one workspace-name validator in `scripts/utils.js` (used by `--workspace`, `MAGIC_WORKSPACE`, `create-workspace`, `migrate`) to refuse the reserved device names case-insensitively, with or without an extension, with a HALT that names the reason; amend `bootstrap` ("validates the name") with the reserved set and add a harness case.
- **Alternative**: refuse only on `win32` — rejected: the folder is created on Linux and breaks the Windows teammate's checkout.
- **Risk**: an existing registry with such a name would start to HALT; the pre-flight should report it with the rename path instead (see SQ-02's pre-flight part). Verify: `create-workspace --name=con` exits 1 on every platform.

### SQ-02 — High — A workspace may take the name of a folder the engine owns (`graph`, `archives`)

- **Problem**: `create-workspace --name=graph` succeeds in a fresh project and puts the workspace inside the engine's graph cache folder, which `init` tells the user to ignore in git.
- **Evidence**: `fresh/`: `✅ Created workspace 'graph'`, exit 0; then `export-wiki` and `sync` write `.magicspec/graph/wiki/` into it; with the `.gitignore` lines `init` prints, `git check-ignore -v .magicspec/graph/memory/state.md` → `.gitignore:3:/.magicspec/graph/`. `--name=archives` is also accepted, the folder `migrate --to 4` uses for `archives/3x/`. Once the graph folder exists the same name gives the misleading `Directory '.magicspec/graph/' already exists but is not registered. Resolve manually before retry.`
- **Impact**: every record of such a workspace is silently left out of commits — lost on the next clone or clean; `clean-cache` deletes inside it; a later migration writes its archive into it.
- **Proposed fix**: one reserved-name list of the state folder (`graph`, `archives`, and every folder an engine script writes at that level), refused by the same validator as SQ-01 with a HALT that says the name is the engine's; the pre-flight warns on a registered workspace whose name is reserved and names the rename.
- **Alternative**: move the engine's folders under `.cache/` — larger, breaks every existing project's paths and `.gitignore` lines.
- **Risk**: low; verify with the two names in a fresh sandbox and a pre-flight case on a fixture registry.

### SQ-03 — Medium — Parallel finalizations lose project version bumps

- **Problem**: three `finalize` runs at the same time each read 0.1.3 and write 0.1.4; two bumps are lost.
- **Evidence**: `proj/`, `D7`: three parallel `finalize --workflow=spec --workspace=shop` print `0.1.3 → 0.1.4` three times, `.magicspec/.version` ends at `0.1.4`; run one after another they give `0.1.4 → 0.1.5`, `0.1.5 → 0.1.6`.
- **Impact**: projects whose agents finalize concurrently (goal mode with parallel work, two terminals); versions and changelog entries go missing silently.
- **Proposed fix**: take the `kernel.8` lock (`lib/file-lock.js`) around the read-bump-write of the project version and the changelog append in `finalize`, and extend `kernel.8` from "the live memory of a workspace" to the project version and the changelog.
- **Alternative**: refuse a second finalization while one runs — rejected: it turns a race into an error the agent must retry.
- **Risk**: finalize gains a wait; a stale lock is already taken over by age. Verify: the three-way parallel case gives three distinct versions.

### SQ-04 — Medium — `mark-built` records a milestone built while its tasks are not done

- **Problem**: `mark-built M2` writes `Done: M2` although `M2.T1` has no Done line, and leaves `Now: M2.T1` and `Next: M2.T1` in the state.
- **Evidence**: `proj/.magicspec/shop/memory/state.md` after the run: `- Now: M2.T1`, `- Done: M2 — the greeting prints`, `- Next: M2.T1`; the next `finalize --workflow=run` prints `Execute M2.T1 via /magicspec run shop`, and `resume-state` keeps offering `M2.T1`.
- **Impact**: contradictory live memory; resume and the next-step line send the agent back into a milestone recorded as built. `doc_set` (line 49) states what `mark-built` writes but not that the milestone's tasks must be done.
- **Proposed fix**: `mark-built` refuses, exit 1, a milestone with a task that has no Done line, and names those tasks; amend `doc_set` with the precondition and its acceptance.
- **Alternative**: build anyway and clear `Now`/`Next` — rejected: it records work as done that was never observed.
- **Risk**: a workflow that calls `mark-built` before writing the last task's Done line would now stop; check the order in `workflows/run.md` and `goal.md`.

### SQ-05 — Medium — `release-changelog` writes empty and duplicate releases and accepts a lower version

- **Problem**: rotating an empty `[Unreleased]` still writes a release heading, the same version can be released twice, and a version below the newest is accepted.
- **Evidence**: `proj/CHANGELOG.md` after `release-changelog --version=1.0.0` twice and `--version=0.9.0`: `## [Unreleased]`, `## [0.9.0] - 2026-12-05`, `## [1.0.0] - 2026-12-05`, `## [1.0.0] - 2026-12-05`; every run prints `Rotated … Fresh [Unreleased] opened.` and exits 0.
- **Impact**: the changelog `/magicspec ship` delivers gets empty and duplicate sections, and an out-of-order version; a maintainer's retry corrupts the release notes.
- **Proposed fix**: HALT, exit 1, when `[Unreleased]` holds no entry, when the version's heading exists, or when the version is not above the newest released one; extend `finalizer.3` acceptance with the three refusals.
- **Alternative**: warn and continue — rejected: the command is the release act; a refused retry is the safer outcome.
- **Risk**: low; verify with the three cases on a fixture changelog.

### SQ-06 — Low — `record-diagnostic` accepts any code and an unbounded message

- **Problem**: the code `lower-case` is recorded although the contract says `UPPER_SNAKE_CASE`, and a 20 000-character message is recorded and printed whole in the finalize digest, which the agent must show verbatim.
- **Evidence**: `diag-badcode` → `Recorded warning lower-case`; `diag-huge` → recorded, then printed in full under `### Engine diagnostics`; the codes then appear in a public feedback draft (`Finding codes recorded in the same workflow: DOC_SET, SIM_CHECK, lower-case, SIM_INJECT, SIM_HUGE`). A missing code is refused (`missing code`), so validation exists but is partial.
- **Impact**: context bloat in every later finalization; free text reaching a public report through the code field.
- **Proposed fix**: validate the code against `^[A-Z][A-Z0-9_]*$` on the command-line path too; cap the message (for example 500 characters, cut with an ellipsis) when recorded.
- **Alternative**: cap only at display — rejected: the sink keeps growing.
- **Risk**: low.

### SQ-07 — Low — The pre-flight describes a 4.0 workspace with the 3.x artifacts

- **Problem**: on a document-set workspace the structured result lists `INDEX.md`, `RULES.md`, `PLAN.md`, `TASKS.md` as `exists: false` and none of the set's documents; before `init` the message names `INDEX.md, RULES.md` and "Auto-Init".
- **Evidence**: `check-prerequisites --json` on `proj/` (main, format 4): the `artifacts` block above; before init: `Missing required artifacts: INDEX.md, RULES.md. 💡 SDD structure missing. Any /magicspec <command> workflow sets it up automatically (Auto-Init)…`.
- **Impact**: `integrity.4` says the result reports "which required artifacts of the workspace exist"; an agent reading it may look for or create 3.x files in a 4.0 project.
- **Proposed fix**: on a 4.0 workspace report the set's documents (`product.md`, `rules.md`, `plan.md`, `memory/state.md`, …) in `artifacts`; before init name `init` and `workspace.json`.
- **Alternative**: drop the `artifacts` block on 4.0 — rejected: `integrity.4` requires it.
- **Risk**: consumers of the JSON (`workflows/*.md`, harness) — grep for `artifacts` before the change.

### SQ-08 — Low — After `migrate --to 4 --apply` the pre-flight blames the user for the moved constitution

- **Evidence**: `mig/` after the apply: `[CONFIG_DRIFT] '.magicspec/RULES.md' has uncommitted changes (modified outside workflow). 💡 Fix: Review changes: git diff HEAD -- .magicspec/RULES.md`.
- **Problem / impact**: the migration moved the file to `archives/3x/`; the advisory points the person at a non-existent manual edit until they commit.
- **Proposed fix**: the constitution-drift check skips a deletion whose file exists under `archives/3x/`, or does not run when no 3.x workspace is left. **Risk**: low.

### SQ-09 — Low — `release-changelog -h` fails

- **Evidence**: every other command answers `-h` with exit 0; `release-changelog -h` → `HALT: Unknown argument '-h'.`, exit 1; its `--help` is a bare usage line, not the common summary and option list.
- **Proposed fix**: route `-h` like `--help` for `ownHelp` commands (`lib/commands.js`), and give its help the common shape. **Risk**: trivial.

### SQ-10 — Low — The revert hint of `create-workspace` fails in a fresh project

- **Evidence**: `(Revert: git restore .magicspec/workspace.json && rm -rf .magicspec/shop)`; with the registry untracked, `git restore` → `error: pathspec '.magicspec/workspace.json' did not match any file(s) known to git`, exit 1.
- **Proposed fix**: print the git form only when the registry is tracked; otherwise name the entry to delete from `workspace.json`. **Risk**: trivial.

### SQ-11 — Low — `create-workspace` messages and usage mislead

- **Evidence**: `--name=Shop` with `shop` registered → `Directory '.magicspec/Shop/' already exists but is not registered. Resolve manually` (it is registered, under another case); usage shows `[--name=<value>]` as optional while the option says "(required)"; `create-workspace billing` → `Unexpected argument: this command takes none.` with no hint of `--name=`.
- **Proposed fix**: a case-insensitive comparison against registered names with its own message; mark `--name` required in the usage line; name `--name=` in the positional refusal. **Risk**: trivial.

### SQ-12 — Low — Scans read the installed engine as project code unless it is git-ignored

- **Evidence**: before the printed `.gitignore` lines are applied, `detect-communities` scans 188 files and reports one oversized community of `.claude/skills/magicspec/scripts/…`; the graph lists `.claude` as a project file; after the lines are added: 12 files, 0 communities. `init` offers vendoring (engine committed, not ignored), where the engine stays in every scan.
- **Proposed fix**: the one scan definition (`kernel.5`, `lib/scan-hygiene.js`) excludes the engine folder and the host projections by path, whatever `.gitignore` says. **Risk**: low; verify on a vendored sandbox.

### SQ-13 — Low — A corrupted registry gives a bare parse error

- **Evidence**: `broken/`: `Error parsing workspace.json: Unexpected end of JSON input` from `resolve-workspace`, `check-prerequisites`, `sync`, `finalize`, `resume-state` (exit 1); no `HALT:` prefix, no path, no remedy.
- **Proposed fix**: one HALT line with the file, the parse position and the remedy (restore it from git or fix the JSON). **Risk**: trivial.

### Appendix — cosmetic (below the material bar)

- **SQ-14**: `finalize` on a 4.0 workspace prints a whitelist with the 3.x patterns (`specifications/**`, `INDEX.md`, `RULES.md`).
- **SQ-15**: `update-state` without options prints `Usage: node update-state.js --workspace=<dir> …`, not the executor form the other commands use.
- **SQ-16**: `detect-communities` truncates a community label mid-name (`[.claude/skills/magicspec/scripts/check-l]`).
- **SQ-17**: option syntax in help mixes `--name=<value>` and `--severity <value>` forms.

### Improvement observed (not defects)

- CRLF checkout of a vendored engine is tolerated and explained (`187 engine file(s) differ … only in line endings`, with the `.gitattributes` line), and the line removes the CRs.
- `--help` is answered before any effect for every command: the former `remove --help` deletion no longer happens (tree diff empty for 66 help runs).
- The MCP server answers a parse error (`-32700`, id null), an unknown method (`-32601`), an unknown tool and a missing argument with `isError` and a remedy.
- Path guards: `pack --include ../../../etc/hosts` and `feedback note --engine-file ../../../etc/passwd` are refused; workspace names with `..`, non-ASCII or 65 characters are refused.
- `init` is idempotent for four hosts at once; a hand-edited projection is reported by the pre-flight and restored by `sync`.
- Six parallel `record-diagnostic` runs keep six valid JSON lines.

## 6. Three-way diff

| Class | Items |
| --- | --- |
| Missing feature | — |
| Regression | — (`remove --help` regression verified fixed) |
| Undocumented behaviour — drift | SQ-01, SQ-02 (bootstrap: "validates the name"), SQ-03 (`kernel.8` scope), SQ-04 (`doc_set` precondition), SQ-05 (`finalizer.3`), SQ-06, SQ-07 (`integrity.4`), SQ-08, SQ-09 (`kernel.2` covers `--help` only), SQ-12 (`kernel.5`) |
| Undocumented behaviour — improvement | CRLF tolerance message; MCP error shapes; `pack --include` guard |
| Spec ahead of build | — |
| Design gap | no design reference exists for a CLI; output consistency findings SQ-09, SQ-11, SQ-13–SQ-17 |

## 7. Presentation fidelity (CLI output)

Help is present and accurate for all 33 commands. Misses: SQ-09 (help shape of `release-changelog`), SQ-11, SQ-13, SQ-15, SQ-16, SQ-17; error messages mostly use `HALT:`, but bracketed prefixes (`[pack]`, `[memory-query]`, `[feedback]`) and bare `Error …` lines coexist. `--json` output parses where promised (`check-prerequisites`, `memory-query`).

## 8. Load results

NOT RUN — needs authorization. No authorization statement in the operator note. Functional concurrency only: §5 SQ-03 and the six-writer diagnostics case.

## 9. Static checks and debt sweep

- `biome check skills/magicspec scripts tests`: 157 files, no finding. `pnpm run typecheck`: clean. `pnpm exec fallow dead-code`: no issue. (`pnpm run audit` compared 0 changed files — no verdict.)
- No `TODO`/`FIXME`/`HACK` in engine scripts outside the marker list of `extract-rationale.js`.
- Runtime floor: the engine supports Node 18 (`MIN_NODE_MAJOR = 18`, CI matrix `[18, 24]`); Node 18 reached end of life on 2025-04-30 and Node 20 on 2026-04-30 (decision, R18).
- Dependency currency (`@biomejs/biome ^2.6.10`, `typescript ^7.0.2`, `fallow ^3.53.0`) was not checked against the registry: unverified.

## 10. Remediation plan

Route in this repository: defects through `/magicspec fix`, specification changes through `/magicspec spec` (each becomes a `C` entry of `.magicspec/engine/changes.md`); every edit inside `skills/magicspec/` is followed by `update-engine-meta` (C14), `biome check`, the typecheck, fallow and the harness.

### Tranche 0 — stop the bleeding (silent data loss)

| ID | Title | Closes | Type | Sev. | Touches | Effort | Risk | Depends | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | Refuse Windows device names as workspace names | SQ-01 | fix | High | `scripts/utils.js` name validator, `create-workspace.js`, spec `bootstrap`, harness | small | an existing registry with such a name starts to HALT — reversible | — | failing case first: `create-workspace --name=con` exits 1; `--workspace=AUX` exits 1 |
| R2 | Reserve the engine's folder names of the state folder; pre-flight warns on a registered one | SQ-02 | fix | High | same validator, `check-prerequisites.js`, spec `bootstrap`, `integrity.4` | small | as R1 | R1 (same validator) | `--name=graph`, `--name=archives` exit 1 in a fresh project; pre-flight case on a fixture registry |

Buys: no workspace can be created whose records are silently lost.

### Tranche 1 — conformance

| ID | Title | Closes | Type | Sev. | Touches | Effort | Risk | Depends | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R3 | Lock the version bump and changelog append in finalize | SQ-03 | fix | Medium | `finalize.js`, `lib/project-version.js`, `lib/changelog-writer.js`, `lib/file-lock.js`, spec `kernel.8` | small–medium | a wait in finalize; stale-lock takeover exists | — | three parallel finalizations give three distinct versions |
| R4 | `mark-built` refuses a milestone with a task not done | SQ-04 | fix | Medium | `mark-built.js`, spec `doc_set`, check order in `workflows/run.md`, `goal.md` | small | a body calling it early now stops | — | fixture with an open task: exit 1 naming it; all-done fixture unchanged |
| R5 | `release-changelog` refuses empty, duplicate and lower versions | SQ-05 | fix | Medium | `release-changelog.js`, spec `finalizer.3` | small | a maintainer's habit of re-running now stops — intended | — | three refusal cases on a fixture changelog |
| R6 | Pre-flight reports the set's documents on a 4.0 workspace; pre-init message names `init` | SQ-07 | fix | Low | `check-prerequisites.js`, consumers of `artifacts`, spec `integrity.4` | medium | JSON shape change for agents | — | `--json` on a fresh 4.0 project lists `product.md` etc.; harness cases of the pre-flight |
| R7 | No constitution-drift advisory for a file the migration moved | SQ-08 | fix | Low | `check-prerequisites.js` | small | — | — | `migrate --to 4 --apply` then pre-flight: no `CONFIG_DRIFT` |

Buys: every command's result agrees with its specification and with the live state.

### Tranche 2 — hardening

| ID | Title | Closes | Type | Sev. | Touches | Effort | Risk | Depends | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R8 | Validate diagnostic codes on every path and cap the message | SQ-06 | security | Low | `record-diagnostic.js`, `lib/diagnostics.js` | small | — | — | `--code lower-case` refused; a 20 000-character message stored cut |
| R9 | Scans exclude the engine folder and projections by path | SQ-12 | fix | Low | `lib/scan-hygiene.js`, spec `kernel.5` | small | a scan that relied on reading them | — | vendored sandbox: `detect-communities` scans only project files |
| R10 | One HALT line for a corrupted registry | SQ-13 | fix | Low | `utils.js` registry reader | trivial | — | — | truncated `workspace.json`: one `HALT:` line with path and remedy |

Buys: bounded agent context and scans that see only the user's code.

### Tranche 3 — polish

| ID | Title | Closes | Type | Sev. | Touches | Effort | Risk | Depends | Verified by |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R11 | `-h` and the common help shape for `release-changelog` | SQ-09 | fix | Low | `lib/commands.js`, `release-changelog.js` | trivial | — | R5 (same file) | the 66-run help case extended to `ownHelp` |
| R12 | Revert hint that works with an untracked registry | SQ-10 | fix | Low | `create-workspace.js` | trivial | — | — | fresh project: the printed revert runs |
| R13 | `create-workspace` case collision, required `--name`, positional hint | SQ-11 | fix | Low | `create-workspace.js`, `lib/commands.js` | trivial | — | R1 | three message cases |
| R14 | Whitelist line shows only the workspace format's patterns | SQ-14 | debt | Cosmetic | `finalize.js` / `lib/significance.js` | trivial | — | — | finalize on a 4.0 workspace |
| R15 | `update-state` usage in executor form | SQ-15 | debt | Cosmetic | `update-state.js` | trivial | — | — | usage line |
| R16 | Community label not cut mid-name | SQ-16 | debt | Cosmetic | `detect-communities.js` | trivial | — | — | output |
| R17 | One option syntax in help | SQ-17 | debt | Cosmetic | `lib/commands.js` | small | harness pins help text | — | help snapshot cases |

### Deferred / needs a decision

| ID | Title | Unblocked by |
| --- | --- | --- |
| R18 | Raise the Node floor from 18 (end of life) to 22, or keep 18 and say why in the README | the owner's call on supported runtimes |
| R19 | Run the 19 workflow bodies against `.magicspec/engine/simulations/*.md` with an agent driver | a request to spend agent sessions (`/magicspec simulate` or `/magicspec-dev:test`) |
| R20 | Load benchmarks of `finalize`, `sync`, `memory-index`, `build-spec-graph` on a large synthetic project | an authorization statement in the operator note |
| R21 | `remove` (real), `feedback submit`, 2.x → current migration, `check-log` with a regressing history | authorization for the destructive and external steps; a 2.x fixture run |

### Deliberately not proposed

- `feedback`, `record-diagnostic`, `checkpoint` exit 0 on rejected input — their contract is "Always exits 0" (fail-open by design); the text says what was refused.
- A fresh `init` leaves `check-docs` at exit 1 (`product.md: missing`) — an empty document set is incomplete, and every surface names the same next step, `/magicspec spec main`.
- `remove` acts without confirmation when `--dry-run` is omitted — consent is asked by the agent (E1), and the dry run exists.
- The MCP server answers `protocolVersion 2024-11-05` to a 2025-06-18 client — valid negotiation; the client may disconnect if it cannot use it.
- `memory-query` touches `memory.sqlite` on a query — the index refreshes itself by design.

## 11. Not covered

- The 19 LLM-executed workflow bodies (`/magicspec spec`, `plan`, `task`, `run`, `goal`, `fix`, `simulate`, `review`, `measure`, `guard`, `ship`, `docs`, `analyze`, `rule`, `status`, `migrate`, `sync`, `resume`, `help`) and the router `SKILL.md`: no agent driver was run; their six scenario files were not executed.
- Plugin installation flows (Claude Code marketplace, Codex, Antigravity) and `npx skills add`.
- Linux and macOS; Node 18 (only Node 24.12 on Windows 11 was used).
- `remove` without `--dry-run`, `feedback submit` (publishes to GitHub), load benchmarks — gated.
- 2.x → current migration; `check-log` on a history whose status goes back; `diff-spec-graph` on two real snapshots; `checkpoint --nested`/`--answer`; `update-state --goal-file` with a valid goal; the embedding mode of `memory-query` (only `lexical` was observed).
- Layer 2 maintenance tooling and the `magicspec-dev` skill.
- The pre-commit hook with `node` missing from `PATH`.
- The regression harness (`tests/engine.js`) was not run in this pass.

Evidence: `C:\Users\Oleg\AppData\Local\Temp\claude\s\363356410118\scratchpad\sim\` (`out1.json`–`out3.json`, `phase4.sh`, `phase5.sh`, sandboxes). The scratchpad is volatile; `fresh/.magicspec/CON/` there may need `rm -rf` from Git Bash to delete.
