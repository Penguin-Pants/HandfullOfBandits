# 49 Flowchart bots: proposal for a Non-Player State and a Non-Player PKK

Date: 2026-12-04. Status: `S-FLOW@1` (NP-State) is built, section 12. `P-FLOW@1` (NP-PKK) is built, section 13. Strength study, legacy controls and `P-FLOW@2`: section 14. Designer answers of 2026-12-04: simulator players only (FB-1), NP-State first (FB-2); of 2026-12-05: FB-7 to FB-9 (section 13.5). Bot priorities are design choices: section 9 lists the decisions.

Sources: GMT bot patterns in the COIN-wizard repository (`docs/research/bot-patterns/*.yaml`, README gap list G1 to G22; `docs/research/coin-analysis/games/07-colonial-twilight.md` "Non-player (bot) system"). Rules: `docs/rules/prototype-rules.md` (R4). Setup: `game-packages/kurdish-coin/0.1.0/scenarios/full-campaign.yaml`. Bot evidence: docs [21](21-scenario-a-strategies.md), [26](26-bot-reference.md), [37](37-bot-retune-v4.md), [43](43-solo-opponent-plan2.md).

## 1. Bottom line

Add two GMT-style flowchart bots: **NP-PKK** (guerrilla archetype) and **NP-State** (state archetype). Each is one coded player (`S-FLOW@1`, `P-FLOW@1`) in the simulator, written from one readable sheet. No printed sheet is planned (FB-1). Build NP-State first (FB-2).

They do not replace the search roster. They add what the roster lacks: a bot you can read, predict, run on paper and test against in seconds.

| Bot | Model sheets | Core idea for this game |
|---|---|---|
| NP-PKK | Colonial Twilight FLN (2-player, obeys the sequence), Andean Abyss FARC, A Distant Plain Taliban | Bases are the engine: build them, guard them Underground, Agitate from them, Coerce Support down, Attack only where it is safe |
| NP-State | A Distant Plain Government and Coalition | Deny PKK Bases and Control (S-CON, the strongest State style), keep Police where Civic Action pays, build income Bases, spend Legitimacy only for a Base kill |

## 2. Why new bots

The current bots search: each decision samples the hidden deck and scores up to 14 candidates per family (doc 26 Part 1).

| Gap in the current roster | Evidence | What a flowchart bot gives |
|---|---|---|
| Opaque choices | Weights and sampling hide the reason for a move | One sheet per faction that a reader can follow |
| Hard to predict | Choices come from hand-set weights; "Why?" shows values, not reasons (doc 43 S4) | A node path, for example `D2 Rally row 2` |
| Slow | v4 games take 72 to 76 s (doc 37 finding 7); `S-SEARCH@1` p95 3.9 s per decision (doc 43) | Under 50 ms per decision (target) |
| Weights not tuned for C3 to C5 | Doc 26 Part 3, last row | Campaign rows written for C3 to C5 systems |
| Narrow strategy set | Doc 26 Part 1 | A different kind of opponent: fixed priorities, no search |

## 3. What GMT bots share

Seven sheets were normalized in COIN-wizard. The same eight parts appear on all of them.

| Part | GMT form | Example |
|---|---|---|
| Event gate | Play own side if the card does one of a short list of good things; Capabilities always | FARC `event.when`; Taliban `event.when` |
| Decision diamonds | 3 or 4 yes/no tests, in order, each picks one Operation | FARC d1 Rally, d2 March, d3 Attack or Terror |
| Priority rows | Numbered rows, each done as far as possible (`mode: sequence`) | FARC Rally rows 1 to 4 |
| Linked SA | Each Operation names its SA and an if-none chain | Taliban Attack `with: ambush`, `ifNone: extort_main` |
| onEmpty | If an Operation does nothing, go to the next Operation | FARC March `onEmpty: rally` |
| Keep-back | "Leave 1(2) Underground at each Base" (gap G1, on 7 of 7 sheets) | Taliban `keep_back` |
| Resource budget | "Max 2/3 of Resources, all if under 9" (G16) | ADP Government Train |
| Propaganda rules | Agitate or Civic Action priorities; Redeploy targets | FARC `scoring`; CT FLN 8.5 |

Colonial Twilight adds two rules that fit a 2-player game well (CT 8.1, 8.4): the bot obeys the sequence-of-play limits, and it Passes at 0 Resources when only a Limited Op is open.

## 4. Archetype mapping

| This game | GMT analog | Note |
|---|---|---|
| PKK Rally (place, Base, flip) + Agitate | FARC and Taliban Rally; CT FLN Rally + Agitate | Same shape |
| PKK March | FARC and Taliban March | One step only, so route cost (G9) does not apply |
| PKK Attack + Ambush | FARC Attack + Ambush; CT FLN Attack | Attrition only when Troops are removed (3.3.3) |
| PKK Coerce | FARC Terror; CT FLN Terror | Lowers Support, never builds Opposition (as CT) |
| PKK Extort | FARC and Taliban Extort | Camps qualify (4.3.2) |
| PKK Host Pressure | Taliban Islamabad shift | A die roll that can backfire |
| PKK Strike Collaborators | CT FLN Subvert | Costs PKK Harm and Europe |
| State Train + Civic Action | ADP Government Train + Civic Action | Needs Control and Police (3.2.1) |
| State Garrison | ADP Government Patrol | Moves Police anywhere, cheap (2 total) |
| State Sweep, Assault | ADP Sweep, Assault | Separate Operations; no Sweep-then-Assault in one Op |
| State Air Mobility | ADP Coalition Air Lift, Government Transport | Free with any Op |
| State Diplomacy | No direct analog | Host and Europe tracks |
| State Village Clearance, Covert Action | ADP Eradicate (cost in reputation) | Paid in Legitimacy |

## 5. Analysis: what this map, rules and setup change

These facts change the GMT rows. Each one is checked against the rules or the setup file.

### 5.1 Rules

