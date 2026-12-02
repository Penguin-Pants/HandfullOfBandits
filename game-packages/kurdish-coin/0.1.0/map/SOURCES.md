# Approved simulator atlas

Designer approval: option 3 refinement 2, then the Lake Van and KDP–Syria alignment correction, 1 November 2026. Implementation decision: DEC-60 in `docs/prototype/13-design-decisions.md`.

The runtime geometry and interior layouts are in `sim/src/ui/board/atlas-data.ts`. They are static presentation data. The package's 18 space IDs, 25 legal links, layout coordinates, rule values and hashes remain unchanged. The printed `draft-map.svg` and its package polygons remain the earlier schematic research artifact; the interactive simulator now uses the approved atlas.

## Geographical sources

Natural Earth data is [public domain](https://www.naturalearthdata.com/about/terms-of-use/). The following GeoJSON sources were retrieved on 1 November 2026:

- [Countries, 1:50m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson): Turkey, Syria, Iraq and Iran. Full source SHA-256: `3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb`.
- [Provinces, 1:10m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_1_states_provinces.geojson): Turkey's 81 provinces. Grouped exactly as research 03 §2 specifies, using coverage simplification at 0.085 degrees with exterior preservation, then rounding the shared edge network. The approved playable borders are schematic rather than survey boundaries.
- [Lakes, 1:10m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_lakes.geojson): Lake Van, Natural Earth ID `1159126829`. The sourced shoreline replaces the previous approximate polygon.

Projection into board coordinates: `x = (longitude - 37.3) * 108 + 150`, `y = (40.4 - latitude) * 150`.

The curve network was sampled and polygonized into shared faces before label fitting. Those same faces draw the clickable areas, including the hole in Diyarbakir hinterland around the separate city circle. Domestic border tests verify all and only the 20 research land links. International borders have a separate slate dash-dot layer. They do not add movement links. KDP and Syria-Bekaa share the sourced Iraq–Syria frontier; the KDP/PUK dividing curve remains schematic and both zones are clipped to Iraq. This is not a reconstruction of party territorial control.

## Artwork and labels

`atlas-terrain.jpg` is the previously approved generated terrain illustration, cropped to the 178 × 80 mm rulebook cover box (its only use) and saved as JPEG on 2 December 2026. `diyarbakir-city.webp` is a generated sepia city illustration, not a historical photograph. Its prompt requested the basalt walls, old town and Ulu Cami of Diyarbakir, without text or game elements. It is rendered at 30% opacity inside the circular city space. Names, population, pieces, Control, Support/Opposition and markers are rendered separately from both images.

The approved UI names are `Diyarbakir` and `Diyarbakir hinterland`. The server applies these presentation names to Kurdish views, including saved sessions. Stored package names remain unchanged for replay and hash compatibility. The earlier printed draft and rulebook remain historical artifacts with their existing names.

Display B uses a printed population square and separate square Control and Support/Opposition holding boxes. Empty boxes mean No Control and Neutral. Passive markers print ×1; Active markers print ×2. All values come from the current server view. No illustrative setup state is embedded in the renderer. Piece/marker groups scale into reserved interior stack rectangles. External postures and Europe's track remain visible. River lines are removed.

## Readable simulator layout (DEC-61)

The designer approved the corrected interim layout on 1 November 2026. Implementation and validation completed on 2 November. The original DEC-60 province outlines remain the source. A common display projection widens the playable region and removes the empty western column: `x′ = 10 + sign(x − 163) × abs((x − 163) / 837)^1.22 × 1366`, `y′ = y − 60`. The body measures 1386 × 640 units with a 58-unit off-map ribbon above it. This is a schematic display projection, not a change to geographical evidence or movement permissions. No individual province receives a rectangular expansion patch. Shared area edges form a single drawn network. The enlarged city circle stays inside the full Diyarbakir province; its interior is excluded from the hinterland.

Western Cities and Europe use the top ribbon. Main area names use 19-unit text, counter words 12 and normal piece counts 17. Live population and statuses stay separate from the artwork. Dense stacks still fit their reserved rectangles; space detail retains full values. Resources and politics use sidebar summaries with the existing full scales on expansion. Space toggles a focused summary without advancing the game. The map-only view retains optional tracks. The generic renderer remains for other packages and old schematic layouts.

The package coordinates and YAML are unchanged. The original 18 IDs, 25 legal links, package hash and engine fingerprint are unchanged. Browser checks measure containment and readable sizes at 1908 × 904 and exercise narrower layouts. The historical printed draft and rulebook are not rebuilt in this presentation phase.

## Approved on-map prototype 03

The React board uses manually reshaped schematic areas approved after prototype review, with all 20 domestic borders checked against the existing land-link graph. The original package coordinates, links, country roles and Lake Van source remain unchanged. Shared-border construction is recorded in `docs/ui/ux-overhaul/approved-map-geometry.json`. Malatya is hatched outside-play context between Adıyaman and Elazığ. The existing city asset is clipped inside the city circle at 30% opacity.

## Proposal 2 v2 atlas (DD-22, 15 November 2026)

The atlas in `sim/src/ui/board/atlas-data.ts` was redrawn from the 81 Natural Earth province outlines (1:10m, simplified at 0.035 degrees with shared edges kept) for the 18 spaces of DD-22. It replaces the DEC-60 and DEC-61 outlines, the printed `draft-map.svg` and the `polygon` fields of `map.yaml`. Projection: x = 150 + (lon - 37.55) * 280, y = 70 + (40.45 - lat) * 273, then a smooth 1.9 times magnification around Batman (radius 462 units) so the smallest spaces stay readable. This is a schematic display projection, not a rule.

Turkish provinces outside the playable area are drawn as faded terrain marked "OUT OF PLAY". Syria-Bekaa, KDP Zone, PUK Zone and Iran are schematic clips of the Natural Earth country polygons that share their frontier edge for edge.

The Van City and Batman City illustrations (`van-city.webp`, `batman-city.webp`) are sepia etching conversions of two Wikimedia Commons photos under CC BY-SA 4.0 and carry the same license: "Van Kalesi Erek Dağına karşı.jpg" by SezerBaydar and "Batman city.jpg" by Sohaip saad khalil. `diyarbakir-city.webp` is the same illustration converted to WebP on 2 December 2026; its corners outside the clipped city circle are flattened to one color. City art opacity is 40 percent.

Names are the package names (the DEC-60 presentation override of `Diyarbakir` is removed).

## KDP–PUK boundary (DEC-84, 29 November 2026)

The KDP Zone follows the existing Iraqi frontier beside Hakkari and Şırnak. The schematic boundary with the PUK Zone starts farther south-east, inside the Iraqi portion of the atlas. The PUK name, posture and piece stack sit inside the revised outline. The atlas test compares the shared borders of the Iraqi zones with their movement links to Turkey and to each other.
