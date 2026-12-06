import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { counterparties } from "@/db/schema";
import { buildReportHref } from "@/lib/report";
import { fetchDebtTurnover } from "@/server/reports";
import { createReport, getDateRange, type ReportBuilder } from "./shared";
import { getClosing, hasMovement } from "./turnover";

/** Debts of every counterparty for a period. A debt at the end goes to "owed to us" or to "we owe". */
export const debtsReport: ReportBuilder = {
  async build(tx, params, context) {
    const t = await getTranslations("reports");
    const turnover = await fetchDebtTurnover(tx, getDateRange(params, context));
    const names = await tx
      .select({ id: counterparties.id, name: counterparties.name })
      .from(counterparties)
      .orderBy(asc(counterparties.name));
    const byCounterparty = new Map(turnover.map((row) => [row.key, row]));

    return createReport({
      labelTitle: t("labels.debts"),
      columns: [
        { key: "opening", title: t("columns.opening"), kind: "money", total: true },
        { key: "income", title: t("columns.debtUp"), kind: "money", total: true },
        { key: "outcome", title: t("columns.debtDown"), kind: "money", total: true },
        { key: "owedToUs", title: t("columns.owedToUs"), kind: "money", total: true },
        { key: "weOwe", title: t("columns.weOwe"), kind: "money", total: true },
      ],
      rows: names.flatMap((counterparty) => {
        const row = byCounterparty.get(counterparty.id);
        if (!row || !hasMovement(row)) {
          return [];
        }

        const closing = getClosing(row);
        if (params.onlyDebt && closing.isZero()) {
          return [];
        }

        const values: Record<string, string> = { opening: row.opening, income: row.income, outcome: row.outcome };
        if (closing.isPositive() && !closing.isZero()) {
          values.owedToUs = closing.toString();
        }
        if (closing.isNegative()) {
          values.weOwe = closing.abs().toString();
        }

        return [
          {
            id: counterparty.id,
            label: counterparty.name,
            href: buildReportHref("counterparty", { counterpartyId: counterparty.id, period: params.period }),
            values,
          },
        ];
      }),
    });
  },
};
