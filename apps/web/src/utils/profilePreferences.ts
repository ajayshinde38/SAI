export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
export function normalizeProfileTimezone(timezone?: string | null): string {
  return !timezone || timezone === 'Asia/Calcutta' ? DEFAULT_TIMEZONE : timezone;
}
export function profileTimezones(): string[] {
  let zones: string[] = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = ['Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney']; }
  return [DEFAULT_TIMEZONE, 'UTC', ...[...new Set(zones.map(normalizeProfileTimezone))].filter((zone) => zone !== DEFAULT_TIMEZONE && zone !== 'UTC').sort()];
}
