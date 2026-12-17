# Factory run report — {unit}

- **Run:** {run_id} · started {started} · finished {finished}
- **Outcome:** merged into `{integration_branch}` at {merge_sha} | halted: {reason}
- **Branch:** `{phase_branch}` · base {base_commit}

## Audit first

The 3–5 things a human should check first, most important first. Judge-decided
questions, ADRs written, parked tickets and open manual checks come before everything else.

## Tickets

| Ticket | Title | Status | Commit | Fix rounds | Notes |
|---|---|---|---|---|---|

## Decisions

| Id | Question | Method | Class | Decision (one line) | Dissent / risk to watch |
|---|---|---|---|---|---|

Method counts: unanimous N · majority N · debate N · judge N. Blockers: N.

## Decision outcomes

What happened to each decision after it was made — the first place to look when tuning the panel.

| Decision | Method | Vote changes | Models (panel / judge) | Tickets applying it (status, fix rounds) | Findings / rulings citing it |
|---|---|---|---|---|---|

## Panel statistics

Decisions per method · round-2 debates N · vote changes N (toward the final decision N,
away N) · ballots discounted for false evidence N (by lens and model) · disputed findings:
valid N, invalid N, defer N.

## Acceptance

Simulated users against the running system (from `acceptance/SUMMARY.md`; "not run" when
simulation is off or the unit lists no scenarios).

| Scenario | Persona | Priority | Outcome | Repair rounds | Transcript |
|---|---|---|---|---|---|

Findings for the human (STUCK, broken `should` scenarios, unstable runs) — one line each,
with the transcript path. These were not fixed.

## Quality checks

| Check | Blocking | Result | Summary |
|---|---|---|---|

## ADRs written

## Deferred findings

Minor and low-confidence review findings that were not fixed (minimal implementation),
grouped by ticket, with location.

## Manual checks still open

Completion-checklist items that need a human (for example "check the traces in Langfuse"),
and every `(manual)` item of the unit's "Done when".

## Statistics

Tickets done/parked, total fix rounds, disputed findings and judge verdicts, decisions per method.
Agent calls per role and model (from the hook state), forced continuations.
