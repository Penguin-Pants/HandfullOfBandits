# 46 Map navigation build plan

**Status** All three phases are complete. AC1 to AC8 passed verification.

**Source** The confirmed Map navigation requirements supplied with this task. The source has no IDs. `R1` to `R8` and `AC1` to `AC8` below identify source requirements and their verification checks for this plan.

## Implementation progress

| Phase | Status | Evidence and review |
| --- | --- | --- |
| 1 | Complete | `make check`, all 1,956 tests and both browser suites passed, including native fullscreen on X11. F2 review findings covered callers that assumed default visibility and a native check that sent Escape to the View button during note dismissal. Updated the callers and sent Escape to the note field. |
| 2 | Complete | `make check`, all 1,960 tests and Chromium UX checks passed. The UX checks included mouse, touch, keyboard, PUK posture and native fullscreen. F2 fixes stabilised the native zoom input and batched repeated pan-test events. The isolated full-suite rerun cleared four CLI timeouts seen under concurrent validation. |
| 3 | Complete | Browser-local settings and the player guide are complete. `make check`, all 1,965 tests, `make e2e` and `make ux` passed. Chromium verified the PUK posture, reload and resume, new games, denied storage and native fullscreen. F2 review found that existing Bot speed and Propaganda prompt reads could abort play before the toolbar fallback. Those reads now use their defaults when storage is denied. |

**Blockers** None.

**F3 proposed follow-up** Make writes from the Bot speed and Home Propaganda prompt settings recover when browser storage is denied. Map navigation only needs those settings to open safely.

## 1. Outcome and repository basis

Players can uncover the PUK host posture or any other map content by hiding or repositioning Map navigation. On first use, the group is hidden. The first show places it at the bottom left. Visibility and completed placement belong to the browser profile and apply across games.

- [`sim/src/ui/play/Play.tsx`](../../sim/src/ui/play/Play.tsx) owns the View and Map menus, selected spaces and the action draft. View uses checked commands. Map already exposes zoom and fit through the `MapCanvas` controls ref.
- [`sim/src/ui/common/MenuBar.tsx`](../../sim/src/ui/common/MenuBar.tsx) supplies `menuitemcheckbox` semantics and returns focus to the top menu button when a command is selected. Reuse that path for the toggle.
- [`sim/src/ui/board/MapCanvas.tsx`](../../sim/src/ui/board/MapCanvas.tsx) owns the camera and renders the controls beside `Board`. The group already has the accessible name Map navigation. [`sim/src/ui/styles.css`](../../sim/src/ui/styles.css) anchors `.map-zoom` at the bottom right. At widths of 600 px and below, `.map-window` scrolls to accommodate a wider board. The overlay placement must use the visible map area, including at that breakpoint.
- [`sim/src/ui/play/bot-speed.ts`](../../sim/src/ui/play/bot-speed.ts) shows the existing pattern of a browser-local play preference with a `hob.` key. This feature needs its own local key and safe read and write fallbacks. [`sim/src/ui/App.tsx`](../../sim/src/ui/App.tsx) opens and resumes games through `Play`, so a preference read on entry can serve both flows.

## 2. Requirements and acceptance criteria

| Requirement | Acceptance criterion |
| --- | --- |
| **R1** Name the group and toggle it from View. | **AC1** The visible and accessible group name is **Map navigation**. The View item is a checkbox whose state matches visibility. When hidden, the group cannot receive a pointer click or keyboard focus. Selecting the item shows it again. |
| **R2** Start hidden and open at the bottom left on first use. | **AC2** A browser without saved values starts with the item unchecked and the group absent. The first show places the group at the lower-left edge of the visible map, within the standard inset. |
| **R3** Move the whole group freely with mouse, touch and keyboard. | **AC3** Each input can move the group on both axes, including to an interior position between corners. A completed move leaves it at that position. Map pan, zoom and **Fit map** leave the group in place when container dimensions stay the same. |
| **R4** Preserve game and camera state. | **AC4** Show, hide and move preserve the board instance, camera view, selected spaces and action draft. Find space, zoom out, the zoom indicator, zoom in and Fit map work as before. Map menu zoom and fit remain available while the group is hidden. |
| **R5** Remember visibility and completed placement in this browser. | **AC5** Reload, resume, start a different game and reopen a saved hidden group. Each uses the saved visibility and placement. A transient drag or resize adjustment does not replace the saved position. |
| **R6** Fit the visible map after layout changes. | **AC6** At supported narrow sizes, after resize and on entry to or exit from Map only or fullscreen, the group fits the visible map and its controls remain reachable. A temporary constraint releases when the original position fits again. |
| **R7** Cancel safely and isolate input. | **AC7** Escape during keyboard movement, pointer cancellation and lost capture before release restore the pre-move position. Toolbar movement never pans the board or starts a piece drag. The View toggle returns focus to View when it hides the group. |
| **R8** Recover independently from invalid or unavailable preferences. | **AC8** A missing or invalid visibility value falls back to hidden. A missing or invalid placement falls back to bottom left. A valid value for the other field survives. When storage reads or writes fail, the group still works for the open play screen. |

