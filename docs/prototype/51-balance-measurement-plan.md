# 51 Balance measurement on the active bot set: build plan

**Status** Built (2026-12-09). Results in section 8 and [doc 52](52-balance-active-set.md). All decisions are made (DEC-98, DEC-99, owner answers of 2026-12-09).

**Source** Owner request of 2026-12-09: "write the build plan for the balance measurement", after the S-FLOW@2 results (doc 49 s14.7) and the bot inventory review. `R1` to `R5` and `AC1` to `AC8` identify requirements and checks.

## 1. Goal

Measure State win rates of the approved active bot set on the game rules and on the 43/38 test thresholds, and report them against the 60 to 65% target. This plan changes no code, rules or bots. All decisions are made.

- **R1** Players (DEC-98): State `S-CON@4`, `S-ADAPT@4`, `S-MIL@4`, `S-FLOW@2`; PKK `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4`, `P-FLOW@2`. All 16 pairings, equal weight.
- **R2** Two runs on the same 50 evaluation seeds (1002600 to 1002649): `balance-active-49-32` (game package, thresholds 49/32) and `balance-active-43-38` (variant `dd25-thresholds-43-38`). 800 games each.
- **R3** Target (DEC-99): State equal-weight roster average of 60 to 65% over the 16 cells.
- **R4** Report per run: the 16-cell table, the roster average with its interval, the check and threshold counts the analysis gives, and the classification of section 4 Phase 4. Report the paired change from 49/32 to 43/38.
- **R5** Record DEC-98 and DEC-99 in `docs/prototype/13-design-decisions.md`.

## 2. Context

**Setup**

- Node 24 is required. If `node --version` is not 24, use `/opt/node24/bin` first in `PATH` where it exists. Install: `make install`. Checks: `make check`, `make test`.
- Prerequisite: PR 210 (S-FLOW@2) is merged into main. Start a branch from the latest main. Check: `grep -n "const VERSION = 2" sim/src/cli/strategies/flow-state.ts` prints one line. If it prints nothing, stop and ask.
- Run every `sim` command from `sim/` as `node src/cli/main.ts <command>`.
- Time: about 75 s per game at 4 games in parallel, so about 4 to 5 hours per run, 9 hours in total. A background command stops at 2 hours: restart the same run with `--resume` until it reports 800 complete.
- `make print` and `make rules` are not needed: no print source or `research/` file changes. Do not run them.

**Verified evidence (do not re-verify)**

- **E1** `sim/src/cli/main.ts:130-140`: `experiment new <study.json> --out <new-manifest.json>` fills package hash, thresholds, Harm limit and both fingerprints; `experiment run <manifest> --out <new-dir>` runs it, and `--resume` continues an interrupted directory.
- **E2** `sim/src/cli/experiment-manifest.ts:198-224`: `newManifest` rewrites `package.dir` relative to the output file and validates before it writes. A study file in the scratchpad with an absolute `package.dir` works (checked 2026-12-09: both study files below produced valid manifests with thresholds 49/32 and 43/38).
- **E3** `sim/src/cli/experiment-manifest.ts:237-266`: stage `baseline` needs evaluation seeds, frozen fingerprints and `qualified` players only. All 8 players of R1 are `qualified`.
- **E4** `sim/experiments/seed-registry.json`: evaluation seeds are 1000000 to 1099998. Doc 42 used 1002500 to 1002549. 1002600 to 1002649 are unused by every manifest in `sim/experiments/manifests/`.
- **E5** `sim/src/cli/experiment-analysis.ts:350-355`: `experiment analyze <dir>` writes `<dir>/analysis-v2/analysis.json`, `coverage.json` and `report.md`, and prints `default: State roster average <x>% [<lo>%, <hi>%]`.
- **E6** `sim/src/cli/experiment-analysis.ts:142-188`: `experiment compare <base-dir> <variant-dir> --paired --out <file.md>` pairs games by cell and seed and gives the paired roster change with a seed-cluster bootstrap interval.
- **E7** `sim/src/cli/replay.ts:58-85`: `experiment replay <dir>` prints `<n>/<total> games identical` and exits 1 on any difference.
- **E8** `sim/test/experiment-variants.test.ts:64` reads only manifests whose file name starts with `dd25-`. The new `balance-active-*` manifests do not affect tests.
- **E9** Earlier results (do not recompute): doc 42, old 16-cell roster with `S-POL@4` and `P-POL@4`, 43/38: 68.9% [66.4, 71.4]. Doc 49 s14.7: `S-FLOW@2` 8 of 50 and `S-CON@4` 12 of 50 against `P-SURV@4` on 49/32 (seeds 1 to 50, not evaluation seeds).

