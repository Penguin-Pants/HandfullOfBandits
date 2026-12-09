# 52 Balance of the active bot set on 49/32 and 43/38

Date: 2026-12-09. Executes [51](51-balance-measurement-plan.md). Bots: the active set of DEC-98 (State `S-CON@4`, `S-ADAPT@4`, `S-MIL@4`, `S-FLOW@2`; PKK `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4`, `P-FLOW@2`), 16 pairings, equal weight. Seeds: 50 evaluation seeds per pairing (1002600 to 1002649), the same seeds in both runs. Target: State roster average of 60 to 65% (DEC-99).

## 1. Bottom line

The State is **below the target** on both threshold sets. On the game rules (49/32) the State wins **30.8% [28.5%, 32.9%]** (246 of 800 games). On the test variant 43/38 the State wins **58.1% [54.9%, 61.1%]** (465 of 800 games). The paired change from 49/32 to 43/38 is **+27.4 pp [+23.9, +30.8]**.

| Run | Thresholds | State roster average | Classification (doc 51 s4 Phase 4) |
|---|---|---|---|
| `balance-active-49-32` | 49/32 (game rules) | 30.8% [28.5, 32.9] | State below the target |
| `balance-active-43-38` | 43/38 (test variant) | 58.1% [54.9, 61.1] | State below the target |
| Paired change | 49/32 to 43/38 | +27.4 pp [+23.9, +30.8] | |

The 43/38 point estimate is 1.9 points under 60%. Its interval reaches 61.1%, so the data do not exclude the target. The 49/32 interval is wholly below the target.

These are bot results, not balance proof. The game package still says 49/32. No rules change was made.

## 2. What was tested

| Item | Value |
|---|---|
| Manifests | `sim/experiments/manifests/balance-active-49-32.json` and `balance-active-43-38.json`, stage `baseline`. Engine fingerprint `ebcec9c5…`, player fingerprint `36674891…` (the same in both) |
| Packages | 49/32: game package `game-packages/kurdish-coin/0.1.0`, hash `375f824d…`. 43/38: the same package with variant `dd25-thresholds-43-38` (State 43, PKK 38, setup unchanged), hash `cd5c52f8…` |
| Seeds | Evaluation registry, 1002600 to 1002649, 50 per pairing, 800 games per run. No earlier manifest used these seeds |
| Run 49/32 | `sim/experiments/runs/balance-active-49-32`, experiment `e070ec0f…`: 800 of 800 complete, `failures.json` `[]`, 800/800 replay identically. Stopped twice at the 2-hour limit (333 and 670 games) and resumed with `--resume` |
| Run 43/38 | `sim/experiments/runs/balance-active-43-38`, experiment `971806ab…`: 800 of 800 complete, `failures.json` `[]`, 800/800 replay identically. Stopped twice at the 2-hour limit (323 and 660 games) and resumed with `--resume` |
| Paired comparison | `sim/experiments/runs/balance-active-43-38/paired-vs-49-32.md`: 800 pairs, 0 unpaired games |

## 3. Findings

1. **49/32 cells.** Verified (`balance-active-49-32/analysis-v2/report.md`). State win rate, 95% Wilson interval, n=50 each.

   | State \ PKK | P-SURV@4 | P-EXP@4 | P-ADAPT@4 | P-FLOW@2 |
   |---|---|---|---|---|
   | S-CON@4 | 14.0% [7.0%, 26.2%] | 18.0% [9.8%, 30.8%] | 82.0% [69.2%, 90.2%] | 6.0% [2.1%, 16.2%] |
   | S-ADAPT@4 | 34.0% [22.4%, 47.8%] | 14.0% [7.0%, 26.2%] | 96.0% [86.5%, 98.9%] | 2.0% [0.4%, 10.5%] |
   | S-MIL@4 | 0.0% [0.0%, 7.1%] | 12.0% [5.6%, 23.8%] | 78.0% [64.8%, 87.2%] | 0.0% [0.0%, 7.1%] |
   | S-FLOW@2 | 26.0% [15.9%, 39.6%] | 18.0% [9.8%, 30.8%] | 80.0% [67.0%, 88.8%] | 12.0% [5.6%, 23.8%] |

2. **43/38 cells.** Verified (`balance-active-43-38/analysis-v2/report.md`). State win rate, 95% Wilson interval, n=50 each.

   | State \ PKK | P-SURV@4 | P-EXP@4 | P-ADAPT@4 | P-FLOW@2 |
   |---|---|---|---|---|
   | S-CON@4 | 64.0% [50.1%, 75.9%] | 48.0% [34.8%, 61.5%] | 96.0% [86.5%, 98.9%] | 28.0% [17.5%, 41.7%] |
   | S-ADAPT@4 | 66.0% [52.2%, 77.6%] | 66.0% [52.2%, 77.6%] | 98.0% [89.5%, 99.6%] | 32.0% [20.8%, 45.8%] |
   | S-MIL@4 | 26.0% [15.9%, 39.6%] | 48.0% [34.8%, 61.5%] | 88.0% [76.2%, 94.4%] | 34.0% [22.4%, 47.8%] |
   | S-FLOW@2 | 48.0% [34.8%, 61.5%] | 48.0% [34.8%, 61.5%] | 94.0% [83.8%, 97.9%] | 46.0% [33.0%, 59.6%] |

