// Choice domains for the handlers in 06 ss2–5. The command validator decides legality.
import { neighbors } from "../../core/terms.ts";
import { hasModifier, modifierLimit } from "../../core/modifiers.ts";
import { param } from "../../core/params.ts";
import type { GameState, Ruleset } from "../../core/types.ts";
import { MOD } from "../modifiers.ts";
import { SWITCH } from "../switches.ts";
import { count, hasTag, isTerrain, markers, space, terrainRate } from "./common.ts";
import { entryToBox, rallyGuerrillasOpen } from "./common-pkk.ts";
import type { DraftValue } from "./draft.ts";
import { EMERGENCY, EUROPE_SPACE, FACE, FLAG, HOST_OF, MARKER, PIECE, SYRIA_BOX, TAG, TERRAIN, TRACK } from "./ids.ts";
import { assaultTargets } from "./state/assault.ts";
import { crossBorderOpen, crossBorderOrigins } from "./sa/cross-border.ts";

export type FieldDomains = Readonly<Record<string, readonly DraftValue[]>>;
const ZONES = ["kdp-zone", "puk-zone"];

export function range(max: number, min = 0): number[] {
  return Array.from({ length: Math.max(0, max - min + 1) }, (_, i) => i + min);
}

export const actionIds = [
  "state.train", "state.garrison", "state.sweep", "state.assault", "state.air-mobility",
  "state.cross-border", "state.diplomacy", "state.village-clearance", "state.covert-action",
  "pkk.rally", "pkk.march", "pkk.attack", "pkk.coerce", "pkk.ambush", "pkk.extort",
  "pkk.strike-collaborators", "pkk.host-pressure",
] as const;

export function oneLocation(id: string): boolean {
  return [
    "state.garrison", "state.cross-border", "state.diplomacy", "state.village-clearance",
    "state.covert-action", "pkk.host-pressure",
  ].includes(id);
}

export function locationLimit(r: Ruleset, s: GameState, id: string): number {
  if (oneLocation(id)) return 1;
  switch (id) {
    case "state.air-mobility": return modifierLimit(s, MOD.strikeForce, "maxSpaces", param(r, "airMobility.maxSpaces", "number"));
    case "pkk.ambush": return modifierLimit(s, MOD.ambush, "maxSpaces", param(r, "ambush.maxSpaces", "number"));
    case "pkk.strike-collaborators": return param(r, "strike.maxSpaces", "number");
    default: return r.spaces.length;
  }
}

/** Reject only locations that cannot work on the board that the part will meet. */
export function extortLocation(r: Ruleset, s: GameState, loc: string): boolean {
  const detail = space(r, loc);
  return detail?.kind === "domestic" ? detail.pop >= param(r, "extort.minPop", "number") && markers(s, loc, MARKER.displacement) === 0
    : rallyGuerrillasOpen(s, loc);
}

