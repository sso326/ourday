/** The wedding's local time, independent of the guest device's timezone. */
export type GardenMood = 'daylight' | 'golden-hour' | 'evening';
export function gardenMoodAt(date: Date): GardenMood {
  const hour = (date.getUTCHours() + 9) % 24;
  if (hour >= 6 && hour < 17) return 'daylight';
  if (hour >= 17 && hour < 19) return 'golden-hour';
  return 'evening';
}
