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
  /** Exact current values. The empty string is the rule's default. */
  readonly allowed?: readonly string[];
}

export function Stepper({ label, name = label, value, onChange, min = 0, max, blank, allowed }: StepperProps) {
  const n = value === "" ? null : Number(value);
  const order = (choice: string): number => choice === "" ? -Infinity : Number(choice);
  const prior = allowed?.findLast(choice => order(choice) < order(value));
  const following = allowed?.find(choice => order(choice) > order(value));
  const down = (): void => {
    if (allowed !== undefined) {
      if (prior !== undefined) onChange(prior);
      return;
    }
    if (n === null) return;
    onChange(n <= min ? (blank === undefined ? String(min) : "") : String(n - 1));
  };
  const up = (): void => {
    if (allowed !== undefined) {
      if (following !== undefined) onChange(following);
      return;
    }
    const next = n === null ? (blank === undefined ? min + 1 : min) : n + 1;
    if (max === undefined || next <= max) onChange(String(next));
  };
  return (
    <span className="stepper" role="group" aria-label={name}>
      <span className="stepper-label">{label}</span>
      <button type="button" aria-label={`Less ${name}`} disabled={allowed === undefined ? n === null || (blank === undefined && n <= min) : prior === undefined} onClick={down}>
        −
      </button>
      <output aria-live="polite">{n === null ? (blank ?? String(min)) : n}</output>
      <button type="button" aria-label={`More ${name}`} disabled={allowed === undefined ? max !== undefined && n !== null && n >= max : following === undefined} onClick={up}>
        +
      </button>
    </span>
  );
}
