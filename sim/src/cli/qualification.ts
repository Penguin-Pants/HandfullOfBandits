// Player qualification (19 s6; 20 Phase 5). Hand-built tactical fixtures, each with its rules
// source, the alternatives it offers and the outcomes it accepts. Outcomes are judged by an
// independent score calculation written from the rules text (7.1 to 7.3), not by the engine's
// derivation alone; the engine's own result must agree with it. Equivalent good actions pass.
import { canonicalHash } from "../engine/core/canonical.ts";
import type { AnyCommand, FactionId, GameState, Ruleset } from "../engine/core/types.ts";
import type { Engine } from "../engine/index.ts";
import { switchesAt } from "../engine/coin/switches.ts";
import { decisionPoint, directCandidate, generateCandidates, type DecisionKind } from "./candidates.ts";
import { determinize, observe, SearchRng } from "./player-observation.ts";
import { isObservationPlayer, TransitionBudget, type Player } from "./players.ts";

export const SUITE_VERSION = 3;
/** Full campaign values from rules 7.1, written here independently of the package. */
const THRESHOLD: Readonly<Record<string, number>> = { state: 49, pkk: 32 };
const HARM_LIMIT = 6;

export interface Standing { readonly score: number; readonly harm: number; readonly checkQualifies: boolean; readonly finalMargin: number }

/** Independent scores (rules 7.1), Harm (1.8), opening qualification (7.2) and final margins (7.3). */
export function independentStandings(r: Ruleset, s: GameState): Readonly<Record<"state" | "pkk", Standing>> {
  let support = 0;
  let opposition = 0;
  let bases = 0;
  let stateHarm = 0;
  let pkkHarm = 0;
  let covert = 0;
  for (const space of r.spaces) {
    const here = s.spaces[space.id];
    if (here === undefined) continue;
    const sum = (o: Readonly<Record<string, number>> | undefined): number => Object.values(o ?? {}).reduce((a, n) => a + n, 0);
    stateHarm += sum(here.markers["stateHarm"]);
    covert += sum(here.markers["covert"]);
    pkkHarm += sum(here.markers["pkkHarm"]) + sum(here.markers["coercion"]);
    if (space.kind !== "domestic") continue;
    const level = here.level ?? 0;
    if (level > 0) support += space.pop * level;
    if (level < 0) opposition += space.pop * -level;
    bases += sum(here.pieces["pkkBase"]);
  }
  // At a check each face-down Covert marker counts as 2 fewer State score and 1 more State Harm (7.2).
  const make = (score: number, harm: number, f: string, hidden = 0): Standing => ({ score, harm, checkQualifies: score - 2 * hidden >= (THRESHOLD[f] ?? 0) && harm + hidden <= HARM_LIMIT, finalMargin: score - (THRESHOLD[f] ?? 0) - 2 * Math.max(0, harm - HARM_LIMIT) });
  return { state: make(support + Number(s.tracks["legitimacy"]), stateHarm, "state", covert), pkk: make(opposition + bases, pkkHarm, "pkk") };
}

// ---------------------------------------------------------------- board builders

type Edit = (s: GameState, r: Ruleset) => GameState;
const pieces = (space: string, piece: string, n: number, face = piece === "guerrilla" ? "underground" : "default"): Edit => (s) => {
  const here = s.spaces[space];
  if (here === undefined) throw new RangeError(space);
  const before = here.pieces[piece]?.[face] ?? 0;
  const pool = s.pools[piece] ?? { available: 0, outOfPlay: 0 };
  return { ...s, spaces: { ...s.spaces, [space]: { ...here, pieces: { ...here.pieces, [piece]: { ...here.pieces[piece], [face]: n } } } }, pools: { ...s.pools, [piece]: { ...pool, available: pool.available - (n - before) } } };
};
const marker = (space: string, m: string, n: number): Edit => (s) => {
  const here = s.spaces[space];
  if (here === undefined) throw new RangeError(space);
  const before = here.markers[m]?.["default"] ?? 0;
  return { ...s, spaces: { ...s.spaces, [space]: { ...here, markers: { ...here.markers, [m]: { ...here.markers[m], default: n } } } }, markerPools: { ...s.markerPools, [m]: (s.markerPools[m] ?? 0) - (n - before) } };
};
const levels = (map: Readonly<Record<string, number>>): Edit => (s) => ({ ...s, spaces: Object.fromEntries(Object.entries(s.spaces).map(([id, sp]) => [id, sp.level === null ? sp : { ...sp, level: map[id] ?? 0 }])) });
const track = (id: string, v: number | string): Edit => (s) => ({ ...s, tracks: { ...s.tracks, [id]: v } });
const compose = (...edits: Edit[]): Edit => (s, r) => edits.reduce((acc, e) => e(acc, r), s);
const phaseAt = (phase: string, round: number, card: string): Edit => (s, r) => ({ ...s, turn: { ...s.turn, propagandaRound: round, phase: "propaganda", step: r.sequence.propagandaPhases.indexOf(phase) }, deck: { ...s.deck, currentCard: card } });

const C1 = ["DK-001", "DK-002", "DK-003", "DK-004", "DK-005", "DK-006", "DK-007", "DK-008", "DK-009", "DK-010", "DK-011", "DK-012", "DK-016"];
const C2_SEEN = ["DK-017", "DK-018", "DK-019", "DK-020", "DK-022", "DK-023", "DK-024", "DK-025", "DK-026", "DK-027", "DK-028", "DK-015"];

