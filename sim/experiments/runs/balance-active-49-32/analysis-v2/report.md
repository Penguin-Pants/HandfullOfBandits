# Experiment balance-active-49-32 (baseline)

Experiment hash `e070ec0ff5ec027b55e4aca81a83c22559cc5fc969a59f08792684c1fb168ed6`. Analysis version 2.

## Completion

Scheduled 800 games: complete 800. Incomplete games are not losses and are excluded from win rates.

## Condition default

State win rate per cell, 95% Wilson interval, completed games (n). Rows: State player; columns: PKK player.

| State \ PKK | P-SURV@4 | P-EXP@4 | P-ADAPT@4 | P-FLOW@2 |
|---|---|---|---|---|
| S-CON@4 | 14.0% [7.0%, 26.2%] n=50 | 18.0% [9.8%, 30.8%] n=50 | 82.0% [69.2%, 90.2%] n=50 | 6.0% [2.1%, 16.2%] n=50 |
| S-ADAPT@4 | 34.0% [22.4%, 47.8%] n=50 | 14.0% [7.0%, 26.2%] n=50 | 96.0% [86.5%, 98.9%] n=50 | 2.0% [0.4%, 10.5%] n=50 |
| S-MIL@4 | 0.0% [0.0%, 7.1%] n=50 | 12.0% [5.6%, 23.8%] n=50 | 78.0% [64.8%, 87.2%] n=50 | 0.0% [0.0%, 7.1%] n=50 |
| S-FLOW@2 | 26.0% [15.9%, 39.6%] n=50 | 18.0% [9.8%, 30.8%] n=50 | 80.0% [67.0%, 88.8%] n=50 | 12.0% [5.6%, 23.8%] n=50 |

Equal-weight roster average (this roster only, not a human win probability): State 30.8% [28.5%, 32.9%] over 16 qualified-versus-qualified cells; seed-cluster bootstrap. Cell rates and intervals use the first play per seed.

| Cell | Margin diff mean (p10 / p50 / p90) | Early wins S/P | Threshold reached S/P | Harm > 6 S/P |
|---|---|---|---|---|
| S-CON@4 vs P-SURV@4 | -12.8 (-26 / -15 / 3) | 1/11 | 1/11 | 0/0 |
| S-CON@4 vs P-EXP@4 | -13.9 (-29 / -16 / 4) | 0/10 | 0/10 | 1/0 |
| S-CON@4 vs P-ADAPT@4 | 10.4 (-8 / 14 / 23) | 6/0 | 7/0 | 0/0 |
| S-CON@4 vs P-FLOW@2 | -18.1 (-33 / -17 / -5) | 1/2 | 1/3 | 1/0 |
| S-ADAPT@4 vs P-SURV@4 | -7.1 (-27 / -7 / 10) | 0/2 | 0/2 | 2/0 |
| S-ADAPT@4 vs P-EXP@4 | -12.8 (-30 / -10 / 1) | 0/6 | 0/6 | 4/0 |
| S-ADAPT@4 vs P-ADAPT@4 | 15.6 (6 / 18 / 24) | 10/0 | 10/0 | 0/0 |
| S-ADAPT@4 vs P-FLOW@2 | -18.1 (-27 / -18 / -11) | 0/0 | 0/1 | 10/0 |
| S-MIL@4 vs P-SURV@4 | -18.8 (-31 / -20 / -3) | 0/7 | 0/9 | 2/0 |
| S-MIL@4 vs P-EXP@4 | -15.7 (-34 / -15 / 0) | 0/11 | 0/11 | 2/0 |
| S-MIL@4 vs P-ADAPT@4 | 4.4 (-14 / 8 / 18) | 2/3 | 2/3 | 0/0 |
| S-MIL@4 vs P-FLOW@2 | -22.9 (-33 / -21 / -13) | 0/1 | 0/2 | 7/0 |
| S-FLOW@2 vs P-SURV@4 | -7.6 (-21 / -10 / 8) | 0/0 | 0/1 | 0/0 |
| S-FLOW@2 vs P-EXP@4 | -9.2 (-25 / -9 / 5) | 1/2 | 1/2 | 0/0 |
| S-FLOW@2 vs P-ADAPT@4 | 10.3 (-4 / 14 / 21) | 8/1 | 8/1 | 0/0 |
| S-FLOW@2 vs P-FLOW@2 | -14.5 (-31 / -14 / 2) | 0/1 | 0/2 | 1/0 |

