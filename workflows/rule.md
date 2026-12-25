# Rule Workflow

Manages the project's conventions: the rule units of a workspace's document set — `R{n}` of its `rules.md`, and `S{n}` of `stack/{stack}/rules.md` for a convention only one stack has. A convention for every workspace is one unit in each.

It also keeps **notes**: observations that do not yet justify a convention, which it can list and prune (Notes).

**Contents:**

- Entry
- Core Invariants (Mandatory)
- Missing Rule Text
- Rule Tier Routing
- Notes
- Workflow: Convention Management
- Finalization Protocol (Mandatory)
- Rule Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Add rule"*, *"Add convention"*, *"Amend rule"*, *"Remove rule"*, *"Note this for later"*, *"List the rule notes"*, *"Prune the rule notes"*, and text after `/magicspec` that names no command and states a convention for the work, which the router runs here with its `[DR]` line (`SKILL.md`, Dispatch step 3); the override `/magicspec goal "{text}"` makes it an idea to build.

**Trigger:** `/magicspec rule <argument>`. The argument is required. Arguments:

- *(empty)* — the rule text the previous step of the conversation named (`help.md` Step 4), where another command run since ends the step, a read-only one (`status`, `help`) included; alternatives it left open go to the form, and the first line of the run is `[Intake] Taking {argument} — from the previous step. (Override: /magicspec rule "{other text}")`; otherwise the argument form asks for the rule text (Missing Rule Text)
- `{rule text}` — add the convention the text states: quoted text or text of several words
- `add {rule text}` — the same, with the action named
- `list` — list the rule units of the workspace and of its stacks
- `amend {id}` — amend that convention (`R3`, `S1`)
- `remove {id}` — remove that convention, after the single confirmation
- `note "{observation}"` — keep an observation as a note (Notes)
- `notes` — list the notes of the workspace, with the ones ready for admission marked
- `prune [{id}]` — remove the notes that have gone stale, or the one named (`N3`)

Examples: `/magicspec rule`, `/magicspec rule "tests are written before the code they cover"`, `/magicspec rule amend R3`, `/magicspec rule remove S1`, `/magicspec rule note "the export step failed again when the folder had a space in its name"`, `/magicspec rule notes`, `/magicspec rule prune`.

**Scope:** direct management of the project's conventions: the rule units of a set. Automatic rule capture during spec work is handled by `/magicspec spec`. Rule changes feed into `/magicspec plan` (plan updates) and `/magicspec run` (execution).

**Pipeline context:** `/magicspec rule` governs conventions used across `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`.

- **Admission**: an agent-originated rule must cite an observed occurrence and survive a with/without comparison; a user-stated rule is written at the strength stated. See `workflows/rule.md §Operational Logic`.
- **Finalization**: after writing a rule, run `node scripts/executor.js finalize --workflow=rule --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/rule.md §Finalization Protocol`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command rule [--workspace {name}] --text "{request}" --argument="{everything typed after the command}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value; `--argument` is left out when nothing was typed), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
   - **Checkpoints**: this run's record starts in the context load (`context.md` §Post-Resolution step 4) and each `Checkpoint:` line below is one `checkpoint --step` call. A run that ends on a HALT, a refusal or a cancelled form ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.
