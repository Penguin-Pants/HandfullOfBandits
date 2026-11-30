// Legal choices are projections of complete ChooseOperation witnesses (05 s3.1, s4.2).
import { canonicalJson } from "../../core/canonical.ts";
import { neighbors } from "../../core/terms.ts";
import type { AnyCommand, GameState, JsonObject, Ruleset } from "../../core/types.ts";
import { sequenceViolations } from "../sequence/ct.ts";
import { operationState } from "./choose-operation.ts";
import { canComplete } from "./draft-completion.ts";
import { fieldDomains, movingPiece, range, subActionDomains, subActionId } from "./draft-domains.ts";
import type { DraftChoices, DraftPart, DraftSide, DraftStep, DraftValue, OperationDraft } from "./draft.ts";
import { FACE, MARKER, TAG } from "./ids.ts";
import { actionHandlers } from "./registry.ts";
import { crossBorderOrigins } from "./sa/cross-border.ts";

function withPart(draft: OperationDraft, side: DraftSide, change: Partial<DraftPart>): OperationDraft {
  return { ...draft, [side]: { ...draft[side], ...change } };
}

function currentAction(draft: OperationDraft, side: DraftSide): string {
  return (side === "op" ? draft.operation : draft.activity) ?? "";
}

const EMPTY: DraftPart = { locations: [], fields: {}, moves: [] };
const NO_CHOICES: DraftChoices = { values: [], reason: "No legal choice can complete this step." };

function locationEdit(draft: OperationDraft, side: DraftSide, value: string, replace?: string): OperationDraft | null {
  const part = draft[side];
  if (part.locations.includes(value) && value !== replace) return null;
  if (replace === undefined) return withPart(draft, side, { locations: [...part.locations, value] });
  if (!part.locations.includes(replace)) return null;
  return withPart(draft, side, {
    locations: part.locations.map(id => id === replace ? value : id),
    fields: Object.fromEntries(Object.entries(part.fields).map(([id, fields]) => [id === replace ? value : id, fields])),
    moves: part.moves.map(move => ({ ...move, to: move.to === replace ? value : move.to })),
  });
}

function forField(draft: OperationDraft, side: DraftSide, location: string, field: string, value: DraftValue): OperationDraft {
  const part = draft[side];
  const before = part.fields[location] ?? {};
  const current = field === "option" && value !== before[field]
    ? Object.fromEntries(Object.entries(before).filter(([key]) => !["troops", "police", "count"].includes(key))) : before;
  return withPart(draft, side, {
    fields: { ...part.fields, [location]: { ...current, [field]: value } },
  });
}

function routeTargets(r: Ruleset, action: string, from: string): string[] {
  if (action === "pkk.march") return neighbors(r, from);
  if (action === "state.sweep") {
    const adjacent = neighbors(r, from);
    return r.spaces.filter(s => s.kind === "domestic" && !s.tags.includes(TAG.noLandLinks) && adjacent.includes(s.id)).map(s => s.id);
  }
  if (action === "state.cross-border") return crossBorderOrigins(r).includes(from) ? ["kdp-zone", "puk-zone"] : [];
  return r.spaces.filter(s => s.kind === "domestic" && (action !== "state.garrison" || !s.tags.includes(TAG.noLandLinks))).map(x => x.id);
}

function forSubField(draft: OperationDraft, space: string, field: string, value: DraftValue): OperationDraft {
  const before = draft.subActions.find(g => g.space === space);
  const next = { space, fields: { ...before?.fields, [field]: value } };
  return { ...draft, subActions: before === undefined ? [...draft.subActions, next] : draft.subActions.map(g => g.space === space ? next : g) };
}

function encoded(draft: DraftPart, action: string): JsonObject {
  const perLocation = Object.fromEntries(draft.locations.map(loc => {
    const fields = Object.fromEntries(Object.entries(draft.fields[loc] ?? {}).filter(([, v]) => v !== null));
    const moves = draft.moves.filter(m => m.to === loc || action === "state.garrison").map(move => ({
      from: move.from, count: move.count ?? 0,
      ...(action === "state.garrison" && move.to !== loc ? { to: move.to } : {}),
      ...(move.face == null ? {} : { face: move.face }),
    }));
    return [loc, { ...fields, ...(moves.length === 0 ? {} : { moves }) }];
  }));
  return { locations: draft.locations, perLocation };
}

function finish(draft: OperationDraft, accept: (c: AnyCommand) => boolean): boolean {
  const { operation, activity, timing } = draft;
  if (operation === undefined || (activity != null && (timing === undefined || draft.sa.locations.length === 0))) return false;
  if ([draft.op, draft.sa].some(part => part.moves.some(m => m.count === undefined))) return false;
  const id = subActionId(operation);
  if (id === null && draft.subActions.length > 0) return false;
  return accept({
    type: "ChooseOperation", faction: draft.faction, box: draft.box,
    plan: {
      op: operation, ...encoded(draft.op, operation),
      sa: activity == null ? null : { action: activity, timing, ...encoded(draft.sa, activity) },
      subActions: draft.subActions.map(sub => ({
        action: id, space: sub.space, params: Object.fromEntries(Object.entries(sub.fields).filter(([, value]) => value !== null)),
      })),
    },
  });
}

