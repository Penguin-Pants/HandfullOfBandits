// Undo last action (06 s6; 11 P2-17). Nothing is deleted: the action becomes `undone`, an `Undo`
// entry joins its log, and the head moves back to the previous committed action of the branch. An
// undo after a die roll or random pick sets `undoneAfterRandom` (06 s6 item 7, DEC-33).
import type { Db } from "../store/migrate.ts";
import { forkOf, getAction, listActions, type ActionRow } from "../store/repos/actions.ts";
import { insertEntries, listEntries, logEntryTail } from "../store/repos/log-entries.ts";

export interface UndoResult {
  readonly undone: string;
  readonly head: string;
  readonly undoneAfterRandom: boolean;
}

/**
 * Undo the head action of `branchId`. On a fork the head goes back at most to the action the branch
 * forked from, so the earlier branch never changes (11 P4-04). Throws RangeError when there is nothing to undo.
 */
export function undoLast(db: Db, sessionId: string, branchId: string): UndoResult {
  return db.transaction((): UndoResult => {
    const live = listActions(db, branchId).filter((a) => a.status !== "undone");
    const target: ActionRow | undefined = live.at(-1);
    const fork = forkOf(db, branchId);
    const previous = live.at(-2) ?? (fork === null ? undefined : (getAction(db, fork) ?? undefined));
    if (target === undefined || previous === undefined || target.kind === "setup") throw new RangeError("Nothing to undo.");
    const entries = listEntries(db, target.action_id);
    const clearedRoll = db.prepare("SELECT had_roll FROM cleared_log_tails WHERE action_id = ?").pluck().get(target.action_id);
    const undoneAfterRandom = clearedRoll === 1 || entries.some((e) => e.kind === "DieRolled");
    const tail = logEntryTail(db, target.action_id);
    db.prepare("UPDATE actions SET status = 'undone' WHERE action_id = ?").run(target.action_id);
    insertEntries(
      db,
      target.action_id,
      [{ kind: "Undo", stateSeq: tail.state_seq, ruleRef: "06 s6", assumptionRef: null, data: { undoneAfterRandom, headAfter: previous.action_id }, text: `Action ${target.action_id} undone.${undoneAfterRandom ? " It used a random result." : ""}` }],
      tail.n + 1,
    );
    db.prepare("UPDATE sessions SET head_action_id = ?, status = CASE WHEN status = 'ended' THEN 'active' ELSE status END, result = NULL WHERE session_id = ?").run(previous.action_id, sessionId);
    return { undone: target.action_id, head: previous.action_id, undoneAfterRandom };
  })();
}
