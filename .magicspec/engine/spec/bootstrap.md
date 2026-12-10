# bootstrap — Setting a project up and taking the engine out

Depends on: kernel, templates, constitution, diagnostics

## Purpose

Brings a project onto the engine — the state folder, its first workspace, what each host needs to find the engine, the pre-commit hook — chooses the workspace a command acts on, creates further workspaces, and removes everything the engine put outside its folder.

## Requirements

### bootstrap.1 — Initialization creates only what is missing

`init` creates the state folder with the registry of workspaces and the settings file of kernel.11, each from its form, the readme of bootstrap.8 and the folder of the first workspace, registered in the document set format and holding only its live state — written from its form with the one line `- Next: none`, so version control keeps the folder — for the first `spec` to write its documents; it creates no global registry, no global constitution and no context file. A file that already exists is left as it is — the readme is rewritten only as bootstrap.8 states —, so a second run writes nothing. A workspace folder that still holds the records of the earlier layout is left as it is: `init` writes no live state into it, since the move to the document set is `migrate`.

- Accept: `init` in an empty folder creates the registry of workspaces, the settings file, the readme and the folder of the first workspace with the format set and only its live state, and nothing else in the state folder; a second run reports nothing created and changes no byte; on that project the pre-flight, `status`, `sync` and the graph run with no finding about a missing registry or constitution; `init` over a folder that holds the earlier layout's records writes no `memory/state.md` into it
- Rev: 5 — C28
- Was (rev 4): `init` creates the state folder with the registry of workspaces, from its form, the readme of bootstrap.8 and the folder of the first workspace, registered in the document set format and holding only its live state — written from its form with the one line `- Next: none`, so version control keeps the folder — for the first `spec` to write its documents; it creates no global registry, no global constitution and no context file. A file that already exists is left as it is — the readme is rewritten only as bootstrap.8 states —, so a second run writes nothing. A workspace folder that still holds the records of the earlier layout is left as it is: `init` writes no live state into it, since the move to the document set is `migrate`. Accept: `init` in an empty folder creates the registry of workspaces, the readme and the folder of the first workspace with the format set and only its live state, and nothing else in the state folder; a second run reports nothing created and changes no byte; on that project the pre-flight, `status`, `sync` and the graph run with no finding about a missing registry or constitution; `init` over a folder that holds the earlier layout's records writes no `memory/state.md` into it

### bootstrap.2 — What a host needs to find the engine

For each host named on the command line, `init` writes the always-on rule generated from `constitution` and the folder link — a symbolic link to a folder, a junction on Windows — that makes the skill folder reachable, removes the per-command entries an earlier installation left, and writes no command entry. When the engine folder is a host's plugin installation — it lies in a host's store of installed plugins, which every update of the plugin replaces by a folder of another name — the host loads the skill from the plugin, so `init` writes no folder link for any host, says so, and prints no ignore line for one; the rule is written as for any installation. The hosts are Claude Code, Codex, Qwen Code and Antigravity, which reads the skills of `.agents/skills` and the instruction file `AGENTS.md` as Codex does. An unknown host name, or a source that cannot be read, stops the run before anything is written; a file at a projection path without the engine's marker is left alone and reported.

- Accept: `init` with a host writes the rule with its marker and the skill link, leaves a same-named file without the marker untouched, and an unknown host name writes nothing; with the engine folder in a host's plugin store, `init` writes the rule and no link, reports the plugin and prints no ignore line for a skill link; `--host=antigravity` writes the pointer block of `AGENTS.md`
- Rev: 2 — C14

### bootstrap.3 — Advice on version control

`init` prints the lines that keep the engine and its projections out of version control, and, when the engine lies inside the project, the one line that stops version control from converting the line endings of a committed engine, which would change its fingerprints and fail the integrity check. `init` writes those lines itself, as one block of `.gitignore` that it creates or replaces in place on every run, repeating no line the file holds elsewhere; it leaves the file alone in the engine's own repository and leaves the engine folder out of the block when `.gitattributes` names it as committed.

- Accept: the printed advice names the engine folder and each projection written; `init` on a project with a `.gitignore` holding some of the lines adds one block with the rest, a second run changes no byte, and a `.gitattributes` line for the engine folder takes that folder out of the block
- Rev: 2 — C20

### bootstrap.4 — The pre-commit hook

In a project under version control, `init` installs a pre-commit hook that runs the engine's integrity check. The hook carries the engine's marker, never overwrites a hook of the project's own, finds the engine where it was at install time, and when the engine has been moved or removed says so once and lets the commit through. A failed installation is a finding, not a failure of `init`.

