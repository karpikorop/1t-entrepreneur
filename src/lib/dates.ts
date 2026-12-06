import { DateTime, IANAZone, Settings } from "luxon";

declare module "luxon" {
  interface TSSettings {
    throwOnInvalid: true;
  }
}

/** An invalid date throws instead of turning into "Invalid DateTime" text. */
Settings.throwOnInvalid = true;

export const DEFAULT_TIME_ZONE = "Europe/Kyiv";

export const isTimeZone = (value: string): boolean => IANAZone.isValidZone(value);

/** A moment as "07.11.2026 12:40" in the time zone. */
export function formatDateTime(date: Date, timeZone: string): string {
  return DateTime.fromJSDate(date, { zone: timeZone }).toFormat("dd.LL.yyyy HH:mm");
}

/** A moment as "07.11.2026" in the time zone. */
export function formatDate(date: Date, timeZone: string): string {
  return DateTime.fromJSDate(date, { zone: timeZone }).toFormat("dd.LL.yyyy");
}

/** A calendar date "2026-11-07" as "07.11.2026". */
export function formatCalendarDate(isoDate: string): string {
  return DateTime.fromISO(isoDate, { zone: "utc" }).toFormat("dd.LL.yyyy");
}

/** The calendar date "2026-11-07" of a moment in the time zone. */
export function localDate(date: Date, timeZone: string): string {
  return DateTime.fromJSDate(date, { zone: timeZone }).toISODate();
}

export function addDays(isoDate: string, days: number): string {
  return DateTime.fromISO(isoDate, { zone: "utc" }).plus({ days }).toISODate();
}

/** Days from `to` to `from`, both "YYYY-MM-DD". */
export function daysBetween(from: string, to: string): number {
  return DateTime.fromISO(to, { zone: "utc" }).diff(DateTime.fromISO(from, { zone: "utc" }), "days").days;
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  try {
    DateTime.fromISO(value, { zone: "utc" });
    return true;
  } catch {
    return false;
  }
}

/** Calendar days `from`..`to` as moments: from the start of `from` to the start of the day after `to`. */
export function dayRange(from: string, to: string, timeZone: string): { start: Date; end: Date } {
  return {
    start: DateTime.fromISO(from, { zone: timeZone }).startOf("day").toJSDate(),
    end: DateTime.fromISO(to, { zone: timeZone }).plus({ days: 1 }).startOf("day").toJSDate(),
  };
}

/** First and last day of the month that has the date, as "YYYY-MM-DD". */
export function monthOf(isoDate: string, monthsAgo = 0): { from: string; to: string } {
  const month = DateTime.fromISO(isoDate, { zone: "utc" }).minus({ months: monthsAgo });
  return { from: month.startOf("month").toISODate(), to: month.endOf("month").toISODate() };
}

/** First and last day of the year that has the date. */
export function yearOf(isoDate: string): { from: string; to: string } {
  const year = DateTime.fromISO(isoDate, { zone: "utc" });
  return { from: year.startOf("year").toISODate(), to: year.endOf("year").toISODate() };
}

const LOCAL_DATE_TIME = "yyyy-MM-dd HH:mm:ss";

/** A moment as "2026-11-07 12:40:00" in the time zone: the value a date and time picker works with. */
export function toLocalDateTime(date: Date, timeZone: string): string {
  return DateTime.fromJSDate(date, { zone: timeZone }).toFormat(LOCAL_DATE_TIME);
}

/** The moment of "2026-11-07 12:40:00" in the time zone. */
export function fromLocalDateTime(value: string, timeZone: string): Date {
  return DateTime.fromFormat(value, LOCAL_DATE_TIME, { zone: timeZone }).toJSDate();
}
