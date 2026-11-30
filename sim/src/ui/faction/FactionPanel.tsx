// Faction panel (08 s3.2): boxes, Op list with OK or the first violation (T-UI-03), plan building
// on the map by mouse (UC-5), live validation, preview, commit with Enter. The Pass box is the one
// Pass control.
import { Tip } from "../common/Tip.tsx";
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { confirmWarnings } from "../common/confirm.ts";
import { ApiError, type Api, type AnyCommand, type BoardView, type CommandValidation, type DraftChoiceRequest, type DraftHead, type LegalChoices } from "../api.ts";
import { draftFields, draftPart, useDraftChoice, type MapDraftGuide } from "./guidance.ts";
import { words } from "../common/names.ts";
import { FactionMark } from "../common/FactionMark.tsx";
import { previewLine } from "../log/plain.ts";
import { EligibilityTrack } from "./EligibilityTrack.tsx";
import { agitationRows, AgitationColumns, type Spend } from "../propaganda/AgitationSpend.tsx";
import { GuidedValue, type FieldGuide } from "./GuidedValue.tsx";
import { Fields, PlanForm } from "./PlanForm.tsx";
import { dragMode, perLocation, toCommand, type Draft, type PlanEvent, type PlanState, type Side, type Values } from "./plan.ts";

export interface FactionPanelProps {
  readonly head?: DraftHead;
  readonly mapActive?: boolean;
  readonly onMapGuide?: (guide: MapDraftGuide | null) => void;
  readonly refreshHead?: () => void;
  readonly api: Api;
  readonly sessionId: string;
  readonly view: BoardView;
  readonly legal: LegalChoices;
  /** The map-built part of the plan (spaces, values, moves), shared with the board. */
  readonly plan: PlanState;
  readonly dispatch: (event: PlanEvent) => void;
  readonly onCommit: ((command: AnyCommand, head?: DraftHead) => boolean | Promise<boolean>)
    | ((command: AnyCommand, head?: DraftHead) => void);
  readonly onDraft: (command: AnyCommand | null) => void;
}

const OP_BOXES = ["limitedOp", "opOnly", "opSa"];

/** Approved Declare Ceasefire text (docs/prototype/30 s2.1). */
const DECLARE_TEXT = "Declare Ceasefire. From C3, uses the Limited Op box. Ceasefire to Declared and Europe +1. While Declared the PKK may not Attack, Ambush or Strike Collaborators (07 s7.1).";

/**
 * Rule tooltip on an action button. The enabled button is the trigger, so it carries the
 * description for screen readers. A disabled button gets no pointer events, so it sits in a span.
 */
function OpTip({ action, disabled, text, children }: { readonly action: { readonly label: string }; readonly disabled: boolean; readonly text: string; readonly children: ReactElement }) {
  return (
    <Tip heading={action.label} text={text}>
      {disabled ? <span className="tip-target">{children}</span> : children}
    </Tip>
  );
}