3. **State bots against `P-SURV@4` and `P-FLOW@2`.** Verified (both `report.md` files). Each State bot gains against both PKK bots at 43/38. `S-MIL@4` wins no game against either bot at 49/32.

   | State bot | 49/32 vs P-SURV@4 | 49/32 vs P-FLOW@2 | 43/38 vs P-SURV@4 | 43/38 vs P-FLOW@2 |
   |---|---|---|---|---|
   | S-CON@4 | 14.0% | 6.0% | 64.0% | 28.0% |
   | S-ADAPT@4 | 34.0% | 2.0% | 66.0% | 32.0% |
   | S-MIL@4 | 0.0% | 0.0% | 26.0% | 34.0% |
   | S-FLOW@2 | 26.0% | 12.0% | 48.0% | 46.0% |

4. **`P-ADAPT@4` is the weak PKK seat.** Every State bot wins 78% or more against it at 49/32 and 88% or more at 43/38. The other 12 cells give the State 34% or less at 49/32. Verified (both `report.md` files).
5. **`P-FLOW@2` holds every State bot under 50% at 43/38.** The State wins 28 to 46% against it. Against `P-SURV@4`, three of four State bots reach 48% or more; against `P-EXP@4`, all four do. Verified (`balance-active-43-38/analysis-v2/report.md`).
6. **Check counts.** Sums of the per-cell columns of each `report.md`. Verified.

   | Run | Early wins S/P | Threshold reached S/P | Harm > 6 S/P |
   |---|---|---|---|
   | 49/32 | 29 / 57 | 30 / 64 | 30 / 0 |
   | 43/38 | 103 / 14 | 109 / 15 | 40 / 1 |

7. **Review triggers.** 49/32: 13 cell-rate triggers, 13 margin triggers and `PKK roster average 69.3% > 60%`. 43/38: 4 cell-rate triggers, 5 margin triggers, no roster trigger. Verified (both `report.md` files).
8. **Scoring routes.** 49/32: State winners (246) Support 36.6, Legitimacy 3.2; PKK winners (554) Opposition 19.5, Bases 2.3. 43/38: State winners (465) Support 31.0, Legitimacy 3.6; PKK winners (335) Opposition 21.7, Bases 2.6. Verified (both `report.md` files).
9. **Coverage and diagnostics.** Failures: none in either run. Coverage ledger: 49/32 has 81 natural, 8 fixture only, 1 not applicable, 0 unresolved; 43/38 has 79, 10, 1, 0. Stop-rule flags: none at 49/32, `rule 4` in 7 games at 43/38. Verified (both `report.md` files).
10. **Context, not paired.** Doc 42 measured 68.9% at 43/38 on the old roster (with `S-POL@4` and `P-POL@4`) and other seeds. Roster and seeds both differ, so the 10.8-point gap to 58.1% is not a measured effect of either.

## 4. Decide (designer)

Both runs classify as `State below the target`. This report recommends no rules change.

| Option | What it means | Fit with the classification |
|---|---|---|
| (a) Keep 49/32 | Game rules stay as they are | Not supported: 49/32 is 29.2 points under 60%, and its interval is wholly below the target |
| (b) Adopt 43/38 | Move the thresholds to the test variant | Supported in direction: the point estimate is 1.9 points under 60%, but the interval (54.9 to 61.1%) reaches the target |
| (c) Test a setup lever alone | Doc 38 s4 item 1 | Supported: the State is below the target on both threshold sets |
| (d) Plan a stronger State bot | Doc 49 s14.7 | Supported: the State is below the target on both threshold sets, and `S-MIL@4` wins 0 of 100 games against `P-SURV@4` and `P-FLOW@2` at 49/32 |

Options (b) to (d) do not exclude each other. Any new candidate needs a fresh seed block (1002650 and up).

## 5. Two-pass review

No bot, rules or package code changed. The diff holds two manifests, two run folders and docs.

| Class | Finding | Outcome |
|---|---|---|
| Fix | Doc 51 leaves out `experiment archive`. `runs/*/games/` is gitignored, so without the archive the committed runs could not replay | Ran `node src/cli/main.ts experiment archive` on both runs (800 games each, 15 review journals). A copy of each run folder without `games/` replays 800/800 identically |
| Fix | The 2-hour background limit stopped each run twice | Resumed with `--resume`; all games complete and replay identically |
| Note | The 43/38 report states that the players were qualified on the baseline package, not on the variant (designer decision V-2) | Same as doc 42; reported, not acted on |
| Drop | Doc 42's 68.9% as a measured roster effect | Different roster and seeds; kept as context only (finding 10) |
| Drop | Averages without `P-ADAPT@4` | Doc 51 asks for no new statistics; the cells are in findings 1 and 2 |

Validation: `make check` and `make test` pass (145 files, 2,168 tests). No change in `sim/test/golden/`. Windows: CI.

## 6. Not changed

The game package, the variant, research files, rules text, bot code and golden replays are unchanged.
