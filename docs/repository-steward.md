# Repository Steward

This page is for the maintainers of this repository. It explains what keeps the issues, pull requests and releases in order, how it was set up on GitHub, how to run it and how to check that the setup still holds.

The work is split in two:

- **Workflows that run on their own.** They remind, clean up, report and propose updates. No AI agent runs in them.
- **The steward**, `/magicspec-dev steward`. An AI assistant that a maintainer starts in a session. It triages issues, answers them, reviews and merges pull requests and keeps the board. It never runs on a schedule.

Releases stay in the maintainer's hands: `/magicspec-dev release` cuts them, and the steward only reports when one is due.

## What Runs on Its Own

| Workflow | When it runs | What it does | What it never does |
| --- | --- | --- | --- |
| Tests (`test.yml`) | Every push to `master` and every pull request | Runs the toolchain checks and the regression harness on Ubuntu and Windows | Nothing outside the checkout |
| Steward release readiness (`steward-readiness.yml`) | Every push to `master`, Mondays, after a published release, by hand | Keeps one issue labelled `release-readiness` current: whether a release is due, its version and what each maintained line has gained since its own last tag | Tag or publish |
| Steward reminders (`steward-stale.yml`) | Daily | An issue labelled `status: needs-info` gets a reminder after 14 days without an answer and is closed as not planned 7 days later. A pull request gets the reminder only | Close a pull request |
| Branch cleanup (`branch-cleanup.yml`) | After a pull request is merged, Mondays, by hand | Deletes the branch of a merged pull request, and finished branches missed before | Delete `master`, a `v*` branch, a protected branch, or a branch with open or unmerged work |
| Dependabot (`.github/dependabot.yml`) | Weekly | Opens pull requests that update the workflow actions and the npm development tools. A release must be 14 days old before it is proposed | Merge anything |

The readiness issue has four states:

| State | Meaning |
| --- | --- |
| `none` | Nothing unreleased is waiting |
| `accumulating` | Changes are waiting, but no release is needed yet |
| `due` | Three or more changes are waiting, the oldest one has waited 21 days, or a fix of high priority was closed at least 3 days ago |
| `now` | A fix of critical priority is waiting: release as soon as possible |

The version it names is the content of `skills/magicspec/.version` on `master`. Every change to the engine raises that file, so it already names the next release.

## One-Time Setup

All steps below were done and verified on 2026-12-03. Repeat a step only when its check fails: after a change of ownership, a renamed check, or a new maintained line.

You need the GitHub CLI signed in as a repository admin, with the scopes `repo`, `workflow`, `project` and `read:org`:

```bash
gh auth status                       # lists the token scopes
gh auth refresh -s project,workflow  # adds a missing scope
```

Run the scripts from the repository root in Git Bash (on Windows) or any bash.

### 1. Labels

```bash
bash scripts/steward/labels.sh --dry-run   # lists the missing labels
bash scripts/steward/labels.sh             # creates them
```

The script creates only the labels that are missing and never changes one that exists. A second run creates nothing.

| Group | Labels |
| --- | --- |
| Priority | `priority: critical`, `priority: high`, `priority: medium`, `priority: low` |
| Status | `status: needs-info`, `status: stale`, `status: blocked`, `status: needs-maintainer`, `status: planning-owed` |
| Other | `steward: skip`, `agent-feedback`, `release-readiness` |

**Check:** `bash scripts/steward/labels.sh --dry-run` lists nothing. Without `status: needs-info` the reminder workflow finds nothing to do.

### 2. The Project Board

```bash
bash scripts/steward/board.sh ensure --dry-run   # prints every call it would make
bash scripts/steward/board.sh ensure             # creates what is missing
```

It creates the organization project **MagicSpec issues and pull requests** and links it to the repository. The project is public because the repository is. The script also adds:

- the fields **Status** (Triage, Backlog, Ready, In Progress, In Review, Done), **Priority** (Critical, High, Medium, Low), **Kind** (Bug, Feature, Docs, Question, Chore), **Started**, **Finished** and **Blocked**;
- the views **Flow** (a board by Status), **Triage queue**, **Awaiting maintainer** and **Finished**.

It deletes nothing, and a second run changes nothing.

Two settings of the project can only be made by hand.

**Column limits.** Open the **Flow** view, then the **⋯** menu in the column header → **Set limit**:

| Column | Limit |
| --- | --- |
| In Progress | 2 |
| In Review | 3 |

**Project workflows.** Open **⋯** at the top right of the project → **Workflows**:

| Workflow | Setting |
| --- | --- |
| Item closed | On, Status = Done |
| Pull request merged | On, Status = Done |
| Item reopened | On, Status = Triage |
| Auto-archive items | On, filter `is:closed updated:<@today-14d` |
| Auto-add to project | Off: the steward adds items itself |

**Check:** `bash scripts/steward/board.sh ids` prints the project number and the ids of every field and option, without an error.

### 3. The Ruleset of `master`

**Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**:

