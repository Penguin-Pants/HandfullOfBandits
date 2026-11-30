// Faction panel (08 s3.2): boxes, Op list with OK or the first violation (T-UI-03), plan building
// on the map by mouse (UC-5), live validation, preview, commit with Enter. The Pass box is the one
// Pass control.
import { Tip } from "../common/Tip.tsx";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { confirmWarnings } from "../common/confirm.ts";
import { ApiError, type Api, type AnyCommand, type BoardView, type CommandValidation, type DraftChoiceRequest, type DraftHead, type LegalChoices } from "../api.ts";
import { draftFields, draftPart, useDraftChoice, type MapDraftGuide } from "./guidance.ts";
import { words } from "../common/names.ts";
import { FactionMark } from "../common/FactionMark.tsx";
import { previewLine } from "../log/plain.ts";
import { EligibilityTrack } from "./EligibilityTrack.tsx";
import { agitationRows, AgitationColumns, type Spend } from "../propaganda/AgitationSpend.tsx";
import { Fields, PlanForm } from "./PlanForm.tsx";
import { dragMode, perLocation, toCommand, type Draft, type PlanEvent, type PlanState, type Values } from "./plan.ts";

export interface FactionPanelProps {
  readonly head?: DraftHead;
  readonly mapActive?: boolean;
  readonly onMapGuide?: (guide: MapDraftGuide | null) => void;
  readonly refreshHead?: () => void;
  readonly onTargets?: (ids: readonly string[] | null) => void;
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

export function FactionPanel({ head, mapActive = true, onMapGuide, refreshHead, onTargets, api, sessionId, view, legal, plan, dispatch, onCommit, onDraft }: FactionPanelProps) {
  const resume = view.status.pending?.resume;
  const faction = legal.faction ?? "";
  const actions = legal.actions ?? [];
  const [box, setBox] = useState<string | null>(resume?.box ?? null);
  const [op, setOp] = useState<string | null>(resume?.op ?? null);
  const [sa, setSa] = useState<string | null>(null);
  const [saTiming, setSaTiming] = useState<"before" | "after">("after");
  const [activityOmitted, setActivityOmitted] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);
  const [pendingRoute, setPendingRoute] = useState<{ from: string; to: string; draftKey: string } | null>(null);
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
  const guidesMarch = head !== undefined && form?.id === "pkk.march" && plan.target === "op";
  const guidesExtort = head !== undefined && saForm?.id === "pkk.extort" && plan.target === "sa";
  const mapGuided = mapActive && (guidesMarch || guidesExtort);
  const targetIds = mapGuided ? undefined : plan.target === "sa" ? saForm?.locations : form?.locations;
  useEffect(() => { onTargets?.(targetIds ?? null); return () => {onTargets?.(null);}; }, [targetIds, onTargets]);
  const locations = plan.op.locations;
  const activeSubSpaces = subSpaces.filter(s => locations.includes(s));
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
      activity: sa, timing: saForm?.timing ?? saTiming,
    }),
    op: draftPart(form?.fields ?? [], plan.op),
    sa: draftPart(saForm?.fields ?? [], plan.sa),
    subActions: sub === null ? [] : activeSubSpaces.map(space => ({ space, fields: draftFields(sub.fields, subValues[space] ?? {}) })),
  };
  const request = (step: DraftChoiceRequest["step"], draft = guideDraft): DraftChoiceRequest | null =>
    head === undefined || draft === null || !mapActive || saving ? null : { head, draft, step };
  const picker = useDraftChoice(api, sessionId, faction === "pkk" ? request({ kind: "operation" }) : null, refreshHead).reply;
  const activities = useDraftChoice(api, sessionId, faction === "pkk" && box === "opSa" && op !== null
    ? request({ kind: "activity" }) : null, refreshHead).reply;
  const timing = useDraftChoice(api, sessionId, sa === "pkk.extort" ? request({ kind: "timing" }) : null, refreshHead).reply;
  const effectiveTiming = sa === "pkk.extort" && timing !== null && !timing.values.includes(saTiming)
    ? (timing.values[0] === "before" ? "before" : saTiming) : saTiming;
  useEffect(() => { if (effectiveTiming !== saTiming) setSaTiming(effectiveTiming); }, [effectiveTiming, saTiming]);

  const choices = useDraftChoice(api, sessionId, !mapGuided ? null : request(guidesMarch
    ? { kind: "route", side: "op" } : { kind: "location", side: "sa" }), refreshHead);
  const routes = guidesMarch ? choices.reply?.routes ?? {} : null;
  const available = guidesMarch && origin !== null ? routes?.[origin] ?? [] : choices.reply?.values.filter((id): id is string => typeof id === "string") ?? [];
  const routeKey = JSON.stringify([head, guideDraft]);
  const pending = pendingRoute?.draftKey === routeKey ? pendingRoute : null;
  const pendingDraft = guideDraft !== null && pending !== null ? {
    ...guideDraft, op: { ...guideDraft.op, moves: [...guideDraft.op.moves, { from: pending.from, to: pending.to }] },
  } : null;
  const index = (pendingDraft?.op.moves.length ?? 0) - 1;
  const counts = useDraftChoice(api, sessionId, pendingDraft === null ? null
    : request({ kind: "moveField", side: "op", index, field: "count" }, pendingDraft), refreshHead);
  const count = counts.reply?.values.find(n => typeof n === "number");
  const faceDraft = pendingDraft === null || typeof count !== "number" ? null : {
    ...pendingDraft, op: { ...pendingDraft.op, moves: pendingDraft.op.moves.map((move, i) => i === index ? { ...move, count } : move) },
  };
  const faces = useDraftChoice(api, sessionId, faceDraft === null ? null
    : request({ kind: "moveField", side: "op", index, field: "face" }, faceDraft), refreshHead);
  const face = faces.reply?.values[0];
  useEffect(() => {
    if (typeof count === "number" && (face === null || typeof face === "string") && pending !== null) {
      dispatch({ type: "route", side: "op", origin: pending.from, destination: pending.to, count, face });
      setPendingRoute(null);
      setOrigin(null);
    }
  }, [pending, count, face]);

  const drop = (from: string, to: string): void => {
    if (!mapGuided || pending !== null || (origin !== null && origin !== from) || !routes?.[from]?.includes(to)) return;
    setOrigin(from);
    setPendingRoute({ from, to, draftKey: routeKey });
  };
  const mapHandlers = useRef<MapDraftGuide | null>(null);
  mapHandlers.current = head === undefined || !mapGuided ? null : {
    head,
    available,
    origin: guidesMarch ? origin : null,
    routes: origin === null || routes === null ? routes : { [origin]: routes[origin] ?? [] },
    start: from => {
      if (guidesMarch && pending === null && (origin === null || origin === from) && routes?.[from] !== undefined) setOrigin(from);
    },
    drop,
    select: id => {
      if (pending !== null) return;
      if (guidesMarch) {
        if (origin === id) setOrigin(null);
        else if (origin !== null && routes?.[origin]?.includes(id)) drop(origin, id);
        else if (routes?.[id] !== undefined && origin === null) setOrigin(id);
      } else if (guidesExtort && (available.includes(id) || plan.sa.locations.includes(id))) {
        dispatch({ type: "click", id, add: true });
      }
    },
  };
  const mapKey = JSON.stringify(mapHandlers.current);
  useEffect(() => {
    const guide = mapHandlers.current;
    onMapGuide?.(guide === null ? null : {
      ...guide,
      select: (id, add) => mapHandlers.current?.select(id, add),
      start: id => mapHandlers.current?.start(id),
      drop: (from, to) => mapHandlers.current?.drop(from, to),
    });
    return () => { onMapGuide?.(null); };
  }, [mapKey, onMapGuide]);
  useEffect(() => { setOrigin(null); setPendingRoute(null); }, [op, sa, box, plan.target, mapActive]);

  const draft: Draft | null =
    box === null || op === null
      ? null
      : {
          box, op, plan,
          sa: sa === null ? null : { action: sa, timing: saForm?.timing ?? effectiveTiming },
          subActions,
        };
  const command = draft === null ? null : toCommand(faction, draft, actions);
  const key = JSON.stringify([head, command, previewVersion]);
  const rallyKey = JSON.stringify([box, op, plan.op, sa, saTiming, plan.sa]);
  const result = validation?.key === key ? validation.result : null;
  const rallyControls = validation?.rallyKey === rallyKey ? validation.result.rallyAgitation : undefined;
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
            const blocked = a.id === "pkk.march" && head !== undefined ? picker?.values.includes(a.id) !== true : !a.ok && box !== "opSa";
            return (
            <li key={a.id}>
              <OpTip action={a} disabled={blocked} text={a.ok || box !== "opSa" ? a.summary : `${a.summary} No legal standalone plan; a preceding SA may make one.`}>
                <button type="button" disabled={blocked} aria-pressed={op === a.id} onClick={() => {
                  if (a.id !== op) {
                    setSa(null);
                    setActivityOmitted(false);
                    dispatch({ type: "reset" });
                    setSubSpaces([]);
                    setSubValues({});
                    setOp(a.id);
                  }
                }}>
                  {a.label}
                </button>
              </OpTip>{" "}
              <span className="muted">{a.cost}</span> {a.ok ? <Tip text={a.locations.map(spaceName).join(", ")}><span tabIndex={0}>OK{a.locations.length === 0 ? "" : ` in ${where(a.locations)}`}</span></Tip> : <span className="bad">{a.reason}</span>}
            </li>
          ); })}
        </ul>
      )}
      {form !== undefined && (
        <>
          {box === "opSa" && (
            <div className="row" role="group" aria-label="SA">
              <span className="stepper-label">SA</span>
              {actions.filter((a) => a.kind === "sa").map((a) => (
                <Tip key={a.id} heading={a.label} text={a.summary}>
                  <button type="button" aria-pressed={sa === a.id}
                    disabled={a.id === "pkk.extort" && head !== undefined && activities?.values.includes(sa === a.id ? null : a.id) !== true}
                    onClick={() => {
                      setActivityOmitted(sa === a.id);
                      setSa(sa === a.id ? null : a.id);
                      setSaTiming("after");
                      dispatch({ type: "clear", side: "sa" });
                    }}>
                    {a.label}
                  </button>
                </Tip>
              ))}
            </div>
          )}
          {saForm !== undefined && saForm.timing === undefined && (
            <div className="row" role="group" aria-label="SA timing">
              <span className="stepper-label">SA timing</span>
              <button type="button" aria-pressed={effectiveTiming === "before"} disabled={sa === "pkk.extort" && head !== undefined && timing?.values.includes("before") !== true} onClick={() => { setSaTiming("before"); }}>
                Before the Op
              </button>
              <button type="button" aria-pressed={effectiveTiming === "after"} disabled={sa === "pkk.extort" && head !== undefined && timing?.values.includes("after") !== true} onClick={() => { setSaTiming("after"); }}>
                After the Op
              </button>
            </div>
          )}
          {mapGuided && <p role="status">
            {choices.error ?? (pending !== null
              ? counts.error ?? faces.error ?? "Checking the move."
              : choices.reply === null ? "Checking legal choices."
                : available.length === 0 ? "No more legal choices. Go back or clear the action."
                  : guidesMarch ? (origin === null ? "Choose a legal origin." : "Choose a legal destination.") : "Choose an Extort territory.")}
          </p>}
          {mapGuided && (origin !== null || pending !== null || guidesExtort) && <button type="button" onClick={() => {
            if (guidesExtort) dispatch({ type: "target", target: "op" });
            setOrigin(null);
            setPendingRoute(null);
          }}>Back</button>}
          <PlanForm view={view} faction={faction} op={form} sa={saForm} plan={plan} dispatch={dispatch} {...(head !== undefined && guideDraft !== null && form.id === "pkk.march" ? { guidance: { api, sessionId, head, draft: guideDraft } } : {})} />
          {form.subAction !== null && locations.length > 0 && (
            <div className="row" role="group" aria-label="Sub-action">
              <span className="stepper-label">{words(form.subAction.id)} in</span>
              {locations.map((loc) => (
                <button key={loc} type="button" aria-pressed={subSpaces.includes(loc)} onClick={() => { setSubSpaces(subSpaces.includes(loc) ? subSpaces.filter(s => s !== loc) : (form.subAction?.maxSpaces ?? 1) === 1 ? [loc] : [...subSpaces, loc].slice(-(form.subAction?.maxSpaces ?? 1))); }}>
                  {view.spaces.find((s) => s.id === loc)?.name ?? words(loc)}
                </button>
              ))}
              {sub?.id !== "agitate" && activeSubSpaces.map(space => <Fields key={space} at={view.spaces.find(s => s.id === space)?.name ?? words(space)} fields={sub?.fields ?? []} values={subValues[space] ?? {}} onChange={(k, v) => { setSubValues({...subValues, [space]: {...subValues[space], [k]: v}}); }} />)}
            </div>
          )}
          {sub?.id === "agitate" && activeSubSpaces.length > 0 && (
            <div className="agitation-spend">
              {rallyControls === undefined ? (
                <p className="hint">Agitation options appear after Rally placement is valid.</p>
              ) : (
                <AgitationColumns rally rows={agitationRows(view, activeSubSpaces, rallyDraft, rallyControls)} onChange={setRallySpend} />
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
