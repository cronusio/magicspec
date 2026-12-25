# 🪄 MagicSpec

**Specification-Driven Development (SDD) for AI coding agents.**

MagicSpec adds a structured pipeline — *Thought → Spec → Plan → Task → Run → Code* — to any project, whatever its stack. It is one skill of Markdown workflows and Node scripts that makes the agent (Claude Code, Codex, Qwen Code and others) settle what to build before it writes code, and keeps the specification, the plan and the code in step.

```plaintext
💡 Idea  →  📋 Specification  →  🗺️ Plan  →  ✅ Task  →  ⚡ Run  →  🚀 Code
```

## 📦 Installation

The engine needs **Node.js 22 or newer** to run its scripts and adds nothing to your project's build. It is one folder, `skills/magicspec/`, installed in one of three ways: as a plugin of your agent, by an AI agent following a prompt, or by hand. The folder is the same in each, so a team whose members use agents of different providers works on the same `.magicspec/` records.

### 1. As a plugin

The repository is a plugin marketplace, and the plugin holds only the engine folder.

| Agent | Install | Commands |
| --- | --- | --- |
| Claude Code | `/plugin marketplace add cronusio/magicspec`, then `/plugin install magicspec@magicspec` | `/magicspec:spec`, `/magicspec:plan`, … one entry per command |
| Codex | `codex plugin marketplace add cronusio/magicspec`, then install `magicspec` from `/plugins` | `$magicspec spec`, `$magicspec plan`, … |
| Antigravity | `agy plugin install https://github.com/cronusio/magicspec/tree/dist` | `/magicspec spec`, `/magicspec plan`, … |
| Any other agent with skills[^1] | `npx skills add cronusio/magicspec` | as the agent invokes a skill |

In Claude Code the plugin's command entries only hand their command to the same router, so `/magicspec:spec` and `/magicspec spec` do the same thing, and every text the engine prints uses the second form; text with no command is typed `/magicspec <text>` in a plugin installation too. The plugin updates with your agent (`/plugin update magicspec@magicspec` in Claude Code).

The first command in a project creates its `.magicspec/` folder. To add the always-on rule and the pre-commit hook, ask the agent once per project: *"Run MagicSpec's `init --host=claude` from the plugin's folder"* (name your hosts: `claude`, `codex`, `qwen`, `antigravity`). In a plugin installation `init` makes no link to the plugin's folder, which every plugin update replaces; after an update, run it again when the pre-flight reports a projection out of date.

### 2. With an AI agent

Paste this prompt into your AI coding assistant, opened in the target project:

````markdown
Install and configure MagicSpec in this project from https://github.com/cronusio/magicspec.
Ask me nothing; decide everything yourself, say what you chose in one line, and stop at the first failure.

1. Decide two things, unless I already named them:
   - Version: the latest stable release from GitHub Releases.
   - Hosts: the agent you are (claude, codex, qwen or antigravity), plus claude, codex or qwen
     when the project already has their folder (.claude, .codex, .qwen).

2. Check the runtime: run `node --version`. If it is older than 22, stop and tell me that Node.js 22 or newer is needed.

3. Look for an installed engine before you change anything:
   - A `magicspec` skill folder already in a skills folder (.claude/skills, .agents/skills, .qwen/skills): read its `.version`.
     This is an update: replace the folder with the new one, keep `.magicspec/`.

