# GUG-035: Repository review, token mapping and deviations

Status: **proposed, awaiting coordinator approval** (bible §14, first checklist item).
Reviewed against: `solaranoir/first-contact` at commit `41a4823` (v1.0), branch `gug-035-visual-design-bible`, 2026-12-15.

The [Visual Design Bible](./VISUAL-DESIGN-BIBLE.md) (§12) was written against a supplied snapshot. It says no live repository revision was inspected. This document records that inspection. It maps each bible rule to the tokens and code that exist today and lists every deviation found. This PR documents the deviations; it doesn't fix them. The bible scopes GUG-035 as "a design standard, not a mandate to replace all art or UI in one PR". Fixes are proposed below as follow-ups for approval.

## 1. Token mapping

### 1.1 Palette (bible §3) → `src/ui/tokens.css`

| Bible name | Hex | Token | Match |
|---|---|---|---|
| Midnight Meridian | #192A32 | `--color-midnight` | ✅ |
| Redshift Rust | #AD5035 | `--color-redshift` | ✅ |
| Solar Gold | #D6A050 | `--color-solar` | ✅ |
| Desert Sage | #929F87 | `--color-sage` | ✅ |
| Stardust Cream | #EADCC3 | `--color-stardust` | ✅ |
| Orbital Blue | #56777E | `--color-orbit` | ✅ |
| Deep midnight | #111E24 | `--color-midnight-deep` | ✅ |
| Soft midnight | #243B45 | `--color-midnight-soft` | ✅ |
| Strong rust | #933E26 | `--color-redshift-strong` | ✅ |
| Bright solar | #E6B86E | `--color-solar-bright` | ✅ |
| Deep sage | #5A6A51 | `--color-sage-deep` | ✅ |
| Parchment | #F6EEDF | `--color-stardust-light` | ✅ |
| Dark orbit | #37535A | `--color-orbit-dark` | ✅ |
| Burnt horizon, timber, signal amber, sandstone, ironwood | #D46B49, #51483D, #F2BD78, #B89770, #765B41 | (none) | Art-only accents, correctly absent from UI tokens |

The art-only accents match the backlog package README's art direction (#D46B49 horizon, #51483D timber, #F2BD78 amber). The bible adds #B89770 sandstone and #765B41 ironwood.

### 1.2 UI semantics (bible §3) → `tokens.css`

| Bible role | Hex | Token | Match |
|---|---|---|---|
| Dark background | #111E24 | `--bg-app` | ✅ |
| Dark panel | #192A32 | `--bg-panel-dark` | ✅ |
| Light panel | #EADCC3 | `--bg-panel-light` | ✅ |
| Cream panel | #F6EEDF | `--bg-panel-cream` | ✅ |
| Text on dark / muted | #F4EAD6 / #C7BAA4 | `--text-on-dark` / `--text-muted-on-dark` | ✅ |
| Text on light / muted | #192A32 / #3B4F58 | `--text-on-light` / `--text-muted-on-light` | ✅ |
| Primary action | strong rust + #FFF8EE | `.btn-primary` (`styles.css`) | ✅ (text colour is a literal, not a token) |
| Radii 6/10/14 | | `--radius-sm/md/lg` | ✅ |
| Analog texture ≤ 4.5% dot alpha | | `styles.css` panel: `rgba(234,220,195,0.045)` | ✅ exactly 4.5% |

### 1.3 Typography (bible §4)

Arvo (400/700), IBM Plex Sans (400/600/700) and IBM Plex Mono (400/600) are bundled through `@fontsource` and imported in `src/main.tsx`. They map to `--font-display`, `--font-sans` and `--font-mono` with system fallbacks. ✅ Body line height is 1.5 (`tokens.css`), within the bible's 1.5–1.65. Headings use 1.2, which the bible leaves open.

### 1.4 Motion (bible §6)

CSS animations and transitions are suppressed under `[data-reduced-motion='true']`. In the Phaser canvas, the interaction-beacon pulse and the walk bob both check `settings.reducedMotion` (`FrontierScene.update`). ✅ There are no flashing effects. Camera follow uses a 0.14 lerp, which is functional movement rather than decoration.

## 2. Contrast verification (bible §13)

