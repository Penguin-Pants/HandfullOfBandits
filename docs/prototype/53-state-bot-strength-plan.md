# 53 Stronger State bot (doc 52 option d): build plan

**Status** Built. Result in [54](54-state-bot-strength.md): `S-SEARCH@2` won the screen; label `not shown stronger`.

**Source** Owner request of 2026-12-11: "Plan a stronger State bot (option d)", after doc 52 s4. `R1` to `R6` and `AC1` to `AC8` identify requirements and checks.

## 1. Goal

Test whether one of three State bot candidates beats `S-CON@4`, the strongest State bot of the active set (DEC-98). The work is a cheap screen, then one acceptance run for the screen winner. It does not change the roster. All decisions are made.

- **R1** Register three State players next to `S-CON@4` (DEC-100). Each stays registered afterwards, so recorded runs replay (DEC-98). Nothing else in the bots changes.
  - `S-SEARCH@2`: the 4-ply search of `S-SEARCH@1` with `S-CON@4` weights at the leaves and for other decisions. Budget 3,000.
  - `S-CON@8`: `S-CON@4` with a 3,600-step budget (twice v4).
  - `S-CON@9`: `S-CON@4` with `oppPotential` 1.3 (was 1) and `oppControlPop` 0.8 (was 0.4). Budget 1,800.
- **R2** Screen `state-screen-7201`: stage `development`, game rules (49/32), State `S-CON@4`, `S-SEARCH@2`, `S-CON@8`, `S-CON@9`, each against `P-SURV@4` and `P-FLOW@2`, development seeds 7201 to 7230. 240 games.
- **R3** Promotion rule (fixed, DEC-100). `W` is a player's State wins over its 60 screen games. A candidate is eligible when `W` is above the `W` of `S-CON@4` and its State decisions on the screen run have p95 at most 5,000 ms and max at most 15,000 ms (the B-2 budget of doc 43 s3a). The eligible candidate with the largest `W` is the winner. Ties break in this order: `S-CON@9`, `S-CON@8`, `S-SEARCH@2`. With no eligible candidate there is no acceptance run: finish Phase 4, skip Phase 5 and go to Phase 6 to report "no candidate promoted". Do not tune.
- **R4** Acceptance `state-accept-1002650`: stage `baseline`, game rules (49/32), State `S-CON@4` and the winner, each against `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4` and `P-FLOW@2`, evaluation seeds 1002650 to 1002699. 400 games.
- **R5** Acceptance bar (DEC-101). The paired change of the State equal-weight roster average over the four PKK bots, winner minus `S-CON@4`, has a 95% seed-cluster interval with its lower end above 0 pp. The winner's State decisions on the acceptance run meet the same time cap as R3. Label the result `stronger within the time cap`, `stronger, over the time cap` or `not shown stronger`.
- **R6** Report doc 54 with the screen, the acceptance result and designer options. Do not recommend a roster change. DEC-98 stays as it is.

**Power note.** The same design on the doc 52 run gives `S-FLOW@2` minus `S-CON@4` = +4.0 pp [-3.5, 11.0] (E7). The bar needs a gain of about +7.5 pp. A result of `not shown stronger` is a valid outcome. Do not rerun for a different outcome.

## 2. Context

**Setup**

- Node 24 is required. If `node --version` is not 24, use `/opt/node24/bin` first in `PATH` where it exists. Install: `make install`. Checks: `make check`, `make test`.
- Prerequisite: the pull request that adds this plan is merged. Check: `test -f docs/prototype/53-state-bot-strength-plan.md`. If it fails, stop and ask. Start a branch from the latest main.
- Run every `sim` command from `sim/` as `node src/cli/main.ts <command>`. Scratch files go in a scratch directory outside the repository.
- Scripts: copy `docs/prototype/53-assets/paired-state.ts.txt` and `timing-state.ts.txt` to `<scratch>/paired-state.ts` and `<scratch>/timing-state.ts`. Run them as `node <scratch>/paired-state.ts <repo> <run-dir> <base-id> <new-id>` and `node <scratch>/timing-state.ts <repo> <run-dir> <state-id>`. `<repo>` is the absolute checkout path; `<run-dir>` is a run folder such as `experiments/runs/state-screen-7201` (relative to `sim/`).
- Runs use 4 workers. Never run two experiments at the same time. A background command stops at 2 hours: run the same command with `--resume` until it prints `{"complete":<n>}` for the full game count.
- `make print` and `make rules` are not needed: no print source or `research/` file changes. Do not run them.