| Field | Value |
| --- | --- |
| Ruleset name | `Protect master` |
| Enforcement status | Active |
| Bypass list | **Repository admin**, mode **Always allow** |
| Target branches | **Include default branch** |
| Restrict deletions | On |
| Block force pushes | On |
| Require a pull request before merging | On, required approvals **0** |
| Require status checks to pass | On, with `toolchain (node 24)`, `harness (ubuntu-latest, node 24)` and `harness (windows-latest, node 24)` |
| Require branches to be up to date before merging | Off |

The bypass keeps the owner's direct pushes to `master` working. With **For pull requests only** in its place, a direct push is refused. Everyone else, a maintainer with the maintain role included, reaches `master` only through a pull request whose checks passed.

Do not require the `node 22` checks: `test.yml` lets them fail, so a required one could hold a pull request back for no reason. Leave **up to date** off, or every Dependabot pull request has to be rebased before it can merge.

A check appears in the search of **Add checks** only after it has run in the last days. If a job of `test.yml` is renamed, change the ruleset in the same change. A required check that no longer runs blocks every pull request with "Expected — Waiting for status to be reported".

The steward works through the maintainer's own `gh` sign-in, which is an admin and passes the bypass. The ruleset therefore does not limit the steward. The steward's own script does: `scripts/steward/act.sh` merges only with green checks, only the commit it reviewed, and never a locked path.

**Check:**

```bash
gh api repos/cronusio/magicspec/rulesets --jq '.[] | "\(.name) \(.enforcement)"'
```

It lists `Protect master active`.

### 4. The Ruleset of the Release Lines

The ruleset **Protect magicspec release lines** targets `refs/heads/v*` (today `v1.5`, `v2.1` and `v3.0`) with **Restrict deletions** and **Block force pushes**. Nothing more is needed.

Required checks on these branches are not set. Their `test.yml` is the one of their own line, with its own job names. To add them later:

1. Open the last run of `test.yml` on that branch and copy the job names.
2. In the ruleset, turn on **Require status checks to pass** with those names.
3. Add **Repository admin** with **Always allow** to its **Bypass list**, so that ports pushed by the maintainer still pass.

### 5. A Trusted Contributor Who May Merge

Today the owner is the only collaborator. Take this step when a contributor has earned the right to merge.

**Settings** → **Collaborators and teams** → **Add people** → their login → role **Maintain** → **Add**. They accept the invitation.

The maintain role lets them merge pull requests and manage issues, labels and the board. It does not give them the settings, the secrets or the rulesets. Through the ruleset of step 3 they merge only pull requests whose checks passed. The steward counts their approval and their merge as a maintainer's. A collaborator with the write role is a contributor: their pull requests get the same review as anyone's.

To take the right back, change their role or remove them on the same page.

If **Add people** is not offered, the organization keeps invitations of outside collaborators to its owners. That is set in the organization's **Settings** → **Member privileges** → **Repository outside collaborators**.

### 6. Settings That Must Stay On

| Setting | Where | Value |
| --- | --- | --- |
| Automatically delete head branches | **Settings** → **General** → **Pull Requests** | On |
| Approval for running fork pull request workflows | **Settings** → **Actions** → **General** | Require approval for first-time contributors |
| Workflow permissions | **Settings** → **Actions** → **General** | Read repository contents. Each workflow asks for the permissions it needs |
| Dependabot alerts | **Settings** → **Advanced Security** | Enabled |
| Dependabot security updates | **Settings** → **Advanced Security** | Enabled |

**Check:**

```bash
gh api repos/cronusio/magicspec --jq '.delete_branch_on_merge, .security_and_analysis.dependabot_security_updates.status'
gh api repos/cronusio/magicspec/vulnerability-alerts -i | head -1   # HTTP 204 means alerts are on
```

## Running the Steward

Start it in an agent session in this repository:

```text
/magicspec-dev steward [scope] [--order priority|number] [--mode act|report]
```

| Argument | Values | Default |
| --- | --- | --- |
| scope | `all`, `issues`, `prs`, `board`, `readiness`, `setup`, or one item `#<n>` | `all` |
| `--order` | `priority` (critical first, oldest first within a priority) or `number` | `priority` |
| `--mode` | `act` performs the actions, `report` only lists them | `act` |

Start with `--mode report` after any change to the setup or the profile, and read the report before the first `act` run.

**It starts with your local work.** A run with the scope `all`, `prs` or `#<n>` first looks at what your working copy holds and GitHub lacks: changes not committed, commits not pushed. You can start it right after a session that changed many files and leave. Before it reads an issue or a pull request, the steward

1. looks for credentials in the changes and runs the repository's checks;
2. commits them on the branch they lie on, `master` included, with the files of `.magicspec/` in a commit of their own;
3. puts them on top of what `master` gained meanwhile, settles conflicts, and pushes, never by force.

Nothing is discarded. Work that still fails its checks after three rounds of repair goes to a local branch `steward/aside-<date>`. The report names the branch and what failed, and `git switch <branch>` brings the work back. Work that holds a credential, an unfinished merge or rebase, and files another session is writing stay where they are. The run then changes no code, and `act.sh merge` refuses every pull request that changes one of the same files.

To see what a run would find: `bash scripts/steward/local.sh`. To keep local work out of its hands, set `carry_local: approval` under `autonomy:` in `.github/steward.yml`.

