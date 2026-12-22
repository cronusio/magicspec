# audit — Measuring a project against its specifications

Depends on: kernel, bootstrap, doc_set

## Purpose

Gives the audit its measurements: which requirements nothing observes and which files no map row holds, which design rationale lives only in code, and which documents have grown too large to read whole.

## Requirements

### audit.1 — Coverage by confidence

`analyze-coverage` labels each project file in the workspace's scope by how surely a specification covers it: listed in a specification's Canonical References, a sibling of a listed path, in a folder next to one, or uncovered; every file of the state folder is exempt and left out of the total. Coverage is the share of listed and sibling files in the total, and a specification that lists a file that is gone is reported.

- Accept: a fixture with one listed file, one sibling, one neighbour and one unrelated file reports each label once, and a file of the state folder counts in no label but exempt
- Withdrawn: C27 — replaced by audit.2

### audit.2 — Coverage on a document set

`analyze-coverage` reports each requirement no task observes, each one no check observes, a map row whose path is missing, a file that a map row names and that is missing, and a file no map row holds. A row holds the files under its path; one whose path is the project's root holds only the files it names and the files in the folders of those, the root folder itself giving only the files directly in it. A name not found from the row's path is not missing while a file under that path ends with it, since a row may name a file without its folder. A test file and the project's changelog need no map row. On a folder that is no registered workspace it says so and reads nothing of it.

- Accept: a fixture set whose map names a missing path yields the line naming the row and the path; a removed file that a row names yields the line naming the row and the file while its folder stands; with a row at the project's root that names `src/a/x.js`, a file `src/b/y.js` is reported with no map row and `src/a/z.js` is not; a test file outside every row's folder is not reported
- Rev: 6 — C107

### audit.3 — Rationale kept only in code

`extract-rationale` collects comments that begin with one of the markers `NOTE`, `WHY`, `HACK`, `IMPORTANT`, `TODO`, `FIXME`, `SAFETY`, `WARN` or `PERF` followed by a colon, written after a comment opener of two slashes or a number sign, and reports the files whose markers no map row of a set holds, with their counts by marker.

- Accept: a fixture file with three marked comments and no map row holding it is reported with its three markers
- Rev: 2 — C27

### audit.4 — Documents too large to read whole

`check-bloat` reports, without stopping anything, a component file over 300 lines (and over 500 for decomposition), a task file over 250 lines (over 400), and a working document over 30 KB (over 60 KB) — the product, the rules, the plan, the changes and the live state —, each with its remedy — a line ends at a line feed, and a KB is 1024 bytes; a project may change every threshold in its settings. No remedy takes out of the set what the rest of it cites: every change keeps its entry and every `Done` line stays, so what is shortened is their text.

- Accept: a 310-line component file yields the soft signal, and a project threshold of 400 removes it; a live state of 34 KB yields the soft signal with the command that shortens an outcome, and the remedy of an oversized list of changes says that every entry stays
- Rev: 3 — C117

### audit.5 — Scans read what a project tracks

Every scan of the audit skips ignored files and the shared floor of build folders through `kernel`, and reads the memory map of a set through the one shared reader, so two scans never disagree about a path.

- Accept: an ignored folder holding marked comments contributes nothing to the rationale report nor to the coverage report
- Rev: 2 — C27

### audit.6 — The checks of the audit that need no judgement

`ventilate` reports, read-only, the checks of the audit a reading of files decides: a command of the router's table with no body, and a body with no row (`ROUTER_DRIFT`); a command mention in the shipped text or the documentation that names no command (`PHANTOM_COMMAND`); a setting the shipped text promises that no script or rule reads (`PHANTOM_SETTING`); a relative link of the state folder or the engine folder whose target is missing, the templates excepted (`BROKEN_LINK`); a workspace folder that does not exist, or a `scope` entry whose path does not, a pattern being judged by the folder before its first wildcard (`STRUCTURE`); a wiki older than the newest document of a set (`WIKI_STALE`); a folder no workspace's `scope` covers while more than one workspace is registered, a `scope` entry read as every other script reads it: a folder covered in part is looked into, an uncovered one is named once at its highest level, and more than three uncovered folders inside one folder are one line that counts them and names three (`UNSCOPED`); a rule whose body holds more than ten non-empty lines (`RULE_BLOAT`); in the product's files — the ignored ones, the state folder and, in a project that installed the engine, the engine folder skipped — a reference that is always a leak (`SDD_REFERENCE_LEAK`) and, in a list of its own for judgement with one line a file (`SDD_REFERENCE_JUDGE`), a short form only the self-containment test decides and a reference that stands inside a string literal of source or, outside the engine's own text, a code span; in the engine's own repository, a product whose subject is the process, the harness folder `tests/` is skipped as well, its cases building document sets and naming the records they check, and only a path into one of its own workspaces is always a leak and the other forms are judged; and, in a project that installed the engine, a line of a build, packaging or pipeline file that names the engine or the state folder (`SDD_SCAFFOLD_COUPLING`). Each finding is one line `{CODE} {file}:{line} → {detail}`, the list for judgement follows under its own heading, a count line closes the report, `--json` gives the same as a list, nothing is repaired, and the exit status is 0 with findings.

- Accept: on a fixture with a router row whose body is missing, a mention of an unknown command, a broken relative link, a rule of twelve lines, a product file naming `.magicspec/docs/plan.md` and a `package.json` script that runs `executor.js`, each code appears with its place; on a clean fixture it prints only its count line; with the scopes `packages/api/` and `packages/web/` the folder `packages/shared/` gives `UNSCOPED` and `packages/` does not, and with the scopes `./lib` and `tools/*` neither `lib/` nor a folder of `tools/` gives a finding; in the engine's own repository a file of `tests/` naming a path into one of its workspaces gives no finding, and the same line in a file of the product gives `SDD_REFERENCE_LEAK`
- Rev: 3 — C132