**Verified evidence (do not re-verify)**

- **E1** `sim/src/cli/strategies/roster.ts:107-109,118-121,123-129,132`: `V4_SEARCH` is `{ lookahead: 2, budget: 1800 }`; `V4` maps every `V1` family to version 4; `V5` builds State versions 5 to 7 with the `spending` helper; `FAMILIES` lists every registered version; `CURRENT` keeps version 4 only. `roster.ts:336`: every roster spec has role `qualified`. `spec()` uses `family.budget ?? SEARCH_BUDGET`.
- **E2** `sim/src/cli/strategies/search.ts:40-43,144`: the `SEARCH` array holds `S-SEARCH@1` (base `S-CON@5`, budget 3,000 from `BUDGET`) and `P-SEARCH@1`. Every search spec has role `qualified`. For non-card decisions it delegates to the base family's player.
- **E3** `sim/test/bot-retune-v4.test.ts:38-43` asserts `CURRENT` has 8 families at version 4 and `FAMILIES` has 8 at version 4. `sim/test/search-bot.test.ts:33-38` asserts `S-SEARCH@9` is unknown. New versions 8 and 9 and `S-SEARCH@2` break neither.
- **E4** `sim/src/cli/experiment-manifest.ts:36,237,265`: stages `baseline`, `options`, `adversarial` and `confirmation` need evaluation seeds and frozen fingerprints. Stages `pilot`, `baseline`, `options` and `confirmation` accept `qualified` players only. Stage `development` needs development seeds and accepts any role. `experiment-manifest.ts:141`: the player fingerprint covers `sim/src/cli/strategies`. The acceptance manifest freezes it, so no code may change between that manifest and the end of that run.
- **E5** `sim/src/cli/experiment-analysis.ts:374-389` (`compareVersions`) pairs only versions of one family. `comparePairedRuns` (`:210`) pairs one cell across two runs. Neither pairs `S-SEARCH@2` with `S-CON@4`, so the paired change comes from `paired-state.ts` (tested on the doc 52 run).
- **E6** Seeds: no manifest uses development seeds 7201 to 7230 (used: 7001 to 7015, 7101 to 7110, 9001 to 9100) or evaluation seeds 1002650 to 1002699 (used: 1002500 to 1002549, 1002600 to 1002649). Doc 49 used development seeds 1 to 50 without a manifest. Registry ranges: development 1 to 99999, evaluation 1000000 to 1099998 (`sim/experiments/seed-registry.json`).
- **E7** Doc 52 run `balance-active-49-32` (`S-CON@4` and `S-FLOW@2`, 50 seeds, four PKK bots), measured with the two scripts: `S-CON@4` 30.0%, `S-FLOW@2` 34.0%, paired change +4.0 pp [-3.5, 11.0]. State decision time: `S-CON@4` median 427 ms, p95 1,677 ms, max 3,664 ms; `S-FLOW@2` median 572 ms, p95 1,953 ms, max 3,778 ms.
- **E8** Smoke run, 2026-12-11, with the three registrations of Phase 2 applied and then reverted: `experiment new` validated the screen study; 6 games (the three candidates against `P-SURV@4`, seeds 7201 and 7202) all `complete`; `experiment replay` printed `6/6 games identical`; `tsc` and `eslint` found nothing. State decision time on those short games: `S-SEARCH@2` p95 3,136 ms (161 decisions), `S-CON@8` p95 1,463 ms, `S-CON@9` p95 1,230 ms. The samples are small. `S-SEARCH@1` had p95 3.9 s and max 6.4 s in doc 43 s3a, so the time cap can bind for `S-SEARCH@2`.
- **E9** Doc 52 s3: at 49/32 `S-CON@4` wins 14% against `P-SURV@4`, 18% against `P-EXP@4`, 82% against `P-ADAPT@4` and 6% against `P-FLOW@2`. Doc 49 s14.2: the PKK Agitation room in Propaganda rounds 2 and 3 is mostly PKK Control. `oppPotential` and `oppControlPop` price that room (`evaluation.ts`, `Weights`).
- **E10** Doc 52 s5: `runs/*/games/` is gitignored (`sim/experiments/.gitignore`). A committed run needs `experiment archive <run-dir>` (writes `replays.jsonl.gz` and `review/`) so that it replays. Run it after `experiment analyze`.
- **E11** `sim/eslint/literals.js` reports a number literal in game code. If `make check` reports one, add `// literal-ok: <reason>` on the line. The prototype of Phase 2 needed none.

