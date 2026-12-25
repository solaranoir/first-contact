/** GUG-053: times of day for outdoor lighting, and the setting that chooses one. */
export const TIMES_OF_DAY = ['dawn', 'day', 'sunset', 'night'] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

/** One fixed time, or 'passing': a full day every 24 minutes of play. */
export const TIME_OF_DAY_SETTINGS = ['day', 'dawn', 'sunset', 'night', 'passing'] as const;
export type TimeOfDaySetting = (typeof TIME_OF_DAY_SETTINGS)[number];

export const TIME_OF_DAY_LABELS: Readonly<Record<TimeOfDaySetting, string>> = {
  day: 'Day (as designed)',
  dawn: 'Dawn',
  sunset: 'Sunset',
  night: 'Night',
  passing: 'Passing (a full day every 24 minutes of play)',
};
