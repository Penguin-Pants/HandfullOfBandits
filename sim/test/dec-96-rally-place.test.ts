// DEC-96 (docs/prototype/13-design-decisions.md; 06 s4.1): Rally `place` places up to its limit.
// Limit: 1 with no PKK Base; with a Base, Pop + PKK Bases (external box: rally.externalPop; Mountain: minus Rivals, minimum 1).
import { describe, expect, it } from "vitest";
import type { AnyCommand, GameState } from "../src/engine/core/types.ts";
import { codes, op, pieces, play, setPieces, turnOf } from "./board.ts";

const rally = (perLocation: Record<string, unknown>, box = "limitedOp"): AnyCommand => op("pkk", box, { op: "pkk.rally", locations: Object.keys(perLocation), perLocation });
const mod = (state: GameState, id: string, params: Record<string, number>): GameState => ({ ...state, modifiers: [...state.modifiers, { id, sourceCard: "DK-004", duration: "game", params }] });
const underground = (s: GameState, loc: string): number => pieces(s, loc, "guerrilla")["underground"] ?? 0;
const COUNT = "rallyPlaceCount";
// Şırnak: Pop 1 and 1 PKK Base. Mardin: Pop 2 and no PKK Base.
const start = turnOf("pkk");

describe("DEC-96: place is the default and places the limit", () => {
  it("Şırnak with no option and no count places 2 (Pop 1 + 1 Base)", () => {
    expect(codes(start, rally({ sirnak: {} }))).toEqual([]);
    expect(underground(play(start, rally({ sirnak: {} })).state, "sirnak") - underground(start, "sirnak")).toBe(2);
  });

  it("a count from 1 to the limit places that count; a count above it is refused with one code", () => {
    expect(underground(play(start, rally({ sirnak: { option: "place", count: 1 } })).state, "sirnak") - underground(start, "sirnak")).toBe(1);
    expect(codes(start, rally({ sirnak: { option: "place", count: 3 } }))).toEqual([COUNT]);
    expect(codes(start, rally({ sirnak: { option: "place", count: 0 } }))).toEqual([COUNT]);
  });

  it("a space with no PKK Base places 1 and refuses count 2, whatever its Pop", () => {
    expect(underground(play(start, rally({ mardin: {} })).state, "mardin") - underground(start, "mardin")).toBe(1);
    expect(codes(start, rally({ mardin: { option: "place", count: 2 } }))).toEqual([COUNT]);
  });

  it("Rivals lowers a Mountain limit, to a minimum of 1", () => {
    expect(underground(play(mod(start, "rivals", { reduction: 1 }), rally({ sirnak: {} })).state, "sirnak") - underground(start, "sirnak")).toBe(1);
    expect(underground(play(mod(start, "rivals", { reduction: 5 }), rally({ sirnak: {} })).state, "sirnak") - underground(start, "sirnak")).toBe(1);
    expect(codes(mod(start, "rivals", { reduction: 1 }), rally({ sirnak: { count: 2 } }))).toEqual([COUNT]);
  });

  it("an external box with a Base counts rally.externalPop (1): the KDP Zone places 2", () => {
    expect(underground(play(start, rally({ "kdp-zone": {} })).state, "kdp-zone") - underground(start, "kdp-zone")).toBe(2);
  });

  it("base and flip ignore a count", () => {
    const active = setPieces(start, "sirnak", "guerrilla", 1, "active");
    expect(codes(active, rally({ sirnak: { option: "flip", count: 9 } }))).toEqual([]);
    expect(codes(setPieces(start, "mardin", "guerrilla", 2), rally({ mardin: { option: "base", count: 9 } }))).toEqual([]);
  });

  it("refuses the removed grow option with rallyOption", () => {
    expect(codes(start, rally({ sirnak: { option: "grow" } }))).toEqual(["rallyOption"]);
  });

  it("the Academy extra adds to the placed count", () => {
    const academy = mod(start, "academy", { extra: 2 });
    const { state } = play(academy, rally({ "syria-bekaa": { extra: 2 } }));
    // Syria: external Pop 1 + 1 PKK Base = 2, plus the extra 2.
    expect(underground(state, "syria-bekaa") - underground(start, "syria-bekaa")).toBe(4);
  });

  it("two spaces in one Rally resolve their own option, count and limit", () => {
    const { state } = play(start, rally({ sirnak: {}, mardin: {}, "kdp-zone": { count: 1 } }, "opOnly"));
    expect([underground(state, "sirnak") - underground(start, "sirnak"), underground(state, "mardin") - underground(start, "mardin"), underground(state, "kdp-zone") - underground(start, "kdp-zone")]).toEqual([2, 1, 1]);
  });
});
