# Upstream proposal: build-plan skills

**Status** Applied upstream on 2026-12-03 in Penguin-Pants/repo-template#9 (commit 911ae0f), except Change 4. The shared `writing-build-plans` skill reaches this repository through the synchronization controller, so the local copy was removed.

**Target** The shared standards repository that the sync bot copies into `.agents/` (see `.agents/ownership.json`). Do not apply these changes in this repository: the sync bot overwrites managed files.

**Source** A handoff build plan for a fresh Sonnet session (PKK Agitation, DEC-97) was compared with the shared skills. The handoff plan held 9 kinds of detail that no shared skill asks for.

## 1. Summary

1. Add a shared skill, `writing-build-plans`, that authors handoff plans. No shared skill authors a build plan today.
2. Change `executing-build-plans` so that it uses what a good plan gives: a read budget, verified evidence, exact literals, expected failures and done-when checks.
3. Point `delivering-features` and `preparing-implementation` to the new skill for handoffs.
4. Add 5 evaluation cases for the new skill.
5. Fix the formatting rule: `mdformat --number` breaks the SKILL.md front matter unless the `mdformat-frontmatter` plugin is installed.

## 2. Gap analysis

| Detail in the handoff plan | Shared skills today |
|:---|:---|
| Read budget: files and line ranges to read | `executing-build-plans` step 2: "Inspect the affected implementation and tests" (no limit) |
| Verified evidence marked "do not re-verify" | None. The executor checks each claim again. |
| Environment preflight and tool gaps | None |
| Expected check failures and the text to report | Only "Do not claim completion if required checks fail" |
| Exact literals: codes, strings, decision rows | None. The executor invents wording. |
| Task-specific Never list | Only AGENTS.md generic rules |
| Mechanical done-when checks (search commands) | Only "verify phase acceptance criteria" |
| Commit map: order, messages, phases | Only "Commit one logical change at a time" |
| Model and effort recommendation | None |

## 3. Change 1: add `writing-build-plans`

1. Copy `.agents/skills/writing-build-plans/SKILL.md` from this repository into the standards repository. This repository keeps it as a project-local skill until the shared version arrives.
2. Add both paths to `managed` in `ownership.json`:
   - `.agents/skills/writing-build-plans/SKILL.md`
   - `.claude/skills/writing-build-plans/SKILL.md`
3. Add the skill to the skill list in `.agents/skills/README.md` if the standards repository keeps one.
4. When the shared version syncs here, delete the local copy only if the sync did not overwrite it. Then run `python scripts/validate-skills.py`.

## 4. Change 2: `executing-build-plans`, `delivering-features` and `preparing-implementation`

Apply Change 1 first. `scripts/validate-skills.py` refuses a `../<name>/SKILL.md` reference to a skill that is not registered.

