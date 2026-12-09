// Shared parts of the flowchart bots (doc 49 s8, s10): the tie-break order, the board reads on one
// public projection, the engine dry runs, the Event no-op check, the check review and the player
// wrapper. S-FLOW@2 (flow-state.ts) and P-FLOW@2 (flow-pkk.ts) extend `FlowSheet`.
import type { AnyCommand, CardEffect, FactionId, GameState, JsonObject, JsonValue } from "../../engine/core/types.ts";
import { checkStandings } from "../../engine/coin/victory.ts";
import { param } from "../../engine/core/params.ts";
import { canonicalJson } from "../../engine/core/canonical.ts";
import { controlOf, count } from "../../engine/coin/ops/common.ts";
import { legalBoxes } from "../../engine/coin/sequence/ct.ts";
import { GENERATOR_VERSION, type Candidate } from "../candidates.ts";
import { determinize } from "../player-observation.ts";
import type { Choice, DecisionRequest, ObservationPlayer, SearchContext } from "../players.ts";

/** Engine transitions per decision: the dry runs of a sheet (doc 49 s10). */
export const FLOW_BUDGET = 600;

/** Shared tie-break order after Pop (doc 49 s8, rules 8.5 line 4 extended to every space). */
export const TIE: readonly string[] = ["diyarbakir-city", "western-cities", "mardin", "van-city", "sanliurfa", "mus", "diyarbakir-rural", "bingol-tunceli", "agri-igdir", "adiyaman", "elazig", "batman-city", "batman-rural", "siirt", "bitlis", "van-rural", "sirnak", "hakkari"];
export const tieIndex = (id: string): number => { const i = TIE.indexOf(id); return i < 0 ? TIE.length : i; };

export const str = (v: JsonValue | undefined): string => (typeof v === "string" ? v : "");
export const asObj = (v: unknown): JsonObject => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as JsonObject) : {});
export const choiceOf = (c: Candidate): JsonObject => asObj(c.command["choice"]);
export const objects = (v: JsonValue | undefined): JsonObject[] => (Array.isArray(v) ? v.map(asObj) : []);
export const num = (v: JsonValue | undefined): number => (typeof v === "number" ? v : 0);

/** A sheet command and its node path, for example `S1>assault` (doc 49 s10 "Why?"). */
export interface Move { readonly command: AnyCommand; readonly path: string }
export interface SaPart { action: string; locations: string[]; perLocation: Record<string, JsonObject>; timing: "before" | "after" }

/** What a search adds to a sheet move: value, ranking and the sampled line (S-FLOW@2, doc 50). */
export type SearchPart = Pick<Choice, "value" | "components" | "topAlternative" | "notes" | "ranked" | "line" | "considered"> & { readonly selectedId: string };

/** One faction's sheet on one public projection of the board. */
export abstract class FlowSheet {
  readonly s: GameState;
  protected readonly visited = new Set<string>();
  readonly notes: string[] = [];
  readonly req: DecisionRequest;
  readonly ctx: SearchContext;
  /** `board`: a projection the caller already holds (a sheet on a planned board); else one is drawn from the observation. */
  constructor(req: DecisionRequest, ctx: SearchContext, board: GameState | null = null) {
    this.req = req;
    this.ctx = ctx;
    this.s = board ?? determinize(ctx.ruleset, req.observation, ctx.rng);
  }

