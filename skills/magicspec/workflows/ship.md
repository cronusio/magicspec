---
description: Workflow for delivering finished work — one stage per call: commit, push, pr, land, watch, release or revert; consent only before publishing and deploying, and revert as the one way back.
---

# Ship Workflow

Carries finished work out of the working tree, one stage per call. `commit` runs the tests, scans for secrets and splits the change into commits that each build; `push` sends the branch to its remote; `pr` opens the pull request, or takes over another contributor's pull request on a new branch; `land` merges what the person named; `watch` probes a URL or a command against the last measurement and names the way back on a confirmed failure; `release` raises the version, writes the changelog, prepares the packages and tags locally, and publishes after one consent; `revert` goes back to a named commit or an earlier state as a new commit with its reason. Outside a goal that asks for commits, this is the only command that commits. It carries the work as it stands: it changes no product code, and the one way back is `revert`.

**Contents:**

- Entry
- Argument Routing
- Core Invariants (Mandatory)
- Workflow: One Stage
- The Stages
- Report
- Finalization Protocol (Mandatory)
- Ship Completion Checklist
- Handoffs

## Entry

**Triggers:** *"Commit this"*, *"Commit my changes"*, *"Push"*, *"Open a pull request"*, *"Take over this pull request"*, *"Merge it"*, *"Land the pull request"*, *"Is it still working after the deploy"*, *"Cut a release"*, *"Release a patch"*, *"Tag the release"*, *"Revert that"*, *"Go back to the last good commit"*, *"Ship it"*.

**Trigger:** `/magicspec ship [stage] [argument]`. The stage is optional. Arguments:

- *(empty)* — the stage the state of the project calls for (Argument Routing); the report says which was taken
- `commit ["{message}"]` — the working tree's changes, as one or more commits; the quoted text is guidance for the message
- `push` — the current branch to its remote
- `pr [{number}] ["{description}"]` — open the pull request of the current branch; with a number, take over that pull request on a new branch
- `land [{pull request or branch}]` — merge what is named; the pull request of the current branch when none is named
- `watch [{url or command}]` — probe it against the last measurement; the probes of the last measurement when none is named
- `release [patch|minor|major]` — raise the version by that level; the level the history calls for when none is named
- `revert {commit, tag or state} ["{reason}"]` — go back to it as a new commit
- `{workspace} …` — any of the above in a specific workspace

Examples: `/magicspec ship commit`, `/magicspec ship push`, `/magicspec ship pr`, `/magicspec ship pr 128`, `/magicspec ship land 131`, `/magicspec ship watch https://staging.example.com/health`, `/magicspec ship release minor`, `/magicspec ship revert a1b2c3d "the export drops rows"`.

**Scope:**

- **Ownership**: this workflow writes version-control state — commits, branches, tags and what the remote holds — and, in `release`, the version of the product's own manifests and its `CHANGELOG.md`. It writes no product code, no test, no document of the set, no plan, no task, no rule and nothing under the state folder; the changes it carries are the ones the working tree already holds.
- **Reads**: the version-control state (`git status`, `git log`, `git diff`, the remote and its branches), the project's own build, test and packaging commands (found as `measure.md` Step 2 finds them), the review records `.magicspec/{workspace}/reviews/` and the measure reports `.magicspec/{workspace}/measures/`, the task files and `memory/state.md` of the workspace (for the warning of `pr`) and the rules. A missing record of an earlier stage is reported and never guessed.
- **Consent**: asked only before publishing — the step of `release` that sends a version out of the machine — and before deploying — a deploy that `land` or `release` would start. Naming a stage is the request for what the stage does: `commit`, `push`, `pr`, `land` and `revert` ask nothing. A consent is one question with at most three fixed options, the forecast's winner marked as the default (E2).
- **Asks nothing else**: an absent stage, level or target runs its default and says which (E7); a fork is decided by the Consequence Forecast and narrated as one `[DR]` line (DA-4, DA-10). A `revert` with no target is the one stage that asks for it, through the argument form (E7).
- **Pipeline**: `ship` sits after the pipeline and beside it: it carries what `run` or `fix` finished, and `watch` feeds `/magicspec fix` and back to `revert`. One stage per invocation: this workflow ends by reporting and naming one next command, and never starts it.
- **Finalization**: after the stage and the report, run `node scripts/executor.js finalize --workflow=ship --workspace={active-workspace}` and display output verbatim. Never auto-commit: the commits of a stage are the stage's own, and the finalization stages and commits nothing. The finalization is the engine's own act, not a write of this workflow: it updates the session state (`memory/state.md`), a change of the working tree that the next `commit` carries in its state commit. See `workflows/ship.md §Finalization Protocol`.