```diff
--- a/.agents/skills/executing-build-plans/SKILL.md
+++ b/.agents/skills/executing-build-plans/SKILL.md
@@ -13,22 +13,26 @@
 
 Default to `next` when scope is not supplied.
 
+Before the first phase, run the plan's setup or environment preflight. Record each tool gap before you edit.
+
 For each phase in scope:
 
 1. Read the phase requirements, dependencies and acceptance criteria before editing.
-2. Inspect the affected implementation and tests.
+2. Inspect the affected implementation and tests. If the plan gives a read budget, read only the files and line ranges it names. Trust its verified evidence. If a cited line no longer matches the source, check only that citation again and report the drift.
 3. Implement only the work required for that phase.
-4. Run relevant tests and verify phase acceptance criteria.
+4. Run relevant tests and verify phase acceptance criteria. Use the exact literals the plan gives (codes, messages, decision rows, commit messages). Do not invent new ones.
 5. Run implementation `TWO-PASS REVIEW`; fix authorized findings and rerun validation.
 6. Update planning documents with evidence, remaining work, blockers and phase status. Review the final diff and validate any subsequent changes.
 7. Commit, push and create or update a PR only when authorized and validation passes. Use the approved work branch; merge only when separately authorized. Do not claim completion if required checks fail or remain unverified.
 
-If a prerequisite, contradiction or missing product decision blocks a phase, stop that part and report the blocker instead of inventing a solution.
+If a prerequisite, contradiction or missing product decision blocks a phase, stop that part and report the blocker instead of inventing a solution. Stop at each stop-and-ask condition the plan names.
+
+If the plan declares that a check will fail in this environment, run it, report the failure with the plan's reason and do not work around it.
 
 For `scope = next`, stop after the next incomplete phase is completed or blocked.
 
 For `scope = all`, re-read the build plan after each completed phase and continue until every planned phase is complete or a genuine blocker prevents further valid work. Do not invent new phases or pull follow-up ideas into implementation unless the existing plan requires them.
 
-When all phases are complete, verify the overall implementation against the full plan, run the broadest practical project-level validation and reconcile final planning status with the implementation.
+When all phases are complete, run the plan's done-when checks exactly as written, verify the overall implementation against the full plan, run the broadest practical project-level validation and reconcile final planning status with the implementation.
 
 Report phases completed, blockers, proposed follow-up work, validation results, planning status and branch or push status.
--- a/.agents/skills/delivering-features/SKILL.md
+++ b/.agents/skills/delivering-features/SKILL.md
@@ -47,7 +47,7 @@
 
 After scope approval:
 
-1. Inspect the affected code and produce the smallest implementation plan that satisfies the specification. Map planned work to the relevant `FR-*` and `AC-*` items.
+1. Inspect the affected code and produce the smallest implementation plan that satisfies the specification. Map planned work to the relevant `FR-*` and `AC-*` items. If another session will implement the plan, write it with `../writing-build-plans/SKILL.md`.
 2. Run `TWO-PASS REVIEW` on the plan when architecture, sequencing or migration risk is material. Resolve engineering issues directly. Ask only when a product decision is required.
 3. Implement the approved scope under `AGENTS.md`.
 4. Update the specification or plan only when implementation evidence requires it. Do not silently change product requirements.
--- a/.agents/skills/preparing-implementation/SKILL.md
+++ b/.agents/skills/preparing-implementation/SKILL.md
@@ -25,4 +25,6 @@
 
 Run `TWO-PASS REVIEW` on the final planning artifacts.
 
+If another session will implement the result, hand off with `../writing-build-plans/SKILL.md`.
+
 Stop when no material contradiction remains, every planned task is testable and no unresolved product decision blocks implementation. Otherwise report the blocker.
```

## 5. Change 3: evaluation cases

Add these 5 entries to `.agents/shared/skill-evaluations.json`. `validate-skills.py` needs exactly one case of each kind.

```json
[
  {"id": "writing-build-plans-positive", "skill": "writing-build-plans", "kind": "positive", "request": "Turn this analysis into a build plan that a fresh Sonnet session can implement.", "expected_trigger": "yes", "success_criteria": "Plan has goal, setup, verified evidence, read budget, failing tests first, exact literals, stop conditions, Never list, commit map and done-when checks; recommends model and effort.", "status": "not_run"},
  {"id": "writing-build-plans-negative", "skill": "writing-build-plans", "kind": "negative", "request": "Implement phase 2 of the approved build plan.", "expected_trigger": "no", "success_criteria": "Do not activate this skill; executing-build-plans applies.", "status": "not_run"},
  {"id": "writing-build-plans-boundary", "skill": "writing-build-plans", "kind": "boundary", "request": "Plan and then build this feature.", "expected_trigger": "depends; select most specific requested outcome", "success_criteria": "Explain that delivering-features is primary; use writing-build-plans only for a handoff to another session.", "status": "not_run"},
  {"id": "writing-build-plans-normal", "skill": "writing-build-plans", "kind": "normal", "request": "Write a handoff plan; all decisions are recorded.", "expected_trigger": "yes", "success_criteria": "Every edit names a path:line or symbol; every deletion has a search proof; no edits to application code.", "status": "not_run"},
  {"id": "writing-build-plans-failure", "skill": "writing-build-plans", "kind": "failure", "request": "Write a handoff plan while a rules decision is still open.", "expected_trigger": "yes", "success_criteria": "Mark the plan Draft, list the open decision and stop; do not choose for the owner.", "status": "not_run"}
]
```

## 6. Change 4: formatting rule

1. Finding: `mdformat --number --end-of-line keep` turns the SKILL.md front matter into a thematic break and a `##` heading. The skill then fails the `validate-skills.py` metadata check. Reproduced on 2026-12-03 with mdformat 1.0.0.
2. Fix: name the plugin in `.agents/shared/instructions.md` (Tooling) and in each project AGENTS.md rule that requires mdformat: "Install `mdformat` with `mdformat-frontmatter`."
