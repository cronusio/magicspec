# Repository Settings

Some of the repository's community files depend on settings that only a maintainer can change on the hosting service. This page lists each setting, the exact path to it, why it matters and how to verify it. Nothing here is assumed done: check each row after any change to the repository's ownership or its reporting channels.

## Settings

| Setting | Where | Why it matters | State observed 2026-11-11 | How to verify |
| --- | --- | --- | --- | --- |
| Private vulnerability reporting | Repository **Settings** → **Security** → **Advanced Security** → **Private vulnerability reporting** | The security policy tells reporters to use it. Without it, a reporter has no private channel. | Enabled | Open the repository's **Security** tab. The **Report a vulnerability** button is visible. |
| Discussions | Repository **Settings** → **General** → **Features** → **Discussions** | No file links to Discussions. The setting is documented so that nobody adds a link while it is off. | Disabled | Open the repository's main page. There is no **Discussions** tab. |
| Label `agent-feedback` | Repository **Issues** → **Labels** → **New label** | The agent-feedback issue form applies it. A form that names a missing label files the issue without it. | Missing | Open **Issues** → **Labels**. A label named `agent-feedback` is listed. |

The state column was read from the hosting service on the date shown. Re-read it before relying on it.

## What to do now

1. Create the label `agent-feedback` (**Issues** → **Labels** → **New label**), or run `bash scripts/steward/labels.sh`, which creates it with the steward's other labels.
2. Keep Discussions disabled, or enable it and add a link to it where it helps. Either way, do not link a Discussions page while the setting is off.
3. Verify private vulnerability reporting still shows the **Report a vulnerability** button.

## Files that depend on these settings

| File | Depends on |
| --- | --- |
| `SECURITY.md` | Private vulnerability reporting |
| `.github/ISSUE_TEMPLATE/config.yml` | Private vulnerability reporting |
| `.github/ISSUE_TEMPLATE/agent-feedback.yml` | Label `agent-feedback` |

## Settings for the repository steward

The repository steward (`/magicspec-dev steward`) triages issues, answers, reviews and merges pull requests, and keeps the board. It needs the settings below. It never changes them itself: a maintainer does.

| Setting | Where | Why it matters |
| --- | --- | --- |
| A ruleset for `master` that blocks force pushes and deletion, with a bypass for the admin role, and requires the `test.yml` checks for pull requests | **Settings** → **Rules** → **Rulesets** | The owner keeps pushing to `master` directly. Every pull request merges only after its checks pass. |
| The same ruleset for the maintained lines `v3.0` and `v2.1` | **Settings** → **Rules** → **Rulesets** | A fix ported to an older line goes through the same checks. |
| Automatically delete head branches | **Settings** → **General** → **Pull Requests** | A merged branch disappears at once. The weekly branch cleanup catches the rest. |
| Approval required for workflow runs from first-time contributors | **Settings** → **Actions** → **General** | A first pull request from a stranger cannot run a workflow before a maintainer has looked at it. |
| The maintain role for a trusted contributor | **Settings** → **Collaborators and teams** | That person may merge pull requests too. |
| Dependabot alerts and security updates | **Settings** → **Code security** | The dependency updates of `.github/dependabot.yml` arrive as pull requests that the steward reviews. |

Two steps act on the hosting service and are run once by a maintainer, with an authenticated `gh`:

1. `bash scripts/steward/labels.sh` creates the labels the steward and the issue forms use, `agent-feedback` among them. A second run creates nothing.
2. `bash scripts/steward/board.sh ensure` creates the project board named in `.github/steward.yml`. Then set its column limits and its workflows by hand, as `/magicspec-dev steward setup` lists them.