Review triggers (not balance pass/fail):

- S-CON@4 vs P-SURV@4 (default): State 14.0%
- S-CON@4 vs P-EXP@4 (default): State 18.0%
- S-CON@4 vs P-ADAPT@4 (default): State 82.0%
- S-CON@4 vs P-FLOW@2 (default): State 6.0%
- S-ADAPT@4 vs P-EXP@4 (default): State 14.0%
- S-ADAPT@4 vs P-ADAPT@4 (default): State 96.0%
- S-ADAPT@4 vs P-FLOW@2 (default): State 2.0%
- S-MIL@4 vs P-SURV@4 (default): State 0.0%
- S-MIL@4 vs P-EXP@4 (default): State 12.0%
- S-MIL@4 vs P-FLOW@2 (default): State 0.0%
- S-FLOW@2 vs P-EXP@4 (default): State 18.0%
- S-FLOW@2 vs P-ADAPT@4 (default): State 80.0%
- S-FLOW@2 vs P-FLOW@2 (default): State 12.0%
- PKK roster average 69.3% > 60%
- S-CON@4 vs P-SURV@4 (default): median margin difference -14.5
- S-CON@4 vs P-EXP@4 (default): median margin difference -15.5
- S-CON@4 vs P-ADAPT@4 (default): median margin difference 13.5
- S-CON@4 vs P-FLOW@2 (default): median margin difference -17.0
- S-ADAPT@4 vs P-EXP@4 (default): median margin difference -10.0
- S-ADAPT@4 vs P-ADAPT@4 (default): median margin difference 17.5
- S-ADAPT@4 vs P-FLOW@2 (default): median margin difference -18.0
- S-MIL@4 vs P-SURV@4 (default): median margin difference -20.0
- S-MIL@4 vs P-EXP@4 (default): median margin difference -14.5
- S-MIL@4 vs P-FLOW@2 (default): median margin difference -21.0
- S-FLOW@2 vs P-SURV@4 (default): median margin difference -10.0
- S-FLOW@2 vs P-ADAPT@4 (default): median margin difference 13.5
- S-FLOW@2 vs P-FLOW@2 (default): median margin difference -13.5

## Scoring routes

Mean final components over 800 completed games: State Support 24.6 + Legitimacy 2.7; PKK Opposition 16.6 + domestic Bases 1.7.
State winners (246): Support 36.6, Legitimacy 3.2. PKK winners (554): Opposition 19.5, Bases 2.3.

## Review selection

Closest: default~S-ADAPTv4~P-EXPv4~1002619~r0, default~S-CONv4~P-FLOWv2~1002614~r0, default~S-CONv4~P-SURVv4~1002603~r0, default~S-CONv4~P-SURVv4~1002637~r0, default~S-FLOWv2~P-ADAPTv4~1002601~r0

Largest gaps: default~S-MILv4~P-FLOWv2~1002617~r0, default~S-CONv4~P-FLOWv2~1002618~r0, default~S-CONv4~P-FLOWv2~1002626~r0, default~S-MILv4~P-FLOWv2~1002626~r0, default~S-MILv4~P-SURVv4~1002624~r0

Seeded random: default~S-MILv4~P-EXPv4~1002646~r0, default~S-MILv4~P-EXPv4~1002608~r0, default~S-CONv4~P-FLOWv2~1002606~r0, default~S-FLOWv2~P-FLOWv2~1002648~r0, default~S-MILv4~P-ADAPTv4~1002622~r0

Failures: none

## Coverage ledger

81 natural, 8 fixture only, 1 not applicable, 0 unresolved.

