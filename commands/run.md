---
description: Start (or resume) an autonomous factory run on one unit of the implementation plan — no approvals until the result is merged into the integration branch. With --all or --until, continue unit after unit.
argument-hint: "[unit, e.g. \"Phase 15\"; empty = next unfinished unit] [--all | --until \"<unit>\"]"
---

Invoke the Skill `dark-factory:orchestrator` and follow it exactly.

Arguments: `$ARGUMENTS`

- A unit name (without `--`) is the unit to run; none means the next unfinished unit of the plan.
- `--all` → project mode until the end of the plan; `--until "<unit>"` → project mode up to and
  including that unit. Set `project` in the run state (orchestrator "Run state", "Project mode")
  with `max_units` from config `project.max_units`.
- If the next unit is `kind: bootstrap` (in the internal plan) and the repository has no build yet, tell the user to run
  `/dark-factory:bootstrap` instead, unless the config's commands are already set.

If `.claude/factory-run.json` has `status: running` for a different unit, do not start a
new run: tell the user which run is active and that `/dark-factory:resume` continues it
and `/dark-factory:halt` stops it.

After preflight passes, work without asking the user anything until the run (in project mode:
the project run) is `done`, stopped or `halted`.
