# bootstrap — binding for node

## Interface

The subcommands `init.js`, `install-hooks.js`, `resolve-workspace.js`, `create-workspace.js`, `update.js` and `remove.js` under `skills/magicspec/scripts/`, with the modules `lib/hosts.js`, `lib/workspace-routing.js`, `lib/state-readme.js`, `lib/engine-update.js` and `lib/zip.js`.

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

`lib/state-readme.js` holds `README_MARKER` (`<!-- magicspec-readme -->`); `readmeText`, which returns the form `templates/readme.md` with `{{REPOSITORY}}` replaced by the address that `readRepository` of `lib/feedback-draft.js` returns, or null when the form is missing or that address is; and `writeReadme`, which writes `.magicspec/README.md` with `\n` line endings when it is missing, rewrites it when it holds the marker and differs from `readmeText` once each `\r\n` is read as `\n`, leaves it when it holds none, and returns `written`, `replaced`, `unchanged`, `foreign` or `not-written`, recording the finding `README_NOT_WRITTEN` with its reason for the last. `init.js` calls `writeReadme` for `.magicspec/` on every run, whichever workspace `MAGIC_WORKSPACE_DIR` names — the runner names the default one in a project that is set up —, and prints one line for each outcome but `unchanged`, never with the word `Created` on a run that changes nothing.

- Defines: README_MARKER, readmeText, writeReadme
- Visibility: interface
- Realizes: bootstrap.8, bootstrap.9
- Accept: `biome check` of the two files reports nothing; in a project that is set up, `executor.js init` rewrites a marked readme whose text differs from the form's and writes a missing one
- Rev: 2 — C161

### bootstrap.b6 — The update of the engine

`lib/zip.js` holds `zipFiles(buffer)`, which reads the directory of a ZIP archive and returns its files as `{name, read}` — stored or deflated, through `node:zlib` — and throws on an archive cut short, another method, a size that differs from the directory's and a file over 16 MB; what a file holds is proven by the manifest of the engine, not here. `lib/engine-update.js` holds `compareVersions` over three numbers and `versionOf` a folder; `published(channel, repository)`, which gives the version, the address of the archive, whether the channel moves, its label and the page of its changes, from the address at which the redirects of `{repository}/releases/latest` end and the asset `magicspec-v{version}.zip` of that release, or from `{repository}/raw/master/skills/magicspec/.version` and `{repository}/archive/refs/heads/master.zip`, by the global `fetch` with a time limit that also covers the body, which `ask` reads itself, so that its failure is worded with the address and the cause like that of an address that does not answer; `stageEngine`, which writes the entries under `{top folder}/skills/magicspec/` to a temporary folder, refuses a name that leaves it, and runs the staged `update-engine-meta --check` there through `runEngine`, which hands on no `MAGIC_*` variable of the caller; `keepEngine`, which copies the installed folder to `.magicspec/.cache/engines/{version}[-{n}]/` — in a project with no state folder `{version}/` in a folder of its own that `mkdtemp` makes in the system's temporary directory — and makes a link again as a link with the target `readlinkSync` gives — a junction for one that leads to a folder on Windows —, handing on each it could not make, and copies under a name that is no version until the copy is whole; and `replaceEngine`, which empties the installed folder, copies the staged one into it, checks it again and copies the kept one back on any failure, removing the copy, once the folder is equal to it file by file and link by link, and the folder that held it when nothing else is in it, and writing no file through a link. The folder is addressed by its real path and is never renamed, so links to it hold and an editor that watches it blocks nothing. `update.js` reads `[edge] [--dry-run]`, refuses a plugin store (`inPluginStore`) and an engine folder with `scripts/generate-checksums.js` two levels above its real path, tells an altered folder by `compareWithManifest`, its added files included, and starts the new engine's `init --host=` with the hosts of the `rule` and `block` rows of `findProjections`; when that fails it prints the command with its hosts and exits 1. The temporary folder is removed with `maxRetries`, and one that stays is a line of the report, never a thrown error. Its subcommand is a row of the command table of kernel.b2.

- Defines: zipFiles, compareVersions, versionOf, published, stageEngine, keepEngine, replaceEngine, runEngine
- Visibility: interface
- Realizes: bootstrap.9
- Accept: `biome check` of the three files reports nothing; the module `tests/engine/update-command.js` passes, its published engine served by a stub of `fetch` that a preloaded file installs
- Rev: 11 — C168

### bootstrap.b7 — A request to end an update

`runEngine` starts the check and `init` out of reach of what the terminal sends to its group: with `detached: true` outside Windows, an option `spawnSync` honours and its documentation does not list, and on Windows with `windowsHide: true` alone, which gives them a hidden console of their own where `detached` would open a visible one. `update.js` prints the place of the copy on the standard error before the replacement, and listens to `SIGINT`, `SIGTERM` and `SIGHUP` without acting on them from that line until the report is printed.

- Defines: —
- Visibility: internal
- Realizes: bootstrap.9
- Accept: `biome check` and `pnpm run typecheck` report nothing on the two files; the case of the signals in `tests/engine/update-command.js` passes in a Linux container
- Rev: 1 — C157

### bootstrap.b8 — One update at a time

From before the copy until the report `update.js` holds the file `.magicspec-update.lock` beside the real engine folder, made with the exclusive flag, with its process and the name of the machine; a lock of a process this machine no longer has, or one older than ten minutes from another machine, is taken over, any other ends the run with the path of the lock in the message, and one that cannot be made for another reason ends it with that reason. Under the lock it reads the installed version and the altered files again and asks `reasonToStay` anew.

- Defines: —
- Visibility: internal
- Realizes: bootstrap.9
- Accept: `biome check` and `pnpm run typecheck` report nothing on the file; the cases of two updates in `tests/engine/update-command.js` pass
- Rev: 1 — C160