1. **Initiative (2.3, 2.4).** Only the First Eligible choice sets order. Op Only and Op + SA give the next card to the opponent; Event, Limited Op and Pass keep it. The responder's boxes follow the matrix in 2.3. GMT bots (except CT) ignore this. Both bots need an initiative step.
2. **Base immunity (3.2.4, 3.5).** Assault removes a PKK Base only when no Guerrilla remains, and never removes an Underground Guerrilla. One Underground Guerrilla makes a Base safe until a Sweep or Garrison finds it. This is the keep-back rule, and doc 21 P-SHIELD confirms its value.
3. **Attack risk (3.3.3).** Attack activates every Guerrilla in the space. Attrition happens only if Troops are removed. Attack against Police, Guards or Bases has no attrition. Six Guerrillas succeed on any roll.
4. **Opposition source (3.6.2, DEC-97).** Opposition comes from Agitation (needs a domestic PKK Base or PKK Control), Events and Serhildan. Coerce only lowers Support. Bases are 1 point each, but they are mainly the Agitation engine.
5. **Harm (1.8, 7.2, 7.3).** Each Coercion counts as PKK Harm. Above 6 Harm a faction cannot win at a check and loses 2 per excess point at final scoring. Reset removes one Coercion per space (6.9).
6. **State economy (2.5, 3.2, 6.2).** Every State Operation costs 2 per space (Garrison 2 total); Pass gives 2. Doc 43 shows 85 to 95% of State passes are forced at 0 or 1 Resources. Income is 8 + Legitimacy/2 + Pop of each State-Controlled Mountain or Plain with a State Base.
7. **Legitimacy counts twice (3.6.1, 7.1).** It is score, and it caps Propaganda Civic Action at half its value. Village Clearance and Covert Action cost Legitimacy.
8. **No next-card preview (1.1).** GMT rows that read the next card (G14) do not apply. The Propaganda card is always in positions 9 to 13 of a Campaign pile (10.3), and the cards left are public (2.2). From card 9 a Propaganda round can come at any time.
9. **No interleaving (2.7).** An SA goes before or after its Operation. GMT gap G12 ("pause Train to Surge") does not apply.

### 5.2 Map and setup

| Fact | Source | Effect on the bots |
|---|---|---|
| Batman hinterland: PKK Control at start, 6 land links (Siirt, Mardin, Bitlis, Muş, Diyarbakır hinterland, Batman City) | `map.yaml` links; rules 10.2 | Best first PKK Base: hub and Agitation space |
| KDP Zone: 4 Guerrillas and a Base, links to Hakkari and Şırnak | Setup | PKK reserve; March in by groups that stay at 3 or fewer with the State pieces |
| Syria-Bekaa: links to Mardin and Şanlıurfa | Setup | Şanlıurfa (Pop 4, Passive Support, 2 Police, 1 Guerrilla) is the largest swing space on the map |
| Şanlıurfa: State Control, 2 Police, Plain, no State Base | Setup | Train can build a Base there now: +4 State income per round. It costs the 2 Police that Civic Action needs |
| Ağrı-Iğdır: Pop 3, 1 Troop, 1 Police, no PKK | Setup | Second State Base target; open Opposition target for the PKK |
| Western Cities: Pop 3, no land links, no PKK Base, 5 State pieces | Rules 1.3.4 | Safest State Civic Action space. The PKK reaches it only by Rally (legal at Support there) or Events, then Coerces |
| Total domestic Pop 33 | `map.yaml` | Max Support or Opposition total 66; thresholds 49 and 32 |
| Start scores State 21, PKK 6 | Rules 10.2 | Both far from threshold; early game is build-up |

### 5.3 Simulation evidence

| Finding | Source | Effect |
|---|---|---|
| S-CON (deny PKK Bases, Control and Agitation room) is the strongest State style | Doc 43 finding 5 | NP-State leads with denial |
| P-SURV (preserve forces, convert late) beats 3 of 4 State bots; P-POL loses every game in the variant | Doc 37 finding 4 | NP-PKK has a build phase and a convert phase |
| Spending everything loses: v5 State won 19 of 64 against v4's 31 of 64 | Doc 43 finding 2 | Keep the GMT 2/3 budget rule |

## 6. NP-PKK sheet

Read top to bottom. "Base" means a PKK Base. Spaces are domestic unless a row names a camp.

### 6.1 General rules

- **Keep-back.** Never move, Extort or Attack with the last Underground Guerrilla in a domestic Base space. Keep 2 where State pieces there could activate 1 by Sweep or Garrison.
- **Budget.** Spend at most 2/3 of Resources (round down) on one action, all if Resources are 8 or less. From the 9th card of a Campaign keep 1 Resource per planned Agitation shift (max 4).
- **Harm guard.** No Coerce or Strike Collaborators if PKK Harm would go above 5.
- **Terminal Pass.** If every onEmpty link has been tried and no legal plan exists, Pass. Visit each Operation once per decision (this ends the Rally and March loop).
- **Phase.** *Build* in C1 to C3. *Convert* in C4 and C5, and in any Campaign from its 9th card if the next Propaganda round is the final one.
- **Tie-break.** Highest Pop, then the order in section 8.

### 6.2 Event gate

1. A Pivotal window is open (5.3): play **ARGK Formed** if 3 or more Active Guerrillas are in Base spaces or the phase is Convert. Play **Serhildan** if it shifts 3 spaces with total Pop 5 or more.
2. As First Eligible, or as Second Eligible after an Op + SA or Pass: take the PKK side if it is a PKK Capability or Momentum, or if it does one of these: places a Base or 2 or more Guerrillas; shifts a space toward Opposition; gives PKK Resources 2 or more or Europe +1; gives a free Attack, Rally or March; lowers Legitimacy. In Build phase, only on 1d6 = 1 to 4 for the last three tests (CT 8.4.3).
3. **Deny.** As First Eligible: if the State side is a Capability or Momentum, take the Event box (PKK side if legal, else no effect: 2.3 allows it).
4. Otherwise go to 6.3.

### 6.3 Decision diamonds

| Id | Test | Yes | No |
|---|---|---|---|
| P0 | Resources 0 and only Limited Op open | Pass | P1 |
| P1 | No ceasefire restriction, and Attack (with Ambush) removes 2 or more State pieces in a space where 6+ Guerrillas attack (FB-11; in @1 also where Ambush is possible or no Troops are present and 3+ Guerrillas attack) | Attack | P2 |
| P2 | Rally can place a Base (2+ Guerrillas, room, legal space), or Available Guerrillas are 10 or more | Rally | P3 |
| P3 | Coerce can lower Support in a space with Pop 2 or more (Harm guard holds) | Coerce | P4 |
| P4 | A Base space lacks its keep-back, or March can make a 3-Guerrilla stack for a new Base | March | Rally |

### 6.4 Operations

**Rally** (onEmpty: March; SA: Extort if Resources 2 or less, else Host Pressure if its row fires, else none)