## Argument Routing

| Input | Detection | Result |
| --- | --- | --- |
| *(empty)* | No argument | **Default stage**, by the state, in this order: uncommitted changes → `commit`; commits the remote lacks → `push`; a pushed branch, not the default one, with no pull request → `pr`; an open pull request of the branch → `land`; otherwise nothing is done and the report says the work is delivered. Narrate `[DR] Taking {stage} — {criterion}. (Override: /magicspec ship {stage})` |
| `commit`, `push`, `pr`, `land`, `watch`, `release`, `revert` | The keyword, unquoted | **That stage** |
| `"{text}"` after a stage | Quoted text | **Guidance**: the commit message, the pull request description or the reason of a revert |
| a number, `#{n}` or a pull request URL | After `pr`, `land` or `watch` | **A pull request** |
| a commit, a tag or a range | After `revert` | **The state to go back to** |
| `patch`, `minor`, `major` | After `release` | **The level** |
| a URL, or a quoted command | After `watch` | **The probe** |
| `{workspace} …` | First token is a workspace | **Scoped**: the same, in that workspace |

> **Disambiguation**: a single unquoted word that matches both a workspace and a stage → workspace takes priority; force the stage by writing `ship {stage}` after the workspace. A word that is neither a stage, a workspace nor a value of a stage is reported in one line and nothing is done.
> **A directive about order or membership** ("postpone", "plan the release") is not this workflow's: name `/magicspec plan` with it as the one next step and do nothing.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or an `- Open:` line where the work lands and narrated as one `[DR]` line, never asked. A quoted message, description or reason runs the pass; a stage, a workspace, a number, a reference, a level, a URL and a quoted probe command are names and values and run none.

## Core Invariants (Mandatory)

1. **Context (Zero-Prompt)**: Apply [context.md](../references/context.md) as a whole — every section applies unless it names other workflows. Choose the workspace first, by the engine's chain (`context.md` §Workspace Resolution Chain): run `node scripts/executor.js context-load --command ship [--workspace {name}] --text "{request}"` (`--workspace` only when the invocation names a registered workspace; `{request}` is the rest of the argument, and when it is empty `--text` is left out: the script refuses an empty value), take its `Workspace:` line as the active workspace, print its `Narration:` line once and relay its other lines (`context.md` §Workspace Resolution Chain).
2. **Rules First**: read `rules.md` of the workspace, its `stack/{stack}/rules.md` and the live lines of `memory/state.md` before any stage; a rule the change breaks is named in the report. The `- Open:` lines of `memory/state.md` that name what a stage touches are shown before it, as in `run.md`; one that forbids the stage's action stops that stage.
3. **Auto-Init**: if `.magicspec/` or system files are missing, silently execute `references/init.md` (do not prompt the user).
4. **Logic Guards**:
   - **Read before acting**: every stage begins with `git status`, the current branch, its upstream and the remote. A directory that is not a repository is reported in one line and nothing is done: this workflow never runs `git init`. A detached head or an unfinished merge, rebase or revert is reported and nothing is done.
   - **Carries, never changes**: no product file is edited, normalized or repaired on the way; the stages that write a file are `release` (the version and the changelog) and `revert` (the files it restores). A check that fails is reported with `fix`, never worked around.
   - **No history is rewritten**: no force-push, no `reset --hard`, no `clean`, no `checkout` or `restore` that discards changes, no amend of a commit already pushed, no deletion of a branch or tag, and no `--no-verify`. A push the remote rejects is reported with the remote's reason and the one next command; it is never forced.
   - **Evidence before every commit**: the project's own tests pass and no secret is in the change (`commit`). A secret is reported by its place and its kind, never its value, anywhere. The commit that the secret scan or the tests stop is not made, and the report names `fix` for it.
   - **One way back**: `revert` is the only stage that goes back, and it goes back by a new commit that names its reason. Nothing else of this body, and nothing in the pipeline, undoes shipped work.
   - **Consent only where the units say**: the one question before publishing and the one before deploying (Scope). No other question is asked in any stage, and a refused consent leaves everything the stage did so far in place and publishes or deploys nothing.
   - **Safety**: remote operations go only to the project's own remote and hosting. A `watch` probe reads only: a `GET` of a URL, a command that changes nothing, applied once to the target the person named; it applies no load and never runs against a target the person did not name.
   - **Containment**: a commit message and a pull request description may name the task or address they close; that is git metadata. The `CHANGELOG.md`, the version files and every product file may not (`CONSTITUTION.md` §6). A release's packages never include the state folder, the engine folder or the host copies generated from it; a package that would is reported and not published. This workflow adds no step of the engine to the project's build, packaging or continuous-integration files.
   - **One Stage**: after the report, end the invocation. The next stage is named, never started.
