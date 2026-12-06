import { getTranslations } from "next-intl/server";
import { z } from "zod";
import type { Tx } from "@/db";
import { dayRange, formatCalendarDate } from "@/lib/dates";
import type { ReportData, ReportParams, ReportRow } from "@/lib/report";
import type { DateRange, DocumentMove } from "@/server/reports";

export interface ReportContext {
  timeZone: string;
  /** "YYYY-MM-DD" in the organization's time zone. */
  today: string;
  /** Name of the organization as printed documents show it. */
  firm: string;
  /** Code of the base currency. */
  currency: string;
}

/** What the rows below a row need from the context. */
export type ChildrenContext = Pick<ReportContext, "timeZone">;

export interface ReportBuilder {
  /** The table of the report. `null` when a filter that the report needs is not chosen yet. */
  build: (tx: Tx, params: ReportParams, context: ReportContext) => Promise<ReportData | null>;
  /** The rows below one row. A row id that the report cannot have gives no rows. */
  buildChildren?: (tx: Tx, params: ReportParams, rowId: string, context: ChildrenContext) => Promise<ReportRow[]>;
}

/** The moments of the chosen period. `null` is all time. */
export const getDateRange = (params: ReportParams, context: ChildrenContext): DateRange | null =>
  params.period && dayRange(params.period.from, params.period.to, context.timeZone);

/** A report table. Without other values it has totals, a free row order and no fixed rows. */
export const createReport = (
  data: Pick<ReportData, "labelTitle" | "columns" | "rows"> & Partial<ReportData>,
): ReportData => ({
  before: [],
  after: [],
  sortable: true,
  hasTotals: true,
  ...data,
});

export const isUuid = (value: string): boolean => z.uuid().safeParse(value).success;

/** Returns the function that names a document in a report row. */
export async function getDocumentLabeler() {
  const [t, tt] = await Promise.all([getTranslations("reports"), getTranslations("documents.types")]);

  return (move: Pick<DocumentMove, "type" | "number" | "day" | "counterpartyName">, withCounterparty: boolean) => {
    const values = { type: tt(move.type), number: move.number, date: formatCalendarDate(move.day) };
    return withCounterparty && move.counterpartyName
      ? t("documentWith", { ...values, counterparty: move.counterpartyName })
      : t("document", values);
  };
}
