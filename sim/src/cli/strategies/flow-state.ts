// S-FLOW@1: the flowchart State bot of doc 49 s7 (GMT Non-Player style). No search, no weights:
// numbered rows, run in order, each done as far as the engine allows. Every command is built by
// the sheet and validated on a public projection (doc 49 s10: `Choice.command`). The node path of
// the choice (for example `S1>assault`) goes in the decision notes, so "Why?" can name the row.
//
// Not in @1 (doc 49 s7, "Differences from the proposal"): the Deny row (an Event box with no
// text is not a legal command), Cross-Border, and PKK-side decisions (this is a State player).
import type { AnyCommand, Card, CardEffect, FactionId, GameState, JsonObject, JsonValue } from "../../engine/core/types.ts";
import { EMERGENCY, MARKER, TAG, TRACK } from "../../engine/coin/ops/ids.ts";
import { checkStandings } from "../../engine/coin/victory.ts";
import { param } from "../../engine/core/params.ts";
import { emergencyMoves } from "../../engine/coin/propaganda/legitimacy.ts";
import { canonicalJson } from "../../engine/core/canonical.ts";
import { neighbors } from "../../engine/core/terms.ts";
import { derive } from "../../engine/coin/derive.ts";
import { MOD } from "../../engine/coin/modifiers.ts";
import { hasModifier } from "../../engine/core/modifiers.ts";
import { controlOf, count, hasTag, isTerrain, markers, resources, terrainRate } from "../../engine/coin/ops/common.ts";
import { BOX, legalBoxes } from "../../engine/coin/sequence/ct.ts";
import { GENERATOR_VERSION, type Candidate } from "../candidates.ts";
import { determinize } from "../player-observation.ts";
import type { Choice, DecisionRequest, ObservationPlayer, SearchContext } from "../players.ts";

const ID = "S-FLOW";
const VERSION = 1;
/** Engine transitions per decision: the dry runs of the Assault and Area Domination rows (doc 49 s10). */
const BUDGET = 600;

/** Shared tie-break order after Pop (doc 49 s8, rules 8.5 line 4 extended to every space). */
const TIE: readonly string[] = ["diyarbakir-city", "western-cities", "mardin", "van-city", "sanliurfa", "mus", "diyarbakir-rural", "bingol-tunceli", "agri-igdir", "adiyaman", "elazig", "batman-city", "batman-rural", "siirt", "bitlis", "van-rural", "sirnak", "hakkari"];
const tieIndex = (id: string): number => { const i = TIE.indexOf(id); return i < 0 ? TIE.length : i; };

const AREA_DOMINATION = "DK-076";
const COERCIVE_DIPLOMACY = "DK-098";
type StateOp = "state.assault" | "state.garrison" | "state.sweep" | "state.train";

const str = (v: JsonValue | undefined): string => (typeof v === "string" ? v : "");

interface Move { readonly command: AnyCommand; readonly path: string }

/** The State sheet on one public projection of the board. */
export class Sheet {
  readonly s: GameState;
  private readonly visited = new Set<string>();
  readonly notes: string[] = [];
  readonly req: DecisionRequest;
  readonly ctx: SearchContext;
  constructor(req: DecisionRequest, ctx: SearchContext) {
    this.req = req;
    this.ctx = ctx;
    this.s = determinize(ctx.ruleset, req.observation, ctx.rng);
  }

  get r() { return this.ctx.ruleset; }
  // ------------------------------------------------------------ board reads
  pieces = (l: string, p: string, face: string | null = null): number => count(this.s, l, p, face);
  level = (l: string): number => this.s.spaces[l]?.level ?? 0;
  pop = (l: string): number => this.r.spaces.find((x) => x.id === l)?.pop ?? 0;
  ctl = (l: string): FactionId | null => controlOf(this.r, this.s, l);
  get res(): number { return resources(this.r, this.s, "state"); }
  get legitimacy(): number { return Number(this.s.tracks["legitimacy"]); }
  get covertOnMap(): number { return this.r.spaces.reduce((n, x) => n + markers(this.s, x.id, MARKER.covert), 0); }
  get law(): boolean { return this.s.flags["law3175"] === true; }
  /** Domestic spaces, highest Pop first, then the shared tie-break order. */
  rank = (ids: readonly string[]): string[] => [...ids].sort((a, b) => this.pop(b) - this.pop(a) || tieIndex(a) - tieIndex(b));
  get domestic(): string[] { return this.rank(this.r.spaces.filter((x) => x.kind === "domestic").map((x) => x.id)); }
  /** State Control now, or in a space that already has Police after Train's recruitment: at most 2 cubes from the Available supply (the sheet's own atoms; control 1.3.1: more than half of the counted pieces). */
  controllable(l: string): boolean {
    if (this.ctl(l) === "state") return true;
    if (this.pieces(l, "police") === 0) return false; // the sheet's rows start from Control and Police (doc 49 s7.4 Train row 2)
    const side = (f: FactionId): number => this.r.pieces.filter((p) => p.countsForControl && p.faction === f).reduce((n, p) => n + count(this.s, l, p.id), 0);
    const supply = (this.s.pools["troops"]?.available ?? 0) + (this.s.pools["police"]?.available ?? 0);
    return side("state") + Math.min(2, supply) > side("pkk"); // literal-ok: at most 2 recruits in one atom
  }
  landLinked = (l: string): boolean => !(this.r.spaces.find((x) => x.id === l)?.tags.includes("noLandLinks") ?? false);
  pkkBaseNear = (l: string): number => [l, ...neighbors(this.r, l)].reduce((n, x) => n + this.pieces(x, "pkkBase"), 0);
  /** The sheet's 2/3 rule (doc 49 s7.1): all at 8 or less, else two thirds; late in a Campaign keep the Propaganda Civic Action cap. */
  get spend(): number {
    const res = this.res;
    const pile = this.s.deck.piles.find((p) => p.length > 0)?.length ?? 0;
    const late = pile <= 5; // literal-ok: from the 9th card of a 13-card pile (doc 49 s7.1, approximation)
    const reserve = late ? Math.min(Math.floor(this.legitimacy / 2), 6) : 0; // literal-ok: doc 49 s7.1
    const base = res <= 8 ? res : Math.floor((res * 2) / 3); // literal-ok: doc 49 s7.1
    return Math.max(0, Math.min(base, res - reserve));
  }
  spacesFor(cost: number): number { return this.res < cost ? 0 : Math.max(1, Math.floor(this.spend / cost)); }
  get sweepCost(): number {
    const cheap = this.s.tracks["emergencyRule"] === "ohalExtendedPowers" || hasModifier(this.s, MOD.khk430);
    return cheap ? 1 : 2; // literal-ok: rules 3.2.3, DK-038
  }

  // ------------------------------------------------------------ engine reads
  legal = (command: AnyCommand): boolean => this.ctx.engine.validate(this.ctx.ruleset, this.s, command).ok;
  /** The state after a command on the projection, or null when it is illegal or the budget is spent. */
  trial(command: AnyCommand): GameState | null {
    const result = this.ctx.budget.apply(this.r, this.s, command);
    return result?.ok === true ? result.transition.state : null;
  }
  pkkPieces = (state: GameState, l: string): number => count(state, l, "guerrilla") + count(state, l, "pkkBase");
  baseCount = (state: GameState): number => this.r.spaces.reduce((n, x) => n + (x.kind === "domestic" ? count(state, x.id, "pkkBase") : 0), 0);