**Read budget** Do not explore beyond these.

- `sim/src/cli/strategies/roster.ts:100-135`, `sim/src/cli/strategies/search.ts:36-45`.
- `sim/test/search-bot.test.ts:1-24` and `92-99`, `sim/test/bot-retune-v4.test.ts:1-45`.
- `docs/prototype/52-balance-active-set.md` (layout reference for doc 54), `docs/prototype/13-design-decisions.md:1-10` and the last table rows, `docs/prototype/26-bot-reference.md:60-80`, `docs/prototype/README.md` (last table rows).

## 3. Study files

Write both files in a scratch directory outside the repository. Replace `<repo>` with the absolute checkout path.

`state-screen-7201.study.json`:

```json
{
 "schemaVersion": 1,
 "id": "state-screen-7201",
 "stage": "development",
 "description": "Doc 53 screen: S-CON@4 against the candidates S-SEARCH@2, S-CON@8 and S-CON@9 (DEC-100). Game rules (49/32), 30 development seeds, P-SURV@4 and P-FLOW@2. Not an acceptance run.",
 "scenario": "full-campaign",
 "package": {"dir": "<repo>/game-packages/kurdish-coin/0.1.0"},
 "conditions": [{"id": "default", "options": {}}],
 "matchups": [
  {"state": "S-CON@4", "pkk": "P-SURV@4"}, {"state": "S-CON@4", "pkk": "P-FLOW@2"},
  {"state": "S-SEARCH@2", "pkk": "P-SURV@4"}, {"state": "S-SEARCH@2", "pkk": "P-FLOW@2"},
  {"state": "S-CON@8", "pkk": "P-SURV@4"}, {"state": "S-CON@8", "pkk": "P-FLOW@2"},
  {"state": "S-CON@9", "pkk": "P-SURV@4"}, {"state": "S-CON@9", "pkk": "P-FLOW@2"}
 ],
 "seeds": {"registry": "development", "blocks": [{"from": 7201, "count": 30}]},
 "repeats": {"perGame": 1, "subset": 0},
 "limits": {"commands": 4000, "decisionMs": null, "gameMs": 1800000},
 "concurrency": 4,
 "analysis": {"reportVersion": 1, "bootstrap": {"samples": 2000, "seed": 1}, "warnings": {"cellWinPercent": 80, "rosterAveragePercent": 60, "marginGap": 10}, "exclusions": []}
}
```

`state-accept-1002650.study.json`: the same, with these changes. Replace `<WINNER>` with the winner's ID from Phase 4.

- `"id": "state-accept-1002650"`
- `"stage": "baseline"`
- `"description": "Doc 53 acceptance: S-CON@4 against <WINNER> (DEC-101). Game rules (49/32), 50 evaluation seeds, the four PKK bots of the active set (DEC-98). 400 games."`
- `"matchups"`: for each State player `S-CON@4` and `<WINNER>`, four entries with `"pkk"` set to `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4` and `P-FLOW@2`. Eight entries in total.
- `"seeds": {"registry": "evaluation", "blocks": [{"from": 1002650, "count": 50}]}`

## 4. Work

### Phase 1. Failing tests

1. Create `sim/test/state-candidates.test.ts` with this content.