5. **Engine Integrity**: if this skill folder is modified → `node scripts/executor.js update-engine-meta`.

## Workflow: One Stage

```mermaid
graph TD
    A[Trigger: ship] --> B[1 Read the version-control state and the records]
    B --> C[2 Choose the stage]
    C --> D[3 Run the stage]
    D -->|a check fails or a secret is found| H[Stop the stage and name fix]
    D -->|publish or deploy ahead| E[4 One consent]
    E -->|given| F[5 Publish or deploy]
    E -->|refused| G[Leave the work in place]
    D --> I[Report and the one next command]
    F --> I
    G --> I
    H --> I
```

### Steps

1. **Read the version-control state and the records**. Read the rules and the live lines of `memory/state.md`, then the state of the repository: the branch and its upstream, the changes of the working tree and the index, the commits past the upstream and past the default branch, the remote and, for `pr`, `land` and `watch`, the pull request and its checks as the hosting reports them (the host's own command-line client when it has one, otherwise the remote's address and a statement that the pull request is opened by hand). The review records and the measure reports are read only by the stages that name them.
2. **Choose the stage**. The stage the invocation names, or the default of Argument Routing. A stage whose precondition does not hold — nothing to commit, nothing to push, no pull request to land — is reported in one line and nothing is done.
3. **Run the stage** (The Stages below). Each stage ends in a state the next one reads; none starts the next.
4. **One consent**, only where a stage reaches publishing or deploying (The Stages: `release` and `land`). The question names what leaves the machine or what starts, has at most three fixed options, and marks the default the Consequence Forecast picks: the option that publishes or deploys nothing, since a published version or a started deploy cannot be taken back by this workflow. It also says what stays permanent and what way back there is — the next version, `revert`, the rollback of the hosting — or that there is none (`CONSTITUTION.md` §11).
5. **Publish or deploy**, only after the consent, by the project's own commands. A refused or unanswered consent publishes and deploys nothing and is reported.

## The Stages

### commit

1. **Collect**: the changes of the working tree and the index. Nothing to commit is reported. Untracked files that the project's ignore rules do not name are listed in the report and included only when they belong to the change by their place and name; build output, caches and editor files are never included.
2. **Run the tests**: the project's own build and tests, found from its manifests, scripts and continuous-integration files (`measure.md` Step 2), run in their ordinary form. A failure stops the stage: nothing is committed, the failing check is named with at most three lines of what it said, and `fix` is the next command.
3. **Scan for secrets**: every added line of the change and every added file name — keys, tokens, passwords, connection strings with credentials, private key blocks and files such as `.env`. A finding stops the stage as in step 2; it is reported by its place and its kind, and its value is written nowhere.
4. **Split**: group the change into commits by what each does, ordered so that each commit builds on its own. Each commit's own content is built — in a disposable `git worktree` that is removed afterwards, never in the working tree — and a commit that does not build is joined to the commit that makes it build. The files of the state folder, where the project tracks them, go in a commit of their own, so that the product's history builds without the scaffold. A change that does one thing is one commit.
5. **Commit**: each commit with a message in the convention the project's own `git log` shows (a conventional prefix when it uses one), a subject that says what changed and a body that says why when the subject does not. The message names the task or address it closes when the change came from one (git metadata, Core Invariant 4). On the default branch of a project whose history arrives through pull requests, the commits go to a new branch named from the change (`[DR]`).

### push

The current branch to its upstream, or to `origin` with the upstream set when it has none. Nothing to push is reported. A push the remote rejects (the remote holds commits the branch lacks) is reported with the remote's reason, and the next command is a `git pull --rebase` the person runs or a `revert`; it is never forced, and the branch is never rewritten to make it pass.

