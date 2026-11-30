// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { engine, ruleset, setMarkers, setPieces, turnOf, withCard } from "../../../test/board.ts";
import { kurdish } from "../../../test/kurdish-package.ts";
import { mockApi } from "../../../test/ui/mock-api.ts";
import { menu, menuChecked } from "../../../test/ui/menu.ts";
import { ApiError, type HistoryItem } from "../api.ts";
import { queryDraftChoices } from "../../engine/coin/ops/draft-choices.ts";
import { formsFor } from "../../server/forms.ts";
import { boardView } from "../../server/view.ts";
import type { Head, LegalChoices, SessionRow } from "../api.ts";
import { Play } from "./Play.tsx";

// T-UI-04: Undo restores the board and the faction panel.
beforeEach(() => { vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.removeItem("hob.mapNavigation"); });

function head(id: string, card: string, acting: "state" | "pkk"): Head {
  const state = withCard(turnOf(acting), card);
  return { actionId: id, stateHash: id, state, derived: null as never, view: boardView(kurdish.ruleset, kurdish.data, state) };
}
/** One committed card action, so Undo has something to undo. */
const played = (): Promise<HistoryItem[]> => Promise.resolve([{ action: { action_id: "S-A3", summary: "Pass by state", status: "committed", faction: "state", box: "pass", phase: "card" }, entries: [], notes: 0 }] as never);
const legalFor = (faction: string): LegalChoices => ({ faction, phase: "card", first: true, boxes: [{ box: "pass", allowed: true, reason: null }], actions: [] });

describe("Play undo (T-UI-04)", () => {
  it("asks to confirm, calls undo with the head, and reloads the restored board and panel", async () => {
    const heads = [head("S-A3", "DK-012", "state"), head("S-A2", "DK-001", "pkk")];
    let n = 0;
    const session = vi.fn(() => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: heads[Math.min(n, 1)] as Head }));
    const legal = vi.fn(() => Promise.resolve(legalFor(n === 0 ? "state" : "pkk")));
    const undo = vi.fn(() => {
      n = 1;
      return Promise.resolve({ undone: "S-A3", head: "S-A2", undoneAfterRandom: false });
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Play api={mockApi({ session, legal, undo, history: played })} sessionId="S" />);
    expect(await screen.findByLabelText("Current card DK-012")).toBeTruthy();
    expect(screen.getByRole("heading", { name: /^State (First|Second) Eligible/ })).toBeTruthy();
    menu("Game", "Undo");
    await waitFor(() => { expect(undo).toHaveBeenCalledWith("S", "S-A3", "S-A3"); });
    expect(await screen.findByLabelText("Current card DK-001")).toBeTruthy();
    expect(screen.getByRole("heading", { name: /^PKK (First|Second) Eligible/ })).toBeTruthy();
  });
});

