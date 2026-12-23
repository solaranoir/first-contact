# GUG-091: Source-to-canon reconciliation

Reviewed against `solaranoir/first-contact` commit `41a4823` (v1.0) on branch `gug-091-lore-bible`, 2026-12-15. Lore Bible v1.1 says it was written against a supplied snapshot, not a live revision. This document records the live check. **No runtime code was changed to fit the lore** (VERIFICATION.md step 1).

## 1. Established facts: verified in source

| Canon claim (status E) | Source | Verified |
|---|---|---|
| Mission `last-broadcast`, "First Contact: The Last Broadcast" | `src/content/mission.ts` `MISSION_ID`, `MISSION_TITLE` | ✅ (automated) |
| 12 step states in order arrival → complete | `src/domain/schemas.ts` `MissionStepSchema`; `mission.ts` `MISSION_STEPS` | ✅ (automated) |
| Branches `reconnect` / `isolate`; decision persistent | `schemas.ts` `DecisionSchema`; `reducer.ts` `CHOOSE_DECISION` rejects a second choice | ✅ (automated) |
| Badges Signal Wrangler and Frontier Engineer, identical on both branches | `mission.ts` `BADGES`; `reducer.ts` | ✅ (automated) |
| 6 territories, 7 chart cards (SW-01, RB-09, RB-09A, CM-22, VR-15, DR-40, SE-??), 3 playable maps | `mission.ts` `TERRITORIES`; `maps.ts` `MAPS` | ✅ (automated) |
| Default names Juno and Scout, both renameable | `reducer.ts` `createInitialState` | ✅ (automated) |
| Redshift out of service 43 years | `dialogue.ts` ("Forty-three years out of service"); `mission.ts`; `items.ts` | ✅ |
| Three-pulse tone in the 7.1 MHz band; carrier 7.113 MHz, strength ≥ 85%, tolerance ±200 Hz | `dialogue.ts`; `domain/puzzles/radio.ts` (`RADIO_DETECTION_THRESHOLD = 85`, `RADIO_TOLERANCE_HZ = 200`) | ✅ |
| Frontier Repair Kit, 30A Meridian Cartridge Fuse, Shielded Feeder Cable, Wideband Meridian Pre-Amp | `src/content/items.ts` | ✅ (see R-3) |
| Survey posts North Spire, Ironwood Ridge, Dry Wash Basin, in any order | `mission.ts` `SURVEY_POSTS`; `maps.ts` | ✅ |
| Companion finds the conduit only after all three posts | `reducer.ts` `INVESTIGATE_CABLE` gate; existing domain test | ✅ |
| Relay A open circuit, B healthy, C noisy; select B | `domain/puzzles/engineering.ts` `RELAY_CHANNELS` | ✅ |
| Three recording fragments, verbatim, order 1-2-3 | `engineering.ts` `CANONICAL_RECORDING_FRAGMENTS` | ✅ (automated) |
| "It listened." appears only after decoding | `dialogue.ts` `getStarChartDialogue` (`recordingDecoded`) | ✅ (automated) |
| Reconnect: Copper Meridian, Dry Creek and Solitude light up "for the first time in a decade"; new harmonic | `mission.ts` `ending-reconnect` | ✅ (automated) |
| Isolate: kept off the public grid, tape preserved, private research marker, no indicator claim | `mission.ts` `ending-isolate` | ✅ (automated) |
| Same upgrade on both branches; antenna text differs (settlement chatter vs passive listening) | `dialogue.ts` `getAntennaDialogue` | ✅ (automated) |

"Automated" means `src/tests/canonRegister.test.ts` or `src/tests/branchContinuity.test.ts` enforce it.

## 2. Discrepancies (documented, not changed)

| ID | Bible says | Source has | Assessment / proposed handling |
|---|---|---|---|
| R-1 | "11 story beats plus completion state (12 registry entries)" | Before GUG-016, `MISSION_STEPS` gave `complete` `beatNumber: 12`, so the UI presented 12 numbered beats | **Resolved by GUG-016:** the completion state is no longer numbered. The HUD shows "Beat 1/11" to "Beat 11/11", then "Complete"; the journal lists 11 numbered beats and the completion card. **GUG-058:** the HUD no longer shows a counter; it names the beat and states the objective. Beat numbers remain in content and in the journal's chapter list. |
| R-2 | "Use current dogName, not hardcoded Scout… existing fixed titles are legacy content to review separately" | Two fixed titles: the `companion` step "Scout's Lead" and the discovery "Scout's Buried Conduit" (`mission.ts`). Dynamic dialogue correctly uses `dogName` (tested). | Known legacy content, as the bible anticipates. Proposed follow-up: derive these titles from `dogName`. That's a content change affecting the journal, so it needs approval; it doesn't affect saves because IDs stay the same. |
| R-3 | Item canon "30A Meridian Cartridge Fuse" | Mission objective and hints say "Spare Fuse" and "30A Spare Fuse"; the locked-travel reason says "Spare Fuse" | Terminology inconsistency only; same item ID `spare-fuse`. Proposed: align the copy when GUG-058 touches mission text. |
| R-4 | Silent Expanse: "no confirmed inhabitants… motive"; M-01 source unresolved | The reconnect ending says the harmonic comes "from the Silent Expanse"; the antenna says "from beyond the Meridian Line" | Consistent. The text gives a direction only, not an identity or intent. Future writers must keep it at direction-only. |
| R-5 | Canon register `approvedDecisions` | `territorial-cultures` and `recurring-character-candidates` have no matching `facts[]` record. They're represented by `territories[].cultureStatus/theme` and `characters[]` with `approved-candidate`. The other five decisions do map to fact IDs. | Not an error. Recorded so tooling doesn't treat them as dangling. |

## 3. Things the bible correctly leaves open
Player surname, age, ancestry and pronouns aren't fixed anywhere in source (✅). No NPCs are implemented (✅). Mara Venn, Inez Vale and Kit Rook are absent from runtime, as required. "SAGE" doesn't appear anywhere in source (✅).