export function queryDraftChoices(r: Ruleset, state: GameState, draft: OperationDraft, step: DraftStep,
  validate: (c: AnyCommand) => boolean): DraftChoices {
  const suspended = state.pending?.resume;
  const violation = sequenceViolations(r, operationState(state), draft.faction, draft.box)[0];
  if (violation !== undefined) return { values: [], reason: violation.message };
  if (suspended !== undefined && (suspended.box !== draft.box || draft.faction !== state.pending?.faction)) return NO_CHOICES;

  const ids = r.spaces.map(s => s.id);
  const cache = new Map<string, boolean>();
  const accept = (c: AnyCommand): boolean => {
    const key = canonicalJson(c);
    const known = cache.get(key);
    if (known !== undefined) return known;
    const result = validate(c);
    cache.set(key, result);
    return result;
  };
  const complete = (d: OperationDraft): boolean => canComplete(r, state, d, accept);
  function set<T extends DraftValue>(candidates: readonly T[], change: (c: T) => OperationDraft | null): DraftChoices {
    const values = candidates.filter(value => {
      const candidate = change(value);
      return candidate !== null && complete(candidate);
    });
    return { values, reason: values.length === 0 ? NO_CHOICES.reason : null };
  }

  switch (step.kind) {
    case "operation":
      return set(Object.values(actionHandlers).filter(h => h.kind === "op" && h.faction === draft.faction).map(h => h.id), operation =>
        operation === draft.operation ? draft : { ...draft, operation, op: EMPTY, subActions: [] },
      );
    case "activity":
      return set([null, ...Object.values(actionHandlers).filter(h => h.kind === "sa" && h.faction === draft.faction).map(h => h.id)], value => {
        if (value === draft.activity) return draft;
        return { ...draft, timing: undefined, activity: value, sa: EMPTY };
      });
    case "timing":
      return draft.activity == null ? NO_CHOICES : set(["before", "after"] as const, timing => ({ ...draft, timing }));
    case "location":
      return set(ids, value => locationEdit(draft, step.side, value, step.replace));
    case "field": {
      const action = currentAction(draft, step.side);
      const values = fieldDomains(r, state, action, step.location)[step.field] ?? [];
      return set(values, value => forField(draft, step.side, step.location, step.field, value));
    }
    case "subSpace":
      return set(draft.op.locations.filter(id => !draft.subActions.some(g => g.space === id)), space =>
        ({ ...draft, subActions: [...draft.subActions, { space, fields: {} }] }),
      );
    case "subField": {
      const op = draft.operation ?? "";
      const domain = subActionDomains(r, state, op, step.location)[step.field] ?? [];
      const gainsHarm = step.field === MARKER.pkkHarm && (draft.activity === "pkk.strike-collaborators" || draft.activity === undefined)
        && draft.timing !== "after";
      const values = gainsHarm ? [...domain, domain.length] : domain;
      return set(values, value => forSubField(draft, step.location, step.field, value));
    }
    case "route": {
      const id = currentAction(draft, step.side);
      if (movingPiece(id) === null) return NO_CHOICES;
      const side = step.side;
      const origins = step.from === undefined ? ids : ids.filter(x => x === step.from);
      const allowed = (from: string, to: string): boolean => to !== from && complete(withPart(draft, side, {
        moves: [...draft[side].moves, { from, to, count: step.count, face: step.face }],
        ...(id === "state.garrison" && draft[side].locations.length === 0 ? { locations: [to] } : {}),
      }));
      // March preloads the destination sets for its drag preview. The other movement
      // actions can query an individual row after choosing an origin.
      if (step.from === undefined && id !== "pkk.march") {
        const values = origins.filter(from => routeTargets(r, id, from).some(to => allowed(from, to)));
        return { values, reason: values.length === 0 ? NO_CHOICES.reason : null };
      }
      const routes = Object.fromEntries(origins.flatMap(from => {
        const destinations = routeTargets(r, id, from).filter(to => allowed(from, to));
        return destinations.length === 0 ? [] : [[from, destinations]];
      }));
      const values = step.from === undefined ? Object.keys(routes) : routes[step.from] ?? [];
      return { values, routes, reason: values.length === 0 ? NO_CHOICES.reason : null };
    }
    case "moveField": {
      const move = draft[step.side].moves[step.index];
      const id = currentAction(draft, step.side);
      const piece = movingPiece(id);
      if (move === undefined || piece === null) return NO_CHOICES;
      const values = step.field === "face" ? id === "pkk.march" ? [null, FACE.underground, FACE.active] : [null]
        : range(r.pieces.find(p => p.id === piece)?.count ?? 0, 1);
      return set<DraftValue>(values, value => withPart(draft, step.side, {
        moves: draft[step.side].moves.map((m, index) => index === step.index ? { ...m, [step.field]: value } : m),
      }));
    }
    case "finish":
      return finish(draft, accept) ? { values: [null], reason: null } : NO_CHOICES;
  }
}
