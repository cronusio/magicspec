# community — binding for node

## Interface

The repository's documentation and community health files; no code.

## Units

### community.b1 — The readme and the guides

`README.md` with its version badge between the markers the version sync rewrites, and `docs/` with `README.md` (the index) and one guide per command and mechanism — `spec.md`, `plan.md`, `task.md`, `run.md`, `fix.md`, `simulate.md`, `goal.md`, `resume.md`, `analyze.md`, `rule.md`, `status.md`, `graph.md`, `migration.md`, `sync.md`, `init.md`, `retrospective.md`, `document-set.md`, `distribution.md`, `checksums.md`, `context-economy.md`, `development.md`, `dev-test.md`, `conception.md` and `repository-settings.md`; `CHANGELOG.md` in Keep a Changelog form.

- Defines: —
- Visibility: interface
- Realizes: community.1
- Accept: every link of `docs/README.md` resolves to a file of `docs/`

### community.b2 — Contribution, security and conduct

`CONTRIBUTING.md` with its five sections and its blocks marked for the documentation sync, `SECURITY.md` with the supported-versions table and the private vulnerability reporting address, `CODE_OF_CONDUCT.md`, `LICENSE` and `.github/PULL_REQUEST_TEMPLATE.md`.

- Defines: —
- Visibility: interface
- Realizes: community.2, community.3
- Accept: each file exists at the repository root or in `.github/`

### community.b3 — The issue forms

`.github/ISSUE_TEMPLATE/` holds `bug-report.yml`, `change-proposal.yml`, `feature-request.yml` and `agent-feedback.yml` as GitHub issue forms, and `config.yml` with `blank_issues_enabled: false`.

- Defines: —
- Visibility: interface
- Realizes: community.4
- Accept: each form parses as YAML with `name`, `description` and `body`