1. Place a Base where 2+ Guerrillas stand: (a) Batman hinterland (b) a space with PKK Control (c) highest Pop.
2. At each Base: place Guerrillas to the limit (DEC-96) where the keep-back is short.
3. Flip Guerrillas Underground in Base spaces with 2+ Active Guerrillas.
4. Place 1 Guerrilla in a Neutral or Support space with Pop 2+ and no Guerrilla (Şanlıurfa, Ağrı-Iğdır first).
5. Agitate in 1 Rally space: the highest-Pop space that can shift (Convert phase: 2 shifts).

**March** (onEmpty: Rally; SA: Extort)

1. Get 1 Underground Guerrilla to each Base space short of its keep-back.
2. Get 3 Guerrillas into 1 space with room for a Base, PKK Control first.
3. From KDP Zone or Syria-Bekaa: enter Hakkari, Şırnak, Mardin or Şanlıurfa in groups that stay Underground (group plus State pieces 3 or fewer).
4. Break State Control in a Pop 2+ space at Support.

**Attack** (onEmpty: March; SA: Ambush)

1. Where Ambush applies: (a) a Police-only space (no attrition) (b) fewest Troops.
2. Where 6+ Guerrillas stand.
3. Where no Troops stand, no PKK Base stands and 3+ Guerrillas stand (a hit removes 2 pieces with no attrition, rule 3.3.3).
4. Target order: Police in a State-Controlled space at Support (stops Civic Action), then Troops, then Guards, then State Bases.

**Coerce** (onEmpty: March; SA: Strike Collaborators if Guards give State Control there, else Extort)

1. Highest Pop space at Support: Şanlıurfa and Western Cities first.
2. A Neutral space where the State has Control and Police (blocks the next Civic Action).

### 6.5 Special Activities

| SA | Rows |
|---|---|
| Extort | (1) Camps at Host or Tolerant with 2+ Underground (no Assault risk) (2) Spaces with no Troops in or adjacent (3) Stop at Resources 5 (CT 8.4.2) |
| Ambush | Rows 1 and 3 of Attack |
| Host Pressure | Only Syria or PUK at Restricted, Resources 4+. Never KDP: its odds are even (4.3.4 table) |
| Strike Collaborators | Guard spaces where removal breaks State Control in a Base or Agitation target. Harm guard |

### 6.6 Propaganda and phases

- **Agitation.** Spend 2/3 of Resources, all in the final round. Rows: (1) shifts that reach Active Opposition in Pop 2+ spaces (2) highest Pop (3) redress PKK Harm that blocks a planned shift, at any Harm total (rules 3.6.2, 8.4); also redress when Harm is above 6, to restore victory eligibility.
- **Redeploy.** Move Guerrillas so each Base space holds Pop + 1 Underground, max 3 (CT 8.5).
- **Ceasefire (C3+).** Declare (Limited Op box) if 2 or more Bases could be removed by the State's next Sweep and Assault and the PKK margin is at least the State margin. Leave Reciprocal Restraint in Convert phase if Coerce or Attack would gain more than 2 points.

## 7. NP-State sheet

### 7.1 General rules

- **Budget.** Same 2/3 rule as NP-PKK. From the 9th card keep min(Legitimacy/2, 6) Resources for Propaganda Civic Action.
- **Legitimacy guard.** No Village Clearance or Covert Action at Legitimacy below 10, or if State Harm would go above 4.
- **Covert guard.** At most 2 face-down Covert markers on the map (3 trigger exposure, 6.4 step 5).
- **Terminal Pass.** If every onEmpty link has been tried and no legal plan exists, Pass. Visit each Operation once per decision (this ends the Assault, Garrison, Train and Sweep loop).
- **Tie-break.** Highest Pop, then the order in section 8.

### 7.2 Event gate

1. Pivotal window: play **Coercive Diplomacy on Syria** at the first window where it is legal. Play **Area Domination** if it can remove 2 or more domestic Bases or 4 or more PKK pieces.
2. As First Eligible, or as Second Eligible after an Op + SA or Pass: take the State side if it is a State Capability or Momentum, or if it does one of these: Legitimacy +1 or more; State Resources +3 or more; places State pieces; shifts toward Support; removes a domestic Base; gives a free Assault, Sweep or Garrison.
3. **Deny.** As First Eligible: if the PKK side is a Capability or Momentum (ERNK, Academy, Ambush), take the Event box.
4. Otherwise go to 7.3.

### 7.3 Decision diamonds

| Id | Test | Yes | No |
|---|---|---|---|
| S0 | Resources cannot pay for the cheapest legal Operation (Sweep costs 1 under OHAL Extended Powers or KHK 430 Momentum; otherwise 2) | Pass | S1 |
| S1 | Assault removes a domestic Base, removes 2+ PKK pieces in a Pop 2+ space or restores State Control | Assault | S2 |
| S2 | A Base space has only Underground Guerrillas that Garrison or Sweep can activate | Compare activation capacity: Sweep counts Troops, Police and Guards in the space after adjacent Troops move in (rule 3.2.3); Garrison counts Police and Guards only, after up to 6 Police move in (rule 3.2.2); both halved in a Mountain. Take the larger; on a tie take Garrison | S3 |
| S3 | Train can shift a Pop 2+ space toward Support, or build a Base in a Pop 2+ Mountain or Plain | Train | S4 |
| S4 | A Controlled Pop 2+ space at Neutral or Support has no Police | Train in Western Cities; Garrison elsewhere (no Garrison move into or out of Western Cities, 1.3.4, 3.2.2) | Pass |

### 7.4 Operations

**Assault** (max 3 spaces; onEmpty: Garrison; SA: Air Mobility before, to bring Troops; Cross-Border instead if its row fires)

1. Remove domestic Bases: (a) Pop 2+ (b) Agitation spaces (Base plus Opposition).
2. Remove Active Guerrillas to restore State Control at Support.
3. Remove most Active Guerrillas, Cities first (Police count).

**Garrison** (onEmpty: Train; SA: Covert Action if its row fires, else Air Mobility)

1. Move Police so each Controlled Pop 2+ space has 1 Police: Şanlıurfa, Diyarbakır City, Van City first. Never to or from Western Cities.
2. Keep 2 Police where a Base is planned.
3. Activate in the Base space where it activates most Underground Guerrillas. A Mountain counts only if floor((Police + Guards) / 2) is 1 or more (rule 3.2.2).

