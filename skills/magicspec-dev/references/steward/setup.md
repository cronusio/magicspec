# Setup

`/magicspec-dev steward setup` makes the repository ready for the steward. Run the steps in order; each one leaves what already exists untouched and reports it.

1. **Context.** `bash scripts/steward/context.sh`. Stop with the report if `permission` is not `ADMIN`, `MAINTAIN` or `WRITE`; name a missing scope with `gh auth refresh -s <scope>` (`project` for the board, `workflow` for pushing workflow files).
2. **Profile.** If `.github/steward.yml` is missing, write it with only the keys whose value differs from the defaults of `bash scripts/steward/profile.sh list`: the guides, the board title, the priority examples, the sensitive paths, the allowed bots, `autonomy.merge_external: allowed`, the release procedure, the skipped release subjects and the maintained lines. Show the file to the person. An existing profile is never overwritten; `profile.sh list` reports an unknown key in it.
3. **Files.** Check that each file the steward relies on is in place, and report the ones that are not:
   - `.github/workflows/steward-readiness.yml` (the readiness), `.github/workflows/steward-stale.yml` (the reminders; its `days-before-stale` and `days-before-close` are `timing.needs_info_reminder_days` and `timing.needs_info_close_days`), `.github/workflows/branch-cleanup.yml` (runs `scripts/steward/prune-branches.sh`), `.github/dependabot.yml`;
   - `.github/ISSUE_TEMPLATE/` with the bug report, change proposal and agent feedback forms, and `.github/PULL_REQUEST_TEMPLATE.md`;
   - `.github/steward-priorities.md` (`triage.priority_examples`).
   These are files of the repository, changed by a commit like any other; a file that differs from what this setup expects is shown as a difference, never overwritten.
4. **GitHub** (outward actions; one approval covers both): `bash scripts/steward/labels.sh`, then `bash scripts/steward/board.sh ensure`. A second run creates nothing.
5. **Manual steps.** Print the table below with the values filled in.
6. **First run.** Run `/magicspec-dev steward --mode report` and show the report. Start acting only after the person has read it.

## Manual Steps for the Maintainer

| Step | Where |
| --- | --- |
| A ruleset for `master`: block force pushes and deletion; the owner keeps pushing directly (bypass for the admin role); require the `test.yml` checks for pull requests | Settings → Rules → Rulesets |
| The same ruleset for the earlier release lines `v3.0` and `v2.1` | Settings → Rules → Rulesets |
| Delete head branches after merge | Settings → General → Pull Requests → Automatically delete head branches |
| Keep approval required for workflow runs from first-time contributors | Settings → Actions → General |
| A trusted contributor who may merge: the maintain role | Settings → Collaborators and teams |
| Column limits on the Flow view: In Progress `board.wip_in_progress`, In Review `board.wip_in_review` | Project → Flow → column menu → Set limit |
| Project workflows: Item closed → Done; Pull request merged → Done; Item reopened → Triage; Auto-archive items closed more than `board.done_retention_days` days ago | Project → ⋯ → Workflows |
| Dependabot alerts and security updates | Settings → Code security |

The steward never changes these settings itself.
