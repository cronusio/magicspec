# Rule Workflow

Manages project conventions across a two-tier rules system:

- **Global**: `.magicspec/RULES.md` — Universal Constitution (§1–6) + cross-workspace §7 conventions.
- **Workspace**: `.magicspec/{workspace}/RULES.md` — workspace-local §7 conventions only; inherits global, never overrides §1–6.

It also keeps **notes**: observations that do not yet justify a convention, which it can list and prune (Notes).

**Contents:**

- Entry
- Core Invariants (Mandatory)
- Missing Rule Text
- Rule Tier Routing
- Notes
- Workflow: Convention Management
- On a 4.0 Workspace
- Finalization Protocol (Mandatory)
- Rule Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Add rule"*, *"Add convention"*, *"Amend rule"*, *"Remove rule"*, *"Note this for later"*, *"List the rule notes"*, *"Prune the rule notes"*, and text after `/magicspec` that names no command and states a convention for the work, which the router runs here with its `[DR]` line (`SKILL.md`, Dispatch step 3); the override `/magicspec goal "{text}"` makes it an idea to build.

**Trigger:** `/magicspec rule <argument>`. The argument is required. Arguments:

- *(empty)* — the argument form asks for the rule text (Missing Rule Text)
- `{rule text}` — add the convention the text states
- `amend {id}` — amend that convention (`C7`, `WC2`)
- `remove {id}` — remove that convention, after the single confirmation
- `note "{observation}"` — keep an observation as a note (Notes)
- `notes` — list the notes of the workspace, with the ones ready for admission marked
- `prune [{id}]` — remove the notes that have gone stale, or the one named (`N3`)

Examples: `/magicspec rule`, `/magicspec rule "tests are written before the code they cover"`, `/magicspec rule amend C7`, `/magicspec rule remove WC2`, `/magicspec rule note "the export step failed again when the folder had a space in its name"`, `/magicspec rule notes`, `/magicspec rule prune`.

**Scope:** direct management of RULES.md §7 Project Conventions. Automatic rule capture during spec work is handled by `/magicspec spec`. Rule changes feed into `/magicspec plan` (plan updates) and `/magicspec run` (execution).

**Pipeline context:** `/magicspec rule` governs conventions used across `/magicspec spec` → `/magicspec plan` → `/magicspec task` → `/magicspec run`.

