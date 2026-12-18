---
description: Read the implementation plan — in whatever form it is written — into the factory's internal plan, and show how it was read — units, tasks, what is done, what only a human can provide, what the factory filled in and what it needs you to answer. Every run does this on its own when the plan changes; run it to check the reading first.
argument-hint: "[path of the plan; empty = config plan]"
---

Arguments: `$ARGUMENTS`

Interactive: you may ask the user. Nothing is built.

1. **Where.** If `.claude/factory-run.json` has `status: running`, stop: a run is active, and it
   reads the plan itself. The plan is the argument, else config `plan` (`.claude/factory.md`),
   else ask. `run_dir` is config `run_dir`, else `docs/factory`. Let `CHECK` be
   `node <absolute path of the dark-factory:orchestrator skill dir>/scripts/check-plan.mjs` and
   `PLAN` be `<run_dir>/plan.json`.
2. **Read.** Spawn `dark-factory:plan-intake` with `config` (the path, or `none`), `source`,
   `format` (absolute path of `templates/factory-plan.md` in the orchestrator skill's directory),
   `previous: PLAN` (or `none`), `out: <absolute PLAN>` and
   `check: CHECK --plan <absolute PLAN> --validate --json`. Model: config `models.plan-intake`, else opus.
3. **Stamp.** `CHECK --plan PLAN --stamp --source <source> --validate`. Errors left → show them;
   the reading is unusable until the plan (or a second reading) fixes them.
4. **Readiness.** `CHECK --plan PLAN --source <source> --json`.
5. **Show** in at most 30 lines:
   - a table: unit, kind, done (and by whom), tasks, unsatisfied requirements, open questions;
   - the next unit and its blockers, each marked **you** (answer it in your plan) or **setup**;
   - every value the reading derived (unit, field, value, reason) — these are the factory's
     guesses about your plan, so ask the user to correct any that is wrong **in their plan**;
   - scenarios not attached to any unit;
   - when there was an earlier reading, what changed.
6. Offer to commit `PLAN` (`chore(factory): read plan`) on the current branch: a run starts only
   on a clean tree, and a committed, current reading is not read again. Don't commit unasked.
   If the user changes their plan now, run this again.
