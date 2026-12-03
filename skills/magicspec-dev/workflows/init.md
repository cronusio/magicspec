# Dev Init Workflow

**Command:** `/magicspec-dev:init [agents...]` — rebuilds the agent-facing links of this repository and the projections of the engine skill.

Set up junctions, hardlinks, and symlinks so agent-facing directories mirror the canonical engine sources.

**Triggers:** *"Init dev env"*, *"Setup agent links"*, *"Rebuild junctions"*

## Arguments

```
/magicspec-dev:init [agents...]
```

| Mode | Effect |
| --- | --- |
| `/magicspec-dev:init` | Infrastructure only — rebuilds `.agents/`, **removes** every agent's existing links and creates none (see the warning below) |
| `/magicspec-dev:init claude` | Targeted — only `CLAUDE.md` + `.claude/` |
| `/magicspec-dev:init claude qwen` | Targeted — only the named agents |

> [!WARNING]
> **Never run it bare on a working checkout.** With no agent arguments the script rebuilds only the `.agents/` structure, but its cleanup phase still removes the managed links of **every** agent listed in `agents.json` — not just the ones you name — and recreates only the named ones. On Windows a bare run therefore deletes `CLAUDE.md`, `QWEN.md` and `CODEX.md` (hardlinks to `AGENTS.md`) and the `.claude/`, `.qwen/` and `.codex/` junctions and puts none of them back: an agent session running in the checkout loses its skills, commands, rules and instruction file until the script is re-run with agent names.
>
> To repair drift in an existing setup, name **every** agent already in use. For this repository that is `/magicspec-dev:init claude codex`, which restores the three names `fsutil hardlink list AGENTS.md` should show (`AGENTS.md`, `CLAUDE.md` and `CODEX.md`).

Valid agent names: `claude`, `gemini`, `qwen`, `codex`

> `.agents/workflows/`, `.agents/skills/`, and `.agents/rules/` are always initialized — agent directories depend on them.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `skills/magicspec/roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5).

## Agent Map

| Agent | Instruction File | Directory | Workflow Subdir |
| --- | --- | --- | --- |
| `claude` | `CLAUDE.md` | `.claude/` | `commands/` |
| `gemini` | `GEMINI.md` | `.gemini/` | `commands/` |
| `qwen` | `QWEN.md` | `.qwen/` | `commands/` |
| `codex` | `CODEX.md` | `.codex/` | `prompts/` |

## Steps

### 1. Detect OS

Windows → PowerShell script. Unix/macOS → Bash script.

### 2. Run Init Script

Must run from the repository root. Name every agent you use — a bare run removes the existing agent links (see the [warning](#arguments)).

**Windows:**

```powershell
pwsh -NoProfile -File scripts/init/setup_windows.ps1 [agents...]
```

**Unix:**

```bash
bash scripts/init/setup_unix.sh [agents...]
```

Phases executed by the script (numbered as in the script; phase 1 is its configuration):

- **Phase 2, Cleanup** — remove existing managed links of **all** agents in `agents.json`, not only the named ones (safe pre-condition for git index ops, see [Windows Junction Safety](#windows-junction-safety) below)
- **Phase 3, Git index** — `git rm --cached --ignore-unmatch` on all managed paths
- **Phase 4, Infrastructure** — create `.agents/{workflows,skills,rules}/`
- **Phase 5, Agent links** — `.{agent}/{subdir,skills,rules}` → `.agents/` (junctions on Windows, symlinks on Unix)
- **Phase 6, Instruction links** — `{AGENT}.md` → `AGENTS.md` (hardlinks on Windows, symlinks on Unix)
- **Phase 7, Projections** — `node skills/magicspec/scripts/executor.js init --host=codex[,claude]`: the skill link `.agents/skills/magicspec` → `skills/magicspec`, the rule copy, the command entries and the `AGENTS.md` pointer block (generated, marked, never linked file by file)

### 3. Verify

The script prints link targets and runs a per-platform integrity check:

- **Windows** — `fsutil hardlink list AGENTS.md` (expect 1 + number of active agents)
- **Unix** — `ls -l {AGENT}.md` for each active agent (symlink target should be `AGENTS.md`)

## Resources

- `scripts/init/setup_windows.ps1`
- `scripts/init/setup_unix.sh`
- `scripts/init/agents.json` — the agent registry both scripts read
- `scripts/init/project-dev-skill.js` — links `.agents/skills/magicspec-dev` and writes one `magicspec-dev` command entry per row of the maintenance router

## Windows Junction Safety

When managing Windows junctions (`mklink /J`) and git index, follow this strict order to prevent data loss:

### The Problem

`git rm -r --cached <path>` on Windows **follows junctions** and physically deletes files in the junction target, even with `--cached`. Example: `git rm -r --cached .claude/skills` where `.claude/skills` is a link to `.agents/skills/` and `.agents/skills/magicspec` is a junction to `skills/magicspec/` will **delete the files of `skills/magicspec/` from disk**.

### Safe Procedure

Always run `git rm --cached` **before** creating junctions, while the paths are empty or nonexistent:

1. `git rm --cached`   ← first, while no junctions exist yet
2. `mklink /J ...`     ← then create junctions

When removing from git index, list **specific file paths** rather than directories:

```bash
# Safe — specific files only
git rm --cached --ignore-unmatch skills/magicspec-dev/workflows/sync.md

# Dangerous — git will traverse the junction into parent/source directories
git rm -r --cached .claude/commands
```
