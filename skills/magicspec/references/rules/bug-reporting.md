# Rule Module: Bug Reporting

Loaded on demand from `CONSTITUTION.md` (section 9). Paths are relative to the `magicspec` skill folder.

**Contents:**

- 9. Bug Reporting Protocol (Engine Feedback): Trigger, Action, Recording (Diagnostics Digest), Feedback Notes (Engine Feedback Channel) with An improvement the work shows, Offering the drafts and A report the person asks for, Report Template

## 9. Bug Reporting Protocol (Engine Feedback)

The engine folder (the `magicspec` skill folder) is strictly read-only for standard workflows. If you find a bug, logic mismatch, or experience a crash in any engine script or layout, do NOT attempt to edit or fix it yourself. Instead, formulate a structured report so the user can easily submit it.

### Trigger

Any engine-level script error, template mismatch, run-time crash, or logic bug detected in the skill folder.

### Action

Output the report for the user by the Report Template below: the alert line, then the title and the body of the issue it would become, in English. Write it yourself, without the engine's scripts: the bug may be in them. Do not proceed to execute the task if the engine bug blocks correctness.

### Recording (Diagnostics Digest)

The chat block above is a one-shot emission — in a long session it scrolls away long before the work ends, and a user reading only the final summary never sees it. Alongside it, record the finding so it also survives to the next finalize digest:

```bash
node scripts/executor.js record-diagnostic \
    --severity=error --source=agent --code=<UPPER_SNAKE_CASE> \
    --message="<one line, matches the title above>" \
    [--locus=<engine file:line>] [--remedy="<suggested fix, if any>"]
```

This applies to every finding the agent records this way — not only engine bugs: a specification ambiguity hit mid-execution, a containment leak spotted while reading a product file, or a guard the agent had to work around all qualify. Use `--severity=warning` for anything that did not block the task. The command always exits 0, including when the finding is malformed — recording a complaint never itself fails. This is not a substitute for a HALT: a finding that must stop the work still stops the work; recording is for what the run survives.

### Feedback Notes (Engine Feedback Channel)

The chat block and the digest finding are two exits. A third keeps what you learn about the engine as a note, so it survives the session and any compaction and can be offered at the end of the work as a report the person can send:

```bash
node scripts/executor.js feedback note --kind={bug|missing-capability|improvement|docs} \
    --summary="<one line>" --tried="<what you tried>" --happened="<what happened>" \
    [--expected="<…>"] [--suggestion="<…>"] [--impact=blocked|workaround|minor] \
    [--engine-file=<path inside the skill folder>] [--code=<UPPER_SNAKE_CASE>] [--workflow=<command>]     [--from=agent|person]
```

- **Every `MAGICSPEC ENGINE BUG REPORT` you emit is also recorded as a `bug` note** (beside `record-diagnostic`), so reports accumulate instead of scrolling away.
- **Kinds:** `bug` — the engine does not do what its text says; `missing-capability` — something the work needed and the engine lacks; `improvement` — it works and could work better; `docs` — an instruction that is misleading, ambiguous or missing.
- **Not worth a note:** a defect of the user's product, of the host, or of the user's environment. Those are not the engine's.
- **A note carries no project content:** no code, file contents, task text, plan, secret or personal name. The engine scrubs what it drafts, but the text you write is the first gate.
- **The channel** is the setting `feedback.channel` of `.magicspec/settings.json`: `full` (the default: copy, link, submission), `draft` (text and link only; you can never publish) or `off` (no notes, no offer). An unrecognized value means `draft`. The command always exits 0; recording a note never changes a workflow's result.

#### An improvement the work shows

Beside a fault, record a note on your own, without being asked, when the work in hand has shown what the engine could do better:

- you had to work around a step of the engine;
- an instruction misled you or could be read in two ways;
- the work needed something the engine lacks;
- a step cost an effort the engine could have spared.

How it is recorded:

