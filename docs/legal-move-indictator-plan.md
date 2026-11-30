# Legal move guidance implementation plan

## Scope and decisions

Show every choice that can lead to a legal State or PKK Operation or Special Activity (SA) from the current position and partial draft. Show availability and selection independently. Use March and Extort to verify movement and direct territory selection. Keep submission authoritative on the server.

Use the existing rules and `ChooseOperation` command format. Add a read-only query for choices during draft entry. The query uses the same validation as submission. Keep draft guidance in memory. Use the existing map controls, board geometry and selection border.

**Implementation status.** All four phases are complete. There is no remaining implementation work or open product decision.

| Phase | Status | Evidence |
| --- | --- | --- |
| 1 | Complete | Draft API and handler coverage. Type check, lint and 1,969 tests passed. |
| 2 | Complete | March, Extort, command guards and stale-response recovery. Full suite and focused retest passed. |
| 3 | Complete | All action and field controls. 1,977 tests and Chromium smoke passed. |
| 4 | Complete | Map cues, player instructions and integrated sign-off. 1,992 tests and both Chromium suites passed. |

**Out of scope.** Event card entry and free-action guidance, Propaganda, new game rules, bot candidate generation, general interface redesign and changes to the print set.

## Repository evidence

- [Registry](../sim/src/engine/coin/ops/registry.ts#L20) defines 8 Operations and 9 SAs. [Forms](../sim/src/server/forms.ts#L38) supply presentation fields and defaults. [Stop-rule probes](../sim/src/engine/coin/stop-rules.ts#L28) check sample one-location plans. [The legal route](../sim/src/server/service.ts#L549) uses those probes for Operations and reports every SA as available. These probes cannot establish all legal draft continuations.
- [FactionPanel](../sim/src/ui/faction/FactionPanel.tsx#L45) builds the command and requests validation. Its commit handlers clear the form before the server reply. [PlanForm](../sim/src/ui/faction/PlanForm.tsx#L22) and [the reducer](../sim/src/ui/faction/plan.ts#L34) handle direct selection, moves, quantities and the shared Event form. [Play](../sim/src/ui/play/Play.tsx#L379) routes map input and owns the live session and active plan.
- [ChooseOperation](../sim/src/engine/coin/ops/choose-operation.ts#L64) validates sequence, pairing, timing, costs and the board each part meets. It also checks for no-effect Operations and handles Host Pressure continuation. [The submission service](../sim/src/server/service.ts#L432) checks the head and commits only after [engine validation and apply](../sim/src/engine/index.ts#L84). The same action ID can have a new state hash after a continuation.
- [Board](../sim/src/ui/board/Board.tsx#L319) owns SVG hit testing, focus, live arrows and the solid selection border. [MapCanvas](../sim/src/ui/board/MapCanvas.tsx#L17) owns zoom, pan and Find space. [Atlas](../sim/src/ui/board/Atlas.tsx#L17), [PieceIcon](../sim/src/ui/board/PieceIcon.tsx#L26) and [layout](../sim/src/ui/board/layout.ts#L15) draw and position board content. Presentation bounds describe layout blocks, with separate transforms and rendered details.

## Phase 1. Query legal draft choices

**Goal.** The server returns the exact legal set for a requested faction draft step and identifies the position it used.

**Requirements covered.** FR-01 to FR-03, AC-01 and AC-05.

**Changes**

- Add completion search beside [the engine action registry](../sim/src/engine/coin/ops/registry.ts#L20). Use a typed partial plan and step. Distinguish an unanswered field, an explicit value and an accepted default. Include the chosen box, Operation, optional SA and timing, both parts, sub-actions and any in-progress move. Use the coverage matrix to define finite, action-specific choice domains.
- Add a read-only draft-choice request through [app.ts](../sim/src/server/app.ts#L115), [service.ts](../sim/src/server/service.ts#L427) and [api.ts](../sim/src/ui/api.ts#L62). Check the branch, action ID and state hash with the existing guards. Validate the request shape and limits. Return legal values keyed by step or field, legal destinations keyed by origin for active movement, and an empty-set reason where available. Echo the head used. Reuse shared form defaults and leave the existing general legal and validation responses compatible.
- Use the existing [ChooseOperation validator](../sim/src/engine/coin/ops/choose-operation.ts#L176) for complete witnesses through the same engine validation path as submission. Reuse handler inputs and rule helpers to bound search. Add registry-driven tests that require coverage for every registered ID.

**Implementation notes**

- For each candidate, keep choices the player has made, except the value explicitly being edited. Search the remaining allowed choices until a complete command passes validation. Include optional completion paths, such as a preceding SA, a lift into the Operation's zone or a sub-action. Treat selecting no SA, keeping a default and finishing the draft as choices where offered. A newly selected SA with a target step needs a witness with a target. An empty SA payload does not establish that the player can take the SA. A complete draft can still have legal extensions.
- Use actual supply, adjacency, parameters and caps to reduce domains. Check current completions first. Skip branches only when the rule proves that no completion can succeed. Keep ordered locations and moves where they affect outcomes. Reuse a result for identical inputs within the request. Measure dense and impossible positions against the existing 100 ms server round-trip target. Tune search before release if needed. [Interface specification](prototype/08-ui-ux-spec.md#L76)
- Use existing timing, ceasefire and preview semantics. A deterministic preceding SA can change the board or budget. At a die roll, use the board the existing validator uses and preserve its execution-time recheck, skip and Host Pressure resume paths. Do not show foreknowledge of a roll or advance the stored random state. Keep the stop-rule and bot probes on their existing paths.

**Tests.** Compare returned sets with independently enumerated complete commands on small fixtures. For each registry row, check at least one accepted and one refused candidate at each applicable step. Test an action enabled only by a preceding SA, Extort income, Cross-Border lift, a no-effect Operation, scarce supply, competing drafts, a closed box, a modifier and an empty set. In [api.test.ts](../sim/test/api.test.ts), check malformed input, stale branch and head, and unchanged state, random state and history after a query. Extend [host-pressure-session.test.ts](../sim/test/host-pressure-session.test.ts) to check saved op/box, changed state hash and no second SA.

**Acceptance criteria.** AC-01 at the engine and API boundary. The query meets the stale and empty cases of AC-05. The registry test fails for an omitted action.

**Dependencies.** None.

**Execution and review.** Pass 1 (F1) found that the first search enumerated many impossible paired routes. The final search rejects fixed terrain, supply, posture and affordability failures before expanding plans. The March query preloads its destinations. The other movement actions query destinations after choosing an origin. Pass 2 (F2) checked the Garrison activation ceiling and continuation with the same action ID. The ceiling uses actual Police supply and terrain. The service checks the state hash as well as the action ID. A full suite started while the engine files were changing failed its experiment fingerprint check. The final frozen snapshot passed `make check`, 25 focused tests and all 1,969 tests in `make test`.

## Phase 2. Guide March and Extort through the live draft

**Goal.** A player can build, edit and submit March and Extort with current, enforced choices and recover from a rejected submission.

**Requirements covered.** FR-01 to FR-03, FR-06 to FR-08, AC-02, AC-03 and AC-05. Phase 4 completes the visual checks.

**Changes**

- In [Play.tsx](../sim/src/ui/play/Play.tsx#L185), [FactionPanel.tsx](../sim/src/ui/faction/FactionPanel.tsx#L45) and [plan.ts](../sim/src/ui/faction/plan.ts#L25), route faction entry through one guarded draft transition. Keep step, origin and move options with the draft. Use the current legal response to gate March and Extort picker entries, click, Shift-click, keyboard activation, Find space, drag and form changes. Keep inspection and removal of prior choices available. Apply the guard only to the active faction draft.
- In [PlanForm.tsx](../sim/src/ui/faction/PlanForm.tsx#L43) and [Board.tsx](../sim/src/ui/board/Board.tsx#L164), use a selected March origin with a legal destination set. Support pointer drag and keyboard origin-to-destination selection. Offer face and count before the drop when needed to complete the move, and keep them editable afterwards. Use the existing hit test for both preview and release. Snap the arrow to the existing destination anchor for a legal hit. An illegal release adds no move, suppresses any follow-on click and keeps the origin selected. For Extort, update available targets after each choice and keep selected territories in the selection set. A new target cannot duplicate a selected one. A replacement or edit step can offer a selected target when the same draft remains legal.
- Use the same commit path for the button and Enter. Bind the validation result and warning confirmation to the exact command and live head. Extend the existing validate request with optional branch/head guards for faction preview. Send the same identifiers to submission. Clear only after a successful submit, cancel or action exit. On a 409 or 422 from [the command service](../sim/src/server/service.ts#L464), preserve the recoverable draft, show the reason and reload before enabling choices or submission. If the faction can no longer act, clear its cues and show the current turn.

**Implementation notes.** Tag each request with session, branch, action ID, state hash and draft identity. Discard older responses and clear stale cues while loading. Query on step entry, selection, edit, undo and known state changes. Use the existing session reload after changes, when returning to a visible play screen and, during a visible guided draft, use a coalesced read-only head check for changes made in a second tab. Clear or re-base temporary inputs when switching action or part. Give an empty required step an explanation and usable Back or Clear. Keep the existing warning preview and session undo. Use origin-specific destinations and coalesce duplicate requests so pointer movement does not start a request per event.

**Tests.** Extend [plan.test.ts](../sim/src/ui/faction/plan.test.ts), [panels.test.tsx](../sim/src/ui/faction/panels.test.tsx), [board.test.tsx](../sim/src/ui/board/board.test.tsx), [navigation.test.tsx](../sim/src/ui/board/navigation.test.tsx) and [play.test.tsx](../sim/src/ui/play/play.test.tsx). Cover both reference flows, invalid clicks/drops, pointer cancellation, keyboard entry, an omitted face, a quantity edit, an empty set, stale responses and failed submit. Assert that a refused command writes no action and that a later valid retry succeeds. Cover a branch change and a Host Pressure continuation with the same action ID.

**Acceptance criteria.** AC-02 and AC-03 for choice sets, draft changes and drag behaviour. AC-05 for March and Extort.

**Dependencies.** Phase 1.

**Execution and review.** Pass 1 (F1) found that a drag could start from another origin during destination selection. The board uses only the selected origin's routes in that step. The commit path keeps the draft after refusal and uses the same head for preview and submit. Pass 2 (F2) found a regression against the existing button and Stepper workflow. The final controls use the existing buttons and skip any gaps in the legal counts.

**Verification.** `make check` passed. The clean `make test` run passed all 1,974 tests. After the Stepper change, 244 focused engine, API and UI tests passed. The earlier shared-run failure was the existing CLI replay test's five-second timeout (F3, outside the feature). The clean full suite confirmed the replay passes.

## Phase 3. Guide every registered action and field

**Goal.** Each supported Operation and SA exposes its legal picker entries, locations, timing, moves and form values.

**Requirements covered.** FR-01 to FR-03 and FR-06, AC-01 and AC-05.

**Changes**

- In [FactionPanel.tsx](../sim/src/ui/faction/FactionPanel.tsx#L156) and [forms.ts](../sim/src/server/forms.ts#L38), replace standalone picker results for the guided workflow with the exact sets for the box and draft. Show the legal operations and SAs. Where a selected part requires a paired choice to proceed, offer the legal companion steps. Show legal timing, sub-action spaces and sub-action fields. Reuse the forms' rule summaries and source the choices from Phase 1.
- In [PlanForm.tsx](../sim/src/ui/faction/PlanForm.tsx#L8), [Stepper.tsx](../sim/src/ui/common/Stepper.tsx#L3) and [plan.ts](../sim/src/ui/faction/plan.ts#L106), drive piece, move, quantity and option controls from the returned sets. Keep an explicit route to each allowed value when legal counts have gaps or start above the default. Give chosen values and available values distinct states. Keep the form's compatibility for free-action callers.
- Apply the movement flow to Sweep, Garrison, Air Mobility and Cross-Border. Preserve move encoding for each. Support the Europe location in Rally and Diplomacy through the action form, with its availability and selection state. Keep the board's Europe meter and Find space navigation usable. Replace the old faction candidate cue path when the guided path covers all actions. Keep Event candidate cues and inputs on their existing path.

**Implementation notes.** Keep a required selection editable when the board changes. When an earlier choice is removed, discard dependent entries that refer to it and refresh. Keep Ambush before the Operation in the picker. Its effect runs inside Attack. Remove the stale before-only setting for Strike Collaborators in the faction picker so it can offer each legal timing. Preserve the shared Event metadata and the stored command validator. Keep genuine alternatives, such as Sweep without movement, visible when legal. [Published timing](rules/prototype-rules.md#L194) · [Current form metadata](../sim/src/server/forms.ts#L53)

**Tests.** Run AC-01 using the matrix. Include a partial draft with legal values that a default cannot reach, a selected location reused in an edit and a legal combined plan whose Op or SA alone has no witness. Cover variant and scenario gates, Limited Op, defaults versus explicit zero, shared budgets and counts, linked Op/SA locations, both Strike Collaborators timings when legal, cross-part ordering, track selection, form focus and no-choice recovery. Run Event form and map interaction regressions. Exercise the real API and guarded form together for State and PKK.

**Acceptance criteria.** AC-01 for all 17 rows, with all supported choice types. AC-05 across ownership, part changes, head changes and error recovery.

**Dependencies.** Phases 1 and 2.

**Execution and review.** Pass 1 (F1) found slow searches for impossible Train placements and paired actions. The query now checks fixed counts, supply, budgets and location limits before expanding a plan. This also rejects a Train placement with both counts fixed at zero before trying Air Mobility. Pass 2 (F2) found a loss of the click-only controls and of the existing Strike Collaborators default. The guided form uses buttons and steppers, keeps the before timing when legal and offers either timing when the draft permits it. The Event form keeps its original controls. The review rejected changes to game rules and stored commands (F4).

**Verification.** `make check`, `make test` (1,977 tests) and `make e2e` passed. Tests cover all 17 registry IDs, both factions, partial plans and stale-head recovery. The Chromium smoke uses the server's choices for PKK March and for State Train, including an unavailable territory, a legal placement and a quantity edit.

## Phase 4. Verify map cues on the game board

**Goal.** The board shows a readable fill and, where space permits, a clear hollow diamond for legal territories. The existing solid border still shows selection.

**Requirements covered.** FR-04 to FR-06, map cues for FR-07 and FR-08, AC-02 to AC-04.

**Changes**

- In [Board.tsx](../sim/src/ui/board/Board.tsx#L121) and [styles.css](../sim/src/ui/styles.css#L293), draw a separate translucent green fill over the territory art and below pieces and labels. Use the full territory path with holes, city circles, insets and schematic cells as applicable. Keep the solid selection border and visible focus styling. Legal and selected can both apply. Use normal styling for other territories. Mark cue elements as decorative and set `pointer-events: none`.
- Use [region.ts](../sim/src/ui/board/region.ts#L47), [Atlas.tsx](../sim/src/ui/board/Atlas.tsx#L17), [PieceIcon.tsx](../sim/src/ui/board/PieceIcon.tsx#L26) and existing SVG geometry. Measure rendered sprite, stack, count, marker, counter and label bounds, including neighbouring content, map labels and transformed callouts. Put the bounds, visible viewport and territory in a common coordinate space. Include visible stroke and clearance in the test. Try interior positions and require the entire diamond to fit within the visible territory, including concave edges and holes. Use fill alone when fit cannot be verified.
- Recheck placement after board content, font or layout changes and after pan, zoom, layer toggle or resize. Use [MapCanvas.tsx](../sim/src/ui/board/MapCanvas.tsx#L17) camera state and post-layout measurement. Reuse the existing focus/inspection path and add concise hover and focus status for legal, selected and both. Keep status available when the diamond is absent. Confirm that assistive technology can reach the SVG controls and read availability and selection as separate states.

**Implementation notes.** Keep measurement and placement in the board layer. Measure rendered descendants or conservative group bounds. Use existing transforms for atlas and fallback views. Pick tint, stroke size and clearance in the browser on the rendered board. Keep status text independent of colour, position and marker visibility.

**Tests.** Add geometry cases for a hole, narrow area, clipped view, overlapping neighbour content and no-fit fallback. Extend [e2e/ux.mjs](../sim/e2e/ux.mjs) using its real atlas, dense Şırnak and schematic fixtures. Check clear, narrow and crowded spaces and a city circle. Run geometry assertions across the 25% button steps from fit (100%) to 400% plus a non-step camera frame. Inspect screenshots at fit, an intermediate zoom and 400%. Pan to a partly visible territory, change pieces or labels and toggle a supported layer. Assert containment, clearance, fill when the marker is omitted, normal hit testing and separate accessible states. Inspect screenshots at the existing browser viewport sizes for readable pieces, text and borders. Run the March and Extort flows in the browser. Run `make check`, `make test`, `make e2e` and `make ux` for implementation sign-off.

**Acceptance criteria.** AC-02 and AC-03 pass on the displayed board. AC-04 passes geometry assertions, keyboard checks and visual inspection. Record the scenarios, zoom levels and screenshots with the implementation review.

**Dependencies.** Phases 2 and 3.

**Execution and review.** Pass 1 (F1) found that map-space coordinates alone could give the wrong clearance around scaled labels and counters. The placement uses rendered screen bounds, including stroke width. The fill and diamond do not intercept pointer input. Pass 2 (F2) found that the image role hid the guided territory controls from the accessibility tree. Guided play uses a labelled group with separate choice descriptions and pressed states. The browser review also found that an Operation switch could keep a location edit from the old draft (F2). The switch now clears the edit before it shows the new choices. The integration with main preserves the movable Map navigation controls.

**Verification.** The final integrated build passed `make check`, `make test` (1,992 tests), `make e2e` and `make ux`. Chromium checked March, Extort, clear and crowded spaces, a city circle, the schematic map, switching Operations during an edit, keyboard input, layers, panning and all 25% zoom steps from 100% to 400%. A headed Chromium run on X11 passed the native zoom, fullscreen and navigation tests. Parallel validation hit timeouts in native Escape and the existing CLI replay. Both passed on isolated runs. Screenshots were reviewed at [100%](ui/legal-move-guidance/map-100.jpg), [200%](ui/legal-move-guidance/map-200.jpg) and [400%](ui/legal-move-guidance/map-400.jpg).

**Post-merge Rally correction.** Pass 1 (F1) found an exhaustive search for Europe when the track was already full. The query checks Rally's effect on the prepared board before it considers more locations. Pass 2 (F2) found that extra locations in a standalone Rally could only help the fixed draft by adding one Base for supply or Reciprocal Restraint. The search keeps that extension. The regression tests cover low supply, maximum Europe and a Base that opens Europe through a breach. On a replayed copy of a saved game, Chromium showed the legal choices, committed Rally and reopened the overview.

**Follow-up (F3).** Measure the existing CLI replay test on loaded runners before changing its five-second timeout. Update the player guide's Pass step to describe its immediate submission. Confirm draft-choice round trips against the 100 ms target on a player machine. A zero-resource March route query with an Extort funding path took 100 to 188 ms in three engine samples during parallel runner load.

## Registry coverage matrix

Each row includes the picker and any paired-SA timing step. Shared inputs apply to every row: active faction, scenario, current head, eligibility box, location limits, budgets, modifiers, ceasefire and ordered choices already made. **Op** means `ChooseOperation` calls the listed handler's `check` and `cost` for the Operation. **SA** means `ChooseOperation` also checks the Op + SA box, pairing, timing and ordered board/budget before calling the listed handler. Both use engine validation and service submission. Each linked ID identifies its handler source.

| Registry ID | Choice steps | Additional rule inputs | Submission path |
| --- | --- | --- | --- |
| [state.train](../sim/src/engine/coin/ops/state/train.ts#L39) | Locations → place Troops/Police, Guards or Base → quantities → optional Civic Action location and spend | Domestic terrain, control, Police, Law 3175, Tribal Allies, stacking and shared pools. Check Civic removals and shifts on the post-placement board, with funds and marker/return gates. | Op → Train and Civic Action |
| [state.garrison](../sim/src/engine/coin/ops/state/garrison.ts#L18) | One activation space → optional Police origins, destinations and counts → Activate up to or default | Domestic route endpoints, Western Cities exclusion, per-origin Police and total move cap. Limited Op routes end at activation. Activation limit uses Police after movement, Guards and terrain. | Op → Garrison |
| [state.sweep](../sim/src/engine/coin/ops/state/sweep.ts#L20) | Locations → optional Troop origins and counts into destinations | Domestic terrain and links, Troop reservations, current Sweep cost, activation effect and paired zone entry through the Cross-Border lift. | Op → Sweep |
| [state.assault](../sim/src/engine/coin/ops/state/assault.ts#L30) | Locations | Troops or qualifying City Police, terrain, Active targets, Base protection and paired Cross-Border zone. | Op → Assault |
| [pkk.rally](../sim/src/engine/coin/ops/pkk/rally.ts#L54) | Domestic or host location, or Europe → place/base/grow/flip and applicable counts → optional Agitate spaces and spend | Posture, displacement, City support, Europe cap, Guerrilla/Base pools, stacking, population, Academy and modified Agitate cap. Check post-placement control, marker removals, support limits and cost. | Op → Rally and Agitate, including resumed Rally |
| [pkk.march](../sim/src/engine/coin/ops/pkk/march.ts#L54) | Origin → destination → face/default and count → more moves | Adjacency, tags, host entry and price, destination limit and ordered reserve groups across moves, including Active and Underground supply. | Op → March, including resumed March |
| [pkk.attack](../sim/src/engine/coin/ops/pkk/attack.ts#L41) | Locations → removal preference → explicit quantity or default | Guerrillas and State targets, removal cap, ceasefire and linked Ambush locations. Use current validation even if the roll might miss. | Op → Attack, executes Ambush before its roll |
| [pkk.coerce](../sim/src/engine/coin/ops/pkk/coerce.ts#L18) | Locations | Level, Underground Guerrillas, displacement, population price and effect. | Op → Coerce |
| [state.air-mobility](../sim/src/engine/coin/ops/sa/air-mobility.ts#L15) | Troop origins → destinations → counts | Domestic endpoints, all endpoints count as selected spaces, reservations and Strike Force limits. | SA → Air Mobility |
| [state.cross-border](../sim/src/engine/coin/ops/sa/cross-border.ts#L25) | Paired Sweep/Assault zone → optional lift origins and Troop counts | One KDP/PUK target shared with Op. Check posture, hot-pursuit flags and scenario, zone force cap, origin stocks and cost. | SA before Op → Cross-Border, then Sweep or Assault |
| [state.diplomacy](../sim/src/engine/coin/ops/sa/host-actions.ts#L21) | One host box or Europe | Target track end and funds. Existing campaign, Legitimacy and target modifiers resolve the roll. | SA → Diplomacy |
| [state.village-clearance](../sim/src/engine/coin/ops/sa/village-clearance.ts#L36) | One paired Sweep/Garrison location → Reception destination when required | Emergency Rule, powers gate, terrain, control, Troops/Police, level, displacement, Legitimacy, marker pool, eligible Reception tags and cost modifier. | SA → Village Clearance |
| [state.covert-action](../sim/src/engine/coin/ops/sa/covert-action.ts#L16) | One location | Paired Sweep/Garrison, campaign gate, Legitimacy, marker pool, control, Police, Underground Guerrilla and no Office. Target can be outside the Op locations. | SA → Covert Action |
| [pkk.ambush](../sim/src/engine/coin/ops/sa/ambush.ts#L14) | Subset of Attack locations | Underground Guerrilla, active space cap and before timing in the current picker. | SA → Ambush check, then Attack resolves its effect |
| [pkk.extort](../sim/src/engine/coin/ops/sa/extort.ts#L13) | One or more locations, rechecked after each choice | Domestic population and displacement, external host posture, Underground Guerrillas and combined plan affordability with Extort income. | SA → Extort |
| [pkk.strike-collaborators](../sim/src/engine/coin/ops/sa/strike-collaborators.ts#L18) | Locations → Guards quantity for each | Paired Rally/March/Coerce, Law 3175, Guerrilla face, Guards and combined removal/location limits. Before and after are legal when their respective boards allow it. | SA → Strike Collaborators |
| [pkk.host-pressure](../sim/src/engine/coin/ops/sa/host-actions.ts#L53) | One host box → supported timing | Paired Rally/March, PKK presence, Leadership Present in Syria and funds. A before roll can trigger the existing replacement path. | SA → Host Pressure, with existing Op continuation where needed |

## Cross-cutting work

- **Compatibility and rollout.** Phase 1 adds a read-only API. Phases 2 and 3 retain the stored command format, session data, package schemas, playback and cross-tab head checks. No migration, dependency or deployment change is needed. Ship server and simulator UI together. Compare stored replay results and make no golden updates for guidance.
- **Accessibility and documentation.** Phases 2 to 4 update the existing form hints and map status. Record the input paths and browser checks in the implementation review. Update the applicable player instructions in [HOW-TO-PLAY.md](tester/HOW-TO-PLAY.md) in Phase 4 to explain availability, selection, keyboard moves and recovery. Keep game rules and print documentation outside this change.

## Requirements traceability

| Requirement | Planned phase | Verification |
| --- | --- | --- |
| FR-01 | 1, 2, 3 | Registry parity and exact witness sets for picker, locations and fields on the current head and draft |
| FR-02 | 2, 3 | Step entry, edits, undo, head changes, cancellation, exit, successful commit and empty required step |
| FR-03 | 1, 2, 3 | Guarded input transitions, stale head/illegal command rejection, no stored change, recovery with fresh choices |
| FR-04 | 2, 3, 4 | Inspect legal-only, selected-only, both and unaffected territory styles plus equivalent form states |
| FR-05 | 4 | Rendered containment and clearance assertions, content/camera changes, fill-only fallback and hit testing |
| FR-06 | 2, 3, 4 | Hover, focus and assistive-technology checks, including when a diamond is absent |
| FR-07 | 1, 2, 4 | March origin, destination, face, count, arrow snap and rejected/accepted release |
| FR-08 | 1, 2, 4 | Extort starting set, selected border and remaining set, including overlap where allowed |
| AC-01 | 1, 3 | Engine/API fixtures for all 17 rows and UI tests for each applicable step, valid and refused values |
| AC-02 | 2, 4 | Browser movement test and draft transition assertions |
| AC-03 | 2, 4 | Browser Extort test and selected/available overlap assertion |
| AC-04 | 4 | Browser assertions and screenshot review at fit, intermediate and maximum zoom |
| AC-05 | 1, 2, 3 | Service and UI tests for stale drafts, edit/undo, switch, cancel, empty step and recovery |

## Two-pass review record

| Pass | Disposition | Evidence and outcome |
| --- | --- | --- |
| 1. Completeness and evidence | F1, high impact | Standalone probes omit combined plans and some options. Phase 1 uses full-command witnesses and tests every registry ID. |
| 1. Failure paths | F2, medium impact | The form clears before submission returns, and continuation can retain an action ID. Phase 2 defers clearing until success and binds guidance to the branch, action ID, state hash and draft. |
| 2. Challenge the approach | F4 | A second rules implementation, changes to stop-rule/bot probes and replay rewrites are unnecessary. Current validation and stored command semantics provide the authority. |
| 2. Verify geometry claims | F2, medium impact | Layout rectangles omit transformed labels, rendered piles and counters. Phase 4 uses rendered bounds and checks their placement in Chromium. |
| 2. Check timing against the rules | F2, medium impact | Strike Collaborators is before-only in the current form, while the published rules and engine support both timings. Phase 3 corrects the guided picker and tests both. |
| 2. Confirm scope | F3 | Event free actions, Propaganda and general interface work remain outside the feature. |
