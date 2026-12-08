# 50 S-FLOW@2 search build plan

**Status** Built, AC3 not met (section 8; doc 49 s14.7, FB-17). All decisions are made (FB-12 to FB-17, owner answers of 2026-12-05 and 2026-12-08).

**Source** Owner request of 2026-12-05: "Create a plan for improving the state side ... Add search to S-FLOW". The diagnosis of 2026-12-08 (section 2, evidence E5) changed the candidate pool. `R1` to `R6` and `AC1` to `AC8` identify requirements and checks.

## 1. Goal

`S-FLOW@2` replaces `S-FLOW@1`. It is the State flowchart bot with search on card decisions. All decisions are made.

- **R1** Card decisions: S-CON@4's search (same weights, 2-move lines, 1,800-step budget) picks the play. The unmodified `searchDecide` in `roster.ts` does the search (FB-13). Do not copy it.
- **R2** The pool is the sheet's moves first, then every generator candidate that is not a duplicate (FB-12, revised by FB-16). The sheet's own move is always candidate `000`. Moves are deduplicated by canonical command; the sheet's move wins a duplicate.
- **R3** "Why?" stays readable. Notes start with `S-FLOW@2 card <path>`. The path is the sheet row (`S1>assault`) when the search keeps the sheet's move. Otherwise it is `search>` plus the move's path (`search>train+civic`, `search>gen:op:state.sweep@limitedOp`).
- **R4** Every other decision kind (pivotal, legitimacy, legal politics, Civic Action, Redeploy) keeps the sheet rows. No search there.
- **R5** `S-FLOW@2` replaces `@1` (FB-14). `@1` is deleted: `flowStatePlayer("S-FLOW", 1)` returns null and `resolvePlayer("S-FLOW@1")` throws. No alias.
- **R6** Targets (FB-15): at least 8 wins of 50 against `P-SURV@4`; p95 decision time no more than `S-CON@4`'s on the same machine. Also report results against `P-FLOW@2` with no target. The 200-game replay check stays.

## 2. Context

**Setup**

- Node 24 is required (`sim/package.json`). Install: `make install`. Checks: `make check`, `make test`.
- Tools missing here is not a blocker: this plan changes no print source, so `make print` and `make rules` are not needed. Do not run them.
- Linux is the dev platform. CI runs `make test` on Windows only. Write path-safe code.
- A full campaign with search takes 15 to 50 s on Linux. The 50-seed runs need about 40 min on 4 cores. Run them in 4 background chunks.

**Verified evidence (do not re-verify)**