**Read budget** Do not explore beyond these.

- `sim/src/cli/main.ts:125-175`, `sim/src/cli/experiment-manifest.ts:34-80` and `192-270`.
- `sim/experiments/manifests/dd25-v4b-confirm-43-38.json`, `sim/experiments/runs/dd25-v4b-confirm-43-38/analysis-v2/report.md` (format reference only).
- `docs/prototype/42-confirm-43-38.md` (report layout reference only), `docs/prototype/13-design-decisions.md:1-10` and `95-110`, `docs/prototype/README.md` (last table rows).

## 3. Study files

Write both files in a scratch directory outside the repository, for example `<scratch>/balance-active-49-32.study.json`. Replace `<repo>` with the absolute checkout path. The two files differ only in `id`, `description` and `package.variant`.

`balance-active-49-32.study.json`:

```json
{
 "schemaVersion": 1,
 "id": "balance-active-49-32",
 "stage": "baseline",
 "description": "Balance baseline on the active bot set (DEC-98) with the game rules (thresholds 49/32): 16 pairings, 50 evaluation seeds each (800 games). Doc 51.",
 "scenario": "full-campaign",
 "package": {"dir": "<repo>/game-packages/kurdish-coin/0.1.0"},
 "conditions": [{"id": "default", "options": {}}],
 "matchups": [
  {"state": "S-CON@4", "pkk": "P-SURV@4"}, {"state": "S-CON@4", "pkk": "P-EXP@4"}, {"state": "S-CON@4", "pkk": "P-ADAPT@4"}, {"state": "S-CON@4", "pkk": "P-FLOW@2"},
  {"state": "S-ADAPT@4", "pkk": "P-SURV@4"}, {"state": "S-ADAPT@4", "pkk": "P-EXP@4"}, {"state": "S-ADAPT@4", "pkk": "P-ADAPT@4"}, {"state": "S-ADAPT@4", "pkk": "P-FLOW@2"},
  {"state": "S-MIL@4", "pkk": "P-SURV@4"}, {"state": "S-MIL@4", "pkk": "P-EXP@4"}, {"state": "S-MIL@4", "pkk": "P-ADAPT@4"}, {"state": "S-MIL@4", "pkk": "P-FLOW@2"},
  {"state": "S-FLOW@2", "pkk": "P-SURV@4"}, {"state": "S-FLOW@2", "pkk": "P-EXP@4"}, {"state": "S-FLOW@2", "pkk": "P-ADAPT@4"}, {"state": "S-FLOW@2", "pkk": "P-FLOW@2"}
 ],
 "seeds": {"registry": "evaluation", "blocks": [{"from": 1002600, "count": 50}]},
 "repeats": {"perGame": 1, "subset": 0},
 "limits": {"commands": 4000, "decisionMs": null, "gameMs": 1800000},
 "concurrency": 4,
 "analysis": {"reportVersion": 1, "bootstrap": {"samples": 2000, "seed": 1}, "warnings": {"cellWinPercent": 80, "rosterAveragePercent": 60, "marginGap": 10}, "exclusions": []}
}
```

`balance-active-43-38.study.json`: the same, with these three changes.

- `"id": "balance-active-43-38"`
- `"description": "Balance run on the active bot set (DEC-98) with the TEST VARIANT dd25-thresholds-43-38 (State 43, PKK 38; setup unchanged): 16 pairings, the same 50 evaluation seeds as balance-active-49-32 (800 games). Not the game rules. Doc 51."`
- `"package": {"dir": "<repo>/game-packages/kurdish-coin/0.1.0", "variant": "dd25-thresholds-43-38"}`

