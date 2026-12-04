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
import { flowStatePlayer } from "../src/cli/strategies/flow-state.ts";
import { engine, ruleset } from "./board.ts";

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
  it("passes 32 of 35 fixtures; the 3 failures are the findings recorded in doc 49", () => {
    const player = resolvePlayer("S-FLOW@1");
    const failed = FIXTURES.filter((f) => !runFixture(engine, ruleset, f, player).passed).map((f) => f.id);
    // S-WIN-CHECK, S-C4-WIN-CHECK: the sheet has no win-now lookahead at a check card.
    // S-C3-CLEARANCE-DEFEND: the sheet has no Village Clearance row. Update this list when one is built.
    expect(failed).toEqual(["S-WIN-CHECK", "S-C3-CLEARANCE-DEFEND", "S-C4-WIN-CHECK"]);
    expect(FIXTURES).toHaveLength(35);
  });
});
