# Rule Module: SDD Containment

Loaded on demand from `CONSTITUTION.md` (section 6). Paths are relative to the `magicspec` skill folder.

**Contents:**

- SDD Containment (Code ↔ SDD Boundary)

## 6. SDD Containment (Code ↔ SDD Boundary)

The SDD is **scaffolding**: erected around the work, never a component of it,
removed when the work is done. The boundary has two dimensions, and both answer
the same question — *is the product still whole once the scaffold is gone?*

- **Reference containment** — products may ship releases that exclude
  `.magicspec/`, so any reference to SDD artifacts inside product files becomes
  dead content. Traceability is one-way: SDD artifacts reference code; code
  never references SDD artifacts.
- **Structural containment** — with `.magicspec/`, the skill folder and the host
  copies generated from it deleted, the product must still build, test, run, and
  package. Making the scaffold load-bearing leaves no forbidden token behind, so
  no reference rule can catch it.

### Structural Rule (Scaffold Boundary)

Never wire the engine or the SDD into the product's own lifecycle. Forbidden:
build or package manifests invoking engine scripts (`package.json` `scripts`,
`Makefile` targets, `pyproject.toml`, `Cargo.toml`, Gradle tasks); CI/CD steps
gating a build, test, or release on a `/magicspec <command>` workflow or an `executor.js`
subcommand; product build or runtime code reading anything under `.magicspec/` or
the engine directories; product tests asserting on SDD artifact structure;
release artifacts (archives, images, published packages) that include those
directories; and toolchain dependencies added solely to run the engine — a Node
runtime introduced into a Python-only project is coupling even where no file
names the engine.

The engine installs by unpacking an archive and is removed by deleting
directories. It is not a package-manager dependency, and must stay removable
without editing a single product manifest.

**Exempt**: the git pre-commit hook installed during setup. It lives in
`.git/hooks/` — never committed, never packaged — and gating a *commit* is not
gating a *build*. It stays behind when the scaffold is deleted, so it disarms
itself: with the engine folder absent it says so once and lets the commit through.

### Reference Rule

Never write references to SDD artifacts into product files — source code,
comments, docstrings, identifiers, string literals, test names, build/config
files, or user-facing docs (README, CHANGELOG). Forbidden reference classes:

- **Always**: a task `M{n}.T{k}`; a binding unit `{key}.b{n}`, where `{key}`
  is a component of the set; `map:{key}`, `term:{word}` and `asset:{path}`; and
  any `.magicspec/…` path.
- **After the self-containment test**, because a product can write the same
  characters as words of its own: the short forms `R{n}`, `S{n}`, `P{n}`,
  `X{n}`, `D{n}`, `C{n}` and `M{n}`, a requirement `{key}.{n}`, and a file
  of the set named without the state folder (`product.md`, `plan.md`,
  `changes.md`, `rules.md`, `spec/`, `stack/`, `memory/`).
- **Never a finding**: a component key written where the bindings use it as a
  name.

Prose `Phase {n}` needs judgment: many domains own the word (handshake phases,
build phases, moon phases). Disambiguate by the self-containment test — if the
sentence stops making sense once `.magicspec/` is absent, it denotes a plan's
phase and is a leak; if it reads fine, it is domain vocabulary and is not.

### The One Exception: a Product About a Specification-Driven Process

A product whose subject is itself a specification-driven process — a tool, an
engine or a service that specifies, plans or builds work in steps — may name that
process's **commands and concepts** in its pages as its features: the commands a
person types, and the kinds of thing the process works with (a specification, a
plan, a task, a phase, a workspace). Its README, its guides and its help text then
say what the product does, and the words survive once the scaffold is gone.

- **The subject is read from the product**, from what its specifications and its
  README say it is, never from a page's wish to cite. A product that merely *uses*
  an SDD is not one: its pages stay under the Reference Rule in full.
- **Never the project's own records.** The exception covers the *kind* of record,
  not an instance of this project's: a task ID, a unit address, a path into its
  state folder and a document of its set named as this project's own remain
  forbidden. The test is the one above: a sentence that describes what the
  product does for its users reads the same once `.magicspec/` is gone; a
  sentence that points at this project's own record does not.
- **The Structural Rule is untouched.** Naming a command in a page is not wiring
  the engine into the build; no manifest, CI step, runtime read or release artifact
  may depend on the scaffold, whatever the product is about.
- **The scans follow the exception.** The Coder role does not refuse such a page,
  the Code-reviewer role does not FAIL it, and `/magicspec analyze` does not report
  it as `SDD_REFERENCE_LEAK`; every class that stays forbidden is still reported.

If design rationale matters at a code site, restate it in plain language.
Provenance ("which task produced this") lives in the SDD layer (the `Done` lines
and the decisions) and git metadata (commit messages, PR descriptions) —
both legitimate channels.

### Example

```plaintext
BAD : // Implements M2.T3 (see .magicspec/{workspace}/spec/parser.md)
GOOD: // Reject zero-length payloads: the upstream queue treats them as poison messages.
GOOD: (commit message) feat(parser): add payload guard [M2.T3]
```

### Exemptions

- The `.magicspec/` subtree itself.
- The engine folder (the skill folder and the host copies generated from it) —
  **in a consumer project only**. There they are a vendored, never-authored drop, so a
  reference-containment scan over them is noise, not signal.
- Git metadata — not part of release artifacts.
- Contributor-facing process docs that document the SDD workflow itself
  (there the reference IS the content).

**In this engine's own repository, the engine-folder exemption above does
not hold.** The skill folder is the product
here — the same flip the Structural Rule above already makes for scaffold
boundary — so a task ID, unit address or document name inside a shipped
script's comment is a leak exactly as it would be in any consumer's product
file, and refusing to introduce one applies to editing the skill folder itself, not
only to editing a downstream project. A label the engine's text gives a case
of one of its rules (`E1`, `DA-10`) is not a reference to a file or task and stays
outside this rule either way. A label exists only where other text cites the case
by it, and it opens the bold name, heading or table row that defines the case; no
label takes the shape of a short form above, so a `C{n}`, `R{n}` or `M{n}` in the
skill folder always names a record.

### Enforcement

- **Write time** — the Coder role refuses to introduce violations.
- **Review time** — the Code-reviewer role FAILs any diff adding an SDD reference.
- **Audit time** — `/magicspec analyze` ventilation reports
  `SDD_REFERENCE_LEAK {file}:{line}` findings (advisory; product files are
  never auto-edited), and inspects build, CI, packaging, source, and toolchain
  for structural coupling, reported as `SDD_SCAFFOLD_COUPLING {file}:{line}`.
  The two are separate checks because a token scan cannot see coupling — the
  ambient surface matters most here, since coupling usually arrives through a
  direct request ("add a lint script", "wire this into CI") rather than through
  a workflow the role cards mediate.
- **Remediation time** — detection and repair are separate duties, and audit
  owns only the first. Ventilation is read-only by contract, so a leak it finds
  is cleaned as a chore, since no unit changes: the finding carries the path
  `→ /magicspec run "{the cleanup, with its files}"`, which the chore lane
  executes under the Coder role — the same role that owns the write-time
  gate. Never treat a `SDD_REFERENCE_LEAK` report as self-resolving, and never
  edit product files from a workflow whose write scope is `.magicspec/`.
