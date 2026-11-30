// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { readMapNavigationSettings, saveMapNavigationSettings } from "./map-navigation-settings.ts";

const key = "hob.mapNavigation";
const defaults = { visible: false, position: null };
afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

describe("Map navigation settings", () => {
  it("defaults to hidden and bottom-left placement when the key is absent or malformed", () => {
    expect(readMapNavigationSettings()).toEqual(defaults);
    localStorage.setItem(key, "{");
    expect(readMapNavigationSettings()).toEqual(defaults);
  });

  it("validates visibility and placement independently", () => {
    localStorage.setItem(key, '{"visible":"yes","position":{"x":0,"y":32.5}}');
    expect(readMapNavigationSettings()).toEqual({ visible: false, position: { x: 0, y: 32.5 } });
    for (const position of ['{"x":-1,"y":2}', '{"x":1e309,"y":2}', '{"x":3}']) {
      localStorage.setItem(key, `{"visible":true,"position":${position}}`);
      expect(readMapNavigationSettings()).toEqual({ visible: true, position: null });
    }
  });

  it("round-trips a hidden group with its preferred placement", () => {
    const saved = { visible: false, position: { x: 125, y: 233 } };
    saveMapNavigationSettings(saved);
    expect(readMapNavigationSettings()).toEqual(saved);
  });

  it("falls back if browser storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Storage denied"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage denied"); });
    expect(readMapNavigationSettings()).toEqual(defaults);
    expect(() => { saveMapNavigationSettings({ visible: true, position: null }); }).not.toThrow();
  });
});