- **E1** `sim/src/cli/strategies/flow-common.ts:15,152-168`: `flowPlayer(id, version, faction, sheet, description, decide)` fixes the spec budget at `FLOW_BUDGET` (600) and returns `{candidateId: "flow:<path>", command, value: 0, components: {}, topAlternative: null, notes}`. A move that the projection refuses falls back to the generator's first candidate with path `fallback`.
- **E2** `sim/src/cli/players.ts:39-58`: `Choice` has `command?`, `value`, `components`, `topAlternative`, `notes`, `ranked?`, `line?`. `game-runner.ts:147-158`: the runner builds the budget from `player.spec.budget`, validates `choice.command` on the live state and records `ranked` and `line`.
- **E3** `sim/src/cli/strategies/roster.ts:253-332`: `searchDecide(family, request, ctx)` searches `request.candidates`. First pass in family round-robin until the reserve is left, re-samples the top 6, runs the 2-move line on the top 3, returns `candidateId`, `ranked`, `line`. `roster.ts:347`: `rosterPlayer(id, version)` returns the registered player. S-CON@4 is spec budget 1800, lookahead 2 (`roster.ts:107`).
- **E4** `sim/src/cli/strategies/flow-state.ts` (main, `d24b05a`): `Sheet.card()` is `checkReview(cardSheet())`. The Event gate sits inline in `cardSheet()`. `checkMoves(boxes)` builds the check-row moves. `flowStatePlayer` returns `flowPlayer("S-FLOW", 1, ...)` at the end of the file.
- **E5 Diagnosis, 2026-12-08, seeds 1 to 12, S-CON@4 vs P-SURV@4.** With a pool of only the sheet's moves (about 11 to 15 per decision), S-CON@4's own pick was outside the pool in 405 of 683 card decisions (59%). Misses by class: Limited Op plays 158, Op + Air Mobility 112, Train with Civic or Guards variants 54, other Operations 57, Events 24.
- **E6 Screen of that narrow pool**, seeds 1 to 45 against P-SURV@4: 1 State win (Wilson 0.4 to 11.6%), p95 1,583 ms. Target missed, so FB-16 widened the pool.
- **E7 Screen of the wide pool** (the prototype patch, section 3): seeds 1 to 12: 1 State win (S-CON@4 also wins 1 of these 12), 0 fallbacks, p95 1,289 ms. **50-seed pre-check (2026-12-08, Linux, patch before the seat-review fix, seeds 1 to 50 against P-SURV@4):** 8 State wins (Wilson 8.3 to 28.5%, all at final scoring), 50 of 50 games complete, 0 fallbacks, p95 1,383 ms. The win count meets AC2 with no margin. The p95 is above the S-CON@4 sample of about 1.1 s (2 seeds only), so AC3 may fail: the executor measures both on the same machine and stops to ask if it does (section 6).
- **E8 Baselines** (doc 49 s14.2, s14.6, Linux, seeds 1 to 50): `S-CON@4` wins 12 of 50 against `P-SURV@4` (14.3 to 37.4%). `S-FLOW@1` wins 0 of 50. `P-FLOW@2` wins 43 of 50 against `S-CON@4` (73.8 to 93.0%). `S-CON@4` p95 decision time is about 1.1 s (measured on seeds 1 to 2: 1,087 ms).
- **E9 References to migrate** (search `grep -rn "S-FLOW@1" sim docs --include=*.ts --include=*.md`, excluding `docs/prototype/49-*`): `sim/src/cli/strategies/flow-pkk.ts:104` (comment), `flow-common.ts:3` (comment), `flow-state.ts:1,21,22,582`, `sim/src/cli/seat.ts:78`, `sim/test/flow-bot.test.ts` (many), `sim/test/flow-pkk.test.ts:38,40,72`, `docs/prototype/26-bot-reference.md:74,77`, `docs/prototype/README.md:45`.
- **E10** `sim/src/cli/player-registry.ts:28`: the `-FLOW` branch calls `flowStatePlayer(family, Number(version))`. It needs no change.

**Read budget** Do not explore beyond these.

- `sim/src/cli/strategies/flow-state.ts` (all), `flow-common.ts` (all), `roster.ts:100-135` and `253-350`.
- `sim/test/flow-bot.test.ts:1-100` and the `describe` names below line 100.
- `sim/test/flow-pkk.test.ts:30-80`, `sim/src/cli/seat.ts:70-130`, `sim/src/cli/players.ts:39-60`, `sim/src/cli/game-runner.ts:140-160`.
- `docs/prototype/49-flowchart-bots-proposal.md` section 14 (lines 421 to the end), `26-bot-reference.md:70-80`, `README.md:45`.
- `docs/prototype/50-assets/sflow2-prototype.patch` and `accept-state.ts.txt`.

## 3. The prototype patch

`docs/prototype/50-assets/sflow2-prototype.patch` is a verified prototype against main `d24b05a` (`git apply --check` passes). With it, `tsc`, `eslint` and the tests in `flow-bot.test.ts`, `flow-pkk.test.ts`, `bot-seat.test.ts` and `full-campaign-players.test.ts` pass. It also touches `players.ts` and `game-runner.ts` (the `considered` list). It contains Phases 1 and 2 below. The executor applies it, then does steps 3.1 to 3.3, then the rest. If `git apply` fails, stop and ask (section 6).

What the patch does:

