---
# Dark factory project config. Paths are relative to the repository root.

plan: docs/plan.md                 # the agreed implementation plan (source of truth), in any form — plan-intake reads it
                                   # into <run_dir>/plan.json (templates/factory-plan.md); runs read it again when it changes
spec: docs/spec/README.md          # the specification, in any form; empty = none, agents read the plan only
read_first:                        # EVERY agent reads these on EVERY spawn (≈ tokens × agent calls):
  - CLAUDE.md                      # keep it to what all roles need; area docs go in standards_map
docs_to_update:                    # the scribe updates these at the close of a run
  - docs/plan.md
adr_dir: docs/adr                  # empty = never write ADRs
run_dir: docs/factory              # run directories and the internal plan.json go here (committed)

git:
  integration_branch: develop      # the factory merges finished runs here
  protected_branches: [master, main]
  phase_branch: "factory/{run_id}"
  push: true                       # push the phase branch at every checkpoint and the integration branch at the end
  park_mode: stash                 # stash | branch — where unfinished work of a parked ticket goes (cloud sessions: branch, a stash is lost with the machine)
commit_format: "feat({scope}): {ticket} {title}"
ignore_dirty: []                   # untracked paths that do not block preflight

commands:                          # a bootstrap run fills these in (null until then)
  fast: "<compile + unit tests>"   # implementer and fixer run this
  gate: "<full build + all tests>" # tester and close run this; includes the end-to-end tests in simulation.e2e_dir
  extra_gates:                     # run only when the change touches `when`
    - when: ["frontend/**"]
      run: "<frontend build + tests>"

simulation:                        # acceptance by simulated users at the close of each unit (skill dark-factory:acceptance)
  enabled: false
  personas_dir: docs/spec/personas  # where plan-intake looks for personas and scenarios
  scenarios_dir: docs/spec/scenarios
  seed: "<reset and seed test data>"
  start: "<start the app for testing, in the background>"
  stop: "<stop it>"
  ready_url: "http://localhost:8080/health"
  ready_timeout_s: 120
  base_url: "http://localhost:8080"
  regression: must                 # scenarios of earlier units re-run: must | all | none
  runs_per_scenario: 1             # > 1 only to measure instability
  parallel: 1                      # simulators at once — they share one app and its data
  e2e_dir: e2e/scenarios           # reproduction tests for broken scenarios go here (part of the gate)

quality_checks: []                 # the spec's machine checks, run at the close of the unit that lists them and every later one:
#  - id: QC-01                     # id from the spec and the plan unit's checks
#    run: "<self-contained command: starts what it needs; exit 0 = pass>"
#    blocking: true                # false = reported, never stops a merge

release:                           # optional: before the merge, deploy the gated phase branch to a NON-production environment
  enabled: false
  blocking: true                   # a failed deploy, smoke test or must-scenario stops the merge
  environment: staging             # the factory refuses prod / production / live
  deploy: "<deploy command>"
  smoke: "<smoke test against base_url; exit 0 = pass>"
  base_url: "https://staging.example.com"
  scenarios: must                  # re-play scenarios there with simulated users: must | none
  rollback: "<rollback command>"

project:                           # /dark-factory:run --all: several units in a row
  max_units: 5                     # units per project run
  pause_on: [blocker, parked, judge_adr, acceptance_findings, operations]
                                   # stop before the next unit when the last run had: an open blocker, a parked ticket,
                                   # a load-bearing decision made by the judge alone, acceptance findings for a human;
                                   # or when the next unit is an operations unit

review:
  lenses: [correctness, standards, spec-security]
  blocker_min_confidence: 0.5
  major_min_confidence: 0.7

limits:
  max_fix_rounds: 3
  decisions_per_ticket: 2
  parallel_agents: 6
  max_agent_calls: 300             # hard budget per run, enforced by a hook; 0 = none
  max_continuations: 40            # forced Stop-hook continuations per run
  max_stalled_continuations: 5     # ... in a row without an agent spawn or a commit

models:                            # Agent tool model per role; inherit = the orchestrating session's model
  planner: opus
  ticket-writer: opus
  judge: opus
  solver: { high: opus, medium: sonnet, low: sonnet }   # by question impact
  reviewer: { correctness: opus, spec-security: opus, holistic: opus, standards: sonnet }
  implementer: inherit
  fixer: inherit
  tester: sonnet
  scribe: sonnet
  bootstrapper: inherit
  simulator: sonnet                # one call per scenario; the repro test, not the simulator, is what blocks a merge
  replanner: opus
  plan-intake: opus                # reads the human's plan; a misreading is paid for in every later step

tracker:
  github: true
  label: factory
  labels: { ready: ready-for-agent, human: ready-for-human }

standards_map:                     # which standards apply to which change
  "**/*": []
---

# House rules for factory agents

Project-specific rules every agent must follow, in addition to the project instructions
(CLAUDE.md). Keep this short; link to docs instead of copying them.
