# 48 Rally place merge build plan

**Status** Not started. Requirements R1 to R22 approved (R23 added with D4) by the owner on 2026-12-03. D1, D2 and D4 decided on 2026-12-03 (D2 revised after PR review). Mockup v4 replaces v2 and v3. No code is written.

**Source** Owner request and the confirmed requirements in the planning session. `R1` to `R22` and `AC1` to `AC12` below identify requirements and their checks.

## 1. Outcome

PKK Rally has three options: `place`, `base` and `flip`. The `grow` option is gone. `place` is the default. It places the most Guerrillas the space allows. The Rally form greys out options that are illegal on the board the Operation will meet. That board includes a Special Activity that runs before the Rally.

Worked example: Şırnak has Pop 1 and 1 PKK Base. Rally with no other input places 2 Guerrillas. The user may lower the count to 1, or pick `base` or `flip`.

## 2. Repository basis (verified in source)

- `sim/src/engine/coin/ops/pkk/rally.ts:49-51`: a missing `option` becomes `place`. `rally.ts:156`: `place` places exactly 1.
- `rally.ts:30-43`: `growLimit` is Pop + PKK Bases (external box: `rally.externalPop`; Mountain: minus Rivals, minimum 1). `count` applies only to `grow`.
- `rally.ts:100-118`: option checks. `rallyNeedsBase` and `rallyGrowCount` belong to `grow`.
- `sim/src/server/forms.ts:48`: the Rally form. The Option select has no default. Grow count has `blank: "max"`.
- `sim/src/ui/faction/PlanForm.tsx:9-20,26`: `Choice` has no disabled state. Pressing the pressed button clears the value.
- `sim/src/engine/coin/ops/choose-operation.ts:115-128`: each part is checked on the board it meets and paid from the Resources it has then. A "before" SA runs first through `simulate`.
- `choose-operation.ts:137-146` and `sim/src/server/service.ts:442-452`: `validateCommand` already returns data from a projected board (`rallyAgitation`). It runs only when the plan is valid.
- `sim/src/engine/coin/ops/no-effect.ts` and `choose-operation.ts:176-181`: a plan that changes a location is refused (`NO_EFFECT`, rules 3.1). The check judges the whole Op + SA, not Rally alone. A dry run that rolled a die is not judged (`no-effect.ts`, `rolled`).
- `sim/src/engine/coin/ops/sa/extort.ts:34-39`: Extort Activates one Guerrilla and gains `extort.gain` (1) Resource per space. `rally.costPerLocation` is 1 (`parameters.yaml:52`).
- `grow` call sites to migrate: `choose-operation.ts:157`, `cli/candidates.ts:268`, `cli/strategies/index.ts:62,69,84`, `forms.ts:48` and the tests in section 6.
- `sim/test/golden/full-campaign-seed-7.json` holds two `pkk.rally` commands with `option: "place"` in Hakkari. They may change (see risk RK1).

## 3. Requirements

| ID | Requirement |
| --- | --- |
| R1 | Options are `place`, `base`, `flip`. `grow` is removed from engine, form and AI. |
| R2 | `place` limit: 1 with no PKK Base. With a Base: Pop + PKK Bases. External box uses `rally.externalPop`. Mountain subtracts Rivals, minimum 1. |
| R3 | `place` with no count places the limit. |
| R4 | The user may set a count from 1 to the limit. `base` and `flip` ignore the count. |
| R5 | A count outside 1 to the limit gives one error code. `rallyNeedsBase` and `rallyGrowCount` are deleted. `grow` gives `rallyOption`. |
| R6 | A plan larger than Available stays legal and places what is Available. |
| R7 | Academy `extra` stays separate and adds to the placed count. |
| R8 | Each space resolves its own option, count and limit. |
| R9 | The form shows `place` pressed at start. Pressing it again leaves it pressed. |
| R10 | The count field is "Guerrillas" with blank word `max (N)`. Its maximum is the limit. It is hidden for `base` and `flip`. |
| R11 | The server supplies the per-space limit. The UI does not copy rules. |
| R12 | The Rally summary text in `forms.ts` matches the new options. |
| R13 | All `grow` call sites migrate in the same change. The old code is deleted. |
| R14 | The candidate generator version is bumped. `21-scenario-a-strategies.md` is updated. |
| R15 | New tests cover the cases in section 6. |
| R16 | Existing tests that name `grow` migrate. |
| R17 | Assertions that still pass with the requirement inverted are deleted. |
| R18 | A `DEC-95` entry records the change. `rally.ts` cites it. |
| R19 | Golden replays are rewritten only after the owner approves `UPDATE_GOLDEN=1`. |
| R20 | `make check` and `make test` pass before each commit. |
| R21 | Legal options. (a) The server returns per-space legal options and the place limit, computed on the board the Operation meets (after ceasefire restraint and after a "before" SA). (b) Each illegal option has a one-line reason. (c) The server returns a Resource strip: now, after SA, Rally cost over all selected spaces, left. (d) An incomplete or invalid SA draft counts no income. (e) An "after" SA never funds Rally. |
| R22 | If a state change makes the chosen option illegal, the form falls back to `place`. |
| R23 | The no-effect rule (Decision 18, rules 3.1) judges activity: a selected location passes when an `EffectApplied` entry names it. It no longer compares the space before and after. A `DEC-96` entry records the change. |