- `flow-common.ts`: `SearchPart` type; `flowPlayer` takes a `budget` parameter (default `FLOW_BUDGET`) and a decide result may carry `search`; the `Choice` carries the search's `value`, `components`, `topAlternative`, `notes`, `ranked`, `line`.
- `flow-state.ts`: `VERSION = 2`. New `eventMove()` (the Event gate, extracted from `cardSheet()`), new `searchMoves()` (sheet move, Event, check moves, Pass, then all generator candidates as `gen:<family>`; legal and unique), new `searchCard()` using `rosterPlayer("S-CON", 4)`. `flowStatePlayer` returns `flowPlayer(..., search.spec.budget)`.
- Candidate IDs are `flow:<3-digit index>:<path>`. Index `000` is the sheet's own move.
- Seat review (Codex finding on PR 209, verified): `Choice` gets an optional `considered` list (`players.ts`). `flowPlayer` uses the search's chosen pool ID (`flow:<index>:<path>`) as `candidateId`, so the selected ID and the ranked IDs agree. `decideObserved` (`game-runner.ts`) adds the considered candidates to the candidates it returns, so `withReview` in `seat.ts` resolves every ranked ID and the Why panel shows the compared plays.
- `seat.ts`, `flow-pkk.ts`, `flow-common.ts` comments and tests: `S-FLOW@1` becomes `S-FLOW@2`.
- `flow-bot.test.ts`: `game(seed)` caches one search game per seed; new tests listed in section 5.

## 4. Work

### Phase 1. Failing tests (before the patch)

Add to `sim/test/flow-bot.test.ts` the tests of section 5 first, referencing `S-FLOW@2`. Run `cd sim && npx vitest run test/flow-bot.test.ts`. Each new test must fail (`S-FLOW@2` does not resolve). Record the failing names. If you start from the patch, the tests are already in it: run `git stash`-free by applying only the test hunks first (`git apply --include=sim/test/flow-bot.test.ts docs/prototype/50-assets/sflow2-prototype.patch`), confirm failures, then apply the rest (`git apply --exclude=sim/test/flow-bot.test.ts ...`).

### Phase 2. Bot (flow-common.ts, flow-state.ts, seat.ts)

1. Apply the remaining patch hunks (command above).
2. `make check`. Fix any error with a root-cause fix.
3. Delete `S-FLOW@1`: `grep -rn "S-FLOW@1" sim` must show only the two test lines that assert `@1` is gone (`flowStatePlayer("S-FLOW", 1)` null, `resolvePlayer("S-FLOW@1")` throws).
4. The p95 under 50 ms test is already removed by the patch. Time is measured in acceptance (AC3), not in CI.

### Phase 3. Docs

1. `docs/prototype/26-bot-reference.md:74`: replace the `S-FLOW v1` row with: `| S-FLOW v2 | State | Flowchart sheet (doc 49 s7) with S-CON@4's search over the sheet's moves and the generator's candidates on card decisions. "Why?" names the sheet row, or \`search>\` plus the move (doc 50). Replaces v1 |`. In line 77 write `S-FLOW@2`.
2. `docs/prototype/README.md`: add a row for `50-sflow-search-build-plan.md` and in the doc 49 row change the sections list to include section 14.7.
3. `docs/prototype/49-flowchart-bots-proposal.md`: add section `14.7 S-FLOW@2` with the decision rows of section 7 (copy them exactly) and the acceptance table of section 8 filled with the measured results. Update the Status line of this plan to `Built`.
4. Run the format check for instruction files only if you touch `AGENTS.md` (you must not).

### Phase 4. Acceptance (measure, then write section 8)

1. Copy `docs/prototype/50-assets/accept-state.ts.txt` to a scratch directory outside the repo as `accept.ts`. Fix the three absolute import paths at the top to your checkout.
2. Run it for each pairing in 4 background chunks, for example (repeat for each pairing; output is one JSON line per seed with `winner`, `reason`, `fallbacks`, `ms`, `paths`):
   `node accept.ts S-FLOW@2 P-SURV@4 1 13` (then 14 26, 27 38, 39 50).
   Pairings: `S-FLOW@2` vs `P-SURV@4` (seeds 1 to 50); `S-CON@4` vs `P-SURV@4` (seeds 1 to 50, for the time cap); `S-FLOW@2` vs `P-FLOW@2` (seeds 1 to 50, no target); `S-FLOW@2` vs `P-RANDOM@1`, seeds 1 to 200 for the replay check: run twice and compare `finalHash` per seed.
