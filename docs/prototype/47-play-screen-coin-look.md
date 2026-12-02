# 47 Play screen COIN look: findings, mockups and phased plan

**Status** Analysis only. No product code, generated file or managed file changed. The owner picks the phases.

**Build status** 2026-12-02: phases 3 and 4 built in PR #179 (track strip) and PR #180 (map names and tokens, stacked on #179). Final checks on phase 4: `make check` ok, `make test` 1997 of 1997, `make ux` 113 of 113, `make e2e` 52 of 52. Map only at 1366 px is 0.8531 (0.8518 before phase 3). Owner follow-ups (DEC-94): victory track reduced to its summary line, brass Pivotal header, Home card colors kept, Turkish casing for map names (DEC-91).

**Date** 2026-12-02. **Basis** `main` at `cb43212`, Node 24.22.3, Chromium 1243 (Playwright).

**Mockups** [47-play-screen-mockups.html](47-play-screen-mockups.html). Images are in `47-assets/`. The stylesheet that made every "after" image is `47-assets/prototype.css`.

## 1. Bottom line

1. The Play screen is closer to a COIN board than the task brief assumed. It already has painted terrain, wooden piece sprites, cardboard counters and Crimson Pro map names. The map needs little.
2. The gaps are the side panel and the chrome: the card, the track strip, History, Help and the notes bar. These still look like generic panels.
3. The hard limit is vertical space. At 1366 px wide the Map only check passes by 0.0018 (0.8518 against 0.85). The status strip is 47 px. Any change that adds height to the strip fails `make ux`.
4. A prototype of cards, strip, overlays and map names passed all 104 `make ux` checks when it kept the strip near 47 px and the map names at 22 px. Evidence is in section 3.
5. Recommended build order: overlays, card frame, track strip, map names. Skip dark mode.

| Question | Recommendation |
|---|---|
| 1 Map | Keep the terrain and sprites. Add upper-case name style only if the owner wants it (phase 4). Do not shrink names. |
| 2 Pieces | Keep the painted-wood sprites. Record the decision, because DEC-29 still says flat SVG. |
| 3 Cards | Build the ink-header card frame with owner-colored side bars (phase 2). |
| 4 Tracks | Restyle the strip tiles in place. Do not add height. Do not restyle the victory track scale: it is crowded and not needed (phase 3). |
| 5 Overlays | Ink title bar and a short action ID in History (phase 1). |
| 6 Dark mode | Do not build. Update spec 08 so it matches DEC-87. |
| 7 Risks | Strip height, label size and a 4-times-repeated cascade in `styles.css`. Details in section 9. |

## 2. Evidence base

| Item | Result |
|---|---|
| `make ux` on `main` (`sim/e2e/ux.mjs`) | 104 of 104 ok |
| `make e2e` on `main` (`sim/e2e/smoke.mjs`) | 52 of 52 ok |
| `make ux` with `prototype.css` injected | 104 of 104 ok (final run) |
| Browser errors during all runs | none |
| Screenshots | 1920 by 1080, real new game, card DK-011 |

The prototype run used a copy of `ux.mjs` outside the repository. The copy injected the stylesheet before each page load and logged failures without stopping. The first prototype failed 4 checks. Those failures set the limits in section 3.

## 3. What the prototype runs taught

| Run | Change | Result |
|---|---|---|
| 1 | Strip 57 px tall, map names 16 px | 4 failures: "readable names" at 1920, 1536 and 1366 px; Map only at 1366 px (0.826) |
| 2 | Strip 53 px tall, names 22 px | 1 failure: Map only at 1366 px (0.844) |
| 3 | Strip capped at 44 px | 104 ok, but two-line tiles clipped their text |
| 4 | Strip 48 px, no clipping | 104 ok. Map only at 1366 px is 0.8505 |

1. **Strip height.** Base strip is 47 px and gives 0.8518. The prototype strip is 48 px and gives 0.8505. The margin is 0.0005. Phase 3 must hold the strip at 47 px or less.
2. **Map names.** The base size is 22 px (`styles.css:337`). The smallest on-screen name is 23.75 px at 1366 and 21.67 px at 1536 px. The check needs 18 px. A 16 px name gave 15.76 px at 1536 and failed. Names must stay near 22 px.
3. **Upper case.** The 22 px upper-case names passed the overlap and containment checks in the prototype.

## 4. Question 1: map

**What exists.** Three raster terrain images (`board-plains.webp`, `board-highland.webp`, `board-outside.webp`, 636 KB together) clipped by space paths in `Terrain.tsx`. Parchment ground, dark space borders with a light halo, Crimson Pro names, cardboard control and population counters in `Atlas.tsx`.