## 4. Decisions needed from the owner

| ID | Decision | Recommendation | Needed by |
| --- | --- | --- | --- |
| D1 | Does the AI list both `place` at max and `place` at 1 for a Base space? | **Decided 2026-12-03: max only.** | Closed |
| D2 | How is `flip` (and every option) greyed? | **Decided 2026-12-03: whole-action dry run.** For each space and option, run the whole Op + SA on the projected board and apply the existing no-effect check (`choose-operation.ts:176-181`). Do not use an "Active only" rule. Reason: Extort after Rally can make `flip` legal on an Underground space. Extort before then `flip` can undo itself and be refused. | Closed |
| D4 | Should the no-effect rule compare before and after state, or look for activity in the space? | **Decided 2026-12-03: activity in the space** (an `EffectApplied` entry names the location). Replaces the state comparison and the March `movePieces` special case. Phase 0. | Closed |
| D3 | Approve `UPDATE_GOLDEN=1` if the golden replay changes. | Approve only after the diff shows Hakkari placement changes and nothing else. | Phase 1 last step |

Stop at each decision. Continue independent steps while waiting.

## 5. Phases

Each phase is one pull request. A phase passes `make check` and `make test` before commit. Each phase ends with the two-pass review (F1 to F4) from `.agents/shared/instructions.md`.

### Phase 0. No-effect rule judges activity (R23, D4)

**Goal** A selected space passes when an effect was applied there. Extort then `flip` is legal. A `flip` with nothing to flip is still refused.

**Requirements** R23, R17.

**Steps**

1. Add `DEC-96` to `docs/prototype/13-design-decisions.md`. State the new basis and why (the state comparison needed a special case for March A to B to C: `20-Nov-26-MiscFixes-Implementation-Plan.md:67,87`).
2. Write failing tests first (section 6, Phase 0 group).
3. In `no-effect.ts`, replace `unchangedLocations` with a check on log entries: a location is active when an `EffectApplied` entry has it as `space`, or as `from` or `to` of a `movePieces` entry where `from` differs from `to` (`move-pieces.ts:27` logs a same-space move as applied), or (Europe) a track entry for the Europe track whose `before` differs from its `after`. Delete the before and after comparison. Keep `rolled`.
4. Audit the effects in `sim/src/engine/core/effects/`. Most log `EffectApplied` only when something changed and `EffectSkipped` otherwise (verified for `setPieceState`, `placePieces`, `removePieces`, `movePieces`, `shiftLevel`). The track effects (`adjust-track.ts:24-27`, `set-track.ts`, `step-ordinal.ts`) log `EffectApplied` even when the value does not move. Only the Europe track matters here. `europeCap` is Infinity without a Ban marker (`common.ts:83`), so `rallyEuropeCap` does not refuse Rally at the normal maximum 5, and `adjustTrack` clamps but still logs `EffectApplied` (`adjust-track.ts:24`). The `before` and `after` test in step 3 covers both the Ban cap and the maximum.
5. Make sure entries from the ceasefire restraint (`applyRestraint`, 07 s7.2) do not count as activity in the selected space. The current baseline excludes them by design (`choose-operation.ts:176-181`).
6. Update callers: `choose-operation.ts:167,181` (`changes` in `hasReplacement`, `noEffectViolations`). Delete the old function and its tests that assert the state-comparison behavior.
7. Run `make check` and `make test`. Check that no golden replay changes. If one does, stop and show the diff.

