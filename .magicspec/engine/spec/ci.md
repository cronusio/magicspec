# ci — Continuous integration

Depends on: maintenance

## Purpose

Runs the repository's checks on every change and builds the release when a version tag arrives, so nothing reaches the main line or a release unchecked.

## Requirements

### ci.1 — Checks on every change

On every push and pull request a toolchain job installs the exact versions of the development tools the repository records and runs the stack's formatting, lint, type and dead-code checks, and a regression job runs the whole regression run on each supported operating system with each supported version of the stack's tools.

- Accept: the test job definition names those checks and the regression run over every pairing of a supported operating system with a supported tool version

### ci.2 — The release job

A pushed version tag starts the release job: it reads the engine version, checks the security policy against it, builds the release archive from the one composition list, smoke-checks the archive against the same list and publishes the release with the archive attached.

- Accept: the release job definition runs the security policy check before building, and its smoke check reads the composition list
