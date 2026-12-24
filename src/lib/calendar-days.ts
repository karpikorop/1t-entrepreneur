import { formatCalendarDate, isCalendarDate } from "./dates";

/** A calendar date "2026-11-07" as the day that a calendar shows, in the time zone of the browser. */
export function toCalendarDay(isoDate: string): Date {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** The day that the user picked in a calendar as "2026-11-07". */
export function fromCalendarDay(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

/** Typed text as a calendar date: "7.11.2026", "07.11.26" or "07112026". `null` when it is not a date. */
export function parseTypedDate(text: string): string | null {
  const match =
    /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/.exec(text.trim()) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(text.trim());
  if (!match) {
    return null;
  }

  const [, day, month, year] = match;
  const isoDate = `${year.padStart(4, "20")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isCalendarDate(isoDate) ? isoDate : null;
}

/** A period as "01.11.2026 – 30.11.2026", or one date when it is one day. */
export function formatDayRange(from: string, to: string): string {
  return from === to ? formatCalendarDate(from) : `${formatCalendarDate(from)} – ${formatCalendarDate(to)}`;
}
