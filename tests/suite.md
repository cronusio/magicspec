# Workflow Test Suite

**Version:** 1.9.133
**Purpose:** Regression testing for Magic SDD engine workflows.
**Trigger:** `/magicspec-dev:test test`

## How to Run

The agent reads this index and the area files it lists, simulates each test scenario against the target workflow's logic, and reports PASS/FAIL for each expected outcome. `/magicspec-dev:test test` runs every area; `/magicspec-dev:test {area}` runs one area and reads only this index, that area's file and the shipped text its cases cite. No real files are created — all state is synthetic.

### Pass Criteria

A test **passes** if the workflow logic (as written in `skills/magicspec/workflows/*.md`) would produce the expected outcome given the synthetic state. A test **fails** if:

- A required guard is missing or would not trigger.
- The workflow would produce an incorrect or undefined result.
- An edge case is silently ignored instead of flagged.

### Report Format

After all tests, present a summary table:

```
Workflow Test Suite — {date}

| ID | Workflow | Scenario | Result |
| --- | --- | --- | --- |
| T01 | init | Fresh cold start | ✅ PASS |
| T02 | init | Partial corruption | ❌ FAIL |
...

Total: {N} passed, {M} failed out of {T}
```

If any test fails, document the failure reason; the workflow adjudicates the failure and fixes it in the same run (`test.md` §5).

## Areas

The cases are kept in one file per area, by the workflow or module each case targets (its `Workflow` field). A case keeps its `T{N}` for good: no case is renumbered or moved to another identifier, and each identifier appears in exactly one file. A new case takes the identifier after `Last`, goes into the file of its area and is listed here in the same change.

| Area | File | Cases | Identifiers | Size |
| --- | --- | --- | --- | --- |
| analyze | [suite/analyze.md](suite/analyze.md) | 29 | T38, T46, T59, T65, T90–T91, T96–T102, T110, T113, T115, T118–T119, T121, T145, T181, T196, T364, T412, T419, T432, T478, T499, T502 | 25 KB |
| context | [suite/context.md](suite/context.md) | 9 | T215, T234, T254, T278–T280, T421, T440, T465 | 12 KB |
| docs | [suite/docs.md](suite/docs.md) | 4 | T397–T399, T451 | 8 KB |
| engine-text | [suite/engine-text.md](suite/engine-text.md) | 26 | T134, T184, T253, T260–T262, T271–T272, T281, T288, T310–T311, T313, T336, T343–T344, T353, T356, T372, T420, T435, T458, T481, T492, T497–T498 | 36 KB |
| fix | [suite/fix.md](suite/fix.md) | 17 | T300–T308, T354, T366, T407–T408, T426, T439, T446, T501 | 20 KB |
| goal | [suite/goal.md](suite/goal.md) | 6 | T331, T365, T370–T371, T375, T410 | 9 KB |
| guard | [suite/guard.md](suite/guard.md) | 2 | T394–T395 | 3 KB |
| help | [suite/help.md](suite/help.md) | 6 | T269–T270, T275, T289, T316, T415 | 8 KB |
| init | [suite/init.md](suite/init.md) | 5 | T30, T45, T77, T138, T235 | 6 KB |
| measure | [suite/measure.md](suite/measure.md) | 6 | T382–T386, T428 | 8 KB |
| plan | [suite/plan.md](suite/plan.md) | 8 | T66, T69, T149, T323, T328, T477, T480, T503 | 7 KB |
| resume | [suite/resume.md](suite/resume.md) | 2 | T411, T442 | 3 KB |
| review | [suite/review.md](suite/review.md) | 8 | T376–T381, T427, T445 | 10 KB |
| rule | [suite/rule.md](suite/rule.md) | 5 | T227–T228, T448–T449, T490 | 6 KB |
| run | [suite/run.md](suite/run.md) | 30 | T42, T56, T233, T299, T324, T327, T406, T425, T434, T437, T441, T443, T447, T450, T456, T462–T463, T468, T470–T471, T474–T476, T479, T482, T489, T494, T504–T506 | 35 KB |
| scripts | [suite/scripts.md](suite/scripts.md) | 19 | T80, T282, T290, T312, T314, T338–T341, T345–T351, T355, T418, T424 | 19 KB |
| ship | [suite/ship.md](suite/ship.md) | 9 | T387–T393, T422, T496 | 13 KB |
| simulate | [suite/simulate.md](suite/simulate.md) | 12 | T317–T322, T409, T416–T417, T431, T433, T495 | 14 KB |
| spec-intake | [suite/spec-intake.md](suite/spec-intake.md) | 14 | T211–T212, T255, T273, T298, T337, T401, T457, T484–T488, T500 | 21 KB |
| spec | [suite/spec.md](suite/spec.md) | 24 | T04, T111, T237, T293–T294, T325, T402–T403, T430, T444, T452–T455, T459–T461, T464, T466–T467, T469, T473, T483, T491 | 27 KB |
| task | [suite/task.md](suite/task.md) | 9 | T152, T296–T297, T326, T429, T436, T438, T472, T493 | 9 KB |
| test | [suite/test.md](suite/test.md) | 23 | T15, T35, T40, T63, T73, T122–T124, T129–T130, T132–T133, T157, T186–T188, T252, T263, T315, T352, T357–T358, T423 | 22 KB |

`spec-intake` holds the cases of the idea-intake gate (Step 0.5) of the `spec` workflow; `scripts` the cases whose target is a script; `engine-text` the cases whose target is the constitution, a role card, a template, a reference, or the status and sync workflows.

**Test Suite Finalized** - v1.9.133 (Last: T506)
