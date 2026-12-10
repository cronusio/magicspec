# audit — Measuring a project against its specifications

Depends on: kernel, bootstrap, doc_set

## Purpose

Gives the audit its measurements: how well the specifications cover the project's files, which design rationale lives only in code, and which documents have grown too large to read whole.

## Requirements

### audit.1 — Coverage by confidence

`analyze-coverage` labels each project file in the workspace's scope by how surely a specification covers it: listed in a specification's Canonical References, a sibling of a listed path, in a folder next to one, or uncovered; every file of the state folder is exempt and left out of the total. Coverage is the share of listed and sibling files in the total, and a specification that lists a file that is gone is reported.

- Accept: a fixture with one listed file, one sibling, one neighbour and one unrelated file reports each label once, and a file of the state folder counts in no label but exempt

### audit.2 — Coverage on a document set

On a document set `analyze-coverage` reports instead each requirement no task observes, each one no check observes, a map row whose path is missing and a file no map row holds. A test file and the changelog the engine writes need no map row.

- Accept: a fixture set whose map names a missing path yields the line naming the row and the path; a test file outside every row's folder is not reported
- Rev: 2 — C20

### audit.3 — Rationale kept only in code

`extract-rationale` collects comments that begin with one of the markers `NOTE`, `WHY`, `HACK`, `IMPORTANT`, `TODO`, `FIXME`, `SAFETY`, `WARN` or `PERF` followed by a colon, written after a comment opener of two slashes or a number sign, and reports the files whose markers no specification covers, with their counts by marker.

- Accept: a fixture file with three marked comments and no specification covering it is reported with its three markers

### audit.4 — Documents too large to read whole

`check-bloat` reports, without stopping anything, a component file over 300 lines (and over 500 for decomposition), a task file over 250 lines (over 400), and a working document over 30 KB (over 60 KB), each with its remedy — a line ends at a line feed, and a KB is 1024 bytes; a project may change every threshold in its registry of workspaces.

- Accept: a 310-line component file yields the soft signal, and a project threshold of 400 removes it
- Rev: 2 — C27
- Was (rev 1): `check-bloat` reports, without stopping anything, a specification over 300 lines (and over 500 for decomposition), a phase workbook over 250 lines (over 400), and a working document over 30 KB (over 60 KB), each with its remedy — a line ends at a line feed, and a KB is 1024 bytes; a project may change every threshold in its registry of workspaces. Accept: a 310-line specification yields the soft signal, and a project threshold of 400 removes it

### audit.5 — Scans read what a project tracks

Every scan of the audit skips ignored files and the shared floor of build folders through `kernel`, and reads the Canonical References table through the one shared reader, so two scans never disagree about a path.

- Accept: an ignored folder holding marked comments contributes nothing to the rationale report nor to the coverage total