- Accept: the installed hook runs the integrity check; a foreign hook is reported and kept; with the engine folder removed a commit succeeds and prints one line

### bootstrap.5 — The workspace a command acts on

`resolve-workspace` chooses the workspace and states the signal that chose it, in this order: an explicit argument, the environment, the paths the request names matched against each scope, the topic of the request, the workspace with work in flight, the registry's default, and the workspace whose scope covers the most files. It writes nothing and never creates a workspace; with more than one workspace it prints one routing line with the override. On a document set the work in flight is a `- Now:` line of its live state that names a task. A workspace of the 3.x layout is not worked on: for every command but `migrate` and `help`, and but the analysis of a workspace whose folder holds `next/`, the choice stops the run with one line naming `migrate --to 4`.

- Accept: a fixture with two workspaces resolves a request naming a path in the second workspace's scope to the second, with the paths signal, and an explicit argument overrides every other signal; a document set whose live state holds `- Now: M1.T1` resolves with the work-in-flight signal when the default is another workspace; a command on a workspace whose entry carries no format exits 1 with a line naming the move, while `migrate`, `help` and the analysis of such a workspace holding `next/` pass
- Rev: 3 — C26

### bootstrap.6 — Creating a workspace is atomic

`create-workspace` validates the name — refusing one that a file system reserves for a device (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`, in any letter case), which would lose what is written under it, and one that differs from a registered name only in letter case, which it names as that workspace —, registers the workspace in the document set format and creates its folder with only its live state, as `init` writes it, for the first `spec`; when any step fails the earlier steps are undone, so the registry never names a workspace without its folder, and the line that says how to undo a creation holds only what works in the project as it stands.

- Accept: a created workspace is registered with the format set and its folder holds only its live state; a creation whose folder step fails leaves the registry byte-identical to before; `--name=con` and `--name=Aux` exit 1 and write nothing, `--name=Shop` beside a registered `shop` is refused as `shop`; the undo line printed in a project with no version control names no command of it
- Rev: 3 — C17

### bootstrap.7 — Taking the engine out

`remove` deletes exactly the projections that carry the engine's marker, the hook it wrote and, when it lies inside the project, the engine folder; the state folder — its readme (bootstrap.8) included — and every file without the marker stay. A dry run lists what would go and deletes nothing.

- Accept: after `remove`, the state folder with its readme and an unmarked file at a projection path are unchanged, and the dry run changes no byte
- Rev: 2 — C10

### bootstrap.8 — The readme of the state folder

`init` writes at the root of the state folder a readme, from its form, for a person who meets the folder without knowing the engine — someone who has just obtained the project's files. It says that the folder holds the records of the project's specification-driven development, kept by the engine, which it names and describes in one sentence; what the records are for, and that the product's build, tests and packaging do not use them; that the records are changed through the engine's commands; where the engine is published — the one address of its repository that the engine folder states, which diagnostics.6 also uses; and how to begin: an installation in one sentence — the release to download, its folder placed with the host's skills, the command that sets the project up and keeps these records as they are — with a link to the installation guide of the repository's readme (community.1) for each host's details instead of a copy of it, and the commands that brief a session and list the others. It names no engine version, no workspace and nothing of the project, so every project on one engine holds the same text. Unlike a projection, the readme lies in the state folder and is kept under version control with the records. It carries the engine's readme marker: a readme without it belongs to the project and is left byte-identical and reported, and a readme with it whose text differs from the form's is rewritten, so the text follows the installed engine; the readme says how to keep a text of one's own in its place. In that comparison a line ends at a line feed, or at a carriage return followed by a line feed, so a copy whose line endings version control changed on checkout is not rewritten; every line written ends with a line feed. When the engine folder states no repository address, no readme is written and a finding says so.

- Accept: `init` in an empty folder writes the readme with the marker and the repository address of the engine folder, and a second run changes no byte; a readme without the marker is left byte-identical and reported; a marked readme whose text differs from the form's is rewritten to it, and one that differs only by a carriage return before each line feed is left byte-identical; with the address taken out of the engine folder no readme is written and one finding is recorded
- Assumption: the readme is in English, as every text the engine ships, whatever the language of the project — if wrong: the form gains one translation per language and a setting of the registry of workspaces chooses it
- Assumption: the engine keeps the readme in step with the installed engine instead of writing it once — if wrong: `init` and `sync` write it only when it is missing, and a project keeps the text it was first given
- Assumption: every project gets the readme and no setting turns it off; a project that wants another text keeps its own file in its place, without the marker — if wrong: the registry of workspaces gains a setting that `init` and `sync` read
- Rev: 1 — C10