export function FactionPanel({ head, mapActive = true, onMapGuide, refreshHead, api, sessionId, view, legal, plan, dispatch, onCommit, onDraft }: FactionPanelProps) {
  const resume = view.status.pending?.resume;
  const faction = legal.faction ?? "";
  const actions = legal.actions ?? [];
  const [box, setBox] = useState<string | null>(resume?.box ?? null);
  const [op, setOp] = useState<string | null>(resume?.op ?? null);
  const [sa, setSa] = useState<string | null>(null);
  const [saTiming, setSaTiming] = useState<"before" | "after">("after");
  const [activityOmitted, setActivityOmitted] = useState(false);
  const [mapInput, setMapInput] = useState<"route" | "location" | null>(null);
  const [replacement, setReplacement] = useState<{ readonly side: Side; readonly location: string } | null>(null);
  const [origin, setOrigin] = useState<string | null>(null);
  const [pendingRoute, setPendingRoute] = useState<{ from: string; to: string; side: Side; draftKey: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const committing = useRef(false);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [subSpaces, setSubSpaces] = useState<readonly string[]>([]);
  const [subValues, setSubValues] = useState<Readonly<Record<string, Values>>>({});
  const [validation, setValidation] = useState<{ key: string; rallyKey: string; result: CommandValidation } | null>(null);
  useEffect(() => {
    if (resume !== undefined) {setBox(resume.box); setOp(resume.op); setSa(null);}
  }, [view.status.pending?.id]);
  const form = actions.find((a) => a.id === op);
  const sub = form?.subAction ?? null;
  const saForm = actions.find((a) => a.id === sa);
  const side = plan.target;
  const mapForm = side === "sa" ? saForm : form;
  const mode = dragMode(mapForm?.fields, mapForm?.id ?? null);
  const needsRoutes = mapForm?.id === "pkk.march" || mapForm?.id === "state.air-mobility";
  const mapGuided = head !== undefined && mapActive && mapForm !== undefined;
  const guidesMoves = mapGuided && mode !== null && replacement?.side !== side && (mapInput === "route" || (mapInput === null && needsRoutes));
  const fixedTiming = saForm?.id === "pkk.strike-collaborators" ? undefined : saForm?.timing;
  const locations = plan.op.locations;
  const activeSubSpaces = subSpaces.filter(s => locations.includes(s));
  useEffect(() => {
    if (activeSubSpaces.length === subSpaces.length) return;
    setSubSpaces(activeSubSpaces);
    setSubValues(previous => Object.fromEntries(Object.entries(previous).filter(([loc]) => activeSubSpaces.includes(loc))));
  }, [locations, subSpaces]);
  const subActions = sub === null ? [] : activeSubSpaces.flatMap(space => {
    const params = perLocation(sub.fields, subValues[space] ?? {}) as Record<string, number>;
    return sub.id === "agitate" && !Object.values(params).some(n => n > 0) ? [] : [{ action: sub.id, space, params }];
  });
  const operationBox = box === "limitedOp" || box === "opOnly" || box === "opSa" ? box : null;
  const guideDraft: DraftChoiceRequest["draft"] | null = operationBox === null ? null : {
    faction,
    box: operationBox,
    ...(op === null ? {} : { operation: op }),
    ...(sa === null ? (activityOmitted ? { activity: null } : {}) : {
      activity: sa, timing: fixedTiming ?? saTiming,
    }),
    op: draftPart(form?.fields ?? [], plan.op),
    sa: draftPart(saForm?.fields ?? [], plan.sa),
    subActions: sub === null ? [] : activeSubSpaces.map(space => ({ space, fields: draftFields(sub.fields, subValues[space] ?? {}) })),
  };
  const request = (step: DraftChoiceRequest["step"], draft = guideDraft): DraftChoiceRequest | null =>
    head === undefined || draft === null || !mapActive || saving ? null : { head, draft, step };
  const noPart = { locations: [], fields: {}, moves: [] };
  const alternatives = guideDraft === null ? null : {
    ...guideDraft, activity: undefined, timing: undefined, op: noPart, sa: noPart, subActions: [],
  };
  const picker = useDraftChoice(api, sessionId, request({ kind: "operation" }, alternatives), refreshHead).reply;
  const activities = useDraftChoice(api, sessionId, box === "opSa" && op !== null
    ? request({ kind: "activity" }) : null, refreshHead).reply;
  const timing = useDraftChoice(api, sessionId, sa !== null ? request({ kind: "timing" }) : null, refreshHead).reply;
  const availableTiming = timing?.values.find(value => value === "before" || value === "after");
  const effectiveTiming = timing?.values.includes(saTiming) === false ? (availableTiming ?? saTiming) : saTiming;
  useEffect(() => { if (effectiveTiming !== saTiming) setSaTiming(effectiveTiming); }, [effectiveTiming, saTiming]);

  const replace = replacement?.side === side ? replacement.location : undefined;
  const routeFrom = origin !== null && mapForm?.id !== "pkk.march" ? origin : undefined;
  const choices = useDraftChoice(api, sessionId, !mapGuided ? null : request(guidesMoves
    ? { kind: "route", side, from: routeFrom } : { kind: "location", side, replace }), refreshHead);
  const optionIds = choices.reply?.values.filter((id): id is string => typeof id === "string") ?? [];
  const routes = guidesMoves ? choices.reply?.routes ?? Object.fromEntries(
    origin === null ? optionIds.map(id => [id, []]) : [[origin, []]],
  ) : null;
  const available = guidesMoves && origin !== null ? routes?.[origin] ?? [] : optionIds;
  const subChoices = useDraftChoice(api, sessionId, sub !== null && locations.length > 0 ? request({ kind: "subSpace" }) : null, refreshHead).reply;

  const routeKey = JSON.stringify([head, guideDraft]);
  const pending = pendingRoute?.draftKey === routeKey ? pendingRoute : null;
  const pendingDraft = guideDraft !== null && pending !== null ? {
    ...guideDraft, [pending.side]: {
      ...guideDraft[pending.side], moves: [...guideDraft[pending.side].moves, { from: pending.from, to: pending.to }],
      ...(mode === "route" && guideDraft[pending.side].locations.length === 0 ? { locations: [pending.to] } : {}),
    },
  } : null;
  const moveSide = pending?.side ?? side;
  const index = (pendingDraft?.[moveSide].moves.length ?? 0) - 1;
  const counts = useDraftChoice(api, sessionId, pendingDraft === null ? null
    : request({ kind: "moveField", side: moveSide, index, field: "count" }, pendingDraft), refreshHead);
  const count = counts.reply?.values.find(n => typeof n === "number");
  const faceDraft = pendingDraft === null || typeof count !== "number" ? null : {
    ...pendingDraft, [moveSide]: { ...pendingDraft[moveSide], moves: pendingDraft[moveSide].moves.map((move, i) => i === index ? { ...move, count } : move) },
  };
  const faces = useDraftChoice(api, sessionId, faceDraft === null ? null
    : request({ kind: "moveField", side: moveSide, index, field: "face" }, faceDraft), refreshHead);
  const face = faces.reply?.values[0];
  useEffect(() => {
    if (typeof count === "number" && (face === null || typeof face === "string") && pending !== null) {
      dispatch({ type: "route", side: pending.side, origin: pending.from, destination: pending.to, count, face });
      setPendingRoute(null);
      setOrigin(null);
    }
  }, [pending, count, face]);

  const drop = (from: string, to: string): void => {
    if (!guidesMoves || pending !== null || (origin !== null && origin !== from) || !routes?.[from]?.includes(to)) return;
    setOrigin(from);
    setPendingRoute({ from, to, side, draftKey: routeKey });
  };
  const mapHandlers = useRef<MapDraftGuide | null>(null);
  mapHandlers.current = head === undefined || !mapGuided ? null : {
    head,
    available,
    origin: guidesMoves ? origin : null,
    routes: origin === null || routes === null ? routes : { [origin]: routes[origin] ?? [] },
    start: from => {
      if (guidesMoves && pending === null && (origin === null || origin === from) && routes?.[from] !== undefined) setOrigin(from);
    },
    drop,
    select: id => {
      if (pending !== null) return;
      if (guidesMoves) {
        if (origin === id) setOrigin(null);
        else if (origin !== null && routes?.[origin]?.includes(id)) drop(origin, id);
        else if (routes?.[id] !== undefined && origin === null) setOrigin(id);
      } else if (replace !== undefined) {
        if (available.includes(id)) {
          dispatch({ type: "replace-location", side, from: replace, to: id });
          setReplacement(null);
        }
      } else if (available.includes(id) || plan[side].locations.includes(id)) {
        dispatch({ type: "click", id, add: true, prune: true });
      }
    },
  };
  const mapKey = JSON.stringify(mapHandlers.current);
  useLayoutEffect(() => {
    const guide = mapHandlers.current;
    onMapGuide?.(guide === null ? null : {
      ...guide,
      select: (id, add) => mapHandlers.current?.select(id, add),
      start: id => mapHandlers.current?.start(id),
      drop: (from, to) => mapHandlers.current?.drop(from, to),
    });
    return () => { onMapGuide?.(null); };
  }, [mapKey, onMapGuide]);
  useEffect(() => {
    setOrigin(null);
    setPendingRoute(null);
    setMapInput(null);
    setReplacement(current => current?.side === side ? current : null);
  }, [op, sa, box, side, mapActive]);

  const draft: Draft | null =
    box === null || op === null
      ? null
      : {
          box, op, plan,
          sa: sa === null ? null : { action: sa, timing: fixedTiming ?? effectiveTiming },
          subActions,
        };
  const command = draft === null ? null : toCommand(faction, draft, actions);
  const key = JSON.stringify([head, command, previewVersion]);
  const rallyKey = JSON.stringify([box, op, plan.op, sa, saTiming, plan.sa]);
  const result = validation?.key === key ? validation.result : null;
  const rallyControls = validation?.rallyKey === rallyKey ? validation.result.rallyAgitation : undefined;
  const fieldGuide: FieldGuide | undefined = head === undefined || guideDraft === null ? undefined : {
    api, sessionId, head, draft: guideDraft, ...(refreshHead === undefined ? {} : { refresh: refreshHead }),
  };
  const rallyDraft = Object.fromEntries(subActions.map(({ space, params }) => [space, {
    shifts: params["shifts"] ?? 0, coercion: params["coercion"] ?? 0, pkkHarm: params["pkkHarm"] ?? 0,
  }]));
  const setRallySpend = (id: string, spend: Spend): void => {
    const values = Object.fromEntries(Object.entries(spend).filter(([, n]) => n > 0).map(([action, n]) => [action, String(n)]));
    setSubValues(previous => ({ ...previous, [id]: values }));
  };

  useEffect(() => {
    onDraft(command);
    setPreviewError(null);
    if (command === null) {
      setValidation(null);
      return;
    }
    let live = true;
    const check = head === undefined ? api.validate(sessionId, command) : api.validate(sessionId, command, head);
    void check.then(r => { if (live) setValidation({ key, rallyKey, result: r }); }).catch((error: unknown) => {
      if (!live) return;
      setValidation(null);
      setPreviewError(error instanceof Error ? error.message : "Could not validate the plan.");
      if (error instanceof ApiError && error.status === 409) refreshHead?.();
    });
    return () => { live = false; };
    // The command is rebuilt each render; `key` is its stable identity, so it is the only dependency.
  }, [key]);

  // Drags on the map add moves only for an action that moves pieces (UC-5).
  useEffect(() => {
    dispatch({ type: "modes", op: dragMode(form?.fields, op), sa: dragMode(saForm?.fields, sa) });
  }, [op, sa]);

  const clear = (): void => {
    setBox(resume?.box ?? null);
    setOp(resume?.op ?? null);
    setSa(null);
    setSaTiming("after");
    setActivityOmitted(false);
    setPendingRoute(null);
    setOrigin(null);
    setMapInput(null);
    setReplacement(null);
    setSubSpaces([]);
    setSubValues({});
    dispatch({ type: "reset" });
  };
  const attempt = (): void => {
    if (command === null || result?.ok !== true || committing.current || pending !== null || !confirmWarnings(result.warnings)) return;
    committing.current = true;
    setSaving(true);
    void Promise.resolve(head === undefined ? onCommit(command) : onCommit(command, head)).then(success => {
      if (success !== false) clear();
      else { setValidation(null); setPreviewVersion(n => n + 1); }
    }).catch((error: unknown) => {
      setPreviewError(error instanceof Error ? error.message : "Could not commit the plan.");
    }).finally(() => { committing.current = false; setSaving(false); });
  };
  const latest = useRef({ attempt, clear });
  latest.current = { attempt, clear };
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const target = event.target instanceof Element ? event.target : null;
      if (target instanceof HTMLElement && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable)) return;
      if (event.key === "Escape" && !committing.current && !document.fullscreenElement) latest.current.clear();
      if (event.key === "Enter" && (target === null || target === document.body)) {
        event.preventDefault();
        latest.current.attempt();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, []);
  const pickBox = (b: string): void => {
    if (b === "pass") void onCommit({ type: "Pass", faction });
    else if (b === "event") document.getElementById("event-panel")?.focus();
    else if (b !== box) {
      clear();
      setBox(b);
    }
  };

  const spaceName = (id: string): string => view.spaces.find((s) => s.id === id)?.name ?? words(id);
  /** "OK in A, B, C and 2 more": names, with a long list cut so the plan stays in view (UC-9). */
  const where = (ids: readonly string[]): string => {
    const names = ids.map(spaceName);
    return names.length <= 4 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${String(names.length - 3)} more`;
  };
  return (
    <section className="panel" aria-label="Faction panel">
      <h3>
        <FactionMark faction={faction} />{words(faction)} <span className="muted">{legal.first === true ? "First Eligible" : "Second Eligible"}</span>
      </h3>
      <p className="hint" aria-live="polite">
        {box === null
          ? "Step 1: pick a box. For the Event, use the card panel below."
          : op === null
            ? "Step 2: pick an Operation."
            : locations.length === 0
              ? "Step 3: build the plan on the map (see below)."
              : result?.ok === true
                ? "Step 4: check the preview, then Commit."
                : "Fix the problems shown below, or change the plan."}
      </p>
      {view.status.pending?.resume !== undefined && <p role="status">{view.status.pending.prompt}</p>}
      <EligibilityTrack legal={legal} view={view} picked={box} onPick={pickBox} />
      {box === "limitedOp" && view.status.ceasefireDeclare && (
        <div className="row" aria-label="Ceasefire">
          <button type="button" title={DECLARE_TEXT} onClick={() => { void onCommit({ type: "DeclareCeasefire", faction }); clear(); }}>Declare Ceasefire</button>
          <span className="muted">{DECLARE_TEXT}</span>
        </div>
      )}
      {box !== null && OP_BOXES.includes(box) && (
        <ul className="operation-list" aria-label="Operations">
          {actions.filter((a) => a.kind === "op").map((a) => {
            const blocked = head !== undefined ? picker?.values.includes(a.id) !== true : !a.ok && box !== "opSa";
            return (
            <li key={a.id}>
              <OpTip action={a} disabled={blocked} text={head !== undefined || a.ok || box !== "opSa" ? a.summary : `${a.summary} No legal standalone plan; a preceding SA may make one.`}>
                <button type="button" disabled={blocked} aria-pressed={op === a.id} onClick={() => {
                  if (a.id !== op) {
                    setSa(null);
                    setActivityOmitted(false);
                    setReplacement(null);
                    dispatch({ type: "reset" });
                    setSubSpaces([]);
                    setSubValues({});
                    setOp(a.id);
                  }
                }}>
                  {a.label}
                </button>
              </OpTip>{" "}
              <span className="muted">{a.cost}</span> {head !== undefined ? (blocked && picker !== null ? <span className="muted">No legal plan</span> : null) : a.ok ? <Tip text={a.locations.map(spaceName).join(", ")}><span tabIndex={0}>OK{a.locations.length === 0 ? "" : ` in ${where(a.locations)}`}</span></Tip> : <span className="bad">{a.reason}</span>}
            </li>
          ); })}
          {head !== undefined && picker !== null && picker.values.length === 0 && <li role="status">
            No legal Operation in this box. Choose a different box or clear the action.
          </li>}
        </ul>
      )}
      {form !== undefined && (
        <>
          {box === "opSa" && (
            <div className="row" role="group" aria-label="SA">
              <span className="stepper-label">SA</span>
              {head !== undefined && <button type="button" aria-pressed={sa === null && activityOmitted}
                disabled={sa === null && activities?.values.includes(null) !== true}
                onClick={() => {
                  setSa(null);
                  setActivityOmitted(true);
                  dispatch({ type: "clear", side: "sa" });
                }}>No Special Activity</button>}
              {actions.filter((a) => a.kind === "sa").map((a) => (
                <Tip key={a.id} heading={a.label} text={a.summary}>
                  <button type="button" aria-pressed={sa === a.id}
                    disabled={head !== undefined && sa !== a.id && activities?.values.includes(a.id) !== true}
                    onClick={() => {
                      setActivityOmitted(sa === a.id);
                      setSa(sa === a.id ? null : a.id);
                      setSaTiming(a.timing ?? "after");
                      dispatch({ type: "clear", side: "sa" });
                    }}>
                    {a.label}
                  </button>
                </Tip>
              ))}
            </div>
          )}
          {saForm !== undefined && fixedTiming === undefined && (
            <div className="row" role="group" aria-label="SA timing">
              <span className="stepper-label">SA timing</span>
              <button type="button" aria-pressed={effectiveTiming === "before"} disabled={head !== undefined && timing?.values.includes("before") !== true} onClick={() => { setSaTiming("before"); }}>
                Before the Op
              </button>
              <button type="button" aria-pressed={effectiveTiming === "after"} disabled={head !== undefined && timing?.values.includes("after") !== true} onClick={() => { setSaTiming("after"); }}>
                After the Op
              </button>
            </div>
          )}
          {mapGuided && mode !== null && !needsRoutes && <div className="row" role="group" aria-label="Map choices">
            <button type="button" aria-pressed={!guidesMoves} onClick={() => {
              setMapInput("location"); setPendingRoute(null); setOrigin(null);
            }}>Choose spaces</button>
            <button type="button" aria-pressed={guidesMoves} onClick={() => {
              setMapInput("route"); setReplacement(null);
            }}>Move pieces</button>
          </div>}
          {mapGuided && <p role="status">
            {choices.error ?? (pending !== null
              ? counts.error ?? faces.error ?? "Checking the move."
              : choices.reply === null ? "Checking legal choices."
                : available.length === 0 ? "No more legal choices. Go back or clear the action."
                  : guidesMoves ? (origin === null ? "Choose a legal origin." : "Choose a legal destination.")
                    : mapForm.id === "pkk.extort" ? "Choose an Extort territory." : "Choose a legal space.")}
          </p>}
          {mapGuided && available.includes("europe") && <button type="button" aria-pressed={plan[side].locations.includes("europe")}
            onClick={() => { mapHandlers.current?.select("europe", false); }}>Europe track</button>}
          {mapGuided && plan[side].locations.includes("europe") && !available.includes("europe")
            && <button type="button" aria-pressed onClick={() => {
              setReplacement(null); dispatch({ type: "click", id: "europe", add: true, prune: true });
            }}>Remove Europe track</button>}
          {mapGuided && (origin !== null || pending !== null || replace !== undefined || side === "sa") && <button type="button" onClick={() => {
            if (origin === null && pending === null && replace === undefined && side === "sa") dispatch({ type: "target", target: "op" });
            setOrigin(null);
            setPendingRoute(null);
            setReplacement(null);
          }}>Back</button>}
          <PlanForm view={view} faction={faction} op={form} sa={saForm} plan={plan} dispatch={dispatch}
            {...(fieldGuide === undefined ? {} : { guidance: fieldGuide, editLocation: (part: Side, location: string) => {
              dispatch({ type: "target", target: part });
              setReplacement({ side: part, location });
              setMapInput("location");
              setOrigin(null);
              setPendingRoute(null);
            } })} />
          {form.subAction !== null && locations.length > 0 && (
            <div className="row" role="group" aria-label="Sub-action">
              <span className="stepper-label">{words(form.subAction.id)} in</span>
              {locations.map((loc) => (
                <button key={loc} type="button" aria-pressed={subSpaces.includes(loc)}
                  disabled={head !== undefined && !subSpaces.includes(loc) && subChoices?.values.includes(loc) !== true} onClick={() => { setSubSpaces(subSpaces.includes(loc) ? subSpaces.filter(s => s !== loc) : (form.subAction?.maxSpaces ?? 1) === 1 ? [loc] : [...subSpaces, loc].slice(-(form.subAction?.maxSpaces ?? 1))); }}>
                  {view.spaces.find((s) => s.id === loc)?.name ?? words(loc)}
                </button>
              ))}
              {sub?.id !== "agitate" && activeSubSpaces.map(space => <Fields key={space} at={view.spaces.find(s => s.id === space)?.name ?? words(space)} fields={sub?.fields ?? []} values={subValues[space] ?? {}} {...(fieldGuide === undefined ? {} : { guide: { input: fieldGuide, side: "sub" as const, location: space } })} onChange={(k, v) => { setSubValues({...subValues, [space]: {...subValues[space], [k]: v}}); }} />)}
            </div>
          )}
          {sub?.id === "agitate" && activeSubSpaces.length > 0 && (
            <div className="agitation-spend">
              {rallyControls === undefined ? (
                fieldGuide === undefined
                  ? <p className="hint">Agitation options appear after Rally placement is valid.</p>
                  : activeSubSpaces.map(space => <div key={space}>
                    <Fields fields={sub.fields} values={subValues[space] ?? {}} at={spaceName(space)}
                      guide={{ input: fieldGuide, side: "sub", location: space }}
                      onChange={(field, value) => { setSubValues(current => ({ ...current, [space]: { ...current[space], [field]: value } })); }} />
                  </div>)
              ) : (
                <AgitationColumns rally rows={agitationRows(view, activeSubSpaces, rallyDraft, rallyControls)} onChange={setRallySpend}
                  {...(fieldGuide === undefined ? {} : { renderCount: (space, field, label, value, change) =>
                    <GuidedValue guide={fieldGuide} numeric label={label} value={value} step={{ kind: "subField", location: space, field }}
                      onChange={next => { if (typeof next === "number") change(next); }} /> })} />
              )}
            </div>
          )}
        </>
      )}
      {previewError !== null && <p role="alert">{previewError}</p>}
      {result !== null && (
        <div aria-label="Validation">
          {result.violations.map((v, i) => (
            <p key={i} className="bad">
              {v.location === null ? "" : `${spaceName(v.location)}: `}
              {v.message} {v.ruleRef === null ? "" : `(${v.ruleRef})`}
            </p>
          ))}
          {result.warnings.map((w, i) => (
            <p key={`w${String(i)}`} className="warn" role="alert">{w.message} {w.ruleRef === null ? "" : `(${w.ruleRef})`}</p>
          ))}
          {result.ok && (
            <ul aria-label="Preview">
              {result.preview.effects.map((e, i) => <li key={i}>{previewLine(e, view)}</li>)}
            </ul>
          )}
        </div>
      )}
      <div className="row">
        <button type="button" className="primary" disabled={command === null || result?.ok !== true || saving || pending !== null} onClick={attempt}>
          Commit (Enter)
        </button>
        <button type="button" disabled={saving} onClick={clear}>
          Clear (Esc)
        </button>
      </div>
    </section>
  );
}
