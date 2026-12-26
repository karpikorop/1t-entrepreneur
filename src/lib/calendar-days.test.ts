import { expect, test } from "vitest";
import { fromCalendarDay, parseTypedDate, toCalendarDay } from "./calendar-days";

test("reads a typed date in the usual formats and rejects text that is not a date", () => {
  expect(parseTypedDate("7.11.2026")).toBe("2026-11-07");
  expect(parseTypedDate(" 07.11.26 ")).toBe("2026-11-07");
  expect(parseTypedDate("07112026")).toBe("2026-11-07");
  expect(parseTypedDate("31.02.2026")).toBeNull();
  expect(parseTypedDate("завтра")).toBeNull();
});

test("a calendar day keeps its date in both directions", () => {
  for (const date of ["2026-01-01", "2026-03-29", "2026-10-25", "2026-12-31"]) {
    expect(fromCalendarDay(toCalendarDay(date))).toBe(date);
  }
});