describe("Play branch (P4-04)", () => {
  it("branches from a History action after a confirm and reloads that action's board", async () => {
    const heads = [head("S-A3", "DK-012", "state"), head("S-A2", "DK-001", "pkk")];
    let n = 0;
    const session = vi.fn(() => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: heads[n] as Head }));
    const legal = vi.fn(() => Promise.resolve(legalFor(n === 0 ? "state" : "pkk")));
    const action = (id: string, status: string) => ({ action: { action_id: id, summary: "Pass by pkk", status, faction: "pkk", box: "pass", phase: "card" }, entries: [], notes: 0 }) as never;
    const history = vi.fn(() => Promise.resolve([action("S-A2", "committed"), action("S-A9", "pending"), action("S-A3", "committed")]));
    const branch = vi.fn(() => {
      n = 1;
      return Promise.resolve({ branchId: "B2", head: heads[1] as Head });
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Play api={mockApi({ session, legal, history, branch })} sessionId="S" />);
    await screen.findByLabelText("Current card DK-012");
    menu("Game", "History");
    // Neither a pending action (open Operation) nor the head (S-A3) offers a branch.
    expect(screen.getAllByRole("button", { name: "Branch from here" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Branch from here" }));
    await waitFor(() => { expect(branch).toHaveBeenCalledWith("S", "S-A2", "S-A3", "S-A3"); });
    expect(await screen.findByLabelText("Current card DK-001")).toBeTruthy();
  });
});

describe("Play rule text (P4-08)", () => {
  it("looks up the research text of a Last action line for the session", async () => {
    const h = head("S-A3", "DK-012", "state");
    const entry = { entry_id: "E1", action_id: "S-A3", n: 1, kind: "ControlChanged", state_seq: 1, rule_ref: "06 s3.2", assumption_ref: null, data: JSON.stringify({ space: "sirnak", before: null, after: "pkk" }), text: "", cause: null, cardTitle: null };
    const item = { action: { action_id: "S-A3", summary: "Pass by pkk", status: "committed", faction: "pkk", box: "pass", phase: "card" }, entries: [entry], notes: 0 } as never;
    const rule = vi.fn(() => Promise.resolve({ ref: "06 s3.2", sections: [{ cite: "06 s3.2", file: "06.md", section: "3.2", heading: "Cross-Border", text: "Pay 2 Resources.", subsections: [] }], missing: [], other: [] }));
    const api = mockApi({ session: vi.fn(() => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: h })), legal: vi.fn(() => Promise.resolve(legalFor("state"))), history: vi.fn(() => Promise.resolve([item])), rule });
    render(<Play api={api} sessionId="S" />);
    const last = await screen.findByLabelText<HTMLDetailsElement>("Last action");
    expect(last.open).toBe(false);
    const summary = last.querySelector("summary");
    if (summary === null) throw new Error("Last action summary missing");
    fireEvent.click(summary);
    expect(last.open).toBe(true);
    fireEvent.click(await screen.findByRole("button", { name: "Rule text for 06 s3.2" }));
    expect(await screen.findByText("Pay 2 Resources.")).toBeTruthy();
    expect(rule).toHaveBeenCalledWith("S", "06 s3.2");
  });
});

it("activating fullscreen does not advance the turn", async () => {
  const h = head("S-A3", "DK-012", "state");
  const submit = vi.fn();
  const request = vi.fn(() => Promise.resolve());
  Object.defineProperty(document.documentElement, "requestFullscreen", { configurable: true, value: request });
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
  try {
    render(<Play api={mockApi({ session: () => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: h }), legal: () => Promise.resolve({ ...legalFor("state"), advance: true }), submit })} sessionId="S" />);
    fireEvent.click(await screen.findByRole("menuitem", { name: "View" }));
    const item = screen.getByRole("menuitem", { name: "Fullscreen" });
    item.focus();
    fireEvent.keyDown(item, { key: " " });
    fireEvent.click(item);
    await waitFor(() => { expect(request).toHaveBeenCalledOnce(); });
    expect(submit).not.toHaveBeenCalled();
  } finally {
    Reflect.deleteProperty(document.documentElement, "requestFullscreen");
    Reflect.deleteProperty(document, "fullscreenEnabled");
  }
});

