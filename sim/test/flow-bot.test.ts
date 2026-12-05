// S-FLOW@1: the NP-State flowchart bot (doc 49 s7, s10). Registered, legal over full campaigns,
// reproducible, explainable by node path, and qualified. The direct-command contract (Choice.command)
// has its own tests: a sheet command outside the generated set runs, an illegal one is refused.
import { describe, expect, it, vi } from "vitest";
import { decisionPoint, generateCandidates, type DecisionKind } from "../src/cli/candidates.ts";
import { decideObserved, runGame, type DecisionCommon, type JournalEvent } from "../src/cli/game-runner.ts";
import { observe, SearchRng } from "../src/cli/player-observation.ts";
import { resolvePlayer } from "../src/cli/player-registry.ts";
import { isObservationPlayer, type ObservationPlayer, type Player } from "../src/cli/players.ts";
import { FIXTURES, runFixture } from "../src/cli/qualification.ts";
import { seatPlayers, seatStep } from "../src/cli/seat.ts";
import { flowStatePlayer, Sheet } from "../src/cli/strategies/flow-state.ts";
import { BOX } from "../src/engine/coin/sequence/ct.ts";
import { MOD } from "../src/engine/coin/modifiers.ts";
import { TransitionBudget } from "../src/cli/players.ts";
import type { GameState } from "../src/engine/core/types.ts";
import { engine, inCampaign, play as playCommand, ruleset, setLevel, setMarkers, setPieces, setTrack, turnOf, withCard } from "./board.ts";

vi.setConfig({ testTimeout: 240_000 });

const SEEDS = [1, 2, 3];
const common: DecisionCommon = { id: "t", kind: "card", faction: "state" as const, player: "x", card: null, phase: "campaign", round: 0, firstEligible: null };
const commonFor = (kind: DecisionKind): DecisionCommon => ({ ...common, kind });

function play(seed: number, pkk: string): { status: string; paths: string[]; steps: JournalEvent[] } {
  const steps: JournalEvent[] = [];
  const status = runGame(engine, ruleset, "full-campaign", { gameId: `f${String(seed)}`, seed, conditionId: "flow", players: { state: "S-FLOW@1", pkk }, playerSeeds: { state: seed, pkk: seed + 100 }, repeat: 0 }, resolvePlayer, { commands: 4000, decisionMs: null }, (e) => steps.push(e));
  const decisions = steps.flatMap((e) => (e.t === "step" ? e.decisions : []));
  return { status, steps, paths: decisions.filter((d) => d.player === "S-FLOW@1").map((d) => d.notes.join(" ")) };
}

describe("S-FLOW@1 registration", () => {
  it("resolves S-FLOW@1 as a qualified State observation player and nothing else", () => {
    const spec = resolvePlayer("S-FLOW@1").spec;
    expect(spec).toMatchObject({ faction: "state", role: "qualified", access: "observation", family: "S-FLOW", version: 1 });
    expect(flowStatePlayer("S-FLOW", 2)).toBeNull();
    expect(() => resolvePlayer("S-FLOW@2")).toThrow();
    expect(() => resolvePlayer("P-FLOW@1")).toThrow(); // the PKK sheet (doc 49 s6) is not built yet
  });

  it("is offered as a seat and is not the recommended opponent", () => {
    const flow = seatPlayers().find((p) => p.id === "S-FLOW@1");
    expect(flow).toMatchObject({ faction: "state", recommended: false });
  });
});

describe("S-FLOW@1 full campaigns", () => {
  it.each(SEEDS)("seed %i: completes against P-RANDOM@1 with no fallback and a node path on every decision", (seed) => {
    const g = play(seed, "P-RANDOM@1");
    expect(g.status).toBe("complete");
    expect(g.paths.length).toBeGreaterThan(20);
    expect(g.paths.filter((p) => p.includes("fallback"))).toEqual([]);
  });

  it("replays identically from the same seeds", () => {
    const a = play(5, "P-RANDOM@1");
    const b = play(5, "P-RANDOM@1");
    expect(a.status).toBe("complete");
    const hashes = (g: typeof a): string[] => g.steps.flatMap((e) => (e.t === "step" ? [e.hash] : []));
    expect(hashes(b)).toEqual(hashes(a));
  });

  it("reaches Assault, Sweep, Train, Event, Civic Action, Redeploy and Pass rows", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) for (const p of play(seed, "P-RANDOM@1").paths) seen.add(/^S-FLOW@1 (\w+) (\S+)/.exec(p)?.slice(1).join(" ") ?? "");
    const all = [...seen].join(" ");
    for (const row of ["S1>assault", "S2>sweep", "S3>train", "event:unshaded", "civic-action", "redeploy", "S0>pass"]) expect(all, row).toContain(row);
  });

  it("decides in under 50 ms at the 95th percentile (doc 49 s10); candidate generation is runner cost, not counted", () => {
    const own: number[] = [];
    const timed = (id: string): Player => {
      const p = resolvePlayer(id);
      if (id !== "S-FLOW@1" || !isObservationPlayer(p)) return p;
      return { spec: p.spec, decide: (request, ctx) => { const t = performance.now(); const c = p.decide(request, ctx); own.push(performance.now() - t); return c; } };
    };
    const status = runGame(engine, ruleset, "full-campaign", { gameId: "t", seed: 2, conditionId: "flow", players: { state: "S-FLOW@1", pkk: "P-RANDOM@1" }, playerSeeds: { state: 2, pkk: 102 }, repeat: 0 }, timed, { commands: 4000, decisionMs: null }, () => undefined);
    expect(status).toBe("complete");
    own.sort((x, y) => x - y);
    expect(own.length).toBeGreaterThan(20);
    expect(own[Math.floor(own.length * 0.95)] ?? 0).toBeLessThan(50);
  });
});

