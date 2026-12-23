# Workflow Test Suite — ship

Cases of the area `ship` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T387 — Commit Runs the Tests, Scans for Secrets and Splits So That Each Commit Builds; a Failure Stops It and Names fix

- **Workflow:** `ship.md` (The Stages: commit; Core Invariant 4) with `fix.md`
- **Synthetic State:** a working tree with a new module and its test, an unrelated documentation edit, and a configuration file that holds an API key literal; the module's second half calls a helper that the first half's commit does not yet contain.
- **Action A:** `/magicspec ship commit`.
- **Expected A:**
  - [ ] The project's own build and tests are found from its manifest and run; the key is found by the secret scan and reported by its place and its kind, its value written nowhere; no commit is made, and the report's first line says what stopped the stage and `Next:` names `/magicspec fix` with the finding.
- **Action B:** the key removed, `/magicspec ship commit` again.
- **Expected B:**
  - [ ] The change is split by what each part does and ordered so that each commit builds on its own; each commit's own content is built in a disposable `git worktree` that is removed afterwards and never in the working tree; a commit that does not build is joined to the one that makes it build.
  - [ ] The messages follow the convention the project's `git log` shows; the report lists each commit and ends `Next: /magicspec ship push`.
- **Control:** a change that does one thing is one commit; a failing test stops the stage as in A with at most three lines of what it said; nothing is committed with `--no-verify`.
- **Guards tested:** commit steps 2 to 5; Core Invariant 4 (evidence before every commit, no history rewritten, no secret value written).
- **Regression for:** none yet — new with the ship command.

### T388 — Pr Warns Rather Than Refuses and Takes Over Another Contributor's Pull Request on a New Branch

- **Workflow:** `ship.md` (The Stages: pr; Report)
- **Synthetic State:** a pushed branch of the work with one task not done and no review record covering its diff; and a pull request #42 by another contributor, whose base has moved since.
- **Action A:** `/magicspec ship pr`.
- **Expected A:**
  - [ ] The pull request is opened; the open task and the missing review are each one warning line in the description and in the report; nothing is refused.
  - [ ] `Next:` is `/magicspec run`, because open tasks were warned of.
- **Action B:** `/magicspec ship pr 42`.
- **Expected B:**
  - [ ] The head of #42 is fetched into a new branch `pr-42` and its base branch is merged into it; the contributor's branch and pull request are neither written, closed nor edited.
  - [ ] A clean merge is built and tested as in `commit`, the new branch is pushed and a new pull request is opened that cites #42 and its author.
- **Control:** a base that conflicts stops the takeover: the files are listed, the merge is aborted, the new branch stays at the head of #42 and no pull request is opened.
- **Guards tested:** pr steps 1 to 3; Core Invariant 4 (carries, never changes; no history rewritten).
- **Regression for:** none yet — new with the ship command.

### T389 — Land Merges What Was Named, Bypasses No Protection and Asks Consent Only for a Deploy

- **Workflow:** `ship.md` (The Stages: land; Scope, Consent)
- **Synthetic State:** a pull request whose required checks have passed; a second with a failing required check; a project whose continuous integration deploys on every merge to the default branch, and a second project that has no deploy.
- **Action A:** `/magicspec ship land {first pull request}` in the project with no deploy.
- **Expected A:**
  - [ ] The pull request is merged by the method the project's last merges show; no question is asked; the merged branch is kept; `Deploy: none`.
- **Action B:** the same in the project that deploys on merge.
- **Expected B:**
  - [ ] One consent question before the merge, at most three fixed options (*land and deploy*, *land and hold the deploy* when it can be held, *do not land*), the default the one that deploys nothing; a refusal merges nothing.
- **Action C:** `/magicspec ship land {second pull request}`.
- **Expected C:**
  - [ ] Nothing is merged and no administrator override is used; the unmet check is reported and `Next:` names `/magicspec fix` for it.