```ts
// State strength candidates (doc 53, DEC-100): S-SEARCH@2, S-CON@8 and S-CON@9 next to S-CON@4.
import { describe, expect, it, vi } from "vitest";
import { resolvePlayer } from "../src/cli/player-registry.ts";
import { FIXTURES, runFixture } from "../src/cli/qualification.ts";
import { CURRENT, FAMILIES } from "../src/cli/strategies/roster.ts";
import { engine, ruleset } from "./board.ts";

vi.setConfig({ testTimeout: 240_000 });

const params = (id: string): Readonly<Record<string, unknown>> => resolvePlayer(id).spec.params;

describe("State strength candidates (doc 53)", () => {
  it("registers S-SEARCH@2 on S-CON@4's weights with a 3,000-step budget", () => {
    expect(resolvePlayer("S-SEARCH@2").spec).toMatchObject({ faction: "state", role: "qualified", budget: 3000 });
    expect(params("S-SEARCH@2")).toMatchObject({ resources: 0.05, oppPotential: 1, oppControlPop: 0.4, potentialModel: "capped", depth: 4, base: "S-CON@4" });
  });

  it("keeps S-SEARCH@1 on S-CON@5's weights", () => {
    expect(params("S-SEARCH@1")).toMatchObject({ resources: -0.3, base: "S-CON@5" });
  });

  it("registers S-CON@8 as S-CON@4 with a 3,600-step budget", () => {
    expect(resolvePlayer("S-CON@8").spec.budget).toBe(3600);
    expect(resolvePlayer("S-CON@4").spec.budget).toBe(1800);
    expect(params("S-CON@8")).toEqual(params("S-CON@4"));
  });

  it("registers S-CON@9 as S-CON@4 with oppPotential 1.3 and oppControlPop 0.8", () => {
    expect(resolvePlayer("S-CON@9").spec.budget).toBe(1800);
    expect(params("S-CON@9")).toEqual({ ...params("S-CON@4"), oppPotential: 1.3, oppControlPop: 0.8 });
  });

  it("leaves the qualified roster at version 4", () => {
    expect(new Set(CURRENT.map((f) => f.version))).toEqual(new Set([4]));
    expect(CURRENT).toHaveLength(8);
    expect(FAMILIES.filter((f) => f.id === "S-CON").map((f) => f.version)).toEqual([1, 2, 4, 5, 6, 7, 8, 9]);
  });

  it.each(["S-SEARCH@2", "S-CON@8", "S-CON@9"])("%s passes every applicable qualification fixture", (id) => {
    const player = resolvePlayer(id);
    for (const f of FIXTURES) {
      const r = runFixture(engine, ruleset, f, player);
      expect(r.passed, `${f.id}: ${r.detail}`).toBe(true);
    }
  });
});
```

2. Run `cd sim && npx vitest run test/state-candidates.test.ts`. Confirm these fail with `Unknown player` or a version-list mismatch: the three registration tests, the roster test and the three fixture tests. The `S-SEARCH@1` test passes at once; it guards the old player.

### Phase 2. Registrations

1. `sim/src/cli/strategies/roster.ts`, after the `V5` line (`roster.ts:121`), add:

```ts

/**
 * Doc 53 screen candidates (DEC-100), State only, both on S-CON@4's weights. v8: a 3,600-step budget
 * (twice v4). v9: PKK Agitation room and PKK Control priced higher (oppPotential 1.3, oppControlPop 0.8).
 */
const STRONGER: readonly Family[] = V4.filter((f) => f.id === "S-CON").flatMap((f) => [
  { ...f, version: 8, budget: 3600 },
  { ...f, version: 9, weights: { ...f.weights, oppPotential: 1.3, oppControlPop: 0.8 } },
]);
```

2. `roster.ts`, in `FAMILIES`, add `  ...STRONGER,` on the line after `  ...V5,`.
3. `sim/src/cli/strategies/search.ts`, in the `SEARCH` array, add this entry between the `S-SEARCH` version 1 line (`search.ts:41`) and the `P-SEARCH` line:

```ts
  { id: "S-SEARCH", version: 2, faction: "state", base: { id: "S-CON", version: 4 }, description: "Determinized 4-ply search (audit Plan 2 S3) with S-CON@4 weights at the leaves and for other decisions (doc 53, DEC-100)." },
```

4. Delete nothing. Nothing replaces an older pattern.

### Phase 3. Validate and commit the code

1. `cd sim && npx vitest run test/state-candidates.test.ts`: all tests pass.
2. From the repository root: `make check`, then `make test`. Both pass with no change in `sim/test/golden/`.
3. Commit 1 (section 6).

### Phase 4. Screen

