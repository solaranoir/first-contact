# Giddy Up Galaxy — First Contact: Game Design Summary

**Tagline:** *Ride far. Stay curious. Keep the signal alive.*

## Vision & Tone
*Giddy Up Galaxy: First Contact* is a single-player, exploration-first space-western browser adventure set in 2287 along the outer edge of the failing Meridian Line interstellar communications network. You play as an independent space cowgirl (customizable name, jacket tone, and hat badge) accompanied by a loyal brown-and-white Brittany spaniel (default name **Scout**, renameable).

Progression is driven entirely by curiosity, listening, frontier engineering, companionship, and discovery—never combat, survival timers, predatory monetization, or forced grinding.

## Core Loop
`Discover signal → Prepare expedition → Travel via Wayfarer → Explore & survey → Investigate with Scout → Salvage & repair → Diagnose & decode → Decide station fate → Return home → Upgrade & customize homestead`

## Implemented Scope (First Contact)
- **Three Bounded 2D Tilemaps (32px logical tiles):**
  1. **Standing Wave Ranch (`40×30`):** Desert homestead featuring the Ranch Cabin & Radio Console, Supply Locker, Frontier Workshop, Sun-Dome Greenhouse, Standing Wave Radio Mast (with Rust/Sage/Gold pennant & upgradeable parabolic dish), and the Wayfarer Landing Pad.
  2. **Redshift Badlands (`48×32`):** Rust-red sandstone canyons with three survey posts (*North Spire*, *Ironwood Ridge*, *Dry Wash Basin*), a buried conduit mound investigated by Scout, and the northeast Observatory Pass trailhead.
  3. **Redshift Observatory (`30×24`):** Decommissioned 43-year-old Meridian listening dome containing a Storage Bay Salvage Crate, Main Power Junction (`Battery → Fuse → Switch → Observatory Bus`), three-channel Relay Rack (`A / B / C`), Star Chart, and Central Telemetry Console.
- **Canonical Mission (`last-broadcast`):** Complete 11-beat narrative arc with two valid, non-judgmental ending branches (**Reconnect Station** vs. **Isolate Station**), persistent reload state, identical essential rewards (*Signal Wrangler* and *Frontier Engineer* mission patches + *Wideband Receiver Upgrade*), and full postgame free exploration.
- **Future Universe Teasers (Map/Narrative Only):** *Copper Meridian*, *Verdant Reach*, *The Drift*, and *The Silent Expanse* appear on the Wayfarer sector chart as locked teasers for future chapters.

## Walkthrough for Both Endings
1. **Arrival:** From the Standing Wave Ranch courtyard, walk north to the **Ranch Radio Console** (or press `L` to open Landmarks) and interact (`E`). Read the opening log (*“Forty-three years out of service. Apparently nobody told the transmitter.”*) and click **Log Mission & Open Receiver**.
2. **The Ether:** Sweep the receiver with the dial, step buttons or direct entry, watching the **spectrum** (one frame across the band) and the **waterfall** (recent history). Three fixed carriers share the band (GUG-019): a steady weather-sonde tone, a warbling harmonic from the ranch mast, and the Meridian beacon, the only one that pulses in threes. **RF Gain** (1–5, default 3) scales the display; gains 2–4 can lock, 1 buries the beacon and 5 overloads it, and the readout says which. Tune to the beacon (`7113000` Hz / `7.113` MHz; `90%` at the default gain) and press **Identify Signal**. Decoys and gain problems are refused with a specific reason.
3. **Prepare:** Walk east on the porch to the **Ranch Supply Locker** and collect both the **Frontier Repair Kit** and **30A Spare Fuse**.
4. **Depart:** Walk to the **Wayfarer Landing Pad** (or press `M`), select **Redshift Badlands**, and launch.
5. **Survey:** Sample all three marked survey posts (*North Spire*, *Ironwood Ridge*, *Dry Wash Basin*). Once all three are logged, you earn the **Signal Wrangler** badge and pinpoint the northeast ridge.
6. **Sidekick Clue:** Walk to the northeast **Buried Conduit Mound** and interact to ask **Scout** to trace the buried cable, revealing the observatory route.
7. **Restore Power:** Ascend to **Redshift Observatory** via the northeast gate or Wayfarer Map (`M`). Collect the **Shielded Feeder Cable** from the west **Storage Bay Salvage Crate**, then open the southwest **Main Power Junction**, replace the blown fuse and severed cable, and click **Close Breaker Switch**.
8. **Diagnose Relay:** Walk to the east **Meridian Relay Rack**, inspect Channels A (open circuit), B (healthy), and C (noisy), select **Channel B**, and confirm. You receive the **Redshift Magnetic Tape Reel** and **Frontier Engineer** badge.
9. **Decode Recording:** Interact with the central **Observatory Telemetry Console**. Reorder the three fragments using Up/Down buttons into `1 → 2 → 3`:
   - `(1)` *“Meridian control, this is Redshift Observatory.”*
   - `(2)` *“The signal is not coming from our transmitter.”*
   - `(3)` *“Something beyond the line is answering.”*
10. **Decide (Choose Your Branch):**
    - **Reconnect Ending:** Click **Reconnect Observatory** → three outer settlement indicators light up online alongside a new unknown signal from beyond the line.
    - **Isolate Ending:** Click **Isolate Observatory** → the station remains safely offline, your local recording is archived, and a private research marker is logged.
11. **Return & Upgrade:** Open the Wayfarer Map (`M`), fly back to **Standing Wave Ranch**, walk southwest to the **Frontier Workshop**, optionally choose your antenna pennant color (*Rust*, *Sage*, or *Gold*), and click **Install Receiver Upgrade** to complete the mission, view your ending summary & credits, and continue free exploration.
