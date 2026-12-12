# Experiment state-accept-1002650 (baseline)

Experiment hash `4b54d9cd403845a61248fa136325d59f562e3635724da4aa38e8ca967c73f08e`. Analysis version 2.

## Completion

Scheduled 400 games: complete 400. Incomplete games are not losses and are excluded from win rates.

## Condition default

State win rate per cell, 95% Wilson interval, completed games (n). Rows: State player; columns: PKK player.

| State \ PKK | P-SURV@4 | P-EXP@4 | P-ADAPT@4 | P-FLOW@2 |
|---|---|---|---|---|
| S-CON@4 | 18.0% [9.8%, 30.8%] n=50 | 30.0% [19.1%, 43.8%] n=50 | 86.0% [73.8%, 93.0%] n=50 | 18.0% [9.8%, 30.8%] n=50 |
| S-SEARCH@2 | 26.0% [15.9%, 39.6%] n=50 | 2.0% [0.4%, 10.5%] n=50 | 44.0% [31.2%, 57.7%] n=50 | 4.0% [1.1%, 13.5%] n=50 |

Equal-weight roster average (this roster only, not a human win probability): State 28.5% [24.3%, 33.0%] over 8 qualified-versus-qualified cells; seed-cluster bootstrap. Cell rates and intervals use the first play per seed.

| Cell | Margin diff mean (p10 / p50 / p90) | Early wins S/P | Threshold reached S/P | Harm > 6 S/P |
|---|---|---|---|---|
| S-CON@4 vs P-SURV@4 | -10.7 (-27 / -11 / 5) | 1/7 | 1/7 | 0/0 |
| S-CON@4 vs P-EXP@4 | -11.8 (-29 / -14 / 9) | 0/9 | 0/9 | 1/0 |
| S-CON@4 vs P-ADAPT@4 | 12.4 (-3 / 15 / 24) | 8/1 | 8/1 | 0/0 |
| S-CON@4 vs P-FLOW@2 | -16.3 (-31 / -19 / 4) | 1/2 | 1/4 | 1/0 |
| S-SEARCH@2 vs P-SURV@4 | -9.8 (-31 / -7 / 7) | 0/9 | 0/11 | 0/0 |
| S-SEARCH@2 vs P-EXP@4 | -25.4 (-36 / -28 / -15) | 1/35 | 1/35 | 0/0 |
| S-SEARCH@2 vs P-ADAPT@4 | -1.5 (-25 / -2 / 17) | 4/7 | 5/7 | 0/0 |
| S-SEARCH@2 vs P-FLOW@2 | -20.8 (-39 / -20 / -7) | 0/4 | 0/4 | 3/0 |

Review triggers (not balance pass/fail):

- S-CON@4 vs P-SURV@4 (default): State 18.0%
- S-CON@4 vs P-ADAPT@4 (default): State 86.0%
- S-CON@4 vs P-FLOW@2 (default): State 18.0%
- S-SEARCH@2 vs P-EXP@4 (default): State 2.0%
- S-SEARCH@2 vs P-FLOW@2 (default): State 4.0%
- PKK roster average 71.5% > 60%
- S-CON@4 vs P-SURV@4 (default): median margin difference -10.5
- S-CON@4 vs P-EXP@4 (default): median margin difference -14.0
- S-CON@4 vs P-ADAPT@4 (default): median margin difference 15.0
- S-CON@4 vs P-FLOW@2 (default): median margin difference -19.0
- S-SEARCH@2 vs P-EXP@4 (default): median margin difference -27.5
- S-SEARCH@2 vs P-FLOW@2 (default): median margin difference -20.0

## Scoring routes

Mean final components over 400 completed games: State Support 24.2 + Legitimacy 3.3; PKK Opposition 18.6 + domestic Bases 2.2.
State winners (114): Support 36.8, Legitimacy 3.2. PKK winners (286): Opposition 21.9, Bases 2.9.

## Review selection

Closest: default~S-CONv4~P-EXPv4~1002671~r0, default~S-CONv4~P-EXPv4~1002698~r0, default~S-CONv4~P-FLOWv2~1002650~r0, default~S-CONv4~P-SURVv4~1002693~r0, default~S-SEARCHv2~P-ADAPTv4~1002659~r0

Largest gaps: default~S-CONv4~P-SURVv4~1002681~r0, default~S-SEARCHv2~P-FLOWv2~1002661~r0, default~S-SEARCHv2~P-FLOWv2~1002651~r0, default~S-SEARCHv2~P-FLOWv2~1002690~r0, default~S-SEARCHv2~P-FLOWv2~1002677~r0

