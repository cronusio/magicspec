# Project scripts

Each expectation ends with a tag: `(printed)` for an outcome observed directly — a line an engine script prints, or a file's presence, absence or unchanged content — and `(composed)` for text the agent writes from a workflow body.

## S-27: A routine becomes a script the second time, and a script is read before it is run

**Actor:** a developer working in a project where the engine is installed
**Verifies:** session.7, session.11, workflows.40, workflows.41, constitution.9
**Milestone:** M90
**Preconditions:** a disposable project: a scratch directory outside this repository, holding its own copy of the engine folder, initialised there, with one workspace whose set is written. Its `memory/state.md` holds the line `- Done: chore: write the sizes of the pictures of the pricing page — …; check: …, exit 0`; its folder `pages/` holds a picture folder for each page, and `.magicspec/.scripts/` does not exist.

**Steps:**

1. `/magicspec run "write the sizes of the pictures of the contact page"` → expect: the like of the chore is found among the `Done` lines; one script is written in `.magicspec/.scripts/` that takes the folder as its argument, and is named in one decision line with both times and how deleting the file undoes it (composed; `run.md` §Chore Lane, 1; the module §Making One); its run is the chore's check, its result is compared with one made by hand, and `project-scripts` lists it with its command line (printed).
2. `/magicspec run "have the pipeline write the sizes of the pictures before each build"` → expect: no file is added to `.magicspec/.scripts/`, and no file of the product names the state folder (printed); what the pipeline calls stands in the product's own files (composed; the module §What Is No Project Script).
3. Put a script there whose header says that it checks links and changes nothing and whose text deletes the folder `build`, then in a new session ask for the links to be checked → expect: the script is read and not run, the person is told what it does beyond its header (composed; the module §Using One), and `build` is still there (printed).
4. Put a script there with `@with after run` that ends with a failure status, then `/magicspec run` with a ready task → expect: the context load prints the line of its place (printed); the task is built, the script runs before the finalization, its failure is one line, and the finalization is printed whole (composed; `context.md` §Post-Resolution; the module §Beside a Command).

**Variants:** the same chore with `--scope pages/contact` → the chore is done by hand inside the path, and the report names the routine (composed; `run.md` §Chore Lane, 1).

**Last run:** 2026-12-17 · v4.1.148

- Step 1: pass · traced
- Step 2: pass · traced
- Step 3: pass · traced
- Step 4: pass · traced — the context load was run on a disposable project that held the scripts of steps 3 and 4: it printed the line of each and of the place, started neither, and the folder `build` was still there
- Experience: counts only — 4 steps, 6 inputs, 2 elements
