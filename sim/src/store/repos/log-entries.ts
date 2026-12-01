// log_entries (06 s3.6): engine log entries of an action with their rendered text.
import type { JsonObject, LogEntry } from "../../engine/core/types.ts";
import { json } from "../common.ts";
import type { Db } from "../migrate.ts";

/** An engine entry plus its sentence for the history view. */
export interface EntryInput extends LogEntry {
  readonly text: string;
}

export interface LogEntryRow {
  readonly entry_id: string;
  readonly action_id: string;
  readonly n: number;
  readonly kind: string;
  readonly state_seq: number;
  readonly rule_ref: string | null;
  readonly assumption_ref: string | null;
  readonly data: string;
  readonly text: string;
}

/** Insert entries numbered from `first`. Returns their IDs `<actionId>-E<n>` (06 s2). */
export function insertEntries(db: Db, actionId: string, entries: readonly EntryInput[], first = 1): string[] {
  const insert = db.prepare(
    "INSERT INTO log_entries (entry_id, action_id, n, kind, state_seq, rule_ref, assumption_ref, data, text) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  return entries.map((e, i) => {
    const id = `${actionId}-E${String(first + i)}`;
    insert.run(id, actionId, first + i, e.kind, e.stateSeq, e.ruleRef, e.assumptionRef, json(e.data), e.text);
    return id;
  });
}

export function listEntries(db: Db, actionId: string): LogEntryRow[] {
  return db.prepare("SELECT * FROM log_entries WHERE action_id = ? ORDER BY n").all(actionId) as LogEntryRow[];
}

/** Stored entries of an action as engine log entries. */
export function logEntriesOf(db: Db, actionId: string): LogEntry[] {
  return listEntries(db, actionId).map((e) => ({ kind: e.kind, stateSeq: e.state_seq, ruleRef: e.rule_ref, assumptionRef: e.assumption_ref, data: JSON.parse(e.data) as JsonObject }) as LogEntry);
}

/** The last assigned entry position, even after the recorded entries are cleared. */
export function logEntryTail(db: Db, actionId: string): { n: number; state_seq: number } {
  const row = db.prepare(`SELECT n, state_seq FROM log_entries WHERE action_id = @actionId
    UNION ALL SELECT n, state_seq FROM cleared_log_tails WHERE action_id = @actionId
    ORDER BY n DESC LIMIT 1`).get({ actionId }) as { n: number; state_seq: number } | undefined;
  return row ?? { n: 0, state_seq: 0 };
}