  get r() { return this.ctx.ruleset; }
  get me(): FactionId { return this.req.faction; }
  // ------------------------------------------------------------ board reads
  pieces = (l: string, p: string, face: string | null = null): number => count(this.s, l, p, face);
  level = (l: string): number => this.s.spaces[l]?.level ?? 0;
  pop = (l: string): number => this.r.spaces.find((x) => x.id === l)?.pop ?? 0;
  ctl = (l: string): FactionId | null => controlOf(this.r, this.s, l);
  /** Domestic spaces, highest Pop first, then the shared tie-break order. */
  rank = (ids: readonly string[]): string[] => [...ids].sort((a, b) => this.pop(b) - this.pop(a) || tieIndex(a) - tieIndex(b));
  get domestic(): string[] { return this.rank(this.r.spaces.filter((x) => x.kind === "domestic").map((x) => x.id)); }
  landLinked = (l: string): boolean => !(this.r.spaces.find((x) => x.id === l)?.tags.includes("noLandLinks") ?? false);
  get campaign(): number { return Number(/\d+/.exec(this.s.turn.campaign ?? "")?.[0] ?? 0); }
  /** From the 9th card of a 13-card Campaign pile (approximation: 5 cards or fewer are left in the pile). */
  get late(): boolean { return (this.s.deck.piles.find((p) => p.length > 0)?.length ?? 0) <= 5; } // literal-ok: doc 49 s6.1, s7.1
  /** The 2/3 rule (doc 49 s6.1, s7.1): all at 8 or less, else two thirds; a reserve is kept back. */
  static spendLimit(res: number, reserve: number): number {
    const base = res <= 8 ? res : Math.floor((res * 2) / 3); // literal-ok: doc 49 s6.1, s7.1
    return Math.max(0, Math.min(base, res - reserve));
  }

  // ------------------------------------------------------------ engine reads
  legal = (command: AnyCommand): boolean => this.ctx.engine.validate(this.ctx.ruleset, this.s, command).ok;
  /** The state after a command on the projection, or null when it is illegal or the budget is spent. */
  trial(command: AnyCommand): GameState | null {
    const result = this.ctx.budget.apply(this.r, this.s, command);
    return result?.ok === true ? result.transition.state : null;
  }
  op(box: string, op: string, locations: string[], perLocation: Record<string, JsonObject>, sa: SaPart | null = null, subActions: JsonObject[] = []): AnyCommand {
    return { type: "ChooseOperation", faction: this.me, box, plan: { op, locations, perLocation, sa, subActions } };
  }

  // ------------------------------------------------------------ Event gate helpers (doc 49 s6.2, s7.2)
  protected effects(list: readonly CardEffect[], visit: (e: CardEffect) => void): void {
    for (const e of list) {
      visit(e);
      if (e.type === "choice") for (const o of e.options) this.effects(o.effects, visit);
      else if (e.type === "conditional") { this.effects(e.then, visit); this.effects(e.else, visit); }
      else if (e.type === "forEachSpace" || e.type === "forEachPiece") this.effects(e.effects, visit);
    }
  }
  /** An Event that leaves pieces, tracks, markers and modifiers as they are does nothing: skip it (GMT sheets do the same; doc 49 s12.4). */
  changesBoard(command: AnyCommand): boolean {
    // The deck is emptied for the trial: when the bot acts second, the engine would reveal the next card and apply its Always
    // effects (05 s6), and those would make a no-op Event look effective. With no pile left, the reveal changes nothing.
    const bare: GameState = { ...this.s, deck: { ...this.s.deck, piles: this.s.deck.piles.map(() => []) } };
    const result = this.ctx.budget.apply(this.r, bare, command);
    const after = result?.ok === true ? result.transition.state : null;
    if (after === null) return false;
    this.before ??= FlowSheet.face(this.s);
    return FlowSheet.face(after) !== this.before;
  }
  private before: string | null = null;
  private static face(g: GameState): string { return canonicalJson([g.spaces, g.pools, g.tracks, g.flags, g.modifiers]); }

