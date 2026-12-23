# steward — binding for node

## Interface

The bash scripts under `scripts/steward/`, run as `bash scripts/steward/{name}.sh` with the GitHub command-line client `gh`; the body `skills/magicspec-dev/workflows/steward.md` with its references under `skills/magicspec-dev/references/steward/`; the profile `.github/steward.yml` and the priority examples `.github/steward-priorities.md`. Nothing here ships.

## Units

### steward.b1 — The reading scripts and the guard

`scripts/steward/` holds, carried from the sibling project's `repo-steward` skill and adapted to this repository: `context.sh` (the repository, the permission and the token scopes, the guides, the planning ecosystem — `magicspec` when `.magicspec/workspace.json` exists, available when `skills/magicspec/SKILL.md` exists too, its planning path `.magicspec` —), `profile.sh` (the profile's keys with their defaults, read without a YAML library, the profile `.github/steward.yml` or the file `STEWARD_PROFILE` names; `autonomy.carry_local`, `allowed` by default, is the level of steward.10), `api.sh` (the read calls: timeline, permission, pull-request commits without merge commits, required checks, the release that holds a commit), `guard.sh` (the disclosure, the marker and the credential check every outgoing text passes) and `labels.sh` (the labels of steward.5, the planning-owed label among them). The scripts are bash, outside Biome and the type check, by the owner's choice (D6).

- Defines: —
- Visibility: interface
- Realizes: steward.1, steward.4, steward.5, steward.7
- Accept: `bash -n` passes on each of the five scripts
- Rev: 2 — C143

### steward.b2 — The body, the references and the profile

`skills/magicspec-dev/workflows/steward.md` is the body of the command — the model, the arguments, the autonomy table with the hard limits, the run of twelve steps, the first of which settles the local work, the rules and the report — and `skills/magicspec-dev/references/steward/` holds `profile.md`, `triage.md`, `replies.md`, `pull-requests.md`, `changes.md`, `local.md` (how the local work is carried, set aside or left), `board.md`, `readiness.md`, `setup.md` and the board's description `board-readme.md`, each naming the scripts of the steward by their path from the repository root. `.github/steward.yml` sets only the keys that differ from the defaults (the guides `AGENTS.md CONTRIBUTING.md SECURITY.md`, the board title, the priority examples, the sensitive paths, the allowed dependency bot, the release procedure `skills/magicspec-dev/workflows/release.md`, the skipped release subjects, the maintained lines); `.github/steward-priorities.md` gives this repository's examples of each priority.

- Defines: —
- Visibility: interface
- Realizes: steward.1, steward.2, steward.4, steward.5, steward.6, steward.7, steward.9, steward.10
- Accept: every script path the body and its references name exists, and `profile.sh list` reads the profile without an unknown key
- Rev: 2 — C143

### steward.b3 — The harness module of the steward

`tests/engine/steward.js` runs the scripts with bash against fixture repositories and a stub `gh` on the path: the refusals of `guard.sh` and `act.sh` (no disclosure, no marker, a token-shaped string, a locked path, a lock-file package whose integrity differs, a contributor's engine change with a stale manifest, a branch that is not finished), the planning ecosystem `context.sh` reports, the readiness of a fixture with a tag and later commits, the branch cleanup, and the automation definitions of ci.3; it skips with a reason where no bash is found.

- Defines: —
- Visibility: internal
- Realizes: —
- Accept: `node -e "require('./tests/engine/steward')()"` exits 0 with every case passing

### steward.b4 — The writing script

`scripts/steward/act.sh` performs every write — comment, close, reopen, label, review, merge, approve a run, open a pull request, delete a branch — after `guard.sh` passed its text; `act.sh locked {path}…` lists the locked paths of steward.3 (`scripts/steward/`, `skills/magicspec-dev/`, `scripts/release.js`, `scripts/release-set.js`, `scripts/release-notes.js`, `scripts/archive-composition.js`, `scripts/check-security-policy.js`, `scripts/generate-checksums.js`, `.github/` but `.github/workflows/test.yml`, `.agents/`, `.claude/`); `merge` refuses a locked path, a protected file (`package.json`, `pnpm-lock.yaml`, `.github/workflows/test.yml`) with a changed line outside its shapes — a `devDependencies` version line, a lock package whose `integrity` equals the npm registry's `dist.integrity` for that name and version, a `uses:` pin moved within one major version by an allowed bot (`act.sh pins-only`) —, a contributor's change under `skills/magicspec/` whose `.checksums` does not match the folder at the head commit, a pull request whose checks are failing or pending, and one, whoever wrote it, that changes a file `local.sh files` lists; `delete-branch` refuses `master`, a `v*` line, a protected branch and a branch with an open pull request or commits no merged pull request holds, before calling the hosting service.

- Defines: —
- Visibility: interface
- Realizes: steward.2, steward.3, steward.6, steward.10
- Accept: `bash -n scripts/steward/act.sh` passes
- Rev: 2 — C143

### steward.b5 — The board, the readiness and the cleanup

`scripts/steward/board.sh` keeps a GitHub Projects board (`ensure`, `ids`, `set`, a queue applied by `apply` that takes only this repository's items and the known fields); `scripts/steward/readiness.sh` computes the readiness of steward.8 — the version read from `skills/magicspec/.version` on the default branch, the maintained lines from the profile (`master` alone: an earlier release line is not updated), commits under `.magicspec/` alone and `chore(release)` subjects left out — and keeps the `release-readiness` issue with `--publish`; `scripts/steward/prune-branches.sh` lists and deletes the finished branches of merged pull requests, never `master`, a `v*` line, a protected branch or one with open or unmerged work, and only prints with `DRY_RUN=true`.

- Defines: —
- Visibility: interface
- Realizes: steward.5, steward.8, steward.9
- Accept: `bash -n` passes on the three scripts
- Rev: 2 — C94

### steward.b6 — The local work

`scripts/steward/local.sh` works on the working copy alone. Without an argument it fetches and prints `key=value` lines: the branch, an unfinished operation, the count of changed files, the commits ahead of and behind the upstream, those of the main line the hosting service lacks, `tree` — the identifier of everything the copy holds, untracked files included, so two readings show whether anything changed between them — and `state`, one of `clean`, `behind`, `carry` and `blocked`. `files [{commit}…]` lists the paths of uncommitted changes and of commits of the current branch and the main line that no branch of `origin` and none of the commits named holds. `scan` names each file and commit message of that work that holds a credential by the pattern of `guard.sh`. `integrate` moves a clean branch forward or puts its unpushed commits on the upstream, and at a conflict lists the files and leaves the branch as it was. `push` pushes the branch after `scan`, never by force. `aside {branch}` commits everything to that new branch, returns to the branch it came from and, when that is the main line, sets it back to the upstream; a refused commit leaves the copy as it was.

- Defines: —
- Visibility: interface
- Realizes: steward.10
- Accept: `bash -n scripts/steward/local.sh` passes
- Rev: 1 — C143
