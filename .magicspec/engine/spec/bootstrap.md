# bootstrap — Setting a project up and taking the engine out

Depends on: kernel, templates, constitution, diagnostics

## Purpose

Brings a project onto the engine — the state folder, its first workspace, what each host needs to find the engine, the pre-commit hook — chooses the workspace a command acts on, creates further workspaces, and removes everything the engine put outside its folder.

## Requirements

### bootstrap.1 — Initialization creates only what is missing

`init` creates the state folder with the registry of workspaces, from its form, and the folder of the first workspace, registered in the document set format and holding only its live state — written from its form with the one line `- Next: none`, so version control keeps the folder — for the first `spec` to write its documents; it creates no global registry, no global constitution and no context file. A file that already exists is left as it is, so a second run writes nothing.

- Accept: `init` in an empty folder creates the registry of workspaces and the folder of the first workspace with the format set and only its live state, and nothing else in the state folder; a second run reports nothing created and changes no byte; on that project the pre-flight, `status`, `sync` and the graph run with no finding about a missing registry or constitution
- Rev: 2 — C4
- Was (rev 1): `init` creates the state folder with the registry of workspaces, the global registry and the constitution, and the first workspace with its registry and its folders for specifications, tasks and archived tasks, each from its form; a file that already exists is left as it is, so a second run writes nothing. Accept: `init` in an empty folder creates those files and folders, and a second run reports nothing created and changes no byte

### bootstrap.2 — What a host needs to find the engine

For each host named on the command line, `init` writes the always-on rule generated from `constitution` and the folder link — a symbolic link to a folder, a junction on Windows — that makes the skill folder reachable, removes the per-command entries an earlier installation left, and writes no command entry. An unknown host name, or a source that cannot be read, stops the run before anything is written; a file at a projection path without the engine's marker is left alone and reported.

- Accept: `init` with a host writes the rule with its marker and the skill link, leaves a same-named file without the marker untouched, and an unknown host name writes nothing

### bootstrap.3 — Advice on version control

`init` prints the lines that keep the engine and its projections out of version control, and, when the engine lies inside the project, the one line that stops version control from converting the line endings of a committed engine, which would change its fingerprints and fail the integrity check.

- Accept: the printed advice names the engine folder and each projection written

### bootstrap.4 — The pre-commit hook

In a project under version control, `init` installs a pre-commit hook that runs the engine's integrity check. The hook carries the engine's marker, never overwrites a hook of the project's own, finds the engine where it was at install time, and when the engine has been moved or removed says so once and lets the commit through. A failed installation is a finding, not a failure of `init`.

- Accept: the installed hook runs the integrity check; a foreign hook is reported and kept; with the engine folder removed a commit succeeds and prints one line

### bootstrap.5 — The workspace a command acts on

`resolve-workspace` chooses the workspace and states the signal that chose it, in this order: an explicit argument, the environment, the paths the request names matched against each scope, the topic of the request, the workspace with work in flight, the registry's default, and the workspace whose scope covers the most files. It writes nothing and never creates a workspace; with more than one workspace it prints one routing line with the override.

- Accept: a fixture with two workspaces resolves a request naming a path in the second workspace's scope to the second, with the paths signal, and an explicit argument overrides every other signal

### bootstrap.6 — Creating a workspace is atomic

`create-workspace` validates the name, registers the workspace in the document set format and creates its folder with only its live state, as `init` writes it, for the first `spec`; when any step fails the earlier steps are undone, so the registry never names a workspace without its folder.

- Accept: a created workspace is registered with the format set and its folder holds only its live state; a creation whose folder step fails leaves the registry byte-identical to before
- Rev: 2 — C4
- Was (rev 1): `create-workspace` validates the name, registers the workspace and creates its folder tree; when any step fails the earlier steps are undone, so the registry never names a workspace without its folder.

### bootstrap.7 — Taking the engine out

`remove` deletes exactly the projections that carry the engine's marker, the hook it wrote and, when it lies inside the project, the engine folder; the state folder and every file without the marker stay. A dry run lists what would go and deletes nothing.

- Accept: after `remove`, the state folder and an unmarked file at a projection path are unchanged, and the dry run changes no byte
