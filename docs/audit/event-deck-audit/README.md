# Event deck audit (December 2026)

Historical and mechanical audit of the 99 cards in `game-packages/kurdish-coin/0.1.0/cards/`. Every revision here is a **proposal**. No package, rule or engine file was changed.

Start with [A-executive-assessment.md](A-executive-assessment.md).

## Deliverables

| File | Content | Source |
|:--|:--|:--|
| [A-executive-assessment.md](A-executive-assessment.md) | Bottom line, major findings, priorities | Hand-written |
| [B-card-audit-register.md](B-card-audit-register.md) | One row per card: score, confidence, disposition | Generated |
| [C-card-reviews.md](C-card-reviews.md) | Full review of every card, original vs proposed | Generated |
| [D-historical-coverage-matrix.md](D-historical-coverage-matrix.md) | Phases, coverage by theme, gaps | Hand-written |
| [E-proposed-revised-deck.md](E-proposed-revised-deck.md) | Consolidated proposed deck and change log | Generated |
| [F-deck-mechanical-assessment.md](F-deck-mechanical-assessment.md) | Effect distribution, structural issues, design proposals | Hand-written |
| [G-historical-companion.md](G-historical-companion.md) | Companion-booklet draft with sources | Generated |
| [H-validation-playtest-plan.md](H-validation-playtest-plan.md) | Research checks and simulator tests | Hand-written |
| `review-app/` | Card review and editor page (data and HTML) | Generated data; hand-written page |

## Data files

- `audit-c1-c2.yaml`, `audit-c3-c5.yaml`: one entry per existing card.
- `new-cards.yaml`: proposed cards DK-101 to DK-109.
- `references.yaml`: full citations with a `check` field (web-checked or standard-reference).
- `stats.json`: counts used in A and F.

Rebuild the generated files after a data change:

```bash
python docs/audit/event-deck-audit/build.py
```

The script reads the card package and `docs/rules/prototype-card-reference.md` but never writes to them. It fails if a card has no audit entry or a reference ID is unknown.

## Method

- **Scores:** each card gets 0 to 5 on six criteria. Weighted score = sum of (score ÷ 5 × weight): historical accuracy 25, historical-mechanical fidelity 25, significance 15, mechanical validity 15, strategic value 10, editorial 10. A score does not override a critical defect.
- **Confidence:** High (corroborated), Medium (credible with limits), Low (weak or disputed), Unverified (no source found).
- **Dispositions:** KEEP, EDIT, REDESIGN, MERGE, REPLACE, REMOVE, RESEARCH REQUIRED.
- **Research depth:** targeted (owner choice, 2 December 2026). Disputed, low-evidence and date-critical claims were checked on the web. Standard works are cited without page numbers.
- **Conventions kept:** unshaded = State side, shaded = PKK side (`owner` in card YAML); block-only side for the harmer on harm cards (research 08 s7.2); Harm attribution rule 5.5; PKK legal-politics restriction 5.1.
- **Sources not used as authority:** `archive/`, the archived Scenarios A to C, and research text superseded by DEC entries.

## Source gap

Card YAML cites `S-` and `E-` IDs. Their registry (`source-registry.csv`, `historical-events.csv`) is not in this repository, so this audit could not check them. `references.yaml` gives full citations instead (proposal P-02).

## Review app

`review-app/index.html` with `review-app/cards.json` is published as a private claude.ai artifact (slug `51fbffd3-a159-464e-a2f7-8c0f0949da1c`). Review states, edits, notes and added cards save to the artifact's database, collection `reviews`, one document per card ID. Claude can read that collection to apply approved changes. **Export JSON** or **Copy JSON** saves the merged deck.

Keys: ← → move, A approve, E edit, R reject, O original, C compare, N note, / search.

After a rebuild, republish both files to the same slug so the page shows the new data.
