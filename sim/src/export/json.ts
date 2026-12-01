// JSON export `coin-sim-export/1` (07 s8.1; 11 P2-18). Rows come from the store; relationships use
// IDs only and `validateExport` checks that every reference resolves inside the file (T-EXP).
import { lookupRule, ruleIndexOf, ruleSource, type RuleEntry } from "../annotate/rule-index.ts";
import type { AnnotationRow } from "../store/repos/annotations.ts";
import type { Db } from "../store/migrate.ts";
import { lineage, listActions } from "../store/repos/actions.ts";
import { listAnnotations } from "../store/repos/annotations.ts";
import { listCategories } from "../store/repos/categories.ts";
import { listCommands } from "../store/repos/commands.ts";
import { listEntries } from "../store/repos/log-entries.ts";
import { listMetrics } from "../store/repos/metrics.ts";
import { loadPackageContent } from "../store/repos/packages.ts";
import { variantsOf } from "./setup-sheet.ts";
import { getSession } from "../store/repos/sessions.ts";
import { botDecisionsOf } from "../store/repos/bot-decisions.ts";
import { loadState } from "../store/repos/states.ts";

export const EXPORT_SCHEMA = "coin-sim-export/1";

export interface ExportOptions {
  readonly sessionIds: readonly string[];
  readonly withStates: boolean;
  readonly appVersion: string;
  /** Export time, ISO 8601. The caller supplies it so tests are deterministic. */
  readonly exportedAt: string;
}

type Row = Record<string, unknown>;

export interface CoinSimExport {
  readonly exportMeta: { readonly schema: string; readonly appVersion: string; readonly exportedAt: string; readonly filter: { readonly sessionIds: readonly string[]; readonly withStates: boolean } };
  readonly packages: readonly Row[];
  readonly sessions: readonly Row[];
  readonly branches: readonly Row[];
  readonly categories: readonly Row[];
  readonly actions: readonly Row[];
  readonly states: readonly Row[];
  readonly annotations: readonly Row[];
  readonly metrics: readonly Row[];
  readonly index: { readonly annotations: readonly Row[] };
}

const parse = (text: string | null): unknown => (text === null ? null : (JSON.parse(text) as unknown));

function annotationRow(n: AnnotationRow): Row {
  return { ...n, context: parse(n.context), category_ids: parse(n.category_ids), tags: parse(n.tags) };
}