## 4. Work

### Phase 1. Failing tests

None. This plan changes no code. The checks are the run validations of Phase 3.

### Phase 2. Manifests

1. From `sim/`: `node src/cli/main.ts experiment new <scratch>/balance-active-49-32.study.json --out experiments/manifests/balance-active-49-32.json`. Expect `wrote experiments/manifests/balance-active-49-32.json (package <hash>)`.
2. The same for `balance-active-43-38`.
3. Check each manifest: `expected.thresholds` is `{"state": 49, "pkk": 32}` and `{"state": 43, "pkk": 38}`; `package.dir` is `../../../game-packages/kurdish-coin/0.1.0`; both have the same `engineFingerprint` and `playerFingerprint`.

### Phase 3. Runs

1. In the background, from `sim/`: `node src/cli/main.ts experiment run experiments/manifests/balance-active-49-32.json --out experiments/runs/balance-active-49-32`.
2. When the background command stops before the end, run the same command with `--resume` added. Repeat until it prints `experiment <hash> in experiments/runs/balance-active-49-32: {"complete":800}`.
3. Then run `balance-active-43-38` the same way. Never run both at the same time (each uses 4 workers).
4. Validate each run: the final line shows `{"complete":800}` and nothing else; `failures.json` is `[]`; `node src/cli/main.ts experiment replay experiments/runs/<id>` prints `800/800 games identical` and exits 0.

### Phase 4. Analysis

1. `node src/cli/main.ts experiment analyze experiments/runs/balance-active-49-32` and the same for `balance-active-43-38`. Record the printed roster averages.
2. `node src/cli/main.ts experiment compare experiments/runs/balance-active-49-32 experiments/runs/balance-active-43-38 --paired --out experiments/runs/balance-active-43-38/paired-vs-49-32.md`.
3. Classify each run by its roster average point estimate (no other rule):
   - below 60%: `State below the target`;
   - 60 to 65%: `inside the target`;
   - above 65%: `State above the target`.
4. From each `analysis-v2/report.md`, copy per State bot its win rate against `P-SURV@4` and against `P-FLOW@2`. Do not compute new statistics.

### Phase 5. Report and decision log

1. Write `docs/prototype/52-balance-active-set.md` in the layout of doc 42: `## 1. Bottom line`, `## 2. What was tested`, `## 3. Findings`, `## 4. Decide (designer)`, `## 5. Two-pass review`, `## 6. Not changed`.
   - Bottom line: both roster averages with intervals, the classification of each, and the paired change with its interval.
   - What was tested: the two manifests, seeds, package hashes and run folders.
   - Findings: the two 16-cell tables copied from each `report.md`; the per-bot rates of Phase 4 step 4; the check counts the report gives. Label each finding `Verified` with its source file.
   - Decide (designer): list these options without a recommendation for a rules change: (a) keep 49/32; (b) adopt 43/38; (c) test a setup lever alone (doc 38 s4 item 1); (d) plan a stronger State bot (doc 49 s14.7). Name which options the classification supports.
2. Add DEC-98 and DEC-99 (section 7) as the last two rows of the table in `docs/prototype/13-design-decisions.md` section 1, after DEC-97.
3. `docs/prototype/README.md`: add after the doc 50 row:
   - `| [51-balance-measurement-plan.md](51-balance-measurement-plan.md) | Build plan: balance runs of the active bot set (DEC-98) on 49/32 and 43/38 against the 60 to 65% target (DEC-99) |`
   - `| [52-balance-active-set.md](52-balance-active-set.md) | Balance of the active bot set on 49/32 and 43/38: roster averages, paired change and designer options |`
4. Fill section 8 of this plan with measured values and set Status to `Built`.

### Phase 6. Validate

`make check`, then `make test`. Both must pass with no change to `sim/test/golden/`.

## 5. Guardrails

**Stop and ask**

