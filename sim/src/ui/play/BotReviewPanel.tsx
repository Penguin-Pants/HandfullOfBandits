import type { BotReviewStep } from "../api.ts";
import { counted, words } from "../common/names.ts";
import { plainLines } from "../log/plain.ts";
import { reviewCues, reviewFaction, reviewName } from "./bot-review.ts";

export function BotReviewPanel({ step, cues, index, total, onNext, onLocate }: {
  readonly step: BotReviewStep;
  readonly cues: ReturnType<typeof reviewCues>;
  readonly index: number;
  readonly total: number;
  readonly onNext: () => void;
  readonly onLocate: (space: string) => void;
}) {
  const name = (id: string): string => step.view.spaces.find(s => s.id === id)?.name ?? words(id);
  const lines = plainLines(cues.entries, step.view, step.faction, true);
  return (
    <section className="panel bot-review" aria-label="Bot review">
      <div className="bot-review-header">
        <h2 aria-live="polite">{reviewFaction(step.view, step.faction)} · {reviewName(step)}{total > 1 && <small> · {index + 1} of {total}</small>}</h2>
        <button type="button" onKeyDown={e => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); }} onClick={e => { if (e.detail <= 1) onNext(); }}>Next</button>
      </div>
      <div key={index} className="bot-review-details" tabIndex={0} aria-label="Action details">
        {cues.locations.length > 0 && <div className="row"><strong>Affected spaces</strong>{cues.locations.map(id =>
          <button key={id} type="button" onClick={() => { onLocate(id); }}>{name(id)}{cues.removed.includes(id) ? " (pieces removed)" : ""}</button>)}</div>}
        {step.participants.length > 0 && <p><strong>Forces involved</strong> {step.participants.map(p => {
          const text = counted(p.count, p.piece);
          return `${p.face === undefined || p.face === "default" ? text : text.replace(/^(\d+) /, `$1 ${words(p.face)} `)} in ${name(p.space)}`;
        }).join(" · ")}</p>}
        {lines.length > 0 && <ul>{lines.map(line => <li key={line.id}>{line.text}</li>)}</ul>}
        {lines.length === 0 && step.notice === undefined && <p>{step.name === "legitimacy" ? "Emergency Rule stayed in place." : "No effects to show for this choice."}</p>}
        {step.notice !== undefined && <p>{step.notice}</p>}
      </div>
    </section>
  );
}
