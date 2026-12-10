# templates — The forms of a workspace's artifacts

Depends on: —

## Purpose

Every artifact a workflow or a subcommand creates is written from a form in the engine folder, so two projects on the same engine hold artifacts of the same shape. The forms cover the 3.x layout and the document set.

## Requirements

### templates.1 — The forms beside the document set

The engine ships, beside the forms of the document set, one form each for the registry of workspaces, the changelog, a retrospective, a scenario file, a role card and a design system; a form's placeholders are replaced when it is instantiated. It ships no form of the 3.x layout — no registry of specifications, constitution, plan, task ledger, phase workbook or live memory of that layout.

- Accept: initializing a fresh project produces the registry of workspaces from its form with no placeholder left and instantiates no form of the global registry, the constitution or a workspace registry; the engine folder holds no form of a registry of specifications, a phase workbook or a task ledger
- Rev: 3 — C27
- Was (rev 2): The engine ships one form each for the registry of workspaces, the global and the workspace registry of specifications, the constitution, a specification, a short specification, the plan, the task ledger, a phase workbook, the live memory, the changelog, a retrospective, a scenario file, a role card and a design system; a form's placeholders are replaced when it is instantiated. The forms of the 3.x layout serve the workspaces still on it; a new project and a new workspace are given none of them. Accept: initializing a fresh project produces the registry of workspaces from its form with no placeholder left and instantiates no form of the global registry, the constitution or a workspace registry

### templates.2 — The thirteen forms of the document set

The engine ships the forms of the document set — product, neutral rules, component specification, stack profile, stack rules, libraries, binding, plan, tasks, live state, map, decisions and changes — each stating its own writing rules as comments that a written document does not keep.

- Accept: the template folder of the document set holds those thirteen forms, and a document written from each passes the checker with no comment left in a neutral document

### templates.3 — The neutral writing table

Beside the forms the engine ships the table that turns a stack's concept into the need it serves, and the cross-stack review procedure that applies it before the neutral layer is first used.

- Accept: the neutral writing guide lists each stack concept with its neutral replacement and states that the review ends when a reading lists no leak the earlier readings listed, or leaves an open line after three rewrites

### templates.4 — The registry of workspaces declares its settings

The form of the registry of workspaces carries the default workspace and the workspaces with their scopes and formats, and no setting; the settings a person may change have their own form, the settings file of kernel.11, which carries every setting with its default and no setting that nothing reads.

- Accept: the form of the registry holds no setting, and every key of the settings form has a subcommand or a rule of the constitution that reads it
- Rev: 2 — C28
- Was (rev 1): The form of the registry of workspaces carries the default workspace, the workspaces with their scopes, and the settings a subcommand reads — finalization, its version and changelog paths — and no setting that no subcommand reads. Accept: every key of the form outside the registry of workspaces has a subcommand that reads it

### templates.5 — The form of the state folder's readme

Beside the forms of the two layouts the engine ships the form of the readme that bootstrap.8 describes: it carries the readme marker once and one placeholder, the address of the engine's repository, and nothing that a project fills in.

- Accept: filling the form's one placeholder leaves no placeholder, and the marker occurs in the result exactly once
- Rev: 1 — C10