describe("Play map space (UC-4)", () => {
  const render1 = async (): Promise<void> => {
    const h = head("S-A3", "DK-012", "state");
    const api = mockApi({ session: vi.fn(() => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: h })), legal: vi.fn(() => Promise.resolve(legalFor("state"))) });
    render(<Play api={api} sessionId="S" />);
    await screen.findByLabelText("Current card DK-012");
  };

  it("Key shows and hides the legend", async () => {
    await render1();
    expect(screen.queryByLabelText("Legend")).toBeNull();
    menu("View", "Key");
    expect(screen.getByLabelText("Legend")).toBeTruthy();
    expect(menuChecked("View", "Key")).toBe(true);
  });

  it("puts the status line in the menu bar and the screens in the Game menu", async () => {
    const onHome = vi.fn();
    const h = head("S-A3", "DK-012", "state");
    render(<Play api={mockApi({ session: () => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: h }), legal: () => Promise.resolve(legalFor("state")) })} sessionId="S" screens={[{ label: "Home", onSelect: onHome }]} />);
    const status = await screen.findByLabelText("Status");
    expect(status.closest('[role="menubar"]')).not.toBeNull();
    expect(status.textContent).toMatch(/Card \d+ · DK-012/);
    menu("Game", "Home");
    expect(onHome).toHaveBeenCalledOnce();
    for (const top of ["Game", "View", "Map", "Help"]) expect(screen.getByRole("menuitem", { name: top })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Bot" })).toBeNull();
  });

  it("M hides the side panel and the forces, keeps the status line, and the View menu shows them again", async () => {
    await render1();
    expect(screen.getByLabelText("Forces")).toBeTruthy();
    fireEvent.keyDown(window, { key: "m" });
    expect(screen.getByLabelText("Status")).toBeTruthy();
    expect(screen.queryByLabelText("Forces")).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Side panel" })).toBeNull();
    expect(menuChecked("View", "Map only")).toBe(true);
    menu("View", "Map only");
    expect(screen.getByRole("complementary", { name: "Side panel" })).toBeTruthy();
  });

  it("M works from the moment the loaded board is on screen", async () => {
    // Press M in the same tick as the commit that shows the board, before passive effects run.
    const pressed = new Promise<void>((resolve) => {
      const seen = new MutationObserver(() => {
        if (screen.queryByLabelText("Status") === null) return;
        seen.disconnect();
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "m" }));
        resolve();
      });
      seen.observe(document.body, { childList: true, subtree: true });
    });
    await render1();
    await pressed;
    await waitFor(() => { expect(screen.queryByRole("complementary", { name: "Side panel" })).toBeNull(); });
  });

  it("toggles Map navigation without remounting the board or changing its selection and camera", async () => {
    await render1();
    const board = screen.getByRole("img", { name: "Board" });
    const zone = screen.getByRole("button", { name: "Şırnak" });
    expect(menuChecked("View", "Map navigation")).toBe(false);
    expect(screen.queryByLabelText("Find space")).toBeNull();
    fireEvent.click(zone);
    menu("Map", "Fit map");
    const fit = board.getAttribute("viewBox");
    menu("Map", "Zoom in");
    const zoomed = board.getAttribute("viewBox");
    expect(zoomed).not.toBe(fit);
    const clear = screen.getByRole("button", { name: "Clear (Esc)" });
    menu("View", "Map navigation");
    expect(menuChecked("View", "Map navigation")).toBe(true);
    expect(screen.getByRole("group", { name: "Map navigation" }).textContent).toContain("Map navigation");
    screen.getByLabelText("Find space").focus();
    menu("View", "Map navigation");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "View" }));
    expect(screen.queryByRole("group", { name: "Map navigation" })).toBeNull();
    expect(screen.getByRole("img", { name: "Board" })).toBe(board);
    expect(board.getAttribute("viewBox")).toBe(zoomed);
    expect(zone.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Clear (Esc)" })).toBe(clear);
    menu("View", "Map navigation");
    expect(screen.getByLabelText("Map zoom").textContent).toBe("125%");
  });

  it("loads play and keeps an in-memory Map navigation preference when storage is denied", async () => {
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Storage denied"); });
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage denied"); });
    try {
      await render1();
      menu("View", "Map navigation");
      expect(screen.getByRole("group", { name: "Map navigation" })).toBeTruthy();
      expect(menuChecked("View", "Map navigation")).toBe(true);
      menu("View", "Map navigation");
      expect(screen.queryByRole("group", { name: "Map navigation" })).toBeNull();
    } finally {
      read.mockRestore();
      write.mockRestore();
    }
  });

  it("Map only keeps the selection, the camera and the action panel state", async () => {
    await render1();
    menu("View", "Map navigation");
    fireEvent.change(screen.getByLabelText("Find space"), { target: { value: "sirnak" } });
    menu("Map", "Zoom in");
    expect(screen.getByLabelText("Map zoom").textContent).not.toBe("100%");
    menu("Map", "Political");
    expect(screen.getByRole("img", { name: "Board" }).classList.contains("mode-political")).toBe(true);
    expect(menuChecked("Map", "Political")).toBe(true);
    const camera = screen.getByRole("img", { name: "Board" }).getAttribute("viewBox");
    const action = screen.getByRole("button", { name: "Clear (Esc)" });
    action.focus();
    fireEvent.keyDown(window, { key: "m" });
    expect(document.activeElement).not.toBe(action);
    for (const label of ["Status", "Resources and politics"]) expect(screen.getByLabelText(label)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Şırnak" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("img", { name: "Board" }).getAttribute("viewBox")).toBe(camera);
    fireEvent.keyDown(window, { key: "m" });
    expect(screen.getByRole("button", { name: "Clear (Esc)" })).toBe(action);
    menu("Map", "Fit map");
    expect(screen.getByLabelText("Map zoom").textContent).toBe("100%");
  });

  it("forces bar shows counts and the View menu opens the full tables", async () => {
    await render1();
    expect(screen.queryByLabelText("State forces")).toBeNull();
    menu("View", "Forces table");
    expect(screen.getByLabelText("State forces")).toBeTruthy();
  });
});