**Acceptance** AC13 passes.

**Dependencies** None. Phase 2 depends on it.

### Phase 1. Merge `grow` into `place` (engine, form data, AI)

**Goal** `place` is the default and places the limit. `grow` no longer exists.

**Requirements** R1 to R8, R12 to R20.

**Steps**

1. Add `DEC-95` to `docs/prototype/13-design-decisions.md`. State the merge, the limit rule, the max default and the rejection of `grow`.
2. Write failing tests first (section 6, engine group).
3. In `rally.ts`, remove `grow` from `Option` and `OPTIONS`. Make `place` resolve its count: `count` or the limit. Rename the limit helper. Keep the Mountain and Rivals math. Cite `DEC-95` and `06 s4.1`.
4. In `rally.ts` `check`, validate `place` count with one error code. Sum the resolved count into `placing` so the supply check at `rally.ts:121` still holds. Delete `rallyNeedsBase`.
5. Migrate callers: `choose-operation.ts:157` (probe options), `cli/candidates.ts:268` (decision D1), `cli/strategies/index.ts:62,69,84`. Bump `GENERATOR_VERSION` in `cli/candidates.ts:21`. Update `docs/prototype/21-scenario-a-strategies.md:33`.
6. In `forms.ts:48`, change the options to `place`, `base`, `flip`. Add `default: "place"`. Rename the field to "Guerrillas" with `blank: "max"`. Rewrite the summary text.
7. Migrate the tests in section 6. Delete inverted-pass assertions.
8. Run `make test`. Check whether `full-campaign.test.ts` fails. If it does, show the owner the diff (decision D3). Run `UPDATE_GOLDEN=1 make test` only after approval.

**Acceptance** AC1 to AC6 and AC12 pass.

**Dependencies** D1 before step 5. D3 before step 8.

**Note on size** Removing `grow` and migrating its callers must land together (`AGENTS.md`: replace the old pattern in one change). The pull request may pass 400 lines. Most lines are tests.

### Phase 2. Server legal options (R21, R11)

**Goal** The server tells the UI which options are legal for each selected space and what the Resources will be.

**Requirements** R21 (a to e), R11, R5 (shared reason text).

**Steps**

1. D2 is decided (whole-action dry run). Phase 0 is merged, so the dry run judges activity.
2. Write failing tests first (section 6, server group).
3. In `rally.ts`, extract one per-space function. It returns for `place`, `base` and `flip`: legal flag, reason and the place limit. `check` calls it. The new query calls it. No rule text exists in two places. The `flip` flag and the no-effect part of every flag come from step 4, not from this function.
4. In `choose-operation.ts`, add a query beside `rallyAgitationPosition`. It builds the board the Rally meets: after ceasefire restraint, then after a valid "before" SA. It must work when the Rally part is incomplete or invalid. It must not depend on the Rally plan being valid (the existing agitation path does).
5. For each selected space and each option, run the whole Op + SA from the original board with that option and apply the no-effect check (`noEffectViolations`, `choose-operation.ts:176-181`, which starts from the real board). Do not start from the projected board: an "before" SA such as Extort would run twice and fail its own check. Use the projected board only for Rally-specific checks (cost, Resource strip, limits). Include draft Agitation and the SA with its timing. An option that fails is greyed with the no-effect reason.
6. Uncertain preview: if the SA before Rally rolls (Host Pressure: `host-actions.ts:65-68`; `PreviewStop` at `core/exec.ts:87,94`), the projected board lacks the posture change. Return the flags as `uncertain` for options that depend on posture (all `base` flags in host boxes, and no-effect results). The form shows them enabled with the note "Depends on the Host Pressure roll. Checked at Commit." Do not show pre-roll flags as exact. This matches the existing rule that a rolled dry run is not judged (`no-effect.ts`, `rolled`).
7. Compute the Resource strip: Resources now, Resources on the Rally board, total Rally cost over the selected spaces (including draft Agitation), left. For an "after" SA or an invalid SA, use the board as it stands.
8. Add the result to `CommandValidation` in `server/api-types.ts` and fill it in `service.validateCommand` (`service.ts:442`). Keep `rallyAgitation` unchanged.
9. Confirm the UI sends a validation request as soon as a Rally space is selected, even with no valid plan. If it does not, record the finding in section 8 for Phase 3.

