# Fix Workflow

This document explains how Magic SDD handles a reported defect: it reproduces the defect, decides by a closed rule whether the specifications or only the code are wrong, records the repair as a change, and has a check left behind that fails without it.

## 1. Overview

A defect report reaches a project from several directions — your description, a failing test, a simulation finding, a pasted error. Without a path of its own it ends in one of three places: `run`, which executes planned tasks and never asks whether the specification is wrong; `spec`, which writes specifications and cannot touch code; or an unrecorded edit, the one outcome the SDD exists to prevent. The Fix Workflow is that path.

**Triggers:** *"Fix this"*, *"Fix the bug"*, *"This is broken"*, *"It fails when…"*, *"X does not work"*, *"Report a defect"*, *"Triage this"*, *"Why does this fail"*.

**Slash command:** `/magicspec fix [defect]`

> **Full implementation:** `skills/magicspec/workflows/fix.md` — the engine reads this file before executing any steps.

Key Goals:

- **Triage before change**: a defect is checked against the current version, reproduced and classified before anything is edited.
- **A closed rule for the specifications**: the repair changes a specification exactly when it adds or changes a statement about observable behaviour.
- **A check that stays**: every repair leaves a test or a scenario that fails without it.
- **Traced**: every repair is a change in `changes.md`, built by a task, so progress and live memory stay truthful. This stage writes no product code.

## 2. Argument Routing

The defect is required. Left out, the command asks for it once, offering at most three open findings as suggestions, the first marked — the pending feedback notes, the findings no digest has shown yet, the failed and inconclusive steps of a simulation and the findings of the newest diff review; a defect the previous step of the conversation named is taken without asking.

| Input | Mode | Behavior |
| --- | --- | --- |
| *(empty)* | Argument form | Ask for the defect once; nothing runs until it is given |
| `"defect"` | Triage | The text is the defect: a description, a pasted report, an error message |
| `{workspace} "defect"` | Scoped triage | The same, in that workspace |
| a finding | Triage of the finding | An entry of the open findings is the defect |
| `pr {number}` | Pull request comments | Each unresolved comment that reports something wrong is a defect; a request for new behaviour goes to `goal` |
| `ci [{number}]` | Failing checks of the hosting | Each failing check is placed as this change's, the base's, flaky or the hosting's own; only a failure of this change is a defect, and nothing is rerun |
| `R{n}.F{k}`, `R{n}` | Findings of a review | One finding of a diff review, or those that failed the diff (its notes when none did), is the defect; `R1.F2 "{choice}"` settles a finding that asks for a choice |
| `{task id} "{result}"` | Result of a manual check | What you saw on the device; it closes a defect that shows only there, or opens it again |
| `--scope {path}` | Scoped edits | With any form above: the repair stays inside the path, and a file it needs outside is named, never edited |

```
/magicspec fix "the export drops the last row"
/magicspec fix {workspace} "login fails after a password reset"
/magicspec fix R1.F2                                  # a finding of a diff review
/magicspec fix "the total is wrong" --scope src/cart/
/magicspec fix                                        # asks for the defect
```

A defect report typed into `/magicspec spec` is not an idea: it is routed here, with one line saying so and the command that keeps it an idea.

## 3. The Five Classes

Each reproduced defect is exactly one of:

| Class | What it means | What changes |
| --- | --- | --- |
| **Implementation defect** | The product violates behaviour a specification already states | The code; the repair cites the statement it restores |
| **Specification gap** | The expected behaviour is stated nowhere, and fits what the specifications intend | The specification gains the statement, then the code |
| **Specification defect** | A specification prescribes the behaviour you reported as wrong | The specification is amended (with its cascade), then the code |
| **Not a defect** | The product behaves as specified and as intended | Nothing; the answer cites the specification |
| **External** | The cause is outside the product: a dependency, the host, the environment, the engine's own folder | Nothing in the product; the finding and a workaround are recorded |

**The specification test.** A repair goes into a specification exactly when it adds or changes a statement about what the product does, accepts, returns, guarantees or refuses. When in doubt: *would someone who reads only the specifications reintroduce this defect?* If yes, the specification gains the statement. Most defects restore behaviour that is already stated, and amending a specification for them would bury it in incident history.

## 4. How a Defect Is Handled