  op(box: string, op: string, locations: string[], perLocation: Record<string, JsonObject>, sa: { action: string; locations: string[]; perLocation: Record<string, JsonObject>; timing: "before" | "after" } | null = null, subActions: JsonObject[] = []): AnyCommand {
    return { type: "ChooseOperation", faction: "state", box, plan: { op, locations, perLocation, sa, subActions } };
  }

  // ------------------------------------------------------------ Event gate (doc 49 s7.2)
  private effects(list: readonly CardEffect[], visit: (e: CardEffect) => void): void {
    for (const e of list) {
      visit(e);
      if (e.type === "choice") for (const o of e.options) this.effects(o.effects, visit);
      else if (e.type === "conditional") { this.effects(e.then, visit); this.effects(e.else, visit); }
      else if (e.type === "forEachSpace" || e.type === "forEachPiece") this.effects(e.effects, visit);
    }
  }
  /** The State side to play, or null. Rule 7.2 item 2: a lasting State card, or one of the listed effects. */
  eventSide(card: Card): "unshaded" | "shaded" | null {
    for (const side of ["unshaded", "shaded"] as const) {
      const text = card[side];
      if (text === null || text.owner !== "state" || text.blockOnly || (text.executors !== null && !text.executors.includes("state"))) continue;
      if (card.type === "capability" || card.type === "momentum") return side;
      const seen: CardEffect[] = [];
      this.effects(text.effects, (e) => seen.push(e));
      const good = seen.some((e) => (e.type === "adjustTrack" && ((e.track === "legitimacy" && e.delta >= 1) || (e.track === "resources.state" && e.delta >= 3))) // literal-ok: doc 49 s7.2
        || (e.type === "placePieces" && ["troops", "police", "guards", "stateBase"].includes(e.piece))
        || (e.type === "shiftLevel" && e.direction === "support")
        || (e.type === "removePieces" && e.piece === "pkkBase")
        || (e.type === "freeAction" && ["state.assault", "state.sweep", "state.garrison"].includes(e.action)));
      if (good) return side;
    }
    return null;
  }

  /** An Event that leaves pieces, tracks, markers and modifiers as they are does nothing: skip it (GMT sheets do the same; doc 49 s7.2 narrowing). */
  changesBoard(command: AnyCommand): boolean {
    // The deck is emptied for the trial: when the State acts second, the engine would reveal the next card and apply its Always
    // effects (05 s6), and those would make a no-op Event look effective. With no pile left, the reveal changes nothing.
    const bare: GameState = { ...this.s, deck: { ...this.s.deck, piles: this.s.deck.piles.map(() => []) } };
    const result = this.ctx.budget.apply(this.r, bare, command);
    const after = result?.ok === true ? result.transition.state : null;
    if (after === null) return false;
    this.before ??= Sheet.face(this.s);
    return Sheet.face(after) !== this.before;
  }
  private before: string | null = null;
  private static face(g: GameState): string { return canonicalJson([g.spaces, g.pools, g.tracks, g.flags, g.modifiers]); }

  // ------------------------------------------------------------ Operations
  /** Assault (rows 1 to 3 of doc 49 s7.4). Each space is judged by a one-space dry run. */
  assault(box: string, limited: boolean): { move: Move | null; fires: boolean } {
    let liftProbes = 0; // one Air Mobility per Operation: it is probed in the first three spaces that can use it
    const probes = this.domestic.filter((l) => (this.pieces(l, "guerrilla", "active") > 0 || (this.pieces(l, "pkkBase") > 0 && this.pieces(l, "guerrilla") === 0))).flatMap((l) => {
      // Air Mobility (Op + SA only; doc 49 s7.5) is probed when the bare Assault is illegal (no Troops) or misses the S1 outcome.
      const lift = this.airlift(l, box);
      const outcome = (command: AnyCommand): { removed: number; base: boolean; restores: boolean } | null => {
        const after = this.trial(command);
        if (after === null) return null;
        return { removed: this.pkkPieces(this.s, l) - this.pkkPieces(after, l), base: this.pieces(l, "pkkBase") - count(after, l, "pkkBase") > 0, restores: this.ctl(l) !== "state" && controlOf(this.r, after, l) === "state" };
      };
      const meets = (o: { removed: number; base: boolean; restores: boolean }): boolean => o.base || (o.removed >= 2 && this.pop(l) >= 2) || o.restores; // literal-ok: doc 49 s7.3 S1
      const present = this.pieces(l, "troops") + this.pieces(l, "police") + this.pieces(l, "guards") > 0; // no State piece there: the bare Assault is illegal, so it is not probed
      const plain = present ? outcome(this.op(box, "state.assault", [l], { [l]: {} })) : null;
      const lifted = lift !== null && (plain === null || !meets(plain)) && liftProbes++ < 3 ? outcome(this.op(box, "state.assault", [l], { [l]: {} }, lift)) : null;
      const useLift = lifted !== null && (plain === null || lifted.removed > plain.removed || (meets(lifted) && !meets(plain)));
      const pick = useLift ? lifted : plain;
      if (pick === null) return [];
      const { removed, base, restores } = pick;
      return [{ l, removed, base, restores, agitation: base && this.level(l) < 0, city: isTerrain(this.r, l, "city"), lift: useLift ? lift : null }];
    });
    const key = (p: (typeof probes)[number]): number[] => [p.base ? 1 : 0, p.base && this.pop(p.l) >= 2 ? 1 : 0, p.agitation ? 1 : 0, p.restores && this.level(p.l) > 0 ? 1 : 0, p.removed, p.city ? 1 : 0, this.pop(p.l)];
    const order = probes.filter((p) => p.removed > 0).sort((a, b) => { const x = key(a); const y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return (y[i] ?? 0) - (x[i] ?? 0); return tieIndex(a.l) - tieIndex(b.l); });
    const fires = order.some((p) => p.base || (p.removed >= 2 && this.pop(p.l) >= 2) || p.restores); // literal-ok: doc 49 s7.3 S1
    if (order.length === 0) return { move: null, fires };
    const take = limited ? 1 : Math.min(3, this.spacesFor(2)); // literal-ok: doc 49 s7.4 max 3
    for (let n = Math.min(take, order.length); n >= 1; n--) {
      const chosen = order.slice(0, n);
      const lift = chosen.find((p) => p.lift !== null)?.lift ?? null; // one Air Mobility per Operation
      const locations = chosen.filter((p) => p.lift === null || p.lift === lift).map((p) => p.l);
      const command = this.op(box, "state.assault", locations, {}, lift);
      if (this.legal(command)) return { move: { command, path: lift === null ? "assault" : "assault+airlift" }, fires };
    }
    return { move: null, fires };
  }

