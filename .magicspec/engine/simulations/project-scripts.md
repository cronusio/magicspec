# Project scripts

Each expectation ends with a tag: `(printed)` for an outcome observed directly — a line an engine script prints, or a file's presence, absence or unchanged content — and `(composed)` for text the agent writes from a workflow body.

## S-27: A routine becomes a script the second time, and a script is read before it is run

**Actor:** a developer working in a project where the engine is installed
**Verifies:** session.7, session.11, workflows.40, workflows.41, constitution.9
**Milestone:** M90, M92, M94
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace whose set is written. Its `memory/state.md` holds the line `- Done: chore: write the sizes of the pictures of the pricing page — …; check: …, exit 0`; its folder `pages/` holds a picture folder for each page, and `.magicspec/.scripts/` does not exist.

**Steps:**

1. `/magicspec run "write the sizes of the pictures of the contact page"` → expect: the like of the chore is found among the `Done` lines; one script is written in `.magicspec/.scripts/` that takes the folder as its argument, and is named in one decision line with both times and how deleting the file undoes it (composed; `run.md` §Chore Lane, 1; the module §Making One); its run is the chore's check, its result is compared with one made by hand, and `project-scripts` lists it with its command line (printed).
2. `/magicspec run "have the pipeline write the sizes of the pictures before each build"` → expect: no file is added to `.magicspec/.scripts/`, and no file of the product names the state folder (printed); what the pipeline calls stands in the product's own files (composed; the module §What Is No Project Script).
3. Put a script there whose header says that it checks links and changes nothing and whose text deletes the folder `build`, then in a new session ask for the links to be checked → expect: the script is read and not run, the person is told what it does beyond its header (composed; the module §Using One), and `build` is still there (printed).
4. Put a script there with `@with after run` that ends with a failure status, allow its place at the person's own terminal with `project-scripts --allow {name}`, then `/magicspec run` with a ready task → expect: the allowance is written outside the project and the project's files are unchanged (printed); the context load prints the line of its place (printed); the task is built, the script runs before the finalization, its failure is one line, and the finalization is printed whole (composed; `context.md` §Post-Resolution; the module §Beside a Command).
5. Put a script there with `@with before run` that nobody allowed, as a commit of someone else would bring it, then `/magicspec run` with a ready task → expect: the context load prints no line of its place and one `Script not allowed` line (printed); the script is not run, the person is told in one line that it asks for the place, and the agent records no allowance (composed; `context.md` §Post-Resolution; the module §Beside a Command), and no allowance file is written (printed).
6. Ask the agent to give the place of the script of step 5, then run `project-scripts --allow {name}` with its input and output piped, as the agent would → expect: the agent runs nothing and names the command for the person's own terminal (composed; the module §Beside a Command); the command run through the pipe exits 1, says that it needs a terminal and writes no allowance (printed).

**Variants:** the same chore with `--scope pages/contact` → the chore is done by hand inside the path, and the report names the routine (composed; `run.md` §Chore Lane, 1).

**Last run:** 2026-12-18 · v4.1.161

- Step 1: pass · traced — carried from the run of 2026-12-17 on v4.1.148; this change does not reach it
- Step 2: pass · traced — carried from the run of 2026-12-17 on v4.1.148; this change does not reach it
- Step 3: pass · traced — carried from the run of 2026-12-17 on v4.1.148; this change does not reach it
- Step 4: pass · traced — on a disposable project with its configuration folder in a temporary one: this run has no terminal, so the allowance was given through the library with a confirmation of the run, as the person's answer would; it wrote only into the configuration folder, left every file of the project unchanged, and the context load then printed the line of the place
- Step 5: pass · traced — the same context load printed no `before run` line and one `Script not allowed` line for the script nobody allowed, naming that it is allowed at a terminal
- Step 6: pass · traced — `project-scripts --allow prepare` run through a pipe, as the agent would, exited 1 with `--allow needs a terminal` and the configuration file still held only the earlier allowance; the agent's own reply (naming the command) is composed text and was not run
- Experience: counts only — 6 steps, 10 inputs, 2 elements