1. From `sim/`: `node src/cli/main.ts experiment new <scratch>/state-screen-7201.study.json --out experiments/manifests/state-screen-7201.json`. Expect `wrote experiments/manifests/state-screen-7201.json (package <hash>)`. Check `expected.thresholds` is `{"state": 49, "pkk": 32}` and `package.dir` is `../../../game-packages/kurdish-coin/0.1.0`.
2. In the background: `node src/cli/main.ts experiment run experiments/manifests/state-screen-7201.json --out experiments/runs/state-screen-7201`. Restart with `--resume` until it prints `experiment <hash> in experiments/runs/state-screen-7201: {"complete":240}`.
3. Validate: `failures.json` is `[]`; `node src/cli/main.ts experiment replay experiments/runs/state-screen-7201` prints `240/240 games identical` and exits 0.
4. `node src/cli/main.ts experiment analyze experiments/runs/state-screen-7201`. Do not quote its roster average: it mixes the four State players.
5. For each candidate `<c>` in `S-SEARCH@2`, `S-CON@8`, `S-CON@9`: run `node <scratch>/paired-state.ts <repo> experiments/runs/state-screen-7201 S-CON@4 <c>`. Each run prints two lines `P-FLOW@2: S-CON@4 <a> wins, <c> <b> wins of 30` and `P-SURV@4: ...`. `W` of `S-CON@4` is the sum of the two `<a>` values; `W` of `<c>` is the sum of the two `<b>` values.
6. For each of the four State players run `node <scratch>/timing-state.ts <repo> experiments/runs/state-screen-7201 <id>`. Note p95 and max.
7. Apply R3. Write down `W` and the time check of each candidate and the winner (or "none"). Do steps 8 to 10 in both outcomes. If there is no winner, skip Phase 5 after commit 2 and go to Phase 6.
8. Archive: `node src/cli/main.ts experiment archive experiments/runs/state-screen-7201`. Expect `archived 240 games`.
9. Archive check: copy the run folder without `games/` to `<scratch>/archcheck/state-screen-7201` (for example `mkdir -p <scratch>/archcheck/state-screen-7201 && (cd experiments/runs/state-screen-7201 && tar cf - --exclude=./games .) | (cd <scratch>/archcheck/state-screen-7201 && tar xf -)`). Run `node src/cli/main.ts experiment replay <scratch>/archcheck/state-screen-7201`. Expect `240/240 games identical`.
10. Run `make check` and `make test`, then commit 2 (section 6).

### Phase 5. Acceptance (only with a winner)

1. Write `state-accept-1002650.study.json` (section 3) with the winner. From `sim/`: `node src/cli/main.ts experiment new <scratch>/state-accept-1002650.study.json --out experiments/manifests/state-accept-1002650.json`. Check `expected.thresholds` is `{"state": 49, "pkk": 32}` and both fingerprints are not `null`.
2. Do not change any file under `sim/src` from now on. The player fingerprint is frozen.
3. In the background: `node src/cli/main.ts experiment run experiments/manifests/state-accept-1002650.json --out experiments/runs/state-accept-1002650`. Restart with `--resume` until it prints `{"complete":400}`.
4. Validate: `failures.json` is `[]`; `node src/cli/main.ts experiment replay experiments/runs/state-accept-1002650` prints `400/400 games identical` and exits 0.
5. `node src/cli/main.ts experiment analyze experiments/runs/state-accept-1002650`. Do not quote its roster average.
6. `node <scratch>/paired-state.ts <repo> experiments/runs/state-accept-1002650 S-CON@4 <WINNER>`. Record every printed line. The last line is the acceptance number of R5.
7. `node <scratch>/timing-state.ts <repo> experiments/runs/state-accept-1002650 S-CON@4` and the same for `<WINNER>`.
8. Apply R5 and choose the label.
9. Archive: `node src/cli/main.ts experiment archive experiments/runs/state-accept-1002650`. Expect `archived 400 games`.
10. Archive check: copy the run folder without `games/` to `<scratch>/archcheck/state-accept-1002650` as in Phase 4 step 9. Run `node src/cli/main.ts experiment replay <scratch>/archcheck/state-accept-1002650`. Expect `400/400 games identical`.
11. Run `make check` and `make test`, then commit 3 (section 6).

### Phase 6. Report and decision log