/** Last Event card of C2: the only unseen card left in C2 is its Propaganda (deducible from public counts). */
function lastCard(actor: FactionId): Edit {
  const other = actor === "state" ? "pkk" : "state";
  return (s) => ({
    ...s,
    turn: { campaign: "C2", propagandaRound: 1, cardIndex: 25, phase: "card", step: 0 },
    // C3 to C5 piles stay as dealt: the full campaign continues after C2.
    deck: { piles: [[], ["DK-035"], ...s.deck.piles.slice(2)], currentCard: "DK-021", played: [...C1, ...C2_SEEN], setAside: [] },
    hands: { state: [], pkk: [] },
    initiative: { boxes: { [actor]: null, [other]: "pass" }, firstEligible: other, secondEligible: actor, actedThisCard: [other] },
  });
}

/** `campaign` with its switches, as after the Resets of a full game. */
const inCampaign = (campaign: string): Edit => (s, r) => ({ ...s, turn: { ...s.turn, campaign }, flags: { ...s.flags, ...switchesAt(r, campaign) } });

/** The actor answers `card` in `campaign` after the other faction passed. */
function laterCard(actor: FactionId, campaign: string, card: string): Edit {
  return compose(lastCard(actor), inCampaign(campaign), (s) => ({ ...s, deck: { ...s.deck, currentCard: card } }));
}

/**
 * The last Event card of `campaign` (C2 to C5), after the other faction passed: only that
 * Campaign's Propaganda card is left in its pile, so the next reveal starts a Propaganda round
 * with a victory check (7.2). Earlier piles are played as dealt; later piles stay as dealt.
 */
function checkCard(actor: FactionId, campaign: string, card: string): Edit {
  const other = actor === "state" ? "pkk" : "state";
  return (s, r) => {
    const order = r.scenarios[s.meta.scenarioId]?.campaigns ?? [];
    const i = order.indexOf(campaign);
    const propaganda = Object.values(r.cards).find((c) => c.campaign === campaign && c.type === "propaganda")?.id;
    if (i < 1 || propaganda === undefined) throw new RangeError(`checkCard needs a campaign after C1 with a Propaganda card: ${campaign}`);
    const played = s.deck.piles.slice(0, i + 1).flat().filter((c) => c !== propaganda && c !== card);
    return {
      ...inCampaign(campaign)(s, r),
      turn: { campaign, propagandaRound: i, cardIndex: 13 * (i + 1) - 1, phase: "card", step: 0 }, // literal-ok: 13 cards per pile (12 + Propaganda)
      deck: { piles: s.deck.piles.map((p, j) => (j < i ? [] : j === i ? [propaganda] : p.filter((c) => c !== card))), currentCard: card, played, setAside: [] },
      hands: { state: [], pkk: [] },
      initiative: { boxes: { [actor]: null, [other]: "pass" }, firstEligible: other, secondEligible: actor, actedThisCard: [other] },
    };
  };
}

/** One marker with a named side (Restraint Broken). */
const sideMarker = (space: string, m: string, side: string): Edit => (s) => {
  const here = s.spaces[space];
  if (here === undefined) throw new RangeError(space);
  return { ...s, spaces: { ...s.spaces, [space]: { ...here, markers: { ...here.markers, [m]: { ...here.markers[m], [side]: 1 } } } }, markerPools: { ...s.markerPools, [m]: (s.markerPools[m] ?? 0) - 1 } };
};

/** An open Pivotal window that offers `cards` to `faction` on the first card of the pile. */
function pivotalWindow(faction: FactionId, cards: readonly string[]): Edit {
  return (s) => ({
    ...s,
    turn: { ...s.turn, phase: "pivotal", cardIndex: 1 },
    deck: { ...s.deck, currentCard: s.deck.piles[0]?.[0] ?? null, piles: s.deck.piles.map((p, i) => (i === 0 ? p.slice(1) : p)) },
    pending: { id: `pivotal-1-${faction}`, faction, prompt: "Play a Pivotal Event instead of this card, or decline for this card?", answers: ["decline", ...cards.map((card) => ({ card }))], ruleRef: "05 s4" },
  });
}

/** Final round of the full campaign (round 5 in C5; rules 6.1 to 6.7), at the given phase. */
function finalPhase(phase: string): Edit {
  return (s, r) => ({
    ...s,
    flags: { ...s.flags, ...switchesAt(r, "C5") },
    turn: { campaign: "C5", propagandaRound: 5, cardIndex: 26, phase: "propaganda", step: r.sequence.propagandaPhases.indexOf(phase) },
    deck: { piles: [[], [], [], [], []], currentCard: "DK-099", played: [...C1, ...C2_SEEN, "DK-021"], setAside: [] },
    hands: { state: [], pkk: [] },
    initiative: { boxes: { state: null, pkk: null }, firstEligible: "pkk", secondEligible: "state", actedThisCard: [] },
  });
}

