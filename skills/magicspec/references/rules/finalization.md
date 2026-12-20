# Rule Module: Finalization

Loaded on demand from `CONSTITUTION.md` (section 3). Paths are relative to the `magicspec` skill folder.

## 3. Finalization Protocol (Post-Workflow)

After `/magicspec spec`, `/magicspec plan`, `/magicspec task`, `/magicspec run`, `/magicspec fix`, `/magicspec simulate`, `/magicspec rule`,
`/magicspec review`, `/magicspec measure`, `/magicspec ship` or `/magicspec docs` complete their
main steps and **before** their Completion Checklist, run finalize. Skip for
`/magicspec analyze`, `/magicspec graph`, `/magicspec guard`, `/magicspec-dev:*` (read-only / system workflows).

### Procedure

1. Execute:

   ```bash
   node scripts/executor.js finalize --workflow=<spec|plan|task|run|rule|fix|simulate|review|measure|ship|docs> --workspace={active-workspace}
   ```

   `--workspace` names the workspace the workflow ran for. Without it the script
   finalizes the default workspace, so an explicit workspace argument would be
   lost: significance would be judged, and the live memory written, for the wrong one.

2. The script detects significant changes to whitelisted artifacts. On hit, it
   bumps `.magicspec/.version`. It writes nothing into the project's `CHANGELOG.md`.
   On no hit, prints `⏭️ No significant changes detected` and exits 0.

3. **Display the entire script stdout verbatim** to the user in a fenced block. A list headed
   `Also useful now:` names optional commands the state makes worthwhile; the handoff line alone
   is the step the pipeline requires. The setting `nextSteps.beside` switches the list off.

   A block headed `Session and model for the next step:` says when a new session is cheaper and
   which model and effort fit the next command. It is advice to the person: relay it with the rest,
   and change neither the session nor the model yourself. `nextSteps.session` switches it off;
   `nextSteps.freshAbove` is the context, in thousands of tokens, past which a new session is
   advised (`0`: never for size).

4. If the script exits non-zero → emit a WARNING but do not block the Completion Checklist.

### Opt-Out

`MAGIC_FINALIZE=0` (env, highest precedence) · `finalization.enabled = false` in
`.magicspec/settings.json` (project-wide) · `--dry-run` (preview) · `--no-bump`
(per-step disable).

### Significance Whitelist

The documents of the set a workflow writes, under `.magicspec/{ws}/`:

| Workflow | Documents that count |
| --- | --- |
| `/magicspec spec` | `product.md`, `rules.md`, `spec/**/*.md`, `stack/**/*.md`, `changes.md` |
| `/magicspec plan` | `plan.md`, `changes.md` |
| `/magicspec task` | `stack/*/tasks/*.md` |
| `/magicspec run` | `memory/**/*.md`, `plan.md`, `changes.md` |
| `/magicspec fix` | as `run`, and `spec/**/*.md`, `stack/**/*.md` |
| `/magicspec simulate` | `simulations/**/*.md` |
| `/magicspec rule` | `rules.md`, `stack/*/rules.md` |
| `/magicspec review` | `reviews/**/*.md` |
| `/magicspec measure` | `measures/**/*.md` |
| `/magicspec ship`, `/magicspec docs` | none: a stage carries what the working tree already holds, and a page is a product file in a place the project chooses; the run is finalized for the session state and the next step, and its skip lists `(none)` |

### Channels

Root `CHANGELOG.md` is user-facing release notes, never written by this protocol: every document
that makes a run significant is a record of the engine, so a line built from them would name
nothing a user of the product sees. A task that changes what a user sees adds its line
(`@role:docs-specialist`), and `/magicspec ship release` releases that section, or writes one from
the commits where it holds no entry.