**Color source.**

| Area | Token driven | Hardcoded |
|---|---|---|
| Terrain | none (raster, multiply blend) | all |
| Space names and counters (`styles.css`, `Atlas.tsx`) | `--label-font` only | `#403b30`, `#f5eedc`, `#faf6e9`, `#756b59`, `#bd1f2c`, `#26734e` and more |
| Level markers (`markers.tsx`) | `--state`, `--pkk`, `--panel` | 13 hex values for chips |
| Sprites and flat fallback (`PieceIcon.tsx`) | `--token-line` | 8 hex values |
| `styles.css` overall | 128 `var(--` uses | 323 hex values |

Two State reds exist. The board and sprites use `#bd1f2c`. The COIN token `#c62828` appears only on the Home campaign cards (`styles.css:712`).

**Options.**

| Option | Gain | Cost |
|---|---|---|
| A Keep as is | Zero risk | The map stays a step ahead of the panels, so the screen looks uneven |
| B Upper-case names, ink ring on counters (mockup 4) | Closer to a printed COIN map | Wider text. Needs collision checks in dense spaces and in `board.test.tsx` |
| C Replace raster terrain with flat tinted shapes | Token driven | Loses approved art. Not recommended |

**Ink outlines.** The borders are already dark with a light halo. An added ink stroke on `.atlas-area` made no visible change in the crop. No change recommended.

**Recommendation.** Option B as a late phase, with names held at 22 px. Move the hardcoded map colors to tokens in the same change, as required by the repository rule that a new pattern replaces the old one.

## 5. Question 2: pieces and markers

1. **Spec drift.** DEC-29 and spec 08 s4.2 say flat SVG icons. The code draws painted-wood PNG sprites for State and PKK pieces (`PieceIcon.tsx`, 7 files in `sim/dist/ui/pieces`, 152 KB). Other factions keep the flat shape. No DEC records the sprites. Finding F3: draft DEC-89 in section 12.
2. **Cubes and discs.** The sprites already are cubes (Troops, Police), a cylinder (Village Guards), discs (Bases) and an octagon (Guerrillas). This matches COIN practice.
3. **Colour-blind safety.** WCAG luminance ratio of State `#bd1f2c` to PKK `#26734e` is 1.07, so lightness does not separate them. Four other cues do: piece shape, the letters T, P and G, the text plates "State" and "PKK", and the Support or Opposition words on counters. No colour-blind simulation was run. A proper simulator check is open.
4. **Option.** Darken the PKK green or lighten the State red to add a lightness gap. This touches the sprites and the faction colors in the package, so it needs an owner decision.

**Recommendation.** Keep the sprites. Add ink-bordered flat SVG only if a new faction needs one. Run a proper colour-blind check before phase 4.

## 6. Question 3: cards

**Current state.** `EventPanel.tsx` and `CardFace` show the card ID, type, title and both sides in a plain panel. The shaded side has a tan background. Pivotal text sits in `PivotalPanel.tsx`. `ActiveCards.tsx` lists Momentum and Capability cards as bullet text.

**Proposal (mockup 1).**

1. Ink header bar with a brass rule. The card ID sits in a brass tag. The card type and title follow in Oswald caps.
2. Each side has a 10 px color bar on the left. The bar color follows the side owner, State red or PKK green. The side label and owner stay as text.
3. Pivotal cards reuse the frame with a brass header. Momentum and Capability entries in Active cards become a small frame list with the same header style.

**Text width limit.** The package has 192 card sides. Median length is 92 characters. The longest is 239 (DK-054 unshaded).

| Viewport | Card width | Side limit | Long card height before and after |
|---|---|---|---|
| 1920 | 391 px | 420 px | 515 px and 512 px |
| 1366 | 311 px | 360 px | 607 px and 634 px |

At 311 px a line holds about 34 characters. The longest side needs 7 lines. Keep side padding at 12 px or less and do not add a bar wider than 10 px. At 1366 px the side panel already scrolls with a normal card (780 px of content in 632 px). The frame adds about 27 px for a long card.

**Header color.** A real COIN card carries faction order symbols in the header. This design has two factions, so an ink header is enough. A split red and green header is an option for the owner.

**Needs.** A `data-owner` attribute on each side so CSS can color the bar. The mockup hardcoded the colors for card DK-011.

**Recommendation.** Build it as phase 2.

## 7. Question 4: tracks and eligibility

**Current state.** The strip has tiles for Resources, Legitimacy and the step tracks. `TrackCard.tsx` and `Scale` already draw numbered boxes when a track has 20 steps or fewer. `ScoreTrack.tsx` draws the victory track with numbered cells. The eligibility boxes sit in `EligibilityTrack.tsx`.

