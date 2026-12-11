# MagicSpec

Specification-Driven Development for AI coding agents. MagicSpec makes the agent settle what to build before it writes code, and keeps the specification, the plan and the code in step. It is one skill of Markdown workflows and Node.js scripts and works with any language or stack.

## Install

In Claude Code: `/plugin install magicspec --marketplace cronusio/magicspec`. Other agents: see <https://github.com/cronusio/magicspec#-installation>.

## Use

Type the command in your agent:

- `spec` writes a specification from an idea.
- `plan` and `task` order the work and break it down.
- `run` builds it and checks the result; `goal` carries a goal through all of these.
- `resume`, `fix`, `review`, `ship`, `docs` and `status` continue, repair, judge, deliver, document and report.
- `help` lists every command.

In Claude Code the commands are `/magicspec:<command>`; in Codex `$magicspec <command>`; in Antigravity `/magicspec <command>`.

## Requirements

Node.js 22 or newer. `git` for the commands that read the history or commit. The GitHub CLI `gh` only if you submit a report about the engine.

## What it runs and writes

- The scripts in `scripts/` run with Node.js on your machine. They install no package and add nothing to your project's build.
- The first command creates a `.magicspec/` folder in your project, which holds specifications, the plan, tasks and live state. In a git repository it also installs a `pre-commit` hook that checks the engine's integrity; a hook that MagicSpec did not write is left alone.
- `init` adds a block to `.gitignore`. `init --host=<name>` also writes the always-on rule your agent reads (a rule file, or a block in `AGENTS.md`).
- The workflows change your project's files when you ask for it: `run` and `fix` edit code, `ship` commits and pushes, each as the command says.
- `remove` takes out what `init` wrote outside `.magicspec/` and leaves your records.

## What it sends

MagicSpec has no telemetry and no server of its own. Your project's text leaves your machine only in these ways:

- Your AI agent sends what it reads to its model provider, under that provider's terms.
- `feedback submit` opens an issue in the MagicSpec repository through your own signed-in `gh`, only for a draft you were shown in full and approved. The channel can be limited to drafts or turned off (`feedback.channel`).
- Semantic search of the project's records is off unless you configure an embeddings provider in `.magicspec/workspace.json`; then sections of those records and your queries are sent to that address.

Privacy statement: <https://github.com/cronusio/magicspec/blob/master/PRIVACY.md>. Source, guides and issues: <https://github.com/cronusio/magicspec>. License: MIT.
