# community — Documentation and community health files

Depends on: —

## Purpose

What a person reads before and while using or contributing to the engine: the readme, a guide per command and per mechanism, the contribution guide, the security policy, the code of conduct, the changelog and the forms for reporting and proposing.

## Requirements

### community.1 — The readme and the guides

The readme states what the engine is, how to install and update it and its current version in a badge that matches the engine version; the documentation folder holds one guide per command and per mechanism — the document set, distribution, the manifest, context economy, development — and an index of them.

- Accept: the readme's version badge equals the engine version, and every command of the router has a guide

### community.2 — The contribution guide

The contribution guide keeps five sections in order — report or propose, set up and checks, pull request, conventions, conduct — and its generated blocks (version, commands, workspaces) match their sources.

- Accept: the guide's sections appear in that order and its command block lists every command of the router

### community.3 — The security policy

The security policy states the supported versions as a table, names the repository's private reporting place and links no channel the repository does not have.

- Accept: the policy holds a supported-versions table and links neither a missing form nor a missing discussion page

### community.4 — The issue forms

The forms folder holds the bug report, the change proposal and the agent-feedback forms — a feature is proposed through the change proposal —, and a chooser with blank issues disabled; each form's fields are labelled and the agent-feedback form matches the engine's bug-report format. The pull request template asks what changed and why with the issue it resolves, which checks were run and whether the engine folder changed, and says that an AI reviews pull requests on the maintainers' behalf and that the maintainers decide.

- Accept: the chooser disables blank issues, every form parses as YAML with the hosting service's issue-form keys (`name`, `description`, `body`) and a label on every field, no feature request form is left, and the pull request template is not empty and holds the AI notice
- Rev: 2 — C9