## 3. Implementation phases

### Phase 1. Name the group and make it optional

**Goal** Players can uncover the map and restore its controls through View.

**Requirements covered** R1, R2 and the visibility and command portions of R4 and R7. See AC1, AC2, AC4 and AC7.

**Changes**

- In `sim/src/ui/play/Play.tsx`, add a checked **Map navigation** item to View. Keep visibility in play UI state and pass it explicitly into `MapCanvas`. Start hidden. Reuse the menu's normal focus return and keep the Map menu's zoom and fit commands.
- In `sim/src/ui/board/MapCanvas.tsx`, give the existing group a visible label and use it as the accessible group name. Render the group only when visible. Leave `Board`, the camera state and the controls ref mounted. In `sim/src/ui/styles.css`, use a static bottom-left inset for this phase.
- Update `sim/src/ui/play/play.test.tsx` and `sim/src/ui/board/navigation.test.tsx`. Update browser callers in `sim/e2e/smoke.mjs`, `sim/e2e/ux.mjs` and `sim/e2e/native.mjs` that assume those controls appear by default. Use the existing `sim/e2e/menu.mjs` helper to show the group only where needed and respect its checked state after reloads.

**Implementation notes** Use the existing menu and display-control patterns. A menu toggle is a presentation action. It has no action-dispatch, save or API call. Keep the existing group controls and their handlers together.

**Tests** Check the initial unchecked state, show and hide, accessible naming, absence of hidden controls, focus on View after hide and map controls when visible. Compare the board DOM node, camera `viewBox`, selected space and visible draft before and after toggling. Check Map menu zoom and fit with the group hidden. Adapt existing tests that exercise Find space, zoom or fit to use a visible group.

**Acceptance criteria** AC1 and AC2 pass. The visibility, focus and command cases in AC4 and AC7 pass. Existing browser flows can still reach every navigation control.

**Dependencies** None.

### Phase 2. Add bounded movement independent of the camera

**Goal** Players can move the group clear of a space and cancel a move without affecting play.

**Requirements covered** R3, movement in R4 and R7, and R6. See AC3, AC4, AC6 and AC7.

**Changes**

- In `sim/src/ui/board/MapCanvas.tsx` and `sim/src/ui/styles.css`, replace the fixed inset with a positioned overlay at the visible map viewport. Put it in a non-scrolling layer outside the board's scroll surface at narrow widths. Keep controls reachable with wrapping and keep the existing board scroll behaviour. Keep the candidate-target status in its existing location.
- Keep an optional preferred position as two map-viewport CSS pixel offsets. An absent position represents bottom-left anchoring. `MapCanvas` measures the visible map and group, derives a bounded display position and keeps the gesture preview local. Report a new preferred position to `Play` only when a move completes. Use viewport and group size observation so Map only, fullscreen, wrapping and resize use the same bounds. Pan, zoom and Fit map continue to operate through the existing camera state.
- Add a labelled move handle. Use pointer capture for primary mouse and touch drag. For keyboard operation, use Enter or Space to start and finish, arrow keys to move and Escape to cancel. Show concise keyboard instructions in the accessible description. Keep normal controls interactive and confine touch drag capture and gesture styling to the handle. Extend the tests in `sim/src/ui/board/navigation.test.tsx`, `sim/e2e/ux.mjs` and `sim/e2e/native.mjs`.

**Implementation notes** Use the same bounds for pointer and keyboard moves. Clamp the displayed position without changing the preferred position during resize. Keep a completed release distinct from a capture loss during a move. Hide or teardown during a move discards the preview. Consume handled movement keys so the current action and global shortcuts cannot receive them. Use actual browser dimensions for placement tests because jsdom has no layout.

**Tests** Complete a mouse drag, a touch drag and a keyboard move to positions away from the corners. Verify keyboard cancel, pointer cancel and lost capture without a placement update. Compare the board camera and selected space before and after moving the group. Confirm no board drag or action submission occurs. While positioned, pan, zoom and fit. Check bounds and controls after layout changes, including a narrow width where the board scrolls independently and a fullscreen transition. Verify resize recovery restores the preferred position when it fits.

