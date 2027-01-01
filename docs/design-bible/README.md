# Giddy Up Galaxy visual design bible (GUG-035)

| File | Purpose |
|---|---|
| [VISUAL-DESIGN-BIBLE.md](./VISUAL-DESIGN-BIBLE.md) | The standard: Cosmic Frontier Modernism direction, palette, typography, illustration, lighting, territory identity, UI, asset contract, approval workflow, PR gate. Status: **approved** (see Approval record). |
| [PERSPECTIVE-AND-SPRITE-STANDARDS.md](./PERSPECTIVE-AND-SPRITE-STANDARDS.md) | GUG-036: camera, projection, scale, pixel density, registration, directions, lighting and export (S-1 to S-10). Status: **proposed**. Measurable rules enforced by `src/tests/spriteStandards.test.ts`. |
| [GUG-036-ART-BRIEF.md](./GUG-036-ART-BRIEF.md) | Brief for generating the illustrated reference set (R1–R6) in the established art style, with prompts and an acceptance checklist. |
| [ANIMATION-ART-BRIEF.md](./ANIMATION-ART-BRIEF.md) | GUG-042/043 brief: cowgirl and Scout animation strips (idle, walk, run, interact, sniff, sit, sleep, excited), with cell sizes, frame counts and a checklist. |
| [WAYFARER-INTERIOR-ART-BRIEF.md](./WAYFARER-INTERIOR-ART-BRIEF.md) | GUG-044 brief: the Wayfarer's cockpit and living interior (layout, 32-image asset list, rules, checklist). |
| [COLLECTIBLES-ART-BRIEF.md](./COLLECTIBLES-ART-BRIEF.md) | GUG-055 brief: embroidered patches, discovery stamps and collectible postcards, no baked text. |
| [COSMETICS-ART-BRIEF.md](./COSMETICS-ART-BRIEF.md) | GUG-056 brief: cowgirl and Scout gear layers and Wayfarer liveries, on identical canvases, visual only. |
| [REPOSITORY-REVIEW.md](./REPOSITORY-REVIEW.md) | Live-repository inspection: token mapping, contrast verification, documented deviations and proposed follow-ups. |
| [ASSET-APPROVAL.md](./ASSET-APPROVAL.md) | Per-asset approval checklist. |
| [asset-manifest-template.json](./asset-manifest-template.json) | Manifest schema template for new world assets. |
| [AUDIO-STYLE-GUIDE.md](./AUDIO-STYLE-GUIDE.md) | GUG-069: sonic identity, the "Standing Wave" theme, territory soundscapes, proposed radio stations, mix and accessibility, rights and provenance. Enforced by `src/tests/audioStyleGuide.test.ts`. |
| [EXCEPTIONS-LOG.md](./EXCEPTIONS-LOG.md) | Approved intentional deviations. |
| `reference/` | Provisional reference images from the GUG-010 geometry kit: workshop comparison, geometry test yard, assembled ironwood. These are concept and fixture art, not production sprites (bible §8, §11). Also holds the GUG-036 reference sheet (`gug-036-standards-sheet.svg`) and the script that generates it. |

The bible text is kept verbatim as delivered. Changes to approved standards need a recorded decision, rationale, impact and coordinator approval (bible §1).

## Approval record

| Field | Value |
| --- | --- |
| Document | Visual Design Bible, GUG-035, v1.0 |
| Decision | Approved as the project's visual standard |
| Approved by | Project coordinator (repository owner) |
| Date | 2026-12-15 |
| Scope | The standard itself. The bible's own header still reads "Proposed for approval", because the text is kept verbatim. This record supersedes that status. |
| Not covered | Deviations D-2 to D-8 in [REPOSITORY-REVIEW.md](./REPOSITORY-REVIEW.md) stay proposed follow-ups, each needing its own approval (D-1 was approved and merged separately). Individual assets still need approval through [ASSET-APPROVAL.md](./ASSET-APPROVAL.md) (bible §11). Approving the bible approves no artwork. |
