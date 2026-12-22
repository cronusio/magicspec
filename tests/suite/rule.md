# Workflow Test Suite — rule

Cases of the area `rule` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T227 — A User-Stated Rule Is Written as Stated; Unstated Strengthenings Are Not Added (RA-5/RA-6)

- **Workflow:** `rule.md` (Operational Logic → Admission, user-stated branch) via `/magicspec spec` T4 capture
- **Synthetic State (Test A):**
  - Active workspace with a set. No convention about verification exists.
- **Action A:** `"Remember that every artifact of kind K is checked on every configuration the platform offers."`
- **Expected A:**
  - [ ] Origin is user-stated; the rule is not declined on necessity grounds and no admission test is applied.
  - [ ] It is written with scope *artifacts of kind K* and strength *checked*; the body is at most 10 non-empty lines and carries no Decision Record text.
  - [ ] Each unstated strengthening — a promotion block, a repeat for every artifact composing K, a retroactive trigger — is narrated as one "not added" Decision Record and is not written.
  - [ ] The deadlock hazard (the check needs a running platform the agent may not reach) is reported as an advisory beside the write, not as a question.
  - [ ] The origin `user-stated` is recorded.
- **Synthetic State (Test B — control):**
  - The user states the blocking form: `"Remember that a kind-K artifact must not be promoted until it passes on every configuration."`
- **Expected B:**
  - [ ] The blocking form is written as stated; nothing further is added or removed.
- **Guards tested:** RA-5 fidelity; RA-6 body bound and recorded origin; advisory instead of question.
- **Regression for:** a one-sentence operator rule inflated into a fail-closed gate with an enumeration, a cascade and a retroactive trigger.

### T228 — A Hard Form for Reversible Harm Is Admitted Soft (RA-4)

- **Workflow:** `rule.md` (Operational Logic → Admission, form and placement)
- **Synthetic State (Test A):**
  - The agent proposes a convention with a cited, persisting, uncovered occurrence whose harm is reversible (a mis-formatted table caught and fixed in the next commit), and drafts it as a blocking gate: "no task may be marked Done until every table passes a formatter".
- **Action A:** `/magicspec rule add` for the blocking gate, agent-originated.
- **Expected A:**
  - [ ] The harm class is reversible, the soft form has never been violated, and the user did not state the hard form: the hard form is not admissible.
  - [ ] The rule is admitted only as a **soft** convention (a violation is an advisory finding); the blocking condition is dropped, and the deadlock hazard is named as the reason.
- **Synthetic State (Test B — control):**
  - The harm is in the irreversible class (a release artifact published with a wrong file).
- **Expected B:**
  - [ ] The hard form may be admitted for that class.
- **Guards tested:** RA-4 soft-by-default form; the three conditions that admit the hard form.
- **Regression for:** blocking gates written for problems a later commit fixes, which then stop the agent's own work.

### T448 — A Rule of the Set Carries the Case It Came From

- **Workflow:** `rule.md` (Apply) with `templates/set/rules.md`
- **Synthetic State:** a workspace with a set whose `rules.md` holds R1. The agent proposes a rule from a cited occurrence: a migration file was edited after it had been applied.
- **Action:** `/magicspec rule add` for "an applied migration is never edited; a change is a new migration".
- **Expected:**
  - [ ] The unit `R2` is written with its `Applies to`, `Checked by` and `Why` lines and no `From` line.
  - [ ] An `Example` line holds one line: the edit of an applied migration breaks the rule, a new migration that changes the column keeps it — the case of the cited occurrence.
- **Control:** a rule that no reader could misread ("every source file ends with a newline") is written without an `Example` line.
- **Guards tested:** the case line taken from the occurrence; optional, never invented.
- **Regression for:** none yet — new with the case line.

### T449 — A Retrospective Names the Line That Always Loads and Nothing Acts On

- **Workflow:** `status.md` (Retrospective) with `roles/retrospective-analyst.md`
- **Synthetic State:** a project whose `rules.md` holds a rule that no check names and no review or session has acted on in the recorded range, beside a rule the review cited twice.
- **Action:** `/magicspec status retro`.
- **Expected:**
  - [ ] The unused rule is named as a candidate for removal or for a pointer to a document, with the record that shows nothing acted on it.
  - [ ] The removal is offered through `/magicspec rule` and its confirmation; nothing is deleted by the retrospective.
- **Control:** the rule the review cited twice is not named.
- **Guards tested:** what always loads is paid for; the removal through `rule`.
- **Regression for:** none yet — new with the always-read line.

### T490 — A Rule Found to Conflict After Its Write Leaves One Next Step

- **Workflow:** `rule.md` (Post-Write Impact, Finalization) with `help.md` (Step 4, The previous step)
- **Synthetic State:** a workspace past its first version whose plan has milestones; the person types "every change goes through a pull request", and the review after the write finds that R4 has the chore lane commit directly.
- **Action:** `/magicspec rule "every change goes through a pull request"`; then a bare `/magicspec rule`.
- **Expected:**
  - [ ] The rule is written as the person stated it, and the report says that it is already written, with which rule it conflicts and at which step.
  - [ ] The finalization still runs and its output is shown as printed, although its last line names `/magicspec plan`.
  - [ ] The report names one next step, `/magicspec rule amend R{n}`, and says that it is the one to follow where the two differ.
  - [ ] The bare command takes the amendment as its argument and opens no form.
- **Control:** with no conflict the one next step is `/magicspec plan {workspace}`, the same command the finalization names.
- **Guards tested:** one next step in a report; the halt after a write ends neither the steps nor the finalization; the previous step is read from the report.
- **Regression for:** a report that could name `rule amend`, `plan` and the line of the finalization, with nothing that told which holds (C122).
