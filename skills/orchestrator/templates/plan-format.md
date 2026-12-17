# Plan format — `dark-factory-plan/1`

The shape of the implementation plan that `write-plan` produces and the dark-factory
plugin executes, one unit per factory run. A copy of this file ships with dark-factory
(`skills/orchestrator/templates/plan-format.md`), and dark-factory's
`check-plan.mjs` validates a plan against it. The two copies must stay identical —
bump the version in both when the shape changes.

Default path: `docs/plan.md` (the factory config's `plan:` names the real one).

```markdown
---
format: dark-factory-plan/1
spec: docs/spec/README.md        # dark-factory-spec/1
brief: docs/design/brief.md
adr_dir: docs/adr
unit_kind: phase                 # phase | milestone | epic — the word used in unit headings
---
# <System> — implementation plan

## [ ] Phase 0 — Walking skeleton
**Kind:** bootstrap
**Depends on:** —
**Goal:** <1–3 lines: what works end to end when this unit is done>

### Requires
- [ ] env: DATABASE_URL — <what it is for; the human provides it>
- [ ] account: <service> — <what for>
- [ ] decision: <a question only the human can answer>

### Tasks
- [ ] 0.1 <task> — spec: F-01.1; adr: ADR-0002
- [ ] 0.2 <task>

### Scenarios
- S-01 (must)

### Checks
- QC-01

### Done when
- [ ] <observable completion item; "all quality gates pass" is implied>
- [ ] <item that needs a human> (manual)

## [ ] Phase 1 — <title>
...
```

## Rules

- **Unit heading:** `## [ ] <Unit kind> <N> — <title>`; `[x]` when done. `N` is an
  integer, unique, ascending in file order. Units run in file order unless
  `Depends on` says otherwise; dependencies point only to earlier units.
- **Kind:** `bootstrap` (repository, build, tests, CI, conventions, the walking
  skeleton — at most one, and first), `feature`, or `operations` (deployment, CI/CD,
  observability, alerts and tripwires, backups).
- **Requires:** human-only prerequisites. dark-factory will not start a unit while one
  of its `Requires` items is unticked; the human ticks it when it is in place.
  `env:` items are also checked for presence (name only) in the run's environment.
  Never write a secret value here.
- **Tasks:** `- [ ] <N>.<M> <text>`, ids unique, `<N>` = the unit number. Each task
  is one coherent change; references (`spec: F-03.2`, `adr: ADR-0004`, `QC-02`) are
  comma- or semicolon-separated after an em dash.
- **Scenarios:** ids of spec scenarios that must pass after this unit, with priority.
  The scenario file's `unit:` names the same unit.
- **Checks:** ids of spec quality checks first measurable after this unit.
- **Done when:** at least one item. Items ending in `(manual)` are left for a human;
  the factory reports them and never ticks them.
- Anything else under a unit (notes, links) is allowed and ignored by the checker.