**Acceptance** AC7 to AC9 pass.

**Dependencies** Phase 1 merged. D4.

### Phase 3. UI: greyed options, count field, Resource strip (R9, R10, R21, R22)

**Goal** The form matches mockup v4 (`docs/prototype/48-assets/rally-mockup-v4.png`, source `rally-mockup-v4.html`).

**Requirements** R9, R10, R21, R22.

**Steps**

1. Write failing component tests first (section 6, UI group).
2. `PlanForm.tsx`: `Choice` accepts a disabled set with a reason per option. Disabled buttons use `aria-disabled` and a tooltip. Use the `OpTip` pattern from `FactionPanel.tsx:38` so a disabled button still shows its reason.
3. `Choice` for Rally: a press on the pressed option does nothing (no clearing). `place` is pressed when unset.
4. `Fields`: pass the per-space limit from the server. Show the "Guerrillas" stepper with `max` set to the limit and blank word `max (N)`. Hide it for `base` and `flip`.
5. `FactionPanel.tsx`: read the new validation field (key must include the SA, its timing and its plan, as `rallyKey` does at line 82). Render the sequence chips and the Resource strip above the space rows.
6. R22: when the chosen option becomes illegal, set it to `place` in the draft.
7. Run `make e2e` and `make ux`. Check the Extort before and after cases in a browser.

**Acceptance** AC10 and AC11 pass.

**Dependencies** Phase 2 merged.

### Phase 4. Close out

**Requirements** R14, R18, R20 (final).

**Steps**

1. Update `11-build-plan.md` section 0 with a one-line pointer to this plan. Do not edit the historical task text at line 381.
2. Confirm no `grow` remains: `grep -rn "grow" sim/src sim/test docs/prototype` shows only unrelated English use.
3. Run `make check`, `make test`, `make e2e` and `make ux`. Report each skipped check and its reason.
4. Final two-pass review. Record F1 to F4 outcomes in the Implementation progress table.

## 6. Test plan

**Engine group (Phase 1)**

- Şırnak Pop 1 + 1 Base, no option, no count: places 2.
- Same, count 1: places 1. Count 3: rejected with the new code.
- No Base, Pop 2: places 1. Count 2: rejected.
- Mountain with Rivals momentum and a Base: limit reduced, minimum 1.
- External box: uses `rally.externalPop`.
- `base` and `flip` ignore a count.
- Option `grow`: rejected with `rallyOption`.
- Available smaller than the limit: legal, places what is Available (keep `decisions.test.ts:157-161`, migrated).
- Academy `extra` adds to the placed count.
- Two spaces in one Rally resolve independently.
- Migrate: `pkk-ops.test.ts:51-55`, `review-fixes.test.ts:28-30`, `modifier-hooks.test.ts:30-34`, `decisions.test.ts:159`, `test/candidates.test.ts:58-61`, `ui/faction/panels.test.tsx:389`.

**No-effect group (Phase 0)**

- Extort before, then `flip` on the same Guerrilla: accepted.
- `flip` with only Underground Guerrillas and no SA: refused.
- `place` with no Guerrilla Available (`EffectSkipped`): refused.
- March A to B and B to C: accepted. March where nothing moves: refused (`pkk-ops.test.ts:57`).
- Same-space Garrison: refused (`state-ops.test.ts`).
- Rally on Europe at the Ban cap: refused. Rally on Europe at 5 with no Ban marker: refused (`decisions-2026-11-19.test.ts`).
- A move whose `from` and `to` are the same space does not count as activity.
- Ceasefire restraint entries alone do not make a space active.

**Server group (Phase 2)**

