---
description: Check, read-only, whether the repository is ready for a factory run — config, plan format, the next unit's human prerequisites, spec and scenarios, git, tools and permissions. Lists what is missing and who must fix it.
argument-hint: "[unit, empty = next unfinished unit] [--gate to also run the full gate once]"
---

Read-only: do not spawn agents, do not change, commit or push anything.

Arguments: `$ARGUMENTS`

Check each item, then print a table `check | result | what to do` (at most 30 lines) and
a last line `READY` or `NOT READY: <n> items`. Mark each failing item as **human** (only the
user can fix it: an account, a secret, a decision, a prerequisite marked in place in their plan, an open question) or **setup**
(`/dark-factory:init`, `/dark-factory:bootstrap` or an edit can fix it).

1. **Config.** `.claude/factory.md` exists; `plan`, `run_dir`, `git.integration_branch` and
   `commands.fast` / `commands.gate` are set and are not `<placeholder>`s (unset commands are
   fine only when the next unit is `kind: bootstrap`). No config → NOT READY, point to
   `/dark-factory:init` (or `/dark-factory:bootstrap` for a repository without a build).
2. **Plan.** The factory reads the human's plan (config `plan`, any form) into
   `<run_dir>/plan.json`. Run `node "${CLAUDE_PLUGIN_ROOT}/skills/orchestrator/scripts/check-plan.mjs"
   --plan <run_dir>/plan.json --source <plan> [--unit <unit>] [--adr-dir <adr_dir>]`.
   - No `plan.json`, or `stale` (the plan changed since it was read): **setup** — the next run
     reads it again; `/dark-factory:read-plan` does it now and shows the reading. The rest of
     this check is then based on the old reading: say so.
   - Errors: **setup** (`/dark-factory:read-plan`).
   - Blockers: an unsatisfied requirement, a missing `env` variable or an open question is a
     **human** item, settled in the human's own plan; an unfinished dependency is **setup**.
   - Report every warning, and how many values the reading derived (`units[].derived`).
3. **Decisions in one place.** If the internal plan names `adr_dir`, it must equal the
   config's `adr_dir`; otherwise the factory's ADRs and the human's drift apart.
4. **Spec and scenarios** (when the config names a `spec`): the file exists; its open questions
   that are the human's to decide and that the next unit's tasks cite are **human** items. When
   `simulation.enabled`: the check-plan run above found every scenario and persona file of the
   next unit, and `seed`, `start`, `stop`,
   `ready_url`, `base_url`, `e2e_dir` are set; Playwright resolves for `driver: browser`
   scenarios (`node -e "require('playwright')"` from the repository root).
5. **Quality checks.** Every `QC-NN` the next unit lists has a `quality_checks` entry (else it
   will be reported as not run).
6. **Release.** When `release.enabled`: `environment` is not, and does not contain as a word,
   `prod`, `production` or `live`; `deploy`, `smoke` and `rollback` are set.
7. **Git.** Working tree clean (except `ignore_dirty`); the integration branch exists locally or
   on the remote; with `git.push: true` the remote is reachable (`git ls-remote --heads origin`).
   No factory run is active for another unit (`.claude/factory-run.json`).
8. **Tools.** `node` for the hooks; `gh auth status` when `tracker.github`; the build tool the
   gate command starts with is on the PATH.
9. **Unattended permissions.** In `.claude/settings.json` / `.claude/settings.local.json`: the
   permission mode or an allowlist covers file edits, the gate and fast commands, the
   simulation and release commands, `git` and `gh`. Report what would prompt.
10. **Gate** (only with `--gate`): run `commands.gate` once, output to a temp file, and report
    the summary line. Without `--gate`, say it was not run.