  /** Air Mobility before an Operation in `dest`: up to 4 Troops from the largest stack with no PKK Base near (doc 49 s7.5). Op + SA only. */
  airlift(dest: string, box: string): { action: string; locations: string[]; perLocation: Record<string, JsonObject>; timing: "before" | "after" } | null {
    if (box !== BOX.opSa) return null;
    const from = this.domestic.filter((l) => l !== dest && this.pieces(l, "troops") > 1 && this.pieces(l, "pkkBase") === 0 && this.pkkBaseNear(l) === 0).sort((a, b) => this.pieces(b, "troops") - this.pieces(a, "troops"))[0];
    if (from === undefined || this.pieces(dest, "troops") >= 4) return null; // literal-ok: Air Mobility only where Troops are short (doc 49 s7.5)
    const n = Math.min(4, this.pieces(from, "troops") - 1); // literal-ok: rules 4.2.1 up to 4 Troops
    return { action: "state.air-mobility", locations: [from, dest], perLocation: { [dest]: { moves: [{ from, count: n }] } }, timing: "before" };
  }

  /** Activation capacity of a Sweep or Garrison in a space after the sheet's moves (doc 49 s7.3 S2). */
  sweepPlan(t: string, avoid: readonly string[] = []): { moves: JsonObject[]; capacity: number; air: number } {
    const under = this.pieces(t, "guerrilla", "underground");
    const here = this.pieces(t, "troops") + this.pieces(t, "police") + this.pieces(t, "guards");
    const moves: JsonObject[] = [];
    let have = here;
    for (const from of neighbors(this.r, t).filter((n) => !avoid.includes(n) && this.r.spaces.find((x) => x.id === n)?.kind === "domestic" && this.landLinked(n)).sort((a, b) => this.pieces(b, "troops") - this.pieces(a, "troops"))) {
      if (terrainRate(this.r, t, have) >= under) break;
      const keep = this.pieces(from, "stateBase") > 0 ? 1 : 0; // keep-back: the last Troop of a Base space stays
      const n = Math.min(this.pieces(from, "troops") - keep, (isTerrain(this.r, t, "mountain") ? 2 : 1) * under - have); // literal-ok: Mountain halves
      if (n > 0) { moves.push({ from, count: n }); have += n; }
    }
    // `air`: the capacity when Air Mobility (Op + SA only) first brings up to 4 Troops into the space (doc 49 s7.5).
    const lift = this.airlift(t, BOX.opSa);
    const lifted = Number(((lift?.perLocation[t]?.["moves"] ?? []) as JsonObject[])[0]?.["count"] ?? 0);
    return { moves, capacity: terrainRate(this.r, t, have), air: terrainRate(this.r, t, have + lifted) };
  }
  garrisonPlan(t: string, limited: boolean): { moves: JsonObject[]; capacity: number } {
    const under = this.pieces(t, "guerrilla", "underground");
    let police = this.pieces(t, "police"); // Garrison needs at least one real Police; Guards add strength only (rule 3.2.2)
    const guards = this.pieces(t, "guards");
    const moves: JsonObject[] = [];
    let left = 6; // literal-ok: rules 3.2.2 Police moved
    for (const from of this.domestic.filter((x) => x !== t && this.landLinked(x) && this.pieces(x, "police") > 1)) {
      // A target with no Police needs one even when nothing is there to activate (S4 replenishment, rule 3.2.2).
      if ((terrainRate(this.r, t, police + guards) >= under && police > 0) || left === 0) break;
      const want = Math.max((isTerrain(this.r, t, "mountain") ? 2 : 1) * under - police - guards, police === 0 ? 1 : 0);
      const n = Math.min(this.pieces(from, "police") - (this.pieces(from, "stateBase") > 0 ? 2 : 1), left, want);
      if (n > 0) { moves.push({ from, count: n, ...(limited ? {} : { to: t }) }); police += n; left -= n; }
    }
    return { moves, capacity: police === 0 ? 0 : terrainRate(this.r, t, police + guards) };
  }
  /** Targets of an activation row: Base spaces with Underground Guerrillas first, then the most Underground next to a Base space. */
  activationTargets(): string[] {
    const withUnder = this.domestic.filter((l) => this.landLinked(l) && this.pieces(l, "guerrilla", "underground") > 0 && this.pkkBaseNear(l) > 0); // a Base in or next to the space (doc 49 s7.4)
    const key = (l: string): number[] => [this.pieces(l, "pkkBase") > 0 ? 1 : 0, this.pkkBaseNear(l) > 0 ? 1 : 0, this.pieces(l, "guerrilla", "underground")];
    return withUnder.sort((a, b) => { const x = key(a); const y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return (y[i] ?? 0) - (x[i] ?? 0); return this.pop(b) - this.pop(a) || tieIndex(a) - tieIndex(b); });
  }
  /** S2: a Base space whose Guerrillas are all Underground and that Garrison or Sweep can activate. */
  activationFires(): { target: string; garrison: number; sweep: number } | null {
    for (const t of this.activationTargets().filter((l) => this.pieces(l, "pkkBase") > 0 && this.pieces(l, "guerrilla", "active") === 0)) {
      const garrison = this.garrisonPlan(t, false).capacity;
      const plan = this.sweepPlan(t);
      const sweep = legalBoxes(this.r, this.s, "state").includes(BOX.opSa) ? Math.max(plan.capacity, plan.air) : plan.capacity;
      if (garrison > 0 || sweep > 0) return { target: t, garrison, sweep };
    }
    return null;
  }

  sweep(box: string, limited: boolean): Move | null {
    const targets = this.activationTargets().filter((t) => { const plan = this.sweepPlan(t); return plan.capacity > 0 || (box === BOX.opSa && plan.air > 0); });
    const take = limited ? 1 : Math.min(2, Math.max(1, Math.floor(this.spend / this.sweepCost))); // literal-ok: doc 49 s7.4 up to 2 spaces
    for (let n = Math.min(take, targets.length); n >= 1; n--) {
      const chosen = targets.slice(0, n);
      const used = new Map<string, number>();
      const per: Record<string, JsonObject> = {};
      let wasted = false;
      const airTargets: string[] = []; // spaces that activate only after Air Mobility (one per Operation)
      for (const t of chosen) {
        // Sweep moves every cube before any activation: a chosen space keeps its own cubes (no move out of it), and a space left with no activation is dropped.
        const plan = this.sweepPlan(t, chosen);
        const kept = plan.moves.filter((m) => { const from = str(m["from"]); const k = Number(m["count"]); const ok = (used.get(from) ?? 0) + k <= this.pieces(from, "troops"); if (ok) used.set(from, (used.get(from) ?? 0) + k); return ok; });
        const here = this.pieces(t, "troops") + this.pieces(t, "police") + this.pieces(t, "guards");
        if (terrainRate(this.r, t, here + kept.reduce((sum, m) => sum + Number(m["count"]), 0)) <= 0) airTargets.push(t);
        per[t] = { moves: kept };
      }
      const lift = airTargets.length === 1 ? this.airlift(airTargets[0] ?? "", box) : null;
      if (airTargets.length > 1 || (airTargets.length === 1 && lift === null)) wasted = true;
      if (wasted) continue;
      const command = this.op(box, "state.sweep", chosen, per, lift);
      if (this.legal(command)) return { command, path: lift === null ? "sweep" : "sweep+airlift" };
    }
    return null;
  }

