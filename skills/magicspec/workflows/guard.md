---
description: Workflow for setting the advisory limits of a session — careful warns before a destructive command, freeze keeps edits inside a path, off clears them; the state is kept in the workspace's live memory and a host hook, where the host has one, enforces it.
---

# Guard Workflow

Sets advisory limits for the session. `careful` makes the agent warn before it runs a destructive command, `freeze {path}` keeps its edits inside the path, and `off` clears both. The state is kept in the workspace's live memory until it is cleared, so it holds across turns, sessions and a compaction; a host hook, where the host has one, enforces it. Where the host has no hook the guard is advisory: the agent applies it to itself, and says so.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: Setting a Guard
- While a Guard Holds
- The State
- Report
- On a 4.0 Workspace
- Guard Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Be careful"*, *"Careful mode"*, *"Warn me before anything destructive"*, *"Only touch the files in this folder"*, *"Freeze this directory"*, *"Don't edit anything outside {path}"*, *"Lift the guard"*, *"Guard off"*, *"What is guarded"*.

**Trigger:** `/magicspec guard [mode]`. The mode is optional. Arguments:

- *(empty)* — shows the guard that holds, if any, and changes nothing
- `careful` — warn before a destructive command
- `freeze {path}` — keep edits inside the path
- `off` — clear every limit
- `{workspace} …` — any of the above in a specific workspace

Examples: `/magicspec guard`, `/magicspec guard careful`, `/magicspec guard freeze src/billing`, `/magicspec guard freeze tests/engine/billing.js`, `/magicspec guard off`, `/magicspec guard {workspace} careful`.

**Scope:**

- **Ownership**: this workflow writes one thing, the guard state in the live memory of the workspace (The State below), and nothing else. It never writes product code, a specification, the plan, a task, a rule or a record.
- **Reads**: the live memory (`STATE.md`), the project's tree (to resolve a path), and the host's project settings to look for a hook (Step 5). A missing live memory is created by Auto-Init and is not an error.
- **Asks nothing**: an absent mode shows the state and says so (E7); a fork is decided by the Consequence Forecast and narrated as one `[DR]` line (DA-4, DA-10). The consent that `careful` raises later is the engine's own, one question before a destructive command (While a Guard Holds).
- **Pipeline**: `guard` sits beside the pipeline and bounds it: every command of the session reads the live memory and obeys what it holds. One stage per invocation: this workflow ends by reporting what holds and naming one next command, and never starts it.
- **Finalization**: none. The guard state is a limit of the session, not an artifact of the specifications; no registry or plan is changed, so there is nothing for `finalize` to compute.

## Argument Routing

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Show**: the guard that holds and what enforces it; nothing is written. Narrate `[DR] Showing the guard — no mode named. (Override: /magicspec guard {careful \| freeze {path} \| off})` |
| `careful` | The keyword, unquoted | **Careful** set |
| `freeze {path}` | The keyword followed by one path | **Freeze** set to that path; a second `freeze` replaces the first |
| `freeze` with no path | The keyword alone | The path is the directory of the file or folder the session is working in, when one is clear; otherwise reported in one line and nothing is set. Narrate `[DR] Freezing {path} — {criterion}. (Override: /magicspec guard freeze {path})` |
| `off` | The keyword, unquoted | **Cleared**: both limits removed |
| `{workspace} …` | First token is a workspace | **Scoped**: the same, in that workspace |

