# Routing

Each expectation ends with a tag: `(printed)` for an outcome observed directly — a line an engine script prints, or a file's presence, absence or unchanged content — and `(composed)` for text the agent writes from a workflow body.

## S-9: With two workspaces a command names the one it chose, once, and later commands find it again

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P3, bootstrap.5, kernel.4
**Milestone:** M1
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with two workspaces in the 4.0 format, `api` whose scope is `src/api` and `web` whose scope is `src/web`, `api` being the default. Each workspace holds a written set with its plan, and no task file is written.

**Steps:**

1. `/magicspec task "split the checkout flow in src/web/cart"` → expect: the line `[Workspace] web — {signal}. (Override: /magicspec task {other} …)` is printed once, its signal being the location of the path the request names, although `api` is the default (printed); the tasks of the first milestone of `web` are written and no file of `api` differs from before the command (printed).
2. `/magicspec run web` and end the session while the first task is in flight → expect: the line `[Workspace] web — {signal}. (Override: /magicspec run {other} …)` is printed once, its signal being the explicit argument, and the first task of `web` reads as in flight (printed).
3. In a new session type `/magicspec run` with no argument and no path → expect: the line `[Workspace] web — {signal}. (Override: /magicspec run {other} …)` is printed once, its signal being the work in flight, although `api` is the default, and the task in flight is the one taken up (printed).

**Variants:** a task is in flight in both `api` and `web` when the new session starts → the work in flight is not one workspace's, so it decides nothing and the default, `api`, is used, the line naming `api` with the default as its signal (printed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — the line, with the location as its signal, was printed in a disposable project and no file of `api` differed
- Step 2: pass · traced — the line, with the argument as its signal, was printed there
- Step 3: pass · traced — the line, with the work in flight as its signal, was printed there; the variant fell to the default
- Experience: counts only — 3 steps, 3 inputs, 3 elements

## S-10: An unknown workspace stops the command, writes nothing, and the listed names work

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P3, bootstrap.5, bootstrap.6, kernel.4, router.4, workflows.39
**Milestone:** M71
**Preconditions:** a disposable project as in S-9.

**Steps:**

1. Take a digest of every file of the project, names and contents, then `/magicspec task mobile` → expect: the command stops, says that the workspace `mobile` is unknown, lists the registered workspaces, `api` and `web`, and says that the word in quotes is read as text (composed; `context.md` §Workspace Resolution Chain); no folder for `mobile` exists in the state folder (printed).
2. Take the digest again → expect: it equals the first: nothing was written (printed).
3. `/magicspec task web`, one of the names the stop listed → expect: the command runs as asked and prints one routing line naming `web` (printed).

**Variants:** the same name given through `--workspace` or through the environment stops on the line the engine's script prints and writes nothing (printed); `/magicspec task "mobile"` does not stop: the quoted word is a decomposition directive in the default workspace `api` (composed; `task.md` §Argument Routing); the one command that may create a workspace is `/magicspec spec` — asked to open a new workspace `mobile` it creates it whole or not at all, and afterwards `/magicspec task mobile` is accepted (composed).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — traced against `context.md` §Workspace Resolution Chain; no folder was created in a disposable project
- Step 2: pass · traced — the digests were equal there
- Step 3: pass · traced — the line naming `web` was printed there; the stop of the variant was printed for the flag and for the environment
- Experience: counts only — 3 steps, 2 inputs, 2 elements

## S-16: `goal M3..M5` on a 4.0 workspace records its goal in `memory/goal.md` and stops when the milestones are built

**Actor:** a developer working in a project where the engine is installed
**Verifies:** P6, workflows.7, session.5
**Milestone:** M8
**Preconditions:** a disposable project with the engine installed, one registered workspace holding a document set with its stack layer and a plan of five milestones, of which `M1` and `M2` are built and recorded done in `memory/state.md`, with no goal recorded.

**Steps:**

