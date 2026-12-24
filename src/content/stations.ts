/**
 * GUG-076: the in-universe radio stations (AUDIO-STYLE-GUIDE §4). Local and modest, no factions or
 * institutions (Lore Bible), no real names or call signs, and no voices: each station identifies
 * itself with a short musical ident.
 */

export const STATION_IDS = ['off', 'homestead', 'sonde', 'nightsky'] as const;
export type StationId = (typeof STATION_IDS)[number];
export type OnAirStation = Exclude<StationId, 'off'>;

export interface StationInfo {
  name: string;
  /** One line for the selector: what the station is. */
  identity: string;
}

export const STATIONS: Readonly<Record<StationId, StationInfo>> = {
  off: { name: 'Off', identity: 'The ranch radio is quiet. Soundscapes and effects carry on.' },
  homestead: { name: 'Porch Light', identity: 'The ranch’s own music, warm and close: the Standing Wave tune and two companions.' },
  sonde: { name: 'Weather Sonde', identity: 'An automatic weather service: calm chimes counting out the wind and temperature.' },
  nightsky: { name: 'Long Night', identity: 'A slow, spacious night broadcast. Nobody says where it comes from.' },
};

/** Stations play from the ranch radio, so only while the player is at the ranch. */
export function stationFor(choice: StationId, location: string | null): OnAirStation | null {
  return choice !== 'off' && location === 'ranch' ? choice : null;
}
