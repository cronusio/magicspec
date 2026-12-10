# kernel — The engine's runner

Depends on: —

## Purpose

Runs one subcommand of the engine by name, refuses what it cannot run before anything happens, and holds what every subcommand shares: where the project and its state folder are, which files a scan reads, and the history of the project.

## Requirements

### kernel.1 — One runner for every subcommand

Every subcommand is run through one runner that takes the subcommand's name first and passes the rest of the command line to it. A name that is not a subcommand, or that carries a path separator or a parent-folder step, is refused with a message that names the valid subcommands, and nothing runs.

- Accept: running the runner with an unknown name, and with a name holding `..`, prints a refusal and exits non-zero without starting any subcommand

### kernel.2 — Help and unknown options before any effect

A subcommand answers a request for help, in its long form or its short form, and refuses an option it does not read, before it reads or writes any file (P19).

- Accept: every subcommand given `--help` or `-h` prints its usage and exits 0, and given an unknown option exits non-zero, and in both cases the project's files are byte-identical afterwards
- Rev: 2 — C19

### kernel.3 — The project root and the state folder are found, not assumed

The project root is a root given explicitly, else the nearest folder upward from where the runner was started that holds the state folder, else the nearest that is the project's version-control root, else the starting folder; a subcommand started from a subfolder acts on the same project. The state folder is found by its present name, and by its earlier name only to say that the project must be migrated. The folders the engine itself keeps at the root of the state folder — the graph, the archives of the earlier layout, the caches — are named with a leading full stop, which no workspace name has, so that a workspace can never share its name with one of them and the engine's folders stay out of the way of a person listing the records.

- Accept: a subcommand started from a nested subfolder of a fixture project reports and writes the same paths as one started at its root; after `export-wiki` and `migrate --to 4 --apply` the folders the engine added at the root of the state folder all begin with a full stop
- Rev: 2 — C16

### kernel.4 — The workspace reaches the subcommand

The runner takes the workspace a subcommand acts on from an explicit `--workspace` option, else from the workspace named in the environment, else from the registry's default; it refuses a name that is not a registered workspace or not a valid name — a name a file system reserves for a device (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`, in any letter case) is not a valid name —, and hands the subcommand the workspace, its folder, its scope and where the name came from. A registry that cannot be read as data stops the run with one line that names the file, what is wrong with it and the remedy.

- Accept: `--workspace` with an unregistered name, with a name holding a path separator, and with the name `con` or `AUX`, is refused before the subcommand runs; with no name the registry's default is used; a truncated registry ends the run with one line that names `workspace.json` and the remedy
- Rev: 2 — C17

### kernel.5 — One definition of what a scan reads

Every scan of project files skips the same floor of folders, a fixed list of names held in one place: the version-control store `.git`; the folders that the tools of common languages create inside a project to hold installed dependencies, environments and caches — `node_modules`, `.venv`, `venv`, `env`, `ENV`, `__pycache__`, `.pytest_cache`, `.ruff_cache` and `.hatch`, since the engine scans projects in any language; and, directly under the project root only, the build-output names `dist`, `build`, `target`, `temp` and `sandbox`. A folder not on the list is read. Every scan also applies the project's version-control ignore file (`.gitignore`) as version control reads it — later lines over earlier ones, a leading `!` negating, a leading `/` anchoring to the folder of the file, a pattern with a `/` matched against the whole path — through one shared reader; a linked folder is not followed. Every scan also leaves out the copy of the engine and the projections that a host keeps inside the project — the folders `.claude/skills/magicspec`, `.agents/skills/magicspec` and `.qwen/skills/magicspec` —, which are the engine and not the project's code, whatever the ignore file says.

- Accept: a fixture with ignored, negated and anchored entries gives the same file list to every scanning subcommand; a fixture that holds a committed copy of the engine under `.claude/skills/magicspec` gives a file list without it
- Rev: 2 — C19

### kernel.6 — One program, one version, for a whole invocation

A subcommand started by another is the same program, at the same version, as the one that started it; the engine never runs one invocation partly on one version and partly on another, and refuses to start on a version older than the oldest it supports, naming that version, before any subcommand runs.

