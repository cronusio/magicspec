# Priority Examples for MagicSpec

The repository steward uses these examples together with its rubric when it sets an issue's priority. Choose the highest level that fits.

| Priority | Examples |
| --- | --- |
| P0 | The integrity check passes an engine folder that differs from its manifest. A command deletes or overwrites a project's files outside what it states it writes. A release archive is missing a file or does not install. The checks fail on `master`. |
| P1 | A core command (`spec`, `plan`, `task`, `run`, `goal`) always fails on a supported host. `init` leaves a project it cannot finish or remove. A migration loses a document. A regression since the last release. |
| P2 | A drift line or a next step that names the wrong command. An error message without a recovery step. A requested change that fits the plan. Misleading documentation. |
| P3 | The wording of a message or of the documentation. A question about usage. |