- **Admission**: an agent-originated rule must cite an observed occurrence and survive a with/without comparison; a user-stated rule is written at the strength stated. See `workflows/rule.md §Operational Logic`.
- **Finalization**: after writing RULES.md, run `node scripts/executor.js finalize --workflow=rule --workspace={active-workspace}` and display output verbatim. Never auto-commit. See `workflows/rule.md §Finalization Protocol`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked (IP-5).

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js resolve-workspace --command rule [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace and print its `Narration:` line once.
   - **Checkpoints**: this run's record starts in the context load (`context.md` §Post-Resolution step 5) and each `Checkpoint:` line below is one `checkpoint --step` call. A run that ends on a HALT, a refusal or a cancelled form ends with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`.
2. **Scope Guard**: Only modify §7. Sections 1-6 are the **Universal Constitution**; amend ONLY if explicitly targeted by user. The notes file is the one other file this workflow writes, and only for `note` and `prune` (Notes).
3. **Narrate Writes (C25)**: Apply changes immediately and show the diff inline AS the write happens. Approval gates apply ONLY at C9 objective gates — Core-Amendment (§1–6), Constitutional Guard and Remove (a destructive action, gate 1). All other §7 operations are silent-but-narrated.
4. **Auto-Init**: If `.magicspec/` or system files missing, silently execute `references/init.md`. If workspace RULES.md is needed but absent, auto-create from template (see Init action) before writing.
5. **Versioning (C14)**: If this skill folder is modified → `node scripts/executor.js update-engine-meta`. **Rules**: bump Minor (add/amend), Major (remove), Patch (typos). Update Document History in target file. `.magicspec/` changes (including `.magicspec/{workspace}/RULES.md`) do NOT trigger C14 — they are project-manifest, not engine (C14 scope is the engine folder only).

## Missing Rule Text

`/magicspec rule` without a rule text: the text is this command's required argument, so it is asked for once (E7, [help.md](help.md) Step 4) and nothing is written before it is given. `amend {id}` and `remove {id}` carry their target and are not missing anything.

1. **Suggestions**: the conventions proposed by the most recent Advisory Report of `analyze` in this conversation (its Action Proposals), at most three, each with the evidence the report cited, ranked by DA-3 with the first marked recommended. No such report, or none that proposes a convention → the argument form is the free-text entry alone.
2. **Origin**: a chosen suggestion is an agent-originated candidate and passes the Admission step in full; text the requester types is user-stated and is recorded at its stated strength (RA-5).
3. **Collected**: the text the person typed passes the Input Pass, then continues at Operational Logic step 2; a chosen suggestion is an engine-made candidate and passes no pass. A dismissed form writes nothing and says so in one line.

## Rule Tier Routing

Determine target tier on every add/amend/remove:

- **Workspace tier** → `.magicspec/{workspace}/RULES.md`: rule names a workspace, references workspace-scoped paths/tools, or applies to one workspace's domain. Signal words: *"in engine"*, *"for this workspace"*, *"this workspace"*.
- **Global tier** → `.magicspec/RULES.md`: rule applies uniformly regardless of active workspace, or no workspace is active.
- **Ambiguous**: resolve autonomously (DA-6) — default to the **workspace tier** when a workspace is active, else **global**. Narrate `[DR] Routing rule to {tier} — {criterion}. (Override: re-run /magicspec rule with an explicit tier)`. No prompt: rule-tier routing is not an approval gate (gates are Core-Amendment §1–6, Constitutional Guard and Remove only, per Invariant 3).

## Notes

A convention needs evidence, and a first occurrence is often not enough: the Admission Tests of a repeated-pattern trigger ask for two. A **note** keeps an observation until it is, or is not, worth a convention. Notes are kept in `.magicspec/{workspace}/rule-notes.md` (created with the first note; a project with a single workspace uses that workspace's), one entry each:

```markdown
## N{n} — {title}

- **Harm:** {what went wrong, or would go wrong, in one sentence}
- **Occurrences:** {k} — {date} {place: a file and line, a commit, or a failure reproduced in the session}; …
- **Candidate:** {the convention it might become, one sentence, or `none yet`}
```

- **`note "{observation}"`**: the text passes the Input Pass. An observation about a harm a note already holds adds an occurrence to that note and keeps its number; otherwise it is a new note at the next free `N{n}`. An observation that cites no place, commit or reproduced failure is kept with `Occurrences: 1 — unverified` and is never counted toward admission. A note never carries a secret: its place and kind are named. It writes the notes file and nothing else: no `RULES.md`, no version, no Document History. Reported as `[Rule] Note N{n}: {title} — {k} occurrence(s).`
- **Ready**: a note with two verified occurrences, or one in the irreversible class (C9, Admission Tests), is *ready for admission*. This workflow never turns a note into a convention by itself: the list names `/magicspec rule "{candidate}"` as its next command, and the candidate then passes the Admission step in full as an agent-originated rule, the note cited as its evidence.
- **`notes`**: lists every note, newest first — `N{n} — {title} — {k} occurrence(s) — {age} old`, `ready` appended where it holds — and `No notes.` when there are none. Read-only.
- **`prune [{id}]`**: removes a note that has gone stale, one of: the file or component its places name no longer exists; a convention of either tier, a rule shipped in `CONSTITUTION.md` or a regulation in a specification now covers its harm; it holds one occurrence and is more than 90 days old. With an identifier it removes that note, whatever its state. Each removal is narrated with its reason and `(Revert: git restore {notes file})`, and the report is one line, `[Rule] Pruned {k} of {n} notes.` A note is not a convention: pruning asks no confirmation and never touches a `RULES.md`.

None of these three runs the reviews, the graph refresh or the finalization of a convention, because none changes one. They end with `node scripts/executor.js checkpoint --workspace={active-workspace} --clear`, and the next command is the one `notes` or the report names, or none.

## Workflow: Convention Management

```mermaid
graph TD
    A[Trigger: Rule Op] --> B[Pre-flight: Pre-reqs & Init]
    B --> C[Read Global RULES.md + Workspace RULES.md]
    C --> D[Tier Routing: Global or Workspace?]
    D --> AD{Admission: should the rule exist?}
    AD -->|DECLINE| Z[Decision Record: nothing written]
    AD -->|workspace tier, file absent| D2[Init: Create workspace RULES.md]
    D2 --> E[Guards: DUP across both tiers & CONSTRUCT]
    AD -->|global or workspace file exists| E
    E --> R[Reviews: Constitutional, then Rule Wording]
    R --> F[Apply Change: Write target RULES.md, narrate diff inline]
    F --> G[Update History & Version]
    G --> H[Impact Analysis: Audit/Plan-Sync]
```

### Operational Logic

1. **Pre-flight**: `node scripts/executor.js check-prerequisites --json --workspace={active-workspace}`.
   - `ok: true` → proceed.
   - Any other result → branch per `init.md §1`: `ENGINE_INTEGRITY` / `GHOST_REGISTRY` → **C15 Filter** (**HALT** only if in-scope); missing `.magicspec/` → silently execute `references/init.md`, then resume; unrecognized failure → **HALT**.
2. **Read**: load global `.magicspec/RULES.md`. If workspace is active and `.magicspec/{workspace}/RULES.md` exists, load it too. Parse user intent into a declarative statement.
3. **Tier Routing**: apply Rule Tier Routing logic to determine target file.
4. **Admission**: activate `@role:constitutional-reviewer` (protocol steps 1-2) to decide whether the rule should exist before asking whether it conflicts. Applies to Add and Amend (Amend: its delta only); Remove and List skip it.
   - **Origin**: *user-stated* when the user supplied the normative text, *agent-originated* when the agent composed it (a T1-T3 proposal, analysis output, a clause added to a user's rule). The author of the text decides, not who ran the command. An origin that cannot be established counts as agent-originated; the Decision Record's override restates the rule as the user's own.
   - **Agent-originated** → apply the Admission Tests below. **User-stated** → record it at its stated strength and scope (RA-5).
   - **DECLINE**: narrate one Decision Record — `[DR] Not codified: {candidate} — {no evidence | covered by {ref} | cost exceeds harm | placed at rung {n}}. (Override: {command})` — and stop; nothing is written. The override is `/magicspec rule add "{text}"`, or `/magicspec spec amend {spec}` when the candidate is placed at a rung this workflow cannot write.
   - **Write reach**: this logic runs as `/magicspec rule` (writes `RULES.md` only) and on behalf of `/magicspec spec`. Run as `/magicspec rule`, a placement at rung 1 or 2 (a note or a regulation in a specification) ends as the DECLINE record above, naming the governing specification; run on behalf of `/magicspec spec`, the note or regulation is written into the specification under edit. Rung 0 is the narration itself; rungs 3 and 4 continue to Guards.
   - **Admitted**: narrate a compact admission record of at most seven lines — Problem, Evidence, Without, With, Form & placement, Verdict — then continue.
   - `Checkpoint: admitted` — after the admission verdict, with the admission record or the decline as a decision.
5. **Guards**:
   - **Core-Amendment Routing**: if user's target matches §1–6 (not §7) → route as a **core amendment**. Inform: *"This targets core section §{N}. Core amendments require explicit approval and trigger a Major version bump."* Require user confirmation. Confirmed → apply to target core section. Denied → abort.
   - **Constitutional**: if a new §7 rule contradicts §1-6 core → **HALT** + report.
   - **Duplication**: if semantically overlaps with any C{N} in EITHER tier, a rule shipped in `CONSTITUTION.md`, or a regulation inside a specification → report the overlap as a non-blocking advisory and merge the change into the existing convention (skip it when identical); never register a duplicate silently.
   - **Removal**: deleting a convention is a destructive action (C9 gate 1) — run the Dependency Scan (see Actions), then ask the single confirmation described there. Declined → abort.
6. **Reviews**: run the Constitutional Review, then the Rule Wording Review (both below). Both precede any write; a REJECT or a wording FAIL returns to the proposal, and nothing is written.
7. **Apply (C9 default)**: write the change to the target tier immediately once the reviews have passed (a Remove only after its confirmation, Guards). Output the diff inline. State target tier and version impact in past tense — e.g., `[Auto-Rule] Applied: WC1 → workspace RULES.md, 1.0.0 → 1.1.0. (Revert: git restore .magicspec/{workspace}/RULES.md)`. The Document History row of the target file records the rule's origin — `user-stated`, or `agent` with the evidence citation (RA-6); when the file has no Document History section (the workspace `RULES.md` template ships without one), create it. `Checkpoint: written`, with the file.
   - **Batch**: when user requests multiple §7 changes in one invocation, group into a single atomic update and narrate as one summary line.
   - **Batch Version Precedence**: when a batch mixes actions with different version impacts (Add/Amend = Minor, Remove = Major), apply the single highest-precedence bump (Major > Minor > Patch) for the atomic update — never bump more than once per invocation.
   - **Batch Guard Failure**: if any single item in the batch triggers an approval-required gate (Core-Amendment routing or Constitutional conflict), the entire atomic batch HALTs — no partial application. Once resolved, re-run the full batch (including the previously-clean items) as one atomic update.
   - **Approval-required exceptions** (C9 objective gates): Core-Amendment to §1–6 (Guards) and Constitutional Guard conflicts — these HALT until user confirms — and Remove, which waits for its single confirmation and then applies (inside a batch, the batch applies atomically once confirmed).

### Admission Tests

Applied by step 4 to an agent-originated candidate. Every answer cites evidence; "none" is a valid answer.

- **Evidence**: an observed occurrence of the harm the rule prevents — a file and line, a commit, or a failure reproduced in this session. A repeated-pattern trigger needs at least two instances. A scenario that could happen is not evidence. The only evidence-free case is harm in the irreversible class (destructive or irreversible actions, external release artifacts), and the coverage question below still applies to it. No citation → DECLINE (`no evidence`).
- **Without the rule**: does the cause persist once the cited occurrence is fixed where it happened; what already catches it (constitution §1-6, a convention, a rule shipped in `CONSTITUTION.md` or a workflow gate, a regulation in a specification, a test or hook); is the harm reversible. Cause gone or already covered → DECLINE (`covered by {ref}` or `cost exceeds harm`).
- **With the rule**: name each hazard the rule itself opens.
  - *friction*: adds a question, confirmation or approval — disqualifying for an agent-originated rule;
  - *deadlock*: a blocking condition the agent cannot satisfy with its tools, access and artifacts — disqualifying for the hard form;
  - *over-reach*: wording wider than the evidence ("every", "all", "any");
  - *cascade*: needs another rule to work or to exempt a case;
  - *conflict*: contradicts another rule at the same step;
  - *opened hole*: relaxes or exempts an existing guard.
  The last four are resolved by rewording to the evidence scope; a candidate that cannot be reworded free of them is declined.
- **Placement**: the lowest rung that covers the evidence — 0 no artifact (the narrated decision); 1 a note in the one specification concerned; 2 a regulation in the specification governing the domain; 3 a workspace convention; 4 a global convention. A higher rung needs evidence from its wider scope (global: occurrences in two or more workspaces, or the user stated it as universal); in a single-workspace project rungs 3 and 4 coincide and Tier Routing decides.
- **Form**: soft by default (the agent applies it; a violation is an advisory finding). The hard form — a halt, a blocking gate, a required confirmation — only for harm in the irreversible class, after a cited violation of the soft form, or when the user stated it. When an existing rule covers the concern, MODIFY it instead of adding one.
- **User-stated rule**: never declined, recorded at its stated strength and scope. Each unstated strengthening (blocking consequence, retroactive application, cascade to dependent artifacts, numeric threshold, enumeration, record format, extension to cases the user did not name) is a separate agent-originated candidate that must pass these tests on its own; one that fails is narrated as one Decision Record and not written. Hazards found in the user's own statement are reported as an advisory beside the write, never as a question.

### Actions

| Action | Logic | Version |
| --- | --- | --- |
| **Add** | Global: highest C{N} → append after it in §7. Workspace: highest WC{N} in `## Workspace Conventions` → append; if none yet, start at WC1. The rule body states the constraint, its scope and a one-sentence rationale in at most 10 non-empty lines; procedures, record schemas, thresholds and enumerations belong to the specification that owns the domain, and process narration (Decision Records, duplication-check results, adoption stories) goes to the Document History row, never the body (RA-6). | Minor |
| **Amend** | Match ID/keyword in target tier → replace in place. | Minor |
| **Remove** | Match ID/keyword in target tier → **Dependency Scan** (below) → single confirmation → delete entry. | Major |
| **List** | Display all §7 entries from global RULES.md; if workspace RULES.md exists, display its conventions separately. | N/A |
| **Init** | Create `.magicspec/{workspace}/RULES.md` from template if absent. Called automatically before first workspace-tier Add. | N/A |

**Remove — Dependency Scan**: before deleting, scan all `workflows/*.md` and `references/*.md` files and the `.magicspec/` spec files for references to the target convention ID (e.g., `C3`, `WC1`). Found references → include them in the confirmation: *"Convention `{ID}` is referenced by: [{file}: {context}]. Removing it may break workflow logic or spec compliance."* Deleting a rule is a destructive action (C9 gate 1), so Remove asks one confirmation — a single DA-5 question showing this list, with no separate approval step. After removal, references become the user's responsibility to update.

**Workspace RULES.md template** (used by Init action):

```
# {Workspace} Specification Rules

**Workspace:** {workspace}
**Inherits:** [../RULES.md](../RULES.md)
**Version:** 1.0.0
**Status:** Active

## Overview

Workspace-local conventions for `{workspace}`. Supplements (never overrides) the global constitution in `.magicspec/RULES.md`. Sections §1–6 apply universally.

## Workspace Conventions

```

### Constitutional Review (Pre-Commitment)

Activate `@role:constitutional-reviewer` (protocol steps 3-7; the Admission stage already ran) to review the proposed rule before commitment. Interrogative hooks:

- **Core Conflict**: does this rule create a practical conflict with any existing convention? (e.g. C2 Minimalism vs. a rule that adds mandatory manual steps).
- **Cognitive Consistency**: is the phrasing unquantified (hallucination risk) or redundant with a global rule?
- **Operational Friction**: will this rule cause a "Cascade Failure" or excessive HALT points if applied in a standard Parallel workflow (C3)?

### Rule Wording Review (Post-Verdict)

After the constitutional verdict APPROVE and before the rule is written, activate `@role:prompt-engineer` over the proposed rule text in composition with the existing constitution tiers — rules are the highest-leverage prompts in the system, loaded on every operation. The pass may clarify an admitted rule's wording but never widen its scope, strength or cases; a widening is a new candidate for Admission (RA-9). AMEND-level wording findings are applied as PASS-WITH-REWRITES; contradictions with already-registered rule text FAIL back to the proposal step. The constitutional-reviewer owns *conflict of meaning*; the prompt-engineer owns *clarity of wording* — no overlap (PQ-7).

### Write & Sync

Write target `RULES.md` and update history and version per the Apply step.

### Post-Write Impact

**Graph Refresh** (Add/Amend/Remove only — NOT for List, NOT for patch-only typo fixes): run once after RULES.md is written.

```bash
node scripts/executor.js export-wiki
```

Convention nodes change when rule entries are added or removed, invalidating the spec graph and wiki. Best-effort; on failure log `[Graph-Refresh] export-wiki failed: {err}. Wiki may be stale.` and continue.

**Constitutional Review (Post-Write)**: before notifying the user, activate `@role:constitutional-reviewer` again with these hooks:

- Does the new rule create a **practical conflict** with any existing convention in currently running workflows — not a formal contradiction, but a situation where two rules would give an agent contradictory instructions in the same step?
- Does the rule use vague qualifiers (`"significant"`, `"appropriate"`, `"usually"`) that would make it ambiguous under C13 (Agent Cognitive Discipline)?
- If applied retroactively to the last 3 completed tasks, would any of them have halted or produced different output?

Practical conflict found → **HALT** before notifying user. Report: *"C24 Constitutional Review: Rule `C{N}` (already written) creates a practical conflict with `{C-ID}` at step `{workflow}§{step}`. Run `/magicspec rule amend C{N}` to resolve it."*

- **Notify**: inform user if the plan is now stale.
- **Next step (DA-6)**: compute and narrate exactly ONE next command — default `/magicspec plan {workspace}` (propagate the rule into the plan); choose `/magicspec spec audit` instead only when the rule changes verification/compliance obligations. Narrate as a single `[DR]` line; the non-chosen option is an informational note, never a second offered command.

## On a 4.0 Workspace

Taken when the resolved workspace's entry in `workspace.json` carries `"format": "4"`; the steps below replace the workflow steps above, and every other section of this body applies unchanged. On any other workspace this section is skipped.

The global constitution `.magicspec/RULES.md` is unchanged: a global-tier rule is written there as above. **A project with no global constitution** (`.magicspec/RULES.md` absent) has no global tier: a convention meant for every workspace is written into the `rules.md` of each registered workspace in the 4.0 format, one unit in each, each as its own change, narrated `[DR] Writing {rule} into every workspace — the project has no global constitution. (Override: /magicspec rule "{text}" with the workspace named)` and recorded as an `- Assumption:` line on each unit. The notes of Notes are kept per workspace as above. A workspace-tier rule is a unit of the set instead of an entry of a workspace `RULES.md`, which a set does not have. Tier Routing, Admission, the guards (duplication checked across the constitution and the set's rule units), `@role:constitutional-reviewer` before and after the write, the wording review and the one confirmation of Remove apply as written; the set's files carry no version and no Document History.

1. **Write** the rule as the unit `R{n}` of `rules.md` of the workspace, at the next free number, in the form of `templates/set/rules.md`; an absent file is created from that template without its comment and placeholder unit. The unit gets no `From` line: the plan stage writes it. A convention only one stack has is `S{n}` of `stack/{stack}/rules.md` (`templates/set/stack-rules.md`), with `Realizes: —`. `Checkpoint: written`, with the file.
2. **After the first version** (the workspace holds `product.md`) an added, amended or removed rule is also a change in `changes.md`, recorded and placed as step 3 of `workflows/spec.md` §On a 4.0 Workspace states: an amendment raises the unit's revision and keeps its `Was` line, a removal marks the unit `Withdrawn`. After the first version no unit is deleted, and an address is never reused.
3. **Check**: `node scripts/executor.js check-docs --workspace={active-workspace}`, correcting what it reports for what was written; findings that only a missing milestone or task causes may remain. Then `node scripts/executor.js export-wiki`.
4. **Handoff**: `/magicspec plan {workspace}` when the plan has milestones and the rule waits for its `From` or a change for its milestone; otherwise the command the finalization names.

## Finalization Protocol (Mandatory)

After all workflow steps (incl. Graph Refresh + Constitutional Review) and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=rule --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with version bump + CHANGELOG entry) or `⏭️ No significant changes detected`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line — `Next: /magicspec {command} {argument} — {demand} reasoning` — printed once by the script, after the step it summarizes and before the Completion Checklist. The demand is advice for whoever chooses the model: never a warning and never a condition of running.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/workspace.json`.

## Rule Completion Checklist

```
Rule Checklist — {operation}
  ☐ Workspace Routing: `resolve-workspace` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Read full RULES.md (global + workspace if active); §1-6 core invariants respected
  ☐ Tier routing: target file confirmed (global RULES.md or workspace RULES.md)
  ☐ Scope: only §7 target (unless core amendment requested)
  ☐ Guards: no semantic duplication across both tiers; no core contradiction
  ☐ Constitutional Review: `@role:constitutional-reviewer` activated; practical conflicts with existing conventions checked
  ☐ Version bumped (Major/Minor/Patch); Document History updated in target file
  ☐ Rules Parity: User notified if TASKS.md requires update/sync
  ☐ Graph: export-wiki run after Add/Amend/Remove (skip for List and patch-only typo fixes)
  ☐ Engine Meta: C14 bump ONLY if files of this skill folder were modified (not for .magicspec/ changes)
  ☐ Admission (RA): origin recorded; an agent-originated candidate cited an occurrence and passed the with/without comparison, or was declined by one Decision Record; a user-stated rule written at its stated strength and scope; body within 10 non-empty lines
  ☐ Notes: `note` kept one entry (a repeated harm added an occurrence), `notes` listed read-only with the ready ones marked, `prune` removed only stale notes or the one named, each with its reason; none of them wrote a `RULES.md`, ran a review or finalized, and no note became a convention by itself
  ☐ Command Intake (E7): a missing rule text was asked for once, through the argument form; a chosen suggestion passed Admission as agent-originated; a dismissed form wrote nothing
  ☐ Engineer Posture (C25): no clarifying prompts outside the command intake (E7) and C9 objective gates
```

## Handoffs

Where this workflow may hand over, and when:

- **Create spec** → `/magicspec spec`: Create a new specification document.
- **Update the plan** → `/magicspec plan`: Revalidate the project plan after amending standing rules.
- **Audit specs** → `/magicspec spec`: Audit specifications to ensure compliance with updated rules.
- **Admit a ready note** → `/magicspec rule "{candidate}"`: a note with two verified occurrences names its candidate; the rule passes the Admission step with the note as its evidence.