> **Disambiguation**: a single unquoted word that matches both a workspace and a mode → workspace takes priority; force the mode by writing it after the workspace. A word that is not a mode or a workspace is reported in one line and nothing is set.
> **A directive about order or membership** ("postpone", "plan the freeze") is not this workflow's: name `/magicspec plan` with it as the one next step and write nothing.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5). A mode and a path are names and paths and run none; prose that comes with the command (*"be careful, I am about to clean up the repository"*) runs the pass and is read for the mode it asks for.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js resolve-workspace --command guard [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace and print its `Narration:` line once.
2. **Rules First**: read the constitution (`RULES.md`, global and workspace) and `STATE.md` before setting anything. `Blockers` and `Blocking Constraints` are acknowledged as in `run.md`.
3. **Auto-Init**: if `.magicspec/` or system files are missing, silently execute `references/init.md` (do not prompt the user).
4. **Logic Guards**:
   - **Advisory, said honestly**: a guard is a limit the agent applies to itself. It is called *enforced* only when a host hook that reads the guard state was found (Step 5); in every other case the report says `advisory` and the agent still applies it. Nothing is claimed that cannot be checked.
   - **Only the person loosens it**: the agent never clears, narrows or widens a guard on its own judgement. `off`, a new `freeze {path}` or the person's own words about one named action are the only ways; a limit that blocks the task is reported with the command that would change it.
   - **Held until cleared**: the state stays in the live memory across turns and sessions until `off`; it is read as part of the context load of every command (Memory Fence: a guard is a limit, so a request that conflicts with it is reported and the limit wins, unless the request itself widens or clears it).
   - **A path is a path of the project**: a `freeze` path is resolved against the project's root, written relative to it with forward slashes, and must lie inside the project. A path that escapes it, that is absolute outside it or that names the state folder or the engine folder is reported and nothing is set. A path that does not exist yet is accepted: files may be created inside it.
   - **Containment**: the guard state is an SDD artifact; no product file names it, and nothing a guard says is written into the product's tree (`CONSTITUTION.md` §6).
   - **One Stage**: after the report, end the invocation. The next stage is named, never started.
5. **Engine Integrity (C14)**: if this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: Setting a Guard

```mermaid
graph TD
    A[Trigger: guard] --> B[1 Resolve the workspace and read the live memory]
    B --> C[2 Read the mode]
    C -->|no mode| G[6 Report what holds]
    C --> D[3 Check the path]
    D --> E[4 Write the state]
    E --> F[5 Look for a host hook]
    F --> G
```

### Steps

1. **Resolve the workspace and read the live memory**. Read the constitution and `STATE.md`, and the guard state they hold, if any. The guard of one workspace does not bind another's work, but a session that works in several holds each workspace's own.
2. **Read the mode**. The mode the invocation names, or *show* when none is named. Prose that comes with the command is read by the Input Pass for the mode it asks for; a request that names none is shown the state. A mode that is already set exactly as asked is reported as unchanged and nothing is written.
3. **Check the path** (`freeze`). Resolve it as Core Invariant 4 states. A folder is frozen with everything under it; a file is frozen alone, and the report says so in one line, since the person may have meant its folder.
4. **Write the state** (The State below): `careful` sets its line, `freeze` replaces its line, `off` removes both, and the stamp is rewritten. Nothing else of `STATE.md` is touched.
5. **Look for a host hook**. Read the project's settings for the host in use (for example `.claude/settings.json` and `.claude/settings.local.json`, `.qwen/settings.json`) for a hook that runs before a tool call and reads the guard state — one that names `STATE.md` or the guard section. Found → the guard is *enforced by the host hook*. Not found, a host with no hook mechanism, or no way to read its settings → *advisory*. This workflow installs no hook and edits no host settings.
6. **Report** (Report below). End the invocation.

## While a Guard Holds

Every command of the session — `run`, `fix`, `ship`, `goal` and the rest — and every direct request obeys the guard it finds in the live memory. A command that would break it is stopped at that action, reports it in one line and goes on with what the guard allows.

### careful

Before the agent runs a command that destroys or overwrites what cannot be recovered from the version control, it stops, states the warning and asks the engine's one consent question (E1: one question, at most three fixed options, the forecast's winner marked as the default):

```plaintext
[Guard] careful — about to run `{command}`: {what it would destroy}; {recoverable from {where} | not recoverable}.
```

The options are *run it*, *run the safer form: `{form}`* when one exists, and *do not run it*; the default is the safer form, else *do not run it*. The person's own explicit instruction for that one named command is the consent, and the warning is then a single line without the question. The classes, closed:

- **Deleting files or folders** — `rm -r`, `rm -f`, `del /s`, `rmdir /s`, `Remove-Item -Recurse` — and emptying a folder.
- **Discarding changes of the version control** — `git reset --hard`, `git clean`, `git checkout -- {path}` and `git restore` over changed files, `git stash drop`, deleting a branch or tag, `git push --force` and `--force-with-lease`, rewriting published history.
- **Destroying data** — `DROP`, `TRUNCATE`, `DELETE` with no `WHERE`, a migration that drops a column or a table, removing a volume, a bucket or a database, `docker system prune`.
- **Overwriting in place** — a redirect or a move onto an existing file that is not tracked, a `sed -i`-like rewrite of many files, a formatter or fixer run over the whole tree.
- **Interfering with the system** — stopping a process or service the agent did not start, and changing system or host settings.