it("opens a compact track without using Space to advance the game", async () => {
  const h = head("S-A3", "DK-012", "state");
  const submit = vi.fn(() => Promise.reject(new Error("Unexpected advance")));
  const api = mockApi({session: () => Promise.resolve({session: {name:"t",status:"active"} as SessionRow,head:h}),legal: () => Promise.resolve({...legalFor("state"),advance:true}),submit});
  render(<Play api={api} sessionId="S" />);
  await screen.findByLabelText("Resources and politics");
  const track = screen.getByLabelText("Legitimacy");
  const summary = track.querySelector("summary");
  if (summary === null) throw new Error("Track summary missing");
  fireEvent.keyDown(summary,{key:" "});
  expect(submit).not.toHaveBeenCalled();
  fireEvent.click(summary);
  expect((track as HTMLDetailsElement).open).toBe(true);
});

describe("Play hidden markers (P4-07)", () => {
  it("shows Covert markers by default and Hide Covert removes them from the map, legend and space hover text", async () => {
    const state = setMarkers(withCard(turnOf("state"), "DK-012"), "sirnak", "covert", 1);
    const h: Head = { actionId: "S-A3", stateHash: "S-A3", state, derived: null as never, view: boardView(kurdish.ruleset, kurdish.data, state) };
    const api = mockApi({ session: vi.fn(() => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: h })), legal: vi.fn(() => Promise.resolve(legalFor("state"))) });
    render(<Play api={api} sessionId="S" />);
    await screen.findByLabelText("Current card DK-012");
    menu("View", "Key");
    menu("View", "Map navigation");
    fireEvent.change(screen.getByLabelText("Find space"), { target: { value: "sirnak" } });
    const botanText = (): string => { fireEvent.contextMenu(screen.getByRole("button", { name: "Şırnak" })); return screen.getByRole("tooltip").textContent; };
    const covert = (): number => document.querySelectorAll("[aria-label^='Covert (face down)']").length;
    expect(covert()).toBeGreaterThan(0);
    expect(screen.getByLabelText("Legend").textContent).toContain("Covert (face down)");
    expect(botanText()).toContain("1 Covert (face down)");
    expect(menuChecked("Map", "Hide Covert")).toBe(false);
    menu("Map", "Hide Covert");
    expect(menuChecked("Map", "Hide Covert")).toBe(true);
    expect(covert()).toBe(0);
    expect(screen.getByLabelText("Legend").textContent).not.toContain("Covert");
    expect(botanText()).toContain("Pieces");
    expect(botanText()).not.toContain("Covert");
    expect(screen.queryByLabelText("Şırnak detail")).toBeNull();
    menu("Map", "Hide Covert");
    expect(covert()).toBeGreaterThan(0);
  });
});

