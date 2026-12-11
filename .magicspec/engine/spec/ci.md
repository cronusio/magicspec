# ci — Continuous integration

Depends on: maintenance

## Purpose

Runs the repository's checks on every change and builds the release when a version tag arrives, so nothing reaches the main line or a release unchecked.

## Requirements

### ci.1 — Checks on every change

On every push and pull request a toolchain job installs the exact versions of the development tools the repository records and runs the stack's formatting, lint, type and dead-code checks, and a regression job runs the whole regression run on each supported operating system with each supported version of the stack's tools.

- Accept: the test job definition names those checks and the regression run over every pairing of a supported operating system with a supported tool version

### ci.2 — The release job

A pushed version tag starts the release job: it reads the engine version, runs the tag check and the security policy check against it, builds the release archive from the one composition list, smoke-checks the archive against the same list and publishes the release with the archive attached, its notes being the changelog section of the version followed by the installation text. It replaces nothing that was published: a run repeated for a version adds the files that are missing and leaves the others, and the distribution branch grows by one commit on top of the last release and is never rewritten.

- Accept: the release job definition runs the tag check and the security policy check before building, its smoke check reads the composition list, and its notes come from the notes script; it holds no forced push and no replacement of a published file
- Rev: 3 — C48

### ci.3 — Housekeeping of the tracker

Beside the checks and the release job, the repository runs automations that hold no agent: the release readiness of steward.8, on a push to the main line, weekly and after a published release; the reminders, which remind an issue waiting for information from its author after 14 days and close it as not planned 7 days later, and remind a pull request waiting for its author without ever closing it; the branch cleanup, which deletes the branch of a merged pull request of this repository and sweeps weekly for finished branches, never the main line, a release line, a protected branch or a branch with open or unmerged work, its manual run printing what it would delete; and the dependency updates, which propose weekly the new versions of the automation's actions and of the development tools, each release at least 14 days old.

- Accept: each definition parses as YAML; the reminders watch the waiting-for-information label the steward's setup creates; the cleanup script never lists the main line or a release line; the dependency updates cover the actions and the package manifest with a cooldown of 14 days
- Rev: 1 — C9