**It does not wait for you.** A run asks no question on its way. What only you can decide is in the report under "Waiting for you", with a recommendation, and the run goes on with the next item. The permission prompts of your agent are a different matter: they come from its own settings, and a prompt nobody answers stops the run. Before you leave one alone, choose a permission mode there that does not stop at `git`, `gh`, `node` and `bash scripts/steward/` commands.

**What it does without asking:**

- commits and pushes your local work, as above;
- labels and moves items on the board;
- acknowledges issues, asks for information and answers;
- closes duplicates, spam and issues whose request for information went unanswered;
- reviews pull requests;
- merges, always with green checks: its own changes after an independent review, Dependabot updates within one major version, a maintainer's pull request, and a contributor's pull request after a full review;
- deletes the branch of a merged pull request.

**What it always leaves to a maintainer.** It labels such an item `status: needs-maintainer`:

- a pull request that changes a locked path: the steward's own scripts (`scripts/steward/`) and rules (`skills/magicspec-dev/`), the release scripts, everything under `.github/` except `test.yml`, and `.agents/` and `.claude/`;
- a change to the engine folder `skills/magicspec/` whose version and integrity manifest are not updated in the same pull request;
- a Dependabot update across a major version;
- a decision the review cannot settle.

**What it never does:** tag or publish a release, force-push or rewrite history, delete issues, comments or tags, change settings, permissions or secrets, or block people.

**Approving or declining on an item.** Where the steward waits for a maintainer, comment on the item with a first line of `/steward approve`, or `/steward decline <reason>`, or leave an approving review. Only a person with the admin or maintain role counts.

**Keeping it away from an item.** Add the label `steward: skip`. The steward also leaves alone an item assigned to a person other than the account it runs as.

Every message it posts says that an AI assistant wrote it, and ends with a hidden marker line. Do not remove the markers: they are its memory between runs.

Its settings are in `.github/steward.yml`: the guides it follows, the board title, the protected paths, the allowed bots, the release lines and the readiness thresholds. A key left out takes its default. `bash scripts/steward/profile.sh list` shows every value and where it comes from, and reports a key it does not know.

## Releasing

A release is cut by a maintainer with `/magicspec-dev release`, when the readiness issue says `due` or `now`.

1. Add the section `## [x.y.z]` for the engine version to `CHANGELOG.md`. The release publishes exactly that section as its notes.
2. `node scripts/release.js` prints the plan and every blocker. It changes nothing.
3. `node scripts/release.js --yes` publishes:
   1. it runs the regression harness, the version event and the sync, and commits what they changed;
   2. it pushes the branch and waits for the `test.yml` run of that commit, for up to one hour;
   3. only after a successful run, it checks the tag with `scripts/release-set.js`: the tag is `v` plus the engine version, it exists neither here nor on `origin`, the commit is the pushed tip, and the changelog holds the section;
   4. it creates the tag and pushes it.
4. The tag push starts the release job. The job checks the tag again (`release-set.js --tagged`), builds and checks the archive, and publishes the GitHub release with the changelog section as its notes.

When the test run fails or does not finish, the script stops with the branch pushed and no tag. Fix what failed and push it, then run `--yes` again.

## Checking the Setup

After a change of the repository's ownership, its maintainers or `test.yml`, run:

```bash
bash scripts/steward/labels.sh --dry-run   # lists nothing
bash scripts/steward/board.sh ids          # prints the ids, no error
bash scripts/steward/profile.sh list       # no unknown key
bash scripts/steward/context.sh            # permission ADMIN or MAINTAIN, scopes_ok yes
```

Then compare the rulesets with steps 3 and 4, and run `/magicspec-dev steward --mode report`.

## When Something Goes Wrong

| Symptom | Cause | What to do |
| --- | --- | --- |
| Every pull request waits on "Expected — Waiting for status to be reported" | A required check was renamed or removed in `test.yml` | Update the check names in the ruleset of `master` |
| A direct push to `master` is refused | The bypass of the ruleset is missing, or is not **Always allow** | Fix the **Bypass list** of `Protect master` |
| The steward skips the board | The CLI token has no `project` scope | `gh auth refresh -s project` |
| Pushing a workflow file is refused | The CLI token has no `workflow` scope | `gh auth refresh -s workflow` |
| A Dependabot pull request stays open | A major version jump, or a change outside the shapes the steward can check | Review and merge it yourself |
| Branch cleanup run by hand deletes nothing | A manual run is a dry run by default | Run it again with **dry_run** unticked |
| The readiness issue does not update | The readiness workflow failed | Open its last run under **Actions**. Running `bash scripts/steward/readiness.sh` locally prints the same notice without publishing it |
| The steward refuses a merge you expected | `act.sh` found a locked path, a stale engine manifest, red checks, a changed head commit or a file that changed in your working copy too | Read the refusal line in the steward's report. A locked path is always merged by a maintainer. Over local work: commit and push it, or let the next run carry it |
| A branch `steward/aside-<date>` appeared | Local work failed its checks and was set aside | `git switch` to it, repair what the report names, and merge it into `master` |
