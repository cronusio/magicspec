# diagnostics — Findings and feedback about the engine

Depends on: kernel

## Purpose

Keeps every non-fatal finding of a run until it can be shown — a subcommand's own and those the agent records — and turns problems with the engine into reports its maintainers can act on, published only with the person's yes.

## Requirements

### diagnostics.1 — One sink for every finding

A finding is recorded with its severity, its source, a code and a message into one sink under the state folder, besides whatever the subcommand prints where it occurs. Recording never fails a run: a malformed finding is dropped with one warning, and a sink that cannot be written is ignored.

- Accept: a finding recorded by a subcommand appears in the sink with its four fields, and recording into an unwritable folder leaves the subcommand's exit status unchanged

### diagnostics.2 — A bounded sink

The sink holds at most 200 findings between two digests; the first finding past the bound is replaced by one marker saying further findings are suppressed until the next digest.

- Accept: recording 201 findings leaves 200 entries ending with the suppression marker

### diagnostics.3 — The agent's own channel

`record-diagnostic` lets the agent record a finding of its own into the same sink, and always exits 0, printing one confirmation line whether the finding was kept or dropped as malformed.

- Accept: `record-diagnostic` with a malformed severity exits 0 and prints that the finding was dropped

### diagnostics.4 — One digest, before the next step

The digest drains the sink and renders its findings once, before the next step that a finalization prints, on its success and on its failure alike; a drained finding is not shown again.

- Accept: after a finalization the digest precedes the next-step line in its output, and a second finalization shows no finding from the first

### diagnostics.5 — Feedback notes and their drafts

`feedback note` records a problem with the engine as a pending note; `feedback list` shows the pending notes; `feedback draft` turns the pending notes, or one of them, into a complete report in the engine's bug-report format and prints every draft in full, again on request.

- Accept: a note followed by `feedback draft` prints one complete report holding the note's problem, and `feedback list` lists the note as pending

### diagnostics.6 — Publishing only what was shown, only after a yes

`feedback submit` takes only the identifier of a draft that was printed in full, publishes it at the one tracker address the engine folder states through the person's own signed-in client, looks first for an open report carrying the same fingerprint, claims no outcome the tracker did not confirm, and stores no credential. A project whose channel setting is `draft` never publishes (P27).

- Accept: submitting a draft never printed in full is refused naming the command that prints it; with the tracker's client absent the outcome is "not created" with one recovery step
