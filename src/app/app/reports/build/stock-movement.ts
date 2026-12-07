import { getTranslations } from "next-intl/server";
import type { DocumentType } from "@/db/schema";
import { formatCalendarDate } from "@/lib/dates";
import type { ReportColumn } from "@/lib/report";
import { fetchStockLineMoves } from "@/server/reports";
import { createReport, getDateRange, type ReportBuilder } from "./shared";
import { createStatement, createStatementColumns } from "./statement";

/** Document types whose lines have a price that the user entered. */
const typesWithPrice: readonly DocumentType[] = ["sale", "purchase", "customer_return", "supplier_return"];

/** The statement of one product: every document line that moved it, with the stock after the line. */
export const stockMovementReport: ReportBuilder = {
  async build(tx, params, context) {
    if (!params.productId) {
      return null;
    }

    const [t, tt] = await Promise.all([getTranslations("reports"), getTranslations("documents.types")]);
    const { opening, moves } = await fetchStockLineMoves(
      tx,
      { productId: params.productId, warehouseId: params.warehouseId, range: getDateRange(params, context) },
      context.timeZone,
    );

    const warehouse: ReportColumn = { key: "warehouse", title: t("columns.warehouse"), kind: "text" };

    return createReport({
      labelTitle: t("labels.document"),
      columns: [
        { key: "date", title: t("columns.date"), kind: "text" },
        { key: "number", title: t("columns.number"), kind: "text" },
        { key: "counterparty", title: t("columns.counterparty"), kind: "text" },
        /** One chosen warehouse is the same in every row. */
        ...(params.warehouseId ? [] : [warehouse]),
        { key: "price", title: t("columns.price"), kind: "price" },
        ...createStatementColumns("quantity", {
          income: t("columns.income"),
          outcome: t("columns.outcome"),
          balance: t("columns.left"),
        }),
      ],
      ...createStatement({
        opening,
        moves,
        openingLabel: t("statement.opening"),
        closingLabel: t("statement.closing"),
        describe: (move) => ({
          id: move.id,
          label: tt(move.type),
          values: {
            date: formatCalendarDate(move.day),
            number: move.number,
            counterparty: move.counterpartyName ?? "",
            warehouse: move.warehouseName,
            ...(typesWithPrice.includes(move.type) ? { price: move.price } : {}),
          },
        }),
      }),
    });
  },
};
