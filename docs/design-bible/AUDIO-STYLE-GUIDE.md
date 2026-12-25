# Audio style guide (GUG-069)

Status: **approved for implementation** (decisions in PR, standing instruction). Station names are proposals: they need narrative review against the [Lore Bible](../narrative/LORE-BIBLE.md) before any player sees them (see §4).

This guide does for sound what the [Visual Design Bible](./VISUAL-DESIGN-BIBLE.md) does for pictures. It sets the musical theme, the sound of each territory, the in-universe radio stations, the mix and the rules for rights and provenance. It covers the audio tickets: #70 soundscapes, #71 movement and equipment, #72 radio tuning, #73 Scout, #74 lifecycle, #75 location music, #76 stations, #78 volume controls.

`src/tests/audioStyleGuide.test.ts` keeps it honest. Every sound effect in `src/audio/soundAdapter.ts` must be listed in §5, and every audio file in the repository must have a manifest entry with full provenance (§7).

## 1. Sonic identity: Cosmic Americana

*Cosmic Frontier Modernism*, heard. Warm, analog, a little dusty, optimistic, never grand.

| Is | Is not |
|---|---|
| Warm sine and triangle tones, slow attacks, tape-like softness | Bright supersaws, trance arps, dubstep basses |
| Pitch glides that suggest a pedal steel or a slide guitar | Literal country pastiche, banjo-roll clichés, yodels |
| Open fifths, pentatonic melodies, unhurried 6/8 "lope" | Dense chords, drum kits, driving four-on-the-floor |
| Radio texture: hiss, gentle crackle, carrier tones | Harsh digital noise, glitch stutters |
| Wide desert air, short warm room on interiors | Cathedral reverb, horror stingers |
| Quiet. The world is the foreground | Wall-to-wall score |

Three words for every sound review: **warm, spacious, mechanical-honest.** A switch sounds like a switch, a relay clicks like a relay.

## 2. The theme: "Standing Wave"

One original main theme, from which all music and musical cues come.

- **Key and mode:** D major pentatonic (D E F♯ A B), with a borrowed C♮ for a homesick colour at phrase ends.
- **Metre and tempo:** 6/8 at ♩. = 56, a walking horse rather than a gallop.
- **Motif (4 bars), in scale degrees:** `| 1 . 5 | 6 5 3 | 2 . 3 | 5 . . |` (D . A | B A F♯ | E . F♯ | A . .). It rises to the fifth, leans on the sixth and comes home to rest on an open fifth. Its answer ends on `♭7 – 1` (C♮ to D).
- **Harmony:** drones and open fifths over D, G and E: the cycle the current ambient pad already plays (`soundAdapter.ts`: D–A–E, G–D–A, E–B–E, D–A–D). B minor is held back as the one minor colour, for the observatory and the decision.
- **The three-pulse:** the Meridian beacon is the only carrier that pulses in threes (GUG-019). Music may echo that *rhythm* (three short notes) at story moments only: the signal lock, the recording, the decision. It must never reproduce the beacon's *sound* (a pure tone pulsing near 7.113 MHz on the waterfall), so music can't be mistaken for the puzzle's answer.
- **Variations by use:**

