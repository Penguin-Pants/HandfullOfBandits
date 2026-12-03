// Agitation (research 07 s1.3): PKK spends in one space. Used by Rally (06 s4.1) and the Propaganda
// Agitation phase (05 s6.6, P2-10). Removals come before the shift they unblock.
import type { Exec } from "../../../core/exec.ts";
import { SINGLE_FACE } from "../../../core/state.ts";
import { param } from "../../../core/params.ts";
import type { GameState, JsonObject, Ruleset, Violation } from "../../../core/types.ts";
import { at } from "../action.ts";
import { controlOf, count, isTerrain, markers, pay, space } from "../common.ts";
import { hasModifier, modifierLimit } from "../../../core/modifiers.ts";
import { MOD } from "../../modifiers.ts";
import { FACTION, MARKER, PIECE, PRESS_SPACE, TERRAIN } from "../ids.ts";
import { asCount } from "../plan.ts";

const ruleRef = "07 s1.3";

export interface AgitationSpend {
  readonly coercion: number;
  readonly pkkHarm: number;
  readonly shifts: number;
}

export function readAgitation(params: JsonObject): AgitationSpend | null {
  const values = { coercion: asCount(params["coercion"]), pkkHarm: asCount(params["pkkHarm"]), shifts: asCount(params["shifts"]) };
  return Object.values(values).some((v) => v === null) ? null : (values as AgitationSpend);
}

/** Press prosecutions Momentum (DK-050, DEC-68): each shift in Diyarbakır City costs `extra` more. */
export function agitationCost(ruleset: Ruleset, state: GameState, spaceId: string, spend: AgitationSpend): number {
  const press = spaceId === PRESS_SPACE ? modifierLimit(state, MOD.pressProsecutions, "extra", 0) : 0;
  return (
    spend.coercion * param(ruleset, "agitation.coercionCost", "number") +
    spend.pkkHarm * param(ruleset, "agitation.redressCost", "number") +
    spend.shifts * (param(ruleset, "agitation.shiftCost", "number") + press)
  );
}

/** Room for Opposition shifts before the per-action limit (07 s1.3). */
export function agitationShiftRoom(ruleset: Ruleset, state: GameState, spaceId: string): number {
  const level = state.spaces[spaceId]?.level ?? null;
  if (level === null) return 0;
  const office = ruleset.markers.find((m) => m.id === MARKER.office)?.capsLevel ?? ruleset.levelRange;
  const cap = markers(state, spaceId, MARKER.office) > 0 ? Math.min(office, ruleset.levelRange) : ruleset.levelRange;
  return Math.max(0, level + cap);
}

/** Marker and shift limits and the no-effect check. The caller checks where Agitation may happen. */
export function agitationViolations(ruleset: Ruleset, state: GameState, spaceId: string, spend: AgitationSpend): Violation[] {
  const v = (code: string, message: string): Violation => at(spaceId, code, message, ruleRef);
  const out: Violation[] = [];
  // DEC-97: an Agitate that removes no marker and shifts nothing does nothing.
  if (spend.coercion + spend.pkkHarm + spend.shifts === 0) out.push(v("agitateNoEffect", "Agitation must remove a marker or shift the space."));
  if (spend.coercion > markers(state, spaceId, MARKER.coercion)) out.push(v("agitateNoMarker", "Not that many Coercion markers here."));
  if (spend.pkkHarm > markers(state, spaceId, MARKER.pkkHarm)) out.push(v("agitateNoMarker", "Not that many PKK Harm markers here."));
  if (spend.shifts > 0) {
    const max = param(ruleset, "agitation.maxShifts", "number");
    if (spend.shifts > max) out.push(v("agitateTooManyShifts", `At most ${String(max)} shifts per space.`));
    if (markers(state, spaceId, MARKER.coercion) > spend.coercion) out.push(v("agitateBlocked", "A Coercion marker blocks the shift. Remove it first."));
    if (markers(state, spaceId, MARKER.pkkHarm) > spend.pkkHarm) out.push(v("agitateBlocked", "A PKK Harm marker blocks shifts toward Opposition. Redress it first."));
    if (spend.shifts > agitationShiftRoom(ruleset, state, spaceId)) out.push(v("agitateNoRoom", "The space cannot shift that far toward Opposition."));
  }
  return out;
}

export function agitationExecute(ctx: Exec, spaceId: string, spend: AgitationSpend): void {
  pay(ctx, FACTION.pkk, agitationCost(ctx.ruleset, ctx.state, spaceId, spend), ruleRef, spaceId);
  const remove = (marker: string, n: number): void => {
    for (let i = 0; i < n; i++) ctx.apply({ type: "removeMarker", marker, space: spaceId, side: SINGLE_FACE, ruleRef, assumptionRef: null });
  };
  remove(MARKER.coercion, spend.coercion);
  remove(MARKER.pkkHarm, spend.pkkHarm);
  if (spend.shifts > 0) ctx.apply({ type: "shiftLevel", space: spaceId, direction: "opposition", steps: spend.shifts, ruleRef, assumptionRef: null });
}

/**
 * Where the PKK may Agitate (rules 3.6.2, 1.3.3; DEC-97): a domestic space with a PKK Base or PKK
 * Control, in Rally and in Propaganda. External boxes never qualify. ERNK (rules 5.2) also lets a
 * Rally Agitate in a domestic City with a PKK Guerrilla. This is the one eligibility rule for the
 * engine, the server, the UI and the bots.
 */
export function canAgitate(ruleset: Ruleset, state: GameState, spaceId: string, opts: { readonly rally: boolean }): boolean {
  if (space(ruleset, spaceId)?.kind !== "domestic") return false;
  if (count(state, spaceId, PIECE.pkkBase) > 0 || controlOf(ruleset, state, spaceId) === FACTION.pkk) return true;
  return opts.rally && hasModifier(state, MOD.ernk) && isTerrain(ruleset, spaceId, TERRAIN.city) && count(state, spaceId, PIECE.guerrilla) > 0;
}