- **Cite the case**: what you were doing in `--tried` and what happened in `--happened`, with the kind that fits and the engine file concerned. An idea without a case in the work, and a wish about the product, the host or the environment, is not recorded.
- **Name the matter by a code** (`--code`): one matter is one note, and the code is what keeps two matters met in one command apart and recognizes the same one met again.
- **Interrupt nothing**: go on with the work and show no report block, which belongs to a fault. The person meets the note where every pending note is offered.
- **What the engine answers with**: a matter that a pending note or a draft holds is not recorded again, and an answered matter is not offered again — one line says which answer it had. Leave it at that; do not record it under another code.

#### Offering the drafts

When a workflow ends with notes pending, offer each draft **once**: run `node scripts/executor.js feedback draft`, show the person the complete report it prints — the title first, then the body — and offer three answers — **submit** (`feedback submit {draft-id}`, only after the person's explicit yes to the draft you showed, never on your own and never in the `draft` channel; add `--new` only if the person asks for a new issue although an open one carries the fingerprint), **keep as text** (`feedback keep {draft-id}`) or **discard** (`feedback discard {draft-id}`). The answer closes the draft. A draft left unanswered is listed again in the next digest; do not ask again. Submission reports exactly one of `created`, `duplicate found`, `not created` (with one recovery step) or `unknown` (check the tracker before retrying); never say a report was filed unless it said `created`.

#### A report the person asks for

When the person asks to report a problem with the engine or to send it a wish — in words, or as text after `/magicspec` about the engine itself (a command, a workflow, its output or its rules) rather than about the project — no command runs; the report is drafted at once:

1. Record one note of the kind that fits, from the person's words, in English and without project content, with `--from=person`: a wish for something the engine lacks is `missing-capability`, a better way of doing what it does is `improvement`. `--tried` is what the person was doing or wanted, `--happened` what the engine does now.
2. Run `node scripts/executor.js feedback draft {note-id}` and show the person the title, then the body, as it prints them.
3. Offer the three answers above in the same turn, without waiting for the workflow's end; the answer closes the draft.

In the `draft` channel submission is not offered. In the `off` channel nothing is recorded: write the same title and body in the chat by the Report Template, with the agent-written sections labelled `_Written by the agent from the person's request._`, for the person to file by hand. A problem with the person's own project is not this path: the command that fits it runs.

### Report Template

The block you emit on an engine bug. Its title and its sections are those of the engine's issue form and of `feedback draft`, so the person can copy it into a new issue as it stands. Leave out `Expected / suggestion` when you have neither; never put code, file contents, a path outside the skill folder, a secret or a personal name into it.

````markdown
> [!CAUTION]
> **MAGICSPEC ENGINE BUG REPORT** — {what is broken, in one line}. Recorded as feedback note {note-id} (or: not recorded, the feedback channel is off).

**Title:** [agent-feedback] bug: {the same line, at most 120 characters}

~~~~markdown
## Summary
_Written by the agent._

- {what is broken, in one line} (file {path inside the skill folder}, code {UPPER_SNAKE_CASE})

## What happened
_Written by the agent._

- Tried: {the command or the step, such as `/magicspec run` or `node scripts/executor.js {script}`}
  Happened: {the error, the crash or the wrong result: the first line of its message}

## Expected / suggestion
_Written by the agent._

- Expected: {what the engine's own text says should happen}
- Suggestion: {the cause you suspect and its fix}

## Impact
_Written by the agent._

- {blocked | workaround | minor}

## Environment
_Observed by the agent._

- Engine version: {the content of .version}
- Workflow: {the command}
- Operating system: {platform and release}
- Runtime: {Node.js version}
- Host: {the agent's host}

## Engine-observed context
_Observed by the agent._

- Finding codes recorded in the same workflow: {codes, or none}
- Failing script: {the script and its exit status, or none}

## Report details
_Added by the agent._

- This report was written by an AI agent in the chat, without the engine's scrubbing. It will be public on the engine's issue tracker; read it in full before it is sent.
~~~~
````
