# integrity — Engine version, manifest and pre-flight

Depends on: kernel, bootstrap, diagnostics, doc_set, maintenance?

## Purpose

Keeps the engine folder trustworthy — one version and a manifest of every file's fingerprint, verified before every commit — and checks a workspace before a workflow builds on it.

## Requirements

### integrity.1 — Verification never writes

`update-engine-meta --check` compares every file of the engine folder with the manifest and exits non-zero on a changed, added or missing file, naming each; it writes nothing and regenerates nothing, whatever else is pending.

- Accept: with one engine file changed, the check exits non-zero naming that file, and every file of the project is byte-identical afterwards

### integrity.2 — The version event of an engine change

Without `--check`, when the engine folder differs from its manifest, `update-engine-meta` raises the patch version, regenerates the manifest by starting the manifest builder of `maintenance` as a separate program, and refreshes the projections that exist; in the engine's own repository it also writes the new version into the engine snapshot of the registry of workspaces. Where the manifest builder is absent — an installed project — it changes nothing, warns with the one remedy (restore the engine folder from the release) and exits non-zero, since drift it cannot resolve must not read as success; the absent snapshot writer is only a warning (P20). With no difference it changes nothing.

- Accept: in a fixture repository with an engine file changed, the version rises by one patch and the manifest matches the folder; in a fixture without the maintenance folder the run warns, exits non-zero and leaves the version and the manifest as they were
- Rev: 2 — C4

### integrity.3 — Files the manifest leaves out

The manifest leaves out the version file and every file the project's version-control ignore file excludes, and every file it lists is tracked by version control; no rebuildable cache lives inside the engine folder.

- Accept: an ignored folder inside the engine folder does not appear in the manifest, and no manifest entry is an untracked file

### integrity.4 — The pre-flight check of a workspace

`check-prerequisites` reports, as one structured result, which required artifacts of the workspace exist and every warning with its code and its one remedy: an engine folder that differs from its manifest or whose files end their lines with a carriage return followed by a line feed instead of a line feed alone, a projection that is stale or retired, a role card that is missing, dormant or hands off to nothing, or whose folder lacks a fragment its table names or holds one it does not name, a workspace registered under a name that a file system reserves for a device, a folder that the state folder still holds under the name an earlier engine gave it, each finding of the checker, and a workspace without the format, whose remedy is `migrate --to 4`. The artifacts the result reports are the documents of the set — the product, the rules, the plan, the live state and the component files; before the project has a state folder the one line names the initialization, not a registry. A finding of the document set the pre-flight reports as a `DOC_SET` warning names, as its remedy, the stage that owns it (`spec`, `plan` or `task`), the same one the synchronization names.

- Accept: an engine file changed yields `ENGINE_INTEGRITY`; on a fresh document-set project the structured result names `product.md` and lists none of `INDEX.md`, `PLAN.md` and `TASKS.md`; a workspace without the format yields one warning whose remedy is `/magicspec migrate --to 4`; a state folder holding `graph/` beside an unregistered name yields one `LAYOUT_EARLIER` warning with the remedy `sync`; a placed change that names no milestone yields a `DOC_SET` warning whose remedy is `/magicspec plan {workspace}`
- Rev: 5 — C27
- Was (rev 4): `check-prerequisites` reports, as one structured result, which required artifacts of the workspace exist and every warning with its code and its one remedy: an engine folder that differs from its manifest or whose files end their lines with a carriage return followed by a line feed instead of a line feed alone, a registry entry with no file or a file with no entry, a name that breaks the naming rules, a specification the plan does not mention, a version or status that differs between a specification and its registry row, a projection that is stale or retired, a role card that is missing, dormant or hands off to nothing, or whose folder lacks a fragment its table names or holds one it does not name, a constitution edited outside the workflows — one moved to the archive by the move to the document set is not an edit —, a workspace registered under a name that a file system reserves for a device, a folder that the state folder still holds under the name an earlier engine gave it, and, on a document set, each finding of the checker. On a document set the artifacts the result reports are the documents of the set — the product, the rules, the plan, the live state and the component files — and not the registry, plan and ledger of the earlier layout; before the project has a state folder the one line names the initialization, not a registry. A finding of the document set the pre-flight reports as a `DOC_SET` warning names, as its remedy, the stage that owns it (`spec`, `plan` or `task`), the same one the synchronization names. Accept: a fixture registry entry with no file yields a `GHOST_REGISTRY` warning naming the entry and the remedy, and an engine file changed yields `ENGINE_INTEGRITY`; on a fresh document-set project the structured result names `product.md` and lists none of `INDEX.md`, `PLAN.md` and `TASKS.md`; after `migrate --to 4 --apply` the pre-flight reports no drift of the moved constitution; a state folder holding `graph/` beside an unregistered name yields one `LAYOUT_EARLIER` warning with the remedy `sync`; a placed change that names no milestone yields a `DOC_SET` warning whose remedy is `/magicspec plan {workspace}`

### integrity.5 — What stops a workflow

Of the pre-flight warnings, only an engine integrity failure, a ghost registry entry and a version or status drift between a specification and its row fail the check; every other warning is reported and the workflow proceeds.

- Accept: a fixture with only a naming violation passes the check with the warning listed; one with a ghost entry fails it

### integrity.6 — A scan that tells quotation from use

The registry cross-checks of the pre-flight read a specification name in force and skip one inside a code span, a fence or a quotation, and a remedy for a stale plan names the workspace it was reported for.

- Accept: a specification name quoted in a code span of the plan does not count as the plan mentioning it
