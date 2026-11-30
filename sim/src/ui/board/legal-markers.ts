import { inside, type Point } from "./region.ts";

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export type Territory =
  | { readonly rings: readonly (readonly Point[])[]; readonly ellipse?: never }
  | { readonly ellipse: { readonly centre: Point; readonly rx: number; readonly ry: number }; readonly rings?: never };

export const DIAMOND_RADIUS = 4.5;
const STROKE = 1.5;
const OUTER_RADIUS = DIAMOND_RADIUS + STROKE;
const CLEARANCE = 2;

export function intersection(a: Rect, b: Rect): Rect {
  return { left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) };
}

function bounds(shape: Territory): Rect {
  if (shape.ellipse !== undefined) {
    const { centre: [x, y], rx, ry } = shape.ellipse;
    return { left: x - rx, top: y - ry, right: x + rx, bottom: y + ry };
  }
  const points = shape.rings.flat();
  return {
    left: Math.min(...points.map(([x]) => x)), top: Math.min(...points.map(([, y]) => y)),
    right: Math.max(...points.map(([x]) => x)), bottom: Math.max(...points.map(([, y]) => y)),
  };
}

function distance([x, y]: Point, [a, b]: Point): number {
  return Math.abs(x - a) + Math.abs(y - b);
}

/** Minimum L1 distance from a centre to a segment occurs at a vertex or an axis crossing. */
function edgeMeetsDiamond(a: Point, b: Point, centre: Point): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const crossings = [0, 1];
  if (dx !== 0) crossings.push((centre[0] - a[0]) / dx);
  if (dy !== 0) crossings.push((centre[1] - a[1]) / dy);
  return crossings.some(t => t >= 0 && t <= 1 && distance(centre, [a[0] + t * dx, a[1] + t * dy]) <= OUTER_RADIUS);
}

function clearsShape(centre: Point, shape: Territory): boolean {
  const [x, y] = centre;
  if (shape.ellipse !== undefined) {
    const { centre: [a, b], rx, ry } = shape.ellipse;
    if (rx <= 0 || ry <= 0) return false;
    return [[x - OUTER_RADIUS, y], [x + OUTER_RADIUS, y], [x, y - OUTER_RADIUS], [x, y + OUTER_RADIUS]]
      .every(([px = x, py = y]) => Math.hypot((px - a) / rx, (py - b) / ry) < 1);
  }
  const onLand = shape.rings.filter(ring => inside(centre, ring)).length % 2 === 1;
  return onLand && shape.rings.every(ring => ring.every((vertex, i) => !edgeMeetsDiamond(vertex, ring[i + 1] ?? ring[0] ?? vertex, centre)));
}

function clearAt(centre: Point, shape: Territory, viewport: Rect, occupied: readonly Rect[]): boolean {
  const [x, y] = centre;
  if (x - OUTER_RADIUS < viewport.left || x + OUTER_RADIUS > viewport.right
    || y - OUTER_RADIUS < viewport.top || y + OUTER_RADIUS > viewport.bottom) return false;
  const gap = OUTER_RADIUS + CLEARANCE;
  return occupied.every(box => Math.max(0, box.left - x, x - box.right) + Math.max(0, box.top - y, y - box.bottom) > gap)
    && clearsShape(centre, shape);
}

export function markerCentre(shape: Territory, viewport: Rect, occupied: readonly Rect[], previous?: Point): Point | null {
  const area = intersection(viewport, bounds(shape));
  if (area.right - area.left < OUTER_RADIUS * 2 || area.bottom - area.top < OUTER_RADIUS * 2) return null;
  const blocks = occupied.filter(box => {
    const hit = intersection(area, box);
    return hit.left <= hit.right + CLEARANCE && hit.top <= hit.bottom + CLEARANCE;
  });
  const fits = (point: Point): boolean => clearAt(point, shape, area, blocks);
  if (previous !== undefined && fits(previous)) return previous;
  const middle: Point = [(area.left + area.right) / 2, (area.top + area.bottom) / 2];
  if (fits(middle)) return middle;
  // Check the visible part of narrow and clipped territories at screen scale.
  for (let y = area.top + OUTER_RADIUS; y <= area.bottom - OUTER_RADIUS; y += 2) {
    for (let x = area.left + OUTER_RADIUS; x <= area.right - OUTER_RADIUS; x += 2) {
      const point: Point = [x, y];
      if (fits(point)) return point;
    }
  }
  return null;
}
