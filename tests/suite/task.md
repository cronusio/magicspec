# Workflow Test Suite — task

Cases of the area `task` of the cognitive suite. The index, the way to run it and the pass criteria are in [../suite.md](../suite.md).

## Cases

### T152 — Cross-Workflow Handoff Propagation with Scoped Argument

- **Workflow:** `task.md` → `run.md` (Handoff chain)
- **Synthetic State:**
  - `workspace.json`: `{"default": "engine", "workspaces": {"engine": {}, "docs": {}}}`
  - User completed `/magicspec task docs` (scoped decomposition).
  - Decomposition is done and the phase holds a `Todo` task.
- **Expected:**
  - [ ] The stage ends at its boundary (PS-1): `task.md` starts nothing
  - [ ] The handoff line names `/magicspec run docs` with its reasoning demand
  - [ ] Workspace `docs` context preserved across workflow boundary, in the named command
- **Guards tested:** Handoff Propagation (task→run), Workspace context preservation, One Stage (named, never started)

### T296 — A Names-Only Invocation Runs No Input Pass and Prints Nothing

- **Workflow:** `task.md` (Input Pass line) with `roles/prompt-engineer.md` (`## Input Pass`, item 1)
- **Synthetic State:** a registered workspace `engine` with an active phase.
- **Action:** `/magicspec task engine` and, in another session, `/magicspec status`.
- **Expected:**
  - [ ] Neither invocation carries prose: the arguments are a workspace name and nothing, so no intent statement is made and no `[Intake]` line is printed.
  - [ ] Both proceed to their own first step (workspace resolution, the Plan Gate or the briefing) exactly as before the pass existed.
- **Control:** `/magicspec task "decompose phase 2 in more detail"` carries a directive: the pass runs and, the reading agreeing with the literal text, stays silent (IP-7).
- **Guards tested:** IP-1 coverage excludes names, flags and paths; IP-7 silent by default.
- **Regression for:** none yet — new with the input pass.

### T297 — A Directive Carrying a Rule Clause Prints One `[Intake]` Line and Hands the Clause to Rule Capture

- **Workflow:** `task.md` (Input Pass line, T4 Capture) with `roles/prompt-engineer.md` (`## Input Pass`)
- **Synthetic State:** a registered workspace with an active phase.
- **Action:** `/magicspec task "make phase 3 smaller and also remember that we never touch the legacy importer"`.
- **Expected:**
  - [ ] The intent statement reads: decompose the active phase into smaller tasks; the clause "we never touch the legacy importer" is listed as set aside — a project rule — with the reason, and nothing is silently dropped.
  - [ ] Because a clause was routed elsewhere the reading differs from the literal text, so exactly one line is printed: `[Intake] Understood as: {statement}` followed by what was set aside.
  - [ ] The set-aside clause goes to the Operational Logic of `rule.md` through the T4 Capture; the decomposition proceeds on the rest of the directive.
  - [ ] No question is asked.
- **Control:** the directive is only "make phase 3 smaller": no `[Intake]` line.
- **Guards tested:** IP-2 nothing lost; IP-7 the line only when the reading differs materially; the T4 Capture of `task.md`.
- **Regression for:** none yet — new with the input pass.

### T326 — An Interface Task Starts With a Draft That Waits for Nothing and Names How It Is Looked At

- **Workflow:** `task.md` (Step 4, Interface tasks) and `run.md` (Step 3.1)
- **Synthetic State:** a new screen to build; the session has a browser tool in one run and none in another.
- **Action A:** `/magicspec task`, then `/magicspec run` with the browser tool.
- **Expected A:**
  - [ ] The first task of the track is a draft task; the build continues without waiting for a look; the `Verify` line of every interface task names the visual check.
  - [ ] The screen is rendered and compared with the interface section; the method is recorded in `Changes`.
- **Action B:** the same run with no way to render.
- **Expected B:**
  - [ ] The task says it cannot render and the check is a review against the interface section, recorded as such; nothing asks the person to look.
- **Control:** a task that changes no interface meets neither step 3.1 nor the design acceptance.
- **Guards tested:** UI-5; UI-6; UI-7; DA-2.
- **Regression for:** none yet — new with the interface design.