**Sweep** (onEmpty: Garrison; SA: Air Mobility; Village Clearance if its row fires)

1. Bring Troops into a Base space (Mountain first, then any other terrain, rule 3.2.3) until the activation covers every Underground Guerrilla there.
2. Sweep in place where most Underground Guerrillas stand next to a Base.

**Train** (max 3 spaces; onEmpty: Garrison; SA: Diplomacy if its row fires, else Air Mobility)

1. Build a Base in the highest-Pop State-Controlled Mountain or Plain with 2 Police and no State Base (income): Şanlıurfa, then Ağrı-Iğdır.
2. Civic Action in 1 space: highest Pop with Control and Police, no PKK Base adjacent first (harder to reverse), Western Cities preferred at a tie. If Western Cities holds no Police, Train there first (recruit 1 Police).
3. Place cubes in a City or State Base space next to most PKK Bases: Troops up to 2 more than Police.
4. Guards (after Law 3175): only in a Mountain or Plain with a Base threat and only if next upkeep is paid.

### 7.5 Special Activities

| SA | Rows |
|---|---|
| Air Mobility | Up to 4 Troops from the largest stack without a PKK Base threat into the Assault or Sweep space. Rule 4.2.1 lets it accompany any State Operation, but this row names no destination for Garrison or Train |
| Diplomacy | (1) Europe at 4 or 5 (2) Syria at Host or Tolerant while Leadership is Present (3) KDP from C3 (+1) |
| Cross-Border | Only to remove a camp Base, with Disputed Harm on the map 1 or fewer |
| Covert Action | Remove the last Underground Guerrilla that guards a Base, in a State-Controlled space with Police and no Office (rule 4.2.5). It cannot remove the Guerrilla that gives PKK Control: Covert Action needs State Control first. Guards in 7.1 |
| Village Clearance | Only in a Pop 1 space with a Base, to expose its guards for the next Assault. Guards in 7.1 |

### 7.6 Propaganda and phases

- **Civic Action.** Spend to the cap: (1) shifts that cannot be reversed next round (no PKK Base or Control in or adjacent) (2) highest Pop (3) redress State Harm that blocks a planned shift, at any Harm total (rules 3.6.1, 8.4); also redress when Harm is above 6, to restore victory eligibility.
- **Emergency Rule.** C1 and C2: keep the current step. From C3 pick a target: OHAL Extended Powers if Total Opposition is 12 or more and Legitimacy is 12 or more, else Normalizing. Move one permitted step toward it each round (rule 8.2): Extended Powers to OHAL to Normalizing, or Normalizing to OHAL (costs 1 Legitimacy) to Extended Powers. Never jump two steps.
- **Legal Politics.** Never file a closure case; line 6 files on its own timer. Accept a ceasefire unless a domestic Base in a Pop 2+ space is exposed (no Guerrilla, or only Active Guerrillas).
- **Redeploy.** Troops to State Base spaces next to the most PKK Bases. Police to Controlled Pop 2+ spaces with none.
- **Upkeep.** If short, remove Guards from the lowest-Pop spaces first (existing generator order).

## 8. Shared tie-break order

GMT uses a random spaces table (CT 8.2). For testing, a fixed order is reproducible. Extend the Legal Politics line 4 order (8.5) with the Pop 1 spaces:

Diyarbakır City, Western Cities, Mardin, Van City, Şanlıurfa, Muş, Diyarbakır hinterland, Bingöl-Tunceli, Ağrı-Iğdır, Adıyaman, Elazığ, Batman City, Batman hinterland, Siirt, Bitlis, Van hinterland, Şırnak, Hakkari.

A fixed order keeps replays identical.

## 9. Decisions for the designer

