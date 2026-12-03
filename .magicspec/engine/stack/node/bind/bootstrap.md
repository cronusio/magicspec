# bootstrap — binding for node

## Interface

The subcommands `init.js`, `install-hooks.js`, `resolve-workspace.js`, `create-workspace.js` and `remove.js` under `skills/magicspec/scripts/`, with the modules `lib/hosts.js` and `lib/workspace-routing.js`.

## Units

### bootstrap.b1 — Initialization and the host projections

`init.js` creates `.magicspec/workspace.json` from its form, with the first workspace `main` registered with `"format": "4"`, and `.magicspec/main/memory/state.md` holding `# State` and `- Next: none`, each only when missing, and writes no `INDEX.md`, `RULES.md` or `CONTEXT.md`; for each name of `--host` it projects the host. `lib/hosts.js` holds the table `HOSTS` — per host, the rule path and the skill-link path — and `projectHost` (writes the rule generated from the constitution with `RULE_MARKER` and creates the skill link, a junction on Windows and a directory symlink elsewhere), `findProjections`, `refreshProjections` and `removeProjections`; a file at a projection path without the marker is reported and kept. `init.js` prints the `.gitignore` lines and, when the engine lies inside the project, the `.gitattributes` line that keeps its line endings.

- Defines: HOSTS, RULE_MARKER, projectHost, findProjections, refreshProjections, removeProjections
- Visibility: interface
- Realizes: bootstrap.1, bootstrap.2, bootstrap.3
- Accept: `biome check` of the two files reports nothing
- Rev: 2 — C4
- Was (rev 1): `init.js` creates `.magicspec/workspace.json`, `INDEX.md`, `RULES.md` and the first workspace `main` with `INDEX.md`, `specifications/`, `tasks/` and `archives/tasks/`, each from its form and only when missing;

### bootstrap.b2 — The pre-commit hook

`install-hooks.js` writes `.git/hooks/pre-commit`, marked as the engine's, which runs `update-engine-meta --check` through the executor path recorded at install time and, when that path is gone, prints one line and exits 0; an unmarked hook is reported and kept, and a failure is recorded as a finding.

- Defines: —
- Visibility: interface
- Realizes: bootstrap.4
- Accept: `biome check skills/magicspec/scripts/install-hooks.js` reports nothing

### bootstrap.b3 — Workspace resolution and creation

`lib/workspace-routing.js` holds `resolveWorkspace`, which applies the signals in order — explicit, environment, paths against scopes, topic, work in flight, default, widest scope — and throws `RoutingError` on a name it cannot accept; `resolve-workspace.js` prints `Workspace:`, `Signal:`, `Work in flight:` and `Narration:` lines, or JSON with `--json`, and writes nothing. `create-workspace.js` validates `--name`, writes the registry entry with `"format": "4"` and the workspace folder with `memory/state.md` as `init.js` writes it, and undoes every earlier step when one fails.

- Defines: resolveWorkspace, RoutingError
- Visibility: interface
- Realizes: bootstrap.5, bootstrap.6
- Accept: `biome check` of the three files reports nothing
- Rev: 2 — C4
- Was (rev 1): `create-workspace.js` validates `--name`, writes the registry entry and the folder tree, and undoes every earlier step when one fails.

### bootstrap.b4 — Removal

`remove.js` removes the projections that carry the marker, the hook it wrote and the engine folder when it lies inside the project, and with `--dry-run` only lists them; the state folder is never touched.

- Defines: —
- Visibility: interface
- Realizes: bootstrap.7
- Accept: `biome check skills/magicspec/scripts/remove.js` reports nothing