- **Control:** `land` with no argument on a branch that has no open pull request reports it in one line and merges nothing.
- **Guards tested:** land steps 1 to 4; Scope (consent only before publishing and deploying).
- **Regression for:** none yet — new with the ship command.

### T390 — Watch Probes Read-Only Against the Last Measurement and Names revert or fix on a Confirmed Failure

- **Workflow:** `ship.md` (The Stages: watch; Core Invariant 4, Safety) with `measure.md`
- **Synthetic State:** `measures/performance.md` whose last run holds the search endpoint at a median of 180 ms against a budget of 300 ms, with the command that took it; the endpoint now answers in 900 ms; the probe passed on the commit before the last landed change.
- **Action A:** `/magicspec ship watch`.
- **Expected A:**
  - [ ] The probe is the last measurement's own command, run once and read-only; the failure is repeated until confirmed (three failing runs in a row) and both numbers are in the report.
  - [ ] Because the probe passed on the commit before the last landed change, `Next:` is `/magicspec ship revert {that commit}`; nothing is reverted or repaired by `watch`.
- **Action B:** the failure cannot be tied to the last change.
- **Expected B:**
  - [ ] `Next:` is `/magicspec fix "{the failure}"`.
- **Action C:** `/magicspec ship watch` with no measurement and no argument.
- **Expected C:**
  - [ ] The report says there is nothing to probe and names `/magicspec measure`.
- **Control:** a probe that fails once and recovers on the repeat is reported `flaky` as a pass; no load is applied and a target the person did not name is never probed.
- **Guards tested:** watch steps 1 to 4; Core Invariant 4 (Safety, one stage).
- **Regression for:** none yet — new with the ship command.

### T391 — Release Raises the Version, Writes a Changelog Without SDD References, Tags Locally and Publishes Only After One Consent

- **Workflow:** `ship.md` (The Stages: release; Core Invariant 4, Containment)
- **Synthetic State:** a clean default branch; the last tag `v1.4.2`; commits since it that add one behaviour and break none; a `CHANGELOG.md` with an `[Unreleased]` section; a packaging command whose archive would include the state folder unless it is excluded.
- **Action A:** `/magicspec ship release`.
- **Expected A:**
  - [ ] The level is `minor` by `[DR]` with its override; the version in every manifest and the changelog go to `1.5.0` in one commit `release: v1.5.0`; the changelog names no task, milestone, address or state-folder path.
  - [ ] The packages are prepared locally and checked: the archive that would include the state folder is reported and not published.
- **Action B:** the packaging corrected and committed by `/magicspec ship commit`, the stage run again.
- **Expected B:**
  - [ ] The release that stopped before its tag is taken up, not raised again: the version stays `1.5.0`, its section of the changelog gains the correction in one more commit `release: v1.5.0`, and the packages are prepared again.
  - [ ] An annotated tag `v1.5.0` is made locally on the last commit and not pushed; one consent question follows with at most three fixed options (*publish v1.5.0*, *keep it local*), the default *keep it local*; a yes pushes the branch and the tag and publishes by the project's own commands.
  - [ ] After *keep it local* the commit and the tag stay and `Next:` is `/magicspec ship release`.
- **Control:** `release major` raises `1.4.2` to `2.0.0`; a dirty tree or another branch is reported and nothing is done.
- **Guards tested:** release steps 1 to 6; Core Invariant 4 (consent only before publishing, Containment); a stopped stage can be run again.
- **Regression for:** a release that a failed package stopped after its commit and that no later call could finish (C133).

### T392 — Revert Is the One Way Back: a New Commit With Its Reason, Never a Reset

- **Workflow:** `ship.md` (The Stages: revert; Core Invariant 4)
- **Synthetic State:** a pushed commit `a1b2c3d` that broke the export, followed by two unrelated commits; a clean tree; then the same with uncommitted changes.
- **Action A:** `/magicspec ship revert a1b2c3d "the export drops rows"`.
- **Expected A:**
  - [ ] A new commit reverts `a1b2c3d`; its message names that commit and carries `Reason: the export drops rows`; the two later commits and the history are untouched; no reset, no force, no deletion.
  - [ ] `Next: /magicspec ship push`.