| Id | Decision | Options | Recommendation |
|---|---|---|---|
| FB-1 | Primary use | (a) paper sheets (b) simulator players (c) both from one source | **Decided: (b) simulator only.** Sections 6 and 7 stay as the design source for the code |
| FB-2 | Build order | (a) NP-State first (the app's default bot seat, doc 43 B-7) (b) NP-PKK first (c) both | **Decided: (a).** The designer plays PKK against the State bot now |
| FB-3 | Initiative step | (a) Op + SA when an SA row fires, else Op Only (GMT) (b) Limited Op when the plan has 1 location and the opponent cannot pay for a 2-location Operation | (b): test it. Limited Op keeps next-card order but lets the opponent respond with Op + SA (2.3, 2.4) |
| FB-4 | Ceasefire and Emergency rows (6.6, 7.6) | As written, or simpler fixed rules | As written; they are the least certain rows |
| FB-5 | Tie-break | Fixed order, or d6 start point | Fixed order (simulator only, FB-1) |

## 10. Running in the simulator

- **Player.** New families `S-FLOW@1` and `P-FLOW@1` in `sim/src/cli/strategies/`, `access: "observation"` (no hidden information), registered in `player-registry.ts`.
- **Commands.** Build each command from the rows and check it with `engine.validate`; on failure go to the next row, as the IC-2a policy does (`sim/src/cli/play.ts`). Do not filter the generated candidates: the cap of 14 per family can drop the row's plan (doc 21).
- **Contract change (done, section 12).** Before the change, `Choice` (`sim/src/cli/players.ts`) returns only a `candidateId`, and `decideObserved` (`sim/src/cli/game-runner.ts`) and `runFixture` (`sim/src/cli/qualification.ts`) reject any ID outside the capped set. Add an optional `command` to `Choice`. `decideObserved` and `runFixture` then accept it only after `engine.validate`, record family `flow` and the node path, and keep the ID path unchanged for the search roster. Seats use `decideObserved`, so they need no separate change (doc 43). Tests: a sheet command outside the generated set runs; an invalid one is refused.
- **Why?** Record the node path (`P2 Rally row 1`) in the decision notes; `BotWhy` shows it.
- **Old pattern.** The FLOW bots do not replace the legacy controls (`S-CTRL-*`, `P-CTRL-*`, research 12 s7): keep them (section 14.1).

The simulator closes most GMT gaps that blocked the COIN-wizard model:

| GMT gap | Here |
|---|---|
| G1 keep-back, G4 Available, G7 Control | Counts from the observation |
| G2 card effect categories | Card sides carry `owner` and typed `effects` (`placePieces`, `shiftLevel`, `adjustTrack`, `freeAction`) |
| G3 "would" tests | Dry run on the engine; Attack rolls need the odds, not a sample |
| G5 player or Non-player | Seat data (doc 43 S1) |
| G9 route cost, G12 interleaving, G14 next card | Do not apply (5.1 items 8 and 9; March and Sweep move one step) |
| G16 budget | Formula in 6.1 and 7.1 |

**Acceptance (proposed).**

1. 200 full campaigns per bot with 0 rejected commands and identical replays (doc 43 s6 method).
2. Decision time p95 under 50 ms.
3. Results against `S-CON@4` and `P-SURV@4` on 50 seeds per pairing, reported with Wilson intervals. No win-rate target: these bots are readable opponents, not the strongest.
4. Qualification suite run and reported. A failed fixture is a finding, not a blocker.

## 11. Two-pass review (analysis)

Pass 1, completeness and evidence: every rule fact in section 5 cites a rule or file. The GMT patterns cite the normalized YAML files. Section 10 names the existing code it reuses and the contract change it needs.

Pass 2, challenges:

| Item | Finding | Outcome |
|---|---|---|
| "Bases are the engine" | Holds under DEC-97; a PKK with Control but no Base can still Agitate | Kept; P4 and March row 2 cover Control |
| Şanlıurfa Base for income | Trades 2 Police (Civic Action) for +4 income; not tested | Kept as row 1, flagged for test |
| Attack on Police-only spaces | No attrition is certain; success still needs die ≤ Guerrillas | Kept; P1 needs Ambush, 6+ or no Troops |
| Host Pressure never on KDP | Odds 2/6 each way (4.3.4) give zero expected gain | Kept |
| Ceasefire and Emergency rows | Based on reading the rules, no bot data | Marked as decision FB-4 (confidence low) |
| Codex review, 4 P2 findings (2026-12-04) | Rally and March `onEmpty` loop with no exit; Garrison cannot reach Western Cities; S0 ignored the 1-Resource Sweep; redress rows blocked below Harm 6 | All four fixed (three more P2 findings from the re-reviews are fixed too: Garrison Mountain row, one-step Emergency Rule moves, an Attack row for spaces with no Troops, the S2 capacity comparison, the direct-command contract change): terminal Pass rule, Western Cities by Train, S0 tests the cheapest legal Operation, redress at any Harm total when it unblocks a planned shift |
| Win rates | Not predicted | None claimed |

Confidence: high on the rule facts, medium on the archetype mapping, low on the ceasefire, Emergency Rule and initiative rows until simulated.

## 12. Build report: `S-FLOW@1` (2026-12-04)

Built from sections 7, 8 and 10. Code: `sim/src/cli/strategies/flow-state.ts`. Contract change: optional `command` on `Choice` (`players.ts`), checked by `directCandidate` (`candidates.ts`) in `decideObserved` and `runFixture`. Registered in `player-registry.ts`; listed as a seat (not the recommended one). Tests: `sim/test/flow-bot.test.ts`.

### 12.1 Result

| Check (section 10) | Result |
|:--|:--|
| 1. 200 full campaigns, 0 rejected commands, identical replays | ✅ 200 of 200 complete against `P-RANDOM@1` (State wins 199, seed 36 is a PKK win at final scoring), 0 failures, 0 fallbacks, 200 of 200 identical replays (two runs, final hashes compared; run on commit 376da57, the merge of PR 201, 2026-12-05) |
| 2. Decision time p95 under 50 ms | ✅ About 12 ms p95 on Linux (seed 2, 37 State decisions). `flow-bot.test.ts` pins p95 under 50 ms and passes on the Windows CI job (it failed at 104 ms and 54.7 ms before the probe limits). Candidate generation in the runner is not counted |
| 3. Pairings, 50 seeds, Wilson 95% | ⚠️ See 12.2 |
| 4. Qualification suite | ✅ 35 of 35 fixtures pass (check rows and Village Clearance built, 12.3) |

### 12.2 Pairings

| State bot | PKK bot | State wins | Wilson 95% | PKK wins at a check, of its wins |
|:--|:--|--:|:--|--:|
| `S-FLOW@1` | `P-RANDOM@1` | 199 of 200 | 97.2 to 99.9% | 0 of 1 (final scoring) |
| `S-FLOW@1` | `P-SURV@4` | 0 of 50 | 0 to 7.1% | 47 of 50 |
| `S-CON@4` | `P-SURV@4` | 12 of 50 | 14.3 to 37.4% | 5 of 38 |

Seeds 1 to 50, same seeds for both State bots. Linux, not Windows. The `S-CON@4` row was measured before the review fixes. Section 10 sets no win-rate target, but 50 of 50 losses (47 at a check, 3 at final scoring) is a finding. The check rows (finding 1) did not change it: `P-SURV@4` still reaches 32 by a check in most games. The sheet reacts only at a check card, so it cannot stop a PKK that is ahead before the card turns. `S-CON@4` loses 38 of 50 too, mostly at final scoring.

### 12.3 Findings

1. **No check awareness (resolved).** The win-now row, the defend row and the Village Clearance row are built (FB-6 option 3). `S-WIN-CHECK`, `S-C4-WIN-CHECK` and `S-C3-CLEARANCE-DEFEND` pass, and `flow-bot.test.ts` asserts that no fixture fails.
2. **The Event gate fires often.** Section 7.2 item 2 passes most State unshaded sides (they place pieces or shift Support). In 12 games (measured before the review fixes) the bot played an Event on 241 of about 600 State card decisions (40%). An Event that changes no piece, track, marker or flag is skipped (59 of 300 before the skip). This is the gate as written, not a coding error.
3. **Resource starvation.** State Resources were 4, 0 and 2 at the first three checkpoints of seed 1. The bot passes at S0 when Resources are below the cheapest Operation (10 of 45 decisions).

### 12.4 Differences from section 7 (narrowings)

| Item | `S-FLOW@1` |
|:--|:--|
| Cross-Border | Not built. |
| Deny (7.2 item 3) | Skipped. An Event box with no Event has no legal command. |
| Air Mobility | Only with Assault or Sweep, probed in at most 3 spaces per decision. The "else Air Mobility" links of Garrison and Train have no destination row (section 7.5), so they are skipped. The engine would allow them (rule 4.2.1). |
| Covert Action | The Agitation clause was removed from section 7.5 (Codex review, 2026-12-04): Covert Action needs State Control. |
| Village Clearance | Built as a Special Activity row (Pop 1 guarded Base space, Legitimacy 10 or more, projected Harm 4 or less) and as a check-card defend row. |
| Reserve for Civic Action | Approximated from the 9th card: the draw pile has 5 cards or fewer. |
| Event answers | The first completion the generator offers. Card questions have no sheet rows. |
| Event gate | Adds a no-op skip (finding 2). Checks only the first 4 completions the generator offers (time limit). |
| Box choice | FB-3 option (a) only. |
| Garrison row 2 (keep 2 Police for a planned Base) | Folded into the keep-back rule: 2 Police stay in a State Base space. |

### 12.5 Decision for the designer

**FB-6. Check rows for the State sheet.** Decided by the designer: option 3, "Also add Village Clearance". Built: a win-now row (Train + Civic Action when the State is within reach of 49 at a check card), a defend row (Assault or Sweep when the PKK is within reach of 32) and the Village Clearance row. Result in 12.1 and 12.2: fixtures 35 of 35, but no win against `P-SURV@4`.

Two-pass review of the code: one decision path per kind; every sheet command is validated on the projection and again on the live state; a failed projection check falls back to the first generated candidate and records `fallback` in the notes (0 in 200 games).

## 13. Build report: `P-FLOW@1` (2026-12-05)

Built from sections 6, 8 and 10. Code: `sim/src/cli/strategies/flow-pkk.ts`. The parts both sheets use (tie-break, board reads, dry runs, Event no-op check, check review, player wrapper) moved to `flow-common.ts`; `S-FLOW@1` replays were unchanged by the move (22 of 22 final hashes identical). Registered in `player-registry.ts`; listed as a seat (not the recommended one). Tests: `sim/test/flow-pkk.test.ts`, one test per sheet row, each with a control board and a mutation check.

### 13.1 Result

| Check (section 10) | Result |
|:--|:--|
| 1. 200 full campaigns, 0 rejected commands, identical replays | ✅ 200 of 200 complete against `S-RANDOM@1` (PKK wins 200: 192 at a check, 8 at final scoring), 0 failures, 0 fallbacks, 200 of 200 identical replays (two runs, final hashes compared; code of commit 4717d51, the merge of PR 203, 2026-12-05) |
| 2. Decision time p95 under 50 ms | ✅ 8.2 ms p95 on Linux (10 games against `S-RANDOM@1`, 616 PKK decisions), 7.4 ms against `S-FLOW@1`. `flow-pkk.test.ts` pins p95 under 50 ms. Candidate generation in the runner is not counted |
| 3. Pairings, 50 seeds, Wilson 95% | ⚠️ See 13.2 |
| 4. Qualification suite | ✅ 35 of 35 fixtures pass, `P-C5-DEFEND-CHECK` after finding 2 |

### 13.2 Pairings

| State bot | PKK bot | PKK wins | Wilson 95% | PKK wins at a check, of its wins |
|:--|:--|--:|:--|--:|
| `S-RANDOM@1` | `P-FLOW@1` | 200 of 200 | 98.1 to 100% | 192 of 200 |
| `S-CON@4` | `P-FLOW@1` | 24 of 50 | 34.8 to 61.5% | 0 of 24 (final scoring) |
| `S-FLOW@1` | `P-FLOW@1` | 45 of 50 | 78.6 to 95.7% | 17 of 45 |

Seeds 1 to 50 (1 to 200 against `S-RANDOM@1`). Linux, not Windows. 0 fallbacks in all 300 games. Section 10 sets no win-rate target. For comparison, `P-SURV@4` wins 38 of 50 against `S-CON@4` (62.6 to 85.7%, 12.2, measured before the `S-CON@4` review fixes): see finding 7.

### 13.3 Findings

1. **Pass at Resources 0 with a plan in reach (fixed).** The sheet tested each plan against the Resources on the track, so at 0 it passed although an Extort before the Operation could pay for it (DEC-16). In 3 games against `S-RANDOM@1` it passed 9 times at the end of the chain. Fix: when no Op + SA plan is affordable, Extort goes first (its rows, 6.5) and the sheet plans again on the board after it. Path suffix `+extort-first`. 4 terminal Passes remain in those games: in each, no space met the Extort rows.
2. **The check rows missed the final round's check (fixed, both bots).** A victory check opens every Propaganda round but the first (research 09 s3), the final round too. `checkAhead` stopped after C4, so the last card of C5 got no check rows. `P-C5-DEFEND-CHECK` failed. Fixed in `flow-common.ts`; the 22 `S-FLOW@1` replays above are unchanged.
3. **The Event gate fires often.** Section 6.2 item 2 passes 19 PKK sides always, 38 more on 1d6 = 1 to 4 in Build and always in Convert, and every Capability and Momentum. In 3 games against `S-RANDOM@1` the bot played an Event on 63 of 126 card decisions (50%). This is the gate as written.
4. **An Event could break a ceasefire (fixed, PR 203 review).** The gate took the first completion that changed the board, so a free Attack in an Event (DK-052 shaded) could end a ceasefire outside the check rows (FB-9). The gate now skips a completion that ends a ceasefire or places a Restraint Broken marker.
5. **Review round 2 (fixed, PR 203).** (a) The Event gate also skips a free action that takes a Base space below its keep-back (FB-8). (b) Attack row 1 takes only as many spaces as Ambush can; a further space must meet row 2 or 3. (c) March row 4 takes the first Support space that adjacent Guerrillas can reach, not only the first in the order. (d) The win-now Rally may flip a space whose Guerrillas are all Underground (FB-7).
6. **Host Pressure is rare.** Rally rows 2 and 4 usually spend the limit before the SA row runs, and a paid SA stays inside the limit (as `S-FLOW@1`).
7. **Weaker than the search roster against `S-CON@4`.** `P-FLOW@1` wins 24 of 50 against `S-CON@4`, all at final scoring; `P-SURV@4` wins 38 of 50. The intervals barely miss each other (34.8 to 61.5% and 62.6 to 85.7%), and the `P-SURV@4` row is older. Against the sheet bot `S-FLOW@1` it wins 45 of 50. The sheet is a readable opponent, not the strongest one (section 1), so this is a finding, not a defect.

### 13.4 Differences from section 6 (narrowings)

| Item | `P-FLOW@1` |
|:--|:--|
| Deny (6.2 item 3) | Covered by item 2: every Capability and Momentum card has a PKK side that passes it (tested). |
| Event answers | The first of the first 4 completions the generator offers that changes the board. Card questions have no sheet rows. |
| Extort first | Only when no Op + SA plan is affordable (finding 1). That plan has no Strike Collaborators, and an Attack takes Extort when Ambush cannot be paid. |
| Host Pressure | With Rally only, after the Operation. |
| Strike Collaborators | With Coerce only (6.4). |
| Phase from the 9th card | Approximated: the draw pile has 5 cards or fewer (as 12.4). |
| Declare exposure | A Base is exposed when the State pieces in its space plus the Troops next to it can activate all its Underground Guerrillas (terrain rate). No Assault odds. |
| Leave Reciprocal Restraint | Coerce gain only: a Pop 3+ space at Support with an Underground Guerrilla. The Attack gain is not modeled. |
| Final Agitation | The sheet's allocation, unless a generated allocation gives a better final result (FB-7). |
| ARGK Formed | Own placements, one at a time to the Base space furthest below Pop + 1 (max 3); else the generator's play. |
| Serhildan | The completion that shifts the most Pop; played when it shifts 3 spaces with Pop 5 or more. |
| Box choice | FB-3 option (a) only. |
| Resume decisions | The generator's first candidate. |

### 13.5 Decisions for the designer (answered 2026-12-05)

| Id | Decision | Answer |
|---|---|---|
| FB-7 | Check rows for the PKK sheet | As FB-6: at a check card with a score in reach, keep the sheet move unless a better check result exists. Candidates: the sheet's Operations, Rally + Agitate in each space that can Agitate (win now), Coerce in each Support space (defend). The final Agitation takes the allocation with the best final margin |
| FB-8 | Keep-back scope | Every action that activates a Guerrilla: March, Attack, Ambush, Coerce, Extort and Strike. Attack skips a Base space that still holds an Underground Guerrilla |
| FB-9 | Ceasefire rows | As written (6.6). The sheet rows never breach a ceasefire: a forbidden action falls through to the next row. Only the check rows may breach |
| Triage | Review findings | Fix only an illegal command, a crash, a non-identical replay or a clear contradiction of a sheet row. Log other findings here as narrowings. Fixes go in batches per review round; after 3 rounds the designer decides on the merge |

Two-pass review of the code: one decision path per kind; every sheet command is validated on the projection (on the real board for a plan funded by Extort) and again on the live state; a failed projection check falls back to the first generated candidate and records `fallback` in the notes (0 in 29 development games).

## 14. Strength study (2026-12-05)

Designer request of 2026-12-05: a stronger State bot, stronger PKK rows, and a check whether the FLOW bots can replace the legacy controls. Answers: change the sheet rows, not the search roster; target parity with the search bots (Wilson intervals overlap, 50 seeds); new versions replace @1; order: controls, then State, then PKK.

### 14.1 Legacy controls (analysis)

The FLOW bots cannot replace `S-CTRL-*` and `P-CTRL-*`. Keep them; no code change.

| Reason | Evidence |
|:--|:--|
| Different purpose | The controls are the research 12 s7 exploit screens: one degenerate strategy each (concentration with no Civic Action, Coerce-only, sanctuary stacking). The FLOW bots play balanced sheets and test no exploit (`sim/src/cli/strategies/index.ts`) |
| Manifest role | The `adversarial` stage needs one `control` and one `qualified` player (`sim/src/cli/experiment-manifest.ts`). The FLOW bots are `qualified` |
| Other users | `sim batch`, `batch-a.test.ts` and the IC-2a baseline `S-CTRL-scripted` use the same policies |

No recorded run in `sim/experiments` uses a control or the adversarial stage.

### 14.2 Baselines against `P-SURV@4`

Seeds 1 to 50, Linux, code of commit a6a29dc.

| State bot | State wins | Wilson 95% | End |
|:--|--:|:--|:--|
| `S-CON@4` | 12 of 50 | 14.3 to 37.4% | All State wins at final scoring; 5 PKK wins at a check |
| `S-FLOW@1` | 0 of 50 | 0 to 7.1% | 47 PKK wins at a check (12.2) |

A State win at final scoring needs a State margin above the PKK margin: State score less PKK score above 17 (thresholds 49 and 32).

Logs (seeds 1 to 6 for `S-FLOW@1`, 1 to 3 for `S-CON@4`) show where `S-FLOW@1` loses. In the Propaganda rounds 2 and 3 the PKK may Agitate in spaces of total Pop 6 to 14 against `S-FLOW@1` and 4 to 11 against `S-CON@4`; most of that room is PKK Control. Per game, `S-CON@4` played Train with Civic Action about 8 times and an Event about 4 times; `S-FLOW@1` about 1.5 and 9.

### 14.3 State screens

Each screen is a temporary change to `S-FLOW@1` against `P-SURV@4`. None is in the code.

| Change | Seeds | State wins | Notes |
|:--|--:|--:|:--|
| Assault fires when it breaks PKK Control (Pop 1+) | 12 | 0 | 1 game to final scoring |
| Event gate without "places State pieces" and "shifts toward Support" | 12 | 0 | 0 to final scoring |
| Train with Civic Action before S2, unless an Assault removes a Base | 12 | 0 | 2 to final scoring |
| The three above | 12 | 0 | 4 to final scoring; score gap 5 to 8 |
| The three above, and Train places cubes to break PKK Control | 12 | 0 | 3 to final scoring |
| Margin row: of the sheet move and the check-row candidates, take the best State margin less PKK margin after a dry run | 50 | 2 | 1.1 to 13.5%; both wins in seeds 1 to 12 |
| Margin row less the Pop of PKK Agitation room (weight 1, 0.5) | 12 each | 1, 0 | Worse than the margin row |
| `S-CON@4` evaluation (`evaluation.ts`) on the same candidates | 12 | 0 | All PKK wins at a check |
| As above, with Pass and the card's Event completions | 12 | 0 | 6 to final scoring |

### 14.4 Finding and decision

No sheet-based change reached parity. The best, the margin row, wins 2 of 50; its interval does not overlap the `S-CON@4` interval. The `S-CON@4` evaluation alone does not help either, so the strength of `S-CON@4` comes from its search: sampled deck orders, 2-move lines and early blocks of a PKK win at a check (doc 26 Part 2, steps 3 to 6a).

| Id | Decision | Answer (2026-12-05) |
|---|---|---|
| FB-10 | Next step after the screens | Record the results here and keep `S-FLOW@1`. `S-CON@4` stays the strong State seat. Go on to the PKK rows |

### 14.5 PKK diagnosis against `S-CON@4`

Baselines, seeds 1 to 50: `P-SURV@4` wins 38 of 50 (62.6 to 85.7%, 14.2), `P-FLOW@1` 24 of 50 (34.8 to 61.5%, 13.2). Target (section 14 answers): the `P-FLOW` point estimate inside the `P-SURV@4` interval, 32 of 50 or more.

Logs of seeds 1 to 4 (per game):

| Measure | `P-SURV@4` | `P-FLOW@1` |
|:--|--:|--:|
| Events played | about 9 | about 30 |
| Attacks | under 1 | about 8 |
| Guerrillas on the map in rounds 2 to 4 | 16 to 30 | 8 to 17 |
| State score at the round 3 Propaganda | 29 to 32 | 43 to 54 |

`P-FLOW@1` spends its Guerrillas on Attacks, so `S-CON@4` builds Support with little resistance; 2 of the 4 games end in a State win at a check.

| Screen (seeds 1 to 12; `P-FLOW@1` wins 7 on these seeds) | PKK wins |
|:--|--:|
| Event gate: only Capability, Momentum or a placed Base | 1 |
| P1 only where 6+ Guerrillas attack | 8 |
| Both | 4 |
| P1 change, and no 1d6 roll in Build for the last three gate tests | 11 |

The Events help the PKK sheet; the Attacks hurt it. P1 alone on seeds 1 to 50: 43 of 50 (73.8 to 93.0%), all at final scoring.

### 14.6 `P-FLOW@2`

`P-FLOW@2` replaces `@1` (section 14 answers): P1 fires only where 6 or more Guerrillas attack (FB-11). Every other row is unchanged. Code: `sim/src/cli/strategies/flow-pkk.ts`; tests: `sim/test/flow-pkk.test.ts` (FB-11 test, mutation-checked).

Finding: P1 now fires in none of 20 games against `S-RANDOM@1`; the PKK seldom stacks 6 Guerrillas. Attack stays reachable from P1 and the check rows. The campaign "rows reached" test no longer lists P1.

Acceptance (code of commit 36d7712, merged as PR 206; Linux; 0 fallbacks in all 300 games):

| State bot | PKK wins | Wilson 95% | End |
|:--|:--|:--|:--|
| `S-RANDOM@1`, seeds 1 to 200 | 200 of 200 | 98.1 to 100% | 195 at a check; 200 of 200 identical replays (two runs, final hashes compared) |
| `S-CON@4`, seeds 1 to 50 | 43 of 50 | 73.8 to 93.0% | All at final scoring; same games as the screen in 14.5 |
| `S-FLOW@1`, seeds 1 to 50 | 50 of 50 | 92.9 to 100% | 16 at a check (`P-FLOW@1`: 45 of 50) |

`make check` and `make test` pass (145 files, 2165 tests). The p95 decision-time test (under 50 ms) passes.

| Id | Decision | Answer (2026-12-05) |
|---|---|---|
| FB-11 | Rows of `P-FLOW@2` | The P1 change only, confirmed on 50 seeds. The no-roll Event gate (11 of 12) is not confirmed and not in `@2` |

### 14.7 `S-FLOW@2`

`S-FLOW@2` replaces `@1` (FB-14). On card decisions the S-CON@4 search, unchanged, picks from a pool: the sheet's move first, then the Event, the check-row moves, Pass and every generator candidate that is not a duplicate (FB-12, FB-13, FB-16). Other decisions keep the sheet rows. "Why?" names the sheet row when the search keeps the sheet's move, else `search>` plus the move. Plan: doc 50. Code: `sim/src/cli/strategies/flow-state.ts`; tests: `sim/test/flow-bot.test.ts` (mutation-checked).

Acceptance (code of commit 1f9c337; Linux, 4 cores; one pairing at a time with 4 games in parallel, so both State bots are timed under the same load; p95 over all State decisions; every game complete and 0 fallbacks in all 550 games):

| State bot | PKK bot | State wins | Wilson 95% | Notes |
|:--|:--|:--|:--|:--|
| `S-FLOW@2` | `P-SURV@4` | 8 of 50 | 8.3 to 28.5% | AC2 met (target 8 or more). p95 1,329 ms. All State wins at final scoring; PKK wins 38 at final scoring, 4 at a check |
| `S-CON@4` | `P-SURV@4` | 12 of 50 | 14.3 to 37.4% | p95 1,184 ms. AC3 not met: the `S-FLOW@2` p95 is 145 ms (12%) higher. Same wins as 14.2 |
| `S-FLOW@2` | `P-FLOW@2` | 7 of 50 | 7.0 to 26.2% | No target. p95 1,876 ms. State wins 5 at final scoring, 2 at a check; PKK wins 43 at final scoring |
| `S-FLOW@2` | `P-RANDOM@1` | 200 of 200 | 98.1 to 100% | All at a check. Two runs: 200 of 200 identical final hashes. p95 1,395 and 1,427 ms |

Findings:

- The State wins rise from 0 of 50 (`S-FLOW@1`, 14.2) to 8 of 50. The interval overlaps the `S-CON@4` interval.
- The search keeps the sheet's move in 30% of card decisions (825 of 2,757 against `P-SURV@4`). Of the other picks, 53% are generator candidates (1,017 of 1,932).
- `make check` and `make test` pass (145 files, 2,168 tests). No golden replay changed. Windows CI passes.

| Id | Decision | Answer |
|---|---|---|
| FB-12 | Candidate pool of `S-FLOW@2` | Sheet moves only (2026-12-05). Revised 2026-12-08, see FB-16: the sheet's moves first, then every generator candidate |
| FB-13 | Search | S-CON@4 as it is: same weights, 2-move lines, 1,800-step budget; the roster search is reused, not copied |
| FB-14 | Version | `S-FLOW@2` replaces `@1`. `@1` is deleted |
| FB-15 | Targets | Parity plus time cap: 8 or more wins of 50 against `P-SURV@4`; p95 decision time no more than `S-CON@4`'s on the same machine; results against `P-FLOW@2` reported with no target; 200-game replay check stays |
| FB-16 | Pool after diagnosis (2026-12-08) | A pool of the sheet's moves alone won 1 of 45 and missed S-CON@4's pick in 59% of decisions. The pool is now the sheet's moves plus all generator candidates. A "Why?" names a sheet row only when the search keeps the sheet's move |
| FB-17 | AC3 miss (2026-12-08) | Record the measured miss and finish the build with no tuning. The owner decides on the merge or a fix |
