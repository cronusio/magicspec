# Release Readiness

`bash scripts/steward/readiness.sh` answers: do the unreleased changes on `master` call for a release, which version would it be, and what has each maintained line gained since its own last tag? Its first output line is `state=<state> version=<x.y.z>`; the notice follows in Markdown. With `--publish` it keeps the repository's one open issue labelled `release-readiness` current. You never tag or publish a release; the notice tells the maintainer when to start one with `/magicspec-dev release`.

## What Counts

- The range: from the newest tag matching `release.tag_pattern` that `master` holds to `master`, first-parent commits only.
- Left out: commits whose subject starts with one of `release.skip_subjects` (`chore(release)`), and commits that touch only `release.ignore_paths` (by default the planning ecosystem's path, `.magicspec`).
- User-facing: Conventional Commit types `feat`, `fix`, `perf`, and any commit marked breaking (`!` after the type, or a `BREAKING CHANGE:` footer). Everything else is internal; subjects without a type are counted separately so the maintainer can check them.
- Priority: issues labelled `priority: critical` or `priority: high` closed as completed since the last release.

## States

| State | Condition (profile numbers in brackets) |
| --- | --- |
| now | a critical issue was closed as completed since the last release |
| due | a high issue closed as completed at least [`release.high_days`] days ago; or at least [`release.changes_threshold`] user-facing changes; or the oldest user-facing change is at least [`release.age_days`] days old |
| accumulating | at least one user-facing change |
| none | no user-facing change since the last release |

## The Version

The version is the first line of `release.version_file` (`skills/magicspec/.version`) on `master`: every change to the engine raises it, so it already names the next release. When the file still holds the released version, the notice says so and gives the version the commit types call for (a breaking change raises the major number, the minor number before 1.0; a feature the minor number; anything else the patch number); `/magicspec-dev release` takes the final decision.

## Maintained Lines

The notice has one section per line of `release.lines` (here `master` alone: an earlier release line is not updated): the version its version file holds, its newest tag, and the counted commits on it since that tag — what a release of that line would contain. A line without a tag lists every counted commit.

## Publishing

- No open notice and a state other than none: open one, titled `Release readiness: v<version> (<state>)`.
- An open notice: replace its title and text; add a comment only when the state rose (accumulating → due → now), so the maintainer is notified once per rise.
- State none and an open notice: close it with a comment.

The workflow `.github/workflows/steward-readiness.yml` runs the script on pushes to `master`, weekly, and after each published release, without an agent; you run it at step 10 of a run.

## In the Report

Give the state, the version and the notice link. When the state is due or now, add one line: "Start the release with `/magicspec-dev release`; it stops for your approval before any tag."