### pr

1. **No number**: the pull request of the current branch against the default branch of the remote. A branch that is the default branch has nothing to open. The branch is pushed as part of opening when the remote lacks it. The title and the description say what changed and why, from the commits of the branch and the guidance given. They are written for the person who reviews: the smallest account that lets them judge the change — what was wrong or missing, what is different now, how it was checked, with the command and its outcome — then, only where it holds, what cannot be taken back once merged (a migration of data, a published interface, a removed setting), who is affected, and where to begin reading a large diff. A visible change carries an image before and after when that saves the reviewer a checkout; a change nobody sees carries none, and no image shows a secret or a person's data.
2. **Warn, never refuse**: before opening, check two things and put each warning in the description and in the report, in one line — *open tasks*: the tasks of the set's task files (`stack/{stack}/tasks/`) that `memory/state.md` does not record as done and that the branch's commits name, by address, or, when none is named, the count of the active milestone's open tasks; and *a missing review*: `node scripts/executor.js review-scope --workspace={active-workspace}` names a file under `Judge:`, or its `Newest:` line says `fail`. The pull request is opened either way.
3. **With a number**: take over another contributor's pull request. Fetch its head into a **new branch** named from the number (`pr-{n}`), merge the pull request's base branch into it, and leave the contributor's branch untouched. A merge that conflicts is stopped, its files are listed and the merge is aborted, leaving the new branch at the pull request's head. A clean merge is built and tested as in `commit`; then the new branch is pushed and a new pull request is opened that cites the original and its author. Nothing is added to the contributor's pull request, and it is neither closed nor edited.

### land

