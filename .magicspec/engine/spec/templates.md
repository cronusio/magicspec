# templates — The forms of a workspace's artifacts

Depends on: —

## Purpose

Every artifact a workflow or a subcommand creates is written from a form in the engine folder, so two projects on the same engine hold artifacts of the same shape.

## Requirements

### templates.1 — The forms beside the document set

The engine ships, beside the forms of the document set, one form each for the registry of workspaces, the changelog, a retrospective, a scenario file, a role card and a design system; a form's placeholders are replaced when it is instantiated. The form of a scenario cites what the scenario verifies by address and names the milestone that writes or last updates it, since the step after a milestone is found by that line. It ships no form that no subcommand or workflow instantiates.

- Accept: initializing a fresh project produces the registry of workspaces from its form with no placeholder left and every file of the template folder is named by a subcommand, a workflow or a rule; a scenario written from its form is among those the finalization suggests to run after its milestone
- Rev: 5 — C133

### templates.2 — The thirteen forms of the document set

The engine ships the forms of the document set — product, neutral rules, component specification, stack profile, stack rules, libraries, binding, plan, tasks, live state, map, decisions and changes — each stating its own writing rules as comments that a written document does not keep.

- Accept: the template folder of the document set holds those thirteen forms, and a document written from each passes the checker with no comment left in a neutral document

### templates.3 — The neutral writing table

Beside the forms the engine ships the table that turns a stack's concept into the need it serves, and the cross-stack review procedure that applies it before the neutral layer is first used.

- Accept: the neutral writing guide lists each stack concept with its neutral replacement and states that the review ends when a reading lists no leak the earlier readings listed, or leaves an open line after three rewrites

### templates.4 — The registry of workspaces declares its settings

The form of the registry of workspaces carries the default workspace and the workspaces with their descriptions and scopes, and no setting; the settings a person may change have their own form, the settings file of kernel.11, which carries every setting with its default and no setting that nothing reads.

- Accept: the form of the registry holds no setting, and every key of the settings form has a subcommand or a rule of the constitution that reads it
- Rev: 3 — C32

### templates.5 — The form of the state folder's readme

Beside the forms of the two layouts the engine ships the form of the readme that bootstrap.8 describes: it carries the readme marker once and one placeholder, the address of the engine's repository, and nothing that a project fills in.

- Accept: filling the form's one placeholder leaves no placeholder, and the marker occurs in the result exactly once
- Rev: 1 — C10