describe("Choice.command contract (doc 49 s10)", () => {
  const start = (): ReturnType<typeof engine.start>["state"] => {
    let s = engine.start(ruleset, "full-campaign", 7).state;
    for (let i = 0; i < 40; i++) {
      const point = decisionPoint(engine, ruleset, s);
      if (point.kind === "card" && point.faction === "state") return s;
      const command = point.kind === "auto" ? point.command : point.kind === "card" ? { type: "Pass", faction: point.faction } : null;
      if (command === null) break;
      const r = engine.apply(ruleset, s, command);
      if (!r.ok) throw new Error("setup");
      s = r.transition.state;
    }
    throw new Error("no State card decision");
  };
  const stub = (pick: (ids: string[]) => { candidateId: string; command?: Parameters<typeof engine.validate>[2] }): ObservationPlayer => ({
    spec: { ...resolvePlayer("S-FLOW@1").spec, id: "S-STUB@1" },
    decide: (request) => ({ ...pick(request.candidates.map((c) => c.id)), value: 0, components: {}, topAlternative: null, notes: [] }),
  });

  it("runs a player command that the generated set does not contain", () => {
    const s = start();
    const generated = generateCandidates(engine, ruleset, s, "card", "state").candidates.map((c) => c.command);
    const pass = { type: "Pass", faction: "state" } as const;
    // A Pass with an extra key is a different canonical command, but the engine ignores no keys: use the plain Pass and compare IDs instead.
    const player = stub(() => ({ candidateId: "flow:test/pass", command: pass }));
    const out = decideObserved(engine, ruleset, s, player, "card", {}, new SearchRng(1), common);
    expect(out.command).toEqual(pass);
    expect(out.record.selected).toBe("flow:test/pass");
    expect(out.record.family).toBe("flow");
    expect(generated.length).toBeGreaterThan(0);
  });

  it("refuses an illegal player command", () => {
    const s = start();
    const bad = { type: "Pass", faction: "pkk" } as const;
    const player = stub(() => ({ candidateId: "flow:test/bad", command: bad }));
    expect(() => decideObserved(engine, ruleset, s, player, "card", {}, new SearchRng(1), common)).toThrow(/illegal/);
  });

  it("serves a seat: the review lists the sheet command under its node path", () => {
    const s = start();
    const step = seatStep(engine, ruleset, s, { state: "S-FLOW@1" }, null);
    const [record] = step.records;
    expect(step.command).not.toBeNull();
    expect(record?.selected).toMatch(/^flow:/);
    expect(record?.review[0]).toMatchObject({ id: record?.selected, family: "flow", command: step.command });
    expect(record?.notes.join(" ")).toMatch(/^S-FLOW@1 card /);
  });

  it("still resolves a plain candidate ID and refuses an unknown one", () => {
    const s = start();
    const ok = stub((ids) => ({ candidateId: ids[0] ?? "" }));
    expect(decideObserved(engine, ruleset, s, ok, "card", {}, new SearchRng(1), common).record.selected).not.toBeNull();
    const unknown = stub(() => ({ candidateId: "nope" }));
    expect(() => decideObserved(engine, ruleset, s, unknown, "card", {}, new SearchRng(1), common)).toThrow(/unknown candidate/);
  });
});

describe("S-FLOW@1 on a real decision", () => {
  it("names the sheet row in its notes and plays a legal command", () => {
    let s = engine.start(ruleset, "full-campaign", 11).state;
    const player = resolvePlayer("S-FLOW@1") as ObservationPlayer;
    for (let i = 0; i < 60 && s.ended === null; i++) {
      const point = decisionPoint(engine, ruleset, s);
      if (point.kind === "auto") { const r = engine.apply(ruleset, s, point.command); if (!r.ok) throw new Error("auto"); s = r.transition.state; continue; }
      if (point.kind === "none") break;
      if (point.faction === "state") {
        const out = decideObserved(engine, ruleset, s, player, point.kind, {}, new SearchRng(3), commonFor(point.kind));
        expect(out.record.notes.join(" ")).toMatch(/^S-FLOW@1 \w+ \S+/);
        expect(engine.validate(ruleset, s, out.command).ok).toBe(true);
        const r = engine.apply(ruleset, s, out.command);
        if (!r.ok) throw new Error("apply");
        s = r.transition.state;
      } else {
        const cands = generateCandidates(engine, ruleset, s, point.kind, point.faction).candidates;
        const r = engine.apply(ruleset, s, (cands.find((c) => c.family === "pass") ?? cands[0])?.command ?? { type: "Advance" });
        if (!r.ok) throw new Error("pkk");
        s = r.transition.state;
      }
    }
    expect(observe(s, "state")).toBeDefined();
  });
});