export function exportJson(db: Db, options: ExportOptions): CoinSimExport {
  const sessions: Row[] = [];
  const branches: Row[] = [];
  const actions: Row[] = [];
  const annotations: Row[] = [];
  const metrics: Row[] = [];
  const hashes = new Set<string>();
  const packageHashes = new Set<string>();
  const clearedFlags = db.prepare("SELECT entry_id, data FROM cleared_stop_rule_flags WHERE action_id = ? ORDER BY n");
  const clearedRoll = db.prepare("SELECT had_roll FROM cleared_log_tails WHERE action_id = ?").pluck();
  for (const id of options.sessionIds) {
    const s = getSession(db, id);
    if (s === null) throw new RangeError(`Unknown session "${id}"`);
    packageHashes.add(s.package_hash);
    const notes = listAnnotations(db, id);
    const debrief = notes.find((n) => n.anchor === "debrief")?.annotation_id ?? null;
    sessions.push({ ...s, options: parse(s.options), modules: parse(s.modules), excluded_cards: parse(s.excluded_cards), seats: parse(s.seats), result: parse(s.result), debrief_annotation_id: debrief });
    branches.push(...(db.prepare("SELECT * FROM branches WHERE session_id = ?").all(id) as Row[]));
    const flags: Row[] = [];
    for (const a of db.prepare("SELECT branch_id FROM branches WHERE session_id = ?").all(id) as { branch_id: string }[]) {
      for (const action of listActions(db, a.branch_id)) {
        const entries = listEntries(db, action.action_id).map((e) => ({ ...e, data: parse(e.data) }));
        for (const e of clearedFlags.all(action.action_id) as { entry_id: string; data: string }[]) {
          flags.push({ action_id: action.action_id, entry_id: e.entry_id, ...(parse(e.data) as Row) });
        }
        for (const e of entries.filter((x) => x.kind === "StopRuleFlag")) flags.push({ action_id: action.action_id, entry_id: e.entry_id, ...(e.data as Row) });
        const undo = entries.find((e) => e.kind === "Undo");
        const hadClearedRoll = undo === undefined && action.status === "undone" ? clearedRoll.get(action.action_id) : undefined;
        actions.push({
          ...action,
          commands: listCommands(db, action.action_id).map((c) => ({ ...c, payload: parse(c.payload), validation: parse(c.validation), rng_before: parse(c.rng_before) })),
          entries,
          undoneAfterRandom: undo !== undefined ? ((undo.data as Row)["undoneAfterRandom"] ?? false)
            : hadClearedRoll === undefined ? null : hadClearedRoll === 1,
          botDecisions: botDecisionsOf(db, action.action_id),
        });
        if (action.state_hash_before !== null) hashes.add(action.state_hash_before);
        hashes.add(action.state_hash_after);
      }
    }
    for (const n of notes) {
      annotations.push(annotationRow(n));
      if (n.state_hash !== null) hashes.add(n.state_hash);
    }
    metrics.push(...listMetrics(db, id).map((m) => ({ ...m, data: parse(m.data) })), ...flags.map((f) => ({ session_id: id, stopRuleFlag: f })));
  }
  // Research source of each rule ref the package's sessions logged (07 s8.1 `packages`), from its rules.yaml.
  const ruleIndexOfPackage = (hash: string, content: Record<string, unknown> | null): Row => {
    const index = ruleIndexOf((content?.["rules.yaml"] ?? undefined) as readonly RuleEntry[] | undefined);
    const owned = new Set(sessions.filter((s) => s["package_hash"] === hash).map((s) => s["session_id"]));
    const refs = actions.filter((a) => owned.has(a["session_id"])).flatMap((a) => (a["entries"] as Row[]).map((e) => e["rule_ref"]));
    const out: Row = {};
    for (const ref of [...new Set(refs)].sort()) {
      const source = typeof ref === "string" ? ruleSource(lookupRule(index, ref)) : undefined;
      if (typeof ref === "string" && source !== undefined) out[ref] = source;
    }
    return out;
  };
  const packages = [...packageHashes].sort().map((hash) => {
    const content = parse(loadPackageContent(db, hash)) as Record<string, unknown> | null;
    const manifest = content?.["manifest.yaml"] ?? null;
    // Setup variant of each scenario, with the change text of its setup sheet (audit Plan 4 V4).
    return { package_hash: hash, manifest, parameters: content?.["parameters.yaml"] ?? null, assumptions: content?.["assumptions.yaml"] ?? [], ruleIndex: ruleIndexOfPackage(hash, content), variants: content === null ? [] : variantsOf(content) };
  });
  const states = [...hashes].sort().map((hash) => {
    const s = loadState(db, hash);
    return { state_hash: hash, derived: parse(s?.derived ?? null), ...(options.withStates ? { content: parse(s?.content ?? null) } : {}) };
  });
  const used = new Set(annotations.flatMap((a) => a["category_ids"] as string[]));
  const categories: Row[] = listCategories(db).filter((c) => used.has(c.category_id)).map((c) => ({ ...c }));
  const index = annotations.map((a) => {
    const session = sessions.find((s) => s["session_id"] === a["session_id"]);
    const action = actions.find((x) => x["action_id"] === a["action_id"]);
    return { annotation_id: a["annotation_id"], action_id: a["action_id"], state_hash: a["state_hash"], package_hash: session?.["package_hash"] ?? null, rule_refs: action === undefined ? [] : [...new Set((action["entries"] as Row[]).map((e) => e["rule_ref"]).filter((r) => r !== null))] };
  });
  return {
    exportMeta: { schema: EXPORT_SCHEMA, appVersion: options.appVersion, exportedAt: options.exportedAt, filter: { sessionIds: options.sessionIds, withStates: options.withStates } },
    packages, sessions, branches, categories, actions, states, annotations, metrics, index: { annotations: index },
  };
}

