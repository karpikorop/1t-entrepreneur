import { eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { counterparties, type DocumentType } from "@/db/schema";
import { formatCalendarDate } from "@/lib/dates";
import { formatMoney, formatPrice, formatQuantity } from "@/lib/money";
import { fetchDebtMoves, fetchDocumentGoods } from "@/server/reports";
import { createReport, getDateRange, getDocumentLabeler, isUuid, type ReportBuilder } from "./shared";
import { createStatement, createStatementColumns, getClosingBalance } from "./statement";

/** Document types that have goods lines, so their row expands. */
const typesWithGoods: readonly DocumentType[] = ["sale", "purchase", "customer_return", "supplier_return"];

/** Document types whose goods raise the debt of the counterparty to us. */
const typesThatRaiseDebt: readonly DocumentType[] = ["sale", "supplier_return"];

/** The statement of one counterparty: every document that changed the debt. A document expands to its goods. */
export const counterpartyReport: ReportBuilder = {
  async build(tx, params, context) {
    if (!params.counterpartyId) {
      return null;
    }

    const [t, getLabel] = await Promise.all([getTranslations("reports"), getDocumentLabeler()]);
    const range = getDateRange(params, context);
    const { opening, moves } = await fetchDebtMoves(tx, params.counterpartyId, range, context.timeZone);
    const [counterparty] = await tx
      .select({ name: counterparties.name })
      .from(counterparties)
      .where(eq(counterparties.id, params.counterpartyId));

    const closing = getClosingBalance(opening, moves);
    const noteValues = {
      date: formatCalendarDate(params.period?.to ?? context.today),
      counterparty: counterparty?.name ?? "",
      firm: context.firm,
      amount: formatMoney(closing.abs()),
      currency: context.currency,
    };
    const note = closing.isZero()
      ? t("card.noDebt", noteValues)
      : t(closing.isPositive() ? "card.owesUs" : "card.weOwe", noteValues);

    return createReport({
      labelTitle: t("labels.document"),
      columns: createStatementColumns("money", {
        income: t("columns.debtUp"),
        outcome: t("columns.debtDown"),
        balance: t("columns.balance"),
      }),
      ...createStatement({
        opening,
        moves,
        openingLabel: t("card.opening"),
        closingLabel: t("card.closing"),
        describe: (move) => ({ label: getLabel(move, false), expandable: typesWithGoods.includes(move.type) }),
      }),
      note,
    });
  },

  /** The goods lines of one document of the statement. */
  async buildChildren(tx, _params, rowId) {
    if (!isUuid(rowId)) {
      return [];
    }

    const t = await getTranslations("reports");
    const lines = await fetchDocumentGoods(tx, rowId);

    return lines.map((line) => ({
      id: line.id,
      label: t("line", {
        product: line.productName,
        quantity: formatQuantity(line.quantity),
        unit: line.unitName,
        price: formatPrice(line.price),
      }),
      values: { [typesThatRaiseDebt.includes(line.type) ? "income" : "outcome"]: line.amount },
    }));
  },
};