1. Write `docs/prototype/54-state-bot-strength.md` in the layout of `52-balance-active-set.md`: `## 1. Bottom line`, `## 2. What was tested`, `## 3. Findings`, `## 4. Decide (designer)`, `## 5. Two-pass review`, `## 6. Not changed`.
   - Bottom line: the screen winner (or "no candidate promoted" and why), and the acceptance label with the paired change and its interval.
   - What was tested: manifests, seeds, package hash, run folders, the three registrations.
   - Findings: a screen table (`W` per State player, p95, max, eligible yes or no); the screen cell table copied from `state-screen-7201/analysis-v2/report.md`; the acceptance cell table and the paired output copied unchanged; the timing lines. Label each finding `Verified` with its source file.
   - Decide (designer): list these options with no recommendation: (a) keep the active set (DEC-98) as it is; (b) let the winner replace `S-CON@4` in the 16-cell set (amends DEC-98 and the doc 52 baseline); (c) add the winner as a fifth State bot (20 cells, amends DEC-99's roster average); (d) plan another approach. Name which options the label supports.
2. Add DEC-100 and DEC-101 (section 7) as the last two rows of the table in `docs/prototype/13-design-decisions.md` section 1, after DEC-99.
3. `docs/prototype/26-bot-reference.md`: add these rows to the Player roster table after the `P-FLOW v2` row.
   - `| S-SEARCH v2 | State | S-CON@4's weights with the 4-ply determinized search of S-SEARCH v1 (doc 53). Screen candidate, not in the roster |`
   - `| S-CON v8 | State | S-CON v4 with a 3,600-step budget (doc 53). Screen candidate, not in the roster |`
   - `| S-CON v9 | State | S-CON v4 with oppPotential 1.3 and oppControlPop 0.8 (doc 53). Screen candidate, not in the roster |`
4. `docs/prototype/README.md`: add after the doc 53 row (the plan's own row already exists):
   - `| [54-state-bot-strength.md](54-state-bot-strength.md) | Stronger State bot: screen of three candidates, acceptance against S-CON@4 and designer options |`
5. Fill section 8 of this plan with the measured values and set Status to `Built`.

### Phase 7. Validate

`make check`, then `make test`. Both pass with no change in `sim/test/golden/`.

## 5. Guardrails

**Stop and ask**

- The plan is not merged (setup check fails), or a cited line no longer matches.
- `experiment new` or `experiment run` refuses a manifest.
- Any game is not `complete`, `failures.json` is not `[]`, or a replay differs. Report the game IDs. Do not rerun with `supersedes` without approval.
- A golden replay or any existing test changes, or `make check` asks for a change in module boundaries.
- The promotion rule gives no clear winner by its own wording.

**Never**

- Change an existing player, a weight of an existing family, the rules, the game package or a variant. The only code change is Phase 2.
- Tune a candidate after the screen, rerun the screen or the acceptance run for a different result, or change R3 or R5.
- Run the two experiments at the same time, reuse seeds across the two runs, or use the doc 51 seeds or doc 42 seeds.
- Change a file under `sim/src` after the acceptance manifest exists.
- Remove `S-CON@4`, `S-SEARCH@1` or a screen candidate. DEC-98 keeps recorded runs replayable.
- Hand-edit generated files (`rules.yaml`, `game-packages/_schema/*.json`, `*.pdf`, `*.inputs.json`, `sim/test/golden/`) or files under `sim/experiments/runs/` except by the `sim` commands above.
- Commit the study files, a `*.sqlite` file or the scratch copies of the scripts.
- Recommend a roster or rules change in doc 54. The designer decides.

## 6. Finish

**Commits** (one branch from main, conventional commits). Run `make check` and `make test` before each commit.

1. `feat(sim): register S-SEARCH@2, S-CON@8 and S-CON@9 screen candidates (doc 53)`: Phases 1 to 3.
2. `chore(sim): state-screen-7201 manifest and run (doc 53)`: Phase 4.
3. `chore(sim): state-accept-1002650 manifest and run (doc 53)`: Phase 5. Skip it when there is no winner.
4. `docs: stronger State bot results (doc 54), DEC-100 and DEC-101`: Phase 6.

The PR body lists the screen table, the winner, the acceptance label with the paired change and interval, the timing, the replay results and the checks run. When the screen has no winner, say so.

**Done when**

- `cd sim && npx vitest run test/state-candidates.test.ts` passes (8 tests).
- The screen run prints `{"complete":240}` and `240/240 games identical`. With a winner, the acceptance run prints `{"complete":400}` and `400/400 games identical`.
- Each archive copy replays: `240/240 games identical` (Phase 4 step 9) and, with a winner, `400/400 games identical` (Phase 5 step 10).
- `grep -c "^| DEC-10[01] " docs/prototype/13-design-decisions.md` prints `2`.
- `docs/prototype/54-state-bot-strength.md` exists with the six sections. Section 8 below holds measured values.
- `make check` and `make test` pass; `git status sim/test/golden` shows nothing.
- `git diff --name-only origin/main` lists only: the test file, `roster.ts`, `search.ts`, the one or two manifests, the one or two run folders and the docs of Phase 6.

## 7. Decision log (paste into doc 13 section 1)

| DEC-100 | Option (d) of doc 52 runs as a screen and then an acceptance run. Screen candidates, all State: `S-SEARCH@2` (S-CON@4 weights, 4-ply search, 3,000 steps), `S-CON@8` (S-CON@4 with 3,600 steps), `S-CON@9` (S-CON@4 with `oppPotential` 1.3 and `oppControlPop` 0.8). The screen uses 30 development seeds (7201 to 7230) against `P-SURV@4` and `P-FLOW@2` on the game rules. The eligible candidate with the most State wins goes to acceptance; ties break in the order `S-CON@9`, `S-CON@8`, `S-SEARCH@2`. No tuning after the screen. All three stay registered (DEC-98) | One fixed candidate (search only, budget only or weights only); tuning candidates after the screen | Owner, 2026-12-11. Weight screens of `S-FLOW@1` failed (doc 49 s14.3) and `S-SEARCH@1` used the weaker `S-CON@5` weights (doc 43 s3a), so the screen tests the three untested ideas once | Medium |
| DEC-101 | A State bot is stronger than `S-CON@4` when, on 50 evaluation seeds (1002650 to 1002699) against `P-SURV@4`, `P-EXP@4`, `P-ADAPT@4` and `P-FLOW@2` on the game rules (49/32), the paired change in its equal-weight State win rate has a 95% seed-cluster interval above 0 pp. Time cap (B-2): State decision p95 at most 5 s and max at most 15 s. DEC-98 does not change: the owner decides the roster after the results | A fixed win count; a point estimate only; no time cap; changing the roster in the same plan | Owner, 2026-12-11. One test separates a real gain from seed noise. The doc 52 design gave `S-FLOW@2` minus `S-CON@4` +4.0 pp [-3.5, 11.0], so the bar needs about +7.5 pp | High |

## 8. Results (fill in at Phase 4 and 5)

| Item | Value |
|:--|:--|
| Screen `W`: `S-CON@4`, `S-SEARCH@2`, `S-CON@8`, `S-CON@9` (of 60) | 4, 10, 6, 8 |
| Screen winner | `S-SEARCH@2` (screen p95 2,694 ms, max 3,526 ms) |
| Acceptance paired change (winner minus `S-CON@4`) | -19.0 pp [-27.0, -11.0] |
| Acceptance time (p95 and max, ms) | `S-SEARCH@2` 2,885 and 4,074; `S-CON@4` 1,070 and 1,877 |
| Label | `not shown stronger` |

## 9. Acceptance criteria

| ID | Check |
|:--|:--|
| AC1 | `state-candidates.test.ts` passes: 8 tests, including qualification fixtures for the three candidates |
| AC2 | The screen manifest validates with thresholds 49/32; 240 of 240 games complete, `failures.json` is `[]`, 240/240 replay identically, also from an archive copy |
| AC3 | The winner is chosen by R3 only, and the screen table in doc 54 shows `W`, p95 and max for every candidate |
| AC4 | With a winner: 400 of 400 games complete, `failures.json` is `[]`, 400/400 replay identically, also from an archive copy |
| AC5 | Doc 54 reports the label of R5 with the paired change and interval, and lists options without a roster recommendation |
| AC6 | DEC-100 and DEC-101 are in doc 13; README and doc 26 rows added |
| AC7 | `make check` and `make test` pass with no golden change |
| AC8 | No file outside the list in section 6 "Done when" changes |

## 10. Model

Recommended: `medium` effort on a smaller coding model. Reason: one small code layer with the exact edits given, then long runs with `--resume` and fixed rules for every decision. No regenerated files and no expected check failure.