| Use | Treatment |
|---|---|
| Title / menu | Full motif and answer, triangle lead over fifths, 16 bars, loops seamlessly |
| Ranch (#75) | Motif fragments on a soft plucked tone, long gaps, porch-evening warmth |
| Redshift Badlands | Motif augmented (twice as slow), on a breathy pad; wind carries the rest |
| Observatory, unpowered | No melody: low drone on D with the occasional relay tick |
| Observatory, powered | Motif returns in a cold, glassy sine, the answer withheld until the decision |
| Signal lock / badge / upgrade stingers | First bar of the motif (1 – 5 – 6), 1–2 s |
| Endings | Reconnect: answer resolves to D, major and open. Isolate: answer ends on the C♮, quiet and unresolved but not sad. Equal weight and length: neither ending is the "good" one (Lore Bible: both valid) |

No lyrics, no vocals, no quotation of any existing tune. Melodies are checked against §7.4 before they ship.

**Implemented (GUG-075)** in `src/audio/music.ts`, synthesized at run time (§7.1, procedural), replacing the single ambient pad. Every loop is 16 bars on the D–G–E fifths (B minor colour for the powered observatory and Isolate). The music follows the title screen, the place (the same keys as the soundscape: ranch, canyon, observatory dark or powered) and, once the decision is made, its ending. A change crossfades over 3 s. Pausing (any modal) crossfades to 40% through a 900 Hz low-pass rather than stopping, and back on resume. The receiver panel silences it (§6).

## 3. Territory soundscapes (#70)

Each territory has a bed (a constant ambience) and spot sounds (occasional, placed or random). Beds loop seamlessly with at least 45 s before a repeat. Spot sounds are spaced at random, at least 6 s apart.

| Territory | Bed | Spot sounds | Avoid |
|---|---|---|---|
| **Standing Wave Ranch** | Light wind, distant crickets at dusk | Windmill creak, pennant flutter, greenhouse fan hum near the dome, the radio console's faint hiss near the porch. No farm animals beyond Scout until approved | Traffic, voices, birdsong from other continents |
| **Redshift Badlands** | Deeper, gustier wind with a canyon resonance | Pebble trickle, a hawk-like cry (synthesized, not a species), cable hum near the buried cable, survey-post ping when sampled | Thunder, rattlesnakes (startle), anything threatening |
| **Redshift Observatory, unpowered** | Room tone of a large cold space, faint wind through the gate | Settling metal ticks, a single dripping pipe | Horror creaks, sudden bangs |
| **Redshift Observatory, powered** | The same room plus a low 60 Hz-ish electrical hum, fans | Relay clicks, rack status beeps, the dish motor turning | Alarms that suggest danger when nothing is wrong |
| **Wayfarer interior / travel** | Soft engine purr | Panel chirps, landing-gear thunk | Rocket roar |

The powered/unpowered change crossfades over 2 s when the power circuit closes. The change is the reward, so the hum arrives gently.

**Implemented (GUG-070)** in `src/audio/ambience.ts`, synthesized at run time (§7.1, procedural):
- **Beds:** filtered pink or brown noise, 10 s buffers, looped from random start points with seamless joins. Slow filter wobbles make the gusts. The powered observatory adds a 60/120 Hz hum.
- **Spot sounds:** each has its own randomized timer.
- **Independence and level:** every territory is an independent loop with its own gain and timers, and a change crossfades over 2 s. The ambience bus has its own *Soundscape Volume* (#78). It sits about 4 dB under the music pad: beds measure −47 to −50 dBFS RMS against the pad's −44 at the default volume.
- **Muted or hidden:** nothing is scheduled while muted, at zero volume or while the tab is hidden.
- **Deferred:** the greenhouse fan, the radio-porch hiss, the cable hum and the dish motor need positional audio, which comes later. The Wayfarer interior has no map yet.

## 4. In-universe radio stations (#76)

The ranch radio and the Wayfarer receiver can play stations. They are diegetic: the music comes from a receiver in the world, so it is band-limited (about 200 Hz–6 kHz), lightly saturated, with a whisper of hiss.

Rules:
- **No real or commercial recordings, no real station names or call signs**, and nothing that imitates a real broadcaster's jingle.
- **No voices** until recorded dialogue is approved. Stations identify themselves with a short musical ident instead.
- **The beacon frequency is never a station.** Stations sit well away from 7.113 MHz and the three GUG-019 carriers, and they are muted while the receiver panel is open, so tuning stays a fair puzzle.
- Names must pass narrative review. The Lore Bible approves no factions or named institutions, so stations are local and modest: a homestead's own playlist, an automatic weather service and a night broadcast with no stated owner.

Proposed stations:

| Id | Proposed name | Identity | Content | Ident |
|---|---|---|---|---|
| `homestead` | **Porch Light** | The ranch's own music, warm and close | Arrangements of the "Standing Wave" theme and two companion tunes in the same palette | Motif bar 1 on a plucked tone |
| `sonde` | **Weather Sonde** | An automated weather service, mechanical and calm | Procedural: soft chimes encoding wind and temperature, steady carrier, no melody | Two-tone chime |
| `nightsky` | **Long Night** | A slow, spacious night broadcast whose source is never named | Sparse pads and glassy tones, the theme augmented and broken up | A rising fifth, very soft |
| `off` | Off | — | Silence (beds and effects continue) | — |

The chosen station is saved as a preference, not in the save game (#76), and survives reloads.

**Implemented (GUG-076)** in `src/content/stations.ts` (names and identities) and `src/audio/stations.ts` (programmes and receiver), synthesized at run time (§7.1):
- **Choosing:** Pause → *Ranch Radio Station*, with each station's identity shown beneath. Saved as `radioStation`, default Off.
- **Where it plays:** from the ranch radio, so only while the player is at the ranch, where it takes the place of the ranch music (crossfading). Elsewhere the place's music plays as usual.
- **Sound:** every programme loop opens with its ident. The receiver band-limits to 200 Hz–6 kHz, saturates lightly (tanh) and adds hiss, then trims to about the level of the music it replaces. Stations play on the Radio & Dialogue bus (#78), so *Radio & Dialogue Volume* sets them.
- **Muting and pause:** stations are muted while the receiver panel is open and duck with pause like the music.
- **Content:** Porch Light plays the theme and two companion tunes. Weather Sonde's chime groups never number three, so nothing echoes the beacon's three-pulse. Long Night plays the motif augmented three times over.
- **Frequencies:** stations show no frequency, so none can be confused with 7.113 MHz or the GUG-019 carriers.
- **Broadcasts (GUG-077, proposed):** stations carry text on a teletype line: Weather Sonde reports, Porch Light notices and Long Night transmissions. Playing a station at the ranch for 4 s of game time logs what it carries; see `docs/narrative/BROADCASTS.md`. Still no voices.

## 5. Sound effects vocabulary

Every effect is short (under 0.6 s, stingers under 2 s), starts within 10 ms of its action, and has a visual equivalent: no information is carried by sound alone (§6).

### 5.1 Current effects (`SfxName` in `src/audio/soundAdapter.ts`)

| Name | Plays when | Character |
|---|---|---|
| `uiClick` | A panel button is pressed | Soft wooden tick, falling |
| `radioStep` | The dial moves one step | Tiny detent click |
| `signalLock` | The beacon is identified | Two rising sine notes (a fifth apart) |
| `collect` | An item enters the satchel | Bright two-note lift |
| `travel` | The Wayfarer departs | Swelling glide up |
| `samplePost` | A survey post is sampled | Three-note rising chime |
| `dogCue` | Scout signals a find (the buried cable) | A single friendly bark (GUG-073; was two chirps) |
| `powerSwitch` | The power circuit closes | Heavy clunk, then a rising hum |
| `relaySuccess` | The relay channels are restored | Three-note major arpeggio |
| `error` | An action is refused | Short low buzz, gentle, never harsh |
| `badge` | A mission patch is earned | Four-note fanfare built on the motif |
| `upgrade` | The receiver upgrade is installed | Rising four-note figure ending on a sine |
| `latch` | The supply locker opens | Steel latch click and a short metal swing |
| `fabric` | The satchel opens | Soft canvas swish |
| `toolbox` | The workshop bench opens | Tools shifting in a steel box |
| `fuseSeat` | The fuse is fitted | Firm snap |
| `cableUncoil` | The cable is fitted | Rubbery slide, then a brass terminal click |
| `machinery` | The power switch is thrown without power | Heavy mechanical clunk |
| `scoutSniff` | A dialogue shows Scout sniffing | Three quick sniffs |
| `scoutHuff` | A dialogue shows Scout curious or alert; he gets back to her after falling behind (at most every 20 s) | A soft, contented huff |
| `scoutWag` | A dialogue shows Scout happy | Three soft tail thumps on the ground |
| `callMara` | A letter from Mara Venn arrives (GUG-092; Radio & Dialogue bus) | Two low brass-like notes, rising |
| `callInez` | A letter from Inez Vale arrives (GUG-092; Radio & Dialogue bus) | A soft falling fifth |
| `callKit` | A letter from Kit Rook arrives (GUG-092; Radio & Dialogue bus) | A quick upward skip, like a bell on a mail bag |

### 5.2 Planned families

| Ticket | Family | Guidance |
|---|---|---|
| #71 | Footsteps (implemented in `src/audio/foley.ts`: dirt at the ranch, gravel in the Badlands, grating in the observatory; the porch isn't walkable) | One set per surface: dirt, porch wood, observatory grating, gravel. At least 4 variations each, with small random pitch (±3%) and level (±2 dB) changes. Scout's paws are lighter and quicker |
| #71 | Equipment | Locker latch, toolbox, cable uncoil, fuse seat, switch, crate lid. Honest mechanical sounds, brass and steel |
| #72 | Radio tuning (implemented in `src/audio/receiver.ts`, driven by `receiverMix` in `src/domain/puzzles/radio.ts`; the panel's *Speaker* line says what is heard) | Band noise that thins as the dial nears a carrier; each GUG-019 carrier has its own timbre: a steady sonde tone, a warbling mast harmonic, the beacon's three-pulse. The lock adds the `signalLock` tones. Gain 1 buries the beacon in hiss; gain 5 clips into gentle distortion, matching the on-screen readout |
| #73 | Scout (implemented in `src/audio/scout.ts`; cues and paws on the *Companion Volume* setting) | Sniffing, a soft "huff", tail thumps, a single friendly bark at a find. No growls, whines of pain or yelps. Barks are never louder than the UI and never repeat more than twice |

## 6. Mix, levels and accessibility

**Buses.** Master, then Music, Ambience, Effects and Radio/Dialogue. Each has its own volume (#78); Mute silences all of them. Saved settings that predate a bus default it to 100% of the old music or SFX value, so nobody's mix changes on upgrade.

**Implemented (GUG-078):** *Master*, *Music*, *Soundscape* (ambience), *Effects* and *Radio & Dialogue* volumes in Pause, each saved on its own (`masterVolume`, `musicVolume`, `ambienceVolume`, `sfxVolume`, `radioVolume`). Every bus feeds a master gain. Radio & Dialogue carries the receiver speaker now, and stations and recorded dialogue when they arrive; the radio's step and lock tones stay effects. Settings saved before #78 take Soundscape from Music and Radio & Dialogue from Effects. A master at 0% is treated like Mute.

**Levels** (measured on the delivered file, before bus gain):

| Material | Target |
|---|---|
| Music beds | −20 LUFS integrated |
| Ambience beds | −24 LUFS integrated |
| Effects | −16 LUFS short-term peak |
| Stingers | −14 LUFS short-term |
| All | True peak ≤ −1 dBTP |

**Ducking.** Music dips 6 dB under stingers and dialogue and returns over 0.8 s. Stations and music are muted, not ducked, while the receiver panel is open.

**Lifecycle (#74).** Nothing plays before the first user gesture (ADR-003). Sound pauses when the tab is hidden, and resumes on return. When the game is paused, music ducks and muffles instead (GUG-075) and interface sounds still play. A scene restart never doubles a loop: at most one bed and one music track at a time. Long loops fade in and out over at least 0.5 s, never cut.

**Accessibility.**
- Every sound with meaning has a visual equivalent already in the game: the lock readout, banners, Scout's cue bubble, the power status dot. New sounds must keep that true.
- No sudden loud sounds; no sustained energy above 8 kHz; no strobing rhythms faster than 3 per second.
- Sounds that repeat on every step stay quiet and varied, so they don't become fatiguing.
- Mute and every volume apply at once, without a reload.

## 7. Rights and provenance

### 7.1 Allowed sources

1. **Procedural.** Synthesized at run time with the Web Audio API in this repository (the current state: `soundAdapter.ts`). Original and covered by the project licence.
2. **Original recordings and compositions made for the project.** The author assigns or licenses the rights to the project in writing, and the agreement is kept by the repository owner.
3. **Commissioned work** under a written licence that allows distribution in the game and its trailers, with no time limit.
4. **CC0 or public-domain recordings** from a source that states the licence clearly. Field recordings only (wind, gravel, metal), never music.
5. **CC BY recordings** for effects only, with the credit recorded in the manifest and shown in the credits.
6. **AI-generated audio** only from a service whose terms grant commercial use of the output, with the service, date and terms recorded. Prompts never name artists, songs, film scores or games.

### 7.2 Not allowed

- Commercial recordings or excerpts, however short; sampled loops from tracks.
- CC BY-NC, BY-ND or ShareAlike material, or anything with unclear terms.
- Sound-alikes of existing works, or of a recognizable artist's or game's signature sound.
- Real broadcast audio, station idents or call signs.
- Audio fetched from the network at run time (A15: zero external requests).

### 7.3 Manifest record

Every audio file in the repository gets an entry in `public/assets/manifest.json` before it merges. A glob may cover a family, as image entries already do. The test enforces the fields:

```json
{
  "id": "ranch-bed-wind",
  "path": "src/assets/audio/ranch/bed-wind.m4a",
  "type": "audio/mp4",
  "origin": "original-recording",
  "status": "final",
  "license": "Assigned to the project by the author",
  "attribution": "Field recording, desert wind; edited to a 60 s seamless loop for GUG-070",
  "author": "Name or handle as the author wishes to be credited",
  "source": "Where it came from: session date, URL of a CC0 page, or the commission reference"
}
```

`origin` is one of: `procedural`, `original-recording`, `original-composition`, `commissioned`, `cc0`, `cc-by`, `ai-generated`. For `cc-by` the `attribution` holds the exact credit line.

### 7.4 Originality check for music

Before a melody ships, the composer confirms in the PR that it was written for the project and not adapted. They also check the motif against a melody search (for example, a hum-to-search service) and record the result. Similarity to a known tune in more than three consecutive notes and rhythm means rewriting.

### 7.5 Files and budgets

- **Masters:** 48 kHz, 24-bit WAV, kept out of the bundle (with the repository owner or under `docs/` only if small).
- **Shipped:** AAC in MP4 (`.m4a`), which all three supported browsers decode. Music and beds 128 kbps stereo; effects 96 kbps mono.
- **Location:** `src/assets/audio/<territory>/` for beds and music, `src/assets/audio/sfx/` for effects, kebab-case names (S-10 style).
- **Loading:** like art (ADR-016). Effects are essential and load at start; territory beds and music load with the territory and are released after it.
- **Budgets:** essential effects ≤ 1 MB in total; each territory's audio ≤ 3 MB to download. The budget tests extend to audio when the first file lands.

## 8. Review checklist (PRs that add sound)

- [ ] Fits §1: warm, spacious, mechanical-honest
- [ ] Uses the theme or its palette (§2) for any music
- [ ] Has a visual equivalent if it carries information (§6)
- [ ] Meets the levels in §6, with loops that are seamless and fade
- [ ] Manifest entry complete (§7.3); originality recorded for music (§7.4)
- [ ] Within budget (§7.5)
- [ ] Mute and volume apply immediately; nothing plays before a gesture