export function locationDomain(r: Ruleset, s: GameState, id: string, crossBorder: readonly string[] = []): string[] {
  const available = (loc: string): boolean => {
    const detail = space(r, loc);
    const domestic = detail?.kind === "domestic";
    const adjacent = !hasTag(r, loc, TAG.noLandLinks);
    const host = Object.hasOwn(HOST_OF, loc);
    switch (id) {
      case "state.train": return trainOptions(r, s, loc).length > 0;
      case "state.air-mobility": return domestic;
      case "state.garrison": return domestic || count(s, loc, PIECE.police) > 0;
      case "state.sweep": return adjacent && (domestic || crossBorder.includes(loc));
      case "state.assault": return (domestic || crossBorder.includes(loc)) && assaultTargets(s, loc) > 0;
      case "state.cross-border": return ZONES.includes(loc) && (crossBorderOpen(r, s, loc) || (
        loc === ZONES[0] && s.flags[SWITCH.hotPursuit] === true && r.scenarios[s.meta.scenarioId]?.options["hotPursuit"] !== "deny"
      ));
      case "state.diplomacy": return host || loc === EUROPE_SPACE;
      case "state.village-clearance": return domestic && isTerrain(r, loc, TERRAIN.mountain, TERRAIN.plain)
        && (s.spaces[loc]?.level ?? 0) <= 0 && markers(s, loc, MARKER.displacement) === 0
        && [EMERGENCY.ohal, EMERGENCY.ohalExtendedPowers].some(v => v === s.tracks[TRACK.emergencyRule]);
      case "pkk.rally": return loc === EUROPE_SPACE || (!hasTag(r, loc, TAG.noPieces) && !hasTag(r, loc, TAG.eventsOnly)
        && (domestic ? markers(s, loc, MARKER.displacement) === 0
          && (!isTerrain(r, loc, TERRAIN.city) || (s.spaces[loc]?.level ?? 0) <= 0 || hasTag(r, loc, TAG.rallyAtSupport))
          : rallyGuerrillasOpen(s, loc)));
      case "pkk.march": return adjacent && !hasTag(r, loc, TAG.noPieces) && !hasTag(r, loc, TAG.eventsOnly)
        && entryToBox(r, s, loc) !== "closed" && neighbors(r, loc).some(from => count(s, from, PIECE.guerrilla) > 0);
      case "pkk.extort": return count(s, loc, PIECE.guerrilla, FACE.underground) > 0
        && extortLocation(r, s, loc);
      case "pkk.strike-collaborators": return s.flags[FLAG.law3175] === true && count(s, loc, PIECE.guerrilla, FACE.underground) > 0
        && count(s, loc, PIECE.guards) > 0;
      case "pkk.host-pressure": return host && (loc !== SYRIA_BOX || (s.spaces[loc]?.markers[MARKER.leadership]?.["present"] ?? 0) > 0);
      default: return true;
    }
  };
  return r.spaces.map(item => item.id).filter(available);
}

export function trainOptions(r: Ruleset, s: GameState, loc: string): readonly string[] {
  if (space(r, loc)?.kind !== "domestic") return [];
  const kinds: string[] = [];
  const inRural = isTerrain(r, loc, TERRAIN.mountain, TERRAIN.plain);
  const police = count(s, loc, PIECE.police);
  const available = (piece: string): boolean => (s.pools[piece]?.available ?? 0) > 0;
  if ((isTerrain(r, loc, TERRAIN.city) || count(s, loc, PIECE.stateBase) > 0) && (available(PIECE.troops) || available(PIECE.police))) kinds.push("place");
  if (!inRural) return kinds;
  if (s.flags[FLAG.law3175] === true && (police > 0 || hasModifier(s, MOD.tribalAllies)) && available(PIECE.guards)) kinds.push("guards");
  if (police >= param(r, "train.baseFromPolice", "number") && available(PIECE.stateBase)
    && count(s, loc, PIECE.stateBase) < param(r, "train.baseLimit", "number")) kinds.push("base");
  return kinds;
}

export function fieldDomains(r: Ruleset, s: GameState, id: string, loc: string): FieldDomains {
  const number = (name: string): number => param(r, name, "number");
  switch (id) {
    case "state.train": {
      const n = number("train.maxPlace");
      const options = trainOptions(r, s, loc);
      return { option: options, troops: [null, ...range(n)], police: [null, ...range(n)], count: range(number("train.maxGuards"), 1) };
    }
    case "state.garrison": {
      const land = (id: string): boolean => space(r, id)?.kind === "domestic" && !hasTag(r, id, TAG.noLandLinks);
      const possibleArrival = land(loc)
        ? r.spaces.filter(item => item.id !== loc && land(item.id)).reduce((total, item) => total + count(s, item.id, PIECE.police), 0) : 0;
      const detectors = count(s, loc, PIECE.police) + count(s, loc, PIECE.guards)
        + Math.min(possibleArrival, number("garrison.maxPolice"));
      return { activate: [null, ...range(terrainRate(r, loc, detectors))] };
    }
    case "pkk.rally": {
      if (loc === EUROPE_SPACE) return {};
      const detail = space(r, loc);
      const pop = detail?.kind === "external" ? number("rally.externalPop") : detail?.pop ?? 0;
      const limit = pop + count(s, loc, PIECE.pkkBase);
      const extra = loc === SYRIA_BOX ? modifierLimit(s, MOD.academy, "extra", 0) : 0;
      return {
        option: [null, "place", "base", "grow", "flip"],
        count: [null, ...range(Math.max(1, limit), 1)],
        ...(hasModifier(s, MOD.academy) ? { extra: range(extra) } : {}),
      };
    }
    case "pkk.attack": return { prefer: [null, "troops", "police"], remove: [null, ...range(number("attack.maxRemoval"))] };
    case "state.village-clearance": {
      const options = r.spaces.filter(item => item.tags.includes(TAG.receptionTarget)).map(item => item.id);
      return { reception: (s.markerPools[MARKER.reception] ?? 0) > 0 ? options : [null] };
    }
    case "pkk.strike-collaborators": return { guards: [null, ...range(Math.min(number("strike.maxGuards"), count(s, loc, PIECE.guards)))] };
    default: return {};
  }
}

