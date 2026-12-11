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
