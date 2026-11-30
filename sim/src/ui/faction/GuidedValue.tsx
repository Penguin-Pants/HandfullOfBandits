import type { Api, DraftChoiceReply, DraftChoiceRequest, DraftHead } from "../api.ts";
import { Stepper } from "../common/Stepper.tsx";
import { words } from "../common/names.ts";
import { useDraftChoice } from "./guidance.ts";

export interface FieldGuide {
  readonly api: Api;
  readonly sessionId: string;
  readonly head: DraftHead;
  readonly draft: DraftChoiceRequest["draft"];
  readonly refresh?: () => void;
}

type Value = DraftChoiceReply["values"][number];

export function GuidedValue({ guide, step, label, value, defaultLabel = "Use default", numeric = false, nameOf, onChange }: {
  readonly guide: FieldGuide;
  readonly step: DraftChoiceRequest["step"];
  readonly label: string;
  readonly value: Value | undefined;
  readonly defaultLabel?: string;
  readonly numeric?: boolean;
  readonly nameOf?: (value: string) => string;
  readonly onChange: (value: Value) => void;
}) {
  const { api, sessionId, head, draft, refresh } = guide;
  const { reply, error } = useDraftChoice(api, sessionId, { head, draft, step }, refresh);
  const allowed = reply?.values ?? [];
  if (error !== null) return <small role="status">{error}</small>;
  if (reply !== null && allowed.length === 0 && value === undefined) return null;
  const name = (item: Value): string => item === null ? defaultLabel : typeof item === "number" ? String(item) : (nameOf?.(item) ?? words(item));
  if (numeric) {
    return <Stepper name={label} label={label} blank={defaultLabel} value={value == null ? "" : String(value)}
      allowed={allowed.flatMap(item => item === null ? [""] : typeof item === "number" ? [String(item)] : [])}
      onChange={next => { onChange(next === "" ? null : Number(next)); }} />;
  }
  const options = value !== undefined && !allowed.includes(value) ? [value, ...allowed] : allowed;
  return <span className="choice" role="group" aria-label={label}>
    <span className="stepper-label">{label}</span>
    {options.map(item => <button key={String(item)} type="button" aria-pressed={item === value}
      disabled={!allowed.includes(item)} onClick={() => { onChange(item); }}>{name(item)}</button>)}
  </span>;
}