- PR 210 is not merged (setup check fails), or a cited line no longer matches.
- `experiment new` or `experiment run` refuses a manifest.
- Any game is not `complete`, `failures.json` is not `[]`, or a replay differs. Report the game IDs. Do not rerun with `supersedes` without approval.
- A golden replay or any test changes.

**Never**

- Change code, bots, weights, rules, the game package or a variant. This is a measurement.
- Run the two experiments at the same time, or reuse doc 42 seeds.
- Hand-edit generated files (`rules.yaml`, `game-packages/_schema/*.json`, `*.pdf`, `*.inputs.json`, `sim/test/golden/`) or files under `sim/experiments/runs/` except by the `sim` commands above.
- Commit the study files, a `*.sqlite` file or scratch scripts.
- Recommend a rules change in doc 52. The designer decides (section 4 Phase 5).

## 6. Finish

**Commits** (one branch from main, conventional commits)

1. `chore(sim): balance-active manifests for 49/32 and 43/38 (doc 51)`: the two manifests.
2. `chore(sim): balance-active runs and analysis (doc 51)`: both run folders, analyses and `paired-vs-49-32.md`.
3. `docs: balance of the active bot set (doc 52), DEC-98 and DEC-99`: doc 52, doc 13, README, this plan.

Run `make check` and `make test` before each commit. The PR body lists the two roster averages, the classifications, the paired change, the replay results and the checks run.

**Done when**

- Both runs print `{"complete":800}` and `800/800 games identical`.
- Both `analysis-v2/report.md` files and `paired-vs-49-32.md` exist.
- `grep -c "^| DEC-9[89] " docs/prototype/13-design-decisions.md` prints `2`.
- Doc 52 exists with the six sections; section 8 below holds measured values.
- `make check` and `make test` pass; `git status sim/test/golden` shows nothing.

## 7. Decision log (paste into doc 13 section 1)

| DEC-98 | Balance studies use the active bot set: State `S-CON@4`, `S-ADAPT@4`, `S-MIL@4`, `S-FLOW@2`; PKK `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4`, `P-FLOW@2` (16 cells, equal weight). `S-POL@4` and `P-POL@4` stay registered and leave the headline averages. Legacy players (v1, v2, v5 to v7, counters @3, search @1) stay registered so recorded runs replay | The doc 37 roster of 16 v4 cells; deleting legacy players | Owner, 2026-12-09. `P-POL@4` lost 200 of 200 games in doc 42 and raised the State average; the FLOW bots are the readable seats; deletion would break replays of recorded runs | High |
| DEC-99 | The balance target stays a State equal-weight roster average of 60 to 65% over the 16 active cells (DEC-98). It is measured on the game rules (49/32) and on the test variant 43/38 with the same 50 evaluation seeds | 70% State (owner estimate of 2026-12-08); 70% against `P-SURV@4` | Owner, 2026-12-09. Keeps the target of docs 36 to 42, so results compare with earlier studies | High |

## 8. Results

| Run | State roster average | Interval | Classification |
|:--|:--|:--|:--|
| `balance-active-49-32` | 30.8% | [28.5%, 32.9%] | State below the target |
| `balance-active-43-38` | 58.1% | [54.9%, 61.1%] | State below the target |
| Paired change 49/32 to 43/38 | +27.4 pp | [+23.9, +30.8] | |

## 9. Acceptance criteria

| ID | Check |
|:--|:--|
| AC1 | Both manifests validate with the thresholds of R2 and the same fingerprints |
| AC2 | 800 of 800 games complete in each run; `failures.json` is `[]` |
| AC3 | 800/800 games replay identically in each run |
| AC4 | Both analyses and the paired comparison exist |
| AC5 | Doc 52 reports both averages, classifications and the paired change, and lists options without a rules recommendation |
| AC6 | DEC-98 and DEC-99 are in doc 13; README rows added |
| AC7 | `make check` and `make test` pass with no golden change |
| AC8 | No file outside the manifests, the two run folders and the docs of Phase 5 changes |

## 10. Model

Recommended: `medium` effort on a smaller coding model. Reason: no code changes and every command is given; the work is long-running runs with `--resume` and a report.
