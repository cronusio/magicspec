# Local Work

How a run settles what the working copy holds before it reads the tracker. The changes and commits you find are the maintainer's own work, usually of the session before this one: carry them, ask nothing about them, and discard nothing. This step reads no issue and no pull request, so nothing written by others can steer what is pushed.

It runs with the scopes `all`, `prs` and `#<n>`. With any other scope, and in report mode, read the state, change nothing and put it in the report: such a run merges nothing and changes no code.

## 1. Read the State

`bash scripts/steward/local.sh`. Note `branch`: the run ends on it.

| `state` | Do |
| --- | --- |
| `clean` | go on with the run |
| `behind` | `bash scripts/steward/local.sh integrate`, then go on |
| `carry` | § 2, or § 4 when `bash scripts/steward/profile.sh get autonomy.carry_local` prints `approval` |
| `blocked` | § 4: a merge, rebase, cherry-pick or revert is unfinished, or no branch is checked out |

## 2. Carry It

1. **Look for credentials**: `bash scripts/steward/local.sh scan`. A finding → § 4.
2. **Check it**: note `tree`, then run the checks of `references/steward/changes.md` § 3 step 4 on the work, and `node skills/magicspec/scripts/executor.js update-engine-meta --check` when it changes `skills/magicspec/`; a stale manifest is repaired by the version event. An open planning record (a `Now` line, a task not done) does not hold the work back: the checks decide.
   - A check fails → repair the cause and run the checks again, at most three rounds. It still fails → § 3.
   - Read the state again. A `tree` you did not change yourself means that another session is writing here → § 4.
3. **Commit it** on the branch it lies on, `master` included, by steps 4 and 5 of the `commit` stage of `skills/magicspec/workflows/ship.md`: one commit for each thing the change does, the files of `.magicspec/` in a commit of their own, each message in the convention of `git log`. No finalization runs here. Untracked files that are plainly scratch (a log, a dump, a build output) are left out, named in the report, and moved to a folder outside the repository so that the copy is clean.
4. **Bring it up to date**: `bash scripts/steward/local.sh integrate`. At a conflict it lists the files and leaves the branch as it was. Then settle the conflict yourself: `git rebase --rebase-merges <upstream>`, and in each file keep what both sides meant. `skills/magicspec/.version` and `.checksums` are never merged by hand: take the upstream's and run the version event again after the rebase. A record of `.magicspec/` whose number the upstream has taken gets the next free one, with every place that names it. When you cannot tell what one side meant, `git rebase --abort` → § 3.
5. **Check again** when step 4 brought in anything, then `bash scripts/steward/local.sh push`. A push refused because the branch moved meanwhile: step 4 once more. Refused for another reason: say it in the report → § 4.
6. **The main line too.** On another branch, only push it: whether it becomes a pull request is the maintainer's decision, and one that is open is worked in step 7 of the run. When `main_ahead` is not 0, `git switch master` and carry its commits in the same way.

## 3. Set It Aside

For work whose checks still fail and for a conflict you cannot settle: `bash scripts/steward/local.sh aside steward/aside-<date>` (add `-2` when the name is taken). It commits everything to that local branch, which is not pushed, and sets `master` back to its upstream. A refused commit leaves everything where it was → § 4. The report names, under "Waiting for you", the branch, the check that fails with at most three lines of what it said, and `git switch <branch>`, which brings the work back. Go on with the run.

## 4. Leave It

The work stays exactly as it is and goes under "Waiting for you" with the reason: a credential (its file, never its value), the unfinished operation, the other session, the profile, the refusal. Go on with the tracker without touching the files:

- change no code: skip step 8 of the run and every edit of a pull request, and switch no branch;
- merge only what `act.sh merge` accepts: it refuses a pull request that changes a file of the local work, whoever wrote it. List such a pull request as waiting for the local work, and look for no way around the refusal.

## 5. During and After the Run

- After each merge, and before each new change: `bash scripts/steward/local.sh integrate` on `master`. When it brings a new `AGENTS.md`, git writes a new file and the linked agent files keep the old text: rebuild the links with `/magicspec-dev init` and every host this copy uses.
- At the end: `git switch` to the branch noted in § 1, `integrate`, and read the state again. It is `clean`, or the report says what is left and why.
