// History drawer (07 s6; 08 s3): actions with their log entries; notes counted inline; undone
// actions struck through. `H` or the Close button toggles it (Play). "Branch from here" starts a
// branch at that action's state (P4-04); the head and a pending action (open Operation) have none.
import type { BoardView, HistoryItem, RuleLookup } from "../api.ts";
import { LogLines } from "../log/LogLines.tsx";
import { actionTitle } from "../log/plain.ts";
import { BotWhy } from "./BotWhy.tsx";

/** Short action label: the text after the last hyphen ("A2" for "<session>-A2"). The full ID stays in the tooltip. */
export const shortActionId = (id: string): string => id.slice(id.lastIndexOf("-") + 1);

export function HistoryDrawer({ items, view, limit = 10, onOpen, onClose, onBranch, onRule, headActionId }: { readonly items: readonly HistoryItem[]; readonly view: BoardView; readonly limit?: number; readonly onOpen?: (item: HistoryItem) => void; readonly onClose?: () => void; readonly onBranch?: (item: HistoryItem) => void; readonly onRule?: (ref: string) => Promise<RuleLookup>; readonly headActionId?: string }) {
  return (
    <section className="panel" aria-label="History">
      <div className="row overlay-bar" style={{ justifyContent: "space-between" }}>
        <h2>History</h2>
        {onClose !== undefined && (
          <button type="button" onClick={onClose}>
            Close (H)
          </button>
        )}
      </div>
      <ol className="history-list">
        {items.slice(-limit).map((item) => {
          const { action, notes } = item;
          return (
          <li key={action.action_id} style={{ textDecoration: action.status === "undone" ? "line-through" : "none" }}>
            <button type="button" className="history-id" title={action.action_id} aria-label={`Open action ${shortActionId(action.action_id)}`} onClick={() => onOpen?.(item)}>
              {shortActionId(action.action_id)}
            </button>{" "}
            {actionTitle(action, view)}
            {notes > 0 && <span> · {notes} note{notes === 1 ? "" : "s"}</span>}
            {onBranch !== undefined && action.status !== "pending" && action.action_id !== headActionId && (
              <>
                {" "}
                <button type="button" onClick={() => { onBranch(item); }}>
                  Branch from here
                </button>
              </>
            )}
            <div className="muted">
              <LogLines item={item} view={view} playerOnly={false} {...(onRule === undefined ? {} : { onRule })} />
              <BotWhy records={item.bot ?? []} view={view} />
            </div>
          </li>
          );
        })}
      </ol>
    </section>
  );
}
