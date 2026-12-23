# bootstrap — binding for node

## Interface

The subcommands `init.js`, `install-hooks.js`, `resolve-workspace.js`, `create-workspace.js` and `remove.js` under `skills/magicspec/scripts/`, with the modules `lib/hosts.js`, `lib/workspace-routing.js` and `lib/state-readme.js`.

## Units

### bootstrap.b1 — Initialization and the host projections

`init.js` creates `.magicspec/workspace.json` from its form, with the first workspace `main`, `.magicspec/main/memory/state.md` holding `# State` and `- Next: none`, and `.magicspec/settings.json` from its form, each only when missing; for each name of `--host` it projects the host. `lib/hosts.js` holds the table `HOSTS` — `claude`, `codex`, `qwen` and `antigravity`, per host the rule path and the skills folder —, `inPluginStore` (whether the real engine folder lies in a host's store of installed plugins — the segments `plugins/cache/` of Claude Code and Codex, `.gemini/config/plugins/` of Antigravity) and `projectHost` (writes the rule generated from the constitution with `RULE_MARKER` and creates the skill link, a junction on Windows and a directory symlink elsewhere, or reports the action `plugin` and creates none in a plugin store), `findProjections`, `refreshProjections` and `removeProjections`; a file at a projection path without the marker is reported and kept. `versionControlLines` composes the ignore lines — the engine folder, each `{skills}/magicspec` that holds a `SKILL.md` or that a named host links, each rule file named or carrying the marker, and `GENERATED_STATE` —, `blockLines` leaves out a vendored engine folder, `plannedIgnore` computes the file with the block between its two marks, `writeIgnoreBlock` writes it, skipped in the engine's own repository (the presence of `scripts/generate-checksums.js`), and `ignoredByProject` asks `git check-ignore --no-index` about the committed files, which `init.js` reports. `ruleText(name, rootDir)` gives the rule of one host: the text of `readRuleSource` with each `node scripts/executor.js` written as `node {skills}/magicspec/scripts/executor.js`, `{skills}` being the skills folder of the host in `HOSTS`, and unchanged when `inPluginStore` holds; `projectHost`, `findProjections`, `refreshProjections` and `lib/sync-projections.js` compare with it and write it, and none takes the source itself.

- Defines: HOSTS, RULE_MARKER, inPluginStore, ruleText, projectHost, findProjections, refreshProjections, removeProjections, versionControlLines, blockLines, plannedIgnore, writeIgnoreBlock, ignoredByProject
- Visibility: interface
- Realizes: bootstrap.1, bootstrap.2, bootstrap.3
- Accept: `biome check` of the two files reports nothing; the harness case of `init` shows the block written, left unchanged on a second run and left out in the engine repository
- Rev: 7 — C140

### bootstrap.b2 — The pre-commit hook

`install-hooks.js` writes `.git/hooks/pre-commit`, marked as the engine's, which runs `update-engine-meta --check` through the executor path recorded at install time and, when that path is gone, prints one line and exits 0; an unmarked hook is reported and kept, and a failure is recorded as a finding.

- Defines: —
- Visibility: interface
- Realizes: bootstrap.4
- Accept: `biome check skills/magicspec/scripts/install-hooks.js` reports nothing

### bootstrap.b3 — Workspace resolution and creation

`lib/workspace-routing.js` holds `resolveWorkspace`, which applies the signals in order — explicit, environment, paths against scopes, topic, work in flight, default, widest scope — and throws `RoutingError` on a name it cannot accept; `resolve-workspace.js` prints `Workspace:`, `Signal:`, `Work in flight:` and `Narration:` lines, or JSON with `--json`, and writes nothing. `create-workspace.js` requires `--name` and validates it with the rule the executor applies (a name a file system reserves for a device and a name that differs from a registered one only in letter case are refused), writes the registry entry and the workspace folder with `memory/state.md` as `init.js` writes it, and undoes every earlier step when one fails, printing an undo line that names the registry as the project holds it (`git ls-files -- <registry>` decides whether it is tracked). The work-in-flight signal reads `hasWorkInFlight` of `lib/in-flight.js`, which counts a `- Now:` line of `memory/state.md` that names a task.

- Defines: resolveWorkspace, RoutingError
- Visibility: interface
- Realizes: bootstrap.5, bootstrap.6
- Accept: `biome check` of the three files reports nothing; the routing harness case with a `- Now:` line resolves the workspace by that signal
- Rev: 6 — C32

### bootstrap.b4 — Removal

`remove.js` removes the projections that carry the marker, the hook it wrote and the engine folder when it lies inside the project, and with `--dry-run` only lists them; the state folder is never touched.

- Defines: —
- Visibility: interface
- Realizes: bootstrap.7
- Accept: `biome check skills/magicspec/scripts/remove.js` reports nothing

### bootstrap.b5 — The readme of the state folder

`lib/state-readme.js` holds `README_MARKER` (`<!-- magicspec-readme -->`); `readmeText`, which returns the form `templates/readme.md` with `{{REPOSITORY}}` replaced by the address that `readRepository` of `lib/feedback-draft.js` returns, or null when the form is missing or that address is; and `writeReadme`, which writes `.magicspec/README.md` with `\n` line endings when it is missing, rewrites it when it holds the marker and differs from `readmeText` once each `\r\n` is read as `\n`, leaves it when it holds none, and returns `written`, `replaced`, `unchanged`, `foreign` or `not-written`, recording the finding `README_NOT_WRITTEN` with its reason for the last. `init.js` calls `writeReadme` on the branch that sets up the state folder, not for a workspace folder named by `MAGIC_WORKSPACE_DIR`, and prints one line for each outcome but `unchanged`, never with the word `Created` on a run that changes nothing.

- Defines: README_MARKER, readmeText, writeReadme
- Visibility: interface
- Realizes: bootstrap.8
- Accept: `biome check` of the two files reports nothing
- Rev: 1 — C10