  garrison(box: string, limited: boolean): Move | null {
    // Row 1: bring Police to Controlled Pop 2+ spaces that have none. Never to or from Western Cities.
    const bare = this.domestic.filter((l) => l !== "western-cities" && this.landLinked(l) && this.pop(l) >= 2 && this.ctl(l) === "state" && this.pieces(l, "police") === 0); // literal-ok: Pop 2+ (doc 49 s7.4)
    const sources = this.domestic.filter((l) => this.landLinked(l) && this.pieces(l, "police") > 1);
    const targets = this.activationTargets();
    // Row 3 target first, so the one activation space is the best Base space; row 1 moves ride along (non-limited).
    // Row 3 (doc 49 s7.4): the Base space where the Garrison activates the most Underground Guerrillas comes first; ties keep the target order.
    const reach = new Map(targets.map((t) => [t, Math.min(this.garrisonPlan(t, limited).capacity, this.pieces(t, "guerrilla", "underground"))] as const));
    const candidates = [...targets.filter((t) => (reach.get(t) ?? 0) > 0).sort((a, b) => (reach.get(b) ?? 0) - (reach.get(a) ?? 0)), ...bare];
    for (const t of candidates) {
      const plan = this.garrisonPlan(t, limited);
      const moves: JsonObject[] = [...plan.moves];
      if (!limited) {
        let used = moves.reduce((n, m) => n + Number(m["count"]), 0);
        const taken = new Map<string, number>(moves.map((m) => [str(m["from"]), Number(m["count"])]));
        for (const to of bare.filter((b) => b !== t)) {
          const from = sources.find((x) => x !== to && x !== t && this.pieces(x, "police") - (taken.get(x) ?? 0) > (this.pieces(x, "stateBase") > 0 ? 2 : 1));
          if (from === undefined || used >= 6) break; // literal-ok: rules 3.2.2
          moves.push({ from, to, count: 1 });
          taken.set(from, (taken.get(from) ?? 0) + 1);
          used++;
        }
      }
      const command = this.op(box, "state.garrison", [t], { [t]: { moves } });
      if (this.legal(command)) return { command, path: "garrison" };
      const bare0 = this.op(box, "state.garrison", [t], { [t]: { moves: plan.moves } });
      if (this.legal(bare0)) return { command: bare0, path: "garrison" };
    }
    return null;
  }

  /** A command that is legal and costs no more than `spend`; the first space of a plan is always allowed (doc 49 s7.1). */
  fits(command: AnyCommand, first: boolean): boolean {
    const after = this.trial(command);
    this.lastLegal = after !== null;
    this.lastCost = after === null ? 0 : this.res - resources(this.r, after, "state");
    return after !== null && (first || this.lastCost <= this.spend);
  }
  /** Legality and cost of the last `fits` probe: a legal command over the limit ends a search whose probes all cost the same. */
  lastLegal = false;
  lastCost = 0;
  train(box: string, limited: boolean): Move | null {
    const cap = limited ? 1 : Math.min(3, this.spacesFor(2)); // literal-ok: doc 49 s7.4 max 3
    const picked: { l: string; atom: JsonObject }[] = [];
    // The chosen Civic Action stays in every later affordability check, so a lower row cannot crowd it out.
    let civic: JsonObject | null = null;
    let spent = 0; // cost of the plan so far: a further space (2 Resources, rules 3.2.3) that cannot fit is not probed
    const add = (l: string, atom: JsonObject): void => {
      if (picked.length >= cap || picked.some((p) => p.l === l)) return;
      if (picked.length > 0 && spent + 2 > this.spend) return; // literal-ok: Train costs 2 a space
      const spaces = [...picked.map((p) => p.l), l];
      const sub = civic !== null && spaces.includes(str(civic["space"])) ? [civic] : [];
      const probe = this.op(box, "state.train", spaces, Object.fromEntries([...picked, { l, atom }].map((p) => [p.l, p.atom])), null, sub);
      if (this.fits(probe, picked.length === 0 && sub.length === 0)) { picked.push({ l, atom }); spent = this.lastCost; }
    };
    // Western Cities with no Police: Train there first, one Police (doc 49 s7.4 Train row 2; Garrison cannot enter it).
    if (this.ctl("western-cities") === "state" && this.pieces("western-cities", "police") === 0) add("western-cities", { option: "place", troops: 0, police: 1 });
    // Row 1: a Base in the highest-Pop State-Controlled Mountain or Plain with 2+ Police and no State Base.
    for (const l of this.domestic.filter((x) => !isTerrain(this.r, x, "city") && this.ctl(x) === "state" && this.pieces(x, "police") >= 2 && this.pieces(x, "stateBase") === 0)) { add(l, { option: "base" }); if (picked.length > 0) break; }
    // Row 2: Civic Action in one space: highest Pop with Control and Police; no PKK Base next to it first; Western Cities at a tie.
    // A Base that row 1 chose counts: Train places it, then Civic Action runs on that board (Base replaces 2 Police, train.baseFromPolice).
    const baseAt = picked.find((p) => p.atom["option"] === "base")?.l;
    const civicSpaces = this.domestic.filter((l) => (isTerrain(this.r, l, "city") || this.pieces(l, "stateBase") > 0 || l === baseAt) && this.controllable(l) && this.level(l) < 2 && this.pop(l) > 0)
      .sort((a, b) => Number(this.pkkBaseNear(a) > 0) - Number(this.pkkBaseNear(b) > 0) || this.pop(b) - this.pop(a) || Number(b === "western-cities") - Number(a === "western-cities") || tieIndex(a) - tieIndex(b));
    // A legal one-shift Civic Action over the limit: the plan costs the space's Train cost (2, none for the Base space that row 1
    // already chose) plus the markers Civic Action removes. A space with at least as many markers and at least as high a Train
    // cost costs at least as much and is not probed; any other space still is.
    const load = (l: string): number => markers(this.s, l, "coercion") + markers(this.s, l, "reception") + markers(this.s, l, "stateHarm");
    const site = (l: string): number => (l === baseAt ? 0 : 2); // literal-ok: Train costs 2 a space (rules 3.2.3)
    const over: { load: number; site: number }[] = [];
    for (const l of civicSpaces) {
      if (over.some((o) => load(l) >= o.load && site(l) >= o.site)) continue;
      let spaceOver = false;
      const police = this.pieces(l, "police") - (l === baseAt ? 2 : 0); // literal-ok: train.baseFromPolice
      // A space with no Police recruits one first: Train places it, then Civic Action runs there.
      // Recruitment atoms in order of preference; a short Available supply falls to the next (trainSupply).
      const want = Math.max(0, Math.min(2, police + 2 - this.pieces(l, "troops"))); // literal-ok: Troops up to 2 over Police
      const recruit: JsonObject[] = (police === 0 ? [[0, 1]] : [[want, 0], [1, 0], [0, 1]]).filter(([tr = 0, po = 0]) => tr + po > 0 && tr <= (this.s.pools["troops"]?.available ?? 0) && po <= (this.s.pools["police"]?.available ?? 0)).map(([troops = 0, pol = 0]) => ({ option: "place", troops, police: pol })); // an atom the Available supply cannot fill is skipped without a probe
      const atoms: JsonObject[] = l === baseAt ? [{ option: "base" }] : recruit; // the chosen Base stays when Civic Action is attached
      for (const atom of atoms) {
        for (const shifts of [2, 1]) { // literal-ok: rules 3.6.1 at most two shifts
          if (this.level(l) + shifts > 2) continue; // literal-ok: Active Support
          const params = { coercion: markers(this.s, l, "coercion"), reception: markers(this.s, l, "reception"), stateHarm: markers(this.s, l, "stateHarm"), displacement: 0, shifts };
          const sub: JsonObject = { action: "civicAction", space: l, params };
          const spaces = [...picked.map((p) => p.l).filter((x) => x !== l), l];
          const per = Object.fromEntries([...picked.filter((p) => p.l !== l), { l, atom }].map((p) => [p.l, p.atom]));
          if (this.fits(this.op(box, "state.train", spaces, per, null, [sub]), false)) { civic = sub; picked.splice(0, picked.length, ...picked.filter((p) => p.l !== l)); add(l, atom); break; }
          if (shifts === 1 && this.lastLegal) spaceOver = true;
        }
        if (spaceOver) over.push({ load: load(l), site: site(l) });
        if (civic !== null || spaceOver) break;
      }
      if (civic !== null) break;
    }
    // Row 3: cubes in a City or State Base space next to the most PKK Bases (Troops up to 2 more than Police).
    for (const l of this.domestic.filter((x) => isTerrain(this.r, x, "city") || this.pieces(x, "stateBase") > 0).sort((a, b) => this.pkkBaseNear(b) - this.pkkBaseNear(a) || this.pop(b) - this.pop(a) || tieIndex(a) - tieIndex(b))) {
      if (picked.length >= cap) break;
      const police = Math.max(0, this.pieces(l, "troops") - 2 - this.pieces(l, "police") + 2) > 0 ? 1 : 0; // literal-ok: Troops up to 2 over Police
      for (const [troops, p] of [[2, police], [1, police], [0, 1]] as const) if (troops + p > 0 && troops <= (this.s.pools["troops"]?.available ?? 0) && p <= (this.s.pools["police"]?.available ?? 0)) { const before = picked.length; add(l, { option: "place", troops, police: p }); if (picked.length > before) break; }
    }
    // Row 4: Guards after Law 3175, only where upkeep stays paid.
    if (this.law && picked.length < cap) {
      const guards = this.r.spaces.reduce((n, x) => n + (x.kind === "domestic" ? this.pieces(x.id, "guards") : 0), 0);
      const room = Math.ceil((guards + 1) / 2) <= this.res - 2 * (picked.length + 1); // literal-ok: upkeep one per two Guards, Train costs 2 a space
      if (room) for (const l of this.domestic.filter((x) => !isTerrain(this.r, x, "city") && this.ctl(x) === "state" && this.pkkBaseNear(x) > 0)) { const before = picked.length; add(l, { option: "guards", count: 1 }); if (picked.length > before) break; }
    }
    if (picked.length === 0) return null;
    const locations = picked.map((p) => p.l);
    const per = Object.fromEntries(picked.map((p) => [p.l, p.atom]));
    const sub = civic !== null && locations.includes(str(civic["space"])) ? [civic] : [];
    const command = this.op(box, "state.train", locations, per, null, sub);
    if (this.legal(command)) return { command, path: sub.length > 0 ? "train+civic" : "train" };
    const bare = this.op(box, "state.train", locations, per);
    return this.legal(bare) ? { command: bare, path: "train" } : null;
  }

