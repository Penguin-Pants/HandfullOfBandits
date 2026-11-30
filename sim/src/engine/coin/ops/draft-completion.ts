// Complete partial faction plans against the board each part meets (05 s3.1; 06 s1; DEC-16).
import { createExec, PreviewStop, type Exec } from "../../core/exec.ts";
import type { AnyCommand, GameState, JsonObject, Ruleset, SubAction } from "../../core/types.ts";
import { applyRestraint, restraintEffect } from "../ceasefire.ts";
import { neighbors } from "../../core/terms.ts";
import { param } from "../../core/params.ts";
import { SWITCH } from "../switches.ts";
import { BOX, sequenceViolations } from "../sequence/ct.ts";
import type { ActionHandler, ActionOptions, ActionPart } from "./action.ts";
import { operationState } from "./choose-operation.ts";
import { adjustEurope, count, hasTag, isTerrain, markers, resources, space } from "./common.ts";
import type { DraftMove, DraftPart, DraftSubAction, DraftValue, OperationDraft, Timing } from "./draft.ts";
import {
  extortLocation, fieldDomains, locationDomain, locationLimit, moveDomain, moveLimit, movingPiece, range, subActionDomains,
  subActionId, subActionLimit, trainOptions, type FieldDomains, type MoveDomain,
} from "./draft-domains.ts";
import { EMERGENCY, EUROPE_SPACE, FACE, FACTION, FLAG, MARKER, PIECE, TAG, TERRAIN, TRACK } from "./ids.ts";
import { actionHandlers } from "./registry.ts";

const EMPTY: ActionPart = { locations: [], perLocation: {} };

export function timings(handler: ActionHandler): readonly Timing[] {
  // Published rules 4.3.1. Ambush resolves inside Attack, with the before choice in the form.
  if (handler.id === "pkk.ambush") return ["before"];
  return handler.timing === undefined ? ["before", "after"] : [handler.timing];
}

function preview(r: Ruleset, s: GameState, run: (ctx: Exec) => void): GameState {
  const ctx = createExec(r, s, true);
  try {
    run(ctx);
  } catch (error) {
    if (!(error instanceof PreviewStop)) throw error;
  }
  return ctx.state;
}

type Fields = Readonly<Record<string, DraftValue>>;

function applicable(id: string, key: string, values: Fields): boolean {
  if (id === "state.train") {
    if (key === "count") return values["option"] === "guards";
    if (key === "troops" || key === "police") return values["option"] === "place";
  }
  return id !== "pkk.rally" || key !== "count" || values["option"] === "grow";
}

function* assignments(domains: FieldDomains, given: Fields, id: string, fields = Object.keys(domains), at = 0, values: Fields = {}): Generator<Fields> {
  const key = fields[at];
  if (key === undefined) {
    if (Object.keys(given).every(k => Object.hasOwn(values, k))) yield values;
    return;
  }
  if (!applicable(id, key, values)) {
    yield* assignments(domains, given, id, fields, at + 1, values);
    return;
  }
  const allowed = domains[key] ?? [];
  const chosen = given[key];
  const candidates = chosen === undefined ? allowed : allowed.includes(chosen) ? [chosen] : [];
  for (const value of candidates) yield* assignments(domains, given, id, fields, at + 1, { ...values, [key]: value });
}

function encode(fields: Fields): JsonObject {
  return Object.fromEntries(Object.entries(fields).filter(([, x]) => x !== null));
}

function* valuesOf(r: Ruleset, s: GameState, id: string, locations: readonly string[], draft: DraftPart,
  at = 0, result: Readonly<Record<string, JsonObject>> = {}): Generator<ActionPart["perLocation"]> {
  const loc = locations[at];
  if (loc === undefined) {
    yield result;
    return;
  }
  const fields = fieldDomains(r, s, id, loc);
  for (const values of assignments(fields, draft.fields[loc] ?? {}, id)) {
    yield* valuesOf(r, s, id, locations, draft, at + 1, { ...result, [loc]: encode(values) });
  }
}