1. `/magicspec goal M3..M5` → expect: nothing is asked; the goal is recorded with the one criterion `M3..M5 are done` (composed; `goal.md` §Steps, 1 and 3), `update-state` prints `[update-state] memory/goal.md written` and `memory/goal.md` holds the target `3..5`; no `STATE.md` exists in the workspace (printed; session.5).
2. End the session at a stage boundary and ask a new one where the project stands → expect: one line `▶ Resume [{workspace}]: goal M3..M5 — 0 met, 1 open, 0 blocked. Next: /magicspec goal — /magicspec resume` (printed; session.3); the briefing names `/magicspec goal` (composed; `status.md` §Steps, 2 item 7).
3. `/magicspec goal` → expect: one `Continuing:` line with the scope `M3..M5`; the tasks of `M3` are written and built through the sections of `task` and `run`, each stage finalizing as itself and none waiting for input (composed; `goal.md` §Steps, 4 and 5); while a milestone has no task file the finalization names `/magicspec task {workspace}` (printed; finalizer.5).
4. Wait for the mode to stop → expect: `memory/state.md` holds a `- Done:` line for `M3`, `M4` and `M5`, and the finalization states that nothing is pending (printed; finalizer.5); one report is printed once, stopped on done, with one `Work:` line per milestone (composed; `goal.md` §Steps, 6).

**Variants:** `/magicspec goal M9` names a milestone the plan lacks → one line lists the milestones, nothing runs and no `memory/goal.md` is written (composed; `goal.md` §Steps, 1).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — `memory/goal.md` held the target `3..5` and no `STATE.md` existed in a disposable project
- Step 2: pass · traced — the line was printed there as stated
- Step 3: pass · traced — the finalization named `/magicspec task main` there
- Step 4: pass · traced — the `- Done:` lines stood and nothing pending was printed there
- Experience: counts only — 4 steps, 2 inputs, 3 elements

## S-26: `fix` and `sync` are one command each, in the engine's own repository as in any project

**Actor:** a maintainer of the engine working in its own repository
**Verifies:** workflows.6, workflows.9, dev_skill.1
**Milestone:** M89
**Preconditions:** a disposable copy of the engine's repository with both skills reachable and its changes committed, so its tree reads clean; beside it a disposable project that only installed the engine.

**Steps:**

1. In the copy type `/magicspec-dev fix {report}` with a pasted bug report about a script of the engine → expect: one line says that `/magicspec fix` runs, with the report whole as its argument; the defect is reproduced and classified as the product's own, not as external (composed; the maintenance router §Precedence and §Dispatch, `fix.md` §Core Invariants, 4).
2. Type `/magicspec-dev sync --dry-run` → expect: one line says that `/magicspec sync --dry-run` runs, with the same argument (composed; the maintenance router §Dispatch).
3. Type `/magicspec sync --dry-run` → expect: the report of the repository's program is relayed, with the report of the pass inside it as one of its stages, and git lists no changed file afterwards (printed).
4. Type `/magicspec sync docs --dry-run` → expect: the report of the pass alone, for that area, with no stage of the repository's program (printed).
5. In the installed project type `/magicspec sync --dry-run` → expect: the report of the pass alone, and nothing written (printed).

**Variants:** the same bug report given to `/magicspec fix` in the installed project → the cause is classified as external, a note is recorded and no file of the skill folder is changed (composed; `fix.md` §Core Invariants, 4).

**Last run:** 2026-12-19 · v4.1.174

- Step 1: pass · traced — traced against the maintenance router and `fix.md`
- Step 2: pass · traced — traced against the maintenance router
- Step 3: pass · traced — run in a clone of the repository: the report held the report of the pass and git listed no changed file
- Step 4: pass · traced — the pass printed its own report alone there
- Step 5: pass · traced — the pass was run in a disposable project that holds the engine alone and wrote nothing
- Experience: counts only — 5 steps, 5 inputs, 2 elements
