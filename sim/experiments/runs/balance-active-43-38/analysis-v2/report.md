# Experiment balance-active-43-38 (baseline)

Experiment hash `971806ab2d4a60d748a35045a0d58c54c5d8642c4e4cdd7b183acdaa64f143c9`. Analysis version 2.

Setup variant `dd25-thresholds-43-38`. The players were qualified on the baseline package, not on this variant (designer decision V-2).

## Completion

Scheduled 800 games: complete 800. Incomplete games are not losses and are excluded from win rates.

## Condition default

State win rate per cell, 95% Wilson interval, completed games (n). Rows: State player; columns: PKK player.

| State \ PKK | P-SURV@4 | P-EXP@4 | P-ADAPT@4 | P-FLOW@2 |
|---|---|---|---|---|
| S-CON@4 | 64.0% [50.1%, 75.9%] n=50 | 48.0% [34.8%, 61.5%] n=50 | 96.0% [86.5%, 98.9%] n=50 | 28.0% [17.5%, 41.7%] n=50 |
| S-ADAPT@4 | 66.0% [52.2%, 77.6%] n=50 | 66.0% [52.2%, 77.6%] n=50 | 98.0% [89.5%, 99.6%] n=50 | 32.0% [20.8%, 45.8%] n=50 |
| S-MIL@4 | 26.0% [15.9%, 39.6%] n=50 | 48.0% [34.8%, 61.5%] n=50 | 88.0% [76.2%, 94.4%] n=50 | 34.0% [22.4%, 47.8%] n=50 |
| S-FLOW@2 | 48.0% [34.8%, 61.5%] n=50 | 48.0% [34.8%, 61.5%] n=50 | 94.0% [83.8%, 97.9%] n=50 | 46.0% [33.0%, 59.6%] n=50 |

Equal-weight roster average (this roster only, not a human win probability): State 58.1% [54.9%, 61.1%] over 16 qualified-versus-qualified cells; seed-cluster bootstrap. Cell rates and intervals use the first play per seed.

| Cell | Margin diff mean (p10 / p50 / p90) | Early wins S/P | Threshold reached S/P | Harm > 6 S/P |
|---|---|---|---|---|
| S-CON@4 vs P-SURV@4 | 5.2 (-13 / 6 / 23) | 8/1 | 8/1 | 0/0 |
| S-CON@4 vs P-EXP@4 | -1.8 (-22 / -2 / 16) | 0/3 | 0/3 | 0/1 |
| S-CON@4 vs P-ADAPT@4 | 22.2 (13 / 25 / 30) | 24/0 | 24/0 | 0/0 |
| S-CON@4 vs P-FLOW@2 | -6.1 (-21 / -10 / 14) | 4/0 | 4/0 | 3/0 |
| S-ADAPT@4 vs P-SURV@4 | 4.8 (-11 / 5 / 19) | 3/0 | 4/0 | 2/0 |
| S-ADAPT@4 vs P-EXP@4 | 1.9 (-13 / 3 / 14) | 1/1 | 1/1 | 4/0 |
| S-ADAPT@4 vs P-ADAPT@4 | 25.5 (16 / 26 / 34) | 26/0 | 28/0 | 0/0 |
| S-ADAPT@4 vs P-FLOW@2 | -3.3 (-13 / -5 / 8) | 0/0 | 0/0 | 15/0 |
| S-MIL@4 vs P-SURV@4 | -6.1 (-20 / -8 / 15) | 3/3 | 3/3 | 3/0 |
| S-MIL@4 vs P-EXP@4 | -1.8 (-22 / 0 / 16) | 0/4 | 0/4 | 0/0 |
| S-MIL@4 vs P-ADAPT@4 | 16.0 (-4 / 19 / 26) | 7/0 | 8/0 | 0/0 |
| S-MIL@4 vs P-FLOW@2 | -5.0 (-20 / -7 / 11) | 0/0 | 0/0 | 11/0 |
| S-FLOW@2 vs P-SURV@4 | -0.3 (-16 / 0 / 12) | 2/0 | 2/0 | 0/0 |
| S-FLOW@2 vs P-EXP@4 | 1.2 (-17 / 0 / 20) | 0/2 | 0/3 | 0/0 |
| S-FLOW@2 vs P-ADAPT@4 | 21.7 (7 / 25 / 31) | 21/0 | 22/0 | 0/0 |
| S-FLOW@2 vs P-FLOW@2 | 2.1 (-16 / -1 / 25) | 4/0 | 5/0 | 2/0 |

Review triggers (not balance pass/fail):

- S-CON@4 vs P-ADAPT@4 (default): State 96.0%
- S-ADAPT@4 vs P-ADAPT@4 (default): State 98.0%
- S-MIL@4 vs P-ADAPT@4 (default): State 88.0%
- S-FLOW@2 vs P-ADAPT@4 (default): State 94.0%
- S-CON@4 vs P-ADAPT@4 (default): median margin difference 25.0
- S-CON@4 vs P-FLOW@2 (default): median margin difference -10.0
- S-ADAPT@4 vs P-ADAPT@4 (default): median margin difference 26.0
- S-MIL@4 vs P-ADAPT@4 (default): median margin difference 19.0
- S-FLOW@2 vs P-ADAPT@4 (default): median margin difference 24.5

