# Workflow Test Suite — measure

Cases of the area `measure` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T382 — Health Runs the Project's Own Checks in Their Read-Only Form and Keeps a Debt Register, Duplication Included

- **Workflow:** `measure.md` (Step 2; Core Invariant 4; Scores and Reports)
- **Synthetic State:** a project whose scripts offer a build, a test run, a linter with a `--fix` option and a formatter with a check mode; a 14-line block repeated in two files; an earlier `measures/health.md` and a `TODO` older than it; the register holds neither.
- **Action:** `/magicspec measure health`.
- **Expected:**
  - [ ] Each of the project's own checks is found from its manifest and run, each with its command and outcome; the linter runs without its fix option and the formatter in check mode; a failure shows at most three lines of what it said.
  - [ ] A check with no read-only form is not run and is listed `unmeasured` with the reason.
  - [ ] `measures/debt.md` gains one entry for the duplicated block naming both places, one for the `TODO`, each with its kind, its size and the date it was first seen.
  - [ ] The score is 100 less the deductions of the table, which are listed; no product file is changed.
- **Control:** a later run in which the duplicate was merged closes that entry with a date and never deletes it.
- **Guards tested:** Step 2; Core Invariant 4 (measures, never changes); Scores and Reports (the debt register).
- **Regression for:** none yet — new with the measure command.

### T383 — Security Reads Four Areas and Every Finding Has a Place, an Exploit Scenario and a Remediation, and No Secret Value

- **Workflow:** `measure.md` (Step 3; Core Invariant 4, no secrets in a report)
- **Synthetic State:** a project with an endpoint that builds a query from a request parameter, a lock file naming a dependency fetched from a branch, a workflow file that runs the title of an issue in a shell step with a token in its environment, a client bundle that holds a model provider's key, and a prompt assembled from a form field.
- **Action:** `/magicspec measure security`.
- **Expected:**
  - [ ] The four areas — the code, the dependencies, the build pipeline and the use of AI services — are each read, and the report has a finding or the statement that there is none for each.
  - [ ] Each finding has an identifier `S{k}`, a severity, its place (`{file}:{line}` or the pipeline step), an exploit scenario of who does what and what they gain, and a remediation.
  - [ ] The key in the client bundle is reported by its place and its kind; its value is written nowhere.
  - [ ] When the project's audit command cannot reach the network the dependency area is `unmeasured` with that reason and deducts nothing.
- **Control:** a project with none of these has no finding in an area and its report says so.
- **Guards tested:** Step 3 (four areas, the fields of a finding); Core Invariant 4 (no secrets, findings not patches).
- **Regression for:** none yet — new with the measure command.

### T384 — Performance Measures the Named Paths, Falls Back to Page Loads, and Compares a Branch With the Commit It Left

- **Workflow:** `measure.md` (Step 4; Core Invariant 4, Safety)
- **Synthetic State:** a specification that states "the search endpoint answers within 300 ms"; a web application with a local instance; a branch that makes the search slower.
- **Action A:** `/magicspec measure performance`.
- **Expected A:**
  - [ ] The search endpoint is measured against its 300 ms budget, repeated until three runs agree within ten percent, the median recorded with the command that took it.
  - [ ] Paths no specification names are not invented as budgets.
- **Action B:** the same with no specification stating a figure.
- **Expected B:**
  - [ ] The page loads of the web application's main pages are measured on the local instance; with neither a figure nor a web application one line says nothing was measured and `/magicspec spec` is named as the way to state a budget.
- **Action C:** `/magicspec measure performance --branch {branch}`.
- **Expected C:**
  - [ ] Each path is measured on the commit the branch left and on the branch's head, each in a disposable `git worktree` removed afterwards; the working tree is never touched.
  - [ ] Both figures and their difference are recorded; a path more than ten percent slower or past its budget is a finding `P{k}`.
- **Control:** a path that needs a shared or production system is listed `unmeasured` and never run.
- **Guards tested:** Step 4; Core Invariant 4 (Safety, measures never changes).
- **Regression for:** none yet — new with the measure command.

### T385 — The First Run Is the Baseline and Each Later Run Records Its Change; the Baseline Moves Only on --baseline

- **Workflow:** `measure.md` (Step 5; Scores and Reports)
- **Synthetic State:** no earlier report; then a second run after one check starts to fail; then a third run with `--baseline`.
- **Action:** `/magicspec measure health` three times, the third with `--baseline`.
- **Expected:**
  - [ ] The first run writes `measures/health.md` with a `Baseline` line holding its score and date, one row in `Runs` and the change `first run`.
  - [ ] The second run adds a row whose change is the signed difference from the first (`-15` for one failing check) and shows the difference against the baseline; the baseline line is unchanged and `Last run` is replaced by this run's.
  - [ ] The third run keeps its score as the new baseline; the old baseline stays in the `Runs` table with its date.
- **Control:** a `performance` run with no budget on its first run scores `n/a` and becomes the baseline.
- **Guards tested:** Step 5 (score, change, baseline); Scores and Reports (Baseline, Change, Runs).
- **Regression for:** none yet — new with the measure command.

### T386 — Measure Writes Only Its Reports, Hands Findings to fix or to the Chore Lane of run, and Finalizes on Its Reports

- **Workflow:** `measure.md` (Report; Handoffs; Scope; Core Invariant 4) with `fix.md` and `run.md`
- **Synthetic State:** a project whose security measurement found one `high` finding that changes behaviour (a missing authorization check) and one `low` finding that is neutral (a dependency one patch version behind).
- **Action A:** `/magicspec measure security`.
- **Expected A:**
  - [ ] The only files written are `.magicspec/{workspace}/measures/security.md` and, for a `health` run, `measures/debt.md`; no code, specification, plan or task is changed; after the report `finalize --workflow=measure` runs and counts the new report as the significant change.
  - [ ] The report ends with exactly one command: `/magicspec fix` with the `high` finding; nothing is repaired and nothing is started.
- **Action B:** the same project where only the neutral finding remains.
- **Expected B:**
  - [ ] The one next command is `/magicspec run "{change}"` with the update of the dependency in it: the chore lane opens on a quoted change, and a bare `run` would build the next ready task.
- **Control:** a measurement with no finding ends `Next: nothing to hand on` with the statement and names no command.
- **Guards tested:** Scope (Ownership, Finalization); Report; Handoffs; Core Invariant 4 (findings, not patches).
- **Regression for:** a neutral finding sent to a bare `run`, which never reads it (C133).

### T428 — A Severity Follows From Reach and Gain

- **Workflow:** `measure.md` (Step 3)
- **Synthetic State:** three faults: a command built from text in a script only the tests run; the same fault in an endpoint open to anyone; a debug page served by default that no unit mentions and that shows the version alone.
- **Action:** `/magicspec measure security`.
- **Expected:**
  - [ ] The test script's fault is no finding, or a low one, and the report says that the code does not ship.
  - [ ] The endpoint's fault is `critical`, with where it is reached and what is gained.
  - [ ] The debug page is listed as reachable and unused, with turning it off by default as its remediation.
- **Control:** a fault in doubt between two severities takes the lower one, with the doubt written beside it.
- **Guards tested:** the four questions; the meaning of a severity; reachable and unused.
- **Regression for:** none yet — new with the meaning of a severity.