3. Reject the run first: every expected seed must appear exactly once with `status` equal to `"complete"`, in every run (both replay runs included). An incomplete or missing game voids the pairing: report it, fix the cause, rerun. Only then compute: State wins and the Wilson 95% interval (z = 1.96); fallbacks (must be 0); p95 of all `ms` values per State bot. Replay check: the two runs agree on `finalHash` for all 200 seeds and all 200 are complete.
4. Pass rule: AC2 to AC4 below. If AC2 or AC3 fails, stop and ask (section 6).

## 5. Test plan (in `sim/test/flow-bot.test.ts`)

- **Registration**: `resolvePlayer("S-FLOW@2").spec` matches `{faction: "state", role: "qualified", access: "observation", family: "S-FLOW", version: 2, budget: 1800}`; `flowStatePlayer("S-FLOW", 1)` is null; `resolvePlayer("S-FLOW@1")` throws; the seat list offers `S-FLOW@2` and not recommended.
- **Campaigns**: seeds 1 to 3 against `P-RANDOM@1` complete with no `fallback` note and more than 20 decisions; the same seeds replay with identical hashes.
- **Search on every card**: every card decision note matches `/2-move line|single candidate/`, `selected` starts with `flow:`, every `ranked` id matches `/^flow:\d{3}:/`, transitions are at most 1,800, and some decision ranks more than one candidate.
- **Rows reached**: paths include `S1>assault`, `event:unshaded`, `civic-action`, `redeploy`, `S0>pass`, `search>assault`, `search>sweep`, `search>train`, `search>pass`. If a `search>` row is not reached on seeds 1 to 3, widen the seeds to 1 to 6 and keep the assertion. Do not delete a row to pass.
- **Pool**: `searchMoves()` on a State card start puts the sheet's own move first, has no duplicate commands, every move is legal, includes Pass and `train+civic`.
- **Seat review**: `seatStep` for `S-FLOW@2` on a State card start returns a record whose `selected` matches `/^flow:\d{3}:/`, whose `review` has more than one entry, whose first entry is the selected ID, and whose every ID matches `/^flow:\d{3}:/`. Mutation check: drop `considered` from the runner return; this test must fail.
- **Prefix**: a decision whose best ranked id is not `flow:000:` has a path starting `search>`; one whose best is `flow:000:` has none.
- **Kept tests**: Choice.command contract, real-decision test, 35 qualification fixtures, the ~30 sheet-row tests: names change from `@1` to `@2` only. The sheet-row tests construct `Sheet` directly and run no search.
- Each new test must fail if its rule is inverted. Mutation-check three of them (for example make the pool drop the generator candidates; the "Prefix" and "rows reached" tests must fail).

## 6. Guardrails

**Stop and ask**

- `git apply --check` of the patch fails or a line cited here no longer matches.
- A golden replay changes (`sim/test/golden/`). Never run `UPDATE_GOLDEN=1`.
- AC2 (8 of 50) or AC3 (time cap) fails. Report the numbers. Do not tune weights, search or the pool to pass. That is a design decision.
- Any fallback in the 300 acceptance games.
- A test needs a rules change, a new dependency, a CI change or a module-boundary change.

**Never**

- Edit `roster.ts` search or S-CON@4 weights. Add no `S-FLOW@1` alias or wrapper. Keep no copy of the search.
- Hand-edit generated files (`rules.yaml`, `game-packages/_schema/*.json`, `*.pdf`, `*.inputs.json`, `sim/test/golden/`).
- Touch `archive/`. Commit a `*.sqlite` file, the acceptance scripts or their output. Commit experiment flags.
- Skip, quarantine or loosen a test to get green. Put a model ID in a commit or PR.

## 7. Decision log (paste into doc 49 s14.7)

