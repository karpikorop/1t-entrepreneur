import { getTranslations } from "next-intl/server";
import { type Decimal, toDecimal } from "@/lib/money";
import type { ReportColumn } from "@/lib/report";
import type { Turnover } from "@/server/reports";

export const getClosing = (row: Turnover): Decimal => toDecimal(row.opening).plus(row.income).minus(row.outcome);

/** Opening, income, outcome and closing of a turnover row, as report values. */
export const toTurnoverValues = (row: Turnover): Record<string, string> => ({
  opening: row.opening,
  income: row.income,
  outcome: row.outcome,
  closing: getClosing(row).toString(),
});

/** The row has a balance or documents, so the report shows it. */
export const hasMovement = (row: Turnover): boolean =>
  [row.opening, row.income, row.outcome].some((value) => !toDecimal(value).isZero());

/** The period has documents, so the row has rows below it. */
export const hasTurnover = (row: Turnover): boolean =>
  !toDecimal(row.income).isZero() || !toDecimal(row.outcome).isZero();

export async function getTurnoverColumns(): Promise<ReportColumn[]> {
  const t = await getTranslations("reports.columns");
  return [
    { key: "opening", title: t("opening"), kind: "money", total: true },
    { key: "income", title: t("income"), kind: "money", total: true },
    { key: "outcome", title: t("outcome"), kind: "money", total: true },
    { key: "closing", title: t("closing"), kind: "money", total: true },
  ];
}
