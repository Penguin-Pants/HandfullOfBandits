import type { MapNavigationPosition } from "../board/MapNavigation.tsx";

export interface MapNavigationSettings {
  readonly visible: boolean;
  readonly position: MapNavigationPosition | null;
}

const key = "hob.mapNavigation";
const defaults: MapNavigationSettings = { visible: false, position: null };

function offset(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function readMapNavigationSettings(): MapNavigationSettings {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (value === null || typeof value !== "object") return defaults;
    const { visible, position } = value as { visible?: unknown; position?: unknown };
    if (position === null || typeof position !== "object") return { visible: visible === true, position: null };
    const { x, y } = position as { x?: unknown; y?: unknown };
    return { visible: visible === true, position: offset(x) && offset(y) ? { x, y } : null };
  } catch {
    return defaults;
  }
}

export function saveMapNavigationSettings(settings: MapNavigationSettings): void {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {
    // Play retains the current preference even when the browser blocks storage.
  }
}