2. **Scope Guard**: Only modify the rule units of a set. The notes file is the one other file this workflow writes, and only for `note` and `prune` (Notes).
3. **Narrate Writes**: Apply changes immediately and show the diff inline AS the write happens. The one approval gate is Remove (a destructive action, E1); every other operation is silent-but-narrated.
4. **Auto-Init**: If `.magicspec/` is missing, silently execute `references/init.md`. If a `rules.md` is needed but absent, create it from its form (Init action) before writing.
5. **Versioning**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`. A set's files carry no version and no Document History. `.magicspec/` changes (including `.magicspec/{workspace}/rules.md`) do NOT run `update-engine-meta` — they are project-manifest, not engine (it covers the engine folder only).

## Missing Rule Text

`/magicspec rule` without a rule text: the text is this command's required argument, so it is asked for once (E7, [help.md](help.md) Step 4) and nothing is written before it is given. `amend {id}` and `remove {id}` carry their target and are not missing anything.

**Previous step first**: before the form, the text the previous step of the conversation named is taken (`help.md` Step 4): another command run since ends the step, a read-only one (`status`, `help`) included; alternatives it left open go to the form, and the first line of the run is `[Intake] Taking {argument} — from the previous step. (Override: /magicspec rule "{other text}")`.

1. **Suggestions**: the conventions proposed by the most recent Advisory Report of `analyze` in this conversation (its Action Proposals), at most three, each with the evidence the report cited, ranked by the strength of that evidence with the first marked recommended. No such report, or none that proposes a convention → the argument form is the free-text entry alone.
2. **Origin**: a chosen suggestion, or a text taken from the previous step of the conversation, is an agent-originated candidate and passes the Admission step in full; text the requester types is user-stated and is recorded at its stated strength.
3. **Collected**: the text the person typed passes the Input Pass, then continues at Operational Logic step 2; a chosen suggestion is an engine-made candidate and passes no pass. A dismissed form writes nothing and says so in one line.

## Rule Tier Routing

Determine the target on every add/amend/remove:

- **One workspace** → its `rules.md`: the rule names a workspace, references paths or tools of its scope, or applies to its domain. Signal words: *"in engine"*, *"for this workspace"*.
- **Every workspace** → the `rules.md` of each registered workspace, one unit in each, each as its own change, narrated `[DR] Writing {rule} into every workspace — {criterion}. (Override: /magicspec rule "{text}" with the workspace named)` and recorded as an `- Assumption:` line on each unit.
- **Ambiguous**: resolve autonomously (DA-6) — the active workspace. Narrate `[DR] Routing rule to {workspace} — {criterion}. (Override: re-run /magicspec rule naming the workspaces)`. No prompt: routing a rule is not an approval gate.

## Notes

A convention needs evidence, and a first occurrence is often not enough: the Admission Tests of a repeated-pattern trigger ask for two. A **note** keeps an observation until it is, or is not, worth a convention. Notes are kept in `.magicspec/{workspace}/rule-notes.md` (created with the first note; a project with a single workspace uses that workspace's), one entry each:

```markdown
## N{n} — {title}

- **Harm:** {what went wrong, or would go wrong, in one sentence}
- **Occurrences:** {k} — {date} {place: a file and line, a commit, or a failure reproduced in the session}; …
- **Candidate:** {the convention it might become, one sentence, or `none yet`}
```

- **`note "{observation}"`**: the text passes the Input Pass. An observation about a harm a note already holds adds an occurrence to that note and keeps its number; otherwise it is a new note at the next free `N{n}`. An observation that cites no place, commit or reproduced failure is kept with `Occurrences: 1 — unverified` and is never counted toward admission. A note never carries a secret: its place and kind are named. It writes the notes file and nothing else: no rules file, no version, no Document History. Reported as `[Rule] Note N{n}: {title} — {k} occurrence(s).`
- **Ready**: a note with two verified occurrences, or one in the irreversible class (Admission Tests), is *ready for admission*. This workflow never turns a note into a convention by itself: the list names `/magicspec rule "{candidate}"` as its next command, and the candidate then passes the Admission step in full as an agent-originated rule, the note cited as its evidence.
- **`notes`**: lists every note, newest first — `N{n} — {title} — {k} occurrence(s) — {age} old`, `ready` appended where it holds — and `No notes.` when there are none. Read-only.
- **`prune [{id}]`**: removes a note that has gone stale, one of: the file or component its places name no longer exists; a convention of either tier, a rule shipped in `CONSTITUTION.md` or a requirement of a unit now covers its harm; it holds one occurrence and is more than 90 days old. With an identifier it removes that note, whatever its state. Each removal is narrated with its reason and `(Revert: git restore {notes file})`, and the report is one line, `[Rule] Pruned {k} of {n} notes.` A note is not a convention: pruning asks no confirmation and never touches a rules file.

None of these three runs the reviews, the graph refresh or the finalization of a convention, because none changes one. They end with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`, and the next command is the one `notes` or the report names, or none.

## Workflow: Convention Management

```mermaid
graph TD
    A[Trigger: Rule Op] --> B[Pre-flight: Pre-reqs & Init]
    B --> C[Read the set's rules]
    C --> D[Routing: one workspace or every one?]
    D --> AD{Admission: should the rule exist?}
    AD -->|DECLINE| Z[Decision Record: nothing written]
    AD -->|file absent| D2[Init: Create rules.md]
    D2 --> E[Guards: duplication and contradiction]
    AD -->|target file exists| E
    E --> R[Reviews: Constitutional, then Rule Wording]
    R --> F[Apply Change: write the rule, narrate diff inline]
    F --> G[After the first version: record the change]
    G --> H[Check, graph and handoff]
```

### Operational Logic