  // ------------------------------------------------------------ Special Activities (doc 49 s7.5)
  withSa(move: Move, box: string, op: string): Move {
    const plan = (move.command["plan"] ?? {}) as JsonObject;
    const locations = (plan["locations"] ?? []) as string[];
    const per = (plan["perLocation"] ?? {}) as Record<string, JsonObject>;
    const subActions = (plan["subActions"] ?? []) as JsonObject[];
    const baseCost = this.opCost(move);
    const tryWith = (path: string, sa: { action: string; locations: string[]; perLocation: Record<string, JsonObject>; timing: "before" | "after" }): Move | null => {
      const command = this.op(box, op, locations, per, sa, subActions);
      // A paid SA stays inside the sheet's spending limit unless it adds nothing to the Operation's cost.
      const cost = this.opCost({ command, path });
      return cost <= Math.max(this.spend, baseCost) && this.legal(command) ? { command, path: `${move.path}+${path}` } : null;
    };
    if (plan["sa"] !== null && plan["sa"] !== undefined) return move; // the Assault row already chose Air Mobility
    const spare = this.res - baseCost;
    // Village Clearance and Covert Action need Legitimacy of 10 or more, State Harm of 4 or less and at most 2 face-down Covert markers.
    // The marker limit applies to Covert Action only: Village Clearance places no Covert marker, and its Harm guard is checked after the action.
    const guarded = this.legitimacy >= 10; // literal-ok: doc 49 s7.1 guards
    const covertOk = guarded && (derive(this.r, this.s).harm["state"] ?? 0) <= 4 && this.covertOnMap < 2; // literal-ok: doc 49 s7.1 guards
    if ((op === "state.sweep" || op === "state.garrison") && covertOk) {
      // Covert Action: the last Underground Guerrilla that guards a Base in a State-Controlled space with Police.
      const covert = this.domestic.filter((l) => this.ctl(l) === "state" && this.pieces(l, "police") > 0 && this.pieces(l, "pkkBase") > 0 && this.pieces(l, "guerrilla", "underground") === 1 && markers(this.s, l, "office") === 0)[0];
      // After the Operation if the guard is still Underground; otherwise before it (a Garrison or Sweep there would activate it).
      if (covert !== undefined) for (const timing of ["after", "before"] as const) { const m = tryWith("covert", { action: "state.covert-action", locations: [covert], perLocation: {}, timing }); if (m !== null) return m; }
    }
    if ((op === "state.sweep" || op === "state.garrison") && guarded) {
      // Village Clearance (doc 49 s7.5): a Pop 1 space of the Operation with a guarded Base, to expose the guards for the next Assault.
      const exposed = this.clearanceTargets().find((l) => locations.includes(l) && this.pop(l) === 1 && this.pieces(l, "pkkBase") > 0 && this.pieces(l, "guerrilla", "underground") > 0); // literal-ok: Pop 1 (doc 49 s7.5)
      if (exposed !== undefined) {
        for (const rec of this.r.spaces.filter((x) => hasTag(this.r, x.id, TAG.receptionTarget)).map((x) => x.id)) {
          const m = tryWith("clearance", { action: "state.village-clearance", locations: [exposed], perLocation: { [exposed]: { reception: rec } }, timing: "after" });
          // Clearance adds a State Harm marker: the Harm guard of doc 49 s7.1 holds after it, not only before.
          const after = m === null ? null : this.trial(m.command);
          if (m !== null && after !== null && (derive(this.r, after).harm["state"] ?? 0) <= 4) return m; // literal-ok: doc 49 s7.1 guards
        }
      }
    }
    if (op === "state.sweep" || op === "state.assault") {
      const dest = locations.find((l) => this.r.spaces.find((x) => x.id === l)?.kind === "domestic");
      if (dest !== undefined) {
        const from = this.domestic.filter((l) => l !== dest && this.pieces(l, "troops") > 1 && this.pieces(l, "pkkBase") === 0 && this.pkkBaseNear(l) === 0 && !((per[dest]?.["moves"] ?? []) as JsonObject[]).some((m) => m["from"] === l)).sort((a, b) => this.pieces(b, "troops") - this.pieces(a, "troops"))[0];
        if (from !== undefined && this.pieces(dest, "troops") < 4) { // literal-ok: Air Mobility only where Troops are short (doc 49 s7.5)
          const n = Math.min(4, this.pieces(from, "troops") - 1); // literal-ok: rules 4.2.1 up to 4 Troops
          const m = tryWith("airlift", { action: "state.air-mobility", locations: [from, dest], perLocation: { [dest]: { moves: [{ from, count: n }] } }, timing: "before" });
          if (m !== null) return m;
        }
      }
    }
    if (spare >= 4) { // literal-ok: Diplomacy only with Resources to spare (doc 49 s7.5)
      const europe = Number(this.s.tracks["europe"]);
      const rows: string[] = [...(europe >= 4 ? ["europe"] : []), ...((this.s.tracks["posture.syria"] === "host" || this.s.tracks["posture.syria"] === "tolerant") && (this.s.spaces["syria-bekaa"]?.markers[MARKER.leadership]?.["present"] ?? 0) > 0 ? ["syria-bekaa"] : []), ...(Number(/\d+/.exec(this.s.turn.campaign ?? "")?.[0] ?? 0) >= 3 ? ["kdp-zone"] : [])]; // literal-ok: Europe 4 or 5 (rules 1.7); KDP only from C3 (doc 49 s7.5)
      for (const t of rows) { const m = tryWith(`diplomacy:${t}`, { action: "state.diplomacy", locations: [t], perLocation: {}, timing: "after" }); if (m !== null) return m; }
    }
    return move;
  }
  opCost(move: Move): number {
    const after = this.trial(move.command);
    return after === null ? 0 : this.res - resources(this.r, after, "state");
  }

