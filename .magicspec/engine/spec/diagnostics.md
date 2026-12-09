# diagnostics — Findings and feedback about the engine

Depends on: kernel

## Purpose

Keeps every non-fatal finding of a run until it can be shown — a subcommand's own and those the agent records — and turns problems with the engine into reports its maintainers can act on, published only with the person's yes.

## Requirements

### diagnostics.1 — One sink for every finding

A finding is recorded with its severity, its source, a code and a message into one sink under the state folder, besides whatever the subcommand prints where it occurs. Recording never fails a run: a malformed finding is dropped with one warning, and a sink that cannot be written is ignored. A code is capital letters, digits and underscores that begins with a letter, and a message is kept to 500 characters, cut with an ellipsis; a finding with another code is malformed.

- Accept: a finding recorded by a subcommand appears in the sink with its four fields, and recording into an unwritable folder leaves the subcommand's exit status unchanged; a finding whose code is `lower-case` is dropped with one warning, and a message of 20000 characters is stored as 500
- Rev: 2 — C18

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

`feedback note` records a problem with the engine as a pending note, stating whether the agent met it while working or the person asked for the report; `feedback list` shows the pending notes; `feedback draft` turns the pending notes, or one of them, into a complete report in the engine's bug-report format and prints every draft in full, again on request; the report says which of the two wrote its text.

- Accept: a note followed by `feedback draft` prints one complete report holding the note's problem, and `feedback list` lists the note as pending; a note recorded as the person's request drafts a report that says so, and a note with another origin is rejected naming the two
- Rev: 2 — C13

### diagnostics.6 — Publishing only what was shown, only after a yes

`feedback submit` takes only the identifier of a draft that was printed in full, publishes it at the one tracker address the engine folder states through the person's own signed-in client, looks first for an open report carrying the same fingerprint, claims no outcome the tracker did not confirm, and stores no credential. A project whose channel setting is `draft` never publishes (P27).

- Accept: submitting a draft never printed in full is refused naming the command that prints it; with the tracker's client absent the outcome is "not created" with one recovery step

### diagnostics.7 — The report in the chat is the issue

Every report about the engine that the agent shows the person — the block it emits on meeting an engine bug, and a draft — is laid out as the issue it would become: the title first, `[agent-feedback] {kind}: {summary}`, then the body in the sections of the repository's issue form, in their order: Summary, What happened, Expected / suggestion, Impact, Environment, Engine-observed context and Report details, in English. The emitted block keeps the line `MAGICSPEC ENGINE BUG REPORT` and is written without the engine's scripts, which may be what failed.

- Accept: the template of the bug-reporting rule holds the title and the section headings in the order of the draft's sections, and they equal the labels of the issue form
- Rev: 1 — C13

### diagnostics.8 — A report the person asks for

When the person asks to report a problem with the engine or to send it a wish — in words, or as text after `/magicspec` that is about the engine itself rather than the project — the agent records one note of the kind that fits, from the person's words in English without project content, marked as the person's request; drafts it at once; shows the title and the body; and offers in the same turn to submit it, keep it as text or discard it, submission only after the person's yes to that draft. With the channel `draft` it does not offer submission; with the channel `off` it records nothing and writes the same title and body in the chat for the person to file by hand.

- Accept: the bug-reporting rule states the request path with its trigger, the note marked as the person's request, the draft at once and the offer in the same turn, and the behaviour of the `draft` and `off` channels; the constitution's bug-reporting section names the person's request as a reason to read it
- Rev: 1 — C13
