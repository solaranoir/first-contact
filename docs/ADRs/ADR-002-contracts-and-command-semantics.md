# ADR-002: Shared Contracts, Command Semantics, and Safe Extensions

- **Status:** Accepted
- **Date:** 2026-12-15
- **Context:** Section 9 of the development brief defines the normative `GameState` contract and command union. Section 2 also specifies customizable player name and appearance, and Section 6.3/6.6 specify persistent solved states and puzzle hints.

## Decision
1. **Normative Contract Preservation:** All fields specified in Section 9 (`schemaVersion: 1`, `playerName`, `dogName`, `location`, `position`, `step`, `inventory`, `collectedSources`, `surveyPosts`, `radioIdentified`, `cableFound`, `power`, `relaySolved`, `recordingDecoded`, `decision`, `upgradeInstalled`, `badges`, `discoveries`, `pennant`) are implemented verbatim and validated with Zod. *Amended by ADR-012 (GUG-008): `step` is now stored as First Contact's stage in `quests`, and `schemaVersion` is 2. Amended by ADR-013 (GUG-009): `location` is a registered location ID validated against the location registry, not a fixed enum; the stored values are unchanged.*
2. **Backward-Compatible Extension (`appearance`):** To support customizable cowgirl appearance without breaking normative fixtures, `GameState` accepts an optional `appearance` object `{ outfit: 'rust' | 'sage' | 'orbit'; hatBadge: 'star' | 'crescent' | 'sun' }` defaulting to `{ outfit: 'rust', hatBadge: 'star' }` during Zod parsing and initial state creation.
3. **Command Extension (`CUSTOMIZE_PROFILE` & `RESET_POWER_PUZZLE`):**
   - All 15 normative commands are implemented with exact names and payloads: `START_MISSION`, `IDENTIFY_SIGNAL`, `COLLECT`, `TRAVEL`, `SAMPLE_POST`, `INVESTIGATE_CABLE`, `INSTALL_FUSE`, `INSTALL_CABLE`, `SET_SWITCH`, `SELECT_RELAY`, `DECODE_RECORDING`, `CHOOSE_DECISION`, `INSTALL_UPGRADE`, `SET_PENNANT`, `CHECKPOINT_POSITION`.
   - One optional non-destructive command `UPDATE_PROFILE` updates `playerName`, `dogName`, and `appearance` before or during play.
4. **Derived & Idempotent Rules:**
   - `isPowerRestored(state)` is strictly derived from `power.fuseInstalled && power.cableInstalled && power.switchClosed`.
   - Repeated `COLLECT`, `SAMPLE_POST`, `INVESTIGATE_CABLE`, `INSTALL_FUSE`, `INSTALL_CABLE`, `INSTALL_UPGRADE`, and `START_MISSION` are safe and never duplicate items, badges, or discoveries or regress mission steps.
   - `CHOOSE_DECISION` is immutable once selected (except via explicit New Game).
   - Return visits to earlier locations (`ranch`, `canyon`, `observatory`) never regress `step`.

## Consequences
- Any fixture matching the normative Section 9 schema validates cleanly without migration.
- All command invariants are enforced at the domain reducer boundary, not just in UI controls.