describe("Play first card and Undo (UI simplification)", () => {
  const setupHead = (): Head => {
    const state = turnOf("pkk");
    const s = { ...state, turn: { ...state.turn, phase: "setup" }, deck: { ...state.deck, currentCard: null } };
    return { actionId: "S-A1", stateHash: "S-A1", state: s, derived: null as never, view: boardView(kurdish.ruleset, kurdish.data, s) };
  };
  const setupItem = (id: string) => ({ action: { action_id: id, summary: "Setup", status: "committed", faction: null, box: null, phase: "setup" }, entries: [], notes: 0 }) as never;

  it("reveals the first card without a click, once per setup head", async () => {
    const submit = vi.fn(() => Promise.resolve({ actionId: "S-A2" }));
    const legal = vi.fn(() => Promise.resolve<LegalChoices>({ faction: null, phase: "setup", advance: true, violations: [] }));
    render(<Play api={mockApi({ session: () => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: setupHead() }), legal, submit: submit as never, history: () => Promise.resolve([setupItem("S-A1")]) })} sessionId="S" />);
    await waitFor(() => { expect(submit).toHaveBeenCalledWith("S", { type: "Advance" }, "S-A1", "S-A1"); });
    await waitFor(() => { expect(legal.mock.calls.length).toBeGreaterThan(1); });
    expect(submit).toHaveBeenCalledOnce();
  });

  it("offers a retry when the automatic reveal fails", async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ actionId: "S-A2" });
    const legal = () => Promise.resolve<LegalChoices>({ faction: null, phase: "setup", advance: true, violations: [] });
    render(<Play api={mockApi({ session: () => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: setupHead() }), legal, submit, history: () => Promise.resolve([setupItem("S-A1")]) })} sessionId="S" />);
    fireEvent.click(await screen.findByRole("button", { name: "Retry the first card" }));
    await waitFor(() => { expect(submit).toHaveBeenCalledTimes(2); });
    expect(submit).toHaveBeenLastCalledWith("S", { type: "Advance" }, "S-A1", "S-A1");
  });

  it("reveals again after a branch back to the setup action", async () => {
    let n = 0;
    const card = head("S-A2", "DK-012", "pkk");
    const session = vi.fn(() => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: n === 1 ? card : setupHead() }));
    const legal = vi.fn(() => Promise.resolve<LegalChoices>(n === 1 ? legalFor("pkk") : { faction: null, phase: "setup", advance: true, violations: [] }));
    const submit = vi.fn(() => { n = 1; return Promise.resolve({ actionId: "S-A2" }); });
    const branch = vi.fn(() => { n = 2; return Promise.resolve({ branchId: "B2", head: setupHead() }); });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Play api={mockApi({ session, legal, submit: submit as never, branch, history: () => Promise.resolve([setupItem("S-A1"), setupItem("S-A2")]) })} sessionId="S" />);
    await screen.findByLabelText("Current card DK-012");
    menu("Game", "History");
    fireEvent.click(screen.getByRole("button", { name: "Branch from here" }));
    await waitFor(() => { expect(branch).toHaveBeenCalled(); });
    await waitFor(() => { expect(submit).toHaveBeenCalledTimes(2); });
  });

  it("does not reveal outside setup", async () => {
    const submit = vi.fn();
    render(<Play api={mockApi({ session: () => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: head("S-A3", "DK-012", "state") }), legal: () => Promise.resolve({ ...legalFor("state"), advance: true }), submit })} sessionId="S" />);
    await screen.findByLabelText("Current card DK-012");
    expect(submit).not.toHaveBeenCalled();
  });

  it("disables Undo and Ctrl+Z while only setup actions are committed", async () => {
    const undo = vi.fn();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Play api={mockApi({ session: () => Promise.resolve({ session: { name: "t", status: "active" } as SessionRow, head: head("S-A2", "DK-012", "state") }), legal: () => Promise.resolve(legalFor("state")), undo, history: () => Promise.resolve([setupItem("S-A1"), setupItem("S-A2")]) })} sessionId="S" />);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Game" }));
    expect(screen.getByRole("menuitem", { name: "Undo" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(confirm).not.toHaveBeenCalled();
    expect(undo).not.toHaveBeenCalled();
  });
});