4. Fetch the archive into a temporary folder outside the project and copy only its `skills/magicspec/` folder.
   - Stable release, POSIX shell:
     V=$(curl -fsSL https://api.github.com/repos/cronusio/magicspec/releases/latest | sed -n 's/.*"tag_name": *"v\{0,1\}\([^"]*\)".*/\1/p')
     curl -fsSL -o /tmp/magicspec.zip "https://github.com/cronusio/magicspec/releases/download/v$V/magicspec-v$V.zip"
     unzip -q /tmp/magicspec.zip -d /tmp/magicspec
   - Stable release, PowerShell:
     $v = (Invoke-RestMethod https://api.github.com/repos/cronusio/magicspec/releases/latest).tag_name.TrimStart('v')
     Invoke-WebRequest "https://github.com/cronusio/magicspec/releases/download/v$v/magicspec-v$v.zip" -OutFile "$env:TEMP\magicspec.zip"
     Expand-Archive "$env:TEMP\magicspec.zip" "$env:TEMP\magicspec"
   - Current master branch: git clone --depth 1 https://github.com/cronusio/magicspec.git <temporary folder>

5. Place it and verify it: copy the folder into the skills folder of the first selected host
   (.claude/skills/ for Claude Code, .agents/skills/ for Codex, Qwen Code and Antigravity), then run
   node <skills folder>/magicspec/scripts/executor.js update-engine-meta --check
   If it reports a mismatch, the download is corrupt: delete the copy, fetch again once, and stop if it fails again.
   Never edit the folder after placing it.

6. Initialize. From the project root run
   node <skills folder>/magicspec/scripts/executor.js init --host=<comma-separated hosts>
   It creates the SDD workspace with a readme that says what it is, writes the always-on rule and the
   links each host needs, installs the pre-commit hook and writes the .gitignore lines itself.
   A non-zero exit: show me its output as it is and stop.

7. Finish: run
   node <skills folder>/magicspec/scripts/executor.js check-prerequisites
   and end with one line telling me to type `/magicspec` followed by what I want to build, in my own words. Do not commit anything.
````

### 3. By hand

1. Download `magicspec-vX.Y.Z.zip` from [Releases](https://github.com/cronusio/magicspec/releases/latest) and extract it.
2. Copy the archive's `skills/magicspec/` folder into your host's skills folder: `.claude/skills/` for Claude Code, `.agents/skills/` for Codex, Qwen Code and Antigravity.
3. From the project root, run `init` with your hosts:

```bash
node .agents/skills/magicspec/scripts/executor.js init --host=claude,codex
```

`init` creates the `.magicspec/` workspace and its `README.md`, which tells anyone who opens the folder what it is and where to get the engine, writes the always-on rule and the links each host needs, installs the pre-commit hook that checks the engine's integrity, and writes the `.gitignore` lines itself, as one block it keeps up to date.

### 4. Other options

**From the master branch** — the latest unreleased engine:

```bash
git clone --depth 1 https://github.com/cronusio/magicspec.git _magicspec_tmp
mkdir -p .agents/skills && cp -r _magicspec_tmp/skills/magicspec .agents/skills/
rm -rf _magicspec_tmp
node .agents/skills/magicspec/scripts/executor.js init --host=claude,codex
```

**Ignored (default)** — the engine and what is generated from it are installed dependencies, like `node_modules/`. `init` writes these lines into a block of your `.gitignore` for what lies in your project, and `sync` keeps the block current:

```gitignore
# The engine, the skill in each host's folder and the rule files it wrote
/.agents/skills/magicspec
/.claude/skills/magicspec
/.claude/rules/magicspec.md
/.qwen/rules/magicspec.md

# What the engine rebuilds under the state folder
/.magicspec/.graph/
/.magicspec/.cache/
/.magicspec/CONTEXT.md
/.magicspec/*/CONTEXT.md
/.magicspec/**/*.lock
/.magicspec/**/*.tmp
```

Everything else under `.magicspec/` is yours and belongs in version control: the registry of workspaces, the settings, the readme, the project version and every workspace's documents. When one of your own ignore rules hides one of these files, `init` names the file and the rule.

**Vendored** — to commit the engine so teammates get it without installing, add the folder to `.gitattributes`; `init` then leaves the engine folder out of the block it keeps in `.gitignore` (for example `/.agents/skills/magicspec/** -text`). Without it, Git on Windows checks the files out with CRLF endings and the integrity check reports every engine file as modified. `init` prints the exact lines for your layout.

**Removal** — `remove` deletes only what carries the engine's marker (the projections, the hook and the skill folder) and keeps your own files and `.magicspec/`:

```bash
node .agents/skills/magicspec/scripts/executor.js remove --dry-run   # list what would go
node .agents/skills/magicspec/scripts/executor.js remove
```

## 🔄 Updating

A plugin installation updates through its agent (`/plugin update magicspec@magicspec` in Claude Code, `codex plugin marketplace upgrade` in Codex); then run `init --host=<your hosts>` again if the pre-flight reports a projection out of date. A folder installation updates as follows.

### 1. With the command (recommended)

```plaintext
/magicspec update          # the latest release
/magicspec update edge     # the branch master, not released yet
```

It changes nothing when your engine is current, keeps the previous engine, puts it back when anything fails, and leaves your workspaces alone. Then start a new session and run `/magicspec analyze` when ready. See [Update](./docs/update.md).

An engine that does not know the command yet is updated once by one of the ways below.

### 2. With an AI agent

Paste this prompt into your AI coding assistant, opened in the project:

````markdown
Update MagicSpec in this project from https://github.com/cronusio/magicspec.
Do everything yourself, ask me nothing, and stop at the first failure.

1. Find the installed engine: a `magicspec` folder in .claude/skills, .agents/skills or .qwen/skills. Read its `.version`.
   No such folder: stop and tell me to install MagicSpec first.

2. Read the latest release version:
   - POSIX shell: curl -fsSL https://api.github.com/repos/cronusio/magicspec/releases/latest | sed -n 's/.*"tag_name": *"v\{0,1\}\([^"]*\)".*/\1/p'
   - PowerShell: (Invoke-RestMethod https://api.github.com/repos/cronusio/magicspec/releases/latest).tag_name.TrimStart('v')
   If it equals the installed `.version`, tell me the engine is up to date and stop.

3. Download `https://github.com/cronusio/magicspec/releases/download/v<version>/magicspec-v<version>.zip` and extract it
   into a temporary folder outside the project.

4. Replace the installed folder: delete it, then copy the archive's `skills/magicspec/` in its place, so no file of the
   old version stays behind. Do not touch `.magicspec/`.

5. Verify: node <skills folder>/magicspec/scripts/executor.js update-engine-meta --check
   If it reports a mismatch, the download is corrupt: fetch again once, and stop if it fails again.

6. Regenerate the projections for the hosts this project already uses (`.claude/rules/magicspec.md` means claude,
   a MagicSpec block in `AGENTS.md` means codex, `.qwen/rules/magicspec.md` means qwen):
   node <skills folder>/magicspec/scripts/executor.js init --host=<comma-separated hosts>
   A non-zero exit: show me its output as it is and stop.

7. Finish: run node <skills folder>/magicspec/scripts/executor.js check-prerequisites, then tell me in one line
   the old and the new version and that `/magicspec analyze` revalidates the project against the new engine.
   Do not commit anything.
````

### 3. By hand

1. Download the new archive from [Releases](https://github.com/cronusio/magicspec/releases/latest).
2. Replace the `magicspec` skill folder with the archive's `skills/magicspec/`; your `.magicspec/` stays as it is.
3. Run `init --host=<your hosts>` again: it regenerates any projection that fell behind (reported as `PROJECTION_STALE` until then).
4. Run `/magicspec analyze` when ready. Until it runs, every command opens with one line noting the engine changed, then carries on.

Never edit the skill folder or regenerate its `.checksums`: on a mismatch, `/magicspec update` restores the folder when it is of the latest release, and `/magicspec update edge` when it is of the branch `master`; otherwise, or when the engine is too damaged to start, restore it from the archive of its release.

## ⌨️ Commands

Every command is typed as `/magicspec <command> [argument]` (`$magicspec <command> [argument]` in Codex; a Claude Code plugin installation also lists `/magicspec:<command>`). A bare `/magicspec` or `/magicspec help` lists them and offers one to run; a command missing a required argument asks for it. Text with no command runs as it reads: `/magicspec Users can export their bookings as a table` specifies and builds it with `goal`, stopping only for consent, `/magicspec Always write a test before the code it covers` records a rule, text that holds both records the rule and then builds the rest, a defect report goes to `fix`, and a request for another command's work runs that command. Plain requests work too: the agent routes *"create a spec for user authentication"* to `spec`.

| Command | What it does |
| --- | --- |
| [`/magicspec spec`](./docs/spec.md) | Create or update specifications from an idea |
| [`/magicspec plan`](./docs/plan.md) | Plan and replan which milestones build what, and in what order |
| [`/magicspec task`](./docs/task.md) | Break the next milestone of the plan into atomic tasks |
| [`/magicspec run`](./docs/run.md) | Execute the next task, a chosen task or milestone, or a quoted chore |
| [`/magicspec review`](./docs/review.md) | Judge an idea, a specification, the plan or a diff without changing it |
| [`/magicspec goal`](./docs/goal.md) | Carry a change through the whole pipeline without pausing between steps |
| [`/magicspec resume`](./docs/resume.md) | Continue work a session left unfinished; keep session notes |
| [`/magicspec fix`](./docs/fix.md) | Triage and repair a defect, leaving a check that fails without the repair |
| [`/magicspec simulate`](./docs/simulate.md) | Run the product's user scenarios and hand each failed step to `fix` |
| [`/magicspec measure`](./docs/measure.md) | Score health, security and performance against a baseline |
| [`/magicspec guard`](./docs/guard.md) | Set a session's limits: warn before destructive commands, keep edits inside a path |
| [`/magicspec ship`](./docs/ship.md) | Deliver finished work: commit, push, pull request, land, release, revert |
| [`/magicspec docs`](./docs/docs.md) | Write and check the product's documentation |
| [`/magicspec analyze`](./docs/analyze.md) | Audit project health and detect drift; builds the specification [graph](./docs/graph.md) |
| [`/magicspec rule`](./docs/rule.md) | Add or amend project conventions |
| [`/magicspec status`](./docs/status.md) | Read-only briefing: position, progress, blockers, next command; `retro` for a retrospective |
| [`/magicspec sync`](./docs/sync.md) | Bring derived state up to date: next step, rule copies, graph, version anchors |
| [`/magicspec update`](./docs/update.md) | Install a newer engine when one is published; `edge` takes the branch `master` |
| `/magicspec help` | List the commands, explain one, offer to run it |

The pipeline `spec` → `plan` → `task` → `run` runs one stage per command; each stage writes what the next needs into your project and names the next command. The [documentation](./docs/README.md) covers the workflows, the [SDD philosophy](./docs/conception.md) and the [document set](./docs/document-set.md).

Work on your project that keeps coming back becomes a small script of your own: the agent writes it the second time and uses it from then on. See [Project Scripts](./docs/project-scripts.md).

## 🤝 Support and Contributing

Questions and bugs: open an [issue](https://github.com/cronusio/magicspec/issues). To work on the engine, see [Developing the Engine](./docs/development.md) and the [Contributing Guide](./CONTRIBUTING.md).

## 📄 License

[MIT](./LICENSE) © Oleg Alexandrov.

**Active Development** (v4.1.275).

[^1]: Cursor, Gemini CLI, Qwen Code, OpenCode, GitHub Copilot, etc. — any agent that can invoke a skill from a folder or a package, and that can run Node.js scripts in the project.
