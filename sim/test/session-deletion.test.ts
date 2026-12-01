import { describe, expect, it } from "vitest";
import { buildApp } from "../src/server/app.ts";
import { SessionService } from "../src/server/service.ts";
import { openStore } from "../src/store/migrate.ts";
import { insertEntries } from "../src/store/repos/log-entries.ts";
import { saveCase } from "../src/store/repos/regression.ts";
import { kurdishDir } from "./kurdish-package.ts";

function fixture() {
  const db = openStore(":memory:");
  const service = new SessionService(db, "");
  const app = buildApp(service);
  const start = () => service.createSession({ dir: kurdishDir, scenarioId: "full-campaign", seed: 7, name: "Test save" });
  return { db, service, app, start };
}

describe("saved game deletion", () => {
  it("clears the log, keeps replay and stop-rule metrics, and still warns on undo after a roll", async () => {
    const { db, service, app, start } = fixture();
    try {
      const { sessionId, head } = start();
      const other = start();
      const next = service.submit(sessionId, { type: "Advance" }, head.actionId, head.stateHash);
      const note = service.annotate(sessionId, { anchor: "session", actionId: null, text: "Keep me", categoryIds: [], focus: { panel: "board", selectedSpace: null, selectedPieces: [], hoveredActionId: null } });
      const url = `/api/sessions/${sessionId}`;
      const firstN = next.entries.length + 1;
      insertEntries(db, next.actionId, [
        { kind: "DieRolled", stateSeq: 1, ruleRef: null, assumptionRef: null, data: { roll: 4 }, text: "Test roll" },
        { kind: "StopRuleFlag", stateSeq: 1, ruleRef: null, assumptionRef: null, data: { rule: 4 }, text: "Test flag" },
      ], firstN);

      expect((await app.inject({ method: "DELETE", url: `${url}/log` })).json<{ removed: number }>().removed).toBeGreaterThan(1);
      expect((await app.inject({ method: "DELETE", url: `${url}/log` })).json()).toEqual({ removed: 0 });
      expect(service.history(sessionId).every(({ entries }) => entries.length === 0)).toBe(true);
      expect(service.history(other.sessionId).some(({ entries }) => entries.length > 0)).toBe(true);
      expect(service.session(sessionId).head.stateHash).toBe(next.head.stateHash);
      expect(service.replayCheck(service.session(sessionId).session, service.session(sessionId).ruleset)).toBeNull();
      expect(service.annotations(sessionId).map((row) => row.annotation_id)).toEqual([note]);
      const exported = (await app.inject({ url: `${url}/export` })).json<{ metrics: { stopRuleFlag?: { rule: number } }[] }>();
      expect(exported.metrics.flatMap((metric) => metric.stopRuleFlag?.rule ?? [])).toContain(4);
      expect(service.undo(sessionId, next.actionId, next.head.stateHash).undoneAfterRandom).toBe(true);
      expect(db.prepare("SELECT n FROM log_entries WHERE action_id = ?").get(next.actionId)).toEqual({ n: firstN + 2 });
    } finally { await app.close(); db.close(); }
  });

  it("keeps a regression source intact and removes unreferenced saves without removing shared snapshots", async () => {
    const { db, service, app, start } = fixture();
    try {
      const source = start();
      const other = start();
      const session = service.session(source.sessionId).session;
      saveCase(db, {
        sourceSessionId: source.sessionId, sourceActionId: source.head.actionId, sourceAnnotationId: null,
        packageHash: session.package_hash, seed: session.seed, scenarioId: session.scenario_id, options: session.options,
        commandRange: { first: null, last: null }, expectations: [], label: "Keep the source",
      });
      const deleteUrl = (id: string): string => `/api/sessions/${id}`;
      expect((await app.inject({ method: "DELETE", url: deleteUrl(source.sessionId) })).statusCode).toBe(409);
      const unique = service.submit(other.sessionId, { type: "Advance" }, other.head.actionId, other.head.stateHash);
      expect(source.head.stateHash).toBe(other.head.stateHash);
      expect((await app.inject({ method: "DELETE", url: deleteUrl(other.sessionId) })).json()).toEqual({ deleted: true });
      expect((await app.inject({ method: "DELETE", url: deleteUrl(other.sessionId) })).json()).toEqual({ deleted: false });
      expect((await app.inject({ url: deleteUrl(other.sessionId) })).statusCode).toBe(404);
      expect(service.session(source.sessionId).head.stateHash).toBe(source.head.stateHash);
      expect(db.prepare("SELECT 1 FROM states WHERE state_hash = ?").get(unique.head.stateHash)).toBeUndefined();
      expect(db.pragma("foreign_key_check")).toEqual([]);
    } finally { await app.close(); db.close(); }
  });
});
