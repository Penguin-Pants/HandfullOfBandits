# Experiment state-screen-7201 (development)

Experiment hash `a713544211b53749d116a76fb7ba71c43880141781d80aa4defbcde59f4bbef9`. Analysis version 2.

## Completion

Scheduled 240 games: complete 240. Incomplete games are not losses and are excluded from win rates.

## Condition default

State win rate per cell, 95% Wilson interval, completed games (n). Rows: State player; columns: PKK player.

| State \ PKK | P-SURV@4 | P-FLOW@2 |
|---|---|---|
| S-CON@4 | 6.7% [1.8%, 21.3%] n=30 | 6.7% [1.8%, 21.3%] n=30 |
| S-SEARCH@2 | 30.0% [16.7%, 47.9%] n=30 | 3.3% [0.6%, 16.7%] n=30 |
| S-CON@8 | 6.7% [1.8%, 21.3%] n=30 | 13.3% [5.3%, 29.7%] n=30 |
| S-CON@9 | 16.7% [7.3%, 33.6%] n=30 | 10.0% [3.5%, 25.6%] n=30 |

Equal-weight roster average (this roster only, not a human win probability): State 11.7% [7.9%, 16.2%] over 8 qualified-versus-qualified cells; seed-cluster bootstrap. Cell rates and intervals use the first play per seed.

| Cell | Margin diff mean (p10 / p50 / p90) | Early wins S/P | Threshold reached S/P | Harm > 6 S/P |
|---|---|---|---|---|
| S-CON@4 vs P-SURV@4 | -11.6 (-23 / -13 / -1) | 0/3 | 0/3 | 0/0 |
| S-CON@4 vs P-FLOW@2 | -17.4 (-33 / -17 / -4) | 1/1 | 1/2 | 1/0 |
| S-SEARCH@2 vs P-SURV@4 | -10.0 (-28 / -13 / 6) | 1/4 | 1/4 | 0/0 |
| S-SEARCH@2 vs P-FLOW@2 | -23.8 (-39 / -24 / -11) | 0/1 | 0/1 | 1/0 |
| S-CON@8 vs P-SURV@4 | -13.0 (-22 / -12 / -5) | 0/5 | 0/5 | 0/0 |
| S-CON@8 vs P-FLOW@2 | -14.7 (-32 / -17 / 1) | 1/1 | 1/1 | 0/0 |
| S-CON@9 vs P-SURV@4 | -11.1 (-27 / -12 / 8) | 2/6 | 2/6 | 0/0 |
| S-CON@9 vs P-FLOW@2 | -18.7 (-31 / -21 / -2) | 0/2 | 0/2 | 1/0 |

Review triggers (not balance pass/fail):

- S-CON@4 vs P-SURV@4 (default): State 6.7%
- S-CON@4 vs P-FLOW@2 (default): State 6.7%
- S-SEARCH@2 vs P-FLOW@2 (default): State 3.3%
- S-CON@8 vs P-SURV@4 (default): State 6.7%
- S-CON@8 vs P-FLOW@2 (default): State 13.3%
- S-CON@9 vs P-SURV@4 (default): State 16.7%
- S-CON@9 vs P-FLOW@2 (default): State 10.0%
- PKK roster average 88.3% > 60%
- S-CON@4 vs P-SURV@4 (default): median margin difference -13.0
- S-CON@4 vs P-FLOW@2 (default): median margin difference -17.0
- S-SEARCH@2 vs P-SURV@4 (default): median margin difference -13.0
- S-SEARCH@2 vs P-FLOW@2 (default): median margin difference -24.0
- S-CON@8 vs P-SURV@4 (default): median margin difference -12.0
- S-CON@8 vs P-FLOW@2 (default): median margin difference -16.5
- S-CON@9 vs P-SURV@4 (default): median margin difference -12.0
- S-CON@9 vs P-FLOW@2 (default): median margin difference -21.0

## Scoring routes

Mean final components over 240 completed games: State Support 22.1 + Legitimacy 2.4; PKK Opposition 19.3 + domestic Bases 3.1.
State winners (28): Support 35.0, Legitimacy 4.5. PKK winners (212): Opposition 20.2, Bases 3.3.

## Review selection

Closest: default~S-CONv4~P-FLOWv2~7201~r0, default~S-CONv4~P-SURVv4~7213~r0, default~S-CONv8~P-FLOWv2~7210~r0, default~S-CONv8~P-FLOWv2~7230~r0, default~S-CONv4~P-SURVv4~7216~r0