**Acceptance criteria** AC3, AC4, AC6 and AC7 pass. In Chromium at 100% zoom, move the group over the PUK host posture and then move it away or hide it. The posture is readable again and the camera and selection match the state before moving the group.

**Dependencies** Phase 1.

### Phase 3. Persist preferences, finish regression coverage and update help

**Goal** Browser settings survive reloads and game changes, with a usable fallback when storage fails.

**Requirements covered** R5 and R8, plus final verification of R1 to R4 and R6 to R7. See AC1 to AC8.

**Changes**

- Add `sim/src/ui/play/map-navigation-settings.ts` for reading and writing one browser preference under `hob.mapNavigation`. Store a visibility boolean and an optional pair of finite, non-negative CSS pixel offsets. Validate the fields independently. Parse or read failure uses defaults. A write failure leaves the current in-memory preference active.
- In `sim/src/ui/play/Play.tsx`, initialise preferences on entering play and save on a visibility change or completed move. Apply the same browser values to existing and new games. Save the preferred position rather than the temporarily adjusted position. Keep the camera and in-progress gestures outside the preference record.
- Add storage tests in `sim/src/ui/play/map-navigation-settings.test.ts`. Extend the play and browser tests from phases 1 and 2 for preference restoration. Update `docs/tester/HOW-TO-PLAY.md` with View, the first-use default, keyboard movement and browser persistence.

**Implementation notes** Keep the small storage adapter in the play UI. Follow the local key convention and catch unavailable storage at the adapter boundary. The preference contains display settings only. Existing users without the key get the same defaults as new users.

**Tests** Verify absent, malformed and partially invalid values, and failures on read and write. Check that valid hidden and visible placements survive reload, resume and switching games. Confirm that cancelling a move and temporarily clamping on resize do not write a new position. Use fresh preference state for the first-use PUK regression and clear or isolate browser storage between cases. Run `make check`, `make test`, `make e2e` and `make ux` with the repository's browser prerequisites.

**Acceptance criteria** AC5 and AC8 pass. Repeat the browser PUK regression with no saved preferences and after a reload with saved preferences. AC1 to AC8 are verified, and the player guide describes the shipped controls.

**Dependencies** Phases 1 and 2. Browser checks use the repository's existing Playwright and Chromium setup, including the native fullscreen environment used by `make ux`.

## 4. Cross-cutting decisions

- **Compatibility and rollout.** The change is confined to the play UI. It uses the existing React and browser APIs and the standard simulator build. It needs no API, engine, atlas, package, database, save-format or dependency changes. Existing games use the same preference as new games. Phase 3 covers the missing-key path and documentation.
- **Accessibility.** Phase 1 uses the existing checked menu item and focus return. Phase 2 covers visible focus, keyboard movement and independent access to the current controls. Verify the move handle and controls at a narrow viewport on touch and keyboard.
- **Rollback.** Revert the UI and its tests together. An older build ignores the extra local preference. No game migration or data rollback is needed.

## 5. Requirements traceability

| Requirement | Planned phase | Verification |
| --- | --- | --- |
| R1 / AC1 | 1 | Play menu and board tests for name, checked state, visibility, keyboard focus and pointer access. |
| R2 / AC2 | 1, 3 | Fresh-browser test for unchecked default, first show at bottom left and default handling with missing storage. |
| R3 / AC3 | 2 | Board and browser tests for mouse, touch and keyboard placement, then pan, zoom and fit with the group stationary. |
| R4 / AC4 | 1, 2 | Play and browser tests for board identity, camera, selection, draft and all navigation commands. |
| R5 / AC5 | 3 | Preference and browser tests for reload, resume, new game, switching games, hide and show, and completed moves only. |
| R6 / AC6 | 2, 3 | Browser checks for wrapping, narrow scrolling map, resize recovery, Map only and native fullscreen. |
| R7 / AC7 | 1, 2 | Menu focus test and movement tests for cancellation, capture loss, keyboard handling and gesture isolation. |
| R8 / AC8 | 3 | Storage unit tests and play fallback tests for field validation and read or write failure. |

## 6. Deferred work and readiness

- **Deferred** Automatic overlap avoidance, corner snapping, a position reset and cross-browser synchronisation. The bottom-right example does not establish a preset location.
- **Out of scope** Map geography, rules, saved games, action history and changes to navigation commands.
- **Open questions and blockers** None. The two-pass implementation review checked each phase against its acceptance criteria, then checked scope, test reliability, input isolation and reuse of existing menu and camera paths. The final UI matches AC1 to AC8.
