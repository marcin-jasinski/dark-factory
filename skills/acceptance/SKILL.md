---
name: acceptance
description: The dark factory's acceptance stage — simulated users (the spec's personas) play the spec's use-case scenarios against the running system at the close of a unit, before the merge. A broken must-scenario is reproduced as a deterministic end-to-end test, fixed and re-checked through the normal quality gate; usability findings and should-scenario failures are reported for a human, never auto-fixed. Returns PASS, FINDINGS or FAIL. Use from the dark-factory orchestrator (Stage 5) or /dark-factory:simulate.
---

# Acceptance by simulated users

Tests prove what the tickets said. This stage checks what the spec's users need: a
persona who knows nothing about the code tries to get something done with the running
system. It finds what per-ticket tests miss — wiring between tickets, dead ends, error
pages, another user's data on screen.

Two rules make it safe to run unattended:

- **Simulation finds; tests prove.** A simulated user is not deterministic, so it never
  blocks a merge on its own. A broken `must` scenario blocks only once a tester has
  turned it into an automated end-to-end test that fails — and that test then stays in
  the gate for good.
- **Usability is a human call.** `STUCK` means a persona couldn't find its way. That is a
  finding for the human, not a fix for an agent: a model's sense that a screen is
  confusing does not get to redesign it.

Inputs: config, run directory, the unit label, the internal plan (`<config.run_dir>/plan.json`). Do nothing and return `PASS
(skipped)` when config `simulation.enabled` is false or no scenario is selected.

Paths: `<run>/acceptance/` (committed): `S-NN.r<k>.md` transcripts, `A-SNN.md` acceptance
tickets, `SUMMARY.md`. Scratch: `<run>/.tmp/acceptance/<S-NN>.r<k>/` (screenshots, scripts).

## 1. Select scenarios

Run `node <this skill's base directory>/../orchestrator/scripts/check-plan.mjs --plan <internal plan> --unit "<unit>" --json`
and take `target_unit.scenarios`. Add regression scenarios from earlier units that are done
(`units[].done`, their ids in `units[].scenarios`, details in the top-level `scenarios`), per
`simulation.regression`: `must` (default) → their `must` scenarios, `all` → all, `none` → none.
Each scenario comes with `path`, `persona`, `priority`, `driver` and `max_steps` — use those;
don't parse the scenario files yourself.

## 2. Start the system

Run `simulation.seed`, then `simulation.start` (in the background, output to
`.tmp/acceptance/app.log`), then poll `simulation.ready_url` until it answers or
`simulation.ready_timeout_s` passes. Not ready → that is a failure of the unit, not of a
scenario: return `FAIL app did not start: <first error line of the log>`. Always run
`simulation.stop` before returning, on every path.

## 3. Play

For each scenario — `simulation.parallel` at a time (default 1: they share one system and
its data) — `simulation.runs_per_scenario` times, spawn `simulator` with: `persona`,
`scenario`, `base_url`, `driver`, `max_steps`, `transcript: <run>/acceptance/S-NN.r<k>.md`,
`work_dir: <run>/.tmp/acceptance/S-NN.r<k>/`, and for `driver: http` the spec's interfaces
section as `interfaces`. Give it nothing else — no ticket, no code path, no spec sections
beyond that. Model: config `models.simulator`.

A scenario's outcome is its worst run. Mixed outcomes across runs → mark it `unstable`.
Append a journal line per scenario: `<time> acceptance S-NN <outcome> <priority>`.

## 4. Act on outcomes

| Outcome | Priority | Action |
|---|---|---|
| REACHED | any | Record. |
| BROKE | must | Repair loop (below). |
| BROKE | should | Finding for the human. |
| STUCK | any | Finding for the human. |
| unstable | any | Finding for the human, with all transcripts. |

**Repair loop** for a broken `must` scenario, at most `limits.max_fix_rounds` rounds:

1. Write an acceptance ticket `<run>/acceptance/A-SNN.md` in the ticket format: goal = the
   scenario's success; acceptance criteria = its success items plus each outcome it forbids
   as a negative criterion; test plan = "end-to-end test in
   `simulation.e2e_dir` that reproduces the transcript's Reproduction section"; context =
   the transcript path; `decisions:` none; `status: in_progress`.
2. Spawn `tester` in mode `repro` with the ticket and the transcript. It writes the
   end-to-end test and runs it.
   - `REPRODUCED` (the new test fails) → go on.
   - `NOT_REPRODUCED` (the test passes) → re-run the simulator once. `BROKE` again → mark the
     scenario `unstable` (a finding for the human, with both transcripts); otherwise
     record it as a one-off. Either way, keep the passing test only if the tester says it
     covers the scenario's success; then leave the loop.
3. Run the quality gate (Skill `dark-factory:quality-gate`) on the acceptance ticket. Its
   tester finds the new test failing; the fixer fixes the production code (never the new
   test, unless it contradicts the scenario); the test guard and reviewers apply as for
   any ticket.
4. On `PASS`: commit the test and the fix as `fix(<scope>): acceptance <S-NN> <scenario title>`
   (a checkpoint). Restart the system (`stop`, `seed`, `start`, ready) and play the scenario
   once more. `REACHED` → done. Otherwise next round.
5. On `PARK`, or still broken after the last round → park the change (orchestrator Stage 4
   "Park") and return `FAIL acceptance: <S-NN> still broken`.

## 5. Record and return

Write `<run>/acceptance/SUMMARY.md`: a table of scenario, persona, priority, outcome, runs,
rounds, transcript, and the findings for the human, each with the transcript's Finding
section in one or two lines. Tracker sync action `acceptance`.

Return one line:
- `PASS` — every selected `must` scenario reached its goal (after repairs) and there are no findings;
- `FINDINGS <n>` — the same, plus n findings for the human (do not block the merge);
- `FAIL <reason>` — the app did not start, or a `must` scenario is still broken.

## Cost discipline

One simulator is 1 agent call per run of a scenario; a repair adds a tester, the quality
gate and a re-run. Keep `runs_per_scenario: 1` unless instability is the question. Do not
read transcripts yourself beyond their front matter; the simulator's return line and the
`Finding` section are enough to write the summary.