Largest gaps: default~S-SEARCHv2~P-FLOWv2~7228~r0, default~S-CONv9~P-FLOWv2~7214~r0, default~S-SEARCHv2~P-FLOWv2~7215~r0, default~S-SEARCHv2~P-FLOWv2~7219~r0, default~S-CONv4~P-FLOWv2~7203~r0

Seeded random: default~S-CONv4~P-FLOWv2~7213~r0, default~S-CONv4~P-FLOWv2~7229~r0, default~S-SEARCHv2~P-FLOWv2~7223~r0, default~S-SEARCHv2~P-SURVv4~7201~r0, default~S-CONv9~P-FLOWv2~7205~r0

Failures: none

## Coverage ledger

77 natural, 12 fixture only, 1 not applicable, 0 unresolved.

| Mechanic | Area | Status | Games |
|---|---|---|---|
| First Propaganda skips the victory check | Victory | natural exposure | 240 |
| Win at the opening check | Victory | natural exposure | 28 |
| Both factions qualify at one check | Victory | reviewed fixture | 0 |
| Harm above six blocks an otherwise qualifying check | Victory | reviewed fixture | 0 |
| Final win with a negative margin | Victory | natural exposure | 211 |
| Equal final margins decided by Harm, then PKK | Victory | natural exposure | 4 |
| Final margin reduced by excess Harm | Victory | natural exposure | 3 |
| Rally Agitation | Political economy | natural exposure | 219 |
| Train Civic Action | Political economy | natural exposure | 240 |
| Propaganda Civic Action spending (Legitimacy cap) | Political economy | natural exposure | 240 |
| Propaganda Agitation spending | Political economy | natural exposure | 239 |
| Removal of blocking markers before a shift (Coercion, Harm, Reception) | Political economy | natural exposure | 179 |
| State Harm placed | Civilian effects | natural exposure | 218 |
| PKK Harm placed | Civilian effects | natural exposure | 55 |
| Disputed Harm placed (Cross-Border Assault) | Civilian effects | natural exposure | 128 |
| Coerce places Coercion | Civilian effects | natural exposure | 166 |
| Guard upkeep paid | Civilian effects | natural exposure | 231 |
| Guards removed for unpaid upkeep | Civilian effects | natural exposure | 165 |
| Guard Abuse (DK-006 shaded) | Civilian effects | natural exposure | 31 |
| Strike Collaborators | Civilian effects | natural exposure | 16 |
| Europe track change | Civilian effects | natural exposure | 239 |
| Harm or Coercion marker removed (Redress, Reset) | Civilian effects | natural exposure | 184 |
| Reception marker placed | Civilian effects | natural exposure | 167 |
| Displacement marker placed | Civilian effects | natural exposure | 1 |
| syria posture reaches host | Sanctuary | natural exposure | 240 |
| syria posture reaches tolerant | Sanctuary | natural exposure | 240 |
| syria posture reaches restricted | Sanctuary | natural exposure | 2 |
| syria posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| syria posture reaches aligned | Sanctuary | not applicable | 0 |
| kdp posture reaches host | Sanctuary | natural exposure | 240 |
| kdp posture reaches tolerant | Sanctuary | natural exposure | 240 |
| kdp posture reaches restricted | Sanctuary | natural exposure | 2 |
| kdp posture reaches hostile | Sanctuary | natural exposure | 1 |
| kdp posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| puk posture reaches host | Sanctuary | natural exposure | 76 |
| puk posture reaches tolerant | Sanctuary | natural exposure | 240 |
| puk posture reaches restricted | Sanctuary | natural exposure | 1 |
| puk posture reaches hostile | Sanctuary | reviewed fixture | 0 |
| puk posture reaches aligned | Sanctuary | reviewed fixture | 0 |
| Host Pressure | Sanctuary | natural exposure | 7 |
| Diplomacy | Sanctuary | natural exposure | 6 |
| Cross-Border Sweep or Assault | Sanctuary | reviewed fixture | 0 |
| Early KDP hot pursuit (KDP Host or Tolerant) | Sanctuary | reviewed fixture | 0 |
| Operation resumed after Host Pressure (interrupted continuation) | Sanctuary | reviewed fixture | 0 |
| March into a Restricted box (+1, activates) | Sanctuary | reviewed fixture | 0 |
| Leadership flips Abroad | Sanctuary | reviewed fixture | 0 |
| Mandatory Always line on reveal (DK-003, DK-005, DK-019, DK-020) | Sequence/cards | natural exposure | 240 |
| Unshaded Event executed | Sequence/cards | natural exposure | 237 |
| Shaded Event executed | Sequence/cards | natural exposure | 240 |
| ARGK played | Sequence/cards | natural exposure | 227 |
| Pivotal window declined | Sequence/cards | natural exposure | 199 |
| Serhildan played (DK-054, from C3) | Sequence/cards | natural exposure | 164 |
| Area Domination played (DK-076, from C4) | Sequence/cards | natural exposure | 186 |
| Coercive Diplomacy on Syria played (DK-098, from C5) | Sequence/cards | reviewed fixture | 0 |
| Emergency Rule reaches OHAL Extended Powers (from C3) | Sequence/cards | natural exposure | 227 |
| Covert marker revealed | Civilian effects | natural exposure | 102 |
| Strike Collaborators after the Operation | Civilian effects | natural exposure | 6 |
| Ceasefire Declared (from C3) | Political economy | natural exposure | 170 |
| Ceasefire reaches Reciprocal Restraint | Political economy | natural exposure | 92 |
| Ceasefire breach (Restraint Broken marker and Ceasefire to None) | Political economy | natural exposure | 16 |
| State Restraint Broken marker during Declared (no breach) | Political economy | natural exposure | 119 |
| Ceasefire ended at the ceasefire step | Political economy | natural exposure | 73 |
| Legal Space opens (HEP Founded) | Political economy | natural exposure | 240 |
| Office placed | Political economy | natural exposure | 240 |
| State files a closure case | Political economy | natural exposure | 221 |
| Prosecutor files at the Office limit (line 6) | Political economy | natural exposure | 6 |
| Legal party banned (line 1) | Political economy | natural exposure | 221 |
| Successor party returns (line 2) | Political economy | natural exposure | 193 |
| Europe Ban marker placed (DK-064) | Sanctuary | natural exposure | 4 |
| Pass | Sequence/cards | natural exposure | 240 |
| Limited Op | Sequence/cards | natural exposure | 240 |
| Op Only | Sequence/cards | natural exposure | 240 |
| Op + SA | Sequence/cards | natural exposure | 240 |
| Redeploy with moves | Sequence/cards | natural exposure | 182 |
| Reset (Momentum discarded or Guerrillas flipped) | Sequence/cards | natural exposure | 240 |
| Final round skips income, Redeploy and Reset | Sequence/cards | natural exposure | 212 |
| Emergency Rule step chosen (OHAL to Normalizing or back) | Sequence/cards | natural exposure | 220 |
| Operation state.train | Sequence/cards | natural exposure | 240 |
| Operation state.garrison | Sequence/cards | natural exposure | 239 |
| Operation state.sweep | Sequence/cards | natural exposure | 237 |
| Operation state.assault | Sequence/cards | natural exposure | 240 |
| Operation pkk.rally | Sequence/cards | natural exposure | 240 |
| Operation pkk.march | Sequence/cards | natural exposure | 240 |
| Operation pkk.attack | Sequence/cards | natural exposure | 87 |
| Operation pkk.coerce | Sequence/cards | natural exposure | 166 |
| Special Activity state.air-mobility | Sequence/cards | natural exposure | 240 |
| Special Activity state.village-clearance | Sequence/cards | natural exposure | 1 |
| Special Activity state.covert-action | Sequence/cards | natural exposure | 106 |
| Special Activity pkk.ambush | Sequence/cards | natural exposure | 32 |
| Special Activity pkk.extort | Sequence/cards | natural exposure | 240 |

## Diagnostics

Pass share: State 38.2%, PKK 8.9%. Voluntary Pass share (Resources for the cheapest Operation): State 18.5%, PKK 2.3%. Longest First Eligible streak: 53 cards. Mean unused Resources at the end: State 0.3, PKK 1.3. Games with a 3-Pass streak: {"state":159,"pkk":12}. Stop-rule flags: {}.

Boxes by faction: {"state":{"limitedOp":2632,"opSa":3350,"pass":5101,"opOnly":1072,"event":1199},"pkk":{"opOnly":2205,"limitedOp":2501,"event":4239,"opSa":2917,"pass":1155}}

| Player | Card choices | Pass | Voluntary Pass | Unused Resources at the end |
|:--|--:|--:|--:|--:|
| P-FLOW@2 | 6640 | 7.4% | 0.0% | 0.7 |
| P-SURV@4 | 6377 | 10.4% | 4.8% | 1.9 |
| S-CON@4 | 3355 | 39.9% | 20.3% | 0.4 |
| S-CON@8 | 3368 | 39.2% | 20.2% | 0.3 |
| S-CON@9 | 3297 | 37.8% | 17.9% | 0.4 |
| S-SEARCH@2 | 3334 | 35.8% | 15.5% | 0.2 |

