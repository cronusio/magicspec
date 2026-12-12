---
description: "Triages and repairs reported defects: reproduces each, classifies it by a closed rule, repairs it with a regression check left behind; not for a revert (ship revert)"
argument-hint: "a defect · pr {number} · ci · a review finding · --scope {path}"
disable-model-invocation: true
---

# /magicspec:fix

Run this plugin's `magicspec` skill (`magicspec:magicspec` in Claude Code) with the arguments `fix $ARGUMENTS`. Its router names the command, meets its argument contract and reads `workflows/fix.md`; this entry routes nothing itself.

<!-- Generated from the command table of SKILL.md. Do not edit: a change to the table regenerates it. -->
