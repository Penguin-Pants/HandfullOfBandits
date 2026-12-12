# 54 Stronger State bot: screen and acceptance

Date: 2026-12-12. Executes [53](53-state-bot-strength-plan.md) (DEC-100, DEC-101). Package: game package `game-packages/kurdish-coin/0.1.0` at 49/32, hash `375f824d…`.

## 1. Bottom line

**`S-SEARCH@2` won the screen and was not shown stronger than `S-CON@4`.** On the acceptance run it is weaker: label `not shown stronger`.

| Step | Result |
|---|---|
| Screen `state-screen-7201` (60 games per State bot) | `W`: `S-CON@4` 4, `S-SEARCH@2` 10, `S-CON@8` 6, `S-CON@9` 8. All four within the time cap. Winner by R3: `S-SEARCH@2` |
| Acceptance `state-accept-1002650` (200 games per State bot) | Roster average `S-CON@4` 38.0%, `S-SEARCH@2` 19.0%. Paired change **-19.0 pp [-27.0, -11.0]** |
| Time (acceptance, State decisions) | `S-SEARCH@2` p95 2,885 ms, max 4,074 ms: within the cap (p95 at most 5,000 ms, max at most 15,000 ms) |
| Label (R5) | `not shown stronger` |

The interval lies wholly below 0 pp. The bar of DEC-101 needs a lower end above 0 pp. No rerun and no tuning followed (doc 53 R3 and R5). This report recommends no roster change.

## 2. What was tested

| Item | Value |
|---|---|
| Registrations | `S-SEARCH@2` (4-ply search, `S-CON@4` weights, budget 3,000), `S-CON@8` (`S-CON@4` with budget 3,600), `S-CON@9` (`S-CON@4` with `oppPotential` 1.3 and `oppControlPop` 0.8). All State only. Tests: `sim/test/state-candidates.test.ts` (8 tests) |
| Screen | `sim/experiments/manifests/state-screen-7201.json`, stage `development`, development seeds 7201 to 7230, `P-SURV@4` and `P-FLOW@2`. Run `sim/experiments/runs/state-screen-7201`: 240 of 240 complete, `failures.json` `[]`, 240/240 replay identically, also from an archive copy |
| Acceptance | `sim/experiments/manifests/state-accept-1002650.json`, stage `baseline`, evaluation seeds 1002650 to 1002699, `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4` and `P-FLOW@2`. Run `sim/experiments/runs/state-accept-1002650`: 400 of 400 complete, `failures.json` `[]`, 400/400 replay identically, also from an archive copy |
| Fingerprints | Engine `ebcec9c5…` and player `71d2b25c…` (acceptance manifest, frozen; no `sim/src` change after it) |

## 3. Findings

1. **Screen table (R3).** Verified (`paired-state.ts` and `timing-state.ts` on `state-screen-7201`). `W` is State wins of 60 games. Eligible means `W` above 4 and the time cap met.

   | State bot | `W` | Median ms | p95 ms | Max ms | Eligible |
   |---|---|---|---|---|---|
   | S-CON@4 | 4 | 316 | 1,166 | 2,019 | baseline |
   | S-SEARCH@2 | 10 | 958 | 2,694 | 3,526 | yes |
   | S-CON@8 | 6 | 334 | 1,242 | 2,015 | yes |
   | S-CON@9 | 8 | 309 | 1,185 | 2,045 | yes |

   Paired change against `S-CON@4` on 30 seeds: `S-SEARCH@2` +10.0 pp [-3.3, 21.7], `S-CON@8` +3.3 pp [-8.3, 13.3], `S-CON@9` +6.7 pp [-5.0, 16.7]. Every screen interval includes 0 pp.

2. **Screen cells.** Verified (`state-screen-7201/analysis-v2/report.md`). State win rate, 95% Wilson interval, n=30 each.

   | State \ PKK | P-SURV@4 | P-FLOW@2 |
   |---|---|---|
   | S-CON@4 | 6.7% [1.8%, 21.3%] | 6.7% [1.8%, 21.3%] |
   | S-SEARCH@2 | 30.0% [16.7%, 47.9%] | 3.3% [0.6%, 16.7%] |
   | S-CON@8 | 6.7% [1.8%, 21.3%] | 13.3% [5.3%, 29.7%] |
   | S-CON@9 | 16.7% [7.3%, 33.6%] | 10.0% [3.5%, 25.6%] |

