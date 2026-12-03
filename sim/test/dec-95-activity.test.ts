// DEC-95 (docs/prototype/13-design-decisions.md; rules 3.1): the no-effect rule judges activity.
// A selected location passes when an effect was applied there, by the Operation or its Special Activity.
import { describe, expect, it } from "vitest";
import type { AnyCommand } from "../src/engine/core/types.ts";
import { codes, op, play, setPieces, setTrack, turnOf } from "./board.ts";

const NO_EFFECT = "locationNoEffect";

describe("DEC-95: activity, not a before and after comparison", () => {
  // Şırnak: Pop 1, 1 PKK Base, Underground Guerrillas only.
  const board = setPieces(setPieces(turnOf("pkk"), "sirnak", "guerrilla", 1), "sirnak", "guerrilla", 0, "active");
  const flip = (sa: Record<string, unknown> | null): AnyCommand => op("pkk", sa === null ? "limitedOp" : "opSa", { op: "pkk.rally", locations: ["sirnak"], perLocation: { sirnak: { option: "flip" } }, sa });

  it("accepts Extort before, then flip of the same Guerrilla: the space ends as it began (D4)", () => {
    const command = flip({ action: "pkk.extort", locations: ["sirnak"], perLocation: {}, timing: "before" });
    expect(codes(board, command)).toEqual([]);
    expect(play(board, command).state.spaces["sirnak"]?.pieces["guerrilla"]).toEqual(board.spaces["sirnak"]?.pieces["guerrilla"]);
  });

  it("still refuses flip with only Underground Guerrillas and no other effect", () => {
    expect(codes(board, flip(null))).toEqual([NO_EFFECT]);
  });

  it("accepts Strike Collaborators before a Rally in Europe at 5: 5 to 4 to 5 (D7)", () => {
    const law = { ...board, flags: { ...board.flags, law3175: true } };
    const atFive = setTrack(setPieces(law, "hakkari", "guards", 1), "europe", 5);
    const rally = (sa: Record<string, unknown> | null): AnyCommand => op("pkk", sa === null ? "limitedOp" : "opSa", { op: "pkk.rally", locations: ["europe"], perLocation: { europe: {} }, sa });
    expect(codes(atFive, rally(null))).toEqual([NO_EFFECT]);
    expect(codes(atFive, rally({ action: "pkk.strike-collaborators", locations: ["hakkari"], perLocation: {}, timing: "before" }))).toEqual([]);
  });
});