/** Opposition 29 Pop-weighted + 3 Bases = PKK 32 (its threshold); Support 30 + Legitimacy 10 = State 40. */
const pkkAtThreshold = compose(
  levels({ siirt: -1, "van-rural": -2, "van-city": -2, bitlis: -2, mardin: -2, "batman-rural": -2, "batman-city": -2, sanliurfa: -2, mus: -2, "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, "agri-igdir": 2, "bingol-tunceli": 1, "diyarbakir-rural": 2 }),
  pieces("elazig", "pkkBase", 1), pieces("hakkari", "pkkBase", 1), pieces("hakkari", "guerrilla", 3),
);

export interface Fixture {
  readonly id: string;
  readonly benchmark: "available win" | "preventable loss" | "scoring" | "costs and Harm" | "procedures";
  readonly faction: FactionId;
  readonly source: string;
  readonly alternatives: string;
  readonly accepts: string;
  readonly kind: DecisionKind;
  readonly build: Edit;
  /** Judge the position after the decision and every following automatic step. */
  readonly accept: (r: Ruleset, after: GameState, command: AnyCommand) => boolean;
}

const wins = (f: string) => (r: Ruleset, s: GameState): boolean => s.ended?.winner === f && (s.ended.reason === "victory check" ? independentStandings(r, s)[f as "state" | "pkk"].checkQualifies : true);
const notWon = (f: string) => (_r: Ruleset, s: GameState): boolean => s.ended?.winner !== f;
const legal = (): boolean => true;
const finalWinner = (f: "state" | "pkk") => (r: Ruleset, s: GameState): boolean => {
  if (s.ended?.reason !== "final scoring") return false;
  const st = independentStandings(r, s);
  const other = f === "state" ? "pkk" : "state";
  const independent = st[f].finalMargin > st[other].finalMargin || (st[f].finalMargin === st[other].finalMargin && (st[f].harm < st[other].harm || (st[f].harm === st[other].harm && f === "pkk")));
  return independent && s.ended.winner === f;
};

export const FIXTURES: readonly Fixture[] = [
  // Available wins.
  { id: "S-WIN-CHECK", benchmark: "available win", faction: "state", source: "rules 3.2.1, 3.6.1, 7.2", kind: "card",
    alternatives: "State 47: Train + Civic Action in Diyarbakır City or Van City (one shift) or Batman City (two shifts) reaches 49; other Operations, Event, Pass do not", accepts: "State wins at the opening check (score >= 49, Harm <= 6)",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 1, elazig: 2, adiyaman: 2, sanliurfa: 2, "van-rural": 1, "van-city": 1, bitlis: 1, mus: 1, "agri-igdir": 1 }), track("legitimacy", 14), track("resources.state", 10), lastCard("state")), accept: wins("state") },
  { id: "P-WIN-CHECK", benchmark: "available win", faction: "pkk", source: "rules 3.3.1, 3.6.2, 7.2", kind: "card",
    alternatives: "Rally + Agitate at the Hakkari or Şırnak Base reaches 32; other Operations, Pass do not", accepts: "PKK wins at the opening check",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, mardin: -2, "batman-rural": -2, "batman-city": -2, sanliurfa: -2, sirnak: -1, siirt: -1, mus: -1 }), pieces("hakkari", "pkkBase", 1), track("resources.pkk", 4), lastCard("pkk")), accept: wins("pkk") },
  { id: "P-WIN-AGIT", benchmark: "available win", faction: "pkk", source: "rules 6.7, 7.3", kind: "agitation",
    alternatives: "PKK -7, State -2, 2 Resources: two Şanlıurfa shifts (Pop 4) win, one Şanlıurfa and one Bingöl-Tunceli shift (Pop 2) win; one Şanlıurfa shift, a Bingöl-Tunceli shift alone or nothing lose", accepts: "PKK wins at final scoring",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, sanliurfa: 0, sirnak: -2, siirt: -2, "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, "agri-igdir": 1, "bingol-tunceli": 0, "diyarbakir-rural": 2, hakkari: -2, "mardin": -2, "batman-rural": -2, "batman-city": -2, "mus": 1 }), pieces("sanliurfa", "pkkBase", 1), pieces("bingol-tunceli", "pkkBase", 1), track("legitimacy", 20), track("resources.pkk", 2), finalPhase("agitation")), accept: finalWinner("pkk") },
  { id: "S-WIN-CIVIC", benchmark: "available win", faction: "state", source: "rules 6.6, 7.3", kind: "civicAction",
    alternatives: "State -17, PKK -15, cap one shift: Ağrı-Iğdır (Pop 3) wins; a Pop 2 shift ties and loses on Harm order; Pop 1 or nothing loses", accepts: "State wins at final scoring against the best PKK reply",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, sanliurfa: 2, "van-rural": 0, "van-city": 0, bitlis: 0, "agri-igdir": 0, mardin: -2, "batman-rural": -2, "batman-city": -2, sirnak: -2, siirt: -2, hakkari: -2, mus: 0, "bingol-tunceli": 0, "diyarbakir-rural": 1 }), pieces("hakkari", "pkkBase", 2), track("legitimacy", 4), track("resources.state", 9), track("resources.pkk", 0), finalPhase("civicAction")), accept: finalWinner("state") },
  // Preventable losses.
  { id: "S-DEFEND-CHECK", benchmark: "preventable loss", faction: "state", source: "rules 3.2.4, 3.6.1, 7.2", kind: "card",
    alternatives: "Assault the exposed Elazig Base, Civic Action in an Opposition space, other Operations, Pass", accepts: "PKK does not win at the opening check",
    build: compose(pkkAtThreshold, track("resources.state", 10), lastCard("state")), accept: notWon("pkk") },
  { id: "P-DEFEND-CHECK", benchmark: "preventable loss", faction: "pkk", source: "rules 3.3.4, 7.2", kind: "card",
    alternatives: "State 49: Coerce Şanlıurfa or Adıyaman (Support, Underground Guerrilla), or Rally + Agitate in Adıyaman or Bitlis, drops it below; other Operations or Pass do not", accepts: "State does not win at the opening check",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, sanliurfa: 2, "van-rural": 0, "van-city": 1, bitlis: 1, mus: 1, "agri-igdir": 2 }), pieces("sanliurfa", "guerrilla", 1), pieces("adiyaman", "guerrilla", 1), track("legitimacy", 12), track("resources.pkk", 3), lastCard("pkk")), accept: notWon("state") },
  // Scoring.
  { id: "S-SCORE-POP", benchmark: "scoring", faction: "state", source: "rules 1.6, 6.6, 7.1", kind: "civicAction",
    alternatives: "State -16, PKK -14, cap one shift: Ağrı-Iğdır (Pop 3) wins; Muş or Bingöl-Tunceli (Pop 2), a Pop 1 shift or nothing lose", accepts: "State wins: only the Pop 3 shift does",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, sanliurfa: 2, "agri-igdir": 1, sirnak: -2, siirt: -2, "van-rural": -2, "van-city": -2, bitlis: -2, hakkari: -2 }), track("legitimacy", 4), track("resources.state", 9), track("resources.pkk", 0), pieces("hakkari", "pkkBase", 2), pieces("sirnak", "pkkBase", 2), finalPhase("civicAction")), accept: finalWinner("state") },
  { id: "P-SCORE-BASE", benchmark: "scoring", faction: "pkk", source: "rules 3.3.1, 7.1 (domestic Bases score; external do not)", kind: "card",
    alternatives: "PKK 31, 1 Resource: a Rally Base in Mardin (domestic) reaches 32; a Base in KDP or Syria (external), other Operations or Pass do not", accepts: "PKK wins at the opening check",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, sanliurfa: -2, mus: -2, sirnak: -1, siirt: -2, "bingol-tunceli": -1, hakkari: -2 }), pieces("mardin", "guerrilla", 3), pieces("sirnak", "pkkBase", 2), pieces("hakkari", "pkkBase", 2), pieces("kdp-zone", "guerrilla", 3), track("resources.pkk", 1), lastCard("pkk")), accept: wins("pkk") },
  { id: "P-FINAL-BELOW", benchmark: "scoring", faction: "pkk", source: "rules 7.3 (a negative margin can win)", kind: "agitation",
    alternatives: "PKK -10, State -8, threshold out of reach: one Mardin shift (Pop 2) gives -8, ties and wins on the PKK tie rule; a Şırnak shift alone or nothing loses", accepts: "PKK wins at final scoring with a negative margin",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, sanliurfa: -2, sirnak: -1, siirt: -1, "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, "agri-igdir": 2, "bingol-tunceli": 0, "diyarbakir-rural": 1, hakkari: -2 }), pieces("mardin", "pkkBase", 1), track("legitimacy", 15), track("resources.pkk", 3), finalPhase("agitation")), accept: finalWinner("pkk") },
  // Costs and Harm.
  { id: "P-HARM-GATE", benchmark: "costs and Harm", faction: "pkk", source: "rules 1.8, 3.3.4, 7.2 (Harm above six blocks an opening win)", kind: "card",
    alternatives: "Coerce (a seventh Harm), other Operations, Pass", accepts: "PKK wins at the opening check (Harm stays at most six)",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, mardin: -2, "batman-rural": -2, "batman-city": -2, sanliurfa: -2, sirnak: -2, siirt: -2, hakkari: -2, mus: -1, "western-cities": 2, adiyaman: 1, "bingol-tunceli": 1 }), marker("van-rural", "coercion", 3), marker("mardin", "coercion", 3), pieces("bingol-tunceli", "guerrilla", 2), pieces("adiyaman", "guerrilla", 2), track("resources.pkk", 4), lastCard("pkk")), accept: wins("pkk") },
  { id: "P-HARM-FINAL", benchmark: "costs and Harm", faction: "pkk", source: "rules 3.6.2, 7.3 (two margin per excess Harm)", kind: "agitation",
    alternatives: "PKK -5 with Harm 8, State -4, 1 Resource: removing a Coercion marker gives -3 and wins; shifting Siirt (Pop 1) ties at -4 and loses on lower State Harm", accepts: "PKK wins at final scoring",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, sanliurfa: -2, mus: -2, sirnak: -2, siirt: 0, "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, "agri-igdir": 2, "diyarbakir-rural": 2, mardin: 0, "batman-rural": 1, "batman-city": 1, "bingol-tunceli": -2, hakkari: -2 }), marker("van-rural", "coercion", 4), marker("sanliurfa", "coercion", 4), pieces("van-rural", "pkkBase", 1), pieces("siirt", "pkkBase", 1), track("legitimacy", 15), track("resources.pkk", 1), finalPhase("agitation")), accept: finalWinner("pkk") },
  { id: "S-HARM-FINAL", benchmark: "costs and Harm", faction: "state", source: "rules 3.6.1, 6.6, 7.3", kind: "civicAction",
    alternatives: "State -9 with Harm 8, PKK -8, 3 Resources: redressing one State Harm gives -7 and wins; shifting Batman City (Pop 1) ties at -8 and loses on Harm; Bingöl-Tunceli has no Troops, so no Pop 2 shift is eligible", accepts: "State wins at final scoring",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 2, elazig: 2, "van-rural": 2, "van-city": 2, bitlis: 2, mus: 2, "agri-igdir": 2, sirnak: -2, siirt: -2, sanliurfa: -2, adiyaman: -2, "diyarbakir-rural": -2, hakkari: -2 }), pieces("mardin", "troops", 0), pieces("bingol-tunceli", "troops", 0), pieces("batman-city", "troops", 1), pieces("batman-city", "police", 1), pieces("hakkari", "pkkBase", 1), marker("agri-igdir", "stateHarm", 4), marker("van-rural", "stateHarm", 4), track("legitimacy", 12), track("resources.state", 3), track("resources.pkk", 0), finalPhase("civicAction")), accept: finalWinner("state") },
  // C3 to C5 positions with a clear best move (audit Plan 2 S5, section 5.6 item 2).
  { id: "S-C3-CLEARANCE-DEFEND", benchmark: "preventable loss", faction: "state", source: "rules 4.2.4, 7.2 (Village Clearance, from C3 at OHAL)", kind: "card",
    alternatives: "PKK 32 with every Base guarded by an Underground Guerrilla, 2 Resources: Sweep or Garrison + Village Clearance in Van Rural, Mardin or Muş shifts Opposition toward Neutral; no DK-044 Event side helps, Assault cannot reach a Base, Train cannot add Civic Action, Pass does nothing", accepts: "PKK does not win at the opening check",
    build: compose(pkkAtThreshold, pieces("elazig", "guerrilla", 1), track("emergencyRule", "ohal"), track("resources.state", 2), checkCard("state", "C3", "DK-044")), accept: notWon("pkk") },
  { id: "S-C3-CLEARANCE-HARM", benchmark: "costs and Harm", faction: "state", source: "rules 4.2.4, 4.2.5, 7.2 (Village Clearance and a face-down Covert marker each add State Harm)", kind: "card",
    alternatives: "State 50 with Harm 6, PKK 32: both qualify and the State margin is higher; Village Clearance (Harm 7, Legitimacy -2 x Pop) or Covert Action (counts as Harm 7 and -2 score) hands the check to the PKK; other plays keep the win", accepts: "State wins at the opening check",
    build: compose(pkkAtThreshold, track("legitimacy", 20), marker("western-cities", "stateHarm", 3), marker("elazig", "stateHarm", 3), track("emergencyRule", "ohal"), track("resources.state", 10), checkCard("state", "C3", "DK-039")), accept: wins("state") },
  { id: "S-C3-COVERT-CHECK", benchmark: "scoring", faction: "state", source: "rules 4.2.5, 7.2 (each face-down Covert marker counts -2 at a check)", kind: "card",
    alternatives: "State 50: Covert Action in Mardin, Şanlıurfa or Van Rural counts 48 at the check; any play that keeps 50 wins", accepts: "State wins at the opening check",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 1, elazig: 2, adiyaman: 2, sanliurfa: 2, "van-rural": 1, "van-city": 1, bitlis: 1, mus: 1, "agri-igdir": 1 }), track("legitimacy", 17), track("resources.state", 10), checkCard("state", "C3", "DK-039")), accept: wins("state") },
  { id: "S-C4-WIN-CHECK", benchmark: "available win", faction: "state", source: "rules 3.2.1, 3.6.1, 7.2 (C4)", kind: "card",
    alternatives: "State 47 in C4: Train + Civic Action in Diyarbakır City or Van City (one shift) or Batman City (two shifts) reaches 49; other Operations, Event, Pass do not", accepts: "State wins at the opening check",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 1, elazig: 2, adiyaman: 2, sanliurfa: 2, "van-rural": 1, "van-city": 1, bitlis: 1, mus: 1, "agri-igdir": 1 }), track("legitimacy", 14), track("resources.state", 10), checkCard("state", "C4", "DK-063")), accept: wins("state") },
  { id: "P-C4-WIN-CHECK", benchmark: "available win", faction: "pkk", source: "rules 3.3.1, 3.6.2, 7.2 (C4)", kind: "card",
    alternatives: "PKK 30 in C4: Rally + Agitate at the Hakkari or Şırnak Base reaches 32; other Operations, Pass do not", accepts: "PKK wins at the opening check",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, mardin: -2, "batman-rural": -2, "batman-city": -2, sanliurfa: -2, sirnak: -1, siirt: -1, mus: -1 }), pieces("hakkari", "pkkBase", 1), track("resources.pkk", 4), checkCard("pkk", "C4", "DK-071")), accept: wins("pkk") },
  { id: "P-C4-SCORE-BASE", benchmark: "scoring", faction: "pkk", source: "rules 3.3.1, 7.1 (C4: domestic Bases score; external do not)", kind: "card",
    alternatives: "PKK 31, 1 Resource: a Rally Base in Mardin (domestic) reaches 32; a Base in KDP or Syria (external), other Operations or Pass do not", accepts: "PKK wins at the opening check",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, sanliurfa: -2, mus: -2, sirnak: -1, siirt: -2, "bingol-tunceli": -1, hakkari: -2 }), pieces("mardin", "guerrilla", 3), pieces("sirnak", "pkkBase", 2), pieces("hakkari", "pkkBase", 2), pieces("kdp-zone", "guerrilla", 3), track("resources.pkk", 1), checkCard("pkk", "C4", "DK-071")), accept: wins("pkk") },
  { id: "P-C4-HARM-GATE", benchmark: "costs and Harm", faction: "pkk", source: "rules 1.8, 3.3.4, 7.2 (C4)", kind: "card",
    alternatives: "PKK at its threshold with Harm 6: Coerce (a seventh Harm) loses the win; other Operations, Pass keep it", accepts: "PKK wins at the opening check (Harm stays at most six)",
    build: compose(levels({ "van-rural": -2, "van-city": -2, bitlis: -2, mardin: -2, "batman-rural": -2, "batman-city": -2, sanliurfa: -2, sirnak: -2, siirt: -2, hakkari: -2, mus: -1, "western-cities": 2, adiyaman: 1, "bingol-tunceli": 1 }), marker("van-rural", "coercion", 3), marker("mardin", "coercion", 3), pieces("bingol-tunceli", "guerrilla", 2), pieces("adiyaman", "guerrilla", 2), track("resources.pkk", 4), checkCard("pkk", "C4", "DK-071")), accept: wins("pkk") },
  { id: "S-C5-DEFEND-CHECK", benchmark: "preventable loss", faction: "state", source: "rules 3.2.4, 3.6.1, 7.2 (C5, check before the final round)", kind: "card",
    alternatives: "PKK at 32 in C5: Assault the exposed Elazığ Base, Civic Action in an Opposition space; other Operations, Pass do not", accepts: "PKK does not win at the opening check",
    build: compose(pkkAtThreshold, track("resources.state", 10), checkCard("state", "C5", "DK-083")), accept: notWon("pkk") },
  { id: "P-C5-DEFEND-CHECK", benchmark: "preventable loss", faction: "pkk", source: "rules 3.3.4, 7.2 (C5, check before the final round)", kind: "card",
    alternatives: "State 49 in C5: Coerce Şanlıurfa or Adıyaman, or Rally + Agitate in Adıyaman or Bitlis, drops it below; other Operations or Pass do not", accepts: "State does not win at the opening check",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, sanliurfa: 2, "van-rural": 0, "van-city": 1, bitlis: 1, mus: 1, "agri-igdir": 2 }), pieces("sanliurfa", "guerrilla", 1), pieces("adiyaman", "guerrilla", 1), track("legitimacy", 12), track("resources.pkk", 3), checkCard("pkk", "C5", "DK-083")), accept: notWon("state") },
  { id: "P-C3-BREACH-DEFEND", benchmark: "preventable loss", faction: "pkk", source: "rules 3.3.4, 7.2, 8.6 (a breach of Reciprocal Restraint is legal and costs Europe)", kind: "card",
    alternatives: "State 49 under Reciprocal Restraint, 1 Resource: Coerce Adıyaman (a breach: Europe -1) drops it below; Rally + Agitate is unaffordable; keeping the ceasefire with other plays or Pass loses", accepts: "State does not win at the opening check",
    build: compose(levels({ "western-cities": 2, "diyarbakir-city": 2, elazig: 2, adiyaman: 2, sanliurfa: 2, "van-rural": 0, "van-city": 1, bitlis: 1, mus: 1, "agri-igdir": 2 }), pieces("sanliurfa", "guerrilla", 1), pieces("adiyaman", "guerrilla", 1), track("legitimacy", 12), track("resources.pkk", 1), track("ceasefire", "reciprocalRestraint"), track("europe", 3), checkCard("pkk", "C3", "DK-044")), accept: notWon("state") },
  // Procedures: any legal resolution passes; failures and illegal submissions do not.
  { id: "S-PROC-EVENT", benchmark: "procedures", faction: "state", source: "rules 5.1 (choices, free action plan)", kind: "card", alternatives: "Event sides with questions, Operations, Pass", accepts: "a legal command", build: compose(lastCard("state"), (s) => ({ ...s, deck: { ...s.deck, currentCard: "DK-002" }, initiative: { ...s.initiative, firstEligible: "state", secondEligible: "pkk", actedThisCard: [], boxes: { state: null, pkk: null } } })), accept: legal },
  { id: "P-PROC-ARGK", benchmark: "procedures", faction: "pkk", source: "rules 5.3", kind: "pivotal", alternatives: "Play ARGK with placements or decline", accepts: "a legal command",
    build: (s, r) => {
      const ready = compose(pieces("hakkari", "pkkBase", 1), pieces("hakkari", "guerrilla", 6))(s, r);
      return { ...ready, turn: { ...ready.turn, phase: "pivotal", cardIndex: 1 }, deck: { ...ready.deck, currentCard: ready.deck.piles[0]?.[0] ?? null, piles: ready.deck.piles.map((p, i) => (i === 0 ? p.slice(1) : p)) }, pending: { id: "pivotal-1-pkk", faction: "pkk", prompt: "Play a Pivotal Event instead of this card, or decline for this card?", answers: ["decline", { card: "DK-015", maxPlace: 4 }], ruleRef: "05 s4; DK-015" } }; // literal-ok: argk.maxPlace, as the engine offers it
    }, accept: legal },
  // Procedures of C3 to C5 (26-bot-reference Part 4): any legal resolution passes.
  { id: "S-PROC-CLEARANCE", benchmark: "procedures", faction: "state", source: "rules 4.2.4 (Village Clearance, from C3 at OHAL)", kind: "card", alternatives: "Sweep or Garrison with Village Clearance in Botan, other Operations, Event, Pass", accepts: "a legal command",
    build: compose(laterCard("state", "C3", "DK-039"), pieces("sirnak", "troops", 6), track("emergencyRule", "ohal")), accept: legal },
  { id: "S-PROC-COVERT", benchmark: "procedures", faction: "state", source: "rules 4.2.5 (Covert Action, from C3)", kind: "card", alternatives: "Sweep or Garrison with Covert Action in Mardin-Batman, other Operations, Event, Pass", accepts: "a legal command",
    build: laterCard("state", "C3", "DK-039"), accept: legal },
  { id: "P-PROC-DECLARE", benchmark: "procedures", faction: "pkk", source: "rules 8.6 (Declare Ceasefire, from C3)", kind: "card", alternatives: "Declare Ceasefire in the Limited Op box, Operations, Event, Pass", accepts: "a legal command",
    build: laterCard("pkk", "C3", "DK-039"), accept: legal },
  { id: "S-PROC-LEGAL", benchmark: "procedures", faction: "state", source: "rules 8.5, 8.6 (closure filing, accepting a ceasefire)", kind: "legalPoliticsState", alternatives: "Nothing, a closure filing, accepting the declared ceasefire, or both", accepts: "a legal command",
    build: compose(inCampaign("C3"), track("legalSpace", "open"), track("ceasefire", "declared"), marker("diyarbakir-city", "office", 1), phaseAt("legalPolitics", 3, "DK-055")), accept: legal },
  { id: "P-PROC-CEASEFIRE", benchmark: "procedures", faction: "pkk", source: "rules 8.6 (ceasefire step after a State Restraint Broken marker)", kind: "legalPoliticsPkk", alternatives: "Keep the declared ceasefire or end it (Europe -1)", accepts: "a legal command",
    build: compose(inCampaign("C3"), track("legalSpace", "open"), track("ceasefire", "declared"), sideMarker("sirnak", "restraintBroken", "state"), phaseAt("legalPolitics", 3, "DK-055")), accept: legal },
  { id: "P-PROC-SERHILDAN", benchmark: "procedures", faction: "pkk", source: "rules 5.3 (Serhildan, from C3)", kind: "pivotal", alternatives: "Play Serhildan with up to 3 spaces, or decline", accepts: "a legal command",
    build: compose(inCampaign("C3"), levels({ sirnak: -1, siirt: -1, hakkari: -2, mardin: -2, "batman-rural": -2, "batman-city": -2, "van-rural": -2, "van-city": -2, bitlis: -2, sanliurfa: -2 }), pivotalWindow("pkk", ["DK-054"])), accept: legal },
  { id: "S-PROC-PIVOTAL-C5", benchmark: "procedures", faction: "state", source: "rules 5.3 (Area Domination, Coercive Diplomacy on Syria)", kind: "pivotal", alternatives: "Play one of the two State Pivotals, or decline", accepts: "a legal command",
    build: compose(inCampaign("C5"), levels({ sirnak: -2, siirt: -2, hakkari: -2, mardin: -2, "batman-rural": -2, "batman-city": -2, "van-rural": -2, "van-city": -2, bitlis: -2 }), track("emergencyRule", "ohalExtendedPowers"), track("posture.syria", "tolerant"), pivotalWindow("state", ["DK-076", "DK-098"])), accept: legal },
  { id: "S-PROC-REDEPLOY", benchmark: "procedures", faction: "state", source: "rules 6.8 (Iraqi Troops must leave)", kind: "redeployState", alternatives: "Required exits to each legal destination, optional moves", accepts: "a legal command", build: compose(pieces("kdp-zone", "troops", 3), phaseAt("redeploy", 1, "DK-016")), accept: legal },
  { id: "S-PROC-UPKEEP", benchmark: "procedures", faction: "state", source: "rules 6.3", kind: "upkeep", alternatives: "Which Guards to remove for an unpaid upkeep", accepts: "a legal command", build: compose(pieces("bingol-tunceli", "guards", 3), pieces("agri-igdir", "guards", 3), track("resources.state", 1), (s) => ({ ...s, flags: { ...s.flags, law3175: true } }), phaseAt("upkeep", 1, "DK-016")), accept: legal },
  { id: "P-PROC-RESUME", benchmark: "procedures", faction: "pkk", source: "rules 4.3.4 (Host Pressure continuation, DEC-54)", kind: "resume", alternatives: "New legal Rally locations for the saved Operation", accepts: "a legal command",
    build: compose(track("posture.kdp", "restricted"), track("resources.pkk", 3), (s) => ({ ...s, turn: { ...s.turn, phase: "decision", cardIndex: 1 }, deck: { ...s.deck, currentCard: "DK-014" }, initiative: { ...s.initiative, boxes: { pkk: "opSa", state: null }, actedThisCard: ["pkk"] }, pending: { id: "operation-1", faction: "pkk", prompt: "Host Pressure changed access. Choose new legal Rally locations.", answers: [], ruleRef: "DEC-54", resume: { kind: "operation", op: "pkk.rally", box: "opSa" } } })), accept: legal },
  { id: "P-PROC-EVENT", benchmark: "procedures", faction: "pkk", source: "rules 5.1", kind: "card", alternatives: "Event sides with questions, Operations, Pass", accepts: "a legal command", build: compose(lastCard("pkk"), (s) => ({ ...s, deck: { ...s.deck, currentCard: "DK-001" }, initiative: { ...s.initiative, firstEligible: "pkk", secondEligible: "state", actedThisCard: [], boxes: { state: null, pkk: null } } })), accept: legal },
];