  // ------------------------------------------------------------ card decision
  /** One decision on a card: Event gate, then diamonds S0 to S4, then the onEmpty chain, then Pass (doc 49 s7.2 to s7.4). */
  card(): Move { return this.checkReview(this.cardSheet()); }

  /** Who wins a victory check on `state` and by what margin gap (09 s3: margin 0 or more and Harm 6 or less qualify; ties go to lower Harm, then the PKK). */
  checkWinner(state: GameState): { winner: string | null; diff: number } {
    const limit = param(this.r, "harm.limit", "number");
    const standings = checkStandings(this.r, state, false);
    const ranked = standings.filter((x) => x.margin >= 0 && x.harm <= limit).sort((a, b) => b.margin - a.margin || a.harm - b.harm || Number(b.faction === "pkk") - Number(a.faction === "pkk"));
    const margin = (f: string): number => standings.find((x) => x.faction === f)?.margin ?? 0;
    return { winner: ranked[0]?.faction ?? null, diff: margin("state") - margin("pkk") };
  }
  /** The card is the last one before a Propaganda round that holds a victory check (after C2 to C4; C5 ends by final scoring). */
  get checkAhead(): boolean {
    const round = this.s.turn.propagandaRound;
    return round >= 1 && round <= 3 && this.s.deck.piles.find((p) => p.length > 0)?.length === 1; // literal-ok: 09 s3 checks follow C2 to C4; only the Propaganda card is left
  }
  /**
   * Check rows (doc 49 s7.7, FB-6). At a check card with a score in reach (State within 8 of its threshold: two Civic Action
   * shifts in a Pop 4 space; PKK within 4), the sheet's move is kept unless another legal move changes the result of the check
   * for the better: a State win beats no result, and no result beats a PKK win. Candidates are the sheet's own Operations,
   * a Train with one Civic Action in each eligible space (win-now row) and Garrison or Sweep with Village Clearance (defend row).
   */
  checkReview(def: Move): Move {
    if (!this.checkAhead) return def;
    const reach = checkStandings(this.r, this.s, false).some((x) => x.score >= x.threshold - (x.faction === "state" ? 8 : 4)); // literal-ok: see above
    if (!reach) return def;
    const value = (m: Move): { rank: number; diff: number } | null => {
      const after = this.trial(m.command);
      if (after === null) return null;
      const v = this.checkWinner(after);
      return { rank: v.winner === "state" ? 2 : v.winner === null ? 1 : 0, diff: v.diff };
    };
    const first = value(def);
    let best = def;
    let bestValue = first ?? { rank: -1, diff: 0 };
    const boxes = legalBoxes(this.r, this.s, "state");
    for (const m of this.checkMoves(boxes)) {
      const v = value(m);
      if (v !== null && (v.rank > bestValue.rank || (v.rank === bestValue.rank && v.rank > (first?.rank ?? -1) && v.diff > bestValue.diff))) { best = m; bestValue = v; }
    }
    return best === def ? def : { ...best, path: `check>${best.path}` };
  }
  checkMoves(boxes: readonly string[]): Move[] {
    const out: Move[] = [];
    for (const box of [BOX.opSa, BOX.opOnly, BOX.limitedOp]) {
      if (!boxes.includes(box)) continue;
      const limited = box === BOX.limitedOp; // after a PKK Op Only the State has a Limited Op: one space
      for (const m of [this.assault(box, limited).move, this.sweep(box, limited), this.garrison(box, limited), this.train(box, limited)]) {
        if (m === null) continue;
        out.push(m);
        if (box === BOX.opSa) out.push(this.withSa(m, box, str(((m.command["plan"] ?? {}) as JsonObject)["op"])));
      }
      out.push(...this.winTrains(box));
      if (box === BOX.opSa) out.push(...this.clearances(box));
    }
    return out;
  }
  /** Win-now row: Train with one recruit and Civic Action (two shifts, then one) in each space that can take it. */
  winTrains(box: string): Move[] {
    const out: Move[] = [];
    for (const l of this.domestic) {
      if (!this.controllable(l) || this.level(l) >= 2 || this.pop(l) === 0) continue; // literal-ok: Active Support
      if (!(isTerrain(this.r, l, "city") || this.pieces(l, "stateBase") > 0)) continue;
      const police = this.pieces(l, "police"); // none: recruit one first (Train places it, then Civic Action runs)
      const recruits: JsonObject[] = police === 0 ? [{ option: "place", troops: 0, police: 1 }] : [{ option: "place", troops: 1, police: 0 }, { option: "place", troops: 0, police: 1 }]; // the second is for an empty Troop supply
      for (const shifts of [2, 1]) { // literal-ok: rules 3.6.1 at most two shifts
        if (this.level(l) + shifts > 2) continue; // literal-ok: Active Support
        const sub: JsonObject = { action: "civicAction", space: l, params: { coercion: markers(this.s, l, "coercion"), reception: markers(this.s, l, "reception"), stateHarm: markers(this.s, l, "stateHarm"), displacement: 0, shifts } };
        for (const atom of recruits) out.push({ command: this.op(box, "state.train", [l], { [l]: atom }, null, [sub]), path: "train+civic" });
      }
    }
    return out;
  }
  /** Defend row: Garrison (or Sweep) in one space with Village Clearance there, which moves an Opposition space one step toward Neutral. */
  clearances(box: string): Move[] {
    const out: Move[] = [];
    if (this.legitimacy < 10) return out; // literal-ok: doc 49 s7.1 guards, as in withSa
    const receptions = this.r.spaces.filter((x) => hasTag(this.r, x.id, TAG.receptionTarget)).map((x) => x.id);
    for (const l of this.clearanceTargets()) {
      for (const op of ["state.garrison", "state.sweep"] as const) {
        if (this.res < (op === "state.sweep" ? this.sweepCost : 2)) continue; // literal-ok: rules 3.2.2 Garrison costs 2
        const found = receptions.map((rec) => this.op(box, op, [l], { [l]: { moves: [] } }, { action: "state.village-clearance", locations: [l], perLocation: { [l]: { reception: rec } }, timing: "after" })).find((c) => this.legal(c));
        const after = found === undefined ? null : this.trial(found);
        if (found !== undefined && after !== null && (derive(this.r, after).harm["state"] ?? 0) <= 4) { out.push({ command: found, path: `${op.slice("state.".length)}+clearance` }); break; } // literal-ok: State Harm guard
      }
    }
    return out;
  }
  /** Spaces where Village Clearance can act: State Control with Troops and Police in a Neutral or Opposition Mountain or Plain space with no Displacement (06 s3.4). */
  clearanceTargets(): string[] {
    return this.domestic.filter((l) => isTerrain(this.r, l, "mountain", "plain") && this.ctl(l) === "state" && this.pieces(l, "troops") > 0 && this.pieces(l, "police") > 0 && this.level(l) <= 0 && markers(this.s, l, MARKER.displacement) === 0);
  }

