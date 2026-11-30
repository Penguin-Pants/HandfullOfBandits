import { useState, type ReactNode } from "react";
import type { BoardView, CommandValidation } from "../api.ts";
import { Stepper } from "../common/Stepper.tsx";

const ACTIONS = [
  { key: "shifts", heading: "Shift", label: "Opposition shifts" },
  { key: "coercion", heading: "Coercion", label: "Coercion removals" },
  { key: "pkkHarm", heading: "PKK Harm", label: "PKK Harm removals" },
] as const;

type Action = (typeof ACTIONS)[number]["key"];
export type Spend = Record<Action, number>;
const NONE: Spend = { shifts: 0, coercion: 0, pkkHarm: 0 };

export function agitationRows(view: BoardView, selected: readonly string[], draft: Readonly<Record<string, Spend>>, rally?: CommandValidation["rallyAgitation"]) {
  return selected.flatMap(id => {
    const space = view.spaces.find(candidate => candidate.id === id);
    const controls = rally === undefined ? space?.agitation : rally[id];
    if (space === undefined || controls === undefined) return [];
    const { eligible, limits, costs } = controls;
    const planned = draft[id] ?? NONE;
    const coercion = Math.min(planned.coercion, limits.coercion);
    const pkkHarm = Math.min(planned.pkkHarm, limits.pkkHarm);
    const blockers = [
      ...(coercion < limits.coercion ? ["Coercion"] : []),
      ...(pkkHarm < limits.pkkHarm ? ["PKK Harm"] : []),
    ];
    const shifts = blockers.length === 0 ? Math.min(planned.shifts, limits.shifts) : 0;
    const spend = rally !== undefined ? planned : eligible ? { shifts, coercion, pkkHarm } : NONE;
    return [{ space, eligible, limits, costs, blockers, spend }];
  });
}

export function AgitationColumns({ rows, rally = false, onChange, renderCount }: {
  readonly rows: ReturnType<typeof agitationRows>;
  readonly rally?: boolean;
  readonly onChange: (id: string, spend: Spend) => void;
  readonly renderCount?: (space: string, key: Action, name: string, value: number, change: (value: number) => void) => ReactNode;
}) {
  return (
    <>
      <table aria-label="Agitation actions by space">
        <thead><tr><th scope="col">Space</th>{ACTIONS.map(({ key, heading }) => <th key={key} scope="col">{heading}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ space, eligible, limits, costs, blockers, spend }) => (
            <tr key={space.id}>
              <th scope="row">
                {space.name}
                {eligible && !rally && <small>{space.control === "pkk" ? "PKK Control" : "PKK Base"}</small>}
              </th>
              {!eligible && renderCount === undefined ? <td colSpan={3}>{rally ? "Cannot Agitate after Rally placement." : "Needs a PKK Base or PKK Control."}
                {rally && ACTIONS.some(({ key }) => spend[key] > 0) && <button type="button" onClick={() => { onChange(space.id, NONE); }}>Clear Agitation</button>}
              </td> : ACTIONS.map(({ key, label }) => (
                <td key={key}>
                  {renderCount !== undefined ? renderCount(space.id, key, label + " in " + space.name, spend[key], value => {
                    onChange(space.id, { ...spend, [key]: value });
                  }) : limits[key] === 0 && spend[key] === 0 ? <small>{key === "shifts" ? (space.level === null ? "No scale" : "At limit") : "None"}</small> : (
                    <>
                      <Stepper label={label} name={`${label} in ${space.name}`} value={String(spend[key])}
                        max={key === "shifts" && blockers.length > 0 ? 0 : limits[key]}
                        onChange={value => {
                          const count = Number(value);
                          const next = { ...spend, [key]: count };
                          if (key !== "shifts" && count < limits[key]) next.shifts = 0;
                          onChange(space.id, next);
                        }} />
                      {key !== "shifts" && <small>{limits[key]} {limits[key] === 1 ? "marker" : "markers"}</small>}
                      <small>{key === "shifts" && blockers.length > 0 ? "Blocked" : `${String(costs[key])} R each`}</small>
                    </>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.filter(row => row.eligible && row.limits.shifts > 0 && row.blockers.length > 0).map(({ space, blockers }) =>
        <p className="hint" key={space.id}>{space.name}: remove {blockers.join(" and ")} before shifting.</p>
      )}
    </>
  );
}

export function AgitationSpend({ view, selected, onSpend }: {
  readonly view: BoardView;
  readonly selected: readonly string[];
  readonly onSpend: (spaces: Readonly<Record<string, Spend>>) => void;
}) {
  const [draft, setDraft] = useState<Record<string, Spend>>({});
  const [preview, setPreview] = useState<string | null>(null);
  const rows = agitationRows(view, selected, draft);
  const orders = rows.filter(({ spend }) => ACTIONS.some(({ key }) => spend[key] > 0));
  const total = orders.reduce((sum, { spend, costs }) => sum + ACTIONS.reduce((cost, { key }) => cost + spend[key] * costs[key], 0), 0);
  const resources = Number(view.status.tracks.find(track => track.id === "resources.pkk")?.value ?? 0);
  const canSpend = orders.length > 0 && total <= resources;
  const spaces = Object.fromEntries(orders.map(({ space, spend }) => [space.id, spend]));
  const plan = JSON.stringify([spaces, total]);
  const reviewing = canSpend && preview === plan;

  if (rows.length === 0) return <p>Select spaces on the map.</p>;

  return (
    <div className="agitation-spend">
      <AgitationColumns rows={rows} onChange={(id, next) => {
        setDraft(previous => ({ ...previous, [id]: next }));
        setPreview(null);
      }} />
      {reviewing && (
        <ul aria-label="Spend preview">
          {orders.map(({ space, spend }) => (
            <li key={space.id}>{space.name}: {ACTIONS.filter(({ key }) => spend[key] > 0).map(({ key, label }) => `${label} × ${String(spend[key])}`).join(", ")}</li>
          ))}
        </ul>
      )}
      <div className="agitation-total">
        <div aria-live="polite">
          <strong>{total} {total === 1 ? "Resource" : "Resources"} selected</strong>
          <small>{total > resources ? `Over budget by ${String(total - resources)}` : `${String(resources - total)} left after spending`}</small>
        </div>
        {reviewing ? <button type="button" onClick={() => { onSpend(spaces); }}>Confirm spend</button>
          : <button type="button" disabled={!canSpend} onClick={() => { setPreview(plan); }}>Preview spend</button>}
      </div>
    </div>
  );
}
