---
description: Play spec scenarios with simulated users against a running system, outside a factory run — reports what they reached, where they got stuck and what broke. Fixes nothing.
argument-hint: "[scenario ids, e.g. S-01 S-04; empty = all must scenarios] [--url <base url>]"
---

Arguments: `$ARGUMENTS`

1. Read `.claude/factory.md` → `simulation`, and the scenarios list of the internal plan:
   `node "${CLAUDE_PLUGIN_ROOT}/skills/orchestrator/scripts/check-plan.mjs" --plan <run_dir>/plan.json --validate --json`
   → `scenarios` (path, persona, priority, driver, max_steps). No internal plan → run
   `/dark-factory:read-plan` first.
2. Select the scenarios: the ids given, else every scenario with `priority: must`.
3. The system: with `--url`, use that base URL and start nothing (it is already running —
   for example a staging environment; never point this at production without the user saying so
   in the arguments). Without it, run `simulation.seed` and `simulation.start`, wait for
   `simulation.ready_url`, and run `simulation.stop` at the end on every path.
4. For each scenario, spawn the `dark-factory:simulator` agent exactly as the
   `dark-factory:acceptance` skill's step 3 says, with transcripts in
   `<run_dir>/adhoc/acceptance/<date>/` and scratch files in its `.tmp/`.
5. Do not run the repair loop and do not change code. Write `SUMMARY.md` there (the acceptance
   skill's table) and show it: per scenario the outcome and one line, then the findings, with
   transcript paths. Offer to commit the transcripts; do not commit unasked.
