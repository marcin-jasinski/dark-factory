---
description: Start a new project from its plan — prepares the repository and the factory config, then runs the plan's bootstrap unit autonomously, which builds the walking skeleton (build, test levels, lint, CI, start/seed scripts, conventions docs) and fills in the factory's commands.
argument-hint: "[optional note for the bootstrap run]"
---

For a repository that has a design (ADRs, ideally a spec) and a plan whose first unit sets up
the project — the walking skeleton, the build, the tooling — but no build yet. The plan can be
written in any form. Steps 1–6
are interactive — you may ask the user, and nothing is running yet. From step 7 on, the run is
autonomous like any `/dark-factory:run`.

1. **Repository.** Not a git repository → say so and ask before `git init`. No commit yet →
   ask before committing the existing docs on the default branch (`chore: design documents`).
   Note the default branch name and whether a remote exists; without one, `git.push` is false.
2. **Plan.** Find the plan (`docs/plan.md`, a roadmap, or ask). Read it as
   `/dark-factory:read-plan` does (steps 2–4 there), with `run_dir` `docs/factory` unless the
   user names another. Show the user how it was read. Its first unit must have `kind: bootstrap`
   and not be done — if the plan has no such unit, say so and stop (the walking skeleton is a
   unit the human plans, not one the factory invents). Unsatisfied `requires` and `open` items of
   that unit, and open questions about the whole plan, are for the user to settle now in their
   plan: list them and stop until they are, then read the plan again.
3. **Decisions the skeleton needs.** Read the ADRs. If the language, framework, datastore or
   hosting has no ADR, stop and say which: those are the human's decisions (offer
   pragmatic-skills' `socratic-design`, or `/dark-factory:decide` if the user explicitly wants
   the panel to choose). Tooling choices (test framework, lint, CI) may be left to the run's panel.
4. **Integration branch.** If `develop` (or the branch the user names) does not exist, create
   it from the default branch, and push it when there is a remote and the user agrees.
5. **Config.** If `.claude/factory.md` does not exist, write it from the template
   (`${CLAUDE_PLUGIN_ROOT}/skills/orchestrator/templates/factory.md`) as `/dark-factory:init`
   would — `plan`, `spec`, `adr_dir` (from the internal plan), `run_dir`, `git`,
   `simulation` directories from the spec — but leave `commands.fast` and `commands.gate` as
   `null` and the `simulation` runtime fields (`seed`, `start`, `stop`, `ready_url`,
   `base_url`) empty: the bootstrapper fills them in. House rules: the non-negotiable rules
   from the ADRs, as links. Add the `.gitignore` entries `/dark-factory:init` adds. Commit the
   config, `.gitignore` and `<run_dir>/plan.json` on the integration branch (`chore(factory): configure`) — before the
   run starts, so the branch guard does not apply yet.
6. **Unattended permissions.** Check them as `/dark-factory:init` step 6 does; the bootstrap
   installs dependencies and runs new build tools, so the allowlist must cover the package
   manager and build tool the ADRs name. Show the config, and ask the user to confirm once.
7. **Run.** Invoke the Skill `dark-factory:orchestrator` for the bootstrap unit and follow it
   exactly (it detects `kind: bootstrap` and runs in bootstrap mode). Do not ask the user
   anything from here on, until the run is `done` or `halted`.
8. After a successful run, suggest `/dark-factory:ready`, then `/dark-factory:run` for the next
   unit or `/dark-factory:run --all`.

User note: $ARGUMENTS