3. **Acceptance cells.** Verified (`state-accept-1002650/analysis-v2/report.md`). n=50 each.

   | State \ PKK | P-SURV@4 | P-EXP@4 | P-ADAPT@4 | P-FLOW@2 |
   |---|---|---|---|---|
   | S-CON@4 | 18.0% [9.8%, 30.8%] | 30.0% [19.1%, 43.8%] | 86.0% [73.8%, 93.0%] | 18.0% [9.8%, 30.8%] |
   | S-SEARCH@2 | 26.0% [15.9%, 39.6%] | 2.0% [0.4%, 10.5%] | 44.0% [31.2%, 57.7%] | 4.0% [1.1%, 13.5%] |

4. **Acceptance paired output.** Verified (`paired-state.ts` on `state-accept-1002650`), unchanged:

   ```
   opponents P-ADAPT@4, P-EXP@4, P-FLOW@2, P-SURV@4; paired seeds 50
   P-ADAPT@4: S-CON@4 43 wins, S-SEARCH@2 22 wins of 50
   P-EXP@4: S-CON@4 15 wins, S-SEARCH@2 1 wins of 50
   P-FLOW@2: S-CON@4 9 wins, S-SEARCH@2 2 wins of 50
   P-SURV@4: S-CON@4 9 wins, S-SEARCH@2 13 wins of 50
   roster average: S-CON@4 38.0%, S-SEARCH@2 19.0%
   paired change S-SEARCH@2 minus S-CON@4: -19.0 pp [-27.0, -11.0]
   ```

5. **Acceptance timing.** Verified (`timing-state.ts`, 200 games each):

   ```
   S-CON@4: 200 games, 14872 State decisions, median 300 ms, p95 1070 ms, max 1877 ms
   S-SEARCH@2: 200 games, 13607 State decisions, median 1126 ms, p95 2885 ms, max 4074 ms
   ```

6. **Where the screen gain disappeared.** `S-SEARCH@2` gained against `P-SURV@4` on both runs (+4 State wins of 50 at acceptance). It lost 14 wins against `P-EXP@4`, 21 against `P-ADAPT@4` and 7 against `P-FLOW@2`. The screen had no `P-EXP@4` or `P-ADAPT@4` cell. Verified (finding 4). Cause not tested: this is an observation, not a diagnosis.
7. **Baseline drift.** `S-CON@4` scored 38.0% over these four PKK bots on seeds 1002650 to 1002699. Doc 52 measured 30.0% on seeds 1002600 to 1002649 (E7 of doc 53). The seed blocks differ. The paired design removes this from the change figure. Verified (both sources).
8. **Screen power.** A screen of 60 games per State bot has wide intervals (finding 1). The screen picks the candidate with the most wins, so the winner is partly selection noise. This matches the power note of doc 53. Verified (finding 1).

## 4. Decide (designer)

The label is `not shown stronger`. This report recommends no roster change.

| Option | What it means | Fit with the label |
|---|---|---|
| (a) Keep the active set | DEC-98 stays as it is (`S-CON@4` in the 16-cell set) | Supported: the winner is weaker on the acceptance run |
| (b) Winner replaces `S-CON@4` | Amends DEC-98 and the doc 52 baseline | Not supported: the interval is wholly below 0 pp |
| (c) Winner as fifth State bot | 20 cells, amends the roster average of DEC-99 | Not supported: it adds a weaker bot |
| (d) Plan another approach | New candidates need a fresh evaluation seed block (1002700 and up) | Open: the screen candidates `S-CON@8` and `S-CON@9` did not go to acceptance |

## 5. Two-pass review

No existing player, rule, package or golden file changed. The diff holds the test file, two registrations, two manifests, two run folders and docs.

| Class | Finding | Outcome |
|---|---|---|
| Note | A container restart stopped the acceptance run at 281 of 400 games | Resumed with `--resume`; 400 of 400 complete and replay identically |
| Note | Screen intervals include 0 pp for all three candidates | Reported (finding 1); R3 picks by `W` only, so the winner went to acceptance as the plan fixed |
| Drop | Rerun or tuning for a different outcome | Barred by doc 53 s5 |
| Drop | Roster average of `analysis-v2` | Mixes State players; not quoted |

Validation: `make check` and `make test` pass (146 files, 2,176 tests). No change in `sim/test/golden/`. Windows: CI.

## 6. Not changed

The roster (`CURRENT`), DEC-98, DEC-99, the game package, rules text, existing bot weights and golden replays are unchanged.
