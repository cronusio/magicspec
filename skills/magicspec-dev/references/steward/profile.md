# Profile

The profile is `.github/steward.yml` (or the file `STEWARD_PROFILE` names). Every key is optional. `bash scripts/steward/profile.sh list` prints each key with its value and whether it came from the profile or from the default; the defaults live in that script. This repository's profile sets only the keys that differ from them.

## Format

A YAML subset the scripts read without a YAML library:

```yaml
board:
  wip_in_progress: 2          # a comment after a value needs a space before "#"
  text_fields: Lines Owner    # a list is one space-separated string
release:
  tag_pattern: '^v[0-9]+\.[0-9]+\.[0-9]+$'   # quote values that contain " #"
```

Top-level names are sections; each key is indented once under its section. No nested sections, no YAML lists, no anchors. An unknown key is reported by `profile.sh list` and ignored.

## Keys

| Key | Meaning |
| --- | --- |
| `tracker.language` | Language of every message you post |
| `project.guides` | Guides read at the start of a run, highest precedence first |
| `planning.ecosystem` | `auto` (detect), an adapter name from `references/steward/changes.md`, `none`, or the exact command text to use; leave it at `auto` unless detection is wrong |
| `board.title` | Title the board is found by; `{repo}` is the repository name |
| `board.public` | `true`, `false`, or `auto` (same visibility as the repository) |
| `board.wip_in_progress`, `board.wip_in_review` | Work-in-progress limits |
| `board.text_fields` | Extra text fields the project needs on the board |
| `board.done_retention_days` | Days a Done item stays before the auto-archive workflow removes it; the workflow's filter is written by hand (`references/steward/board.md`) |
| `triage.fingerprint` | Extended regular expression of the fingerprints in reports (the engine's feedback reports carry `Fingerprint: <12 hex>`) |
| `triage.priority_examples` | Path of a Markdown file with the project's examples per priority |
| `review.sensitive_paths` | Paths whose change makes a contributor's workflow run need a maintainer's approval |
| `merge.method` | `squash`, `merge` or `rebase`; must be allowed by the repository |
| `autonomy.*` | Levels of the body's § Autonomy; values `allowed` or `approval`. `autonomy.carry_local`: with `approval` the local work stays where it is and the report names it |
| `timing.needs_info_reminder_days`, `timing.needs_info_close_days` | Days to the reminder, then days from the reminder to the close; the reminder workflow `.github/workflows/steward-stale.yml` holds the same numbers |
| `limits.max_actions` | Outward actions per run |
| `limits.dispute_rounds` | Exchanges of disagreement before you hand an item to the maintainer |
| `limits.allowed_bots` | Bot accounts whose items you handle |
| `release.procedure` | Where the release procedure is written; the readiness notice points there |
| `release.tag_pattern` | Extended regular expression of plain release tags |
| `release.ignore_paths` | Commits touching only these paths do not count for readiness; empty means the planning ecosystem's paths (`.magicspec`) |
| `release.version_file` | The file whose first line is the next version (`skills/magicspec/.version`: every engine change raises it) |
| `release.lines` | The maintained lines, each reported by the readiness and never deleted; empty means the default branch alone |
| `release.skip_subjects` | Subject prefixes of release commits |
| `release.changes_threshold`, `release.age_days`, `release.high_days` | Readiness numbers (`references/steward/readiness.md`) |

## When the Profile Is Missing

Every key takes its default, and the report lists them under "Defaults used". `setup` writes the profile with the values it can discover (`references/steward/setup.md`).