function uniq(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

function* locationOrders(required: readonly string[], choices: readonly string[], max: number, orderMatters: boolean, min: number): Generator<readonly string[]> {
  if (required.length > max || required.some(id => !choices.includes(id))) return;
  function* append(at: readonly string[], available: readonly string[], remaining: number): Generator<readonly string[]> {
    if (remaining === 0) {
      yield at;
      return;
    }
    for (const [i, id] of available.entries()) {
      const rest = orderMatters ? available.filter(x => x !== id) : available.slice(i + 1);
      if (rest.length < remaining - 1) continue;
      yield* append([...at, id], rest, remaining - 1);
    }
  }
  const rest = choices.filter(id => !required.includes(id));
  for (let n = Math.max(min, required.length); n <= max; n++) {
    yield* append(required, rest, n - required.length);
  }
}

interface Movement {
  readonly from: string;
  readonly to: string;
  readonly count: number;
  readonly face: string | null;
}

function encodeMoves(part: ActionPart, id: string, moves: readonly Movement[]): ActionPart {
  const locs = part.locations;
  return {
    locations: locs,
    perLocation: Object.fromEntries(locs.map(loc => {
      const route = id === "state.garrison";
      const into = moves.filter(m => route || m.to === loc).map(m => ({
        from: m.from, count: m.count, ...(route && m.to !== loc ? { to: m.to } : {}),
        ...(m.face === null ? {} : { face: m.face }),
      }));
      return [loc, { ...part.perLocation[loc], ...(into.length === 0 ? {} : { moves: into }) }];
    })),
  };
}

function* movement(r: Ruleset, s: GameState, part: ActionPart, id: string, draft: DraftPart, limited: boolean, priority: readonly string[]): Generator<ActionPart> {
  const piece = movingPiece(id);
  if (piece === null) {
    if (draft.moves.length === 0) yield part;
    return;
  }
  const faceChoices = id === "pkk.march" ? [null, FACE.underground, FACE.active] : [null];
  const routes = moveDomain(r, s, id, part.locations, limited)
    .sort((a, b) => Number(priority.includes(b.to)) - Number(priority.includes(a.to)));
  const routeOf = (m: DraftMove): MoveDomain | undefined => routes.find(x => x.from === m.from && x.to === m.to);
  if (draft.moves.some(m => routeOf(m) === undefined)) return;
  const limit = moveLimit(r, s, id, piece);
  const max = (m: DraftMove, known: readonly Movement[], face: string | null): number => Math.min(
    (routeOf(m)?.max ?? 0) - known.filter(x => x.from === m.from).reduce((n, x) => n + x.count, 0),
    limit - known.reduce((n, x) => n + x.count, 0),
    face === null ? limit : count(s, m.from, piece, face) - known.filter(x => x.from === m.from && x.face === face).reduce((n, x) => n + x.count, 0),
  );
  const coverage = (moves: readonly Movement[]): boolean => id !== "pkk.march" || part.locations.every(loc => moves.some(m => m.to === loc));
  function* additions(before: readonly Movement[], at: number, left: number): Generator<ActionPart> {
    if (left === 0) {
      if (coverage(before) && (id !== "state.air-mobility" || before.length > 0)) yield encodeMoves(part, id, before);
      return;
    }
    for (let i = at; i <= routes.length - left; i++) {
      const route = routes[i];
      if (route === undefined) continue;
      const maxHere = max(route, before, null);
      for (const amount of range(maxHere, 1)) {
        for (const face of faceChoices) {
          if (amount <= max(route, before, face)) {
            yield* additions([...before, { ...route, face, count: amount }], i + 1, left - 1);
          }
        }
        if (id !== "pkk.march") continue;
        for (const active of range(Math.min(amount - 1, max(route, before, FACE.active)), 1)) {
          const underground = amount - active;
          if (underground <= max(route, before, FACE.underground)) {
            yield* additions([...before, { ...route, face: FACE.underground, count: underground },
              { ...route, face: FACE.active, count: active }], i + 1, left - 1);
          }
        }
      }
    }
  }
  function* chosen(before: readonly Movement[], at: number): Generator<ActionPart> {
    const m = draft.moves[at];
    if (m === undefined) {
      const missing = id === "pkk.march" ? part.locations.filter(loc => !before.some(move => move.to === loc)).length : 0;
      const piecesLeft = limit - before.reduce((sum, move) => sum + move.count, 0);
      const extra = Math.min(routes.length, piecesLeft);
      for (let n = missing; n <= extra; n++) yield* additions(before, 0, n);
      return;
    }
    const faces = m.face === undefined ? faceChoices : faceChoices.filter(f => f === m.face);
    for (const face of faces) {
      const ceiling = max(m, before, face);
      const counts = m.count === undefined ? range(ceiling, 1) : m.count <= ceiling ? [m.count] : [];
      for (const n of counts) yield* chosen([...before, { ...m, count: n, face }], at + 1);
    }
  }
  yield* chosen([], 0);
}

interface Context {
  readonly rules: Ruleset;
  readonly state: GameState;
  readonly draft: OperationDraft;
}

function partOptions(draft: OperationDraft, op: string | null, sa: string | null,
  opLocations: readonly string[], saLocations: readonly string[], subs: readonly SubAction[] = []): ActionOptions {
  return {
    faction: draft.faction, limited: draft.box === BOX.limitedOp, free: false, constraints: {},
    op, sa, opLocations, saLocations, subActions: subs,
  };
}

function fits(r: Ruleset, s: GameState, handler: ActionHandler, part: ActionPart, options: ActionOptions): boolean {
  return handler.cost(r, s, part, options) <= resources(r, s, options.faction) && handler.check(r, s, part, options).length === 0;
}

function requiredLocations(part: DraftPart, id: string, required: readonly string[]): string[] {
  const moveLocations = part.moves.flatMap(m => id === "state.garrison" ? [] : id === "state.air-mobility" ? [m.to, m.from] : [m.to]);
  return uniq([...part.locations, ...Object.keys(part.fields), ...moveLocations, ...required]);
}

function* parts(ctx: Context, handler: ActionHandler, draft: DraftPart, options: ActionOptions,
  required: readonly string[], permitMore: boolean, priority: readonly string[] = []): Generator<ActionPart> {
  const { rules: r, state: s } = ctx;
  const id = handler.id;
  const domain = locationDomain(r, s, id, options.sa === "state.cross-border" ? options.saLocations : []);
  const fixed = requiredLocations(draft, id, required);
  const routeLocations = id === "state.garrison" && fixed.length === 0 ? domain : fixed;
  const piece = movingPiece(id);
  if (draft.moves.length > 0 && piece === null) return;
  if (piece !== null) {
    const routes = moveDomain(r, s, id, routeLocations, options.limited);
    if (uniq(draft.moves.map(move => move.from)).some(from =>
      draft.moves.filter(move => move.from === from).reduce((total, move) => total + (move.count ?? 1), 0) > count(s, from, piece))) return;
    if (draft.moves.some(m => !routes.some(route => route.from === m.from && route.to === m.to
      && route.max >= (m.count ?? 1) && (m.face == null || count(s, m.from, piece, m.face) >= (m.count ?? 1))))) return;
    if (id === "pkk.march" && fixed.some(loc => !routes.some(route => route.to === loc))) return;
  }
  const standaloneRally = id === "pkk.rally" && options.sa === null;
  const rallyCanBuildBase = id === "pkk.rally" && (s.pools[PIECE.pkkBase]?.available ?? 0) > 0;
  const fixedRally = standaloneRally && fixed.length > 0 && !(permitMore && rallyCanBuildBase);
  const viable = domain.filter(loc => {
    if (fixedRally && !fixed.includes(loc)) return false;
    if (piece !== null) return true;
    const fields = fieldDomains(r, s, id, loc);
    return [...assignments(fields, draft.fields[loc] ?? {}, id)].some(values => {
      const part = { locations: [loc], perLocation: { [loc]: encode(values) } };
      const violations = handler.check(r, s, part, options);
      return violations.every(v => rallyCanBuildBase && v.code === "rallySupply")
        && handler.cost(r, s, part, options) <= resources(r, s, options.faction);
    });
  });
  const max = options.limited ? 1 : locationLimit(r, s, id);
  // Variable costs in 06 ss2–5 still have a per-location lower bound.
  const each = ["state.train", "state.sweep", "state.assault", "pkk.rally", "pkk.march",
    "pkk.attack", "pkk.coerce", "pkk.strike-collaborators"].includes(id);
  const unit = each ? Math.min(...viable.map(loc => handler.cost(r, s, { locations: [loc], perLocation: {} }, options))) : 0;
  const affordable = unit > 0 ? Math.min(max, Math.floor(resources(r, s, options.faction) / unit)) : max;
  const minimum = id === "state.air-mobility" ? 2 : 1;
  const fixedSize = Math.max(minimum, fixed.length);
  // Extra Rally locations come after the chosen ones (06 s4.1). Without a companion
  // activity, only one extra Base can be needed for the supply or restraint check.
  const maxLocations = !permitMore || standaloneRally
    ? fixedSize + (permitMore && rallyCanBuildBase ? 1 : 0) : affordable;
  const cap = Math.min(affordable, maxLocations);
  if (fixed.some(loc => !viable.includes(loc)) || new Set(draft.locations).size !== draft.locations.length) return;
  viable.sort((a, b) => Number(priority.includes(b)) - Number(priority.includes(a)));
  const ordered = id === "pkk.rally" || id === "pkk.attack" || id === "pkk.march";
  for (const locations of locationOrders(fixed, viable, cap, ordered, minimum)) {
    // This cost test needs only the locations. Civic/Agitate spending is checked later.
    if (handler.cost(r, s, { locations, perLocation: {} }, options) > resources(r, s, options.faction)) continue;
    for (const perLocation of valuesOf(r, s, id, locations, draft)) {
      for (const part of movement(r, s, { locations, perLocation }, id, draft, options.limited, priority)) {
        if (fits(r, s, handler, part, options)) yield part;
      }
    }
  }
}

function* subActions(ctx: Context, op: string, locations: readonly string[], given: readonly DraftSubAction[]): Generator<readonly SubAction[]> {
  const id = subActionId(op);
  const max = subActionLimit(ctx.state, op);
  if (given.length === 0) yield [];
  if (id === null || max === 0 || (given.length === 0 && op === "state.train")) return;
  const action = id;
  const selected = given.map(g => g.space);
  if (new Set(selected).size !== selected.length) return;
  function* fields(ids: readonly string[], before: readonly SubAction[] = []): Generator<readonly SubAction[]> {
    const space = ids[before.length];
    if (space === undefined) {
      yield before;
      return;
    }
    const limits = subActionDomains(ctx.rules, ctx.state, op, space);
    const used = given.find(g => g.space === space)?.fields ?? {};
    for (const entry of assignments(limits, used, action)) {
      yield* fields(ids, [...before, { action, space, params: encode(entry) }]);
    }
  }
  for (const ids of locationOrders(selected, locations, max, false, 1)) yield* fields(ids);
}

function activityOpen(rules: Ruleset, state: GameState, id: string): boolean {
  if (id === "pkk.strike-collaborators") return state.flags[FLAG.law3175] === true;
  if (id === "state.covert-action") return state.flags[SWITCH.covertAction] === true
    && (state.markerPools[MARKER.covert] ?? 0) > 0
    && Number(state.tracks[TRACK.legitimacy]) >= param(rules, "covert.minLegitimacy", "number");
  if (id === "state.village-clearance") return [EMERGENCY.ohal, EMERGENCY.ohalExtendedPowers].some(v => v === state.tracks[TRACK.emergencyRule]);
  return true;
}

function minimumStateCost(rules: Ruleset, state: GameState, op: ActionHandler, draft: OperationDraft): number {
  const fixed = requiredLocations(draft.op, op.id, draft.subActions.map(sub => sub.space));
  const options = partOptions(draft, null, null, [], []);
  return op.cost(rules, state, { locations: fixed.length === 0 ? [""] : fixed, perLocation: {} }, options);
}

/** None of these companion activities creates an Assault target or changes a Sweep area's terrain. */
function operationFootprint(ctx: Context, op: ActionHandler, sa: ActionHandler | null): boolean {
  const { rules, state, draft } = ctx;
  // State Special Activities never earn Resources for the Operation (06 ss2–3).
  if (op.faction === FACTION.state && minimumStateCost(rules, state, op, draft) > resources(rules, state, FACTION.state)) return false;
  if (op.id === "pkk.march") {
    // A preceding SA can change faces, but cannot add Guerrillas or change posture before a roll (06 s5).
    if (draft.op.moves.some(m => count(state, m.from, PIECE.guerrilla) < (m.count ?? 1))) return false;
    const legal = locationDomain(rules, state, op.id);
    return legal.length > 0 && requiredLocations(draft.op, op.id, []).every(loc => legal.includes(loc));
  }
  if (op.id === "state.train") {
    const legal = locationDomain(rules, state, op.id);
    return legal.length > 0 && requiredLocations(draft.op, op.id, []).every(loc => {
      if (!legal.includes(loc)) return false;
      const fields = draft.op.fields[loc] ?? {};
      const troops = Number(fields["troops"] ?? 0);
      const police = Number(fields["police"] ?? 0);
      const guards = Number(fields["count"] ?? 0);
      const placeCount = troops + police;
      const bothCountsSet = Object.hasOwn(fields, "troops") && Object.hasOwn(fields, "police");
      if ((bothCountsSet && placeCount === 0) || placeCount > param(rules, "train.maxPlace", "number")
        || troops > (state.pools[PIECE.troops]?.available ?? 0)
        || police > (state.pools[PIECE.police]?.available ?? 0)
        || guards > Math.min(param(rules, "train.maxGuards", "number"), state.pools[PIECE.guards]?.available ?? 0)) return false;
      const options = trainOptions(rules, state, loc);
      const option = fields["option"];
      if (option !== undefined) return typeof option === "string" && options.includes(option);
      if (Object.hasOwn(fields, "count")) return options.includes("guards");
      if (Object.hasOwn(fields, "troops") || Object.hasOwn(fields, "police")) return options.includes("place");
      return true;
    });
  }
  if (op.id === "state.garrison") {
    // None of Garrison's companion activities moves or adds Police (06 s3).
    const domestic = (id: string): boolean => space(rules, id)?.kind === "domestic" && !hasTag(rules, id, TAG.noLandLinks);
    return draft.op.moves.every(move => domestic(move.from) && domestic(move.to)
      && count(state, move.from, PIECE.police) >= (move.count ?? 1));
  }
  if (op.id === "pkk.rally") {
    const legal = locationDomain(rules, state, op.id);
    return legal.length > 0 && requiredLocations(draft.op, op.id, []).every(loc => legal.includes(loc));
  }
  if (op.id !== "state.sweep" && op.id !== "state.assault") return true;
  const cross = sa?.id !== "state.cross-border" ? [] : locationDomain(rules, state, sa.id);
  const legal = locationDomain(rules, state, op.id, cross);
  return legal.length > 0 && requiredLocations(draft.op, op.id, []).every(loc => legal.includes(loc));
}

/** Conditions here cannot be changed by the companion Op (06 ss2–5). */
function airSourcesCanSupply(ctx: Context, op: ActionHandler, timing: Timing): boolean {
  const { draft, rules: r, state: s } = ctx;
  const supply = (id: string): number => count(s, id, PIECE.troops);
  const maxReceive = (id: string): number => {
    if (timing === "before") return 0;
    if (op.id === "state.train" && (isTerrain(r, id, TERRAIN.city) || count(s, id, PIECE.stateBase) > 0)) {
      return Math.min(s.pools[PIECE.troops]?.available ?? 0, param(r, "train.maxPlace", "number"));
    }
    if (op.id === "state.sweep" && !hasTag(r, id, TAG.noLandLinks)) {
      return neighbors(r, id).reduce((total, from) => total + supply(from), 0);
    }
    return 0;
  };
  return uniq(draft.sa.moves.map(move => move.from)).every(id => (
    draft.sa.moves.filter(move => move.from === id).reduce((total, move) => total + (move.count ?? 1), 0) <= supply(id) + maxReceive(id)
  ));
}

function activityFootprint(ctx: Context, op: ActionHandler, sa: ActionHandler): boolean {
  const { rules, state, draft } = ctx;
  const fixed = requiredLocations(draft.sa, sa.id, []);
  if (fixed.length > locationLimit(rules, state, sa.id)) return false;
  const known = rules.spaces.map(loc => loc.id);
  let domain = known;
  switch (sa.id) {
    case "state.diplomacy": {
      const options = partOptions(draft, op.id, null, [], []);
      domain = known.filter(loc => sa.check(rules, state, { locations: [loc], perLocation: {} }, options).length === 0);
      break;
    }
    case "state.air-mobility":
    case "state.cross-border":
    case "state.village-clearance":
    case "pkk.host-pressure":
      domain = locationDomain(rules, state, sa.id);
      break;
    case "state.covert-action":
      domain = known.filter(loc => count(state, loc, PIECE.guerrilla, FACE.underground) > 0 && markers(state, loc, MARKER.office) === 0);
      break;
    case "pkk.ambush":
      domain = known.filter(loc => count(state, loc, PIECE.guerrilla, FACE.underground) > 0);
      break;
    case "pkk.extort":
      domain = known.filter(loc => extortLocation(rules, state, loc));
      break;
    case "pkk.strike-collaborators":
      domain = known.filter(loc => count(state, loc, PIECE.guards) > 0);
      break;
  }
  return domain.length > 0 && fixed.every(loc => domain.includes(loc));
}

function linkedToOp(id: string): boolean {
  return ["state.cross-border", "state.village-clearance", "pkk.ambush"].includes(id);
}

function* preparedBoards(ctx: Context, op: ActionHandler, sa: ActionHandler | null): Generator<GameState> {
  const { rules, state, draft } = ctx;
  const uses = [{ id: op.id, part: EMPTY }, ...(sa === null ? [] : [{ id: sa.id, part: EMPTY }])];
  const after = (actions: typeof uses): GameState => preview(rules, state, e => { applyRestraint(e, draft.faction, actions); });
  yield after(uses);
  // Rally can breach Reciprocal Restraint by choosing a domestic Base (07 s7.2).
  // Check the additional possible Europe track position. Final validation uses real choices.
  if (op.id !== "pkk.rally" || restraintEffect(rules, state, draft.faction, uses) !== "none") return;
  const domestic = rules.spaces.find(p => p.kind === "domestic");
  if (domestic === undefined) return;
  const part = { locations: [domestic.id], perLocation: { [domestic.id]: { option: "base" } } };
  const base = [{ id: op.id, part }, ...uses.slice(1)];
  if (restraintEffect(rules, state, draft.faction, base) !== "none") yield after(base);
}

type Accept = (command: AnyCommand) => boolean;

function witness(ctx: Context, op: ActionHandler, activity: ActionHandler | null, timing: Timing, accepted: Accept, permitMore: boolean): boolean {
  const { draft, rules: r, state: s } = ctx;
  const linked = activity !== null && linkedToOp(activity.id);
  const subSpaces = draft.subActions.map(sub => sub.space);
  const sawActivity = activity !== null;
  // Rules 3.1, 3.3.1 and 4.3.3: only Rally and Strike affect Europe here.
  // Host Pressure rolls a die, so the validator can defer the no-effect check.
  if (op.id === "pkk.rally" && activity?.id !== "pkk.host-pressure" && draft.op.locations.includes(EUROPE_SPACE)) {
    const strike = activity?.id === "pkk.strike-collaborators" ? activity : null;
    const projected = preview(r, s, exec => {
      const applyStrike = (): void => {
        if (strike === null) return;
        exec.apply({ type: "adjustTrack", track: TRACK.europe, delta: -param(r, "strike.europeLoss", "number"),
          ruleRef: strike.ruleRef, assumptionRef: null });
      };
      if (timing === "before") applyStrike();
      adjustEurope(exec, param(r, "rally.europeGain", "number"), op.ruleRef);
      if (timing === "after") applyStrike();
    });
    if (projected.tracks[TRACK.europe] === s.tracks[TRACK.europe]) return false;
  }
  const finish = (opPart: ActionPart, options: ActionOptions, on: GameState, saPart: ActionPart | null): boolean => {
    for (const subs of subActions({ ...ctx, state: on }, op.id, opPart.locations, draft.subActions)) {
      if (subs.length > 0 && !fits(r, on, op, opPart, { ...options, subActions: subs })) continue;
      if (accepted({
        type: "ChooseOperation", faction: draft.faction, box: draft.box,
        plan: { op: op.id, ...opPart, sa: saPart === null ? null : { action: activity?.id, timing, ...saPart }, subActions: subs },
      })) return true;
    }
    return false;
  };
  if (!sawActivity) {
    if (draft.sa.locations.length > 0 || draft.sa.moves.length > 0 || Object.keys(draft.sa.fields).length > 0) return false;
    const options = partOptions(draft, null, null, [], []);
    const expandable = ["state.sweep", "pkk.rally"].includes(op.id);
    for (const part of parts(ctx, op, draft.op, options, subSpaces, permitMore && expandable)) {
      if (finish(part, options, s, null)) return true;
    }
    return false;
  }
  const air = activity.id === "state.air-mobility";
  if (air && !airSourcesCanSupply(ctx, op, timing)) return false;
  const shortSweepOrigins = op.id === "state.sweep" ? uniq(draft.op.moves.map(move => move.from)).filter(origin =>
    draft.op.moves.filter(move => move.from === origin).reduce((total, move) => total + (move.count ?? 1), 0) > count(s, origin, PIECE.troops),
  ) : [];
  if (shortSweepOrigins.length > 0 && (timing !== "before" || (!air && activity.id !== "state.cross-border"))) return false;
  if (timing === "before") {
    const all = r.spaces.map(item => item.id);
    const saOptions = partOptions(draft, op.id, null, all, []);
    for (const sa of parts(ctx, activity, draft.sa, saOptions, shortSweepOrigins, permitMore, [...shortSweepOrigins, ...draft.op.locations])) {
      const board = preview(r, s, c => { activity.execute(c, sa, saOptions); });
      const options = partOptions(draft, null, activity.id, [], sa.locations);
      for (const part of parts({ ...ctx, state: board }, op, draft.op, options, [...subSpaces, ...(linked ? sa.locations : [])], permitMore)) {
        if (finish(part, options, board, sa)) return true;
      }
    }
    return false;
  }
  const options = partOptions(draft, null, activity.id, [], draft.sa.locations);
  // When an after-lift needs extra Troops, the preceding Train or Sweep has to provide
  // them in the lift's source. This is a required Op location, even before it is selected.
  const airOrigins = air ? uniq(draft.sa.moves.map(move => move.from)).filter(origin =>
    draft.sa.moves.filter(move => move.from === origin).reduce((total, move) => total + (move.count ?? 1), 0) > count(s, origin, PIECE.troops),
  ) : [];
  const required = [...subSpaces, ...airOrigins, ...(linked ? draft.sa.locations : [])];
  for (const part of parts(ctx, op, draft.op, options, required, permitMore, airOrigins)) {
    for (const subs of subActions(ctx, op.id, part.locations, draft.subActions)) {
      const withSubs = { ...options, subActions: subs };
      if (subs.length > 0 && !fits(r, s, op, part, withSubs)) continue;
      const board = preview(r, s, c => { op.execute(c, part, withSubs); });
      const saOptions = partOptions(draft, op.id, null, part.locations, []);
      for (const sa of parts({ ...ctx, state: board }, activity, draft.sa, saOptions, [], permitMore)) {
        if (accepted({
          type: "ChooseOperation", faction: draft.faction, box: draft.box,
          plan: { op: op.id, ...part, sa: { action: activity.id, timing, ...sa }, subActions: subs },
        })) return true;
      }
    }
  }
  return false;
}

export function canComplete(rules: Ruleset, head: GameState, draft: OperationDraft, accepted: Accept): boolean {
  const resume = head.pending?.resume;
  const state = operationState(head);
  if (resume !== undefined && (draft.faction !== head.pending?.faction || draft.box !== resume.box || draft.activity != null)) return false;
  if (sequenceViolations(rules, state, draft.faction, draft.box).length > 0) return false;
  const ops = Object.values(actionHandlers).filter(h => h.faction === draft.faction && h.kind === "op"
    && (draft.operation === undefined || h.id === draft.operation) && (resume === undefined || h.id === resume.op));
  const permitted = draft.box === BOX.opSa && resume === undefined;
  if (!permitted && draft.activity != null) return false;
  const sas = permitted ? Object.values(actionHandlers).filter(h => h.faction === draft.faction && h.kind === "sa"
    && (draft.activity === undefined || h.id === draft.activity)) : [];
  const choices = draft.activity == null ? [null, ...sas] : sas;
  const ctx = { rules, state, draft };
  for (const extend of [false, true]) {
    for (const op of ops) {
      for (const sa of choices) {
        const maxOp = draft.box === BOX.limitedOp ? 1 : locationLimit(rules, state, op.id);
        if (requiredLocations(draft.op, op.id, draft.subActions.map(sub => sub.space)).length > maxOp) continue;
        if (sa !== null && sa.accompanies !== "any" && !sa.accompanies.includes(op.id)) continue;
        if (sa !== null && (!activityOpen(rules, state, sa.id) || !activityFootprint(ctx, op, sa))) continue;
        if (!operationFootprint(ctx, op, sa)) continue;
        const time = sa === null ? ["after"] as const : timings(sa).filter(t => draft.timing === undefined || t === draft.timing);
        for (const board of preparedBoards(ctx, op, sa)) {
          if (time.some(t => witness({ ...ctx, state: board }, op, sa, t, accepted, extend))) return true;
        }
      }
    }
  }
  return false;
}
