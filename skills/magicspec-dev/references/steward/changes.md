# Changes

How you take a Ready item from the board to a merged change. Do this only when the planning ecosystem (below) is available.

## 1. Pull

1. Count the items in In Progress, leaving out blocked items and items waiting for information. Stop when the count reaches `board.wip_in_progress` — except for a critical item, which may start while the count equals the limit (In Progress then holds the limit plus one).
2. Pick the next Ready item by `--order`: priority (critical first, then oldest), or item number.
3. Re-read it. Skip it if it is assigned to a person, labelled `steward: skip`, or was changed by the maintainer since triage.
4. Board: In Progress, Started = today. Post the `plan` message with the steps you will take.

## 2. Plan with the Project's Ecosystem

Run `bash scripts/steward/context.sh get ecosystem`, `get ecosystem_used` and `get ecosystem_available`.

| Adapter | Used when | Available when | Plan and tasks |
| --- | --- | --- | --- |
| Guide-declared | a guide names its planning commands or plan location | the named command or path exists | the guide's commands; this row wins over the others |
| `magicspec` | `.magicspec/workspace.json` exists | `skills/magicspec/SKILL.md` exists too | a defect of the engine, with the issue's report as the text, and a change to behaviour, with the item's requirement and its link: `/magicspec goal {text}` on the workspace the item belongs to (`engine` for the engine); a change that alters no specified behaviour: `/magicspec run "{change}"` |
| `none` | nothing above | — | the steps in your `plan` message |

- **Used but not available**: do not change code in this run. Leave the item Ready and report "ecosystem unavailable".
- A command that would ask what to build, or which way, is answered by its own forecast (`you decide`) and never waits; an act that needs consent leaves the item with `status: needs-maintainer`, and the run takes the next one.
- Use the ecosystem's own commands for its files; never hand-edit what a command maintains (the registry, the version anchors, the projections, the manifest).
- Keep planning records out of product files, commit subjects and the messages you post.

## 3. Branch and Fix

1. Start from the newest main line, with no local work in the copy (`references/steward/local.md`): `git fetch origin`, then `git switch --no-track -c steward/<n>-<short-slug> origin/master`.
2. Write the harness case first. It must fail on the base and pass after the change; prove it with `node scripts/mutation-check.js <spec.json>` and keep the result for the pull request description.
3. Make the smallest change that resolves the item, following `AGENTS.md` and the conventions the ecosystem's commands apply.
   - A change inside `skills/magicspec/` is followed at once by `node skills/magicspec/scripts/executor.js update-engine-meta`, so the pull request carries the version event.
   - Stay in the project's technology scope: add no integration with a product outside it, and describe none as used by the project.
4. Run the verification `AGENTS.md` lists: `node --test tests/engine.js`, `node_modules/.bin/biome check` on the changed files, `pnpm run typecheck` and `pnpm run audit`. All of it must pass; a check you cannot run here is named in the pull request description.
5. Commit in Conventional Commits, product and planning files in separate commits.

## 4. Pull Request

1. `git push -u origin <branch>`.
2. `bash scripts/steward/act.sh open-pr master <branch> "<Conventional Commit subject>" "<body>"`. The body follows `.github/PULL_REQUEST_TEMPLATE.md` and contains `Fixes #<n>`, the failing-then-passing case, and the checks run. End it with the disclosure line and the marker (`kind=plan state=in-review`).
3. Board: the item to In Review; update the `plan` message.

## 5. Independent Review

1. Start a fresh context that has not seen your reasoning: a sub-agent, or a new session. Give it only the diff (`gh pr diff`), the item, and the guides, with this task: "Review this change for correctness, tests, scope, safety and the project's rules. List each finding with file, line and the change that resolves it, or say PASS."
2. Fix every finding, push, and review again. After three rounds without PASS, hand the item to the maintainer (`handover`).

## 6. Merge and Close

Follow `references/steward/pull-requests.md` § 7. Then:

- `git switch master` and `bash scripts/steward/local.sh integrate`, so that the next change starts on this one.
- Post the `fixed` message on the item, with state `unreleased`.
- A fix goes to `master` alone: the earlier release lines are not updated, so nothing is ported to them, and a report about one is answered with that.
- Board: Done, Finished = today.
