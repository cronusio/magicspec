# integrity — Engine version, manifest and pre-flight

Depends on: kernel, bootstrap, diagnostics, doc_set, maintenance?

## Purpose

Keeps the engine folder trustworthy — one version and a manifest of every file's fingerprint, verified before every commit — and checks a workspace before a workflow builds on it.

## Requirements

### integrity.1 — Verification never writes

`update-engine-meta --check` compares every file of the engine folder with the manifest and exits non-zero on a changed, added or missing file, naming each; it writes nothing and regenerates nothing, whatever else is pending. A file counts as added when the manifest does not list it and the project does not ignore it, but for the files a system puts into any folder it shows, a closed list of names in any letter case: `.DS_Store`, `Thumbs.db` and `desktop.ini`. A link in the folder is never followed and counts as an added file, wherever it leads, but for one in the place of a file the manifest lists: that one is judged by the content it leads to, since a package manager may place an engine file by file as links. A file that cannot be read is tried again, for about a second over the whole folder, since a virus scanner or an editor may hold one for a moment; what then still cannot be read, and a listed path at which no file stands but something else, counts as changed and is named as such, and every other file is compared all the same.

- Accept: with one engine file changed, the check exits non-zero naming that file, and every file of the project is byte-identical afterwards; with one of the three files of the system added it exits 0 and names none; with a link that leads nowhere beside a changed file it names both; with a link in the place of a listed file it exits 0 while the content it leads to is the listed one, and names the file when it is not; with a file held by another program for half a second it exits 0; with a folder in the place of a listed file, or a file that stays unreadable, beside a changed one it names both, and waits no longer for many such files than for one
- Assumption: a file that stays unreadable is an altered engine for the pre-flights too, which said nothing of it before — if wrong: they pass over it and only the integrity check names it
- Rev: 5 — C159

### integrity.2 — The version event of an engine change

Without `--check`, when the engine folder differs from its manifest, `update-engine-meta` raises the patch version, regenerates the manifest by starting the manifest builder of `maintenance` as a separate program, and refreshes the projections that exist; in the engine's own repository it also writes the new version into the engine snapshot of the registry of workspaces. Where the manifest builder is absent — an installed project — it changes nothing, warns with the remedy of an installation (integrity.7) and exits non-zero, since drift it cannot resolve must not read as success; the absent snapshot writer is only a warning (P20). With no difference it changes nothing. While the folder holds a file that cannot be read, or a link that the project does not ignore — one in the place of a listed file included —, it changes nothing either, names each and exits non-zero, before the version rises: the manifest can state neither, so the next check would fail again.

- Accept: in a fixture repository with an engine file changed, the version rises by one patch and the manifest matches the folder; in a fixture without the maintenance folder the run warns, exits non-zero and leaves the version and the manifest as they were; with a link added, with a link in the place of a listed file beside a changed one, and with an engine file that cannot be read, the run names it, exits non-zero and leaves both as they were, and with the link gone it raises the version once
- Rev: 5 — C163

### integrity.3 — Files the manifest leaves out

The manifest leaves out the version file, the files of the system that integrity.1 lists, every link and every file the project's version-control ignore file excludes, and every file it lists is tracked by version control; no rebuildable cache lives inside the engine folder.

- Accept: an ignored folder inside the engine folder does not appear in the manifest, nor do a `.DS_Store` and a link in it, and no manifest entry is an untracked file
- Rev: 3 — C155

### integrity.4 — The pre-flight check of a workspace

`check-prerequisites` reports, as one structured result, which required artifacts of the workspace exist and every warning with its code and its one remedy: an engine folder that differs from its manifest by a changed, an added or a missing file (integrity.1) or whose files end their lines with a carriage return followed by a line feed instead of a line feed alone, a projection that is stale, a role card that is missing, dormant or hands off to nothing, or whose folder lacks a fragment or a check its tables name or holds a file they do not name, a workspace registered under a name that a file system reserves for a device, a settings file with an unknown key or a value of the wrong kind, and each finding of the checker. The artifacts the result reports are the documents of the set — the product, the rules, the plan, the live state and the component files; before the project has a state folder the one line names the initialization, not a registry. A finding of the document set the pre-flight reports as a `DOC_SET` warning names, as its remedy, the stage that owns it (`spec`, `plan` or `task`), the same one the synchronization names.

- Accept: an engine file changed yields `ENGINE_INTEGRITY`, and so does a file added to the engine folder that the project does not ignore; on a fresh project the structured result names `product.md` and lists none of `INDEX.md`, `PLAN.md` and `TASKS.md`; a placed change that names no milestone yields a `DOC_SET` warning whose remedy is `/magicspec plan {workspace}`
- Rev: 9 — C147

### integrity.5 — What stops a workflow

Of the pre-flight warnings, only an engine integrity failure, a missing role card and a role card that hands off to nothing fail the check, as does a required artifact that is missing; every other warning, the findings of the document set among them, is reported and the workflow proceeds. A command that runs the check stops on a changed engine file only when the file lies in the scope of its workspace; where there is no registry yet, or the entry of the workspace names no scope, every file does. The full audit does not stop on such a file and lists it with its other findings, and a command that reads the check of the documents alone tells of a changed file in one line and goes on.

- Accept: a workspace whose only warning is a finding of the document set passes the check with the warning listed; one with a changed engine file fails it; the silent initialization says what lies in scope without a registry and without a scope, no text and no page has every command run the check, and the page on the checksums names exactly the commands that do
- Rev: 3 — C133

### integrity.6 — A scan that tells quotation from use

The registry cross-checks of the pre-flight read a specification name in force and skip one inside a code span, a fence or a quotation, and a remedy for a stale plan names the workspace it was reported for.

- Accept: a specification name quoted in a code span of the plan does not count as the plan mentioning it
- Withdrawn: C31 — replaced by nothing

### integrity.7 — The document check names an altered engine

`check-docs`, the pre-flight of the workflows that read a set, says when the engine folder differs from its manifest, by a changed, an added or a missing file (integrity.1), or has none: one warning line that names the altered files, up to three and the count of the rest, and the remedy of the installation. That remedy is the same words wherever an altered engine is reported — here, in the pre-flight, the integrity check, the pre-commit hook and the synchronization: the update command first, with `edge` for an engine of the main line (bootstrap.9), then the archive of the release, for an engine the command leaves alone or cannot reach; in the engine's own repository it is the version event. The warning is no finding of the set: it changes neither the findings nor the exit code, it writes nothing, and a difference in line endings alone is not named here. The workflow tells the person in one line and goes on.

- Accept: with one engine file changed, `check-docs` prints one `ENGINE_INTEGRITY` line beside its findings and exits as it would without the change; on an unchanged folder it prints none; with one file added that the project does not ignore it prints the line, and with one it ignores it prints none; in an installation each of the five reports of an altered engine names `/magicspec update` before the archive
- Rev: 3 — C151