## Scoring routes

Mean final components over 800 completed games: State Support 25.0 + Legitimacy 3.0; PKK Opposition 16.4 + domestic Bases 1.5.
State winners (465): Support 31.0, Legitimacy 3.6. PKK winners (335): Opposition 21.7, Bases 2.6.

## Review selection

Closest: default~S-ADAPTv4~P-EXPv4~1002602~r0, default~S-ADAPTv4~P-EXPv4~1002604~r0, default~S-ADAPTv4~P-EXPv4~1002638~r0, default~S-ADAPTv4~P-FLOWv2~1002608~r0, default~S-ADAPTv4~P-SURVv4~1002640~r0

Largest gaps: default~S-ADAPTv4~P-EXPv4~1002621~r0, default~S-ADAPTv4~P-ADAPTv4~1002609~r0, default~S-MILv4~P-FLOWv2~1002605~r0, default~S-ADAPTv4~P-ADAPTv4~1002636~r0, default~S-ADAPTv4~P-ADAPTv4~1002618~r0

Seeded random: default~S-MILv4~P-EXPv4~1002646~r0, default~S-MILv4~P-EXPv4~1002608~r0, default~S-CONv4~P-FLOWv2~1002606~r0, default~S-FLOWv2~P-FLOWv2~1002648~r0, default~S-MILv4~P-ADAPTv4~1002622~r0

Failures: none

## Coverage ledger

79 natural, 10 fixture only, 1 not applicable, 0 unresolved.

