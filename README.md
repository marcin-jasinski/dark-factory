# dark-factory

A Claude Code plugin that turns an **agreed implementation plan** into merged code with
no human approvals after the plan. You say `/dark-factory:run`; it plans the unit,
settles open questions by agent vote, writes tickets, then implements, tests, reviews
and fixes each ticket, updates the docs, and merges into your integration branch.

Before it merges, simulated users — the spec's personas — try the spec's scenarios on the
running system; a broken must-scenario becomes a failing end-to-end test and gets fixed.
For a new project, `/dark-factory:bootstrap` builds the walking skeleton first, and
`/dark-factory:run --all` goes on unit after unit, replanning between them.

You audit afterwards: every decision, vote, finding and simulated session is a file in the
repository.

## Where the plan comes from

From you, in whatever form you keep it: phases with checkboxes, a roadmap of milestones, a
table, a list of epics. The factory doesn't need a format. Before a run, the `plan-intake`
agent reads your plan into the factory's own internal plan (`docs/factory/plan.json`), where
every unit and task cites the lines it came from. What your plan doesn't say, it fills in only
when there is one reasonable reading — and lists every such guess — or turns into a question
you answer in your plan. From then on, which unit is next, whether it's ready, and what's done
are decided by a script on that file, the same way every time, not by re-reading prose. When
you edit your plan, the next run reads it again. `/dark-factory:read-plan` shows you the
reading before anything runs.

