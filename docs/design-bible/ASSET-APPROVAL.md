# Asset approval checklist
Asset ID / version / issue / reviewer / date / status:
- [ ] Provenance and usage rights recorded.
- [ ] Matches approved palette, material vocabulary, perspective and light direction.
- [ ] Readable silhouette and appropriate detail at gameplay scale.
- [ ] Transparent edges clean; no baked background, text or unintended border.
- [ ] Source and runtime dimensions recorded; aspect ratio preserved.
- [ ] Ground registration and render layer recorded.
- [ ] State variants and split layers align.
- [ ] Geometry and interactions remain independent; stable IDs preserved.
- [ ] In-engine screenshot on relevant terrain attached.
- [ ] Interaction, contrast, reduced motion and visibility checked where applicable.
- [ ] Performance and regression evidence recorded where applicable.
- [ ] Art, technical and gameplay reviewers approve; coordinator records final decision.

Exceptions: describe rule, rationale, affected assets, mitigation, approver and expiry/review date.

## Approval records

### A-1: cowgirl sprites (GUG-040)
| Field | Value |
|---|---|
| Asset IDs | `art.cowgirl-{rust,sage,orbit}-{south,east,north,west}` (12 sprites) |
| Version | PR #122, prepared by `scripts/prepare-ranch-art.mjs` |
| Issue | GUG-040 (#40) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-20 |
| Status | **Approved** in engine |

- [x] Provenance and usage rights recorded: `src/content/assets/characterArt.ts` and `public/assets/manifest.json`. Source: approved R2 turnaround and its jacket edits `r2-cowgirl-sage.png` and `r2-cowgirl-orbit.png`.
- [x] Palette, perspective and light direction match R2. The sage and orbit jackets carry the E-3 colours.
- [x] Readable at gameplay scale: checked at 1× (Badlands) and 1.5× (ranch).
- [x] Transparent edges clean. The painted ground line is removed in the pipeline.
- [x] Source 44×92, runtime 22×46 (exactly 2×, S-5). Aspect ratio preserved.
- [x] Ground registration: soles 6.56 below the actor position (the v1.0 line). The sprite draws on the actor layer with the S-9 contact shadow beneath.
- [x] Variants align: all three jackets share one crop per direction. West is drawn, not mirrored (S-8).
- [x] Geometry and interactions unchanged. The occlusion box and Overview ring are derived from the sprite.
- [x] In-engine screenshots: `docs/screenshots/11-ranch-v3-closeup.png`, `13-badlands-exploration.png`, plus PR #122 review.
- [x] Reduced motion is unchanged: walk bob and breathing stop. The hat badge is shown legibly on the Pack ranger card.
- [x] Regression evidence: unit tests and Playwright suites listed in PR #122.
- [x] Approved by the art director. Coordinator decision recorded here.

Open, outside this approval: the 22-unit width against S-4's 40-wide canvas (REPOSITORY-REVIEW D-10).

### A-2: Scout sprites (GUG-041)
| Field | Value |
|---|---|
| Asset IDs | `art.scout-{front,right,back,left}` (4 sprites) |
| Version | PR #116 (ranch V3), prepared by `scripts/prepare-ranch-v3.py` |
| Issue | GUG-041 (#41) |
| Reviewer | Art director (repository owner) |
| Date | 2026-12-23 |
| Status | **Approved** in engine |

- [x] Provenance and usage rights recorded: `src/content/assets/ranchArt.ts`. Source: the approved R3 Scout turnaround.
- [x] Identity (bible §8): orange-and-white Brittany spaniel, floppy ears, red bandana and harness with its pack. The GUG-050 portraits were checked against these sprites.
- [x] Readable at gameplay scale on the ranch, Badlands and observatory floors.
- [x] Source 72×56, runtime 36×28 (exactly 2×, S-5). Aspect ratio preserved.
- [x] Ground registration: origin at 0.92 of the height (paws), on the actor layer with the 24×7 contact shadow beneath.
- [x] Directions: four drawn views. Names stay front/right/back/left (not the S-10 south/east/north/west); renaming is left to GUG-043's frames.
- [x] Geometry and companion behaviour unchanged: Scout's follow and footprint (GUG-011) don't depend on the sprite.
- [x] Reduced motion: breathing, tail sway and trot bounce stop (`characterMotion.ts`).
- [x] In-engine screenshots: `docs/screenshots/11-ranch-v3-closeup.png`, `13-badlands-exploration.png`.
- [x] Approved by the art director on 2026-12-23. Coordinator decision recorded here.

Open, outside this approval: the 36-unit width against S-4's 34-wide Scout canvas. Behaviour states (sniff, sit, sleep, excited) are GUG-043.
