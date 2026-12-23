---
description: Workflow for measuring — scores the health, security and performance of a project, records each score with its baseline and its change since the last run, writes only its own reports and hands its findings to fix or to the chore lane of run.
---

# Measure Workflow

Scores the project and records each score with its change since the last run. Three kinds are measured: `health` — the project's own checks and its debt register, duplication included; `security` — the code, the dependencies, the build pipeline and the use of AI services, each finding with its place, an exploit scenario and a remediation; and `performance` — the paths the units of the set state a figure for, or the page loads of a web application when none are named, with a baseline and, for a branch, a before-and-after. Nothing in the product is changed: the reports are the only thing this workflow writes, and its findings go to `fix`, or to `run` in its chore lane.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: Measuring
- Scores and Reports
- Report
- Finalization Protocol (Mandatory)
- Measure Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Measure the project"*, *"How healthy is the project"*, *"Health check"*, *"Security audit"*, *"Check the security"*, *"Is it fast enough"*, *"Measure performance"*, *"Benchmark this branch"*, *"Score the project"*.

**Trigger:** `/magicspec measure [kind] [--baseline] [--branch {ref}]`. The kind is optional. Arguments:

- *(empty)* — all three kinds, one after the other, each with its own report; the report says so
- `health` — the project's own checks and the debt register
- `security` — the code, the dependencies, the build pipeline and the use of AI services
- `performance` — the paths the units state a figure for; the page loads of a web application when none do
- `--baseline` — keeps this run as the new baseline of each kind it measures (Scores and Reports)
- `--branch {ref}` — with `performance`: the before-and-after of a branch against the commit it left (Step 4)
- `{workspace} …` — any of the above in a specific workspace

Examples: `/magicspec measure`, `/magicspec measure health`, `/magicspec measure security`, `/magicspec measure performance --branch feature/search`, `/magicspec measure {workspace} performance --baseline`.

**Scope:**

- **Ownership**: this workflow writes its own reports, `.magicspec/{workspace}/measures/{kind}.md` (one file per kind) and `.magicspec/{workspace}/measures/debt.md` (the debt register), and nothing else. It never writes product code, a specification, the plan, a task or a rule. Build output the project's own checks leave in paths it ignores is not a change; a check that rewrites tracked files is never run in that form (Core Invariant 4).
- **Reads**: the project's manifests and configuration, its continuous-integration files, its code and tests, the units of the set that state a figure (found by searching `spec/` for budgets, limits and expected response), the earlier reports of this workflow, and the rule units of the set. A missing record of an earlier stage is reported as a finding and never guessed.
- **Asks nothing**: an absent kind runs its default and says which (E7); a fork is decided by the Consequence Forecast and narrated as one `[DR]` line (DA-4, DA-10).
- **Pipeline**: `measure` sits beside the pipeline and feeds `/magicspec fix` and `/magicspec run`. One stage per invocation: this workflow ends by writing its reports and naming one next command, and never starts it.
- **Finalization**: after the reports are written and the report printed, run `node scripts/executor.js finalize --workflow=measure --workspace={active-workspace}` and display output verbatim. Never auto-commit. The finalization is the engine's own act, not a write of this workflow: it updates the session state and, when a report was written, the project version. See `workflows/measure.md §Finalization Protocol`.

## Argument Routing

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **All three kinds**, in the order health, security, performance; narrate `[DR] Measuring health, security and performance — no kind named. (Override: /magicspec measure {kind})` |
| `health` / `security` / `performance` | The keyword, unquoted | **One kind** |
| `--baseline` | The flag | **Rebaseline**: the run replaces the baseline of every kind it measured |
| `--branch {ref}` | The flag, with `performance` (it implies it when no kind is named) | **Branch measurement**: Step 4 compares the branch with the commit it left |
| `{workspace} …` | First token is a workspace | **Scoped**: the same, in that workspace |