  cardSheet(): Move {
    const boxes = legalBoxes(this.r, this.s, "state");
    const pass: Move = { command: { type: "Pass", faction: "state" }, path: "pass" };
    const cardDef = this.s.deck.currentCard === null ? undefined : this.r.cards[this.s.deck.currentCard];
    // Event gate. The completion is the first the generator offers: card questions have no sheet rows in @1.
    if (cardDef !== undefined && boxes.includes(BOX.event)) {
      const side = this.eventSide(cardDef);
      if (side !== null) {
        const play = this.req.candidates.filter((c) => c.family === `event:${side}`).slice(0, 4).find((c) => this.changesBoard(c.command)); // literal-ok: the first four completions the generator offers
        if (play !== undefined) return { command: play.command, path: `event:${side}` };
      }
    }
    // S0: Pass when Resources cannot pay for the cheapest legal Operation.
    const cheapest = Math.min(this.sweepCost, 2); // literal-ok: rules 3.2
    const opBoxes = [BOX.opSa, BOX.opOnly, BOX.limitedOp].filter((b) => boxes.includes(b));
    if (this.res < cheapest || opBoxes.length === 0) return { ...pass, path: "S0>pass" };
    const run = (box: string, limited: boolean): Move | null => {
      this.visited.clear();
      const chain = (op: StateOp): Move | null => {
        if (this.visited.has(op)) return null;
        this.visited.add(op);
        const built = op === "state.assault" ? this.assault(box, limited).move : op === "state.sweep" ? this.sweep(box, limited) : op === "state.garrison" ? this.garrison(box, limited) : this.train(box, limited);
        if (built !== null) return built;
        // onEmpty links (doc 49 s7.4): Assault, Sweep and Train fall to Garrison; Garrison falls to Train.
        return chain(op === "state.garrison" ? "state.train" : op === "state.train" ? "state.garrison" : "state.garrison");
      };
      const assault = this.assault(box, limited);
      const act = this.activationFires();
      const trainFires = this.trainFires();
      const bare = this.bareTargets(); // S4: Western Cities by Train (no Garrison move enters it, rule 1.3.4), elsewhere by Garrison
      const start: StateOp | null = assault.fires ? "state.assault" : act !== null ? this.activationOp(act) : trainFires ? "state.train" : bare.length > 0 ? (bare[0] === "western-cities" ? "state.train" : "state.garrison") : null;
      this.visited.clear();
      if (start === null) return null;
      const why = assault.fires ? "S1" : act !== null ? "S2" : trainFires ? "S3" : "S4";
      const move = chain(start);
      return move === null ? null : { ...move, path: `${why}>${move.path}` };
    };
    // Box choice (doc 49 FB-3 option a): Op + SA when an SA row fires, else Op Only, else Limited Op.
    if (boxes.includes(BOX.opSa)) {
      const m = run(BOX.opSa, false);
      if (m !== null) {
        const op = str(((m.command["plan"] ?? {}) as JsonObject)["op"]);
        const withSa = this.withSa(m, BOX.opSa, op);
        const hasSa = ((m.command["plan"] ?? {}) as JsonObject)["sa"] != null; // an Assault row may have chosen Air Mobility already
        if (hasSa || withSa.command !== m.command) return withSa;
        if (!boxes.includes(BOX.opOnly)) return m;
      }
    }
    if (boxes.includes(BOX.opOnly)) { const m = run(BOX.opOnly, false); if (m !== null) return m; }
    if (boxes.includes(BOX.limitedOp)) { const m = run(BOX.limitedOp, true); if (m !== null) return m; }
    return { ...pass, path: "terminal-pass" };
  }
  /** S3: Train can shift a Pop 2+ space toward Support, or build a Base in a Pop 2+ Mountain or Plain. */
  trainFires(): boolean {
    return this.domestic.some((l) => this.pop(l) >= 2 && this.controllable(l) && (((isTerrain(this.r, l, "city") || this.pieces(l, "stateBase") > 0) && this.level(l) < 2) || (!isTerrain(this.r, l, "city") && this.pieces(l, "police") >= 2 && this.pieces(l, "stateBase") === 0))); // literal-ok: Pop 2+ (doc 49 s7.3 S3)
  }
  /** S2: the larger capacity wins, a tie goes to Garrison; an Operation the State cannot pay for loses (Sweep costs 1 under Extended Powers or KHK 430, Garrison 2). */
  activationOp(act: { garrison: number; sweep: number }): StateOp {
    const sweepOk = this.res >= this.sweepCost;
    const garrisonOk = this.res >= 2; // literal-ok: rules 3.2.2
    return sweepOk && (!garrisonOk || act.sweep > act.garrison) ? "state.sweep" : "state.garrison";
  }
  /** S4: a Controlled Pop 2+ space at Neutral or Support has no Police. */
  bareTargets(): string[] {
    return this.domestic.filter((l) => this.pop(l) >= 2 && this.ctl(l) === "state" && this.level(l) >= 0 && this.pieces(l, "police") === 0); // literal-ok: Pop 2+ (doc 49 s7.3 S4)
  }
  bareFires(): boolean { return this.bareTargets().length > 0; }
}

// ------------------------------------------------------------ other decisions (doc 49 s7.2 item 1, s7.6)
const asObj = (v: unknown): JsonObject => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as JsonObject) : {});
const choiceOf = (c: Candidate): JsonObject => asObj(c.command["choice"]);
const objects = (v: JsonValue | undefined): JsonObject[] => (Array.isArray(v) ? v.map(asObj) : []);
const num = (v: JsonValue | undefined): number => (typeof v === "number" ? v : 0);

