import type { Db } from "../migrate.ts";

/** Clear recorded log entries across every branch. Commands and snapshots still support replay. */
export function clearSessionLog(db: Db, sessionId: string): number {
  return db.transaction(() => {
    db.prepare(`INSERT INTO cleared_log_tails (action_id, n, state_seq, had_roll)
      SELECT action_id, n, state_seq, had_roll FROM (
        SELECT action_id, n, state_seq, MAX(kind = 'DieRolled') OVER (PARTITION BY action_id) AS had_roll,
          ROW_NUMBER() OVER (PARTITION BY action_id ORDER BY n DESC) AS position
        FROM log_entries WHERE action_id IN (SELECT action_id FROM actions WHERE session_id = ?)
      ) WHERE position = 1
      ON CONFLICT (action_id) DO UPDATE SET n = excluded.n, state_seq = excluded.state_seq,
        had_roll = MAX(cleared_log_tails.had_roll, excluded.had_roll)`).run(sessionId);
    db.prepare(`INSERT INTO cleared_stop_rule_flags (entry_id, action_id, n, data)
      SELECT entry_id, action_id, n, data FROM log_entries WHERE kind = 'StopRuleFlag'
      AND action_id IN (SELECT action_id FROM actions WHERE session_id = ?)`).run(sessionId);
    return db.prepare(`DELETE FROM log_entries WHERE action_id IN
      (SELECT action_id FROM actions WHERE session_id = ?)`).run(sessionId).changes;
  }).immediate();
}

export function deleteSavedSession(db: Db, sessionId: string): "deleted" | "missing" | "referenced" {
  return db.transaction(() => {
    if (db.prepare("SELECT 1 FROM sessions WHERE session_id = ?").get(sessionId) === undefined) return "missing";
    const actionIds = "SELECT action_id FROM actions WHERE session_id = ?";
    const noteIds = "SELECT annotation_id FROM annotations WHERE session_id = ?";
    const reference = db.prepare(`SELECT 1 FROM regression_cases WHERE source_session_id = ?
      OR source_action_id IN (${actionIds}) OR source_annotation_id IN (${noteIds}) LIMIT 1`).get(sessionId, sessionId, sessionId);
    if (reference !== undefined) return "referenced";
    const snapshots = db.prepare(`SELECT state_hash_before AS hash FROM actions WHERE session_id = ? AND state_hash_before IS NOT NULL
      UNION SELECT state_hash_after FROM actions WHERE session_id = ?
      UNION SELECT state_hash FROM annotations WHERE session_id = ? AND state_hash IS NOT NULL`)
      .all(sessionId, sessionId, sessionId) as { hash: string }[];

    db.prepare("DELETE FROM metrics WHERE session_id = ?").run(sessionId);
    db.prepare(`DELETE FROM annotation_revisions WHERE annotation_id IN (${noteIds})`).run(sessionId);
    db.prepare("DELETE FROM annotations WHERE session_id = ?").run(sessionId);
    for (const table of ["bot_decisions", "commands", "log_entries"]) {
      db.prepare(`DELETE FROM ${table} WHERE action_id IN (${actionIds})`).run(sessionId);
    }
    db.prepare("DELETE FROM actions WHERE session_id = ?").run(sessionId);
    db.prepare("DELETE FROM branches WHERE session_id = ?").run(sessionId);
    db.prepare("DELETE FROM sessions WHERE session_id = ?").run(sessionId);

    // Snapshots can be shared by other saves. Remove only snapshots without a remaining reference.
    const orphan = db.prepare(`DELETE FROM states WHERE state_hash = @hash
      AND NOT EXISTS (SELECT 1 FROM actions WHERE state_hash_before = @hash OR state_hash_after = @hash)
      AND NOT EXISTS (SELECT 1 FROM annotations WHERE state_hash = @hash)`);
    for (const { hash } of snapshots) orphan.run({ hash });
    return "deleted";
  }).immediate();
}
