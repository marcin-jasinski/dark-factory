---
description: Set up the dark factory in this repository — writes .claude/factory.md from the project's own docs and build files, gitignores the run state, creates tracker labels.
---

This is the one interactive command: you may ask the user to confirm the config at the end.

1. If `.claude/factory.md` exists, show it and ask whether to rewrite it. Stop if not.
   If the repository has no build yet (no build files, no tests) and the plan's first unit is
   sets up the project (a walking skeleton, the build, the tooling), stop and point the user to `/dark-factory:bootstrap`, which also writes
   the config.
2. Read the template `templates/factory.md` in the `dark-factory:orchestrator` skill's directory.
3. Find the real values in this repository:
   - `plan`: the implementation plan / roadmap (search `docs/` for plan, roadmap, milestones), in any form.
     The factory never parses it; `plan-intake` reads it into `<run_dir>/plan.json` (step 8).
   - `spec`: the specification, if any, in any form. Take `adr_dir` from where the plan or the spec
     says ADRs live when they say so, so the factory writes ADRs where the human's live.
   - `read_first`: the project instructions (CLAUDE.md, AGENTS.md), the docs index, glossary, architecture summary.
     Every agent reads these on every spawn, so keep the list short; area-specific standards belong in `standards_map`.
   - `docs_to_update`: plan, roadmap, docs index, configuration docs.
   - `adr_dir`, `run_dir` (default `docs/factory`).
   - `git`: the integration branch (`develop` if it exists, else ask), protected branches (`master`, `main`, and the default branch of the remote).
   - `commands`: from the build files (pom.xml, build.gradle, package.json, Makefile, CI workflow). `fast` must finish in a few minutes; `gate` is the full suite. Add `extra_gates` for sub-projects (for example a frontend folder).
   - `standards_map`: map file globs to the standards files the docs index lists.
   - `simulation`: if the spec has personas and scenarios, set `enabled: true`, their directories, and the app's
     `seed` / `start` / `stop` / `ready_url` / `base_url` from the scripts, compose files or docs that start the app
     for tests. Ask the user for what you cannot find; leave `enabled: false` if the app cannot be started headless.
     Set `e2e_dir` to where the end-to-end tests live, and check that `commands.gate` runs them.
   - `quality_checks`: one entry per spec `QC-NN` that has a machine check and a command in the repo; ask the user
     for the rest, or leave them out (they are then reported as not run).
   - `release`: leave `enabled: false` unless the user asks; it only ever targets a non-production environment.
   - House rules: the project's non-negotiable rules that a worker must not miss, as short links to their docs. The language rule for reports, if any.
4. Write `.claude/factory.md`. Add `.claude/factory-run*.json` to `.gitignore` (run state and hook state). Add `<run_dir>/**/.tmp/` to `.gitignore`.
5. If `tracker.github` is true and `gh auth status` works, create the labels (see the `dark-factory:tracker-sync` skill).
6. Check the permission setup for unattended work and tell the user what is missing:
   the run needs file edits, the build and test commands, `git` and `gh` without prompts.
   Recommend: run in Auto mode (desktop app) or `claude --permission-mode acceptEdits` with
   an allowlist for the build commands, `git` and `gh`; or `bypassPermissions` only inside a container.
7. Keep the template's `models` and `limits` defaults unless the user asks otherwise; mention
   that `models` is where cost is traded against quality, and `limits.max_agent_calls` is the run's hard budget.
8. Read the plan as `/dark-factory:read-plan` does, show the reading, and ask the user to fix in
   their own plan anything the factory read wrong. Commit the config, `.gitignore` and
   `<run_dir>/plan.json` together when the user agrees (`chore(factory): configure`).
9. Run `/dark-factory:ready` checks (read-only) and show the config, the readiness result and the next command:
   `/dark-factory:run` (one unit) or `/dark-factory:run --all` (unit after unit).
