# Deliverable H: Validation and playtest plan

The simulator exists (`sim/`). Every proposed effect uses existing effect primitives: `adjustTrack`, `placeMarker`, `shiftLevel`, `freeAction`, `stepOrdinal`, `movePieces`, `removePieces`, `placePieces`, `conditional` and `choice`. No proposed card needs an engine change. The engine was not modified.

## 1. Historical validation (before any print)

| ID | Card | Check | Acceptance |
|:--|:--|:--|:--|
| V-01 | DK-002 | Turkish press, 17-20 Aug 1984 | A dated report of a separate Siirt raid, or remove |
| V-02 | DK-007 | ERNK campaign June-November 1985 | One independent source, or merge into DK-004 |
| V-03 | DK-021 | Newroz 1987 attacks on rival gatherings | One independent source, or remove |
| V-04 | DK-022 | 'Special strike force' July 1987 | Unit and date sourced, or redate to the 1990s helicopter build-up |
| V-05 | DK-027 | Regional force doubled 1989 | A force figure with a source, or retitle |
| V-06 | DK-031 | Çukurca refusals 1989 | One independent source, or retitle to the regional pattern |
| V-07 | DK-052 | Boğazköy post November 1992 | Identify the village and date, or retitle |
| V-08 | DK-100 replacement | 1984 Turkey-Iraq accord: month and terms | Two sources agree on month; 5 km depth and 1988 lapse already sourced |
| V-09 | DK-089 | Washington Agreement text on the PKK | Quote the September 1998 text; the November 1998 joint declaration already confirms the pledge |
| V-10 | DK-101 | Turkish Article 25 declaration date | Done: 28 January 1987 (Loizidou v. Turkey) |

## 2. Simulator and playtest tests

| ID | Card or interaction | Board state | Expected behavior | Potential problem | Acceptance criteria |
|:--|:--|:--|:--|:--|:--|
| H-01 | All shaded Europe +1 sides with DK-064 | C4 to C5, Europe 3 with Ban, or Europe 5 | PKK still takes shaded Events at a useful rate | Shaded sides become dead | Across 50 bot games, PKK Event share in C4-C5 is at least 0.8 of its C1-C3 share |
| H-02 | Legitimacy over the game with Events only | Full campaign, Village Clearance disabled | Legitimacy stays above 0 until C4 | Event drain alone breaks the State | Median Legitimacy at C4 start is 3 or more |
| H-03 | DK-013 proposal | C1, KDP Host, hot pursuit allowed and denied | Sweep then Assault removes Guerrillas when allowed; does as much as possible when denied | No-op stays | At least one removal in the allowed case |
| H-04 | DK-100 proposal | C1, hot pursuit denied | The card states whether it overrides the session option | Option conflict | Owner decides; encoding follows |
| H-05 | DK-090 vs DK-098 | C5, Syria Restricted, Legitimacy below 5 | DK-090 flips the Leadership without the Pivotal's condition | Pivotal bypass | Bypass in fewer than 1 game in 5, or add the Legitimacy condition |
| H-06 | DK-091 shaded after DK-098 | C5, Syria Hostile | Syria returns to Restricted | Reversal undoes the 1998 break | Owner accepts reversal frequency |
| H-07 | DK-018 and DK-075 block-only proposals | C2 or C4 with Guards in Mardin | PKK takes shaded only to block | Harmer gains | Shaded chosen only when unshaded is valuable to the State |
| H-08 | DK-089 proposal | C5, PUK Host or Tolerant | PUK moves toward Hostile; shaded moves Guerrillas | Too strong with DK-084 | No auto-pick: chosen in 25 to 75 percent of reveals |
| H-09 | DK-102 proposal | C3, Syria Tolerant | Syria can swing either way | Repeated swings with DK-044 | Syria posture changes no more than twice per C3 on average |
| H-10 | DK-104 proposal | C5, PKK Bases in two Mountain spaces | Free Sweep and Assault work as DK-041 | Engine pairing | Encoded test passes |
| H-11 | DK-106 optional | C4, Bingöl-Tunceli at Neutral | Displacement and Reception placed; Legitimacy −1 | Double counting with Area Domination | Owner decision before adding |
| H-12 | Research 08 s12 tests 1 to 5 | As written | As written | As written | Still pass with the revised deck |

## 3. Process

1. Owner reviews each card in the review app and marks approve, edit or reject.
2. Approved changes go to the card YAML in a separate change, with `make validate`, `make print` and `make test`.
3. Record the DK-018 attribution change and any new mechanics as DEC entries in `docs/prototype/13-design-decisions.md`.
4. Run H-01 to H-12 with the bot roster before regenerating golden replays (ask first).