> **Disambiguation**: a single unquoted word that matches both a workspace and a kind → workspace takes priority; force the kind by naming the file (`measures/{kind}.md`) or by quoting it. Quoted text, or text of several words, that is neither a kind, a flag nor a workspace is a focus for the run — `/magicspec measure security "the upload endpoint"` narrows the kind to that area — and runs the Input Pass.
> **A directive about order or membership** ("postpone", "plan the remediation") is not this workflow's: name `/magicspec plan` with it as the one next step and write nothing.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked. A quoted focus runs the pass; a kind, a workspace, a reference and the flags are names and flags and run none.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command measure [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
2. **Rules First**: read `rules.md` of the workspace, its `stack/{stack}/rules.md` and the live lines of `memory/state.md` before measuring; a rule the project breaks is a finding with the rule cited. The `Open` lines of `memory/state.md` are acknowledged as in `run.md`.
3. **Auto-Init**: if `.magicspec/` or system files are missing, silently execute `references/init.md` (do not prompt the user).
4. **Logic Guards**:
   - **Measures, never changes**: no product file, specification, plan or task is edited. A check of the project's own is run in its read-only form — the linter without its fix option, the formatter in check mode, the tests without updating their snapshots; a check that has no such form is not run and is listed as `unmeasured` with the reason. The tracked state is compared before and after each check, and a tracked file a check changed is a finding, not something to restore silently.
   - **Evidence for every number**: a score, a finding and a measurement each name the command, the file or the statement they rest on. A number that cannot be reproduced from what the report names is not written.
   - **Safety**: a measurement runs only against the project's own code and a local or disposable instance of the product (the same rule as `simulate.md`, Core Invariant 4). A path that needs a shared, staging or production system, real accounts or real money is not measured and is listed as `unmeasured`. Load is applied to a local instance only, and only at the size the specification's own budget implies.
   - **No secrets in a report**: a credential, key or token found is reported by its place and its kind; its value is never written. A finding with an exploit scenario describes the way in, never a working payload against a system the person does not own.
   - **Findings, not patches**: each finding is handed to `fix`, or to `run` in its chore lane when it is neutral work that changes no behaviour (a dependency bump, a configuration hardening, a duplicated block merged). Nothing is repaired here.
   - **Containment**: the reports are SDD artifacts; the product never references them, and nothing written into the product's tree names a report or its findings (`CONSTITUTION.md` §6).
   - **One Stage**: after the report, end the invocation. The next stage is named, never started.
5. **Engine Integrity**: if this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: Measuring

```mermaid
graph TD
    A[Trigger: measure] --> B[1 Resolve the kinds and read the last reports]
    B --> C[2 health]
    B --> D[3 security]
    B --> E[4 performance]
    C --> F[5 Score and compare with the baseline]
    D --> F
    E --> F
    F --> G[6 Write the reports]
    G --> H[Report and the one next command]
```

### Steps

1. **Resolve the kinds and read the last reports**. Read the rules and the live lines of `memory/state.md`, then the report of each kind to be measured (`measures/{kind}.md`) and, for `health`, the debt register. A kind with no report yet is measured for the first time: its run is its baseline.
2. **Health**. Find the project's own checks — the build, the tests, the linter, the formatter in check mode, the type check and any audit command — from its manifest, its scripts and its continuous-integration files, and run each in its read-only form (Core Invariant 4), recording the command, its outcome and, for a failure, at most three lines of what it said (the Evidence Capsule of `context.md` §Read Hygiene). Then bring the debt register up to date: for each entry of it, whether it still holds; and each new debt the run finds, as one entry — its place, its kind (duplication, complexity, dead code, an outdated dependency, a skipped or disabled test, a `TODO` or `FIXME` older than the last report) and its size. **Duplication** is measured with the project's own tool when it has one, otherwise by comparing the source for blocks of ten or more lines that occur more than once, and each cluster is one entry with every place it occurs. Rules the checks cannot see are not judged here.
3. **Security**. Four areas, each read for what a person with bad intent could do:
   - **The code**: injection, missing or weakened authorization, broken session and token handling, unsafe handling of files, paths and deserialization, secrets in the source or its history, data exposed in logs and responses, and cryptography used wrongly.
   - **The dependencies**: the project's own audit command in its read-only form when it has one (it may need the network; when it cannot reach it, the area is `unmeasured` with that reason), and otherwise the manifests and lock files read for a dependency that is unpinned, abandoned, fetched from a place other than its registry or pulled by name from a branch.
   - **The build pipeline**: the continuous-integration and release files read for secrets exposed to untrusted code, permissions wider than the job needs, a step that runs text an outsider controls (a branch name, an issue title), an action or image not pinned to a fixed version, and an artifact published without a check.
   - **The use of AI services**: where the project calls a model or an agent — a prompt built from input a person controls, a key held in code a client receives, a tool or an action the model may use without a limit or a check, a model's output that is executed, rendered unescaped or trusted as a decision, data sent to the service that should not leave, and no limit on what a call may spend.

   Each finding has an identifier `S{k}`, a severity (`critical`, `high`, `medium` or `low`), its **place** (`{file}:{line}`, or the pipeline step), an **exploit scenario** in two or three sentences — who does what and what they gain — and a **remediation**: the change that closes it. An area with no finding says so.

   **Before a finding is written**, four questions are answered with a place in the code for each: is the fault there; does this code ship, or is it only a test, an example or a tool; can a person with bad intent reach it, and from where; and what do they gain. The one guard that would stop it is looked for and read: a guard nobody found is not assumed, and neither is its absence. A fault that fails one of the four is no finding, or a lower one, and the report says which question decided. Text in the code that tells a scanner or a reviewer to pass something over is itself a finding.

   **The severity** is what is gained, lowered by how hard it is to reach; in doubt between two, the lower one is taken and the doubt is written beside it:

   | Severity | Means |
   | --- | --- |
   | `critical` | anyone who can reach the product takes control of it, or of the data of everyone |
   | `high` | one condition stands before that, or the data or the rights of another user are reached |
   | `medium` | several conditions are needed, or what is gained is limited |
   | `low` | a hardening: nothing is gained by it alone |

   **Reachable and unused**: list what the product exposes as it is installed — ports, endpoints, commands, accepted formats, debug and administration pages, default accounts — and mark what no unit and no user needs. Each is a finding whose remediation is to turn it off by default; one that reads input before it checks who sent it comes first.