- Op + SA, Extort before, Resources 0, one Underground Guerrilla in Şırnak: Rally payable. `base` illegal with reason. `flip` legal (Extort and `flip` both apply effects in Şırnak, D4). `place` legal. The dry run runs Extort once.
- No Extort, one Underground Guerrilla: `flip` illegal (`EffectSkipped`, nothing applied).
- Extort after, one Underground Guerrilla: not payable. `flip` legal (Extort applies an effect there). `base` illegal.
- Host Pressure before Rally: flags return `uncertain`. The test fixes the dice so the result is stable, and a second case with the other roll.
- Extort before with no Extort space: no income counted.
- Invalid Rally part (unknown option): the query still returns options for selected spaces.
- Two Rally spaces and income for one: strip cost is 2.
- Each reason string matches the `check` message for the same cause.

**UI group (Phase 3)**

- `place` pressed at first open. Pressing it again keeps it pressed.
- `max (2)` shown for Şırnak. `max (1)` with disabled buttons for a Base-less space.
- Stepper hidden for `base` and `flip`. "−" from 1 returns to max.
- Disabled option shows its reason and cannot be pressed.
- Chosen option becomes illegal after an SA change: falls back to `place`.
- Strip text for Extort before and after matches mockup v4.

## 7. Acceptance criteria

| ID | Check |
| --- | --- |
| AC1 | The Option list has `place`, `base`, `flip` in the form, the engine and the AI. `grow` is rejected. |
| AC2 | Şırnak (Pop 1, 1 Base) with default input places 2. |
| AC3 | Count 1 places 1. A Base-less space places 1 and rejects count 2. |
| AC4 | Mountain, Rivals and external-box limits match section 3 R2. |
| AC5 | Supply shortfall, Academy extra and per-space resolution behave as before. |
| AC6 | No `grow` code, text or test remains. `make check` and `make test` pass. |
| AC7 | The server returns legal flags, reasons and the limit per selected space. |
| AC8 | Extort before with 0 Resources makes Rally payable. Extort after does not. |
| AC9 | An incomplete SA draft counts no income. An invalid Rally part still returns options. A rolling SA before Rally returns `uncertain` flags. `flip` follows the whole-action dry run from the original board. |
| AC10 | The form matches mockup v4 for cases D, E, F and G. |
| AC11 | A press on a disabled option does nothing. The chosen option falls back to `place` when it turns illegal. |
| AC12 | `DEC-95` exists. `rally.ts` cites it. Goldens change only with owner approval. |
| AC13 | Extort then `flip` in one space is accepted. `flip` with nothing to flip and no other effect is refused. March A to B to C is accepted without a special case. Same-space Garrison, a no-op March and Rally on Europe at its maximum stay refused. `DEC-96` exists. |

## 8. Risks

- **RK1 Golden drift.** Hakkari `place` may now place more than 1. Mitigation: show the diff first (D3).
- **RK2 Board for legality.** An SA before the Rally changes the board and Resources. Mitigation: reuse the `simulate` path in `choose-operation.ts:115-128`. Do not copy its rules.
- **RK3 Validation timing.** The UI may skip validation until the plan is valid. Mitigation: Phase 2 step 9 and Phase 3 test.
- **RK4 AI search width.** Dropping `place` at 1 changes candidate counts. Mitigation: D1 and the version bump (R14).
- **RK5 Rolling SA before Rally.** Host Pressure rolls, so the projected board is not exact (Codex review of PR 187, verified). Mitigation: the `uncertain` state in Phase 2 step 6. Rally itself does not roll. Other Ops are out of scope.
- **RK6 Activity rule gaps.** Track effects log `EffectApplied` without a change, and restraint entries may count as activity. Mitigation: Phase 0 steps 4 and 5 and their tests.
- **RK7 Pointless pairs pass.** Flip then flip back counts as activity. This is the owner's intent (D4). Record it in `DEC-96`.

## 9. Out of scope

- Research rule text. No `grow` option appears there, so `make rules` is not needed.
- Legal-option grey-out for other Operations.
- Historical text in `11-build-plan.md`.

## Implementation progress

| Phase | Status | Evidence and review |
| --- | --- | --- |
| 1 | Not started | |
| 2 | Not started | |
| 3 | Not started | |
| 4 | Not started | |

**Blockers** D1 to D3 are open.