function pivotal(sheet: Sheet, cands: readonly Candidate[]): Move | null {
  const plays = cands.filter((c) => c.family.startsWith("pivotal:play"));
  const diplomacy = plays.find((c) => str(c.command["card"] as JsonValue) === COERCIVE_DIPLOMACY);
  if (diplomacy !== undefined) return { command: diplomacy.command, path: "pivotal:coercive-diplomacy" };
  const domestic = sheet.domestic;
  const bases = (s: GameState): number => domestic.reduce((n, l) => n + count(s, l, "pkkBase"), 0);
  const pieces = (s: GameState): number => domestic.reduce((n, l) => n + count(s, l, "pkkBase") + count(s, l, "guerrilla"), 0);
  let best: { c: Candidate; score: number } | null = null;
  for (const c of plays.filter((x) => str(x.command["card"] as JsonValue) === AREA_DOMINATION)) {
    const after = sheet.trial(c.command);
    if (after === null) continue;
    const bases2 = bases(sheet.s) - bases(after);
    const all = pieces(sheet.s) - pieces(after);
    if ((bases2 >= 2 || all >= 4) && (best === null || all > best.score)) best = { c, score: all }; // literal-ok: doc 49 s7.2 item 1
  }
  return best === null ? null : { command: best.c.command, path: "pivotal:area-domination" };
}

function legitimacyStep(sheet: Sheet, cands: readonly Candidate[]): Move | null {
  const campaign = Number(/\d+/.exec(sheet.s.turn.campaign ?? "")?.[0] ?? 0);
  const advance = cands.find((c) => c.command.type === "Advance");
  if (campaign < 3 || advance === undefined) return advance === undefined ? null : { command: advance.command, path: "emergency:keep" }; // literal-ok: C1 and C2 keep the step (doc 49 s7.6)
  const strong = (derive(sheet.r, sheet.s).totals["totalOpposition"] ?? 0) >= 12 && sheet.legitimacy >= 12; // literal-ok: doc 49 s7.6
  const target = strong ? EMERGENCY.ohalExtendedPowers : EMERGENCY.normalizing;
  const steps = emergencyMoves(sheet.r, sheet.s);
  const current = str(sheet.s.tracks[TRACK.emergencyRule]);
  const step = steps.includes(target) ? target : current === target ? null : steps.includes(EMERGENCY.ohal) ? EMERGENCY.ohal : null;
  const pick = step === null ? advance : cands.find((c) => choiceOf(c)["emergencyStep"] === step);
  return pick === undefined ? { command: advance.command, path: "emergency:keep" } : { command: pick.command, path: step === null ? "emergency:keep" : `emergency:${step}` };
}

/** Accept a ceasefire unless a domestic Base in a Pop 2+ space would be exposed. Never file a closure case or leave (doc 49 s7.6). */
function legalPolitics(sheet: Sheet, cands: readonly Candidate[]): Move | null {
  const exposed = sheet.domestic.some((l) => sheet.pop(l) >= 2 && sheet.pieces(l, "pkkBase") > 0 && sheet.pieces(l, "guerrilla", "underground") === 0); // literal-ok: Pop 2+ (doc 49 s7.6)
  const only = (c: Candidate): JsonObject => c.command.type === "Advance" ? {} : choiceOf(c);
  const accept = cands.find((c) => { const k = only(c); return Object.keys(k).length === 1 && JSON.stringify(k["ceasefire"]) === JSON.stringify({ accept: true }); });
  const plain = cands.find((c) => Object.keys(only(c)).length === 0);
  const pick = !exposed && accept !== undefined ? accept : plain;
  return pick === undefined ? null : { command: pick.command, path: pick === accept ? "legal:accept" : "legal:pass" };
}

/** Civic Action: shifts that the PKK cannot reverse first, then highest Pop, then redress (doc 49 s7.6). */
function civicAction(sheet: Sheet, cands: readonly Candidate[]): Move | null {
  const harm = derive(sheet.r, sheet.s).harm["state"] ?? 0;
  let best: { c: Candidate; score: number } | null = null;
  for (const c of cands) {
    let score = 0;
    for (const [l, params] of Object.entries((choiceOf(c)["spaces"] ?? {}) as Record<string, JsonObject>)) {
      const shifts = num(params["shifts"]);
      const safe = sheet.pkkBaseNear(l) === 0 && sheet.ctl(l) === "state";
      score += shifts * sheet.pop(l) * (safe ? 3 : 1) + num(params["stateHarm"]) * (harm > 6 ? 4 : 1); // literal-ok: weights order the rows of doc 49 s7.6; Harm 6 is the victory limit
    }
    if (best === null || score > best.score) best = { c, score };
  }
  return best === null ? null : { command: best.c.command, path: "civic-action" };
}

/** Redeploy: Troops to State Base spaces next to the most PKK Bases, Police to Controlled spaces with none (doc 49 s7.6). */
function redeploy(sheet: Sheet, cands: readonly Candidate[]): Move | null {
  let best: { c: Candidate; score: number } | null = null;
  for (const c of cands) {
    const k = choiceOf(c);
    const score = objects(k["troops"]).reduce((n, m) => n + num(m["count"]) * sheet.pkkBaseNear(str(m["to"])), 0) + objects(k["police"]).filter((m) => sheet.pieces(str(m["to"]), "police") === 0).length * 100; // literal-ok: ranks Police rows above Troop rows
    if (best === null || score > best.score) best = { c, score };
  }
  return best === null ? null : { command: best.c.command, path: "redeploy" };
}

function other(sheet: Sheet, kind: DecisionRequest["kind"], cands: readonly Candidate[]): Move | null {
  switch (kind) {
    case "pivotal": return pivotal(sheet, cands) ?? firstOf(cands, "decline");
    case "legitimacy": return legitimacyStep(sheet, cands);
    case "legalPoliticsState": return legalPolitics(sheet, cands);
    case "civicAction": return civicAction(sheet, cands);
    case "redeployState": return redeploy(sheet, cands);
    default: return firstOf(cands, kind); // resume, upkeep: the generator's own order (doc 49 s7.6)
  }
}
function firstOf(cands: readonly Candidate[], path: string): Move | null {
  const pick = cands.find((c) => path !== "decline" || c.family === "pivotal:decline") ?? cands[0];
  return pick === undefined ? null : { command: pick.command, path };
}

/** S-FLOW@1: the NP-State flowchart (doc 49 s7). */
export function flowStatePlayer(family: string, version: number): ObservationPlayer | null {
  if (family !== ID || version !== VERSION) return null;
  return {
    spec: {
      id: `${ID}@${String(VERSION)}`, family: ID, version: VERSION, faction: "state", role: "qualified", access: "observation",
      params: { sheet: "doc 49 s7" }, generatorVersion: GENERATOR_VERSION, budget: BUDGET,
      description: "Flowchart State bot: GMT Non-Player style rows, no search (doc 49 s7).",
    },
    decide(request, ctx): Choice {
      const sheet = new Sheet(request, ctx);
      let move = request.kind === "card" ? sheet.card() : other(sheet, request.kind, request.candidates);
      // A row built on the projection must be legal there. If not, take the generator's first play and say so.
      if (move === null || !sheet.legal(move.command)) {
        const fallback = request.candidates[0];
        if (fallback === undefined) throw new Error(`${ID}@${String(VERSION)}: no candidate for ${request.kind}`);
        move = { command: fallback.command, path: "fallback" };
      }
      return { candidateId: `flow:${move.path}`, command: move.command, value: 0, components: {}, topAlternative: null, notes: [`${ID}@${String(VERSION)} ${request.kind} ${move.path}`] };
    },
  };
}