- Accept: a subcommand started by another runs on the same version as its parent, and a version older than the oldest supported is refused with that version named

### kernel.7 — Shared access to the project's history

Reading the project's version-control state — whether it is a repository, the files changed since a point, the committed versions of a file — goes through one shared helper, and its absence is a finding, never a crash.

- Accept: a subcommand that reads history, run in a folder that is not a repository, completes and reports that history is unavailable

### kernel.8 — One writer at a time

A record that several runs read, change and write back at the same time — the live memory of a workspace, the project version with its changelog — is written by one run at a time behind a lock, and a lock left by a run that died is judged stale by its age and taken over.

- Accept: two concurrent writers of one guarded record both keep their change, and a lock older than its limit is taken over
- Rev: 2 — C18

### kernel.9 — One answer to which layout a workspace is on

Whether a workspace is a document set — its entry in the registry of workspaces carries `"format": "4"` — or a workspace of the 3.x layout, and whether a move between them is under way, is decided by one shared predicate that every subcommand asks; a workspace mid-move is named as such, never read as either layout. A workspace without the format is a workspace still to move: only the move to the document set and the analysis that writes its set read it, and every other subcommand names the move instead of reading it.

- Accept: a workspace whose entry carries the format, one without it, and one with moved files under its archive are told apart the same way by every subcommand that reads them; `check-prerequisites`, `finalize` and `resume-state` on a workspace without the format name `migrate --to 4` and read none of its files
- Rev: 2 — C27
- Was (rev 1): Whether a workspace is a document set — its entry in the registry of workspaces carries `"format": "4"` — or a workspace of the 3.x layout, and whether a move between them is under way, is decided by one shared predicate that every subcommand asks; a workspace mid-move is named as such, never read as either layout. Accept: a workspace whose entry carries the format, one without it, and one with moved files under its archive are told apart the same way by every subcommand that reads them

### kernel.10 — One rule for a token in force

A scan that matches tokens in text first takes out code spans, fenced blocks and quoted passages, through one shared step, so a token under quotation is never read as one in force; the shared readers of the checklist lines and the Canonical References table are each defined once.

- Accept: a unit address, a task identifier and a checklist line inside a fence are each ignored by every scan that reads them
- Rev: 2 — C27
- Was (rev 1): A scan that matches tokens in text first takes out code spans, fenced blocks and quoted passages, through one shared step, so a token under quotation is never read as one in force; the shared readers of the phase-workbook names, the checklist lines and the Canonical References table are each defined once. Accept: a registry name, a task identifier and a checklist line inside a fence are each ignored by every scan that reads them

### kernel.11 — One file of settings

Every setting a person may change to fit the engine to the project lives in one file of the state folder, `.magicspec/settings.json`: finalization (whether it runs, the version bump, the changelog entry, the version and changelog paths), the feedback channel, the semantic ranking of the memory index, the size thresholds of the audit, the switches of the always-on rules (the drift line, the cold-context resume check, the decision posture, the replan after a run), the record of the command in flight and its checkpoints, the refresh of the graph after a change of the state folder, and the commands shown beside the next step. A key that is absent takes its default; the environment variable of a setting, where one exists, outranks the file for one session; a key the engine does not know, and a value of the wrong kind, are each a pre-flight warning, the default standing for the wrong value. `settings` prints every setting in force, its value and where it came from — the file, the environment or the default —, and writes nothing. Settings that a registry of workspaces of an earlier engine still holds are moved into the file by `sync`.

- Accept: a fixture whose settings file turns the record of the command in flight off makes `checkpoint --start` write nothing and exit 0; `MAGIC_FINALIZE=0` beside `"finalization": {"enabled": true}` makes `settings` print the value off from the environment; an unknown key and a string where a boolean belongs each yield one pre-flight warning naming the key; `sync` on a registry holding `finalization` moves it into the settings file and leaves the registry without it, and a second run writes nothing
- Assumption: the state snapshots the request names are the record of the command in flight and its checkpoints — if wrong: the setting is given to the step the request meant, and the record keeps its present behaviour
- Rev: 1 — C28
