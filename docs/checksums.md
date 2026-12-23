# Engine Integrity & Checksums

This document explains the purpose, implementation, and management of the checksum system within the Magic SDD engine.

## 1. Overview

The `skills/magicspec/.checksums` file acts as the "integrity passport" for the Magic SDD engine. It contains SHA256 hashes of all critical files within the `skills/magicspec/` directory.

The primary goals of this system are:

- **Tamper Detection**: Detecting unauthorized or accidental modifications to the core engine logic.
- **Update Safety**: Ensuring that local customizations are not silently overwritten during manual GitHub Release updates.
- **Standardization**: Providing a consistent way to verify the engine state across different development environments.

## 2. The `.checksums` File

The file is located at `skills/magicspec/.checksums` and uses a flat JSON structure:

```json
{
  "SKILL.md": "sha256-hash-of-file",
  "workflows/spec.md": "sha256-hash-of-file",
  "scripts/executor.js": "sha256-hash-of-file"
}
```

- **Keys**: Relative paths of files within the `skills/magicspec/` directory.
- **Values**: SHA256 hashes represented as lowercase hexadecimal strings.
- **Exclusion**: The `.checksums` file itself is excluded from hashing to avoid circular dependencies.

## 3. Automation & Workflows

### 3.1 Prerequisite Validation

The `check-prerequisites.js` script (executed via the universal `node skills/magicspec/scripts/executor.js check-prerequisites` wrapper) automatically verifies these checksums. The commands that start with it are `/magicspec analyze`, `/magicspec goal`, `/magicspec rule`, `/magicspec simulate` and, for a chore, `/magicspec run`.

If a mismatch is detected, the command surfaces an `ENGINE_INTEGRITY` warning — a **HALT** when the file is in scope (see the Scope Filter in `skills/magicspec/references/init.md` §1), and one more finding of the report in the full audit of `analyze` — that says how the file differs:

> `'skills/magicspec/file.md' has been modified locally (sha256 expected a1b2c3d4e5f6, found 9f8e7d6c5b4a).`

When the bytes are the recorded content with other line endings, the warning says so. That difference is common (`core.autocrlf`, an editor's line-ending setting, a tool that rewrites a file) and invisible in an editor:

> `'skills/magicspec/file.md' has been modified locally: only its line endings differ (found CRLF, the release ships LF; sha256 expected a1b2c3d4e5f6, found 9f8e7d6c5b4a).`

The commands that check the documents learn of a mismatch from `check-docs`: they tell it in one line and go on.

In a user installation the warning ends with the remedy, in the same words as every other report of an altered engine (`check-docs`, `update-engine-meta --check`, the pre-commit hook and `/magicspec sync`): `/magicspec update` restores the folder, with `edge` for an engine of the branch `master`, and the release archive is the way where that command cannot run, leaves the engine alone or gets no answer. A file added to the folder counts like a changed or a missing one, unless your project ignores it or a system left it there (`.DS_Store`, `Thumbs.db`, `desktop.ini`). A link in the folder counts as an added file and is not followed; one in the place of a listed file, as some package managers make, counts as changed only when the content it leads to is not the listed one. A file that cannot be read, because another program holds it, is tried again for about a second in all; one that stays unreadable, or a folder in the place of a file, counts as changed, the report says that it cannot be read, and every other file is still compared. Do **not** regenerate `.checksums` — that would mask the change. `update-engine-meta` is the developer repository's version event and is refused in a user installation.

### 3.2 Update Safety

[`/magicspec update`](update.md) replaces the folder safely: it proves the new engine first, keeps the previous one with any local changes, and restores an altered engine of the latest release.

Before replacing `skills/magicspec/` by hand from a new release archive, compare local files against `skills/magicspec/.checksums`. If local changes are detected, back them up or intentionally vendor them before copying the new engine files.

## 4. Maintenance

When the engine logic is intentionally modified (e.g., during development or when adding new features), the checksums must be regenerated to reflect the new state.

### How to update checksums

For **full synchronization** (including automatic version bump in `skills/magicspec/.version` and a refresh of the host projections that exist):

```bash
node skills/magicspec/scripts/executor.js update-engine-meta
```

The command stops before the version rises, names what it found and changes nothing when the folder holds something that the manifest cannot state: a link, one in the place of a listed file included, unless the project ignores it, or a file that cannot be read. Remove the link or put the file itself in its place, close the program that holds the file, and run the command again.

For **manual checksum update only** (without a version bump, developer install only):

```bash
node scripts/generate-checksums.js
```

> The manifest builder lives in `scripts/` — it is a developer tool that ships pre-generated `skills/magicspec/.checksums` to end users. User installations only verify the manifest via `update-engine-meta --check` (pre-commit hook) and never regenerate it.

### When to update

- Whenever a file inside `skills/magicspec/` is intentionally modified: the manifest covers the whole folder, so every edit is a version event.
- Before committing changes to the project repository.
- After manually editing `skills/magicspec/` artifacts to resolve integrity errors or `MD012` lint warnings.
- After a global project synchronization (`/magicspec sync` in this repository).

## 5. Security Note

While checksums provide a strong defense against accidental changes and improve transparency, they are managed within the same repository. They serve as a coordination and safety mechanism for developers and AI agents, rather than a cryptographic security boundary against malicious actors with write access to the repository.
