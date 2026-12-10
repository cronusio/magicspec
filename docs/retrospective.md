# Retrospective & Feedback Workflow

This document explains how Magic SDD looks back over finished work and how what it finds returns to the project.

## 1. Overview

A retrospective is the `retro` form of the Status workflow:

```
/magicspec status retro [{range}] [save]
```

It says what a stretch of work delivered, what was decided, what was found and what got in the way. It writes nothing unless `save` is given, and nothing is finalized.

> **Full implementation:** `skills/magicspec/workflows/status.md`, section Retrospective — the engine reads this file before executing any steps.

## 2. The Range

One of:

- `{N}d` or `{N}w` — the last N days or weeks.
- `{from}..{to}` — two dates `YYYY-MM-DD`, or two git references.
- `M{n}` — the work of that milestone.

With none, the last 14 days, said in one line. A range that names nothing the project holds is answered in one line and nothing is rendered.

## 3. Sources

Read and never altered:

- the version-control history of the range (commits, tags, the files they touched);
- the `- Done:` and `- Open:` lines of `memory/state.md`;
- the decisions of `memory/decisions.md`;
- the open findings: feedback notes and the last run of each simulation;
- the records of the workspace dated inside the range: `reviews/`, `measures/`, `sessions/`.

A source that cannot be read costs its own section, which says so. A range in which no source holds anything is one line.

## 4. Layout

| Section | Content |
| --- | --- |
| **Delivered** | What reached a `Done` line or was committed, grouped by what it did, with counts |
| **Decided** | The decisions of the range, each with its reason |
| **Found** | Defects, review findings and simulation findings, opened and closed |
| **Got in the way** | Open items and the reasons tasks stalled |
| **Went well** / **Change** | At most three observations each, every one citing the file, commit or record it rests on |
| **Next** | One command, computed as the status briefing computes it |

A section with nothing in it reads `None.` An observation that cites nothing is not written, and nothing is invented to fill a section. The retrospective-analyst role frames the one-paragraph reading of the range.

## 5. Saving

With `save`, the retrospective is appended to `RETROSPECTIVE.md` of the workspace folder under `## Range {from} to {to}`; nothing already in the file is changed and no other file is touched.

## 6. The Feedback Loop

What a retrospective finds feeds back into the project:

1. **Evolve the project's rules**: a pattern that works, or a harm that recurs, goes to `/magicspec rule` — or `rule note` until the evidence justifies a rule.
2. **Refine the units**: a recurring blocker points at the unit to amend with `/magicspec spec`.
3. **Report engine friction**: a step of the engine that gets in the way is reported to its maintainers as a feedback note or an engine bug report; the engine folder itself is read-only in a project.

## Sync Note

Synchronized with engine workflows on 2026-12-10 (v4.1.31).
