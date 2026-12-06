import { getTranslations } from "next-intl/server";
import { dayRange, monthOf } from "@/lib/dates";
import { toDecimal } from "@/lib/money";
import { buildReportHref, type ReportColumn } from "@/lib/report";
import { fetchStockReport } from "@/server/reports";
import { createReport, type ReportBuilder } from "./shared";

/** Stock of every product on a date. Without a chosen warehouse each warehouse has its column. */
export const stockReport: ReportBuilder = {
  async build(tx, params, context) {
    const t = await getTranslations("reports");
    const { end } = dayRange(params.date, params.date, context.timeZone);
    const { rows, warehouses } = await fetchStockReport(tx, { end, warehouseId: params.warehouseId });
    const movementPeriod = { from: monthOf(params.date).from, to: params.date };

    const reserved: ReportColumn = { key: "reserved", title: t("columns.reserved"), kind: "quantity" };
    const columns: ReportColumn[] = params.warehouseId
      ? [reserved, { key: "total", title: t("columns.quantity"), kind: "quantity" }]
      : [
          reserved,
          { key: "total", title: t("columns.total"), kind: "quantity" },
          ...warehouses.map((warehouse): ReportColumn => ({
            key: warehouse.id,
            title: warehouse.name,
            kind: "quantity",
          })),
          { key: "cost", title: t("columns.cost"), kind: "money", total: true },
        ];

    return createReport({
      labelTitle: t("labels.stock"),
      columns,
      hasTotals: !params.warehouseId,
      rows: rows.map((row) => {
        const total = Object.values(row.quantities).reduce((sum, quantity) => sum.plus(quantity), toDecimal("0"));
        const values: Record<string, string> = { ...row.quantities, total: total.toString(), cost: row.cost };
        if (!toDecimal(row.reserved).isZero()) {
          values.reserved = row.reserved;
        }

        return {
          id: row.productId,
          label: row.name,
          href: buildReportHref("stockMovement", {
            productId: row.productId,
            period: movementPeriod,
            warehouseId: params.warehouseId,
          }),
          values,
        };
      }),
    });
  },
};