/** T-EXP: every ID reference resolves inside the file. Returns the broken references. */
export function validateExport(e: CoinSimExport): string[] {
  const ids = (rows: readonly Row[], key: string): Set<unknown> => new Set(rows.map((r) => r[key]));
  const packages = ids(e.packages, "package_hash");
  const sessions = ids(e.sessions, "session_id");
  const branches = ids(e.branches, "branch_id");
  const actions = ids(e.actions, "action_id");
  const states = ids(e.states, "state_hash");
  const notes = ids(e.annotations, "annotation_id");
  const categories = ids(e.categories, "category_id");
  const broken: string[] = [];
  const need = (set: Set<unknown>, value: unknown, where: string): void => {
    if (value !== null && value !== undefined && !set.has(value)) broken.push(`${where}: ${JSON.stringify(value)}`);
  };
  for (const s of e.sessions) {
    need(packages, s["package_hash"], "session.package_hash");
    need(branches, s["current_branch_id"], "session.current_branch_id");
    need(actions, s["head_action_id"], "session.head_action_id");
    need(notes, s["debrief_annotation_id"], "session.debrief_annotation_id");
  }
  for (const b of e.branches) {
    need(sessions, b["session_id"], "branch.session_id");
    need(actions, b["forked_from_action_id"], "branch.forked_from_action_id");
  }
  for (const a of e.actions) {
    need(sessions, a["session_id"], "action.session_id");
    need(branches, a["branch_id"], "action.branch_id");
    need(states, a["state_hash_before"], "action.state_hash_before");
    need(states, a["state_hash_after"], "action.state_hash_after");
  }
  for (const n of e.annotations) {
    need(sessions, n["session_id"], "annotation.session_id");
    need(branches, n["branch_id"], "annotation.branch_id");
    need(actions, n["action_id"], "annotation.action_id");
    need(states, n["state_hash"], "annotation.state_hash");
    for (const c of n["category_ids"] as unknown[]) need(categories, c, "annotation.category_ids");
  }
  for (const m of e.metrics) {
    need(sessions, m["session_id"], "metrics.session_id");
    need(actions, m["action_id"] ?? (m["stopRuleFlag"] as Row | undefined)?.["action_id"], "metrics.action_id");
  }
  for (const i of e.index.annotations) {
    need(notes, i["annotation_id"], "index.annotation_id");
    need(actions, i["action_id"], "index.action_id");
    need(states, i["state_hash"], "index.state_hash");
    need(packages, i["package_hash"], "index.package_hash");
  }
  return broken;
}

/** Object value or an empty object, for reading export rows. */
export const obj = (value: unknown): Row => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Row) : {});
/** Array value or an empty array. */
export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** Path finder over exported rows: setup to an action, across branches (lineage, 11 P4-04). */
export function pathsOf(data: CoinSimExport): (actionId: string) => Row[] {
  const steps = data.actions.map((a) => ({
    row: a, action_id: String(a["action_id"]), branch_id: String(a["branch_id"]), branch_seq: Number(a["branch_seq"]),
    state_hash_before: typeof a["state_hash_before"] === "string" ? a["state_hash_before"] : null, state_hash_after: String(a["state_hash_after"]),
  }));
  const branches = data.branches.map((b) => ({ branch_id: String(b["branch_id"]), forked_from_action_id: typeof b["forked_from_action_id"] === "string" ? b["forked_from_action_id"] : null }));
  const path = lineage(steps, branches);
  return (actionId) => path(actionId).map((s) => s.row);
}

/** Op, SA and Event side of an exported action, from its first command (05 s3.1). */
export function actionPlan(action: Row): { op: string | null; sa: string | null; side: string | null; type: string | null } {
  const command = obj(obj(list(action["commands"])[0])["payload"]);
  const plan = obj(command["plan"]);
  const text = (v: unknown): string | null => (typeof v === "string" ? v : null);
  return { op: text(plan["op"]), sa: text(obj(plan["sa"])["action"]), side: command["type"] === "ChooseEvent" ? text(command["side"]) : null, type: text(command["type"]) };
}
