# The factory's internal plan — `factory-plan/1`

The factory reads the human's plan in whatever form it is written — a roadmap, a list of
milestones, phases with checkboxes, a table, an issue list pasted into markdown. The
`plan-intake` agent converts it into this file, and everything that must be deterministic
in an unattended run (which unit is next, is it ready, what is done) is decided by
`scripts/check-plan.mjs` on this file, never by re-reading the prose.

- **Path:** `<run_dir>/plan.json` (default `docs/factory/plan.json`), committed. It belongs
  to the factory: the human edits their own plan, not this file.
- **Source of truth:** the human's plan (config `plan`). This file is a reading of it, and
  every unit and task cites the lines it came from. When the source changes (its SHA-256
  differs from `source.sha256`), the next run reads it again.
- **Stamped by the script, not the agent:** `source.sha256` and `source.read_at` are written
  by `check-plan.mjs --stamp`, so a stale reading can't pass as fresh.

## Shape

```json
{
  "format": "factory-plan/1",
  "source": { "path": "docs/plan.md", "sha256": "<set by --stamp>", "read_at": "<set by --stamp>" },
  "spec": "docs/spec/README.md",
  "adr_dir": "docs/adr",
  "units": [
    {
      "label": "Phase 1",
      "title": "Checkout",
      "kind": "feature",
      "source": "docs/plan.md:40-78",
      "goal": "A signed-in customer can pay for the cart and sees the order confirmed.",
      "depends_on": ["Phase 0"],
      "done": false,
      "done_by": null,
      "requires": [
        { "kind": "env", "name": "STRIPE_SECRET_KEY", "text": "Stripe test key", "satisfied": false, "source": "docs/plan.md:44" },
        { "kind": "decision", "text": "Refund policy for partial shipments", "satisfied": true, "source": "docs/plan.md:46" }
      ],
      "tasks": [
        { "id": "1.1", "text": "Create an order from the cart", "refs": ["F-03.1", "ADR-0004"], "source": "docs/plan.md:50" },
        { "id": "1.4", "text": "Show an empty-cart message", "refs": [], "source": "factory run phase-0", "added_by": "phase-0" }
      ],
      "scenarios": ["S-02"],
      "checks": ["QC-01"],
      "done_when": [
        { "text": "S-02 reaches its goal", "manual": false },
        { "text": "Payment provider dashboard shows the test charge", "manual": true }
      ],
      "derived": [
        { "field": "kind", "value": "feature", "reason": "the source gives no kind; the unit adds user-facing behaviour" }
      ],
      "open": []
    }
  ],
  "scenarios": [
    {
      "id": "S-02", "title": "Pay for a full cart", "path": "docs/spec/scenarios/S-02-pay.md",
      "persona": "docs/spec/personas/P-01-shopper.md", "priority": "must", "driver": "browser",
      "max_steps": 25
    }
  ],
  "open": []
}
```

## Fields

| Field | Rule |
|---|---|
| `units` | In execution order. At least one. `label` unique (case-insensitive), in the source's own words ("Phase 3", "Milestone: Payments", "Epic 2"). |
| `kind` | `bootstrap` (repository, build, tests, CI, the walking skeleton — at most one, and first), `feature`, or `operations` (deployment, CI/CD, observability, alerts, backups). |
| `source` | Where in the human's plan this came from: `<path>:<line>` or `<path>:<from>-<to>`. A task the factory added says `factory run <run_id>`. |
| `goal` | One to three lines, from the source. |
| `depends_on` | Labels of **earlier** units. |
| `done` / `done_by` | `done: true` with `done_by: "source"` when the source marks the unit finished (a ticked box, "done", ✅, a strike-through, a "Completed" section); `done_by: "<run_id>"` when a factory run finished it (`check-plan.mjs --mark-done`). Anything less clear is not done. |
| `requires` | What only a human can provide before the unit starts: `env` (with `name`: an environment variable, checked for presence, never its value), `account`, `decision`, `other`. `satisfied: true` only when the source marks it as in place. |
| `tasks` | At least one. `id` unique across the plan: the source's own id when it has one, else `<u>.<n>`, where `<u>` is the number in the unit's label ("Phase 3" → 3) or, without one, the unit's position counting from 1. `refs`: spec ids, ADRs and quality checks the task cites. `added_by`: the run that added a follow-up task. |
| `scenarios` | Ids from the top-level `scenarios` list that must reach their goal after this unit. |
| `checks` | Ids of quality checks first measurable after this unit (config `quality_checks` holds their commands). |
| `done_when` | At least one item. `manual: true` for an item only a human can check; the factory reports those and never ticks them. |
| `derived` | Every value the source did not state and intake filled in, with the reason. Allowed, and reported — the human audits them like *decided by agent* calls. |
| `open` | Per unit, and at the top level for the whole plan: `{ "about": "<field or topic>", "question": "<what the human must answer>", "source": "<path:line>" }`. An open item stops that unit (top level: every unit) until the human answers it in their plan. |
| top-level `scenarios` | The scenarios the plan or the spec names: `id`, `title`, `path` (scenario file), `persona` (persona file), `priority` (`must` = a broken one blocks the merge, `should`), `driver` (`browser` or `http`), `max_steps` (default 25). |

## Derived or open

Intake fills in what has one reasonable reading and asks about what doesn't:

| The source doesn't say… | Intake |
|---|---|
| the unit's kind | derives it |
| dependencies | derives "every earlier unit" |
| a done condition | derives "every task is implemented and the gate passes", plus the unit's scenarios |
| task ids | assigns them |
| what the units are at all | **open** (top level) |
| what a unit should build, or two parts of the plan disagree | **open** |
| whether something only a human can provide is in place | `requires` item, `satisfied: false` |
| which unit a scenario belongs to | leaves it out of every unit, and says so in `derived` of the first unit |

Never invent scope: a task, requirement or goal that isn't in the source is not in this file,
except follow-ups the replanner adds (`added_by`).
