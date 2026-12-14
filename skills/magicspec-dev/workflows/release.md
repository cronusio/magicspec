# Release Workflow

**Command:** `/magicspec-dev:release` — validates, versions and triggers a GitHub Release of the engine.

This workflow automates the end-to-end process of validating, versioning, and releasing the `magicspec` engine.
The core logic is handled by the `release` script, which enforces QA gates and triggers distribution via GitHub Actions.
Publishing is an external, irreversible act (a pushed tag starts the public release workflow), so the script prints its plan by default and publishes only with `--yes`.

**Input Pass**: when the input carries prose — a directive, a report, a goal, the person's message that accompanies the command — run the Input Pass of `skills/magicspec/roles/prompt-engineer.md` (`@role:prompt-engineer`, section `## Input Pass`) first and act on its intent statement; arguments that are only names, flags or paths run no pass. A finding is resolved by the Consequence Forecast or a `<!-- TBD: … -->` marker where the work lands and narrated as one `[DR]` line, never asked.

## Agent Guidelines

**Agent guidelines:**

1. **Plan first**: run `node scripts/release.js` (no option). It prints the version, the branch, the tag and what blocks the release, and changes nothing. Show the plan to the user.
2. **Consent before publishing**: ask once, with one question and at most three fixed options (publish / not now / other), the recommended one marked. Run `node scripts/release.js --yes` only after the user chose to publish.
3. **Prerequisites**: `skills/magicspec/.version` is incremented, `CHANGELOG.md` has a corresponding entry, and the working tree is clean (the release commit holds only what the release steps change).
4. **QA Gate**: the script runs the tests and updates metadata. Do not attempt to bypass this.
5. **Automation**: distribution is handled by the `Release` GitHub Action triggered by the tag push, which happens only after the test run of the pushed commit succeeded.

## Workflow Steps

### 1. Preparation

1. **Increment Version**: Update `skills/magicspec/.version` (e.g., `2.0.2` → `2.0.3`).
2. **Update Changelog**: Add version entry and notes to `CHANGELOG.md`.
3. **Commit**: Commit your changes; the release needs a clean working tree.

### 2. Plan

```bash
node scripts/release.js
```

### 3. Execution

After the user agreed to publish:

```bash
node scripts/release.js --yes
```

The script pushes the current branch, waits for the `test.yml` run of the pushed commit (through the GitHub CLI `gh`, up to an hour), and only after that run succeeded checks the tag with `node scripts/release-set.js v{version}` — the tag names the engine version, exists neither here nor on origin, the commit is the pushed tip of the branch, and `CHANGELOG.md` holds the version's section — then tags and pushes the tag. A failed or unfinished run, or a refused tag, stops with the branch pushed and nothing tagged: fix the cause, and once the run of that commit has succeeded, `node scripts/release.js --yes` again tags it (it changes nothing before the push).

The release job checks the tag again (`node scripts/release-set.js v{version} --tagged`) and publishes the changelog section of the version (`node scripts/release-notes.js {version}`) followed by the installation text, so the section is the release's notes: write it for the person who installs the release.

### 4. Verification

1. **Check Action**: `gh run list --workflow release.yml --limit 1`
2. **Verify Release**: `gh release view vX.Y.Z`

## Release Completion Checklist

```plaintext
Release Workflow Checklist — vX.Y.Z

Preparation
  ☐ Version incremented in skills/magicspec/.version
  ☐ Entry exists in CHANGELOG.md
  ☐ Working tree clean

Plan and consent
  ☐ Plan printed by 'node scripts/release.js' and shown to the user
  ☐ The user chose to publish (one consent question)

Execution
  ☐ Command 'node scripts/release.js --yes' executed
  ☐ Engine tests passed (automated)
  ☐ Engine metadata updated by `update-engine-meta` (automated)
  ☐ Branch pushed and its test.yml run succeeded (automated wait)
  ☐ Tag check passed (scripts/release-set.js, automated)
  ☐ Git tag vX.Y.Z created and pushed (automated)

Verification
  ☐ GitHub Action 'Release' started
  ☐ Release archive correctly generated
  ☐ Release notes are the CHANGELOG.md section of vX.Y.Z
```