| Id | Decision | Answer |
|---|---|---|
| FB-12 | Candidate pool of `S-FLOW@2` | Sheet moves only (2026-12-05). Revised 2026-12-08, see FB-16: the sheet's moves first, then every generator candidate |
| FB-13 | Search | S-CON@4 as it is: same weights, 2-move lines, 1,800-step budget; the roster search is reused, not copied |
| FB-14 | Version | `S-FLOW@2` replaces `@1`. `@1` is deleted |
| FB-15 | Targets | Parity plus time cap: 8 or more wins of 50 against `P-SURV@4`; p95 decision time no more than `S-CON@4`'s on the same machine; results against `P-FLOW@2` reported with no target; 200-game replay check stays |
| FB-16 | Pool after diagnosis (2026-12-08) | A pool of the sheet's moves alone won 1 of 45 and missed S-CON@4's pick in 59% of decisions. The pool is now the sheet's moves plus all generator candidates. A "Why?" names a sheet row only when the search keeps the sheet's move |

## 8. Acceptance (measured 2026-12-08)

Code of commit 1f9c337; Linux, 4 cores; one pairing at a time with 4 games in parallel. Every game complete; 0 fallbacks in all 550 games.

| State bot | PKK bot | State wins | Wilson 95% | Notes |
|:--|:--|:--|:--|:--|
| `S-FLOW@2` | `P-SURV@4` | 8 of 50 | 8.3 to 28.5% | AC2 met (target 8 or more). p95 1,329 ms, 0 fallbacks. Pre-check: 8 of 50, 8.3 to 28.5%, p95 1,383 ms |
| `S-CON@4` | `P-SURV@4` | 12 of 50 | 14.3 to 37.4% | p95 1,184 ms. AC3 not met: `S-FLOW@2` is 145 ms (12%) higher. FB-17: recorded, no tuning |
| `S-FLOW@2` | `P-FLOW@2` | 7 of 50 | 7.0 to 26.2% | no target. p95 1,876 ms, 0 fallbacks |
| `S-FLOW@2` | `P-RANDOM@1` | 200 of 200 | 98.1 to 100% | two runs, 200 of 200 identical final hashes. p95 1,395 and 1,427 ms, 0 fallbacks |

## 9. Finish

**Commits** (one branch `claude/sflow-search`, conventional commits)

1. `test: failing tests for S-FLOW@2 search` (Phase 1).
2. `feat: S-FLOW@2 with S-CON@4 search over sheet moves and generator candidates` (Phase 2).
3. `docs: S-FLOW@2 in bot reference, README and doc 49 s14.7` (Phase 3 and acceptance results).

Run `make check` and `make test` before each commit. The PR body lists scope, the acceptance table, the stop-and-ask checks that passed, tests run and the risk below.

**Risks**

- Windows CI time: `flow-bot.test.ts` takes about 115 s on Linux. Each test has a 240 s timeout. If Windows CI times out, report it and ask. Do not cut seeds without approval.
- The time cap: sheet building and check-row trials add cost on top of S-CON@4's search (E7: p95 1.29 s against about 1.1 s). If AC3 fails, report it.

**Done when**

- `grep -rn "S-FLOW@1" sim docs --include=*.ts --include=*.md` shows only doc 49 history, the two test lines that assert `@1` is gone, and this plan.
- `make check` and `make test` pass. The tests of section 5 pass.
- Section 8 holds measured values, AC2 and AC3 hold, and fallbacks are 0.

## 10. Acceptance criteria

| ID | Check |
|:--|:--|
| AC1 | Section 5 tests pass; `@1` does not resolve |
| AC2 | `S-FLOW@2` wins 8 or more of 50 against `P-SURV@4` |
| AC3 | p95 State decision time of `S-FLOW@2` is no more than that of `S-CON@4` on the same machine |
| AC4 | Every acceptance game has status `complete`; 0 fallbacks; 200 of 200 identical replays |
| AC5 | Every card note names a sheet row or `search>` move; the seat review lists the searched plays |
| AC6 | `make check` and `make test` pass with no golden change |
| AC7 | Docs updated per Phase 3 |
| AC8 | Results against `P-FLOW@2` recorded |

## 11. Model

Recommended: `high` effort on a strong coding model. Reason: several layers, a 40-minute measurement run and a stop-and-ask gate on the targets.
