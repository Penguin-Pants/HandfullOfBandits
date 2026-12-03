// Count picker with - and + buttons (UC-5): no typed numbers. "" is the unset value; with `blank`
// it shows that word (such as "max") and - from the minimum returns to it.
export interface StepperProps {
  readonly label: string;
  /** Full accessible name when the label repeats (one stepper per space); default: the label. */
  readonly name?: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly min?: number;
  readonly max?: number;
  /** Word for the unset value; absent: unset shows the minimum. */
  readonly blank?: string;
  /**
   * The unset value is `max` (plan 48 Phase 3 step 4): at blank, + is off and - selects max - 1.
   * With no `max` (no server limit, such as a free Event Rally), the stepper works as without this
   * flag, so the count stays editable (PR 191 review).
   */
  readonly blankIsMax?: boolean;
}

export function Stepper({ label, name = label, value, onChange, min = 0, max, blank, blankIsMax = false }: StepperProps) {
  const n = value === "" ? null : Number(value);
  const atMax = blankIsMax && max !== undefined && n === null;
  const belowMax = atMax && max > min;
  const down = (): void => {
    if (belowMax) onChange(String(max - 1));
    if (n === null) return;
    onChange(n <= min ? (blank === undefined ? String(min) : "") : String(n - 1));
  };
  const up = (): void => {
    if (atMax) return;
    const next = n === null ? (blank === undefined ? min + 1 : min) : n + 1;
    if (max === undefined || next <= max) onChange(String(next));
  };
  return (
    <span className="stepper" role="group" aria-label={name}>
      <span className="stepper-label">{label}</span>
      <button type="button" aria-label={`Less ${name}`} disabled={n === null ? !belowMax : blank === undefined && n <= min} onClick={down}>
        −
      </button>
      <output aria-live="polite">{n === null ? (blank ?? String(min)) : n}</output>
      <button type="button" aria-label={`More ${name}`} disabled={atMax || (max !== undefined && n !== null && n >= max)} onClick={up}>
        +
      </button>
    </span>
  );
}
