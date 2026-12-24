# Update — Install a Newer Engine

This document explains the Update workflow, the command that replaces the MagicSpec engine of your project by a newer one, and tells you what it leaves alone and how to go back.

## 1. Overview

The engine is one folder, `skills/magicspec/`, installed in a skills folder of your agent. `update` looks up the version that is published, and when it is newer than yours it replaces the folder and regenerates what the engine writes outside it: the always-on rule, the pre-commit hook, the readme of `.magicspec/` and the block of `.gitignore`.

**Triggers:** *"Update MagicSpec"*, *"Upgrade the engine"*, *"Is there a newer version of MagicSpec"*, *"Update the SDD"*, *"Restore the engine folder"*.

**Slash command:** `/magicspec update [edge] [--dry-run]`

> **Full implementation:** `skills/magicspec/workflows/update.md` — the engine reads this file before executing any steps.

Key Goals:

- **Proven before anything changes**: the new engine is unpacked outside your project and passes its own integrity check there first.
- **Always a way back**: the previous engine is kept, and an update that fails puts it back.
- **Your documents stay yours**: nothing of your workspaces under `.magicspec/` is changed.
- **Never older**: an engine newer than the one you ask for stays.

## 2. Arguments

| Input | Result |
| --- | --- |
| `/magicspec update` | the latest [release](https://github.com/cronusio/magicspec/releases/latest) |
| `/magicspec update edge` | the state of the branch `master`: newer than a release, and not released yet |
| `/magicspec update --dry-run` | with either: says what would be installed and changes nothing |

Without an agent, run the same from the project root: `node <skills folder>/magicspec/scripts/executor.js update`.

## 3. What It Decides

| Your engine | What happens |
| --- | --- |
| older than the published one | it is replaced |
| the same version, unchanged | nothing |
| the same version, with files that were changed, added or are missing | it is restored, and the report names the files; a file your project's `.gitignore` covers does not count as added, nor does one a system leaves in every folder (`.DS_Store`, `Thumbs.db`, `desktop.ini`) |
| any version, with a file missing that the command itself needs | nothing: the engine cannot start, says that it is damaged and names the file ([Where It Does Not Apply](#5-where-it-does-not-apply)) |
| newer than the published one | nothing; after `update edge` this is so until a release passes your version |

An engine you changed by hand is replaced as well, and your changes, files you added included, are in the copy that is kept. A link in the engine folder is in the copy as a link, and what it leads to is not touched. If your system refuses to make a link, the report names it and where it led.

## 4. Going Back

The report names the copy of the previous engine, `.magicspec/.cache/engines/{version}/`, which your version control ignores. In a project that is not set up, the copy is in a new folder of the system's temporary directory that belongs to you alone; move it if you want to keep it. To go back, replace what the engine folder holds with what the copy holds and run `init --host=<your hosts>` again. Copies are not removed for you: delete the ones you no longer need.

The place of the copy is printed before the first file is replaced. From then on a request to end the command, such as Ctrl+C or a time limit of the host, waits until the report is printed: a few seconds later the engine folder and your project are whole, and you have the prompt back. Before that line it ends the command at once, and nothing has changed. If the run was ended in a way that cannot wait and printed no report, the engine folder may be incomplete: put the files of that copy in place of what it holds and run `init` again. A folder named `partial-…` beside the copies is one that was cut short: delete it.

An update that fails, whatever stands in its way, leaves the engine as it was. When another program holds a file of the engine folder or works in one of its folders, or you may not write there, the last line names what is blocked, and nothing was replaced: close that program and run the command again. When the published engine does not arrive, because an address does not answer or an answer breaks off part-way, the last line names that address and the reason. Only when a file could not be put back does the last line say that the engine is not whole; it names the files and the copy to take them from.

One update at a time replaces an engine. A second one, from another session or another project that shares the engine, changes nothing and says that another is running; when it starts in the moment its own files are being replaced, Node.js answers instead that it cannot find a module. Wait for the report of the first. An update that was killed does not block the next one. Only one killed on another machine, with the engine on a shared disk, does so for ten minutes; if you know that it no longer runs, delete the file the message names, `.magicspec-update.lock` beside the engine folder.

If the report names a temporary folder that could not be removed, the update is done all the same; delete that folder when no program holds it.

After an update, start a new session, since the open one still holds the rules of the previous engine. Then run `/magicspec analyze` when ready: until it runs, every command opens with one line noting that the engine changed, and carries on.

## 5. Where It Does Not Apply

- **A plugin installation** is updated by the agent that installed it: `/plugin update magicspec@magicspec` in Claude Code, `codex plugin marketplace upgrade` in Codex.
- **An engine too damaged to start** — a file is missing that the command needs — stops with a line that says so. Replace it by the prompt or the steps of the [readme](../README.md#-updating).
- **An engine older than this command** has no `update`: use the prompt or the steps of the [readme](../README.md#-updating) once.
- **The engine's own repository** is brought up to date with git.
- **An engine shared by several projects**, installed outside this one, is updated for all of them; run `init --host=<your hosts>` in the others.

The command asks only GitHub, and only when you run it; it sends nothing of your project. Behind a proxy, set `NODE_USE_ENV_PROXY=1` beside `HTTPS_PROXY`, on a Node.js release that supports it.

## Sync Note

Synchronized with engine workflows on 2026-12-24 (v4.1.264).