**Proposal (mockup 2).**

1. Ink frame and hard shadow on each tile. Oswald caps labels. IBM Plex Mono figures.
2. Victory track: leave the scale as is. It draws 51 cells in about 1,100 px, so digits touch and flag labels collide, before and after any restyle. The closed summary (State 21/49, PKK 6/32) holds the same facts. Owner decision: keep the disclosure or remove it.
3. Eligibility boxes: ink frame, cylinder in faction color, closed boxes hatched in ink instead of tan.

**Constraint.** Strip height must stay at 47 px or less (section 3). Use `box-sizing`, `line-height` 1 and inset shadows. Do not add borders that add height.

**Not recommended.** A full printed-track layout with the victory track always open. It needs about 60 px more height and fails the Map only check at 1366 px.

**Recommendation.** Restyle in place as phase 3.

## 8. Question 5: overlays and dialogs

**Current state.** Help and History are panels with a title row and square buttons. The History action ID button shows the full 30-character ID (for example `01M8TSSNW6ZZR63T4WFBB6POKD-A1`). It is wide and says nothing to a player.

**Proposal (mockup 3).**

1. Ink title bar with the Close button on parchment. Hard shadow. Brass rule under each section heading.
2. History: the ID button shows `A2` (text after the last hyphen). The full ID moves to the tooltip. The button still opens the action.
3. Confirm dialogs and the notes bar take the same title bar and frame in the same phase.

**Checks at risk.** "Help opens below the menu bar" only. The overlay does not count in the board ratio.

**Recommendation.** Build first as phase 1. It has the lowest risk and the biggest visible gain.

## 9. Question 7: risks

| Risk | Evidence | Mitigation |
|---|---|---|
| Strip height | 1366 px margin is 0.0018 on `main` | Hold at 47 px. Re-run `make ux` at each step |
| Map name size | 16 px failed at 3 widths | Keep 22 px. Test upper case in dense spaces |
| Layout shift | Side panel at 1366 px already scrolls | Cap card padding. Check 360 px side limit |
| Cascade | `styles.css` has 752 lines. `.atlas-label` is set 4 times and `.track-card` 4 times | Merge the repeated rules in the same phase (project rule: delete the old pattern) |
| Bundle size | JS 537 KB (167 KB gzip). CSS 45.6 KB (10.6 KB gzip). Prototype CSS adds 3.9 KB raw | Negligible. No new font file needed |
| Performance | The prototype used no SVG filter, blur or drop shadow on map nodes. Frame rate was not measured | Measure before any filter on map nodes. CSS shadows stay on HTML panels |
| Assets (outside scope) | `diyarbakir-city.png` is 3.9 MB and `atlas-terrain.png` is 3.5 MB | F3: propose converting the city art to WebP like the other two cities |

**Test effort by area.**

| Area | Files that assert it | Weight |
|---|---|---|
| Map | `board.test.tsx` (569 lines), `layout.test.ts`, `navigation.test.tsx`, `ux.mjs` geometry checks | High |
| Tracks and strip | `ux.mjs` ratio checks, `smoke.mjs`, status tests | High (ratio) |
| Cards | `cards.test.tsx`, `pivotal.test.tsx` | Low |
| Overlays | `help.test.tsx`, `play.test.tsx` (History) | Low |

## 10. Question 6: dark mode

DEC-87 removed dark mode for COIN screens. Spec 08 section 1 item 7 still says "Light and dark themes through CSS variables only". The two documents disagree.

| Item to port | Count or size |
|---|---|
| Literal colors in `styles.css` | 323 hex values |
| Literal colors in board and status TSX | 38 hex values |
| Dark blocks left in `styles.css` | 2 (the media query for `:root` and the track-five cell) |
| Raster terrain | 3 WebP files that assume a light ground and a multiply blend |
| Painted sprites and city art | fixed light-ground rendering |
| Home hero | cream logo word (DEC-88) |

| Option | Scope | Size |
|---|---|---|
| A None (current) | Update spec 08 so it matches DEC-87 | XS |
| B Dark chrome only (side panel, overlays, strip) with a light map | Move chrome colors to tokens, add a dark token set | M |
| C Full dark map | Dark terrain art, sprite review, colour-blind re-check | L |

**Recommendation.** Option A. Option B would put a dark panel beside a parchment map and break the COIN look. Option C needs new art.

## 11. Phased plan

Size: XS under 3 files, S 3 to 5, M 6 to 10, L more. No time estimates.

