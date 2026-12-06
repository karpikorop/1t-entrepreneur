import { z } from "zod";
import { isCalendarDate } from "@/lib/dates";
import { paramValue, type SearchParams } from "@/lib/list-params";
import { type ReportParams, salesGroups } from "@/lib/report";
import { parsePeriod } from "../documents/filters";

const id = z.uuid().nullable().catch(null);
const group = z.enum(salesGroups).catch("product");

/** Reads the report filters from the URL. A wrong value falls back to its default. */
export function parseReportParams(params: SearchParams, today: string): ReportParams {
  const value = (key: string) => paramValue(params, key);
  const date = value("date");

  return {
    date: date && isCalendarDate(date) ? date : today,
    period: parsePeriod({ period: value("period"), from: value("from"), to: value("to") }, today),
    warehouseId: id.parse(value("warehouse") ?? null),
    counterpartyId: id.parse(value("counterparty") ?? null),
    productId: id.parse(value("product") ?? null),
    groupBy: group.parse(value("group")),
    onlyDebt: value("debt") === "1",
  };
}

const calendarDate = z.string().refine(isCalendarDate);

/** Checks report filters that come back from the browser. */
export const reportParamsSchema = z.object({
  date: calendarDate,
  period: z.object({ from: calendarDate, to: calendarDate }).nullable(),
  warehouseId: z.uuid().nullable(),
  counterpartyId: z.uuid().nullable(),
  productId: z.uuid().nullable(),
  groupBy: z.enum(salesGroups),
  onlyDebt: z.boolean(),
});