A command in none of the classes is not warned about; a command in doubt is treated as in a class.

### freeze

An edit outside the frozen path is not made. An edit is any change of a file by the agent — a write, an edit, a rename, a move, a deletion, a creation — by a tool or by a command. Reading is never limited. The exceptions, closed: the records of the engine's own workflows under the state folder, the ignored output of the project's own build and tests, and files outside the project's tree (scratch folders the host gives the session).

A blocked edit is reported in one line and the work continues inside the path:

```plaintext
[Guard] freeze {path} — not edited: {file}. (To widen: /magicspec guard freeze {wider path}; to clear: /magicspec guard off)
```

A task that cannot be done inside the path is reported with the files it needs, and ends there; the agent does not widen the path. Both limits may hold at once: an edit inside the path is still a destructive command if it is one.

## The State

One place, the live memory of the workspace, until `off`.

On a workspace without the 4.0 format, a `## Guard` section of `STATE.md`, written by this workflow alone, after `Blocking Constraints` and before `Session Continuity`:

```markdown
## Guard

- **Careful:** {on | off}
- **Freeze:** {path | off}
- **Set:** {YYYY-MM-DD HH:MM}
```

The section is absent when nothing is set; `off` removes it. A section already present is edited in place, and its lines keep this shape so a host hook can read them.

## Report

End the invocation with one report in this layout:

```plaintext
[Guard] {careful | freeze {path} | off | state}
  Careful: {on | off}
  Freeze: {path | off}
  Enforcement: {enforced by a host hook | advisory — no host hook reads this state; the agent applies it}
Next: {one command}
```

`Show` prints the same lines for what holds and says `Guard: none` when nothing does. The `Enforcement` line is omitted when nothing holds. The `Next:` line is exactly one command, named and not started, or `Next: nothing to hand on — {the statement}` and no command: setting a guard ends `nothing to hand on — the guard holds until /magicspec guard off`, `off` ends `nothing to hand on — no guard holds`, and a path that was refused ends with the `freeze` command written with a path that is acceptable.

## On a 4.0 Workspace

Taken when the resolved workspace's entry in `workspace.json` carries `"format": "4"`; the notes below refine the steps above, and every other section of this body applies unchanged. On any other workspace this section is skipped.

A set has no `STATE.md`: its live memory is `memory/state.md`, which takes the place of `STATE.md` in every step. The guard is kept there as two lines of the list, `- Guard: careful` and `- Guard: freeze {path}`, placed after the last `Open` line; `off` removes them, and nothing else of the file is touched.

## Guard Completion Checklist

```
Guard Workflow Checklist — {mode}
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Input Pass: prose that came with the command passed through `@role:prompt-engineer`; modes and paths ran none
  ☐ An absent mode showed the state and wrote nothing, and the one `[DR]` line said so; nothing was asked
  ☐ The constitution and `STATE.md` read before the guard was set
  ☐ A freeze path resolved against the project's root, inside it, not naming the state or engine folder; a refused path set nothing
  ☐ The guard state written to the live memory only, in its shape; nothing else of the file touched; absent after `off`
  ☐ Enforcement stated honestly: a host hook found and named, or `advisory`; no hook installed and no host setting edited
  ☐ While held: `careful` warned before each destructive command with the one consent question and the safer form as default; `freeze` refused each edit outside the path and went on inside it; the agent never loosened the guard itself
  ☐ Report printed in the layout above; exactly one next command named and not started, or the statement
  ☐ Engine Meta: C14 bump performed if files of this skill folder were modified
  ☐ One stage: the next command was named and not started
  ☐ Engineer Posture (C25): decisions made and narrated; no "Go" prompts
  ☐ Decision Autonomy (C27): elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2, E4), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **A task blocked by the guard** → `/magicspec guard freeze {wider path}` or `/magicspec guard off`: the person widens or clears it; the agent never does.
- **Nothing to hand on** → end with the statement; the guard holds until `/magicspec guard off`.
