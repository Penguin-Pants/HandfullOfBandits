// Mocked API for UI component tests (11 P2-13 to P2-17). Each method is overridable.
import type { Api, PackageSummary } from "../../src/ui/api.ts";

export const okPackage: PackageSummary = {
  dir: "/pk/kurdish-coin/0.1.0",
  packageId: "kurdish-coin",
  version: "0.1.0",
  title: "Kurdish COIN",
  hash: "a".repeat(64),
  ok: true,
  issues: [{ level: "error", code: "V-ENCODE", file: "scenarios/full-campaign.yaml", path: "", id: "DK-004", message: "Not encoded.", scenario: "full-campaign" }],
  scenarios: [
    { id: "short", title: "Short game (test)", blockedBy: [], testOnly: true },
    { id: "full-campaign", title: "Full campaign", blockedBy: ["V-ENCODE DK-004: Not encoded."], testOnly: false },
  ],
  assumptions: [{ id: "PA-01", text: "Executing faction chooses", status: "accepted" }],
  options: { syriaMarchRestricted: ["allow", "deny"] },
  variants: [],
};

const never = (): Promise<never> => Promise.reject(new Error("not mocked"));

export function mockApi(overrides: Partial<Api> = {}): Api {
  return {
    packages: () => Promise.resolve([okPackage]),
    sessions: () => Promise.resolve([]),
    createSession: never,
    session: never,
    validate: never,
    submit: never,
    draftChoices: (_id, request) => Promise.resolve({ head: request.head, values: [], reason: null }),
    legal: never,
    history: () => Promise.resolve([]),
    state: never,
    stateView: never,
    categories: () => Promise.resolve([]),
    annotations: () => Promise.resolve([]),
    annotate: never,
    feedback: never,
    endSession: never,
    undo: never,
    branch: never,
    seatPlayers: () => Promise.resolve([]),
    botStep: never,
    rule: never,
    review: () => Promise.resolve([]),
    setNoteStatus: never,
    metrics: () => Promise.resolve({ columns: [], rows: [] }),
    experiments: () => Promise.resolve([]),
    experiment: never,
    openExperimentGame: never,
    checkVariant: never,
    saveVariant: never,
    ...overrides,
  };
}
