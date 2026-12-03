// Decision 18 (m-17; rules 3.1) as revised by DEC-95: a selected location must have an effect applied there.
import { expect, it } from "vitest";
import type { LogEntry } from "../../core/types.ts";
import { inactiveLocations } from "./no-effect.ts";

const entry = (kind: LogEntry["kind"], data: LogEntry["data"], ruleRef: string | null = null): LogEntry => ({ kind, stateSeq: 0, ruleRef, assumptionRef: null, data });

it("reports every location as inactive when no effect was applied", () => {
  expect(inactiveLocations(["hakkari", "sirnak"], [])).toEqual(["hakkari", "sirnak"]);
});

it("counts a location named by an applied effect as active, and a skipped one as inactive", () => {
  const entries = [entry("EffectApplied", { effect: "placePieces", space: "hakkari", count: 1 }), entry("EffectSkipped", { effect: "setPieceState", space: "sirnak" })];
  expect(inactiveLocations(["hakkari", "sirnak"], entries)).toEqual(["sirnak"]);
});

it("counts the origin and destination of an applied move as active", () => {
  const moved = [entry("EffectApplied", { effect: "movePieces", from: "sirnak", to: "hakkari", count: 2 })];
  expect(inactiveLocations(["hakkari", "sirnak", "mardin"], moved)).toEqual(["mardin"]);
});

it("does not count a move with the same origin and destination as activity", () => {
  const stay = [entry("EffectApplied", { effect: "movePieces", from: "hakkari", to: "hakkari", count: 1 })];
  expect(inactiveLocations(["hakkari"], stay)).toEqual(["hakkari"]);
});

it("reads from and to only for a move: pool and face keys of other effects are not locations", () => {
  const other = [entry("EffectApplied", { effect: "transferPool", piece: "guerrilla", from: "sirnak", to: "hakkari", count: 1 })];
  expect(inactiveLocations(["hakkari", "sirnak"], other)).toEqual(["hakkari", "sirnak"]);
});

it("counts a Europe track change from any source as activity in Europe, and a clamped no-change as none (DEC-95, D7)", () => {
  const moved = [entry("EffectApplied", { effect: "adjustTrack", track: "europe", before: 4, after: 5, lost: 0 }, "06 s5.3")];
  const clamped = [entry("EffectApplied", { effect: "adjustTrack", track: "europe", before: 5, after: 5, lost: 0 })];
  const other = [entry("EffectApplied", { effect: "adjustTrack", track: "resources.pkk", before: 4, after: 5, lost: 0 })];
  expect(inactiveLocations(["europe"], moved)).toEqual([]);
  expect(inactiveLocations(["europe"], clamped)).toEqual(["europe"]);
  expect(inactiveLocations(["europe"], other)).toEqual(["europe"]);
});

it("does not count ceasefire restraint entries as activity (07 s7.2)", () => {
  const restraint = [
    entry("EffectApplied", { effect: "placeMarker", marker: "restraintBroken", space: "hakkari", side: "pkk" }, "07 s7.2"),
    entry("EffectApplied", { effect: "adjustTrack", track: "europe", before: 4, after: 3, lost: 0 }, "07 s7.2"),
  ];
  expect(inactiveLocations(["hakkari", "europe"], restraint)).toEqual(["hakkari", "europe"]);
});