  // ------------------------------------------------------------ check review (doc 49 s12.5 FB-6, s13 FB-7)
  /** Who wins a victory check on `state` and the margin gap, own margin less the opponent's (09 s3: margin 0 or more and Harm 6 or less qualify; ties go to lower Harm, then the PKK). */
  checkWinner(state: GameState): { winner: string | null; diff: number } {
    const limit = param(this.r, "harm.limit", "number");
    const standings = checkStandings(this.r, state, false);
    const ranked = standings.filter((x) => x.margin >= 0 && x.harm <= limit).sort((a, b) => b.margin - a.margin || a.harm - b.harm || Number(b.faction === "pkk") - Number(a.faction === "pkk"));
    const margin = (f: string): number => standings.find((x) => x.faction === f)?.margin ?? 0;
    return { winner: ranked[0]?.faction ?? null, diff: margin(this.me) - margin(this.me === "state" ? "pkk" : "state") };
  }
  /** The card is the last one before a Propaganda round that opens with a victory check: every round but the first, the final round too (09 s3). */
  get checkAhead(): boolean {
    const next = this.s.turn.propagandaRound + 1; // propagandaRound counts the rounds done
    const final = this.r.scenarios[this.s.meta.scenarioId]?.finalRound ?? 0;
    return next >= 2 && next <= final && this.s.deck.piles.find((p) => p.length > 0)?.length === 1; // literal-ok: 09 s3 no check in round 1; only the Propaganda card is left
  }
  /** The check rows' candidate moves for the open boxes. */
  abstract checkMoves(boxes: readonly string[]): Move[];
  /**
   * Check rows. At a check card with a score in reach (own score within 8 of its threshold: two shifts in a Pop 4 space;
   * the opponent within 4), the sheet's move is kept unless another legal move changes the result of the check for the
   * better: an own win beats no result, and no result beats an opponent win.
   */
  checkReview(def: Move): Move {
    if (!this.checkAhead) return def;
    const reach = checkStandings(this.r, this.s, false).some((x) => x.score >= x.threshold - (x.faction === this.me ? 8 : 4)); // literal-ok: see above
    if (!reach) return def;
    const value = (m: Move): { rank: number; diff: number } | null => {
      const after = this.trial(m.command);
      if (after === null) return null;
      const v = this.checkWinner(after);
      return { rank: v.winner === this.me ? 2 : v.winner === null ? 1 : 0, diff: v.diff };
    };
    const first = value(def);
    let best = def;
    let bestValue = first ?? { rank: -1, diff: 0 };
    for (const m of this.checkMoves(legalBoxes(this.r, this.s, this.me))) {
      const v = value(m);
      if (v !== null && (v.rank > bestValue.rank || (v.rank === bestValue.rank && v.rank > (first?.rank ?? -1) && v.diff > bestValue.diff))) { best = m; bestValue = v; }
    }
    return best === def ? def : { ...best, path: `check>${best.path}` };
  }
}

/** The generator's first candidate (for `decline`, the decline candidate), under the node path `path`. */
export function firstOf(cands: readonly Candidate[], path: string): Move | null {
  const pick = cands.find((c) => path !== "decline" || c.family === "pivotal:decline") ?? cands[0];
  return pick === undefined ? null : { command: pick.command, path };
}

/**
 * A flowchart player: the sheet decides, and a row that the projection refuses falls back to the
 * generator's first candidate with `fallback` in the notes (doc 49 s12.5 review). A decide result
 * may carry a search part (S-FLOW@2, doc 50): its pool ID, value, ranking and line go in the Choice.
 */
export function flowPlayer(id: string, version: number, faction: FactionId, sheet: string, description: string, decide: (request: DecisionRequest, ctx: SearchContext) => { sheet: FlowSheet; move: Move | null; search?: SearchPart }, budget: number = FLOW_BUDGET): ObservationPlayer {
  const name = `${id}@${String(version)}`;
  return {
    spec: { id: name, family: id, version, faction, role: "qualified", access: "observation", params: { sheet }, generatorVersion: GENERATOR_VERSION, budget, description },
    decide(request, ctx): Choice {
      const out = decide(request, ctx);
      let move = out.move;
      let search = out.search;
      // A row built on the projection must be legal there. If not, take the generator's first play and say so.
      if (move === null || !out.sheet.legal(move.command)) {
        const fallback = request.candidates[0];
        if (fallback === undefined) throw new Error(`${name}: no candidate for ${request.kind}`);
        move = { command: fallback.command, path: "fallback" };
        search = undefined;
      }
      return { candidateId: search?.selectedId ?? `flow:${move.path}`, command: move.command, value: search?.value ?? 0, components: search?.components ?? {}, topAlternative: search?.topAlternative ?? null, notes: [`${name} ${request.kind} ${move.path}`, ...(search?.notes ?? [])], ...(search?.ranked === undefined ? {} : { ranked: search.ranked }), ...(search?.line === undefined ? {} : { line: search.line }), ...(search?.considered === undefined ? {} : { considered: search.considered }) };
    },
  };
}