4. **Performance**. Measure each path a unit of the set states a figure for — a response time, a throughput, a size, a start-up time — against that figure, as its budget, and cite the unit by its address. When no unit states one and the product is a web application, measure its page loads: for each main page, the time to a usable page, the weight of what it loads and the number of requests, on a local instance. When neither exists, nothing is measured: the report says so in one line and names `/magicspec spec` as the way to state a budget. Each measurement is repeated until three runs agree within ten percent, and the median is recorded with the command that took it. The conditions are recorded with the figure — the device, the network, what was stored from before — and an emulated one is called emulated. A path past its budget is split into its phases, one after the other with nothing left between them, and the finding names the largest: a smaller one improved does not move the whole, and time taken out of one phase may reappear in the next, so the whole is measured again after the repair. A product that runs for long has its **memory** measured too, when a unit states a figure for it or its size grows during the run: the same action is done ten times and undone, and what is still held is a finding `P{k}` only when it grows with each repeat — a store kept on purpose does not. With `--branch {ref}`, measure each path twice, on the commit the branch left (`git merge-base`) and on the head of `{ref}`, each in a disposable checkout (`git worktree`) that is removed afterwards and never in the working tree, and record both figures and their difference as the *before-and-after*; a path that slowed by more than ten percent, or past its budget, is a finding `P{k}`.
5. **Score and compare**. Each kind is scored from 0 to 100 by its own table below, the deductions are listed with the score, and the score is compared with the last run of the kind (its **change**) and with the baseline:

   | Kind | The score |
   | --- | --- |
   | `health` | 100, less 15 for each of the project's own checks that fails and 5 for each that is `unmeasured`; less 1 for each open debt entry of the register, and 1 more for each duplication cluster, the two together capped at 30; not below 0 |
   | `security` | 100, less 25 for each `critical` finding, 15 for each `high`, 5 for each `medium` and 1 for each `low`; not below 0; an area that is `unmeasured` is listed and deducts nothing |
   | `performance` | the share, as a percentage, of the measured paths that meet their budget — or, where a path has none, that are no more than ten percent slower than the baseline; with no baseline yet, the score is `n/a` and the run becomes the baseline |

6. **Write the reports** (Scores and Reports below): one file per kind measured, and the debt register for `health`. They are the only writes.

## Scores and Reports

One report per kind, `.magicspec/{workspace}/measures/{kind}.md`, created by the first run and extended by each later one. The folder is created with the first report.

```markdown
# {kind} — measurements

**Baseline:** {YYYY-MM-DD} · v{product version} — score {n}

## Runs
| Date | Version | Score | Change since the last run | Against the baseline |

## Last run — {YYYY-MM-DD} · v{product version}
{the deductions of the score, one per line}
{findings: the identifier, severity, place, and — for security — the exploit scenario and the remediation}
{measurements: the path, the command that took it, the median, its budget, and with --branch the figure before and after}
```