| Mechanic | Area | Status | Games |
|---|---|---|---|
| First Propaganda skips the victory check | Victory | natural exposure | 800 |
| Win at the opening check | Victory | natural exposure | 86 |
| Both factions qualify at one check | Victory | reviewed fixture | 0 |
| Harm above six blocks an otherwise qualifying check | Victory | reviewed fixture | 0 |
| Final win with a negative margin | Victory | natural exposure | 706 |
| Equal final margins decided by Harm, then PKK | Victory | natural exposure | 15 |
| Final margin reduced by excess Harm | Victory | natural exposure | 29 |
| Rally Agitation | Political economy | natural exposure | 771 |
| Train Civic Action | Political economy | natural exposure | 796 |
| Propaganda Civic Action spending (Legitimacy cap) | Political economy | natural exposure | 800 |
| Propaganda Agitation spending | Political economy | natural exposure | 772 |
| Removal of blocking markers before a shift (Coercion, Harm, Reception) | Political economy | natural exposure | 632 |
| State Harm placed | Civilian effects | natural exposure | 743 |
| PKK Harm placed | Civilian effects | natural exposure | 140 |
| Disputed Harm placed (Cross-Border Assault) | Civilian effects | natural exposure | 405 |
| Coerce places Coercion | Civilian effects | natural exposure | 555 |
| Guard upkeep paid | Civilian effects | natural exposure | 748 |
| Guards removed for unpaid upkeep | Civilian effects | natural exposure | 429 |
| Guard Abuse (DK-006 shaded) | Civilian effects | natural exposure | 49 |
| Strike Collaborators | Civilian effects | natural exposure | 61 |
| Europe track change | Civilian effects | natural exposure | 793 |
| Harm or Coercion marker removed (Redress, Reset) | Civilian effects | natural exposure | 634 |
| Reception marker placed | Civilian effects | natural exposure | 494 |
| Displacement marker placed | Civilian effects | natural exposure | 6 |
| syria posture reaches host | Sanctuary | natural exposure | 800 |
| syria posture reaches tolerant | Sanctuary | natural exposure | 800 |
| syria posture reaches restricted | Sanctuary | natural exposure | 35 |
| syria posture reaches hostile | Sanctuary | natural exposure | 113 |
| syria posture reaches aligned | Sanctuary | not applicable | 0 |
| kdp posture reaches host | Sanctuary | natural exposure | 800 |
| kdp posture reaches tolerant | Sanctuary | natural exposure | 800 |
| kdp posture reaches restricted | Sanctuary | natural exposure | 5 |
| kdp posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| kdp posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| puk posture reaches host | Sanctuary | natural exposure | 164 |
| puk posture reaches tolerant | Sanctuary | natural exposure | 800 |
| puk posture reaches restricted | Sanctuary | natural exposure | 1 |
| puk posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| puk posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| Host Pressure | Sanctuary | natural exposure | 11 |
| Diplomacy | Sanctuary | natural exposure | 9 |
| Cross-Border Sweep or Assault | Sanctuary | natural exposure | 1 |
| Early KDP hot pursuit (KDP Host or Tolerant) | Sanctuary | natural exposure | 1 |
| Operation resumed after Host Pressure (interrupted continuation) | Sanctuary | reviewed fixture | 0 |
| March into a Restricted box (+1, activates) | Sanctuary | reviewed fixture | 0 |
| Leadership flips Abroad | Sanctuary | natural exposure | 113 |
| Mandatory Always line on reveal (DK-003, DK-005, DK-019, DK-020) | Sequence/cards | natural exposure | 800 |
| Unshaded Event executed | Sequence/cards | natural exposure | 783 |
| Shaded Event executed | Sequence/cards | natural exposure | 796 |
| ARGK played | Sequence/cards | natural exposure | 553 |
| Pivotal window declined | Sequence/cards | natural exposure | 499 |
| Serhildan played (DK-054, from C3) | Sequence/cards | natural exposure | 606 |
| Area Domination played (DK-076, from C4) | Sequence/cards | natural exposure | 441 |
| Coercive Diplomacy on Syria played (DK-098, from C5) | Sequence/cards | natural exposure | 112 |
| Emergency Rule reaches OHAL Extended Powers (from C3) | Sequence/cards | natural exposure | 574 |
| Covert marker revealed | Civilian effects | natural exposure | 440 |
| Strike Collaborators after the Operation | Civilian effects | natural exposure | 21 |
| Ceasefire Declared (from C3) | Political economy | natural exposure | 564 |
| Ceasefire reaches Reciprocal Restraint | Political economy | natural exposure | 290 |
| Ceasefire breach (Restraint Broken marker and Ceasefire to None) | Political economy | natural exposure | 84 |
| State Restraint Broken marker during Declared (no breach) | Political economy | natural exposure | 331 |
| Ceasefire ended at the ceasefire step | Political economy | natural exposure | 259 |
| Legal Space opens (HEP Founded) | Political economy | natural exposure | 790 |
| Office placed | Political economy | natural exposure | 790 |
| State files a closure case | Political economy | natural exposure | 554 |
| Prosecutor files at the Office limit (line 6) | Political economy | natural exposure | 191 |
| Legal party banned (line 1) | Political economy | natural exposure | 719 |
| Successor party returns (line 2) | Political economy | natural exposure | 511 |
| Europe Ban marker placed (DK-064) | Sanctuary | natural exposure | 8 |
| Pass | Sequence/cards | natural exposure | 800 |
| Limited Op | Sequence/cards | natural exposure | 800 |
| Op Only | Sequence/cards | natural exposure | 800 |
| Op + SA | Sequence/cards | natural exposure | 800 |
| Redeploy with moves | Sequence/cards | natural exposure | 522 |
| Reset (Momentum discarded or Guerrillas flipped) | Sequence/cards | natural exposure | 800 |
| Final round skips income, Redeploy and Reset | Sequence/cards | natural exposure | 714 |
| Emergency Rule step chosen (OHAL to Normalizing or back) | Sequence/cards | natural exposure | 750 |
| Operation state.train | Sequence/cards | natural exposure | 799 |
| Operation state.garrison | Sequence/cards | natural exposure | 776 |
| Operation state.sweep | Sequence/cards | natural exposure | 794 |
| Operation state.assault | Sequence/cards | natural exposure | 800 |
| Operation pkk.rally | Sequence/cards | natural exposure | 800 |
| Operation pkk.march | Sequence/cards | natural exposure | 800 |
| Operation pkk.attack | Sequence/cards | natural exposure | 450 |
| Operation pkk.coerce | Sequence/cards | natural exposure | 555 |
| Special Activity state.air-mobility | Sequence/cards | natural exposure | 800 |
| Special Activity state.village-clearance | Sequence/cards | natural exposure | 5 |
| Special Activity state.covert-action | Sequence/cards | natural exposure | 459 |
| Special Activity pkk.ambush | Sequence/cards | natural exposure | 171 |
| Special Activity pkk.extort | Sequence/cards | natural exposure | 800 |