One way to get to a plan, with the engineer doing the thinking, is the
[pragmatic-skills](https://github.com/marcin-jasinski/pragmatic-skills) plugin:

```
idea → design-kickoff → socratic-design → write-spec → simulate-users → write-plan → premortem
       brief             ADRs              spec, personas,  spec walkthrough   plan (units)
                                           scenarios, QCs
     → /dark-factory:bootstrap → /dark-factory:ready → /dark-factory:run --all → defend-architecture
       walking skeleton           readiness            unit after unit           own what agents decided
```

It isn't required, and nothing is shared between the two but what you write. Whatever you
settled before the run — ADRs, spec, plan — the planner cites as `answered`; only what was
left open reaches the decision panel.

## Pipeline

```
/dark-factory:run "Phase 15"            (--all: unit after unit; /dark-factory:bootstrap: the skeleton unit)
  preflight      clean tree; read the plan again if it changed (plan-intake → plan.json);
                 readiness (check-plan script: human prerequisites, open questions, dependencies);
                 phase branch from develop, baseline gate (records pre-existing failures)
  replan         project mode only: replanner carries the last run's leftovers into this unit, or stops
  plan           planner → scope.md, questions/Q*.md (answered | open | blocker), breakdown.md
  decide         per open question: 3 solvers in parallel (pragmatist / architect / skeptic)
                 → judge tallies → debate round on a split → judge decides → decisions/D*.md (+ ADR)
  tickets        ticket-writer → tickets/*.md (self-contained, ACs, test plan, depends_on)
  build          per ticket:
                   implementer (tests + code, fast checks; escalates load-bearing questions to the panel)
                   quality gate: tester → reviewers ×3 lenses ‖ test guard (script) → triage (script)
                                 → fixer → judge on disputes; later rounds re-review only the fix
                   ≤ 3 rounds → commit on phase branch | park the ticket (stash or parked branch)
  close          holistic review
                 → acceptance: start the app; simulated users play the unit's scenarios (+ earlier musts);
                   broken must → tester writes a failing e2e test → quality gate → fixed → replayed
                 → quality checks (the spec's QC commands: load, latency, …)
                 → scribe updates plan/roadmap/index → merge develop into the phase branch
                 → full gate there → release rehearsal on staging (optional, never production)
                 → merge --no-ff into develop (same tree, no re-gate) → push
  next           project mode: stop on a pause condition (blocker, parked ticket, judge-made ADR,
                 acceptance findings, operations unit, unready unit), else start the next unit
```

Everything is mirrored to GitHub Issues (one tracking issue per run, one issue per
ticket, decisions as comments). The Markdown files stay the source of truth.

## Parts

| Kind | Name | Job |
|---|---|---|
| command | `/dark-factory:init` | Write `.claude/factory.md` from the repo's own docs and build files |
| command | `/dark-factory:bootstrap [note]` | New project: prepare repo and config, then run the plan's bootstrap unit (walking skeleton, tooling, conventions docs) |
| command | `/dark-factory:read-plan [path]` | Read the plan (any form) into the internal plan and show the reading: units, what's done, guesses, questions for you |
| command | `/dark-factory:ready [unit] [--gate]` | Read-only readiness check: config, plan format, human prerequisites, scenarios, git, tools, permissions |
| command | `/dark-factory:simulate [S-NN…] [--url]` | Play scenarios with simulated users against a running system, outside a run; fixes nothing |
| command | `/dark-factory:run [unit] [--all \| --until <unit>]` | Start or resume a run; with `--all`/`--until`, unit after unit |
| command | `/dark-factory:resume [note]` | Continue a running or halted run; a note can answer a blocker |
| command | `/dark-factory:status` | Read-only run state |
| command | `/dark-factory:halt [reason]` | Stop cleanly, park the current ticket |
| command | `/dark-factory:decide <question>` | Use the panel on one question, outside a run |
| skill | `orchestrator` | The pipeline and the run state machine |
| skill | `consensus` | Panel → tally → debate → judge → decision record |
| skill | `quality-gate` | Test / review / triage / fix loop per ticket |
| skill | `acceptance` | Simulated users on the running system; reproduce → fix → replay for broken must-scenarios |
| skill | `tracker-sync` | One-way mirror to GitHub Issues |
| agent | `planner` (opus) | Scope, open questions, draft breakdown |
| agent | `solver` (opus / sonnet by impact) | One panel ballot through one lens |
| agent | `judge` (opus) | Binding decisions; rules on disputed findings |
| agent | `ticket-writer` (opus) | Self-contained tickets |
| agent | `implementer` (inherit) | One ticket, tests first, never commits |
| agent | `tester` (sonnet) | Independent AC → test check, full gate |
| agent | `reviewer` (opus; standards: sonnet) | One lens: correctness / standards / spec-security / holistic |
| agent | `fixer` (inherit) | Smallest fix, or dispute with evidence |
| agent | `scribe` (sonnet) | Docs and `REPORT.md` |
| agent | `bootstrapper` (inherit) | The walking skeleton: build, test levels, lint, CI, start/seed scripts, conventions docs, the config's commands |
| agent | `simulator` (sonnet) | One persona, one scenario, the running system (Playwright or HTTP); never reads the code |
| agent | `plan-intake` (opus) | Reads your plan, in any form, into the internal plan; derives only the obvious, asks about the rest |
| agent | `replanner` (opus) | Between units: appends follow-up tasks to the next unit, or says the plan needs a human |
| script | `orchestrator/scripts/check-plan.mjs` | Validates the internal plan, a unit's readiness, and whether your plan changed since it was read |
| script | `quality-gate/scripts/triage.mjs` | Deterministic triage of review findings |
| script | `quality-gate/scripts/test-guard.mjs` | Flags deleted tests, skip/focus markers and lost assertions |
| hook | `keep-running` (Stop) | The run's session cannot end its turn while the run is `running` (total and no-progress caps) |
| hook | `branch-guard` (PreToolUse) | No commit/merge/push/reset on protected branches, no force push, no `clean -x`/`stash --all` (they delete the run state), during a run |
| hook | `claim-run` (PreToolUse) | Binds the run to the session that orchestrates it; counts agent calls per role and model; enforces the agent budget |
| hook | `session-context` (SessionStart) | After a compaction, puts the orchestrator back on the run |

Models are set per role in `.claude/factory.md` → `models` and passed on each spawn; the
agent's front matter is only the fallback. `inherit` = the orchestrating session's model.

## How decisions are made

| Rule | Result |
|---|---|
| The docs or an ADR already answer it | No vote. The planner cites the source. |
| Low impact | One pragmatist ballot, judge confirms. |
| A verified hard objection (violates an ADR, a non-negotiable rule, security, or is wrong) | That option is out, whatever its votes. |
| 3 of 3 agree | Adopted (`unanimous`). |
| 2 of 3, mean confidence ≥ 0.6, no verified objection from the dissent | Adopted (`majority`). |
| Split | One debate round: all ballots visible to all solvers, then the judge (`debate` or `judge`). |
| Load-bearing (boundary, data model, public API, dependency, security) | Also written as an ADR. |
| Needs a human-only input, or contradicts an accepted ADR | `blocker`: the dependent tickets are parked; the rest of the run goes on. |

Panelists do not see each other in round 1, so you get three independent opinions, not one opinion said three times.

### Audit trail

Every step of a decision is a committed file in the run directory, so the panel can be
debugged and its prompts improved:

| File | Holds |
|---|---|
| `questions/Q<NN>-*.md` | The question, context, options, constraints |
| `ballots/Q<NN>.r<round>.<lens>.md` | Each panelist's scored options, choice, confidence, model; in round 2 also `previous_choice`, `changed` and what convinced it |
| `ballots/Q<NN>.r<round>.tally.md` | The judge's tally for that round — evidence checked (confirmed / false), ballots not counted and why, options merged or eliminated, the rule applied. Written even when the round ends in a debate. |
| `decisions/D<NN>-*.md` | The binding decision: method, votes, vote changes, models, dissent and risk to watch |
| `rulings/<ticket>.r<round>.*.md` | Judge rulings on disputed review findings: claim, rebuttal, verdict, reason |
| `REPORT.md` → Decision outcomes | Each decision → the tickets that applied it (done/parked, fix rounds) → findings that cite it, plus panel statistics |

`/dark-factory:decide` commits its files too.

## Review triage

Done by a script, not by the model. Fixed: blockers with confidence ≥ 0.5; majors with
confidence ≥ 0.7 or raised at the same location by two lenses. Everything else is recorded as a deferred finding in the ticket and the report
— not fixed (minimal implementation). The fixer may dispute a finding; the judge rules.
Weakening, deleting or skipping a test to get green is itself a blocker — detected
mechanically by the test guard, not only by reviewers.

## Install

From GitHub (in Claude Code):

```
/plugin marketplace add marcin-jasinski/dark-factory
/plugin install dark-factory@dark-factory
```

While you develop the plugin, load it from a checkout:

```bash
claude --plugin-dir /path/to/dark-factory
```

Requirements: Node.js (hooks and scripts), `git`, `gh` (optional, for the mirror),
Playwright (only for browser scenarios in the acceptance stage).

## Unattended permissions

A run that stops on a permission prompt is not a dark factory. Use one of:

- Desktop app: **Auto** permission mode.
- CLI: `claude --permission-mode acceptEdits` plus an allowlist for the build/test
  commands, `git` and `gh` in `.claude/settings.local.json`.
- `--permission-mode bypassPermissions` **only** inside a container or VM.

The branch guard hook still blocks protected branches in every mode.

## Cloud sessions (start and steer from a phone)

A run can go on in a Claude Code cloud session (claude.ai/code or the Claude app), with no
computer of yours switched on. What the project must give the session:

- **The plugin.** Commit it in `.claude/settings.json` (`extraKnownMarketplaces` with this
  GitHub repository + `enabledPlugins`), so every cloud session loads it.
- **The build environment.** A SessionStart hook that does what your gate needs, only when
  `CLAUDE_CODE_REMOTE=true`: for example start `dockerd` for Testcontainers (installed in the
  cloud image, but not started), fill the build cache, build the frontend.
- **`git.push: true` and `park_mode: branch`.** The container is deleted when the session is
  idle for some time. Each commit on the phase branch is a checkpoint: the run state is copied
  into the run directory and the phase branch (and a parked branch) is pushed. In a new
  session, `/dark-factory:resume` restores the run from the remote. A stash is lost with the
  container.

For a server of your own that runs 24/7 (a VPS controlled with Remote Control), see
[docs/vps-setup.md](docs/vps-setup.md).

Start with `/dark-factory:run "<unit>"` in Auto permission mode. When the run halts on a
blocker, answer from the phone with `/dark-factory:resume <answer>`.

## Limits you should know

- Subagents cannot spawn subagents, so the orchestrator must run in the main session.
- The Stop hook forces at most `max_continuations` (default 40) continuations per run, and at
  most `max_stalled_continuations` (default 5) in a row without progress; then it halts the run
  and gives the session one turn to park and report.
- `max_agent_calls` (default 300) is a hard budget: the agent hook denies spawns past it.
- Only committed and pushed work survives the loss of the machine: a ticket in progress is
  started again from its last commit.
- Acceptance costs one simulator call per scenario run, plus a tester, a quality gate and a
  replay for each broken must-scenario. Simulated users find problems; only the reproduction
  test they lead to can block a merge.
- Project mode gives each unit its own run, budget and continuation caps; `project.max_units`
  caps how many run back to back.
- Tickets run one at a time in one checkout. Read-only agents (panel, reviewers) run in parallel.
- Cost: a high-impact question is 4–7 opus calls (medium/low: sonnet panel + opus judge); a
  ticket is about 6–15 agent calls. `REPORT.md` lists the real counts per role and model.