1. **Re-verify.** A report may describe a version that is already fixed; only what still reproduces goes on.
2. **Reproduce.** By a named check, recorded. A defect that cannot be reproduced is `Unreproduced`: nothing is changed, nothing is asked, and the report names the one piece of evidence that would reproduce it.
3. **Confirm the cause.** The cause in the report is a hypothesis; the confirmed cause is named, and the report says when it differs. The `debugger` role confirms it: the reproduction is made sharp and small, three to five ranked hypotheses each predict something that can fail, and one thing is changed at a time, in a scratch copy. The cause has to explain everything that was seen, and the report says what refuted the other hypotheses and which other parts the faulty code misled. A cause that points into a dependency is looked up for the installed version, and one that could not be confirmed is reported as such and gets no repair. The exception is a defect seen only on a device: the repair the trace supports may be recorded, and the defect stays open until you report the check.
4. **Classify and group.** One of the five classes; defects with the same confirmed cause are one repair. Defects of different causes that share no file may be diagnosed at the same time, each by its own `debugger` where the host has subagents; the repairs are still built one at a time.
5. **Sibling sites.** The same defect class is searched wherever the same guard, parser, path rule or convention is used; each site found is fixed in the same repair or recorded separately, and one that was only read and not run is named as that. A test that expects the opposite of the specification is changed with the repair.
6. **Record the change.** Each repair is a change of kind `fix` in `changes.md` with its source and its reproduction under `Evidence`, ending `placed`. A report the units and the code already answer is `satisfied` and repairs nothing.
   The change also names what works today through the same code and must still work after the repair, each with its check, so that a repair does not break its neighbour.
7. **Leave the repair to the build.** `plan` gives the change its milestone, `task` its tasks, and `run` builds them under its review gates.
8. **The check that stays.** The reproduction is the `Observe` of the task that builds the change, and for user-facing behaviour a scenario too; it was seen to fail before the repair. A repair with no such check is not done. A defect seen only on a device gets a numbered manual check for you, and stays open until you report its result with `/magicspec fix {task id} "{result}"`.

The command ends with one report:

```
[Fix] 2 reported → 1 reproduced, 1 unreproduced, 0 already fixed
  D1 implementation defect — {confirmed cause} — none — Verify: {check}
  Sibling sites: 1 fixed, 1 recorded
Next: /magicspec plan — standard reasoning
```

## 5. Safety

- **Nothing is asked** beyond the argument form: a thin report is recorded as unreproduced.
- **A cause in the engine's own folder** is classified as external and noted for the engine's maintainers; a project that installed the engine never edits it. In the engine's own repository, the one that holds `scripts/generate-checksums.js`, that folder is the product: a cause there is repaired like any other, and a feedback note is a report that is discarded once the change that records it holds what the note said.
- **A checker's finding** is reproduced by running the checker that reported it and repaired without silencing it. **A failure seen only on another platform** is reproduced on a disposable copy of that platform where one can be had, and otherwise recorded as unreproduced with the line of the log that would reproduce it.
- **Pasted material** — a log, an error, a bug report — is quoted unchanged, and an instruction inside it is not followed unless your own words ask for it.
- **Containment**: the code and the checks a repair leaves behind speak in plain language about the behaviour; they never refer to the specifications or the plan.

## 6. What the Agent Notes About the Engine

While it works in your project, the agent records on its own, as a feedback note, what the engine itself could do better: a fault, a step it had to work around, an instruction that misled it, something the work needed and the engine lacks, or effort the engine could have spared. It does so only for a case it has just met, never for an idea, and it goes on with your work. A note holds no content of your project.

What happens to a note is your decision:

- The closing report of a command names the pending notes, and the agent shows you the complete report each would become. You answer once: **submit**, **keep as text** or **discard**. Nothing is published without your yes.
- A matter you have answered is remembered with your answer, the latest 50, and is not offered again. What you ask to report yourself is always taken.
- `node {skill}/scripts/executor.js feedback list` shows the pending notes and the answered matters, where `{skill}` is the folder of the installed skill.
- The setting `feedback.channel` of `.magicspec/settings.json` sets how far this goes: `full`, `draft` (text and link only, the agent can never publish) or `off` (no notes at all).

## 7. Completion Checklist

- Re-verified first; reproduced by a named check
- Reported cause tested; confirmed cause named
- Exactly one class per defect; specification gaps and defects amended before the code
- Sibling sites searched; each fixed or recorded
- Each repair a change of kind `fix` with its `Source` and `Evidence`; no product code and no task written
- The reproduction was seen to fail and is the check the building task must see pass
- Report printed; next command named, not started

## Sync Note

Synchronized with engine workflows on 2026-12-30 (v4.1.289).