## Diagnostics

Pass share: State 36.8%, PKK 11.6%. Voluntary Pass share (Resources for the cheapest Operation): State 19.4%, PKK 4.8%. Longest First Eligible streak: 52 cards. Mean unused Resources at the end: State 0.5, PKK 4.2. Games with a 3-Pass streak: {"state":566,"pkk":158}. Stop-rule flags: {}.

Boxes by faction: {"state":{"limitedOp":9104,"opSa":12226,"event":3460,"pass":16355,"opOnly":3352},"pkk":{"opOnly":6149,"limitedOp":10677,"opSa":10350,"pass":5037,"event":11330}}

| Player | Card choices | Pass | Voluntary Pass | Unused Resources at the end |
|:--|--:|--:|--:|--:|
| P-ADAPT@4 | 11004 | 21.2% | 14.3% | 14.1 |
| P-EXP@4 | 10594 | 7.2% | 0.0% | 0.5 |
| P-FLOW@2 | 11087 | 7.1% | 0.0% | 0.5 |
| P-SURV@4 | 10858 | 10.6% | 4.7% | 1.9 |
| S-ADAPT@4 | 11301 | 35.2% | 25.8% | 0.5 |
| S-CON@4 | 10871 | 37.6% | 18.4% | 0.4 |
| S-FLOW@2 | 11345 | 39.5% | 18.7% | 0.6 |
| S-MIL@4 | 10980 | 34.8% | 14.4% | 0.7 |