describe("S-FLOW@1 qualification (doc 49 s10 item 4)", () => {
  it("passes all 35 fixtures (the check rows and Village Clearance, doc 49 s12.5 FB-6 option 3)", () => {
    const player = resolvePlayer("S-FLOW@1");
    const failed = FIXTURES.filter((f) => !runFixture(engine, ruleset, f, player).passed).map((f) => f.id);
    expect(failed).toEqual([]);
    expect(FIXTURES).toHaveLength(35);
  });
});

// Regression tests for the Codex review of PR 201 (2026-12-04): each fails without its fix.
describe("S-FLOW@1 sheet rows (review findings)", () => {
  const sheetFor = (state: GameState): Sheet => new Sheet({ decisionId: "t", kind: "card", faction: "state", observation: observe(state, "state"), candidates: [] }, { engine, ruleset, rng: new SearchRng(1), budget: new TransitionBudget(engine, 600) });
  const base = (): GameState => turnOf("state", 3);
  const clear = (s: GameState, l: string): GameState => ["guerrilla", "pkkBase", "troops", "police", "guards", "stateBase"].reduce((x, piece) => setPieces(x, l, piece, 0, piece === "guerrilla" ? "underground" : "default"), setPieces(s, l, "guerrilla", 0, "active"));

  it("a Sweep costs 1 under KHK 430 (the engine's modifier ID) and S0 does not force Pass", () => {
    const plain = setTrack(base(), "resources.state", 1);
    expect(sheetFor(plain).sweepCost).toBe(2);
    const khk: GameState = { ...plain, modifiers: [{ id: MOD.khk430, sourceCard: "DK-038", duration: "game", params: {} }] };
    expect(sheetFor(khk).sweepCost).toBe(1);
    expect(sheetFor(khk).card().path).not.toBe("S0>pass");
  });

  it("a Controlled Pop 2+ space with no Police and nothing to activate still gets one Police from a donor", () => {
    let s = base();
    s = setPieces(clear(s, "sanliurfa"), "sanliurfa", "troops", 3);
    s = setPieces(clear(s, "mardin"), "mardin", "police", 4);
    const plan = sheetFor(s).garrisonPlan("sanliurfa", false);
    expect(plan.moves.length).toBeGreaterThan(0);
    expect(plan.moves[0]).toMatchObject({ from: "mardin", to: "sanliurfa" });
  });

  it("Assault considers Western Cities (Assault is not a land move)", () => {
    let s = base();
    for (const l of ruleset.spaces.filter((x) => x.kind === "domestic").map((x) => x.id)) s = setPieces(s, l, "guerrilla", 0, "active");
    s = setPieces(setPieces(clear(s, "western-cities"), "western-cities", "police", 2), "western-cities", "guerrilla", 2, "active");
    const { move } = sheetFor(s).assault(BOX.opOnly, false);
    expect((move?.command["plan"] as { locations: string[] } | undefined)?.locations).toContain("western-cities");
  });

  describe("Covert Action guard", () => {
    const board = (covert: number): GameState => {
      let s = inCampaign(ruleset, setTrack(base(), "legitimacy", 14), "C3");
      s = setPieces(clear(s, "sanliurfa"), "sanliurfa", "police", 3);
      s = setPieces(setPieces(s, "sanliurfa", "troops", 3), "sanliurfa", "pkkBase", 1);
      s = setPieces(s, "sanliurfa", "guerrilla", 1);
      s = setPieces(setPieces(clear(s, "mardin"), "mardin", "police", 2), "mardin", "guerrilla", 1); // the Garrison runs here and activates this one, not the guard in Şanlıurfa
      return covert === 0 ? s : setMarkers(s, "bitlis", "covert", covert);
    };
    const withSa = (s: GameState): string => {
      const sheet = sheetFor(s);
      const move = { command: sheet.op(BOX.opSa, "state.garrison", ["mardin"], { mardin: { moves: [] } }), path: "garrison" };
      return sheet.withSa(move, BOX.opSa, "state.garrison").path;
    };
    it("is used when no face-down Covert marker is on the map (control)", () => {
      expect(withSa(board(0))).toContain("covert");
    });
    it("is not used when 2 markers are on the map: a third reaches the exposure threshold", () => {
      expect(withSa(board(2))).not.toContain("covert");
    });
  });

  it("Train keeps its Civic Action when lower rows would make the plan unaffordable", () => {
    let s = setTrack(base(), "resources.state", 6);
    s = setPieces(clear(s, "diyarbakir-city"), "diyarbakir-city", "police", 2);
    s = setPieces(setPieces(s, "diyarbakir-city", "troops", 2), "diyarbakir-city", "stateBase", 0);
    const move = sheetFor(s).train(BOX.opOnly, false);
    expect(move?.path).toBe("train+civic");
  });

  // A board with nothing on it: every domestic space empty, PKK pieces gone, every level Neutral.
  const empty = (s: GameState): GameState => ruleset.spaces.filter((x) => x.kind === "domestic").reduce((x, sp) => setLevel(clear(x, sp.id), sp.id, 0), s);
  const terrainOf = (id: string): string | null => ruleset.spaces.find((x) => x.id === id)?.terrain ?? null;

  it("Covert Action runs before the Operation when the Garrison would activate its target", () => {
    let s = inCampaign(ruleset, setTrack(empty(base()), "legitimacy", 14), "C3");
    s = setPieces(setPieces(setPieces(setPieces(s, "sanliurfa", "police", 1), "sanliurfa", "troops", 2), "sanliurfa", "pkkBase", 1), "sanliurfa", "guerrilla", 1);
    s = setPieces(s, "mardin", "police", 3);
    const sheet = sheetFor(s);
    const move = { command: sheet.op(BOX.opSa, "state.garrison", ["sanliurfa"], { sanliurfa: { moves: [{ from: "mardin", count: 1, to: "sanliurfa" }] } }), path: "garrison" };
    const out = sheet.withSa(move, BOX.opSa, "state.garrison");
    expect(out.path).toContain("covert");
    expect(((out.command["plan"] as { sa: { timing: string } }).sa).timing).toBe("before");
  });

  it("Train recruits a Police in an uncovered Western Cities first, and S4 starts Train there even when a Garrison is legal", () => {
    // Western Cities: State-Controlled by Troops, no Police, at Active Support (no Civic Action row) and 2 Resources (one Train space).
    let s = setLevel(setPieces(setTrack(empty(base()), "resources.state", 2), "western-cities", "troops", 2), "western-cities", 2);
    const plains = ruleset.spaces.filter((x) => x.kind === "domestic" && terrainOf(x.id) === "plain" && x.id !== "western-cities" && x.id !== "diyarbakir-city" && x.pop >= 2).map((x) => x.id);
    // A legal Garrison that S1 to S3 do not select: 2 Police in a Pop 1 space move to a Controlled Pop 2+ plain space with none (S4 row 1).
    const donor = ruleset.spaces.find((x) => x.kind === "domestic" && x.pop === 1 && x.id !== "diyarbakir-city" && terrainOf(x.id) !== "city")?.id ?? "";
    s = setPieces(setPieces(s, plains[0] ?? "", "troops", 1), donor, "police", 2);
    s = setPieces(setPieces(setPieces(s, "diyarbakir-city", "pkkBase", 1), "diyarbakir-city", "guerrilla", 1), "diyarbakir-city", "guerrilla", 1, "active"); // a guarded Base (an Active Guerrilla keeps S2 off): row 3 prefers this City, no Assault can remove it, and nothing here can activate it
    const sheet = sheetFor(s);
    expect(sheet.bareTargets()[0]).toBe("western-cities");
    expect(sheet.garrison(BOX.opOnly, false)).not.toBeNull();
    expect((sheet.train(BOX.opOnly, false)?.command["plan"] as { locations: string[] } | undefined)?.locations).toEqual(["western-cities"]);
    expect(sheet.card().path).toMatch(/^S4>train/);
  });

  it("Civic Action falls back to a smaller recruitment when Troops are short in supply", () => {
    let s = setTrack(empty(base()), "resources.state", 6);
    s = setPieces(setPieces(s, "diyarbakir-city", "police", 1), "diyarbakir-city", "troops", 1);
    s = setPieces(s, "diyarbakir-city", "troops", 0);
    s = { ...s, pools: { ...s.pools, troops: { available: 1, outOfPlay: s.pools["troops"]?.outOfPlay ?? 0 } } };
    expect(sheetFor(s).train(BOX.opOnly, false)?.path).toBe("train+civic");
  });

  it("Assault probes Air Mobility for a Base space with no Troops (Op + SA)", () => {
    const target = ruleset.spaces.find((x) => x.kind === "domestic" && terrainOf(x.id) === "plain" && x.id !== "western-cities")?.id ?? "";
    const withBase = setPieces(empty(setTrack(base(), "resources.state", 8)), target, "pkkBase", 1);
    const probe = sheetFor(withBase);
    const donor = ruleset.spaces.find((x) => x.kind === "domestic" && x.id !== target && x.id !== "western-cities" && probe.pkkBaseNear(x.id) === 0)?.id ?? "";
    expect(donor).not.toBe(""); // a donor stack with no PKK Base in or next to it (doc 49 s7.5)
    const s = setPieces(withBase, donor, "troops", 5);
    const { move, fires } = sheetFor(s).assault(BOX.opSa, false);
    expect(fires).toBe(true);
    expect(move?.path).toBe("assault+airlift");
    expect(((move?.command["plan"] as { sa: { action: string } }).sa).action).toBe("state.air-mobility");
    // Op Only has no Special Activity, so the same board gives no Assault.
    expect(sheetFor(s).assault(BOX.opOnly, false).move).toBeNull();
  });

  const noCard = (s: GameState): GameState => ({ ...s, deck: { ...s.deck, currentCard: null } });

  it("late in a Campaign, Train plus Civic Action stays inside the sheet's spending limit", () => {
    let s = setPieces(setPieces(setTrack(setTrack(empty(base()), "resources.state", 12), "legitimacy", 14), "diyarbakir-city", "police", 2), "diyarbakir-city", "troops", 2);
    s = noCard({ ...s, deck: { ...s.deck, piles: [s.deck.piles.flat().slice(0, 3)] } }); // the 11th card of a Campaign: Civic Action reserve applies
    const sheet = sheetFor(s);
    expect(sheet.spend).toBe(6); // 12 Resources less a reserve of min(14 / 2, 6)
    const move = sheet.train(BOX.opOnly, false);
    expect(move).not.toBeNull();
    expect(sheet.opCost(move as NonNullable<typeof move>)).toBeLessThanOrEqual(sheet.spend);
  });

  it("a tight limit leaves one Civic Action shift instead of two", () => {
    let s = setPieces(setPieces(setTrack(setTrack(empty(base()), "resources.state", 10), "legitimacy", 14), "diyarbakir-city", "police", 2), "diyarbakir-city", "troops", 2);
    s = noCard({ ...s, deck: { ...s.deck, piles: [s.deck.piles.flat().slice(0, 3)] } });
    const sheet = sheetFor(s);
    expect(sheet.spend).toBe(4); // two shifts would cost 6 with the Train space
    const move = sheet.train(BOX.opOnly, false);
    expect(move?.path).toBe("train+civic");
    expect(sheet.opCost(move as NonNullable<typeof move>)).toBeLessThanOrEqual(sheet.spend);
  });

  it("S2 takes the Sweep when only the Sweep is affordable (1 Resource under KHK 430)", () => {
    let s = setPieces(setPieces(setPieces(empty(setTrack(base(), "resources.state", 1)), "mardin", "pkkBase", 1), "mardin", "guerrilla", 1), "mardin", "police", 3);
    s = noCard({ ...s, modifiers: [{ id: MOD.khk430, sourceCard: "DK-038", duration: "game", params: {} }] });
    expect(sheetFor(s).card().path).toMatch(/^S2>sweep/);
  });

  it("a two-space Sweep never moves a chosen space's own Troop into the other chosen space", () => {
    // Sanliurfa and Mardin each hold one Underground Guerrilla and one PKK Base; one Troop sits in Sanliurfa only.
    let s = setTrack(empty(base()), "resources.state", 8);
    for (const l of ["sanliurfa", "mardin"]) s = setPieces(setPieces(s, l, "guerrilla", 1, "underground"), l, "pkkBase", 1);
    s = setPieces(s, "sanliurfa", "troops", 1);
    const move = sheetFor(noCard(s)).sweep(BOX.opOnly, false);
    const plan = move?.command["plan"] as { locations: string[]; perLocation: Record<string, { moves: { from: string }[] }> } | undefined;
    expect(plan?.locations).toHaveLength(1); // the second space would activate nothing after the Troop leaves the first
    expect(Object.values(plan?.perLocation ?? {}).flatMap((x) => x.moves)).toEqual([]);
  });

  it("Garrison brings a real Police to a target that holds only Guards (rule 3.2.2)", () => {
    // Mardin: two Guards, one Underground Guerrilla and a Base; Sanliurfa has three Police to give.
    let s = setTrack(empty(base()), "resources.state", 8);
    s = setPieces(setPieces(setPieces(s, "mardin", "guards", 2), "mardin", "guerrilla", 1, "underground"), "mardin", "pkkBase", 1);
    s = setPieces(s, "sanliurfa", "police", 3);
    const plan = sheetFor(noCard(s)).garrisonPlan("mardin", false);
    expect(plan.moves.length).toBeGreaterThan(0); // the engine refuses a Garrison with no Police there (garrisonNeedsPolice)
    expect(plan.capacity).toBeGreaterThan(0);
  });

  it("Train attaches Civic Action to the Base that row 1 builds (Base replaces 2 Police, 3 Police remain 1)", () => {
    let s = setTrack(empty(base()), "resources.state", 12);
    s = setPieces(setPieces(s, "sanliurfa", "police", 3), "sanliurfa", "troops", 1);
    const move = sheetFor(noCard(s)).train(BOX.opOnly, false);
    const plan = move?.command["plan"] as { perLocation: Record<string, { option: string }>; subActions?: { action: string; space: string }[] } | undefined;
    expect(plan?.perLocation["sanliurfa"]?.option).toBe("base");
    expect(plan?.subActions?.map((x) => x.space)).toEqual(["sanliurfa"]);
  });

  it("KDP Diplomacy is not attached before C3", () => {
    const board = (campaign: string): Sheet => {
      let s = setTrack(setTrack(setTrack(empty(base()), "resources.state", 24), "europe", 1), "posture.syria", "restricted");
      s = setPieces(setPieces(s, "diyarbakir-city", "police", 1), "diyarbakir-city", "troops", 1);
      return sheetFor(noCard(inCampaign(ruleset, s, campaign)));
    };
    const withDiplomacy = (campaign: string): string => { const sheet = board(campaign); const move = sheet.train(BOX.opSa, false); return move === null ? "none" : sheet.withSa(move, BOX.opSa, "state.train").path; };
    expect(withDiplomacy("C1")).not.toContain("diplomacy:kdp-zone");
    expect(withDiplomacy("C3")).toContain("diplomacy:kdp-zone"); // the same board does take it from C3
  });

  it("a Sweep into a Pop 1 space with a guarded Base takes Village Clearance (doc 49 s7.5)", () => {
    // Batman hinterland (Pop 1, Plain): State Control, a Base guarded by two Underground Guerrillas, from C3 at OHAL with Legitimacy to spare.
    let s = setTrack(setTrack(setTrack(empty(base()), "resources.state", 8), "legitimacy", 16), "emergencyRule", "ohal");
    s = setPieces(setPieces(setPieces(setPieces(s, "batman-rural", "troops", 3), "batman-rural", "police", 1), "batman-rural", "guerrilla", 2, "underground"), "batman-rural", "pkkBase", 1);
    s = noCard(inCampaign(ruleset, s, "C3"));
    const sheet = sheetFor(s);
    const move = sheet.sweep(BOX.opSa, false);
    expect(move).not.toBeNull();
    expect(sheet.withSa(move as NonNullable<typeof move>, BOX.opSa, "state.sweep").path).toContain("clearance");
    // The same board in C2 has no Village Clearance yet (the C3 switch).
    const early = sheetFor(noCard(inCampaign(ruleset, s, "C2")));
    expect(early.withSa(early.sweep(BOX.opSa, false) as NonNullable<typeof move>, BOX.opSa, "state.sweep").path).not.toContain("clearance");
  });

  it("Village Clearance is not attached when it would take State Harm above 4 (doc 49 s7.1)", () => {
    let s = setTrack(setTrack(setTrack(empty(base()), "resources.state", 8), "legitimacy", 16), "emergencyRule", "ohal");
    s = setPieces(setPieces(setPieces(setPieces(s, "batman-rural", "troops", 3), "batman-rural", "police", 1), "batman-rural", "guerrilla", 2, "underground"), "batman-rural", "pkkBase", 1);
    s = setMarkers(s, "western-cities", "stateHarm", 4); // four State Harm already: Clearance would make five
    const sheet = sheetFor(noCard(inCampaign(ruleset, s, "C3")));
    const move = sheet.sweep(BOX.opSa, false);
    expect(move).not.toBeNull();
    expect(sheet.withSa(move as NonNullable<typeof move>, BOX.opSa, "state.sweep").path).not.toContain("clearance");
  });

  it("the check review tests a Limited Op: a one-space Train with Civic Action (doc 49 s12.5)", () => {
    let s = setTrack(setTrack(empty(base()), "resources.state", 10), "legitimacy", 14);
    s = setPieces(setPieces(s, "diyarbakir-city", "police", 1), "diyarbakir-city", "troops", 1);
    const moves = sheetFor(noCard(s)).checkMoves([BOX.limitedOp]);
    expect(moves.some((m) => m.path === "train+civic")).toBe(true);
  });

  it("Syria Diplomacy needs Leadership Present (doc 49 s7.5)", () => {
    const path = (leadership: "present" | "abroad"): string => {
      let s = setTrack(setTrack(setTrack(empty(base()), "resources.state", 24), "europe", 1), "posture.syria", "host");
      s = setPieces(setPieces(s, "diyarbakir-city", "police", 1), "diyarbakir-city", "troops", 1);
      s = setMarkers(setMarkers(s, "syria-bekaa", "leadership", 0, "present"), "syria-bekaa", "leadership", 0, "abroad");
      s = setMarkers(s, "syria-bekaa", "leadership", 1, leadership);
      const sheet = sheetFor(noCard(inCampaign(ruleset, s, "C2")));
      const move = sheet.train(BOX.opSa, false);
      return move === null ? "none" : sheet.withSa(move, BOX.opSa, "state.train").path;
    };
    expect(path("present")).toContain("diplomacy:syria-bekaa"); // control: the row fires with Leadership Present
    expect(path("abroad")).not.toContain("diplomacy:syria-bekaa");
  });

  it("Sweep and Garrison skip a space with no PKK Base in or next to it (doc 49 s7.4)", () => {
    // Sirnak: a guarded Base. A far space: two Underground Guerrillas and two Troops, no Base in or next to it.
    let s = setTrack(empty(base()), "resources.state", 8);
    s = setPieces(setPieces(setPieces(s, "sirnak", "troops", 2), "sirnak", "guerrilla", 1, "underground"), "sirnak", "pkkBase", 1);
    const probe = sheetFor(noCard(s));
    const far = ruleset.spaces.find((x) => x.kind === "domestic" && x.id !== "western-cities" && probe.pkkBaseNear(x.id) === 0)?.id ?? "";
    expect(far).not.toBe("");
    s = setPieces(setPieces(s, far, "troops", 2), far, "guerrilla", 2, "underground");
    const sheet = sheetFor(noCard(s));
    expect(sheet.activationTargets()).not.toContain(far);
    const plan = sheet.sweep(BOX.opOnly, false)?.command["plan"] as { locations: string[] } | undefined;
    expect(plan?.locations ?? []).not.toContain(far);
  });

  it("the check review applies the Clearance guards: Legitimacy 10 and State Harm 4 after the action (doc 49 s7.1)", () => {
    const board = (legitimacy: number, harm: number): Sheet => {
      let s = setTrack(setTrack(setTrack(empty(base()), "resources.state", 8), "legitimacy", legitimacy), "emergencyRule", "ohal");
      s = setPieces(setPieces(s, "batman-rural", "troops", 2), "batman-rural", "police", 1);
      if (harm > 0) s = setMarkers(s, "western-cities", "stateHarm", harm);
      return sheetFor(noCard(inCampaign(ruleset, s, "C3")));
    };
    expect(board(16, 0).clearances(BOX.opSa).length).toBeGreaterThan(0); // control: the board allows Clearance
    expect(board(9, 0).clearances(BOX.opSa)).toEqual([]);
    expect(board(16, 4).clearances(BOX.opSa)).toEqual([]);
    expect(board(16, 3).clearances(BOX.opSa).length).toBeGreaterThan(0); // Harm 4 after the action is allowed
  });

  it("Assault probes Air Mobility when the bare Assault is legal but misses the S1 outcome", () => {
    // Sirnak (Mountain): 2 Troops, 2 Active Guerrillas and a Base. Two Troops remove one Guerrilla; 4 more by air remove both and the Base.
    let s = setTrack(empty(base()), "resources.state", 8);
    s = setPieces(setPieces(setPieces(setPieces(s, "sirnak", "troops", 2), "sirnak", "guerrilla", 2, "active"), "sirnak", "pkkBase", 1), "western-cities", "troops", 5);
    const sheet = sheetFor(noCard(s));
    const { move, fires } = sheet.assault(BOX.opSa, false);
    expect(fires).toBe(true);
    expect(move?.path).toBe("assault+airlift");
  });

  it("an SA that costs Resources stays inside the spending limit (Diplomacy after Train + Civic Action)", () => {
    let s = setTrack(setTrack(setTrack(empty(base()), "resources.state", 12), "legitimacy", 14), "europe", 4);
    s = setPieces(setPieces(s, "diyarbakir-city", "police", 2), "diyarbakir-city", "troops", 2);
    s = noCard({ ...s, deck: { ...s.deck, piles: [s.deck.piles.flat().slice(0, 3)] } }); // late in a Campaign: 12 Resources less a reserve of 6
    const sheet = sheetFor(s);
    const move = sheet.train(BOX.opSa, false) as NonNullable<ReturnType<Sheet["train"]>>;
    expect(sheet.spend).toBe(6);
    expect(sheet.opCost(move)).toBe(6); // the Train with Civic Action uses the whole limit
    const full = sheet.withSa(move, BOX.opSa, "state.train");
    expect(sheet.opCost(full)).toBeLessThanOrEqual(6);
    expect(full.path).not.toContain("diplomacy");
  });

  it("S3 and Train count a Police recruited first: a Police-free Opposition City takes Train + Civic Action", () => {
    let s = setTrack(empty(base()), "resources.state", 8);
    s = setLevel(setPieces(s, "diyarbakir-city", "troops", 1), "diyarbakir-city", -1);
    const sheet = sheetFor(noCard(s));
    expect(sheet.trainFires()).toBe(true);
    expect(sheet.train(BOX.opOnly, false)?.path).toBe("train+civic");
  });

  it("two face-down Covert markers do not block Village Clearance (they limit Covert Action only)", () => {
    let s = setTrack(setTrack(setTrack(empty(base()), "resources.state", 8), "legitimacy", 16), "emergencyRule", "ohal");
    s = setPieces(setPieces(setPieces(setPieces(s, "batman-rural", "troops", 3), "batman-rural", "police", 1), "batman-rural", "guerrilla", 2, "underground"), "batman-rural", "pkkBase", 1);
    s = setMarkers(s, "western-cities", "covert", 2);
    const sheet = sheetFor(noCard(inCampaign(ruleset, s, "C3")));
    expect(sheet.covertOnMap).toBe(2);
    const move = sheet.sweep(BOX.opSa, false);
    expect(move).not.toBeNull();
    expect(sheet.withSa(move as NonNullable<typeof move>, BOX.opSa, "state.sweep").path).toContain("clearance");
  });

  it("S2 and Sweep use Air Mobility to bring Troops to a guarded Base with no State pieces near it", () => {
    // Mardin: a Base and one Underground Guerrilla, no State piece in or next to it. Western Cities: 5 Troops and a Police.
    let s = setLevel(setTrack(empty(base()), "resources.state", 8), "western-cities", 2);
    s = setPieces(setPieces(setPieces(s, "mardin", "pkkBase", 1), "mardin", "guerrilla", 1, "underground"), "western-cities", "troops", 5);
    s = setPieces(s, "western-cities", "police", 1);
    const sheet = sheetFor(noCard(s));
    expect(sheet.activationFires()?.target).toBe("mardin");
    const move = sheet.card();
    expect(move.path).toContain("sweep+airlift");
    expect(move.path).not.toContain("pass");
  });

  it("Civic Action tries a later space that costs less when the first one is over the limit", () => {
    // Late in a Campaign the limit is 6. Diyarbakir City has a State Harm marker (Civic Action costs 7 there); Van City has none (costs 4).
    let s = setTrack(setTrack(empty(base()), "resources.state", 12), "legitimacy", 14);
    for (const l of ["diyarbakir-city", "van-city"]) s = setPieces(setPieces(s, l, "police", 2), l, "troops", 2);
    s = setMarkers(s, "diyarbakir-city", "stateHarm", 1);
    s = noCard({ ...s, deck: { ...s.deck, piles: [s.deck.piles.flat().slice(0, 3)] } });
    const sheet = sheetFor(s);
    expect(sheet.spend).toBe(6);
    const move = sheet.train(BOX.opOnly, false);
    const plan = move?.command["plan"] as { subActions?: { space: string }[] } | undefined;
    expect(plan?.subActions?.map((x) => x.space)).toEqual(["van-city"]);
  });

  it("the win-now Train recruits a Police when no Troops are Available", () => {
    let s = setTrack(setTrack(empty(base()), "resources.state", 10), "legitimacy", 14);
    s = setPieces(setPieces(s, "diyarbakir-city", "police", 1), "diyarbakir-city", "troops", 0);
    s = { ...s, pools: { ...s.pools, troops: { available: 0, outOfPlay: s.pools["troops"]?.outOfPlay ?? 0 } } };
    const sheet = sheetFor(noCard(s));
    const moves = sheet.winTrains(BOX.limitedOp).filter((m) => (m.command["plan"] as { locations: string[] }).locations[0] === "diyarbakir-city");
    expect(moves.some((m) => sheet.trial(m.command) !== null)).toBe(true);
  });

  it("the Event no-op check ignores the Always effect of the next card the State's own action reveals", () => {
    // DK-042 at Legitimacy 20 changes nothing. The State acts second, so its action reveals DK-040, whose Always line sets a flag.
    let s = playCommand(withCard(turnOf("pkk", 3), "DK-042"), { type: "Pass", faction: "pkk" }).state;
    s = { ...setTrack(s, "legitimacy", 20), deck: { ...s.deck, piles: [["DK-040"]] } };
    const event = { type: "ChooseEvent", faction: "state", side: "unshaded", answers: [] } as const;
    const sheet = Object.assign(sheetFor(s), { s }); // the projection would sample the next card: pin it to DK-040
    expect(sheet.legal(event)).toBe(true);
    expect(sheet.trial(event)?.flags["northernIraqVacuum"]).toBe(true); // control: the plain trial does see the next card's flag
    expect(sheet.changesBoard(event)).toBe(false);
  });

  it("Civic Action pruning counts the Train cost: the Base space chosen by row 1 is not skipped for a costlier city", () => {
    // Late in a Campaign the limit is 4. Sanliurfa (3 Police, 1 Troop) gets the row 1 Base; a Civic Action shift there adds 2 on top of the Base.
    // Marker-free Diyarbakir City is probed first, but it adds its own Train cost, so it goes over the limit and Sanliurfa must still be tried.
    let s = setTrack(setTrack(empty(base()), "resources.state", 10), "legitimacy", 12);
    s = setPieces(setPieces(s, "sanliurfa", "police", 3), "sanliurfa", "troops", 1);
    s = setPieces(setPieces(s, "diyarbakir-city", "police", 2), "diyarbakir-city", "troops", 1);
    s = noCard({ ...s, deck: { ...s.deck, piles: [s.deck.piles.flat().slice(0, 3)] } });
    const sheet = sheetFor(s);
    expect(sheet.spend).toBe(4);
    const plan = sheet.train(BOX.opOnly, false)?.command["plan"] as { subActions?: { space: string }[] } | undefined;
    expect(plan?.subActions?.map((x) => x.space)).toEqual(["sanliurfa"]);
  });

  it("Garrison picks the Base space where it activates the most Underground Guerrillas (doc 49 s7.4 row 3)", () => {
    // Sirnak holds more Underground Guerrillas but its terrain lets 2 Police activate only 2 of them; Mardin activates 3 with no move.
    let s = setTrack(empty(base()), "resources.state", 10);
    s = setPieces(setPieces(setPieces(s, "sirnak", "guerrilla", 4), "sirnak", "pkkBase", 1), "sirnak", "police", 2);
    s = setPieces(setPieces(setPieces(s, "mardin", "guerrilla", 3), "mardin", "pkkBase", 1), "mardin", "police", 3);
    const sheet = sheetFor(noCard(s));
    const reach = (l: string): number => Math.min(sheet.garrisonPlan(l, false).capacity, sheet.pieces(l, "guerrilla", "underground"));
    expect(reach("sirnak")).toBeLessThan(reach("mardin")); // control: the board makes Mardin the better target
    const plan = sheet.garrison(BOX.opOnly, false)?.command["plan"] as { locations: string[] } | undefined;
    expect(plan?.locations).toEqual(["mardin"]);
  });

  it("Train with Civic Action counts State Control that its own recruitment gains (S3, train, win-now)", () => {
    // Passive Opposition Diyarbakir City: 1 Police against 1 Underground Guerrilla is not Control, but 2 recruited Troops make it Control.
    let s = setLevel(setTrack(setTrack(empty(base()), "resources.state", 12), "legitimacy", 14), "diyarbakir-city", -1);
    s = setPieces(setPieces(s, "diyarbakir-city", "police", 1), "diyarbakir-city", "guerrilla", 1);
    const sheet = sheetFor(noCard(s));
    expect(sheet.ctl("diyarbakir-city")).toBeNull(); // control: no State Control before the recruitment
    expect(sheet.trainFires()).toBe(true);
    const plan = sheet.train(BOX.opOnly, false)?.command["plan"] as { subActions?: { space: string }[] } | undefined;
    expect(plan?.subActions?.map((x) => x.space)).toEqual(["diyarbakir-city"]);
    expect(sheet.winTrains(BOX.opOnly).some((m) => sheet.trial(m.command) !== null)).toBe(true);
    expect(sheet.card().path).not.toBe("terminal-pass");
  });

  it("an Assault that already carries Air Mobility is kept when Op Only is also open", () => {
    const withBase = setPieces(empty(setTrack(base(), "resources.state", 8)), "mardin", "pkkBase", 1);
    const probe = sheetFor(withBase);
    const donor = ruleset.spaces.find((x) => x.kind === "domestic" && x.id !== "mardin" && x.id !== "western-cities" && probe.pkkBaseNear(x.id) === 0)?.id ?? "";
    const path = sheetFor(noCard(setPieces(withBase, donor, "troops", 5))).card().path;
    expect(path).toContain("assault+airlift");
  });
});