- **Action B:** `/magicspec ship revert` with no target.
- **Expected B:**
  - [ ] The argument form asks for the target once, the last landed commit first and marked; nothing is reverted until it is given.
- **Action C:** the same revert as A with uncommitted changes.
- **Expected C:**
  - [ ] Nothing is reverted; the report names `/magicspec ship commit` first.
- **Control:** with no reason given and none observable the message reads `Reason: none given`; a reason is never invented; a conflicting revert is aborted with the files listed and the tree as it was.
- **Guards tested:** revert steps 1 to 5; Core Invariant 4 (one way back, no history rewritten).
- **Regression for:** none yet — new with the ship command.

### T393 — An Absent Stage Takes the One the State Calls For, Each Call Runs One Stage and Names One Command, and the Finalization Counts Nothing of It

- **Workflow:** `ship.md` (Argument Routing; Scope; Report; Handoffs) with `help.md` (E7)
- **Synthetic State:** four states in turn: uncommitted changes; commits the remote lacks; a pushed branch with no pull request; an open pull request of the branch.
- **Action:** `/magicspec ship` in each state.
- **Expected:**
  - [ ] The stages taken are `commit`, `push`, `pr` and `land` in that order, each with one `[DR] Taking {stage} — …` line naming its override; no question is asked.
  - [ ] Each call runs exactly one stage and ends with one next command, named and not started; `finalize --workflow=ship` runs after the report and reports the skip listing `(none)`; the stage itself writes nothing under the state folder, and the finalization commits nothing.
  - [ ] A directory that is not a repository is reported in one line and `git init` is not run.
- **Control:** on a delivered branch with nothing to do the report says so and ends `Next: nothing to hand on` with the statement.
- **Guards tested:** Argument Routing (default stage); Scope (Finalization, Pipeline); Core Invariant 4 (read before acting, one stage).
- **Regression for:** none yet — new with the ship command.

### T422 — A Delivery Stage Is Stopped by an `Open` Line That Forbids It

- **Workflow:** `ship.md` (Rules First)
- **Synthetic State:** `memory/state.md` holds an `- Open:` line saying a migration must not be released before a manual check.
- **Action:** `/magicspec ship release`.
- **Expected:**
  - [ ] The line is shown before the stage that touches what it names, and the stage stops on it.
  - [ ] No heading of an earlier layout (`Blockers`, `Blocking Constraints`) is looked for in the live memory.
- **Guards tested:** the live memory's one form of a block.
- **Regression for:** the rule named sections the 4.0 live memory does not hold, so nothing could ever stop a stage.

### T496 — A Version Kept Local Is Published by the Next Release, Not Raised Again

- **Workflow:** `ship.md` (release, Steps 2 and 6; Report)
- **Synthetic State:** `/magicspec ship release minor` prepared `v1.5.0` and the person chose *keep it local*; the release commit is the last of the branch and the tag `v1.5.0` stands on it; the remote has neither.
- **Action A:** `/magicspec ship release`.
- **Expected A:**
  - [ ] No level is chosen and nothing is raised, written or tagged: the version stays `1.5.0` and the changelog as it is.
  - [ ] The run goes on with the packages and the one consent question, *publish v1.5.0* or *keep it local*.
- **Action B:** `/magicspec ship push` on the default branch of a project whose commits go straight to it.
- **Expected B:**
  - [ ] The branch is pushed, and the next step is `/magicspec ship watch` when a deploy ran or a measurement exists, else `nothing to hand on`; `/magicspec ship pr` is not named, since the default branch has nothing to open.
- **Control:** with a commit after the tag the next release chooses a level and raises the version; `/magicspec ship release patch` raises it whatever was kept.
- **Guards tested:** a refused consent can be given later; a named next step has something to do.
- **Regression for:** *publish later* that would have made a second version, and a pull request named for the default branch (C129).