Ratios use the WCAG 2.x relative-luminance formula. Translucent backgrounds are blended over the dark panel (#192A32) as rendered.

| Pair | Ratio | Needs | Result |
|---|---|---|---|
| Text on dark #F4EAD6 / app bg #111E24 | 14.24:1 | 4.5:1 | Pass |
| Text on dark #F4EAD6 / panel #192A32 | 12.40:1 | 4.5:1 | Pass |
| Muted on dark #C7BAA4 / panel #192A32 | 7.75:1 | 4.5:1 | Pass |
| Muted on dark #C7BAA4 / app bg #111E24 | 8.90:1 | 4.5:1 | Pass |
| Text on light #192A32 / light panel #EADCC3 | 10.94:1 | 4.5:1 | Pass |
| Text on light #192A32 / cream panel #F6EEDF | 12.84:1 | 4.5:1 | Pass |
| Muted on light #3B4F58 / light panel #EADCC3 | 6.35:1 | 4.5:1 | Pass |
| Muted on light #3B4F58 / cream panel #F6EEDF | 7.45:1 | 4.5:1 | Pass |
| Primary action #FFF8EE / strong rust #933E26 | 6.73:1 | 4.5:1 | Pass |
| Solar action midnight #192A32 / gold #D6A050 | 6.35:1 | 4.5:1 | Pass |
| Focus ring #E6B86E / app bg #111E24 (non-text) | 9.27:1 | 3:1 | Pass |
| **Focus ring #E6B86E / cream panel #F6EEDF (non-text)** | **1.59:1** | 3:1 | **Fail** (see D-1) |
| Focus ring #E6B86E / light panel #EADCC3 (non-text) | 1.36:1 | 3:1 | Fail (not currently rendered; see D-1) |
| Status ok #D9E6CF / sage 22% over panel | 7.85:1 | 4.5:1 | Pass |
| Status ok-light #192A32 / #DCE6D5 | 11.51:1 | 4.5:1 | Pass |
| Status warn #F6D59B / gold 22% over panel | 7.02:1 | 4.5:1 | Pass |
| Status fault #FFD7CB / rust 28% over panel | 8.85:1 | 4.5:1 | Pass |
| Status neutral #E4EEF0 / orbit 24% over panel | 9.77:1 | 4.5:1 | Pass |
| Fault border #E48A6F / panel #192A32 (non-text) | 5.75:1 | 3:1 | Pass |
| Toast warning #FFECE6 / #3D1D17 | 13.27:1 | 4.5:1 | Pass |
| Feedback error #FFE2D8 / rust 25% over panel | 9.82:1 | 4.5:1 | Pass |
| Feedback success #E2EED9 / sage 22% over panel | 8.48:1 | 4.5:1 | Pass |
| Feedback hint #F8E4BE / gold 18% over panel | 8.62:1 | 4.5:1 | Pass |
| In-world label #EADCC3 / chip rgba(25,42,50,.78) over ranch ground | 6.81:1 | 4.5:1 | Pass |
| Brand rust #AD5035 / panel #192A32 (non-text) | 2.80:1 | 3:1 | Fail (guidance only; see §3 G-1) |
| Brand rust #AD5035 / light panel #EADCC3 (as text) | 3.90:1 | 4.5:1 | Fail (guidance only; see §3 G-1) |
| Gold #D6A050 / light panel #EADCC3 (non-text) | 1.72:1 | 3:1 | Fail (guidance only; see §3 G-1) |

These are computed colour pairs, not a rendered audit. Bible §13 also asks for rendered checks: 200% zoom, keyboard-only, touch and screenshots at 1440×900 and 390×844. Those belong to the first PR that changes visuals. This PR changes no runtime code.

## 3. Deviations

| ID | Bible rule | Finding | Location | Severity | Proposed action |
|---|---|---|---|---|---|
| D-1 | §9 "Focus visible on both dark and light surfaces"; §13 non-text ≥ 3:1 | The global focus ring is `--color-solar-bright` #E6B86E everywhere. On the cream HUD toast banner it measures 1.59:1, under WCAG 2.2 AA 1.4.11. The banner's **Dismiss notification** button is focusable there. | `tokens.css` `--focus-ring`; `styles.css` `.hud-toast-banner`; `GameHud.tsx` | **Accessibility bug (AA)** | Follow-up: on light surfaces, use a midnight (#192A32) focus outline, or a two-tone ring (midnight outer, gold inner). Proposed `--focus-ring-on-light` token. Needs approval. |
| D-2 | §3 "Retain the existing CSS palette… UI semantics" | Status and feedback colours are hard-coded tints the bible doesn't list: fault/error border #E48A6F (4 uses), text tints #D9E6CF, #F6D59B, #FFD7CB, #E4EEF0, #E2EED9, #F8E4BE, #FFE2D8, #FFECE6, toast-warning #3D1D17, ok-light #DCE6D5. All pass contrast (§2). | `styles.css` `.status-chip.*`, `.feedback-note.*`, `.hud-toast-banner.warning`, `.circuit-node.faulted` | Documentation gap | Add a "Status semantics" table to the bible (or tokenise as `--status-*`), recording these as approved existing variants. Needs approval. |
| D-3 | §3 "Retain the existing CSS palette" | Other off-token literals: header gradient #122027 → #281B1A; deep surfaces #0E191F, #0D171C, #101C22; radius literals 4px and 8px (outside 6/10/14). | `styles.css` lines ~169, 311, 406, 528, 548, 704 | Minor | Leave as-is; tokenise opportunistically when those components are next redesigned (GUG-059/060 UI redesigns). |
| D-4 | §3 colour system; §5 illustration | Phaser world art uses procedural placeholders with off-palette literals (#523428 roof, #3A4E57, #3A474C tarmac, #9A4630 mesa, #455860, #132028, #D9C8AA, #C59A6C, #7B4331). Map ground palettes (#D8B98E, #CCA97C, #C08A5E, #8C442E, …) aren't in the bible's world palette. | `src/game/FrontierScene.ts`, `src/game/sprites.ts`, `src/content/maps.ts` | Expected (placeholder art) | No action in GUG-035. The bible (§12) already classifies these as placeholders. Replace under GUG-037 (ranch benchmark) and GUG-039/045/046, on the GUG-010 geometry contract. |
| D-5 | §5 "No essential text baked into sprites"; §4 "avoid long uppercase" | Building names are drawn as uppercase Phaser text centred on the **collider** rectangle (`col.label.toUpperCase()`), so label placement is coupled to collision geometry. The text isn't baked into textures. ✅ | `FrontierScene.drawEnvironment` | ~~Coupling (owned by GUG-010)~~ **Resolved by #104** | Done: labels are now an optional per-object `label`, positioned from the object's first visual rather than its collider, and can be dropped when the art carries its own signage. See §3.1. |
| D-6 | §8 "Keep collision, visual bounds… independent under GUG-010" | Building art (`drawBuildingCollider`) is drawn from collider rectangles. This is the coupling GUG-010 exists to remove. | `FrontierScene.drawBuildingCollider` | ~~Known, owned by GUG-010~~ **Resolved by #104** | Done: art comes from `visuals[]` and colliders from `colliders[]`; tests prove replacing art leaves geometry and interactions unchanged. See §3.1. |
| D-7 | §8 Cowgirl / Scout identity | Current runtime sprites are 40×48 (player) and 34×28 (Scout) procedural canvases. Outfit variants rust #AD5035, sage #6E856B and orbit #4B6F7A exist; sage and orbit are off-token. Hat badges and red bandanas are preserved in the generator. | `src/game/sprites.ts` | Expected (placeholder art) | The bible protects these "existing appearance choices". GUG-036 should define final dimensions; GUG-040–043 own production. |
| D-8 | §10 Asset production contract | `public/assets/manifest.json` exists but doesn't follow the new `asset-manifest-template.json` schema (no registration, geometryRef, status or reviewers). | `public/assets/manifest.json` | Process gap | Adopt the template for **new** world assets starting with GUG-010 fixtures and GUG-037. Don't rewrite the v1.0 manifest retroactively. |

Guidance note G-1 (no code change): pure rust #AD5035 and gold #D6A050 don't meet text or non-text contrast on light panels, and rust doesn't on the dark panel. Today they're only used as fills or borders paired with compliant text. The bible already says "Do not assume every palette combination passes contrast". Designers should use strong rust #933E26 or midnight for text and indicators on light surfaces.

### 3.1 Decisions (2026-12-15)

The coordinator (repository owner) recorded these decisions after the bible was approved (#105). Approved exceptions are logged in [EXCEPTIONS-LOG.md](./EXCEPTIONS-LOG.md).

| ID | Decision | Outcome |
|---|---|---|
| D-1 | Fix | Midnight focus ring on light surfaces (`--focus-ring-on-light`), merged in #102. |
| D-2 | **Option B: tokenise** | The status and feedback colours are approved as existing variants and defined once as `--status-*` and `--feedback-*` tokens in `tokens.css`, with values unchanged (#106). `statusTokens.test.ts` keeps the literals out of components. Logged as **E-1**. |
| D-3 | **Defer** | Leave the off-token literals as they are. Tokenise them when GUG-059 and GUG-060 redesign those components. Logged as **E-2**, which expires then. |
| D-4 | **No action** | Placeholder world art is expected (bible §12). Since #104, the placeholder drawing lives in `src/game/rendering/placeholders.ts` and the map palettes in `src/content/maps/`. Production art replaces them under GUG-037, 039, 045 and 046 through `visuals[]`. |
| D-5 | **Resolved by #104** | Labels are decoupled from collision geometry (see the D-5 row). |
| D-6 | **Resolved by #104** | Building art is decoupled from colliders (see the D-6 row). |
| D-7 | **Approve the outfit variants** | The sage (#6E856B) and orbit (#4B6F7A) outfit colours in `src/game/sprites.ts` are approved variants. Final sprite dimensions and production stay with GUG-036 and GUG-040 to 043. Logged as **E-3**. |
| D-8 | **New assets only** | Every new asset uses `asset-manifest-template.json`. The first example is `docs/world/geometry-kit-fixture-manifest.json` from #104, and GUG-037 follows. The v1.0 `public/assets/manifest.json` (fonts, badge SVGs, licences) isn't rewritten. |

### 3.2 Open deviations: ranch V2/V3 and Redshift Badlands environment work (2026-12-20)

Found while reviewing #115 (ranch V2, merged), #116 (ranch V3) and the stacked Redshift Badlands PRs #117 → #118 → #119 → #120. **None of these is decided.** Each needs a coordinator decision before it is fixed, given an exception in [EXCEPTIONS-LOG.md](./EXCEPTIONS-LOG.md), or turned into backlog work. No existing GUG issue was changed: where a deviation overlaps a ticket, the ticket is named here only.

"Introduced in" names the first PR that brings the deviation in. The Badlands PRs build on #116, so they inherit everything in #116.

#### Standards and approved decisions

| ID | Rule | Finding | Introduced in | Overlapping tickets | Decision needed |
|---|---|---|---|---|---|
| D-9 | E-3: sage and orbit outfits carry into production sprites | When the R2 art loads, `resolveCowgirlTexture` ignores `state.appearance`. Every player is drawn in the rust jacket, and the hat-badge choice is also lost. **Player-visible regression.** | #116 | GUG-040, GUG-056 | Before merging: tint or draw sage and orbit variants, or record a time-limited exception. |
| D-10 | S-4: cowgirl canvas 40×48, Scout 34×28 | The R2 cowgirl is displayed at 32×48 and the R3 Scout at 36×28. `PLAYER_SPRITE_BOX` changed to match. | #116 | GUG-036, 040, 041 | Amend S-4, or resize the art to the standard. |
| D-11 | S-8 / S-10: directions south, north, east, west; filenames suffixed `-south` | The files and asset IDs are `cowgirl-front`, `-right`, `-back` and `-left` (the same for Scout). | #116 | GUG-036, 040, 041 | Rename to the standard, or amend S-10. |
| D-12 | Bible §11 and [ASSET-APPROVAL.md](./ASSET-APPROVAL.md): each asset is approved individually | Assets are marked `"status": "final"` without an approval record: the R13 ranch kit (#115, merged), the R14 ground decals (#116), and the Badlands B1–B4, B8 and B9 packs (#117–#120). R2 and R3 are approved as *design references* (GUG-036 brief), but their runtime slices are not. | #115, #116, #117–#120 | GUG-037, 045 | Run the approval checklist per pack, or mark the entries as candidates until it is done. |
| D-13 | D-8: new assets use `asset-manifest-template.json` | New art is appended to the v1.0 `public/assets/manifest.json` as wildcard (glob) entries, with no registration, geometryRef or reviewers fields. | #115, #116, #117–#120 | — | Move the entries to the template, or amend D-8. |
| D-14 | S-9: contact shadows Midnight #192A32 at 25–35% opacity | The shadows are `0x1c1712` at 6.5–22% opacity, drawn per object type. The colour predates #116; V3 lowers the opacity further, and #117 extends the same approach to the canyon. | #116, #117 | GUG-047 | Amend S-9 to match the shipped look, or bring the shadows to the standard. |
| D-15 | S-1: 1 world unit = 1 CSS px at gameplay zoom 1 | The ranch now plays at 1.5× (ADR-007, #115), while the canyon and observatory stay at 1×. The two biomes are framed differently, and characters appear 1.5× larger on the ranch. | #115, #117 | GUG-068 | Approve the per-map zoom and amend S-1, or use one exploration zoom on every map. |
| D-16 | S-4 scale consistency (one object, one scale) | The canyon uses a separate, smaller `canyon-wayfarer-ship` (256×176 world units) so the mesas dominate. The ranch uses the R5 ship at full size. | #118 | GUG-044 | Approve a "forced perspective" exception, or use one ship scale. |

#### Camera, HUD and accessibility

| ID | Rule | Finding | Introduced in | Overlapping tickets | Decision needed |
|---|---|---|---|---|---|
| D-17 | GUG-068 criterion: "without exposing invalid map regions" | Overview mode removes the camera bounds and fills the area beyond the map with a flat colour (#C7A579 on the ranch, #BC7C5E in the canyon). | #116, #117 | GUG-068 | Approve off-map backdrop in Overview, or keep Overview inside the map. |
| D-18 | ADR-008 (ranch V3): "zero clipped landmarks" | **Bug.** Overview zoom has a floor of 0.45, so a 360×800 phone shows about 800 of the ranch's 1280 world units across, and landmarks are cut off. The canyon (1536 wide) is cut off further. No test covers Overview on mobile. | #116 | GUG-068 | Fix (lower the floor or allow panning), and add a mobile Overview test. |
| D-19 | GUG-057: "retain readable objectives"; GUG-065 text scaling; bible §13 | The HUD shrinks: the smallest label is 0.6rem (≈9.6 px) and tool buttons are 30 px tall (from 32 px). The mission card narrows from 332 to 296 px (#116), then to 268 px, or 238 px in Overview (#119). | #116, #119 | GUG-057, 065 | Run an accessibility check (minimum text size, touch target size), then accept, or revert to the previous sizes. |
| D-20 | Bible §9 interaction prompts | The world-space prompt drops the action label ("Use Radio Console"); only the `[E]` keycap remains above the object. The bottom HUD bar carries the label. | #119 | GUG-051, 064 | Approve the single-prompt pattern, and decide how it behaves with the persistent-labels setting. |
| D-21 | Reduced motion (ADR-005) | With reduced motion on, the Inspection camera lean snaps by up to 48 px whenever the nearby object changes. A jump may be harsher than the eased motion it replaces. | #116 | GUG-068 | Disable the lean under reduced motion, or accept the snap. |

#### Scope and ticket order

| ID | Rule | Finding | Introduced in | Overlapping tickets | Decision needed |
|---|---|---|---|---|---|
| D-22 | Working agreement: issues in order, nothing silently re-scoped | These PRs deliver parts of v1.2 tickets while v1.1 (GUG-006 to 016) is still open: character art and turning (GUG-040, 041), procedural idle, blink and tail animation (GUG-042, 043; the blink is a drawn rectangle over the R2 face), ground decals (GUG-048, before its dependency GUG-038), ambient animation (GUG-052), foreground occluders (GUG-047), the Badlands asset pack (GUG-045), HUD reduction (GUG-057) and camera modes (GUG-068, before its dependency GUG-006). No PR links an issue. | #115–#120 | Listed | When the tickets are revisited, decide for each whether the work counts as partial delivery, needs re-doing to the ticket's criteria, or is an approved exception. |
| D-23 | GUG-006: split FrontierScene | `FrontierScene.ts` grows by about 300 lines (#116) and about 120 more (#117–#120), adding camera modes, character art and locator rings. | #116, #117 | GUG-006 | Note the larger scope for GUG-006. |
| D-24 | GUG-015: asset loading budgets | Preloading becomes per-map and lazy (#117). Runtime art grows from 4.7 MB (main) by 14.2 MB of canyon art, so the canyon alone is about three times main's whole runtime art. | #117 | GUG-015 | Keep the lazy preload as the starting point for GUG-015, and set a budget. |
| D-25 | S-5 / F-1: rendering changes need performance measurement first | Global canvas smoothing is set to `imageSmoothingQuality = 'medium'` for every map. ADR-010 says `'high'`. | #119 | GUG-015 | Measure, then decide whether to keep it; correct the ADR either way. |

#### Process and records

| ID | Rule | Finding | Introduced in | Decision needed |
|---|---|---|---|---|
| D-26 | Source art is reproducible and traceable (bible §10) | Thirty-five source images (≈87 MB) are committed in a top-level `art/` folder rather than `docs/design-bible/reference/`. `prepare-canyon-v2.py` reads B8 sheets (`b8-canyon-*.png`) that aren't in the repository. `prepare-canyon-v3.py` and `-v4.py` default to `/home/antigravity/upload/<uuid>`, outside the repository. The Badlands runtime art can't be regenerated. | #117–#120 | Where the sources live (in the repository, Git LFS or external storage), and whether the B8/B9 sheets get committed. |
| D-27 | ADRs record decisions the coordinator approved | The ADR numbers collide: the Badlands stack predates the renumbering and adds its own `ADR-008`, while #116 already has `ADR-008-ranch-v3…`. The Badlands ADRs need to become 009–012. The ADRs were marked "Accepted" by the implementer. Some claims don't hold: "zero clipped landmarks" (D-18), "Chromium E2E compatible" while WebKit fails (#117–#120), and smoothing `'high'` (D-25). | #116, #117 | Renumber; set the status to "Proposed" until approved; correct the claims. |
| D-28 | Tests guard behaviour | The tests were loosened or made flaky:<br>• `navigation.spec.ts`: arrival tolerance relaxed from 0.5 to 2 units (#116).<br>• `traversal.spec.ts`: an extra waypoint before the workshop (#116).<br>• `badlands.spec.ts`: reads the player texture before the sprite exists, so it is flaky on WebKit (#117).<br>• `ranch-v2.spec.ts`: saves the same screenshot twice (08 and 10).<br>#117–#120 also branch from before the frame-based camera fix in #115, so WebKit fails `clickAndArrive(820, 440)` until `main` is merged in. | #116, #117 | Restore or justify each loosened assertion; merge `main` into the Badlands stack. |
| D-29 | Lore bible: no unapproved canon | Badlands V1 (ADR-008) added lore props (an "abandoned 2244 researcher radio camp", a Meridian relay dish). V2 removed them, and the final #120 map no longer contains them. The ADR text still describes them. | #117 | None for the map. Note in the ADR that V2 superseded this. |

## 4. Coordination handoffs

- **GUG-036** (perspective and sprite standards): owns final camera and sprite dimensions (bible §1, §5). Inputs: D-7, and the 1–2 px contour target in §5.
- **GUG-037** (ranch benchmark): the bible's §11 approval workflow and `ASSET-APPROVAL.md` apply. Inputs: D-4, D-8.
- **GUG-010** (geometry): D-5, D-6. The geometry kit preview images in `reference/` are provisional reference only (bible §11).

## 5. Verification log

This is a documentation-only change, so no runtime code was modified. Run on 2026-12-15 against branch `gug-035-visual-design-bible`, based on `41a4823`.

Environment: macOS (darwin, arm64), Node **v22.23.4** with npm 10.9.9. `.nvmrc` pins 22.23.5, which wasn't installed locally; CI uses `.nvmrc`. Playwright used Chromium, the only project configured.

| Command | Result |
|---|---|
| `npm ci` | ✅ |
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm test` | ✅ 4 files, 26 tests passed |
| `npm run build` | ✅ The existing chunk-size warning (> 500 kB, Phaser bundle) is unchanged |
| `npm run test:e2e` | ✅ 4/4 passed: Reconnect ending + reload persistence + zero external requests; Isolate ending; backup recovery and new-schema protection; 360×800 mobile with touch and reduced motion |

So First Contact progression, both endings, save recovery and the reduced-motion and mobile accommodations still pass their existing automated coverage.

Not performed: rendered screenshots at 1440×900 and 390×844, a 200% text-zoom check and a manual keyboard-only walkthrough (bible §13). This PR changes no visuals; those checks become mandatory for the first visual PR. The e2e suite regenerates `docs/screenshots/`, so those files were restored to keep this PR documentation-only.
