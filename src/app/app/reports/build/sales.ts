import { getTranslations } from "next-intl/server";
import { formatCalendarDate } from "@/lib/dates";
import { documentHref } from "@/lib/document-sections";
import { toDecimal } from "@/lib/money";
import type { ReportColumn, ReportParams } from "@/lib/report";
import { fetchSalesDocuments, fetchSalesReport } from "@/server/reports";
import {
  type ChildrenContext,
  createReport,
  getDateRange,
  getDocumentLabeler,
  isUuid,
  type ReportBuilder,
} from "./shared";

/** The rows are days or months, so the row id is a date and not a record id. */
const isGroupedByDate = (params: ReportParams): boolean => params.groupBy === "day" || params.groupBy === "month";

const getSalesFilter = (params: ReportParams, context: ChildrenContext) => ({
  range: getDateRange(params, context),
  groupBy: params.groupBy,
  counterpartyId: params.counterpartyId,
  timeZone: context.timeZone,
});

async function getSalesColumns(): Promise<ReportColumn[]> {
  const t = await getTranslations("reports.columns");
  return [
    { key: "quantity", title: t("quantity"), kind: "quantity" },
    { key: "revenue", title: t("revenue"), kind: "money", total: true },
    { key: "cost", title: t("cost"), kind: "money", total: true },
    { key: "profit", title: t("profit"), kind: "money", total: true },
    { key: "markup", title: t("markup"), kind: "percent", total: true, ratio: { part: "profit", whole: "cost" } },
  ];
}

const toSalesValues = (row: { quantity: string; revenue: string; cost: string }): Record<string, string> => ({
  quantity: row.quantity,
  revenue: row.revenue,
  cost: row.cost,
  profit: toDecimal(row.revenue).minus(row.cost).toString(),
});

/** The text of a group row. A day or a month comes from the server as "YYYY-MM-DD" or "YYYY-MM". */
function formatGroupLabel(params: ReportParams, row: { key: string; label: string }): string {
  if (params.groupBy === "day") {
    return formatCalendarDate(row.key);
  }
  if (params.groupBy === "month") {
    return formatCalendarDate(`${row.key}-01`).slice(3);
  }
  return row.label;
}

/** Sales and profit of a period by product, customer, day or month. A group expands to its documents. */
export const salesReport: ReportBuilder = {
  async build(tx, params, context) {
    const t = await getTranslations("reports");
    const rows = await fetchSalesReport(tx, getSalesFilter(params, context));

    return createReport({
      labelTitle: t(`labels.sales.${params.groupBy}`),
      columns: await getSalesColumns(),
      rows: rows.map((row) => ({
        id: row.key,
        label: formatGroupLabel(params, row),
        sortKey: isGroupedByDate(params) ? row.key : undefined,
        values: toSalesValues(row),
        expandable: true,
      })),
    });
  },

  async buildChildren(tx, params, rowId, context) {
    const isValidId = isGroupedByDate(params) ? /^\d{4}-\d{2}(-\d{2})?$/.test(rowId) : isUuid(rowId);
    if (!isValidId) {
      return [];
    }

    const getLabel = await getDocumentLabeler();
    const documents = await fetchSalesDocuments(tx, getSalesFilter(params, context), rowId);

    return documents.map((document) => ({
      id: document.documentId,
      label: getLabel(document, params.groupBy !== "customer"),
      href: documentHref(document.documentId, null),
      values: toSalesValues(document),
    }));
  },
};
