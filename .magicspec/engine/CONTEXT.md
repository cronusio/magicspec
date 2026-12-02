# Project Context

**Generated:** 2026-12-02

## Active Technologies

- Node.js

## Core Project Structure

```plaintext
.
├── .agents/
│   ├── rules/
│   ├── skills/
│   └── workflows/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
├── .magicspec/
│   ├── .version
│   ├── CONTEXT.md
│   ├── INDEX.md
│   ├── RULES.md
│   ├── engine/
│   └── workspace.json
├── AGENTS.md
├── CHANGELOG.md
├── CONTRIBUTING.md
├── README.md
├── docs/
│   ├── README.md
│   ├── analyze.md
│   ├── checksums.md
│   ├── conception.md
│   ├── context-economy.md
│   ├── dev-test.md
│   ├── development.md
│   ├── distribution.md
│   ├── document-set.md
│   ├── fix.md
│   ├── goal.md
│   ├── graph.md
│   ├── init.md
│   ├── migration.md
│   ├── plan.md
│   ├── repository-settings.md
│   ├── resume.md
│   ├── retrospective.md
│   ├── rule.md
│   ├── run.md
│   ├── simulate.md
│   ├── spec.md
│   ├── status.md
│   ├── sync.md
│   └── task.md
├── package.json
├── scripts/
│   ├── archive-composition.js
│   ├── benchmark.js
│   ├── check-security-policy.js
│   ├── cli-guard.js
│   ├── engine-path.js
│   ├── executor.js
│   ├── generate-checksums.js
│   ├── init/
│   ├── mutation-check.js
│   ├── release.js
│   ├── skill-frontmatter.js
│   ├── sync-docs.js
│   ├── sync-engine-snapshot.js
│   ├── sync-manifests.js
│   ├── sync.js
│   ├── templates/
│   ├── token-audit.js
│   └── validate-hardlinks.js
├── skills/
│   ├── magicspec/
│   └── magicspec-dev/
└── tests/
    ├── engine/
    ├── engine.js
    ├── suite/
    └── suite.md
```

## Recent Changes

### Phase 3 — 2026-04-23

- Created `.magic/roles/` directory with 13 role cards: orchestrator, planner, coder, code-reviewer, code-simplifier, code-skeptic, test-engineer, debugger, docs-specialist, spec-critic, project-auditor, constitutional-reviewer, retrospective-analyst
- Created `.magic/templates/role.md` authoring template with YAML frontmatter schema
- Amended `.magic/run.md`: rewrote Execution Setup table (Manager→Orchestrator, Developer→Track Owner Context), added gates 3.3/3.4/3.6, `@role:coder`, `@role:code-reviewer`, `@role:code-simplifier`, `@role:code-skeptic`, `@role:debugger`, `@role:docs-specialist`, `@role:test-engineer`, updated Run Completion Checklist; fixed "Developer track / Manager role" → "Track Owner / @role:orchestrator"
- Amended `.magic/task.md`: "Planning Skeptic persona" → `@role:planner`; updated Task Completion Checklist
- Amended `.magic/spec.md`: "Project Critic persona" → `@role:spec-critic`; updated Task Completion Checklist
- Amended `.magic/analyze.md`: "Auditor persona" → `@role:project-auditor`; updated Pre-Advisory Audit heading and both checklist lines
- Amended `.magic/rule.md`: "Constitutional Reviewer persona" → `@role:constitutional-reviewer`; updated section header and Post-Write checklist
- Amended `.magic/retrospective.md`: "Independent Analyst persona" → `@role:retrospective-analyst`; updated section header and Retro Checklist
- Rewrote `.magic/templates/rules.md` §C24 as role-registry pointer-table; bumped template to v1.3.0
- Extended `.magic/scripts/check-prerequisites.js` with `role_registry_integrity` block (ROLE_MISSING/ROLE_HANDOFF_DANGLING HALT; ROLE_DORMANT/ROLE_TRIGGER_UNRESOLVED WARN)
- Extended `.magic/scripts/update-engine-meta.js` with role-card history collapsing (`roles/*` → `roles` category)
- Engine version bumped: 1.5.182 → 1.5.183; all 13 role cards registered in `.checksums`
- `check-prerequisites` validation: `role_registry.total=13`, `missing=[]`, `dangling_handoffs=[]` ✓
