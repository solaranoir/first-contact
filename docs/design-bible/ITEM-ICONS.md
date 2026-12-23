# Inventory icon library (GUG-049)

One icon per item. Content refers to each icon by its stable ID (`ItemDefinition.icon`); the metadata and provenance are in `src/content/assets/itemIcons.ts`, and the bundled files are mapped in `src/ui/itemIconUrls.ts`.

| Icon ID | Item | Alt text (`ItemDefinition.iconAlt`) | Original as supplied |
|---|---|---|---|
| `item-repair-kit` | Frontier Repair Kit | Canvas tool roll holding two screwdrivers, a brass continuity tester and crimpers | Retro-Futurist Canvas Tool Roll-1.png |
| `item-spare-fuse` | 30A Meridian Cartridge Fuse | Cream ceramic cartridge fuse with brass end caps and a rust band | Vintage Ceramic Cartridge Fuse Icon-2.png |
| `item-replacement-cable` | Shielded Feeder Cable | Coil of teal-sheathed cable with copper braid and brass ring terminals | Retro Coiled Cable with Brass Terminals-3.png |
| `item-recording` | Redshift Magnetic Tape Reel | Teal open-reel tape spool with a blank paper tag tied to the hub | Retro Teal Tape Reel with Tag-4.png |
| `item-receiver-upgrade` | Wideband Meridian Pre-Amp | Brass-cornered pre-amp box with three dials, an amber lamp and a telescoping antenna | Retro-Futuristic Radio Amplifier Icon-5.png |

Two fuse drafts were supplied. *Icon-2* was chosen because its cool teal shadows follow the bible's lighting rule (§6) and its grain stays cleaner at 48 px. The other draft is not used.

## Files and sizes
- **Originals:** `docs/design-bible/reference/items/<icon-id>.png`, transparent, about 1254 px square.
- **Runtime:** `src/assets/art/items/<icon-id>.png`, 128 × 128 RGBA. That is exactly 2× the 64 px display size.
- **Large (GUG-061):** `src/assets/art/items/<icon-id>-large.png`, 256 × 256 RGBA. That is 2× the 128 px size on the satchel's detail card.
- **Regenerate** with `npm run art:items` (`scripts/prepare-item-icons.mjs`). The script:
  - trims each original to its opaque bounds;
  - centres it on a square with a 6% margin;
  - resamples it in Chromium;
  - warns if any corner is not fully transparent.

## Use
- `<ItemIcon itemId=… />` draws the icon on a recessed midnight tile, as in the supply locker (LockerPanel).
- `bare` drops the tile, as in the satchel pockets. `large` uses the `-large` file. `decorative` gives empty alt text, for use where the item's name already labels the control.
- The item's **name is always shown beside the icon**, so the icon never carries meaning alone (bible §9: *item silhouette plus text*).
- The alt text describes the picture rather than repeating the name.
- An unknown item or a missing file renders nothing, and the name still says what the item is.

## Legibility check
All five were reviewed at 64, 48 and 32 px on dark panel (#192A32) and cream paper (#EADCC3).
- All read clearly at 64 and 48 px.
- At 32 px, the teal cable loses contrast on the dark panel. Prefer 48 px or larger, or a lighter tile, if icons are later used smaller, for example in the HUD.

## Adding an icon
1. Generate the art with the brief: one object, transparent background, warm dark outline, light from the upper left, palette only, no text.
2. Save the original as `docs/design-bible/reference/items/item-<item-id>.png`.
3. Add the ID to `ICONS` in the script, then run `npm run art:items`.
4. Add a line to `ITEM_ICONS` and to `itemIconUrls.ts`.
5. Set `icon` and `iconAlt` on the item.

`src/tests/itemIcons.test.tsx` fails if any item lacks an icon, alt text or a 2× file.
