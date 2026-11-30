import { describe, expect, it, vi } from "vitest";
import { engine, inCampaign, op, ruleset, setLevel, setPieces, setTrack, turnOf } from "../../../../test/board.ts";
import { neighbors } from "../../core/terms.ts";
import type { GameState } from "../../core/types.ts";
import { queryDraftChoices } from "./draft-choices.ts";
import { actionIds } from "./draft-domains.ts";
import type { DraftPart, DraftStep, OperationDraft } from "./draft.ts";
import { actionHandlers } from "./registry.ts";
import { rally } from "./pkk/rally.ts";

const empty: DraftPart = { locations: [], fields: {}, moves: [] };
const defaultDraft: OperationDraft = { faction: "pkk", box: "opOnly", op: empty, sa: empty, subActions: [] };
const choices = (state: GameState, draft: Partial<OperationDraft>, step: DraftStep) =>
  queryDraftChoices(ruleset, state, { ...defaultDraft, ...draft }, step, c => engine.validate(ruleset, state, c).ok);
const locations = (...ids: string[]): DraftPart => ({ ...empty, locations: ids });
const stateTurn = turnOf("state");
const pkkTurn = turnOf("pkk");

describe("operation draft guidance", () => {
  it("checks every action in the registry", () => {
    expect([...actionIds].sort()).toEqual(Object.keys(actionHandlers).sort());
  });

  it.each([[0, 0], [2, 1]])("shows Rally spaces at maximum Europe with %i Available Guerrillas and %i Bases", (guerrillas, bases) => {
    const active = setPieces(setPieces(pkkTurn, "hakkari", "guerrilla", 0), "hakkari", "guerrilla", 1, "active");
    const capped = setTrack(setTrack(active, "resources.pkk", 18), "europe", 5);
    const state = { ...capped, pools: {
      ...capped.pools, guerrilla: { available: guerrillas, outOfPlay: 0 }, pkkBase: { available: bases, outOfPlay: 0 },
    } };
    const check = rally.check.bind(rally);
    let calls = 0;
    const measured = vi.spyOn(rally, "check").mockImplementation((...args) => {
      if (++calls > 4_000) throw new Error("Rally is still checking impossible plans");
      return check(...args);
    });
    try {
      const reply = choices(state, { operation: "pkk.rally" }, { kind: "location", side: "op" });
      expect(reply.values).toContain("hakkari");
      expect(reply.values.includes("elazig")).toBe(guerrillas > 0);
      expect(reply.values).not.toContain("europe");
    } finally {
      measured.mockRestore();
    }
  });

  it("keeps Europe available when a Rally Base can break Reciprocal Restraint", () => {
    const state = setTrack(setTrack(setPieces(pkkTurn, "hakkari", "guerrilla", 3), "europe", 5), "ceasefire", "reciprocalRestraint");
    const witness = op("pkk", "opOnly", {
      op: "pkk.rally", locations: ["europe", "hakkari"], perLocation: { hakkari: { option: "base" } },
    });
    expect(engine.validate(ruleset, state, witness).ok).toBe(true);
    expect(choices(state, { operation: "pkk.rally" }, { kind: "location", side: "op" }).values).toContain("europe");
  });

  it("matches independent March completions, including restricted entry and insufficient Guerrillas", () => {
    const state = setTrack(setTrack(setPieces(pkkTurn, "hakkari", "guerrilla", 3), "posture.kdp", "restricted"), "resources.pkk", 1);
    const draft = { operation: "pkk.march", activity: null, box: "limitedOp" } as const;
    const expected = neighbors(ruleset, "hakkari").filter(to => engine.validate(ruleset, state, op("pkk", "limitedOp", {
      op: "pkk.march", locations: [to], perLocation: { [to]: { moves: [{ from: "hakkari", count: 1 }] } },
    })).ok);
    expect(expected.length).toBeGreaterThan(0);
    expect(choices(state, draft, { kind: "route", side: "op", from: "hakkari" }).values).toEqual(expected);
    expect(expected).not.toContain("kdp-zone");
    const to = expected[0] ?? "";
    expect(choices(state, {
      ...draft, op: { ...locations(to), moves: [{ from: "hakkari", to, face: "underground" }] },
    }, { kind: "moveField", side: "op", index: 0, field: "count" }).values).toEqual([1, 2, 3]);
  });

  it("updates Extort after a new selection and finds funding for a preceding activity", () => {
    const state = setTrack(setPieces(pkkTurn, "bingol-tunceli", "guerrilla", 3), "resources.pkk", 0);
    const draft = {
      box: "opSa", operation: "pkk.rally", activity: "pkk.extort", timing: "before", op: locations("agri-igdir"),
    } as const;
    const step = { kind: "location", side: "sa" } as const;
    const initial = choices(state, draft, step).values;
    expect(initial).toEqual(expect.arrayContaining(["hakkari", "bingol-tunceli"]));
    expect(initial).not.toContain("iran");
    const updated = { ...draft, sa: locations("bingol-tunceli") };
    expect(choices(state, updated, step).values).toEqual(initial.filter(id => id !== "bingol-tunceli"));
    expect(choices(state, updated, { ...step, replace: "bingol-tunceli" }).values).toContain("bingol-tunceli");
    expect(choices(state, updated, { kind: "timing" }).values).toEqual(["before"]);
    expect(choices(state, { ...draft, activity: null }, { kind: "activity" }).values).toEqual(["pkk.extort"]);
  });

  it("uses the preceding Cross-Border lift to enable an otherwise illegal Sweep target", () => {
    const draft = {
      faction: "state", box: "opSa", operation: "state.sweep", activity: "state.cross-border", timing: "before",
      op: locations("kdp-zone"), sa: locations("kdp-zone"),
    } as const;
    expect(choices(stateTurn, draft, { kind: "route", side: "sa", from: "hakkari" }).values).toEqual(["kdp-zone"]);
    expect(choices(stateTurn, draft, { kind: "route", side: "sa", from: "van-city" }).values).toEqual([]);
    expect(choices(stateTurn, { ...draft, activity: null, sa: empty }, { kind: "finish" }).values).toEqual([]);
  });

  it("does not offer an action in a closed box, including a saved Operation with an unrelated box", () => {
    const state = { ...pkkTurn, pending: { id: "operation", faction: "pkk", prompt: "", answers: [], ruleRef: "DEC-56",
      resume: { kind: "operation", op: "pkk.march", box: "opSa" } as const }, turn: { ...pkkTurn.turn, phase: "decision" } };
    expect(choices(state, { box: "limitedOp" }, { kind: "operation" }).values).toEqual([]);
    expect(choices(state, { box: "opSa" }, { kind: "operation" }).values).toEqual(["pkk.march"]);
    expect(choices(state, { box: "opSa" }, { kind: "activity" }).values).toEqual([null]);
  });

  it("reports explicit counts and defaults without accepting inapplicable fields", () => {
    const state = setPieces(stateTurn, "diyarbakir-city", "police", 0);
    const draft = {
      faction: "state", operation: "state.train", box: "opSa",
      op: { ...locations("diyarbakir-city"), fields: { "diyarbakir-city": { option: "place", troops: 0 } } },
    } as const;
    expect(choices(state, draft, { kind: "field", location: "diyarbakir-city", field: "police", side: "op" }).values).toEqual([1, 2, 3]);
    expect(choices(state, draft, { kind: "field", location: "diyarbakir-city", field: "count", side: "op" }).values).toEqual([]);
    const partial = {
      ...draft,
      op: { ...draft.op, fields: { "diyarbakir-city": { option: "place", troops: 1 } } },
    };
    expect(choices(state, partial, { kind: "field", location: "diyarbakir-city", field: "police", side: "op" }).values)
      .toEqual([null, 0, 1, 2]);
  });

  it("offers both Strike Collaborators timings when the companion can precede or follow it", () => {
    const state = setPieces(inCampaign(ruleset, { ...pkkTurn, flags: { ...pkkTurn.flags, law3175: true } }, "C3"), "hakkari", "guards", 2);
    const draft = {
      box: "opSa", operation: "pkk.rally", activity: "pkk.strike-collaborators", op: locations("sirnak"), sa: locations("hakkari"),
    } as const;
    expect(choices(state, draft, { kind: "timing" }).values).toEqual(["before", "after"]);
    const track = { ...draft, timing: "after" as const };
    expect(choices(state, track, { kind: "location", side: "op" }).values).not.toContain("europe");
  });

  it("offers Attack, Coerce and Assault targets through their current conditions", () => {
    const attack = choices(pkkTurn, { operation: "pkk.attack", box: "limitedOp" }, { kind: "location", side: "op" }).values;
    expect(attack).toContain("hakkari");
    expect(attack).not.toContain("europe");
    const coerce = choices(setLevel(pkkTurn, "hakkari", 0), { operation: "pkk.coerce", box: "limitedOp" }, { kind: "location", side: "op" }).values;
    expect(coerce).toContain("hakkari");
    expect(coerce).not.toContain("europe");
    const state = setPieces(stateTurn, "hakkari", "guerrilla", 2, "active");
    const assault = choices(state, { faction: "state", operation: "state.assault", box: "limitedOp" }, { kind: "location", side: "op" }).values;
    expect(assault).toContain("hakkari");
    expect(assault).not.toContain("europe");
  });

  it("uses the Garrison activation and Police route limits together", () => {
    const state = setPieces(stateTurn, "hakkari", "police", 3);
    const draft = {
      faction: "state", box: "limitedOp", activity: null, operation: "state.garrison",
      op: locations("hakkari"),
    } as const;
    const field = { kind: "field", side: "op", location: "hakkari", field: "activate" } as const;
    expect(choices(state, draft, field).values).toContain(null);
    expect(choices(state, draft, field).values).not.toContain(99);
    expect(choices(state, draft, { kind: "route", side: "op", from: "western-cities" }).values).toEqual([]);
  });

  it("uses a real Air Mobility route and excludes external boxes", () => {
    const draft = {
      faction: "state", box: "opSa", operation: "state.sweep", activity: "state.air-mobility", timing: "before",
      op: locations("sirnak"),
    } as const;
    const routes = choices(stateTurn, draft, { kind: "route", side: "sa", from: "western-cities" }).values;
    expect(routes).toContain("sirnak");
    expect(routes).not.toContain("kdp-zone");
  });

  it("checks Diplomacy track ends and Village Clearance Reception choices", () => {
    const diplomacy = {
      faction: "state", box: "opSa", operation: "state.train", activity: "state.diplomacy", timing: "after",
      op: locations("diyarbakir-city"),
    } as const;
    const step = { kind: "location", side: "sa" } as const;
    expect(choices(stateTurn, diplomacy, step).values).toContain("europe");
    expect(choices(setTrack(stateTurn, "europe", 0), diplomacy, step).values).not.toContain("europe");
    const clearance = {
      ...diplomacy, operation: "state.sweep", activity: "state.village-clearance",
      op: locations("hakkari"), sa: locations("hakkari"),
    } as const;
    const ready = inCampaign(ruleset, setTrack(stateTurn, "emergencyRule", "ohal"), "C3");
    expect(choices(ready, clearance, { kind: "field", side: "sa", location: "hakkari", field: "reception" }).values)
      .toEqual(expect.arrayContaining(["diyarbakir-city", "western-cities"]));
  });

  it("applies the Covert Action campaign gate and supports a separate SA target", () => {
    const draft = {
      faction: "state", box: "opSa", operation: "state.sweep", activity: "state.covert-action", timing: "before",
      op: locations("sirnak"),
    } as const;
    const step = { kind: "location", side: "sa" } as const;
    expect(choices(stateTurn, draft, step).values).toEqual([]);
    expect(choices(inCampaign(ruleset, stateTurn, "C3"), draft, step).values).toContain("hakkari");
  });

  it("requires Ambush on an Attack space and Host Pressure in a host box", () => {
    const ambush = {
      box: "opSa", operation: "pkk.attack", activity: "pkk.ambush",
      op: locations("hakkari"), sa: locations("hakkari"),
    } as const;
    expect(choices(pkkTurn, ambush, { kind: "timing" }).values).toEqual(["before"]);
    const pressure = {
      box: "opSa", operation: "pkk.rally", activity: "pkk.host-pressure", timing: "before", op: locations("sirnak"),
    } as const;
    const step = { kind: "location", side: "sa" } as const;
    const values = choices(pkkTurn, pressure, step).values;
    expect(values).toContain("kdp-zone");
    expect(values).not.toContain("hakkari");
  });

});
