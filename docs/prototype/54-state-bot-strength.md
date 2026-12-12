# 54 Stronger State bot: screen and acceptance

Date: 2026-12-12. Executes [53](53-state-bot-strength-plan.md) (DEC-100, DEC-101). Rules: game rules (49/32). Baseline player: `S-CON@4` of the active set (DEC-98). Candidates: `S-SEARCH@2`, `S-CON@8`, `S-CON@9`.

## 1. Bottom line

**No State candidate is stronger than `S-CON@4`.** `S-SEARCH@2` won the screen, then lost the acceptance run. Its State win rate over the four PKK bots was 19.0%. `S-CON@4` had 38.0%. The paired change is **-19.0 pp [-27.0, -11.0]**. The interval lies wholly below 0.

Label (DEC-101): **`not shown stronger`**. The time cap was met: `S-SEARCH@2` State decisions had p95 2,501 ms and max 3,453 ms.

| Step | Result |
|---|---|
| Screen winner (R3) | `S-SEARCH@2`, `W` 10 of 60 against 4 for `S-CON@4` |
| Acceptance, paired change | -19.0 pp [-27.0, -11.0] |
| Label | `not shown stronger` |

The roster is not changed. DEC-98 stays as it is.

## 2. What was tested

| Item | Value |
|---|---|
| Registrations | `S-SEARCH@2` (4-ply search, `S-CON@4` weights, budget 3,000), `S-CON@8` (`S-CON@4` with budget 3,600), `S-CON@9` (`S-CON@4` with `oppPotential` 1.3 and `oppControlPop` 0.8). Commit `8dcf89c` |
| Package | `game-packages/kurdish-coin/0.1.0`, hash `375f824d…` (both runs) |
| Screen | `sim/experiments/manifests/state-screen-7201.json`, run `sim/experiments/runs/state-screen-7201`, experiment `a7135442…`. Stage `development`, seeds 7201 to 7230, `P-SURV@4` and `P-FLOW@2`. 240 of 240 complete, `failures.json` `[]`, 240/240 replay identically, also from an archive copy |
| Acceptance | `sim/experiments/manifests/state-accept-1002650.json`, run `sim/experiments/runs/state-accept-1002650`, experiment `f55b5894…`. Stage `baseline`, seeds 1002650 to 1002699, `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4`, `P-FLOW@2`. 400 of 400 complete, `failures.json` `[]`, 400/400 replay identically, also from an archive copy |

A container restart stopped the acceptance run once. It resumed with `--resume` and completed all 400 games. The screen run was restarted from scratch because the earlier run was lost.

## 3. Findings

1. **Screen table.** Verified (`state-screen-7201/analysis-v2/report.md`, `paired-state.ts`, `timing-state.ts`). `W` is State wins over 60 games. The time cap is p95 at most 5,000 ms and max at most 15,000 ms.

   | State player | `W` | Paired change vs `S-CON@4` | p95 ms | max ms | Eligible |
   |---|---|---|---|---|---|
   | `S-CON@4` | 4 | | 1,381 | 2,179 | baseline |
   | `S-SEARCH@2` | 10 | +10.0 pp [-3.3, 21.7] | 3,460 | 4,630 | yes |
   | `S-CON@8` | 6 | +3.3 pp [-8.3, 13.3] | 1,479 | 2,510 | yes |
   | `S-CON@9` | 8 | +6.7 pp [-5.0, 16.7] | 1,393 | 2,459 | yes |

2. **Screen cells.** Verified (`state-screen-7201/analysis-v2/report.md`). State win rate, 95% Wilson interval, n=30.

   | State \ PKK | P-SURV@4 | P-FLOW@2 |
   |---|---|---|
   | S-CON@4 | 6.7% [1.8%, 21.3%] | 6.7% [1.8%, 21.3%] |
   | S-SEARCH@2 | 30.0% [16.7%, 47.9%] | 3.3% [0.6%, 16.7%] |
   | S-CON@8 | 6.7% [1.8%, 21.3%] | 13.3% [5.3%, 29.7%] |
   | S-CON@9 | 16.7% [7.3%, 33.6%] | 10.0% [3.5%, 25.6%] |

3. **Acceptance cells.** Verified (`state-accept-1002650/analysis-v2/report.md`). State win rate, 95% Wilson interval, n=50.

   | State \ PKK | P-SURV@4 | P-EXP@4 | P-ADAPT@4 | P-FLOW@2 |
   |---|---|---|---|---|
   | S-CON@4 | 18.0% [9.8%, 30.8%] | 30.0% [19.1%, 43.8%] | 86.0% [73.8%, 93.0%] | 18.0% [9.8%, 30.8%] |
   | S-SEARCH@2 | 26.0% [15.9%, 39.6%] | 2.0% [0.4%, 10.5%] | 44.0% [31.2%, 57.7%] | 4.0% [1.1%, 13.5%] |

