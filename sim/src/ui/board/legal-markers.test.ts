import { expect, it } from "vitest";
import { markerCentre, type Rect, type Territory } from "./legal-markers.ts";
import type { Point } from "./region.ts";

const ring = ({ left, right, top, bottom }: Rect): readonly Point[] => [[left, top], [right, top], [right, bottom], [left, bottom]];
const viewport = { left: 0, top: 0, right: 60, bottom: 60 };
const square: Territory = { rings: [ring(viewport)] };

it("keeps the full diamond clear of a hole, an occupied box and a clipped edge", () => {
  const occupied = { left: 0, right: 30, top: 0, bottom: 60 };
  const hole = { left: 29, right: 45, top: 12, bottom: 48 };
  const area: Territory = { rings: [ring(viewport), ring(hole)] };
  const clip = { left: 10, right: 60, top: 12, bottom: 32 };
  const point = markerCentre(area, clip, [occupied], [40, 20]);
  expect(point).not.toBeNull();
  expect(point?.[0]).toBeGreaterThan(50);
  expect(point?.[1]).toBeGreaterThanOrEqual(18);
});

it("omits the diamond in a narrow, clipped or crowded territory", () => {
  const narrow = { left: 0, top: 0, right: 11, bottom: 60 };
  expect(markerCentre({ rings: [ring(narrow)] }, viewport, [])).toBeNull();
  expect(markerCentre(square, narrow, [])).toBeNull();
  expect(markerCentre(square, viewport, [viewport])).toBeNull();
});

it("moves a previous marker away from a new neighbouring label", () => {
  const occupied = { left: 26, right: 34, top: 26, bottom: 34 };
  expect(markerCentre(square, viewport, [], [30, 30])).toEqual([30, 30]);
  const moved = markerCentre(square, viewport, [occupied], [30, 30]);
  expect(moved).not.toBeNull();
  expect(moved).not.toEqual([30, 30]);
});

it("checks a city ellipse, including the visible marker stroke", () => {
  expect(markerCentre({ ellipse: { centre: [15, 15], rx: 10, ry: 8 } }, viewport, [])).toEqual([15, 15]);
  expect(markerCentre({ ellipse: { centre: [15, 15], rx: 10, ry: 5 } }, viewport, [])).toBeNull();
});
