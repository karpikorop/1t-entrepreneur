/** Seed data is fake, but its prices and days follow one real time zone. */
export const SEED_TIME_ZONE = "Europe/Kyiv";

/** The seed covers about three months of business days, from Monday 2026-08-03. */
const START = Date.UTC(2026, 7, 3);
const DAY = 86_400_000;

export const SEED_DAYS = 65;

/** The date of a business day: day 0 is the first Monday, weekends are skipped. */
export function businessDay(day: number): Date {
  const weeks = Math.floor(day / 5);
  return new Date(START + (weeks * 7 + (day % 5)) * DAY);
}

/** A moment on a business day, in UTC. */
export function at(day: number, hour: number, minute = 0): Date {
  const date = businessDay(day);
  date.setUTCHours(hour, minute);
  return date;
}

export function isLastDayOfMonth(day: number): boolean {
  return businessDay(day + 1).getUTCMonth() !== businessDay(day).getUTCMonth();
}