4. **Paired output, unchanged.** Verified (`paired-state.ts` on `state-accept-1002650`).

   ```
   opponents P-ADAPT@4, P-EXP@4, P-FLOW@2, P-SURV@4; paired seeds 50
   P-ADAPT@4: S-CON@4 43 wins, S-SEARCH@2 22 wins of 50
   P-EXP@4: S-CON@4 15 wins, S-SEARCH@2 1 wins of 50
   P-FLOW@2: S-CON@4 9 wins, S-SEARCH@2 2 wins of 50
   P-SURV@4: S-CON@4 9 wins, S-SEARCH@2 13 wins of 50
   roster average: S-CON@4 38.0%, S-SEARCH@2 19.0%
   paired change S-SEARCH@2 minus S-CON@4: -19.0 pp [-27.0, -11.0]
   ```

5. **Timing, acceptance run.** Verified (`timing-state.ts`).

   | State player | Games | Decisions | Median ms | p95 ms | max ms |
   |---|---|---|---|---|---|
   | S-CON@4 | 200 | 14,872 | 347 | 1,243 | 2,180 |
   | S-SEARCH@2 | 200 | 13,607 | 1,003 | 2,501 | 3,453 |

6. **Only one cell favors `S-SEARCH@2`.** Against `P-SURV@4` it wins 26% against 18% for `S-CON@4`. In the other three cells it wins less. The largest losses are against `P-EXP@4` (2% against 30%) and `P-ADAPT@4` (44% against 86%). Verified (finding 3).
7. **The screen could not see those cells.** The screen used `P-SURV@4` and `P-FLOW@2` only. The acceptance run adds `P-EXP@4` and `P-ADAPT@4`, where `S-SEARCH@2` is weakest. Verified (manifests). The cause of the weakness is not tested. Inference, medium confidence: search with `S-CON@4` weights at the leaves does not suit those two PKK bots.
8. **The screen gain did not carry over.** The screen change (+10.0 pp) had an interval that included 0. On the same two PKK bots (`P-SURV@4`, `P-FLOW@2`) the acceptance run gives `S-SEARCH@2` 15 wins and `S-CON@4` 18 wins of 100 games, a change of -3 pp (point estimate, no interval computed here). Verified from the finding 4 counts. The screen difference is within seed noise.

## 4. Decide (designer)

This report recommends no roster change.

| Option | What it means | Fit with the result |
|---|---|---|
| (a) Keep the active set (DEC-98) | `S-CON@4` stays the strongest State bot of the roster | Supported: no candidate was shown stronger |
| (b) Let the winner replace `S-CON@4` in the 16-cell set | Amends DEC-98 and the doc 52 baseline | Not supported: `S-SEARCH@2` is weaker by 19.0 pp, interval wholly below 0 |
| (c) Add the winner as a fifth State bot (20 cells) | Amends the roster average of DEC-99 | Not supported: `S-SEARCH@2` is weak against `P-EXP@4` (2%) and `P-ADAPT@4` (44%), so its cells would add low State rates |
| (d) Plan another approach | For example another search leaf weight set, or a bot built for `P-EXP@4` and `P-ADAPT@4`. Needs fresh seeds and new decisions | Supported: the State is still below the target (doc 52) and none of the three tested ideas was shown stronger |

`S-CON@8` and `S-CON@9` were not promoted. Their screen changes were +3.3 pp and +6.7 pp, both with intervals that include 0.

## 5. Two-pass review

No existing player, weight, rule or package changed. The diff holds one test file, two registrations, two manifests, two run folders and docs.

| Class | Finding | Outcome |
|---|---|---|
| F2 | The prior session's screen run was lost with its container | Reran the screen from scratch; nothing partial was committed |
| F2 | A container restart stopped the acceptance run | Resumed with `--resume`; 400 of 400 complete and replay |
| F4 | Quote the acceptance roster average from `analyze` | Rejected: plan 53 says it mixes two State players. Used the `paired-state.ts` figures |
| F4 | Rerun or tune after the result | Rejected: DEC-100 and DEC-101 forbid it |
| Note | Seed 1002650 to 1002699 is the first use of this block | Verified in plan 53 E6 |

Validation: `make check` and `make test` pass (146 files, 2,176 tests). No change in `sim/test/golden/`. Windows: CI.

## 6. Not changed

The game package, variants, research files, rules text, existing bots, the roster (`CURRENT`) and golden replays are unchanged. `S-SEARCH@2`, `S-CON@8` and `S-CON@9` stay registered so that the recorded runs replay (DEC-98).