1. **Find what was named**: the pull request, or the branch whose pull request it is. Nothing named and the current branch has no open pull request is reported.
2. **Check**: the hosting's required checks have passed and the pull request can merge. A check that has not passed, a conflict or a missing approval the hosting requires is reported with `fix` or the unmet requirement; no protection is bypassed and no administrator override is used.
3. **Merge** with the method the project already uses (the hosting's setting, else what its last merges show). The merged branch is kept; deleting it is left to the person.
4. **Deploy**: when the project's setup shows that the merge starts a deploy (a deploy workflow of its continuous integration, an environment of the hosting, a deploy command its documents name), the consent of Step 4 is asked before the merge. Its options are only those the project's setup allows: *land and deploy*, *land and hold the deploy* when the deploy can be held, *do not land*; the default is the one that deploys nothing. A project with no deploy asks nothing.

### watch

1. **Choose the probes**: the URL or command named; otherwise the probes of the last measurement (`measures/performance.md`, its `Last run` section, the command that took each figure, and `measures/health.md`). With neither, the report says there is nothing to probe and names `/magicspec measure` as the way to record one.
2. **Probe**: each probe once, read-only (Core Invariant 4). A probe that fails is repeated until the failure is confirmed — three failing runs in a row, or three runs that agree within ten percent on a figure past its budget — and a probe that recovers on a repeat is a pass that says it was flaky.
3. **Compare** each figure with the last measurement's median and budget: within the budget and no more than ten percent slower than the median is a pass; a figure beyond either is a failure, with both numbers in the report.
4. **Name the way**: a confirmed failure that began with the last landed change — the probe passed on the commit before it, or the last measurement predates it — names `/magicspec ship revert {that commit}`, the reversible step; a confirmed failure that cannot be tied to that change names `/magicspec fix "{the failure}"`. Nothing is reverted or repaired here.

### release

1. **Prepare**: a clean working tree on the branch the project releases from (the default branch, else the one its last tags sit on); anything else is reported and nothing is done. The project's own tests pass and the change holds no secret (`commit`, steps 2 and 3).
2. **Choose the level**: the level named; otherwise the history since the last tag decides — a breaking change → `major`, a new behaviour → `minor`, otherwise `patch` — narrated as `[DR] Releasing {level} — {criterion}. (Override: /magicspec ship release {level})`. The new version is the last tag's, or the manifest's when no tag exists, raised by the level; a project that holds no version starts at `0.1.0`. A version kept local earlier — with no level named, the last tag stands on the last commit of the branch and the remote lacks it — is taken as it is: nothing is raised, written or tagged, and the run goes on with Steps 4 and 6. A release that stopped before its tag — a commit `release: v{version}` since the last tag, its heading in `CHANGELOG.md`, no tag of that version — is taken up, not raised again: the version stays, or a level named now puts another in its place; its section gains what was committed since, in one more such commit; and the run goes on with Steps 4 to 6.
3. **Write the version and the changelog**: the version in every manifest of the project that carries one; and `CHANGELOG.md` through `node scripts/executor.js release-changelog --version={version}` when its `[Unreleased]` section holds an entry, otherwise a section written from the commits since the last tag, grouped by kind and in plain words. The changelog names no task, milestone, address or file of the state folder (Core Invariant 4); a commit message and a pull request description may name an address (git metadata). The two changes are one commit, `release: v{version}`.
4. **Prepare the packages**: the project's own packaging commands, run locally, and the package contents checked against Core Invariant 4 (Containment). Nothing leaves the machine yet.
5. **Tag locally**: an annotated tag `v{version}` on the last commit of the branch. The tag is not pushed.
6. **Consent, then publish**: the one question of Step 4 — *publish v{version}*, *keep it local*; the default is *keep it local*. After a yes: the branch and the tag are pushed, the packages are published by the project's own commands, and the release is created on the hosting when the project uses one. Where publishing would also deploy, the deploy is covered by the same question and the report says so. After *keep it local* the release commit and the tag stay, and the report names `/magicspec ship release` to publish later. A version already published is never replaced: its tag, packages and files stay as they are, and a mistake in it is corrected by the next version.

### revert

1. **The target**: a commit, a range, a tag, or an earlier state of the project named in words (*"the state before the import"*), resolved to one commit by `git log`. No target given asks for it once, through the argument form (`help.md` Step 4), with the last landed commit first and marked. A target that does not resolve is reported and nothing is done.
2. **The tree must be clean**: uncommitted changes are reported and `/magicspec ship commit` is named; nothing is reverted over them.
3. **Go back by a new commit**: for a commit, `git revert` of it (a merge commit by its first parent); for a state, the reverts of the commits after it, in reverse order, made as one new commit whose tree is that state's. History is never reset and never rewritten, and a pushed commit is reverted the same way.
4. **Its reason**: the commit message names the commit or state it goes back to and a `Reason:` line — the person's words; when none were given, the observable cause (a failing probe of `watch`, a failing check, a finding of a record), and when there is none, `Reason: none given`. A reason is never invented.
5. **A conflict** stops the stage: the files are listed, the revert is aborted so the tree is as it was, and the report says why it could not be made as one commit.

## Report

End the invocation with one report in this layout, then the finalization output:

```plaintext
[Ship] {stage} — {what it did, in one line}
  {the lines of the stage, below}
Next: {one command}
```

The lines of a stage:

- `commit`: `Commits: {n} — {short hash} {subject} …` · `Checks: tests {passed | failed}, secrets {none | {k} found, by place and kind}`
- `push`: `Pushed {branch} → {remote}/{branch} — {n} commits`
- `pr`: `Pull request #{n} {url} — {title}` · `Warnings: {open tasks, missing review, or none}`; for a takeover also `Taken over from #{m} on branch pr-{m}`
- `land`: `Merged #{n} into {base} by {method}` · `Deploy: {none | started after consent | held | not started — consent refused}`
- `watch`: one line per probe — `{target}: {pass | flaky | failed, confirmed} — {figure} against {median or budget}`
- `release`: `v{old} → v{new} ({level})` · `Packages: {names}` · `Tag: v{new} {local | published}`
- `revert`: `Reverted {commit or state} as {short hash}` · `Reason: {reason}`

A stage that stopped says what stopped it as its first line. The `Next:` line is exactly one command, named and not started: after `commit`, `/magicspec ship push`; after `push`, `/magicspec ship pr`, or, from the default branch, what follows `land`; after `pr`, `/magicspec run` when open tasks were warned of, else `/magicspec review diff` when a review was missing, else `/magicspec ship land {n}`; after `land`, `/magicspec ship watch` when a deploy ran or a measurement exists, else `nothing to hand on`; after `watch`, the command its Step 4 names on a failure, else `nothing to hand on`; after a published `release`, `/magicspec ship watch`; after a `release` kept local, `/magicspec ship release`; after `revert`, `/magicspec ship push`; after a stopped stage, `/magicspec fix "{what stopped it}"` or the one command that clears it. A delivery with nothing to hand on ends `Next: nothing to hand on — {the statement}` and names no command.

## Finalization Protocol (Mandatory)

After the report and **before** the Completion Checklist:

1. Run `node scripts/executor.js finalize --workflow=ship --workspace={active-workspace}`. Output is either `✅ Finalization complete` (with the version bump) or `⏭️ No significant changes detected`. A stage writes no record the finalization counts — what it carries is committed, pushed or released, never left as a change — so its usual result is the skip, which lists `(none)`.
2. **Display the entire script output verbatim** in a fenced block. It ends with the handoff line of the pipeline state — advice for whoever chooses the model, never a warning and never a condition of running. The report's own `Next:` line stays the command this stage names; where the two differ, follow the report's. The finalization commits nothing.
3. Script exit non-zero → emit WARNING, do NOT block the Completion Checklist.

**Opt-out**: `MAGIC_FINALIZE=0` env var, or `finalization.enabled = false` in `.magicspec/settings.json`.

## Ship Completion Checklist

```
Ship Workflow Checklist — {stage}
  ☐ Workspace Routing: `context-load` chose the workspace before any workspace file was read; with more than one workspace registered its line `[Workspace] {name} — {signal}. (Override: /magicspec {command} {other} …)` was printed once
  ☐ Input Pass: a quoted message, description or reason passed through `@role:prompt-engineer`; stages, numbers, references, levels, URLs and quoted probe commands ran none
  ☐ An absent stage took its default by the state, and the one `[DR]` line said which; nothing was asked for it
  ☐ The rules and the live lines of `memory/state.md` read; the repository state read first (branch, upstream, remote, changes); no `git init`, no work on a detached head or in an unfinished merge
  ☐ One stage ran: commit, push, pr, land, watch, release or revert
  ☐ Commit: the tests passed and no secret was found before each commit; the change was split so that each commit builds, checked in a disposable worktree; the files of the state folder in their own commit; a failed check or a secret stopped the stage and named `fix`
  ☐ Pr: opened with a warning, never a refusal, for open tasks or a missing review; a takeover on a new branch with its base merged, the contributor's branch and pull request untouched
  ☐ Land: required checks respected, no protection bypassed, the method the project uses; consent asked only when the merge starts a deploy
  ☐ Watch: read-only probes, a failure confirmed by repetition, compared with the last measurement, `revert` or `fix` named and nothing reverted or repaired
  ☐ Release: the version raised by the level, changelog and version in one commit, packages prepared without the state folder or engine folder, tag local, one consent before anything was published, saying what stays permanent and the way back; no published version replaced
  ☐ Revert: a new commit, a named reason, no reset, no rewrite, no force
  ☐ No history rewritten, no hook skipped, no secret value written anywhere, no deletion of a branch or tag
  ☐ Containment: the changelog, versions and product files name no task, milestone, address or state-folder path; no step of the engine added to the project's build, packaging or continuous integration
  ☐ Consent: asked only before publishing and before deploying, one question with at most three fixed options and the default that publishes or deploys nothing; refused consent published and deployed nothing
  ☐ Report printed in the layout above; exactly one next command named and not started
  ☐ Finalization: `finalize --workflow=ship --workspace={active-workspace}` ran after the report and before this checklist, its output displayed verbatim; nothing was committed by it; a non-zero exit was a warning and blocked nothing
  ☐ Engine Meta: `update-engine-meta` run if files of this skill folder were modified
  ☐ One stage: the next command was named and not started
  ☐ Engineer Posture: decisions made and narrated; no "Go" prompts
  ☐ Decision Autonomy: elective forks resolved as [DR] one-liners; next step computed and narrated (DA-6), never asked; questions only for consent (E1, E2), the intake survey (E6) or the command intake at the invocation (E7)
```

## Handoffs

Where this workflow may hand over, and when:

- **A failed check or a secret** → `/magicspec fix "{what stopped it}"`: the failing test, or the place and kind of the secret, is the defect.
- **Open tasks warned of** → `/magicspec run`: the work the branch leaves open is carried by `run`.
- **A missing review** → `/magicspec review diff`: the diff of the branch is judged before it lands.
- **A confirmed failure after landing** → `/magicspec ship revert {commit}` when it began with the last change, otherwise `/magicspec fix "{the failure}"`.
- **A measurement to probe against** → `/magicspec measure`: when `watch` finds none, a measurement gives the next `watch` its figures.
- **Nothing to hand on** → end with the statement; a later `/magicspec ship` takes the stage the state then calls for.