export function subActionDomains(r: Ruleset, s: GameState, op: string, loc: string): FieldDomains {
  const marker = (name: string): number[] => range(markers(s, loc, name));
  if (op === "state.train") return {
    coercion: marker(MARKER.coercion), reception: marker(MARKER.reception), stateHarm: marker(MARKER.stateHarm),
    displacement: marker(MARKER.displacement), shifts: range(param(r, "civicAction.maxShifts", "number")),
  };
  return {
    coercion: marker(MARKER.coercion), pkkHarm: marker(MARKER.pkkHarm), shifts: range(param(r, "agitation.maxShifts", "number")),
  };
}

export function subActionId(op: string): string | null {
  if (op === "state.train") return "civicAction";
  return op === "pkk.rally" ? "agitate" : null;
}

export function subActionLimit(s: GameState, op: string): number {
  if (op === "state.train") return 1;
  return op === "pkk.rally" ? modifierLimit(s, MOD.extraAgitate, "maxSpaces", 1) : 0;
}

export interface MoveDomain {
  readonly from: string;
  readonly to: string;
  readonly max: number;
}

export function movingPiece(id: string): string | null {
  if (id === "pkk.march") return PIECE.guerrilla;
  if (id === "state.garrison") return PIECE.police;
  if (["state.sweep", "state.air-mobility", "state.cross-border"].includes(id)) return PIECE.troops;
  return null;
}

export function moveLimit(r: Ruleset, s: GameState, id: string, piece: string): number {
  switch (id) {
    case "state.garrison": return param(r, "garrison.maxPolice", "number");
    case "state.cross-border": return param(r, "crossBorder.maxTroops", "number");
    case "state.air-mobility": return modifierLimit(s, MOD.strikeForce, "maxTroops", param(r, "airMobility.maxTroops", "number"));
    default: return r.pieces.find(p => p.id === piece)?.count ?? 0;
  }
}

export function moveDomain(r: Ruleset, s: GameState, id: string, locations: readonly string[], limited: boolean): MoveDomain[] {
  const piece = movingPiece(id);
  if (piece === null) return [];
  const domestic = r.spaces.filter(item => item.kind === "domestic").map(item => item.id);
  const land = domestic.filter(loc => !hasTag(r, loc, TAG.noLandLinks));
  let into = locations;
  if (id === "state.garrison" && !limited) into = land;
  if (id === "state.sweep") into = locations.filter(loc => domestic.includes(loc));
  const max = moveLimit(r, s, id, piece);
  return into.flatMap(to => {
    const origins = id === "state.garrison" ? land : id === "state.air-mobility" ? locations
      : id === "state.cross-border" ? crossBorderOrigins(r) : neighbors(r, to);
    return origins.filter(from => from !== to).flatMap(from => {
      const available = Math.min(max, count(s, from, piece));
      return available > 0 ? [{ from, to, max: available }] : [];
    });
  });
}
