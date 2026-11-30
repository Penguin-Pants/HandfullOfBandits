import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { DIAMOND_RADIUS, intersection, markerCentre, type Rect, type Territory } from "./legal-markers.ts";
import type { Point } from "./region.ts";

export type LegalTerritories = Readonly<Record<string, Territory>>;

function mapPoint(matrix: DOMMatrix, [x, y]: Point): Point {
  return [matrix.a * x + matrix.c * y + matrix.e, matrix.b * x + matrix.d * y + matrix.f];
}

function screenShape(shape: Territory, matrix: DOMMatrix): Territory {
  if (shape.ellipse === undefined) return { rings: shape.rings.map(ring => ring.map(point => mapPoint(matrix, point))) };
  const { centre, rx, ry } = shape.ellipse;
  return { ellipse: { centre: mapPoint(matrix, centre), rx: Math.abs(matrix.a * rx), ry: Math.abs(matrix.d * ry) } };
}

const occupiedElements = [
  "[data-board-content] :is(text,image,rect,circle,polygon,line,path)",
  "[data-geography] text", ".country-name", ".lake-label", ".map-arrow-count",
].join(",");

function measure(svg: SVGSVGElement): Rect[] {
  return [...svg.querySelectorAll<SVGGraphicsElement>(occupiedElements)].flatMap(element => {
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || style.opacity === "0") return [];
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    // Client rectangles can omit the stroke. Project it with the element's own transform.
    const stroke = style.stroke === "none" ? 0 : Number.parseFloat(style.strokeWidth) || 0;
    if ((width <= 0 && height <= 0) || (stroke === 0 && (width <= 0 || height <= 0))) return [];
    const matrix = stroke === 0 ? null : element.getScreenCTM();
    const scale = matrix === null || style.vectorEffect === "non-scaling-stroke"
      ? 1 : Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
    const pad = 1 + stroke * scale / 2;
    return [{ left: left - pad, top: top - pad, right: right + pad, bottom: bottom + pad }];
  });
}

/** Re-evaluate marker clearance when board content or the visible camera can change. */
export function useLegalMarkers(svgRef: RefObject<SVGSVGElement | null>, territories: LegalTerritories, version: string): Readonly<Record<string, string>> {
  const [result, setResult] = useState<Readonly<Record<string, string>>>({});
  const centres = useRef<Readonly<Record<string, Point>>>({});
  const inputs = useRef(territories);
  inputs.current = territories;
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (svg === null) return;
    if (Object.keys(inputs.current).length === 0) {
      centres.current = {};
      setResult(previous => Object.keys(previous).length === 0 ? previous : {});
      return;
    }
    let frame = 0;
    const calculate = (): void => {
      let matrix: DOMMatrix | null;
      try {
        matrix = svg.getScreenCTM();
      } catch {
        return;
      }
      if (matrix === null || matrix.a === 0 || matrix.d === 0) return;
      const inverse = matrix.inverse();
      const visiblePage = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
      const viewport = intersection(svg.getBoundingClientRect(), intersection(visiblePage, svg.parentElement?.getBoundingClientRect() ?? visiblePage));
      const occupied = measure(svg);
      const nextCentres: Record<string, Point> = {};
      const paths: Record<string, string> = {};
      for (const [id, territory] of Object.entries(inputs.current)) {
        const before = centres.current[id];
        const point = markerCentre(screenShape(territory, matrix), viewport, occupied, before === undefined ? undefined : mapPoint(matrix, before));
        if (point === null) continue;
        nextCentres[id] = mapPoint(inverse, point);
        const [x, y] = point;
        const points: Point[] = [[x, y - DIAMOND_RADIUS], [x + DIAMOND_RADIUS, y], [x, y + DIAMOND_RADIUS], [x - DIAMOND_RADIUS, y]];
        paths[id] = "M" + points.map(p => mapPoint(inverse, p).join(",")).join("L") + "Z";
      }
      centres.current = nextCentres;
      setResult(previous => Object.keys(previous).length === Object.keys(paths).length && Object.keys(paths).every(id => previous[id] === paths[id]) ? previous : paths);
    };
    const refresh = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(calculate);
    };
    calculate();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refresh);
    observer?.observe(svg);
    window.addEventListener("resize", refresh);
    window.addEventListener("scroll", refresh, true);
    if (typeof document.fonts !== "undefined") document.fonts.addEventListener("loadingdone", refresh);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", refresh, true);
      if (typeof document.fonts !== "undefined") document.fonts.removeEventListener("loadingdone", refresh);
    };
  }, [svgRef, version]);
  return result;
}
