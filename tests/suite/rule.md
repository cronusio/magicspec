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
