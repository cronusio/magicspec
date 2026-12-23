# maintenance — The tools that maintain the engine's repository

Depends on: kernel, integrity, sync

## Purpose

The repository's own tools, which never ship: they build the manifest the engine verifies, carry the engine's version into the repository's files and documentation, cut a release, check the links between the agent files, prove that a regression case fails without its repair, and measure token use. Every one of them guards its command line first, because each writes to the repository.

## Requirements

### maintenance.1 — The manifest builder

`generate-checksums` writes the engine folder's manifest: the fingerprint of every tracked file of the folder except what the manifest leaves out (integrity.3), sorted by path in the byte order of the paths written as UTF-8, with `/` separating folders, so two runs on the same folder write the same bytes.

- Accept: two runs on an unchanged folder write byte-identical manifests with their paths in byte order, and an ignored folder inside the engine folder is absent from it, as are a file of the system and a link
- Rev: 4 — C155

### maintenance.2 — The repository sync

The repository's `sync` runs, in order, the engine version event, the version sync that writes the engine version into the files the repository lists as carrying it — the readme's version badge among them —, the link check, the engine's own `sync` over the repository's records, and the documentation sync that rewrites the marked blocks of the contribution guide and the command guides from the router, the registry of workspaces and the version; the guide's workspaces block lists each registered workspace with its description and names no path into the state folder, whether or not a global registry exists; a step that changes nothing writes nothing, and a failed step stops the run.

- Accept: after the sync the contribution guide's command block lists every command of the router's table, its workspaces block lists every workspace of the registry of workspaces, and every file on that list carries the engine version
- Rev: 2 — C8

### maintenance.3 — The release

`release` without `--yes` prints the plan and every blocker and changes nothing; with `--yes` it runs the quality gate, the version event and the sync, commits what they changed and pushes the branch, then waits for the test run of the pushed commit and tags the version only when that run succeeded and the tag check passes — the tag names the engine version, does not exist yet, points at the pushed tip of the branch, and the changelog holds a section for the version that the notes script can extract —, and pushes the tag, which starts the release job. A run that fails, or does not finish within the release's time limit, stops with the branch pushed and no tag; a later `release --yes` on the same commit, which changes nothing before the push, tags it once its run has succeeded. The content of the release archive is decided by one list that both the builder and its smoke check read, and the security policy must support exactly the line being released.

- Accept: `release` without `--yes` changes no file and no reference; the security policy check refuses a table that still supports an earlier minor line; the tag check refuses a tag that differs from the engine version or that already exists, and a changelog without the version's section; the notes script prints the version's section and nothing of the next one
- Rev: 2 — C9

### maintenance.4 — The link inventory

`validate-hardlinks` checks that the agent instruction files of each host are hard links of the anchor file, and that the skill folder is reached through a folder link (a symbolic link to a folder, a junction on Windows), not copied, where each host looks for it; it reports a copy, a link to elsewhere and a missing link.

- Accept: a copy of the anchor in place of a link is reported as a copy

### maintenance.5 — Negative controls

`mutation-check` applies, for each entry of a list, one exact replacement to one file, runs only the named regression case, expects it to fail, and restores the original bytes whatever happens; a target inside the state folder is refused. A case that fails with the file as it was proves nothing and is refused, never reported as caught.

- Accept: an entry whose replacement leaves its case passing is reported as survived, one whose case fails without the mutation is refused, and every file is byte-identical afterwards

### maintenance.6 — Guarded, and reaching the engine one way

Every maintenance tool answers a request for help and refuses an unknown option before it writes, and takes the engine folder's place in the repository from one definition all of them share, so a move of the folder changes one place; the maintenance commands are made reachable in the repository the way `init` makes the engine reachable, and an entry that carries the tool's marker for a command the maintenance skill no longer has is removed.

- Accept: each tool given an unknown option exits non-zero and changes no file; after a command leaves the maintenance skill, the tool that makes its commands reachable removes the marked entry of that command and leaves a file without the marker as it is
- Rev: 2 — C95

### maintenance.7 — Measurements

`token-audit` reports where the tokens of recorded agent sessions went, by turn and context size, and `benchmark` compares the cost of answering architecture questions from the raw sources, from the specifications and from the graph.

- Accept: `token-audit` on a fixture transcript prints the total and the largest turns

### maintenance.8 — The plugin channel

The repository is a plugin marketplace for the hosts that install plugins from one: a marketplace file for Claude Code, which Codex also reads, and one in the form Codex documents, each listing one plugin, `magicspec`, whose source is the distribution branch of the repository, which holds the engine folder's files at its root with an attributes file that keeps their line endings, and nothing else of the repository, so an installation copies the engine alone. The engine folder in the source tree holds no plugin manifest: the manifests that Claude Code, Codex and Antigravity read — each naming the root as the one skill and the engine version as the plugin's version — are written into the distribution branch beside the engine's files when a release is published. One maintenance tool writes those manifests and the command entries of router.6 from the router and the version file; the engine version event runs it after the version is raised and before the manifest of fingerprints is written, so a release never carries a manifest or an entry behind its router or its version, and a user installation, which has no such tool, skips it with a warning. Every skill of the repository but the engine is marked internal, so an installer that takes every skill of the repository takes the engine alone.

- Accept: each marketplace lists one plugin, `magicspec`, whose source is the distribution branch; the engine folder holds no `.claude-plugin/`, `.codex-plugin/` or `.antigravity-plugin/`; the distribution branch of a release holds the engine's files and every manifest, each carrying the engine version and naming the root as its skill, and `claude plugin validate` and `agy plugin validate` accept it; running the tool twice changes no byte; the header of every skill of the repository but the engine's marks it internal
- Rev: 3 — C33

### maintenance.9 — The vendors' directories

The plugin passes what the vendors' plugin directories check before a review. The distribution branch holds, beside the engine's files and the manifests, a readme that says what the plugin does and everything it runs, writes and sends, the license text and a square icon; each manifest carries the listing fields its host asks for, within that host's limits, with the addresses of the privacy statement, the license and the issue tracker of the repository. The privacy statement is a file of the repository that names every way a project's text can leave the machine. For the directory of ChatGPT and Codex, which takes an uploaded archive holding the skill in a folder of its own, the same tool writes that tree on request: the engine's files under `skills/magicspec/`, with the Codex manifest, the readme, the license and the icon at its root. A release builds that tree and attaches its archive to the published release, so a submission there is one upload.

- Accept: `claude plugin validate` and `agy plugin validate` accept the distribution tree with no finding about a missing readme or icon; the Codex manifest's display name and short description hold at most 30 characters each, and its starter prompts are at most 3 of at most 128 characters each; the upload tree holds `skills/magicspec/SKILL.md`, the engine's integrity check passes there, and a second build changes no byte; the release job attaches the archive of the upload tree
- Rev: 1 — C47