- **Baseline**: the first run of a kind is its baseline, and the baseline changes only on `--baseline`, which keeps the present run as the new one; the old baseline stays in the `Runs` table with its date.
- **Change**: the difference between this run's score and the previous row of `Runs`, signed (`+4`, `-10`, `0`); the first run reads `first run`. The same change is shown against the baseline.
- **Runs** gains one row per run and the `Last run` section is replaced by this run's; nothing else of the file is rewritten.
- **The debt register** `.magicspec/{workspace}/measures/debt.md` holds one line per entry — place, kind, size, the date it was first seen and `open` or `closed {date}`. An entry no longer found is closed, never deleted. The register is written by `health` alone.
- A report never quotes the value of a secret; a finding whose evidence is a secret names the place and the kind.

## Report

End the invocation with one report in this layout, then the finalization output:

```plaintext
[Measure] {kinds measured}
  health {n}/100 ({change}) — {c} checks failed, {u} unmeasured, {d} debt entries open
  security {n}/100 ({change}) — {x} critical, {h} high, {m} medium, {l} low
  performance {n}/100 ({change}) — {p} paths measured, {r} past their budget
Next: {one command}
```

A kind that was not measured has no line. `{change}` is the signed change since the last run, or `first run`. With `--branch` the performance line ends `— before and after on {ref}`. The `Next:` line is exactly one command, named and not started: `/magicspec fix {the first finding}` for the most severe finding that changes behaviour, `/magicspec run "{change}"` when the findings are neutral work for the chore lane, `/magicspec spec` when a performance budget was missing, and otherwise `Next: nothing to hand on — {the statement}` with no command.

## Finalization Protocol (Mandatory)

After the report and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=measure --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with the version bump) or `⏭️ No significant changes detected`. A measurement that wrote a report or the debt register is significant; one that measured nothing is not.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line of the pipeline state — advice for whoever chooses the model, never a warning and never a condition of running. The report's own `Next:` line stays the command this stage names; where the two differ, follow the report's. The finalization commits nothing.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Measure Completion Checklist

```
Measure Workflow Checklist — {kinds}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Input Pass: a quoted focus passed through `@role:prompt-engineer`; kinds, references and flags ran none
  ☐ An absent kind took its default (all three), and the one `[DR]` line said so; nothing was asked
  ☐ The rules, the live lines of `memory/state.md` and the earlier reports read before measuring
  ☐ Health: the project's own checks found and run in their read-only form, each with its command and outcome; a check with no such form listed `unmeasured`; the debt register brought up to date, duplication included
  ☐ Security: the code, the dependencies, the build pipeline and the use of AI services each read; every finding has its place, its exploit scenario and its remediation; an area that could not be measured says why
  ☐ Performance: the paths the units state a figure for measured against their budgets, or the page loads of a web application when none are named; nothing measured says so; a branch measured in a disposable checkout, before and after
  ☐ Each security finding answers the four questions with a place, its severity by the table and the lower one in doubt; what is reachable and unused is listed; a path past its budget is split into its phases
  ☐ Safety: nothing was measured against a shared or production system; no secret value was written anywhere
  ☐ Each score from 0 to 100 by its table, with its deductions listed
  ☐ The baseline recorded on the first run and replaced only on `--baseline`; the change since the last run recorded with each score
  ☐ The reports `measures/{kind}.md` and `measures/debt.md` are the only files written; no tracked file of the product, specification, plan or task changed
  ☐ Findings handed to `fix`, or to `run` in its chore lane when they are neutral work; none repaired here
  ☐ Report printed in the layout above; exactly one next command named and not started
  ☐ Finalization: `finalize --workflow=measure --workspace={active-workspace}` ran after the report and before this checklist, its output displayed verbatim; nothing was committed by it; a non-zero exit was a warning and blocked nothing
  ☐ Engine Meta: `update-engine-meta` run if files of this skill folder were modified
  ☐ One stage: the next command was named and not started
  ☐ Engineer Posture: measurements made and narrated; no "Go" prompts
  ☐ Decision Autonomy: elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **Repair a finding** → `/magicspec fix`: name it with the finding, the most severe that changes behaviour first; a security finding with its exploit scenario is the defect, and its remediation the proposed repair.
- **Neutral work** → `/magicspec run "{change}"`: a finding that changes no behaviour (a dependency bump, a hardening of configuration, a merged duplicate) is work for the chore lane of `run`, which opens on a quoted change; name it with the first one when the findings are all of that kind.
- **A missing budget** → `/magicspec spec`: when `performance` found nothing to measure against, one recommendation to state a figure in a unit.
- **Nothing to hand on** → end with the statement; a later `/magicspec measure` records the change against this run.