1. **Pre-flight**: `node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.
   - `ok: true` → proceed.
   - Any other result → branch per `init.md §1`: `ENGINE_INTEGRITY` → **Scope Filter** (**HALT** only if in-scope); missing `.magicspec/` → silently execute `references/init.md`, then resume; unrecognized failure → **HALT**.
2. **Read**: load the `rules.md` and `stack/{stack}/rules.md` of the active workspace. Parse user intent into a declarative statement.
3. **Routing**: apply Rule Tier Routing to determine the target files.
4. **Admission**: activate `@role:constitutional-reviewer` (protocol steps 1-2) to decide whether the rule should exist before asking whether it conflicts. Applies to Add and Amend (Amend: its delta only); Remove and List skip it.
   - **Origin**: *user-stated* when the user supplied the normative text, *agent-originated* when the agent composed it (a T1-T3 proposal, analysis output, a clause added to a user's rule). The author of the text decides, not who ran the command. An origin that cannot be established counts as agent-originated; the Decision Record's override restates the rule as the user's own.
   - **Agent-originated** → apply the Admission Tests below. **User-stated** → record it at its stated strength and scope.
   - **DECLINE**: narrate one Decision Record — `[DR] Not codified: {candidate} — {no evidence | covered by {ref} | cost exceeds harm | placed at rung {n}}. (Override: {command})` — and stop; nothing is written. The override is `/magicspec rule add "{text}"`, or `/magicspec spec amend {address}` when the candidate is placed at a rung this workflow cannot write.
   - **Write reach**: this logic runs as `/magicspec rule` (writes rules only) and on behalf of `/magicspec spec`. Run as `/magicspec rule`, a placement at rung 1 or 2 (a note or a requirement in a unit) ends as the DECLINE record above, naming the governing unit; run on behalf of `/magicspec spec`, the note or requirement is written into the unit under edit. Rung 0 is the narration itself; rungs 3 and 4 continue to Guards.
   - **Admitted**: narrate a compact admission record of at most seven lines — Problem, Evidence, Without, With, Form & placement, Verdict — then continue.
   - `Checkpoint: admitted` — after the admission verdict, with the admission record or the decline as a decision.
5. **Guards**:
   - **Duplication**: if semantically overlaps with an existing convention, a rule shipped in `CONSTITUTION.md`, or a requirement of a unit → report the overlap as a non-blocking advisory and merge the change into the existing convention (skip it when identical); never register a duplicate silently.
   - **Removal**: deleting a convention is a destructive action (E1) — run the Dependency Scan (see Actions), then ask the single confirmation described there. Declined → abort.
6. **Reviews**: run the Constitutional Review, then the Rule Wording Review (both below). Both precede any write; a REJECT or a wording FAIL returns to the proposal, and nothing is written.
7. **Apply**: write the change to the target tier immediately once the reviews have passed (a Remove only after its confirmation, Guards). Output the diff inline. State the target and impact in past tense — e.g., `[Auto-Rule] Applied: R4 → rules.md of the workspace. (Revert: git restore .magicspec/{workspace}/rules.md)`.
   - **A rule of the set** is the unit `R{n}` of `rules.md`, at the next free number, in the form of `templates/set/rules.md`, or `S{n}` of `stack/{stack}/rules.md` (`templates/set/stack-rules.md`) with `Realizes: —` when only one stack has it. The unit gets no `From` line: the plan stage writes it. It may carry an `Example` line — the case that breaks the rule and the case that keeps it, in one line, taken from the occurrence that raised the rule (the evidence cited at admission for an agent-originated one); a rule that no reader could misread has none. The set's files carry no version and no Document History: the rule's origin — `user-stated`, or `agent` with the evidence citation — is narrated in the admission record.
   - **After the first version** (the workspace holds `product.md`) an added, amended or removed rule of the set is also a change in `changes.md`, recorded and placed as `workflows/spec.md` §A Later Input states: an amendment raises the unit's revision and keeps its `Was` line, a removal marks the unit `Withdrawn`. After the first version no unit is deleted, and an address is never reused.
   - **Check**: after writing a rule of the set, `node scripts/executor.js check-docs --workspace={active-workspace}`, correcting what it reports for what was written; findings that only a missing milestone or task causes may remain.
   - `Checkpoint: written`, with the file.
   - **Batch**: when the user requests several changes in one invocation, group into a single atomic update and narrate as one summary line.
   - **Batch Guard Failure**: if any single item in the batch waits for the removal confirmation, the entire atomic batch waits — no partial application. Once resolved, re-run the full batch (including the previously-clean items) as one atomic update.
   - **Approval-required exception** (E1): Remove waits for its single confirmation and then applies (inside a batch, the batch applies atomically once confirmed).

### Admission Tests

Applied by step 4 to an agent-originated candidate. Every answer cites evidence; "none" is a valid answer.

- **Evidence**: an observed occurrence of the harm the rule prevents — a file and line, a commit, or a failure reproduced in this session. A repeated-pattern trigger needs at least two instances. A scenario that could happen is not evidence. The only evidence-free case is harm in the irreversible class (destructive or irreversible actions, external release artifacts), and the coverage question below still applies to it. No citation → DECLINE (`no evidence`).
- **Without the rule**: does the cause persist once the cited occurrence is fixed where it happened; what already catches it (a convention, a rule shipped in `CONSTITUTION.md` or a workflow gate, a requirement of a unit, a test or hook); is the harm reversible. Cause gone or already covered → DECLINE (`covered by {ref}` or `cost exceeds harm`).
- **With the rule**: name each hazard the rule itself opens.
  - *friction*: adds a question, confirmation or approval — disqualifying for an agent-originated rule;
  - *deadlock*: a blocking condition the agent cannot satisfy with its tools, access and artifacts — disqualifying for the hard form;
  - *over-reach*: wording wider than the evidence ("every", "all", "any");
  - *cascade*: needs another rule to work or to exempt a case;
  - *conflict*: contradicts another rule at the same step;
  - *opened hole*: relaxes or exempts an existing guard.
  The last four are resolved by rewording to the evidence scope; a candidate that cannot be reworded free of them is declined.
- **Placement**: the lowest rung that covers the evidence — 0 no artifact (the narrated decision); 1 a note in the one unit concerned; 2 a requirement of the unit governing the domain; 3 a convention of one workspace; 4 a convention of every workspace. A higher rung needs evidence from its wider scope (every workspace: occurrences in two or more, or the user stated it as universal); in a single-workspace project rungs 3 and 4 coincide.
- **Form**: soft by default (the agent applies it; a violation is an advisory finding). The hard form — a halt, a blocking gate, a required confirmation — only for harm in the irreversible class, after a cited violation of the soft form, or when the user stated it. When an existing rule covers the concern, MODIFY it instead of adding one.
- **User-stated rule**: never declined, recorded at its stated strength and scope. Each unstated strengthening (blocking consequence, retroactive application, cascade to dependent artifacts, numeric threshold, enumeration, record format, extension to cases the user did not name) is a separate agent-originated candidate that must pass these tests on its own; one that fails is narrated as one Decision Record and not written. Hazards found in the user's own statement are reported as an advisory beside the write, never as a question.

### Actions

| Action | Logic |
| --- | --- |
| **Add** | The next free `R{n}` (or `S{n}`), as the Apply step states. The rule body states the constraint, its scope and a one-sentence rationale in at most 10 non-empty lines; procedures, record schemas, thresholds and enumerations belong to the unit that owns the domain, and process narration (Decision Records, duplication-check results, adoption stories) goes to the narration, never the body. |
| **Amend** | Match address/keyword → replace in place; on a set after its first version, as a change (Apply step). |
| **Remove** | Match address/keyword → **Dependency Scan** (below) → single confirmation → delete the entry; on a set after its first version, mark the unit `Withdrawn`. |
| **List** | Display the rule units of the workspace and of its stacks. |
| **Init** | Create `rules.md` of the workspace from `templates/set/rules.md` without its comment and placeholder unit. Called automatically before the first Add. |

**Remove — Dependency Scan**: before deleting, scan all `workflows/*.md` and `references/*.md` files and the documents of the set for references to the target address (e.g., `R1`, `S2`). Found references → include them in the confirmation: *"Convention `{ID}` is referenced by: [{file}: {context}]. Removing it may break workflow logic or spec compliance."* Deleting a rule is a destructive action (E1), so Remove asks one confirmation — a single consent question showing this list, with no separate approval step. After removal, references become the user's responsibility to update.

### Constitutional Review (Pre-Commitment)

Activate `@role:constitutional-reviewer` (protocol steps 3-7; the Admission stage already ran) to review the proposed rule before commitment. Interrogative hooks:

- **Core Conflict**: does this rule create a practical conflict with any existing convention? (e.g. a minimalism rule against a rule that adds mandatory manual steps).
- **Cognitive Consistency**: is the phrasing unquantified (hallucination risk) or redundant with an existing rule?
- **Operational Friction**: will this rule cause a "Cascade Failure" or excessive HALT points if applied in a parallel run?

### Rule Wording Review (Post-Verdict)

After the constitutional verdict APPROVE and before the rule is written, activate `@role:prompt-engineer` over the proposed rule text in composition with the rules already registered — rules are the highest-leverage prompts in the system, loaded on every operation. The pass may clarify an admitted rule's wording but never widen its scope, strength or cases; a widening is a new candidate for Admission. AMEND-level wording findings are applied as PASS-WITH-REWRITES; contradictions with already-registered rule text FAIL back to the proposal step. The constitutional-reviewer owns *conflict of meaning*; the prompt-engineer owns *clarity of wording* — no overlap.

### Write & Sync

Write the rule per the Apply step.

### Post-Write Impact

**Graph Refresh** (Add/Amend/Remove only — NOT for List, NOT for patch-only typo fixes): run once after the rule is written.

```bash
node scripts/executor.js export-wiki
```

Convention nodes change when rule entries are added or removed, invalidating the spec graph and wiki. Best-effort; on failure log `[Graph-Refresh] export-wiki failed: {err}. Wiki may be stale.` and continue.

**Constitutional Review (Post-Write)**: before notifying the user, activate `@role:constitutional-reviewer` again with these hooks:

- Does the new rule create a **practical conflict** with any existing convention in currently running workflows — not a formal contradiction, but a situation where two rules would give an agent contradictory instructions in the same step?
- Does the rule use vague qualifiers (`"significant"`, `"appropriate"`, `"usually"`) that would make it ambiguous to the agent that has to follow it?
- If applied retroactively to the last 3 completed tasks, would any of them have halted or produced different output?

Practical conflict found → **HALT** before notifying user. Report: *"Constitutional Review: Rule `R{n}` (already written) creates a practical conflict with `{address}` at step `{workflow}§{step}`. Run `/magicspec rule amend R{n}` to resolve it."* The rule is written, so the steps after the review and the finalization still run; the amendment is the next step of the report.

- **Notify**: inform user if the plan is now stale.
- **Next step (DA-6)**: compute and narrate exactly ONE next command — `/magicspec rule amend R{n}` when the review above found a conflict, before anything else; otherwise default `/magicspec plan {workspace}` (propagate the rule into the plan) when the plan has milestones and the rule waits for its `From` or a change for its milestone; choose `/magicspec analyze` instead only when the rule changes verification/compliance obligations; otherwise the command the finalization names. Narrate as a single `[DR]` line; the non-chosen option is an informational note, never a second offered command.

## Finalization Protocol (Mandatory)

After all workflow steps (incl. Graph Refresh + Constitutional Review) and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=rule --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with the version bump) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script, after the step it summarizes and before the Completion Checklist. The demand is advice for whoever chooses the model: never a warning and never a condition of running. The next step narrated above stays the command of this run; where the two differ, follow the narrated one.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Rule Completion Checklist

```
Rule Checklist — {operation}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Read the rules in scope (the set's rules and stack rules)
  ☐ Routing: the target files confirmed
  ☐ Scope: only the rule units targeted
  ☐ Guards: no semantic duplication; no contradiction with an existing convention
  ☐ Constitutional Review: `@role:constitutional-reviewer` activated; practical conflicts with existing conventions checked
  ☐ Rule of the set: recorded as a change after the first version and checked with `check-docs`
  ☐ Rules Parity: User notified when the plan is now stale
  ☐ Graph: export-wiki run after Add/Amend/Remove (skip for List and patch-only typo fixes)
  ☐ Engine Meta: `update-engine-meta` ONLY if files of this skill folder were modified (not for .magicspec/ changes)
  ☐ Admission (RA): origin recorded; an agent-originated candidate cited an occurrence and passed the with/without comparison, or was declined by one Decision Record; a user-stated rule written at its stated strength and scope; body within 10 non-empty lines
  ☐ Notes: `note` kept one entry (a repeated harm added an occurrence), `notes` listed read-only with the ready ones marked, `prune` removed only stale notes or the one named, each with its reason; none of them wrote a rule, ran a review or finalized, and no note became a convention by itself
  ☐ Command Intake (E7): a missing rule text was asked for once, through the argument form; a chosen suggestion or a text taken from the previous step passed Admission as agent-originated; a dismissed form wrote nothing
  ☐ Engineer Posture: no clarifying prompts outside the command intake (E7) and consent (E1, E2)
```

## Handoffs

Where this workflow may hand over, and when:

- **Create spec** → `/magicspec spec`: Specify behaviour a convention cannot carry.
- **Update the plan** → `/magicspec plan`: Revalidate the project plan after amending standing rules.
- **Audit specs** → `/magicspec spec`: Audit the units to ensure compliance with updated rules.
- **Admit a ready note** → `/magicspec rule "{candidate}"`: a note with two verified occurrences names its candidate; the rule passes the Admission step with the note as its evidence.
