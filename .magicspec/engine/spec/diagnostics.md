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

`feedback note` records a problem with the engine as a pending note, stating whether the agent met it while working or the person asked for the report; `feedback list` shows the pending notes; `feedback draft` turns the pending notes, or one of them, into a complete report in the engine's bug-report format and prints every draft in full, again on request; the report says which of the two wrote its text. A store of notes whose content is damaged is never written over: the command that meets it sets the file aside whole, in the same folder and under a name that no copy set aside before has, so that each copy stays, says so with that name, and goes on with a new store. Setting it aside is tried again as writing a record is (kernel.15); when it fails for good, the file stays as it is, no note is recorded, and the command names the file and the reason. Every text of a note is scrubbed before it enters a draft: credentials, mail addresses, mentions, issue references, markup and images are removed, so are the names of the project, its directories, the user and the machine, written in any script, and so is every absolute and home path, also where a folder or file name holds spaces. A path between quotes or brackets ends where they close, and none, quoted or bare, ends past a credential. A bare one goes on over a space while one of the next three words holds its separator and, unless it then ends in a file name, over up to three words more; a punctuation mark, save that of a short abbreviation, or another path ends it, so that the words of the report stay. A name that goes on past that reach, or holds a comma, can stay in part, which is why the person reads the draft. A path into the engine folder keeps what names the file inside it. A password, token or key is told by its name before a `:` or `=` sign, also where the name ends a longer one, stands in quotes or Markdown marks or has a tag around it; its value is removed, whole when it is quoted, in code marks or in bold, and a count of tokens stays. A secret told another way — in running words, in a table cell, after a command-line option and a space, between tags that carry its name — can stay.

- Accept: a note followed by `feedback draft` prints one complete report holding the note's problem, and `feedback list` lists the note as pending; a note recorded as the person's request drafts a report that says so, and a note with another origin is rejected naming the two; with a damaged store whose setting aside is refused for half a second, `feedback note` leaves the damaged file whole beside the new store; with it refused for as long as the command runs, the damaged store is byte for byte as it was and nothing says that it was set aside; after two stores damaged one after the other, each met by a `feedback note`, both damaged texts are there whole; of a path with a space in it, bare within that reach, quoted, in brackets or a file address, whichever system it is written for, no part is left in the draft, nor a name in letters outside the Latin alphabet or beside letters of a script without spaces; a path into the engine folder under a folder with a space reads as the path inside it; a password or token written after a path is still marked as a credential or removed, and the sentences after a path stay; of a password or token whose name is in bold, in quotes, in code marks, in a tag or at the end of a longer name, or that follows `:=` or `=>`, no value is left in the draft, and a count of tokens stays
- Rev: 6 — C198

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

### diagnostics.9 — An improvement the agent meets is recorded without being asked

Beside an engine fault, the agent records on its own what the engine could do better, when the work in hand has shown it: it had to work around a step of the engine, an instruction misled it or could be read in two ways, the work needed something the engine lacks, or a step cost an effort the engine could have spared. The note has the kind that fits and cites the case — what was being done and what happened —, without project content. An idea with no such case, and a wish about the project, the host or the person's environment, is not recorded. One matter is one note, and the note names its matter by a code (diagnostics.1), so that two matters met in one command are never taken for one and the same matter met again is recognized: what a pending note or a draft already holds is not recorded again.

Recording interrupts nothing: the agent goes on with the work and shows no report block, which belongs to a fault. The person meets the note where every pending note is offered, at the end of a command that finalizes, and nothing is published without their yes (diagnostics.6); with the channel `off` nothing is recorded.

A matter the person has answered — submitted, kept as text or discarded — is remembered with its answer, the latest 50, and a note the agent records on its own about the same matter — the same kind, code, engine file and command — is not taken: one line says that it was answered and how, and it is not offered again. A note without a code is always taken. `feedback list` shows the answered matters with their codes after the pending notes. A note recorded as the person's request is always taken. In the engine's own repository a note is taken off the list by the repair that records it (workflows.6), which is no answer and is not remembered.

- Accept: the always-on bug-reporting section names the four cases as a reason to record a note, and its module says that a case is cited, that an idea without one is not recorded and that the work goes on; a reader given work in which an instruction of the engine misled it records one note citing that and no report block, and one given work with no such case records none; after a draft is discarded, the same note recorded again by the agent is not taken and the line names the answer, one of the same kind, file and command with another code is taken, the same note as the person's request is taken, and `feedback list` shows the answered matter
- Assumption: the report stays the person's to send, since it is public and made in their name — if wrong: a setting of the feedback channel lets the agent submit without asking
- Rev: 1 — C97