| Phase | Scope | Files | Size | Tests to add | `make ux` risk |
|---|---|---|---|---|---|
| 1 Overlays | Ink title bar, hard shadow, short History ID, dialog and notes frame | `styles.css`, `history/HistoryDrawer.tsx` | S | History test: button text `A2`, tooltip full ID | Low. Check "Help opens below the menu bar" |
| 2 Card frame | Ink header, owner bars, Pivotal and Active cards | `event/EventPanel.tsx`, `pivotal/PivotalPanel.tsx`, `cards/ActiveCards.tsx`, `styles.css` | M | Owner attribute on each side. Long-card height test at 360 px | Medium. Side panel width and scroll at 1366 px |
| 3 Track strip | Tile frames, eligibility hatching | `status/TrackCard.tsx`, `status/StatusBar.tsx`, `status/ScoreTrack.tsx`, `faction/EligibilityTrack.tsx`, `styles.css` | M | Strip height assertion at 47 px or less | High. Map only ratio at 1366 px. Run after every edit |
| 4 Map names and tokens | Upper-case names, ink counters, hardcoded colors to tokens, merge repeated rules | `board/Atlas.tsx`, `board/markers.tsx`, `board/PieceIcon.tsx`, `styles.css` | M | Name collision test with upper case. Token assertion in place of hex checks | High. Overlap, containment, "readable names" and dense-state checks |
| 5 Dark mode | Not recommended | n/a | L | n/a | n/a |

Each phase ends with `make check`, `make test`, `make e2e`, `make ux` and a screenshot review by the owner. No phase needs a generator run. `make print` is not needed because no print source changes.

## 12. Draft decision entries

Recorded 2026-12-02 as DEC-90 to DEC-93, because DEC-89 went to the Rules area first. Draft DEC-89 is DEC-90, draft DEC-90 is DEC-91, draft DEC-91 is DEC-92 and draft DEC-92 is DEC-93. The owner waived the colour-blind check for the prototype.

| ID | Decision | Rejected alternatives | Reason | Confidence |
|---|---|---|---|---|
| DEC-89 | (Amends DEC-29 and DEC-30.) State and PKK pieces use pre-rendered painted-wood sprites. Other factions keep the flat SVG shapes from `pieces.yaml` | Flat SVG for all factions. 3D models | The sprites ship and read as COIN cubes and discs. The decision log did not record them | High |
| DEC-90 | The Play side panel and overlays use COIN frames: ink header bar, brass rule, hard shadow, owner-colored side bars on cards. The map terrain and sprites stay as they are | Restyle only the colors. Redraw the map | Panels were the last generic part of Play. The map already reads as COIN | Medium |
| DEC-91 | The status strip keeps its height at 47 px or less and map names keep 22 px. Any COIN styling must keep the 1366 px Map only check at 0.85 or more | A taller COIN strip. Smaller names | The 1366 px margin is 0.0018 on `main`. Smaller names failed at 1920, 1536 and 1366 px | High |
| DEC-92 | (Amends spec 08 section 1 item 7.) The COIN screens are parchment only. Dark mode is out of scope until the owner asks for it | Dark chrome with a light map. Full dark map | Fits DEC-87. Dark variants need about 360 color changes and new terrain art | Medium |

## 13. Two-pass review

**Pass 1: completeness and evidence.**

| Check | Result |
|---|---|
| All 7 questions answered with a recommendation | Yes |
| Measured numbers come from runs in this session | Yes (section 2) |
| Mockups use real data | Yes. Card text, scores and tracks come from the live API |
| Mockup is an exact build | No. The owner attribute and History ID are mocked. The History ID change was done by script in the browser |

**Pass 2: challenges.**

| Finding | Class | Note |
|---|---|---|
| The brief says `.coin-play` leaves the map unstyled. Terrain, sprites and counters are already COIN-like | F4 rejected as a phase. Kept as a finding | The map phase shrinks to names and tokens |
| DEC-29 and DEC-30 do not match the sprites | F3 | Draft DEC-89 |
| Spec 08 s1 item 7 and DEC-87 disagree on dark mode | F3 | Draft DEC-92 |
| Two State reds (`#bd1f2c`, `#c62828`) | F3 | Pick one token in phase 4 |
| 3.9 MB and 3.5 MB PNG files | F3 | Out of scope. Convert like the other city art |
| Colour-blind check not done | Unverified risk | Run a real simulator before phase 4 |
| Frame rate | Not measured | Measure only if a map filter is proposed |

## 14. Next step

Review [47-play-screen-mockups.html](47-play-screen-mockups.html). Then choose phases 1 to 4. Phase 1 is the safest start. Reply with the phase list and the DEC drafts to accept.