Seeded random: default~S-CONv4~P-EXPv4~1002668~r0, default~S-SEARCHv2~P-ADAPTv4~1002697~r0, default~S-CONv4~P-ADAPTv4~1002686~r0, default~S-SEARCHv2~P-FLOWv2~1002665~r0, default~S-SEARCHv2~P-SURVv4~1002690~r0

Failures: none

## Coverage ledger

76 natural, 13 fixture only, 1 not applicable, 0 unresolved.

| Mechanic | Area | Status | Games |
|---|---|---|---|
| First Propaganda skips the victory check | Victory | natural exposure | 400 |
| Win at the opening check | Victory | natural exposure | 89 |
| Both factions qualify at one check | Victory | reviewed fixture | 0 |
| Harm above six blocks an otherwise qualifying check | Victory | reviewed fixture | 0 |
| Final win with a negative margin | Victory | natural exposure | 306 |
| Equal final margins decided by Harm, then PKK | Victory | natural exposure | 7 |
| Final margin reduced by excess Harm | Victory | natural exposure | 5 |
| Rally Agitation | Political economy | natural exposure | 380 |
| Train Civic Action | Political economy | natural exposure | 400 |
| Propaganda Civic Action spending (Legitimacy cap) | Political economy | natural exposure | 400 |
| Propaganda Agitation spending | Political economy | natural exposure | 392 |
| Removal of blocking markers before a shift (Coercion, Harm, Reception) | Political economy | natural exposure | 286 |
| State Harm placed | Civilian effects | natural exposure | 348 |
| PKK Harm placed | Civilian effects | natural exposure | 107 |
| Disputed Harm placed (Cross-Border Assault) | Civilian effects | natural exposure | 172 |
| Coerce places Coercion | Civilian effects | natural exposure | 273 |
| Guard upkeep paid | Civilian effects | natural exposure | 372 |
| Guards removed for unpaid upkeep | Civilian effects | natural exposure | 257 |
| Guard Abuse (DK-006 shaded) | Civilian effects | natural exposure | 24 |
| Strike Collaborators | Civilian effects | natural exposure | 37 |
| Europe track change | Civilian effects | natural exposure | 391 |
| Harm or Coercion marker removed (Redress, Reset) | Civilian effects | natural exposure | 312 |
| Reception marker placed | Civilian effects | natural exposure | 251 |
| Displacement marker placed | Civilian effects | natural exposure | 8 |
| syria posture reaches host | Sanctuary | natural exposure | 400 |
| syria posture reaches tolerant | Sanctuary | natural exposure | 400 |
| syria posture reaches restricted | Sanctuary | natural exposure | 8 |
| syria posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| syria posture reaches aligned | Sanctuary | not applicable | 0 |
| kdp posture reaches host | Sanctuary | natural exposure | 400 |
| kdp posture reaches tolerant | Sanctuary | natural exposure | 400 |
| kdp posture reaches restricted | Sanctuary | natural exposure | 6 |
| kdp posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| kdp posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| puk posture reaches host | Sanctuary | natural exposure | 71 |
| puk posture reaches tolerant | Sanctuary | natural exposure | 400 |
| puk posture reaches restricted | Sanctuary | natural exposure | 1 |
| puk posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| puk posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| Host Pressure | Sanctuary | natural exposure | 8 |
| Diplomacy | Sanctuary | natural exposure | 19 |
| Cross-Border Sweep or Assault | Sanctuary | reviewed fixture | 0 |
| Early KDP hot pursuit (KDP Host or Tolerant) | Sanctuary | reviewed fixture | 0 |
| Operation resumed after Host Pressure (interrupted continuation) | Sanctuary | reviewed fixture | 0 |
| March into a Restricted box (+1, activates) | Sanctuary | reviewed fixture | 0 |
| Leadership flips Abroad | Sanctuary | reviewed fixture | 0 |
| Mandatory Always line on reveal (DK-003, DK-005, DK-019, DK-020) | Sequence/cards | natural exposure | 400 |
| Unshaded Event executed | Sequence/cards | natural exposure | 389 |
| Shaded Event executed | Sequence/cards | natural exposure | 396 |
| ARGK played | Sequence/cards | natural exposure | 335 |
| Pivotal window declined | Sequence/cards | natural exposure | 259 |
| Serhildan played (DK-054, from C3) | Sequence/cards | natural exposure | 281 |
| Area Domination played (DK-076, from C4) | Sequence/cards | natural exposure | 261 |
| Coercive Diplomacy on Syria played (DK-098, from C5) | Sequence/cards | reviewed fixture | 0 |
| Emergency Rule reaches OHAL Extended Powers (from C3) | Sequence/cards | natural exposure | 342 |
| Covert marker revealed | Civilian effects | natural exposure | 142 |
| Strike Collaborators after the Operation | Civilian effects | natural exposure | 15 |
| Ceasefire Declared (from C3) | Political economy | natural exposure | 264 |
| Ceasefire reaches Reciprocal Restraint | Political economy | natural exposure | 137 |
| Ceasefire breach (Restraint Broken marker and Ceasefire to None) | Political economy | natural exposure | 34 |
| State Restraint Broken marker during Declared (no breach) | Political economy | natural exposure | 150 |
| Ceasefire ended at the ceasefire step | Political economy | natural exposure | 122 |
| Legal Space opens (HEP Founded) | Political economy | natural exposure | 382 |
| Office placed | Political economy | natural exposure | 382 |
| State files a closure case | Political economy | natural exposure | 336 |
| Prosecutor files at the Office limit (line 6) | Political economy | natural exposure | 4 |
| Legal party banned (line 1) | Political economy | natural exposure | 333 |
| Successor party returns (line 2) | Political economy | natural exposure | 294 |
| Europe Ban marker placed (DK-064) | Sanctuary | natural exposure | 4 |
| Pass | Sequence/cards | natural exposure | 400 |
| Limited Op | Sequence/cards | natural exposure | 400 |
| Op Only | Sequence/cards | natural exposure | 400 |
| Op + SA | Sequence/cards | natural exposure | 400 |
| Redeploy with moves | Sequence/cards | natural exposure | 261 |
| Reset (Momentum discarded or Guerrillas flipped) | Sequence/cards | natural exposure | 400 |
| Final round skips income, Redeploy and Reset | Sequence/cards | natural exposure | 311 |
| Emergency Rule step chosen (OHAL to Normalizing or back) | Sequence/cards | natural exposure | 329 |
| Operation state.train | Sequence/cards | natural exposure | 400 |
| Operation state.garrison | Sequence/cards | natural exposure | 396 |
| Operation state.sweep | Sequence/cards | natural exposure | 400 |
| Operation state.assault | Sequence/cards | natural exposure | 400 |
| Operation pkk.rally | Sequence/cards | natural exposure | 400 |
| Operation pkk.march | Sequence/cards | natural exposure | 400 |
| Operation pkk.attack | Sequence/cards | natural exposure | 238 |
| Operation pkk.coerce | Sequence/cards | natural exposure | 273 |
| Special Activity state.air-mobility | Sequence/cards | natural exposure | 400 |
| Special Activity state.village-clearance | Sequence/cards | natural exposure | 5 |
| Special Activity state.covert-action | Sequence/cards | natural exposure | 150 |
| Special Activity pkk.ambush | Sequence/cards | natural exposure | 92 |
| Special Activity pkk.extort | Sequence/cards | natural exposure | 400 |

## Diagnostics

Pass share: State 36.4%, PKK 10.5%. Voluntary Pass share (Resources for the cheapest Operation): State 16.1%, PKK 3.8%. Longest First Eligible streak: 44 cards. Mean unused Resources at the end: State 0.4, PKK 3.8. Games with a 3-Pass streak: {"state":235,"pkk":56}. Stop-rule flags: {}.

Boxes by faction: {"state":{"limitedOp":4180,"opSa":5529,"opOnly":1865,"pass":7742,"event":1937},"pkk":{"opOnly":2963,"limitedOp":5283,"opSa":4912,"event":5408,"pass":2172}}

| Player | Card choices | Pass | Voluntary Pass | Unused Resources at the end |
|:--|--:|--:|--:|--:|
| P-ADAPT@4 | 5404 | 17.3% | 10.1% | 11.0 |
| P-EXP@4 | 4445 | 6.6% | 0.1% | 0.7 |
| P-FLOW@2 | 5552 | 7.1% | 0.0% | 0.9 |
| P-SURV@4 | 5337 | 10.2% | 4.6% | 2.7 |
| S-CON@4 | 11075 | 38.6% | 19.4% | 0.5 |
| S-SEARCH@2 | 10178 | 34.1% | 12.5% | 0.3 |