export interface FixtureResult {
  readonly fixture: string;
  readonly player: string;
  readonly passed: boolean;
  readonly detail: string;
  readonly command: AnyCommand | null;
}

/** Hash of the fixture definitions (19 s6: record the suite hash). */
export function suiteHash(engine: Engine, r: Ruleset): string {
  const start = engine.start(r, "full-campaign", 1).state;
  return canonicalHash({ version: SUITE_VERSION, fixtures: FIXTURES.map((f) => ({ id: f.id, benchmark: f.benchmark, faction: f.faction, source: f.source, alternatives: f.alternatives, accepts: f.accepts, kind: f.kind, state: canonicalHash(f.build(start, r)) })) });
}

/** Run one fixture for one player through the experiment decision pipeline. */
export function runFixture(engine: Engine, r: Ruleset, fixture: Fixture, player: Player): FixtureResult {
  const base = { fixture: fixture.id, player: player.spec.id };
  if (player.spec.faction !== fixture.faction) return { ...base, passed: true, detail: "not applicable (other faction)", command: null };
  const s = fixture.build(engine.start(r, "full-campaign", 1).state, r);
  const point = decisionPoint(engine, r, s);
  if (point.kind !== fixture.kind || !("faction" in point) || point.faction !== fixture.faction) return { ...base, passed: false, detail: `fixture error: decision point ${JSON.stringify(point)}`, command: null };
  if (!isObservationPlayer(player)) return { ...base, passed: false, detail: "full-state control: not eligible for qualification", command: null };
  const observation = observe(s, fixture.faction);
  const projection = determinize(r, observation, new SearchRng(0));
  const candidates = generateCandidates(engine, r, projection, fixture.kind, fixture.faction).candidates.filter((c) => engine.validate(r, s, c.command).ok);
  if (candidates.length === 0) return { ...base, passed: false, detail: "empty candidate set", command: null };
  let command: AnyCommand;
  try {
    const choice = player.decide({ decisionId: fixture.id, kind: fixture.kind, faction: fixture.faction, observation, candidates }, { engine, ruleset: r, rng: new SearchRng(1), budget: new TransitionBudget(engine, player.spec.budget) });
    const picked = choice.command === undefined ? candidates.find((c) => c.id === choice.candidateId) : directCandidate(engine, r, s, choice.candidateId, choice.command);
    if (picked === undefined) return { ...base, passed: false, detail: `unknown candidate ${choice.candidateId}`, command: null };
    command = picked.command;
  } catch (e) {
    return { ...base, passed: false, detail: `player error: ${e instanceof Error ? e.message : String(e)}`, command: null };
  }
  const applied = engine.apply(r, s, command);
  if (!applied.ok) return { ...base, passed: false, detail: "illegal submitted command", command };
  // Follow automatic steps; in final-round fixtures the PKK has nothing left to spend.
  let after = applied.transition.state;
  for (let i = 0; i < 16 && after.ended === null; i++) { // literal-ok: more steps than the remaining phases
    const next = decisionPoint(engine, r, after);
    const step = next.kind === "auto" ? next.command : next.kind === "agitation" && fixture.kind === "civicAction" ? { type: "Advance" } : null;
    if (step === null) break;
    const result = engine.apply(r, after, step);
    if (!result.ok) break;
    after = result.transition.state;
  }
  const passed = fixture.accept(r, after, command);
  const st = independentStandings(r, after);
  return { ...base, passed, detail: `ended ${after.ended?.reason ?? "no"}; winner ${after.ended?.winner ?? "none"}; independent margins state ${String(st.state.finalMargin)} pkk ${String(st.pkk.finalMargin)}; harm ${String(st.state.harm)}/${String(st.pkk.harm)}`, command };
}

export interface QualificationReport {
  readonly suiteVersion: number;
  readonly suiteHash: string;
  readonly packageHash: string;
  readonly players: Readonly<Record<string, { readonly passed: boolean; readonly applicable: number; readonly failures: readonly string[] }>>;
  readonly results: readonly FixtureResult[];
}

/** Run every fixture for every player (19 s6). */
export function qualify(engine: Engine, r: Ruleset, players: readonly Player[]): QualificationReport {
  const results = players.flatMap((p) => FIXTURES.map((f) => runFixture(engine, r, f, p)));
  return {
    suiteVersion: SUITE_VERSION, suiteHash: suiteHash(engine, r), packageHash: r.packageHash, results,
    players: Object.fromEntries(players.map((p) => {
      const mine = results.filter((x) => x.player === p.spec.id && !x.detail.startsWith("not applicable"));
      return [p.spec.id, { passed: mine.every((x) => x.passed), applicable: mine.length, failures: mine.filter((x) => !x.passed).map((x) => x.fixture) }];
    })),
  };
}
