# Spec format — `dark-factory-spec/1`

The shape of the specification that `write-spec` produces and that `write-plan`,
`simulate-users` and the dark-factory plugin read. A copy of this file ships with
dark-factory (`skills/orchestrator/templates/spec-format.md`); the two must stay
identical — bump the version in both when the shape changes.

Paths below are the defaults. A repo that already keeps specs elsewhere keeps them
there; the plan's front matter (`spec:`) and the factory config
(`simulation.personas_dir`, `simulation.scenarios_dir`) say where.

```
docs/spec/
  README.md            # the spec: features, behaviour, interfaces, UX, quality checks
  personas/P-NN-<slug>.md
  scenarios/S-NN-<slug>.md
```

## `README.md`

```markdown
---
format: dark-factory-spec/1
brief: docs/design/brief.md      # the design brief this spec elaborates
status: draft | agreed
last_phase: <the last completed write-spec phase>
---
# <System> — specification

## 1. Users and use cases
Personas (links to personas/) and the use cases each one has, by id (UC-NN).

## 2. Features
### F-NN <name, domain vocabulary>
<2–5 lines: what the user can do after this exists, and why>
Use cases: UC-NN, ...
Acceptance criteria:
- F-NN.1 <observable, testable statement: given / when / then, or an equivalent>
- F-NN.2 ...
Edge and error behaviour:
- <empty, missing, duplicate, unauthorised, other tenant, concurrent, dependency down —
  only the ones that apply, each with the observable outcome>
Out of scope: <what a reasonable reader might expect here but is not part of it>

## 3. Domain and data
Entities, their states and transitions (which are irreversible), ownership, retention and
audit rules. Glossary: one line per term, and the terms that must NOT be used.

## 4. Interfaces
Public API, events, files, integrations — per item: name, direction, shape (fields and
types), errors, idempotency, versioning. Contracts link to a schema file when one exists.

## 5. User experience
Per flow: the screens or steps in order, what each shows, what the user can do there, the
messages for errors and empty states. Text wireframes are enough.

## 6. Quality checks
### QC-NN <attribute> — <scenario in one line>
Stimulus / response / measure — copied from the brief's quality-attribute scenario.
Check: load | latency | availability | security | manual
How: <how a machine verifies it: tool, load profile, threshold; or why only a human can>
Blocking: yes | no      # does a failing check stop a merge

## 7. Open questions
Anything still undecided, with who decides (the user, or "panel" = may go to the
dark-factory decision panel).

## 8. Decided by agent
Every part the user deferred to the agent — so it can be found and owned later.
```

Ids are stable: never renumber; a removed item keeps its id with `(removed)`.

## Persona — `personas/P-NN-<slug>.md`

```markdown
---
id: P-NN
name: <a role, not a real person: "Night-shift pharmacist">
kind: typical | edge | hostile
---
## Who
<role, goal, what they are doing just before they reach for the system>
## Knows / does not know
<domain knowledge, technical skill, what the system's vocabulary means to them>
## Context
<device, connection, time pressure, interruptions, language>
## Patience
<how many failed attempts or confusing screens before they give up or call support>
## Habits
<what they do that designers forget: back button, double-click, paste with spaces,
open two tabs, abandon halfway>
```

At least one `hostile` persona when the system has accounts, money, or data owned by
someone: they try other users' data, replay, wrong input on purpose.

## Scenario — `scenarios/S-NN-<slug>.md`

```markdown
---
id: S-NN
title: <what the persona is trying to get done>
persona: P-NN
use_case: UC-NN
features: [F-NN]
priority: must | should      # must = a merge is blocked while it breaks
unit: <plan unit after which this scenario must pass, e.g. "Phase 2">  # set by write-plan
driver: browser | http       # how a simulator reaches the system
max_steps: 25                # budget; running out of steps is a usability finding
---
## Goal
<in the persona's own words, without the system's vocabulary>
## Starting state
<what exists before: account, data, logged in or not — and the seed that creates it>
## Success — observable
- <what the persona can see or what the system demonstrably holds when it worked>
## Must never happen
- <outcomes that are a failure even if the goal is reached: charged twice, data of
  another user shown, data lost>
## Test data
<inputs to use; credentials only as the NAME of an environment variable, never a value>
```

A scenario says **what** the persona wants and **what success looks like**, never which
buttons to press: the path is what the simulation is testing.
