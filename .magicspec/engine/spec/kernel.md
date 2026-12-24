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

The project root is a root given explicitly, else the nearest folder upward from where the runner was started that holds the state folder, else the nearest that is the project's version-control root, else the starting folder; a subcommand started from a subfolder acts on the same project. The state folder is found by its one name. The folders the engine itself keeps at the root of the state folder — the graph and the caches — are named with a leading full stop, which no workspace name has, so that a workspace can never share its name with one of them and the engine's folders stay out of the way of a person listing the records.

- Accept: a subcommand started from a nested subfolder of a fixture project reports and writes the same paths as one started at its root; after `export-wiki` the folders the engine added at the root of the state folder all begin with a full stop
- Rev: 3 — C32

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

A record that several runs read, change and write back at the same time — the live memory of a workspace, the project version — is written by one run at a time behind a lock, and a lock left by a run that died is judged stale by its age and taken over.

- Accept: two concurrent writers of one guarded record both keep their change, and a lock older than its limit is taken over
- Rev: 3 — C93

### kernel.9 — One answer to whether a folder is a workspace

A folder of the state folder is a workspace when the registry of workspaces registers its name, and one shared predicate decides it for every subcommand that asks. A folder the registry does not register is named as such and none of its files is read.

- Accept: `check-docs` and `analyze-coverage` on a folder the registry does not register print the one line that says so and exit 0, reading nothing of it
- Rev: 3 — C32

### kernel.10 — One rule for a token in force

A scan that matches tokens in text first takes out code spans, fenced blocks and quoted passages, through one shared step, so a token under quotation is never read as one in force.

- Accept: a unit address and a task identifier inside a fence are each ignored by every scan that reads them
- Rev: 3 — C27

### kernel.11 — One file of settings

Every setting a person may change to fit the engine to the project lives in one file of the state folder, `.magicspec/settings.json`: finalization (whether it runs, the version bump, the version and changelog paths), the feedback channel, the semantic ranking of the memory index, the size thresholds of the audit, the switches of the always-on rules (the drift line, the cold-context resume check, the decision posture, the replan after a run), the record of the command in flight and its checkpoints, the refresh of the graph after a change of the state folder, the commands shown beside the next step, the advice on a new session and a model with the context size past which a new session is advised and the model names it uses, and who builds a task of `run`. A key that is absent takes its default; the environment variable of a setting, where one exists, outranks the file for one session; a key the engine does not know, and a value of the wrong kind, are each a pre-flight warning, the default standing for the wrong value. `settings` prints every setting in force, its value and where it came from — the file, the environment or the default —, and writes nothing. The registry of workspaces holds no setting, and none is read from it.

- Accept: a fixture whose settings file turns the record of the command in flight off makes `checkpoint --start` write nothing and exit 0; `MAGIC_FINALIZE=0` beside `"finalization": {"enabled": true}` makes `settings` print the value off from the environment; an unknown key and a string where a boolean belongs each yield one pre-flight warning naming the key; a `finalization` key in the registry of workspaces changes nothing
- Assumption: the state snapshots the request names are the record of the command in flight and its checkpoints — if wrong: the setting is given to the step the request meant, and the record keeps its present behaviour
- Rev: 5 — C119

### kernel.12 — What the host recorded of a session

The size of the context, in tokens, and the model of the session the engine is called from are read in one place, from the record the host itself keeps, and nothing else of that record is kept. A host that keeps none, a record that cannot be read and a call outside a session give no answer: never an error and never an estimate.

- Accept: with a record whose last answer of the main conversation was given 200 thousand tokens the reader gives that size and the model, an answer of a subagent written after it being passed over; with no record, and with one that holds no readable line, it gives nothing
- Rev: 1 — C119

### kernel.13 — A check of a role is run by its name

`role-check` starts a check of a role card by the name of the card and its own, and hands it the values that follow. It runs only a check that the card's table names and the card's folder holds, prints what the check answers, and ends in failure when a value does not pass or cannot be read. Without a check it lists those of the card, without a card those of every card. It writes nothing.

- Accept: a check of a fixture card runs with its values and its failure ends the command in failure; a card with no checks, an unknown card, a check its table does not name and a name that leaves the folder are each refused with one line that lists what there is; with no argument every check is listed with its card
- Rev: 1 — C120

### kernel.14 — A request to end reaches the subcommand

The runner ends when its subcommand has ended and never before it. A request to end that reaches the runner — from the keyboard, a closed terminal or a host whose time limit has passed — reaches the subcommand, which ends at once or, where it holds the request back, when the step it must not leave half done is over. The runner then ends as its subcommand did: with its exit status, or, when the request ended the subcommand, as a program this request ended.

- Accept: on a system where a program can catch the request, one sent to the runner alone while a subcommand holds it back leaves the runner in place until that subcommand has ended, and gives its exit status; one the subcommand does not hold back ends both, and the caller sees an end by that request
- Rev: 1 — C152

### kernel.15 — A record held for a moment is written all the same

Another program — a virus scanner, an indexer, an editor — may hold a file for a moment, in which the system refuses to write it, or refuses even to read it. A record that the engine keeps from one command to the next and cannot derive again is then changed all the same: reading it, writing it and removing it are each tried again for about a second, and only then told as failed, with the file and the reason and with its old content whole. That holds too where the other program leaves the file open to others and refuses only a change of its content: the attempt does not empty the file. And it holds where the other program lets the content be written and refuses only that the file become shorter, as one does that has the file mapped into its memory: what was written is taken back, so that no file is left with the new text before the end of the old. The same is true of each file that the engine changes and a person writes as well — the instructions and the ignore file of the project, a file that carries the version, a documentation file, the registry of workspaces —, whether or not it is waited for. A record counts as absent only when it is not there: a command that the system does not let read one that is there puts nothing in its place, and a command that only shows what the records hold goes on without that one. These records are the live memory and the goal of a workspace, its changes, its map and the units it rewrites when a milestone is recorded, the version of the project, what the last finalization saw, the record of a command in flight, the feedback notes and the allowances of the project scripts; a readme that a person wrote in the state folder (bootstrap.8) is kept by the same rule. What a command does when such a step fails for good stays as its own unit states it. What can be built again from the documents — the index, the graph, the wiki, a pack — is outside this rule, and so is a write that ends in its middle, on a full disk or with the computer.

- Accept: with each of these records held for half a second, once against writing alone and once against reading as well, the command that changes it changes it and ends as it does without the hold, a record of a command in flight that is to be removed included; with each of them held against reading for as long as the command runs, the command names the file and the reason, and the file is byte for byte as it was; with each of them, and with the instructions of the project, its ignore file and a file that carries the version, open to reading and refusing every change of its content for as long as the command runs, the command that changes it says why it could not and the file is byte for byte as it was; with the live memory, the instructions of the project and a file that carries the version, each of which the command makes shorter, open to every change but that for as long as the command runs, the command exits non-zero and names the file, the file is byte for byte as it was, and the same command without the hold then ends as an undisturbed one does; with the version of the project held so, the finalization exits non-zero; with the record of a command in flight of one workspace held so, `resume-state` still prints the line of the live memory of each
- Assumption: a second is longer than a scanner or an indexer holds a small file and short enough to wait for — if wrong: the time is changed in one place
- Rev: 4 — C189