| Mechanic | Area | Status | Games |
|---|---|---|---|
| First Propaganda skips the victory check | Victory | natural exposure | 800 |
| Win at the opening check | Victory | natural exposure | 117 |
| Both factions qualify at one check | Victory | reviewed fixture | 0 |
| Harm above six blocks an otherwise qualifying check | Victory | reviewed fixture | 0 |
| Final win with a negative margin | Victory | natural exposure | 676 |
| Equal final margins decided by Harm, then PKK | Victory | natural exposure | 20 |
| Final margin reduced by excess Harm | Victory | natural exposure | 41 |
| Rally Agitation | Political economy | natural exposure | 756 |
| Train Civic Action | Political economy | natural exposure | 797 |
| Propaganda Civic Action spending (Legitimacy cap) | Political economy | natural exposure | 800 |
| Propaganda Agitation spending | Political economy | natural exposure | 771 |
| Removal of blocking markers before a shift (Coercion, Harm, Reception) | Political economy | natural exposure | 651 |
| State Harm placed | Civilian effects | natural exposure | 747 |
| PKK Harm placed | Civilian effects | natural exposure | 152 |
| Disputed Harm placed (Cross-Border Assault) | Civilian effects | natural exposure | 420 |
| Coerce places Coercion | Civilian effects | natural exposure | 569 |
| Guard upkeep paid | Civilian effects | natural exposure | 745 |
| Guards removed for unpaid upkeep | Civilian effects | natural exposure | 388 |
| Guard Abuse (DK-006 shaded) | Civilian effects | natural exposure | 42 |
| Strike Collaborators | Civilian effects | natural exposure | 65 |
| Europe track change | Civilian effects | natural exposure | 800 |
| Harm or Coercion marker removed (Redress, Reset) | Civilian effects | natural exposure | 657 |
| Reception marker placed | Civilian effects | natural exposure | 507 |
| Displacement marker placed | Civilian effects | natural exposure | 1 |
| syria posture reaches host | Sanctuary | natural exposure | 800 |
| syria posture reaches tolerant | Sanctuary | natural exposure | 800 |
| syria posture reaches restricted | Sanctuary | natural exposure | 20 |
| syria posture reaches hostile | Sanctuary | natural exposure | 116 |
| syria posture reaches aligned | Sanctuary | not applicable | 0 |
| kdp posture reaches host | Sanctuary | natural exposure | 800 |
| kdp posture reaches tolerant | Sanctuary | natural exposure | 800 |
| kdp posture reaches restricted | Sanctuary | natural exposure | 12 |
| kdp posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| kdp posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| puk posture reaches host | Sanctuary | natural exposure | 178 |
| puk posture reaches tolerant | Sanctuary | natural exposure | 800 |
| puk posture reaches restricted | Sanctuary | reviewed fixture | 0 |
| puk posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| puk posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| Host Pressure | Sanctuary | natural exposure | 9 |
| Diplomacy | Sanctuary | natural exposure | 11 |
| Cross-Border Sweep or Assault | Sanctuary | reviewed fixture | 0 |
| Early KDP hot pursuit (KDP Host or Tolerant) | Sanctuary | reviewed fixture | 0 |
| Operation resumed after Host Pressure (interrupted continuation) | Sanctuary | natural exposure | 4 |
| March into a Restricted box (+1, activates) | Sanctuary | reviewed fixture | 0 |
| Leadership flips Abroad | Sanctuary | natural exposure | 116 |
| Mandatory Always line on reveal (DK-003, DK-005, DK-019, DK-020) | Sequence/cards | natural exposure | 800 |
| Unshaded Event executed | Sequence/cards | natural exposure | 786 |
| Shaded Event executed | Sequence/cards | natural exposure | 800 |
| ARGK played | Sequence/cards | natural exposure | 547 |
| Pivotal window declined | Sequence/cards | natural exposure | 518 |
| Serhildan played (DK-054, from C3) | Sequence/cards | natural exposure | 614 |
| Area Domination played (DK-076, from C4) | Sequence/cards | natural exposure | 454 |
| Coercive Diplomacy on Syria played (DK-098, from C5) | Sequence/cards | natural exposure | 115 |
| Emergency Rule reaches OHAL Extended Powers (from C3) | Sequence/cards | natural exposure | 593 |
| Covert marker revealed | Civilian effects | natural exposure | 437 |
| Strike Collaborators after the Operation | Civilian effects | natural exposure | 22 |
| Ceasefire Declared (from C3) | Political economy | natural exposure | 555 |
| Ceasefire reaches Reciprocal Restraint | Political economy | natural exposure | 291 |
| Ceasefire breach (Restraint Broken marker and Ceasefire to None) | Political economy | natural exposure | 63 |
| State Restraint Broken marker during Declared (no breach) | Political economy | natural exposure | 280 |
| Ceasefire ended at the ceasefire step | Political economy | natural exposure | 260 |
| Legal Space opens (HEP Founded) | Political economy | natural exposure | 796 |
| Office placed | Political economy | natural exposure | 796 |
| State files a closure case | Political economy | natural exposure | 575 |
| Prosecutor files at the Office limit (line 6) | Political economy | natural exposure | 182 |
| Legal party banned (line 1) | Political economy | natural exposure | 712 |
| Successor party returns (line 2) | Political economy | natural exposure | 512 |
| Europe Ban marker placed (DK-064) | Sanctuary | natural exposure | 6 |
| Pass | Sequence/cards | natural exposure | 800 |
| Limited Op | Sequence/cards | natural exposure | 800 |
| Op Only | Sequence/cards | natural exposure | 800 |
| Op + SA | Sequence/cards | natural exposure | 800 |
| Redeploy with moves | Sequence/cards | natural exposure | 541 |
| Reset (Momentum discarded or Guerrillas flipped) | Sequence/cards | natural exposure | 800 |
| Final round skips income, Redeploy and Reset | Sequence/cards | natural exposure | 683 |
| Emergency Rule step chosen (OHAL to Normalizing or back) | Sequence/cards | natural exposure | 765 |
| Operation state.train | Sequence/cards | natural exposure | 800 |
| Operation state.garrison | Sequence/cards | natural exposure | 778 |
| Operation state.sweep | Sequence/cards | natural exposure | 793 |
| Operation state.assault | Sequence/cards | natural exposure | 800 |
| Operation pkk.rally | Sequence/cards | natural exposure | 800 |
| Operation pkk.march | Sequence/cards | natural exposure | 800 |
| Operation pkk.attack | Sequence/cards | natural exposure | 445 |
| Operation pkk.coerce | Sequence/cards | natural exposure | 569 |
| Special Activity state.air-mobility | Sequence/cards | natural exposure | 800 |
| Special Activity state.village-clearance | Sequence/cards | natural exposure | 1 |
| Special Activity state.covert-action | Sequence/cards | natural exposure | 446 |
| Special Activity pkk.ambush | Sequence/cards | natural exposure | 160 |
| Special Activity pkk.extort | Sequence/cards | natural exposure | 800 |

## Diagnostics

Pass share: State 36.9%, PKK 11.4%. Voluntary Pass share (Resources for the cheapest Operation): State 19.1%, PKK 4.4%. Longest First Eligible streak: 47 cards. Mean unused Resources at the end: State 0.6, PKK 4.0. Games with a 3-Pass streak: {"state":570,"pkk":136}. Stop-rule flags: {"rule 4":7}.

Boxes by faction: {"state":{"limitedOp":9036,"opSa":12122,"opOnly":3501,"pass":16484,"event":3554},"pkk":{"opOnly":6146,"limitedOp":10995,"event":11200,"opSa":10528,"pass":4986}}

| Player | Card choices | Pass | Voluntary Pass | Unused Resources at the end |
|:--|--:|--:|--:|--:|
| P-ADAPT@4 | 10759 | 20.5% | 13.2% | 13.4 |
| P-EXP@4 | 11036 | 7.3% | 0.0% | 0.4 |
| P-FLOW@2 | 11012 | 7.3% | 0.0% | 0.5 |
| P-SURV@4 | 11048 | 10.6% | 4.4% | 1.8 |
| S-ADAPT@4 | 11317 | 35.3% | 25.7% | 0.7 |
| S-CON@4 | 10952 | 38.0% | 18.8% | 0.5 |
| S-FLOW@2 | 11181 | 39.6% | 17.4% | 0.6 |
| S-MIL@4 | 11247 | 34.7% | 14.6% | 0.7 |