describe("legal move guidance", () => {
  const validity = { ok: true, violations: [], warnings: [], preview: { effects: [] } } as const;
  const guideActions: NonNullable<LegalChoices["actions"]> = [
    { id: "pkk.march", kind: "op", label: "March", cost: "1", summary: "", fields: [{ key: "moves", kind: "moves", label: "Moves" }], subAction: null, ok: true, locations: ["sirnak"], reason: null },
    { id: "pkk.rally", kind: "op", label: "Rally", cost: "1", summary: "", fields: [], subAction: null, ok: true, locations: ["sirnak"], reason: null },
    { id: "pkk.extort", kind: "sa", label: "Extort", cost: "0", summary: "", fields: [], subAction: null, ok: true, locations: [], reason: null },
  ];
  const boardHead = head("S-A4", "DK-001", "pkk");
  const choices: LegalChoices = { ...legalFor("pkk"), boxes: [{ box: "opSa", allowed: true, reason: null }], actions: guideActions };
  const playApi = (overrides: Parameters<typeof mockApi>[0]) => mockApi({
    session: () => Promise.resolve({ session: { name: "t", status: "active", current_branch_id: "B1" } as SessionRow, head: boardHead }),
    legal: () => Promise.resolve(choices),
    draftChoices: (_id, request) => Promise.resolve({
      head: request.head, reason: null,
      values: request.step.kind === "operation" ? ["pkk.rally"] : request.step.kind === "location" ? ["hakkari", "sirnak"] : [],
    }),
    validate: (_session, command) => {
      const locations = (command["plan"] as { locations?: readonly string[] } | undefined)?.locations;
      return Promise.resolve({ ...validity, ok: (locations?.length ?? 0) > 0 });
    },
    ...overrides,
  });
  const map = (id: string): HTMLElement => {
    const control = document.querySelector<HTMLElement>('[data-space="' + id + '"]');
    if (control === null) throw new Error("Missing board space " + id);
    return control;
  };
  const choose = async (name: string): Promise<void> => {
    const button = (): HTMLButtonElement => screen.getByRole("button", { name });
    await waitFor(() => { expect(button().disabled).toBe(false); });
    fireEvent.click(button());
  };

  it("shows the selected March origin and rejects an illegal destination before adding a legal route", async () => {
    const api = playApi({
      draftChoices: (_id, request) => Promise.resolve({
        head: request.head, reason: null,
        ...(request.step.kind === "route" ? { routes: { hakkari: ["sirnak"] } } : {}),
        values: request.step.kind === "operation" ? ["pkk.march"]
          : request.step.kind === "route" ? ["hakkari"] : request.step.kind === "moveField"
            ? request.step.field === "count" ? [1, 2] : [null, "underground"] : [],
      }),
    });
    render(<Play api={api} sessionId="S" />);
    await choose("Op + SA");
    await choose("March");
    await screen.findByText("Choose a legal origin.");
    await waitFor(() => { expect(map("hakkari").classList.contains("eligible")).toBe(true); });
    fireEvent.click(map("iran"));
    expect(map("iran").getAttribute("aria-pressed")).toBe("false");
    fireEvent.keyDown(map("hakkari"), { key: "Enter" });
    await screen.findByText("Choose a legal destination.");
    expect(map("hakkari").getAttribute("aria-pressed")).toBe("true");
    expect(map("sirnak").classList.contains("eligible")).toBe(true);
    fireEvent.keyDown(map("iran"), { key: " " });
    expect(map("hakkari").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByLabelText(/Move Hakkari/u)).toBeNull();
    fireEvent.keyDown(map("sirnak"), { key: "Enter" });
    expect(await screen.findByLabelText("Pieces Hakkari to Şırnak")).toBeTruthy();
    expect(map("sirnak").getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps Extort selections and removes their cue from the new-target step", async () => {
    const api = playApi({
      draftChoices: (_id, { head: at, step, draft }) => Promise.resolve({
        head: at, reason: null,
        values: step.kind === "operation" ? ["pkk.rally"]
          : step.kind === "activity" ? ["pkk.extort", null] : step.kind === "timing" ? ["before", "after"]
            : step.kind === "location" ? ["hakkari", "sirnak"].filter(loc => loc === step.replace || !draft.sa.locations.includes(loc)) : [],
      }),
    });
    render(<Play api={api} sessionId="S" />);
    await choose("Op + SA");
    await choose("Rally");
    await choose("Extort");
    await choose("Extort spaces");
    await screen.findByText("Choose an Extort territory.");
    await waitFor(() => { expect(map("hakkari").classList.contains("eligible")).toBe(true); });
    fireEvent.click(map("iran"));
    expect(map("iran").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(map("hakkari"));
    await waitFor(() => { expect(map("sirnak").classList.contains("eligible")).toBe(true); });
    expect(map("hakkari").getAttribute("aria-pressed")).toBe("true");
    expect(map("hakkari").classList.contains("eligible")).toBe(false);
    await choose("Change Hakkari");
    await waitFor(() => { expect(map("hakkari").classList.contains("eligible")).toBe(true); });
    expect(map("hakkari").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(map("hakkari"));
    await waitFor(() => { expect(map("hakkari").classList.contains("eligible")).toBe(false); });
    fireEvent.click(map("sirnak"));
    expect(await screen.findByText("No more legal choices. Go back or clear the action.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear (Esc)" }));
    expect(map("hakkari").getAttribute("aria-pressed")).toBe("false");
  });

  it("keeps a refused draft, checks the same head, then lets the player retry", async () => {
    const api = playApi({});
    const submit = vi.fn<typeof api.submit>()
      .mockRejectedValueOnce(new ApiError(422, "The command is not legal.", { violations: [{ message: "The draft could not be committed." }] }))
      .mockResolvedValueOnce({ actionId: "S-A5", head: boardHead, entries: [] });
    render(<Play api={{ ...api, submit }} sessionId="S" />);
    await choose("Op + SA");
    await choose("Rally");
    await waitFor(() => { expect(map("hakkari").classList.contains("eligible")).toBe(true); });
    fireEvent.click(map("hakkari"));
    await choose("Commit (Enter)");
    expect(await screen.findByText("The draft could not be committed.")).toBeTruthy();
    expect(map("hakkari").getAttribute("aria-pressed")).toBe("true");
    await choose("Commit (Enter)");
    await waitFor(() => { expect(map("hakkari").getAttribute("aria-pressed")).toBe("false"); });
    expect(submit.mock.calls.map(call => call.slice(2))).toEqual([["S-A4", "S-A4", "B1"], ["S-A4", "S-A4", "B1"]]);
  });

  function realGuidance(faction: "state" | "pkk", state = turnOf(faction)) {
    const live = { ...head("S-A4", "DK-001", faction), state, view: boardView(ruleset, kurdish.data, state) };
    const forms = formsFor(ruleset, state).filter(form => form.id.startsWith(faction + "."));
    const operationIds = faction === "state" ? ["state.train"] : ["pkk.rally"];
    const activityIds = faction === "state" ? ["state.diplomacy"] : ["pkk.strike-collaborators"];
    return playApi({
      session: () => Promise.resolve({ session: { name: "t", status: "active", current_branch_id: "B1" } as SessionRow, head: live }),
      legal: () => Promise.resolve({
        ...choices, faction, actions: forms.filter(form => [...operationIds, ...activityIds].includes(form.id)).map(form => ({
          ...form, kind: operationIds.includes(form.id) ? "op" : "sa", ok: true, reason: null, locations: [],
        })),
      }),
      draftChoices: (_id, request) => Promise.resolve({ head: request.head, ...queryDraftChoices(
        ruleset, state, request.draft, request.step, command => engine.validate(ruleset, state, command).ok,
      ) }),
      validate: (_id, command) => Promise.resolve(engine.validate(ruleset, state, command)),
    });
  }

  it("guides State Train quantities and offers Europe for Diplomacy", async () => {
    render(<Play api={realGuidance("state")} sessionId="S" />);
    await choose("Op + SA");
    await choose("Train");
    await waitFor(() => { expect(map("diyarbakir-city").classList.contains("eligible")).toBe(true); });
    fireEvent.click(map("diyarbakir-city"));
    const training = await screen.findByRole("group", { name: "Diyarbakır City (Amed) Option" });
    const place = (): HTMLButtonElement => within(training).getByRole("button", { name: "Place" });
    await waitFor(() => { expect(place().disabled).toBe(false); });
    fireEvent.click(place());
    await choose("More Diyarbakır City (Amed) Troops");
    await choose("More Diyarbakır City (Amed) Troops");
    await waitFor(() => { expect(within(screen.getByRole("group", { name: "Diyarbakır City (Amed) Troops" })).getByText("1")).toBeTruthy(); });
    await choose("Diplomacy");
    await choose("Diplomacy spaces");
    await choose("Europe track");
    await waitFor(() => { expect(screen.getByRole<HTMLButtonElement>("button", { name: "Commit (Enter)" }).disabled).toBe(false); });
  }, 30_000);

  it("offers the legal after timing and removal counts for Strike Collaborators", async () => {
    const pkk = turnOf("pkk");
    const law = setPieces({ ...pkk, flags: { ...pkk.flags, law3175: true } }, "hakkari", "guards", 2);
    render(<Play api={realGuidance("pkk", law)} sessionId="S" />);
    await choose("Op + SA");
    await choose("Rally");
    await waitFor(() => { expect(map("sirnak").classList.contains("eligible")).toBe(true); });
    fireEvent.click(map("sirnak"));
    await choose("Strike Collaborators");
    await choose("After the Op");
    await choose("Strike Collaborators spaces");
    await waitFor(() => { expect(map("hakkari").classList.contains("eligible")).toBe(true); });
    fireEvent.click(map("hakkari"));
    await choose("More Hakkari Guards");
    await choose("More Hakkari Guards");
    const guards = screen.getByRole("group", { name: "Hakkari Guards" });
    expect(within(guards).getByText("1")).toBeTruthy();
    await choose("More Hakkari Guards");
    expect(within(guards).getByText("2")).toBeTruthy();
    await waitFor(() => { expect(within(guards).getByRole<HTMLButtonElement>("button", { name: "More Hakkari Guards" }).disabled).toBe(true); });
  }, 30_000);

});
