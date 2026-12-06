import { getTranslations } from "next-intl/server";
import type { Tx } from "@/db";
import type { ReportData, ReportParams } from "@/lib/report";
import { fetchCashAccounts, fetchCashMoves, fetchCashTurnover } from "@/server/reports";
import {
  createReport,
  getDateRange,
  getDocumentLabeler,
  isUuid,
  type ReportBuilder,
  type ReportContext,
} from "./shared";
import { createRunningRows, createStatement, createStatementColumns } from "./statement";
import { getTurnoverColumns, hasMovement, hasTurnover, toTurnoverValues } from "./turnover";

type CashAccount = Awaited<ReturnType<typeof fetchCashAccounts>>[number];

/** The statement of the only cash account: every document that moved its money. */
async function buildAccountStatement(
  tx: Tx,
  account: CashAccount,
  params: ReportParams,
  context: ReportContext,
): Promise<ReportData> {
  const [t, getLabel] = await Promise.all([getTranslations("reports"), getDocumentLabeler()]);
  const range = getDateRange(params, context);
  const { opening, moves } = await fetchCashMoves(tx, account.id, range, context.timeZone);

  return createReport({
    labelTitle: t("labels.document"),
    columns: createStatementColumns("money", {
      income: t("columns.income"),
      outcome: t("columns.outcome"),
      balance: t("columns.left"),
    }),
    ...createStatement({
      opening,
      moves,
      openingLabel: t("statement.opening"),
      closingLabel: t("statement.closing"),
      describe: (move) => ({ label: getLabel(move, true) }),
    }),
    caption: t("print.cashAccount", { name: t("cashAccount", { name: account.name, currency: account.currency }) }),
  });
}

/** One row per cash account with its money at the ends of the period. An account expands to its documents. */
async function buildAccountsTurnover(
  tx: Tx,
  accounts: CashAccount[],
  params: ReportParams,
  context: ReportContext,
): Promise<ReportData> {
  const t = await getTranslations("reports");
  const turnover = await fetchCashTurnover(tx, getDateRange(params, context));
  const byAccount = new Map(turnover.map((row) => [row.key, row]));

  const rows = accounts.flatMap((account) => {
    const row = byAccount.get(account.id);
    if (!row || !hasMovement(row)) {
      return [];
    }

    return [{ account, turnover: row }];
  });

  return createReport({
    labelTitle: t("labels.cash"),
    columns: await getTurnoverColumns(),
    /** Sums of different currencies have no meaning. */
    hasTotals: new Set(rows.map((row) => row.account.currency)).size === 1,
    rows: rows.map(({ account, turnover }) => ({
      id: account.id,
      label: t("cashAccount", { name: account.name, currency: account.currency }),
      values: toTurnoverValues(turnover),
      expandable: hasTurnover(turnover),
    })),
  });
}

/** Money of a period. One cash account gives a statement, more accounts give a row for each. */
export const cashReport: ReportBuilder = {
  async build(tx, params, context) {
    const accounts = await fetchCashAccounts(tx);

    return accounts.length === 1
      ? buildAccountStatement(tx, accounts[0], params, context)
      : buildAccountsTurnover(tx, accounts, params, context);
  },

  /** The documents of one cash account. The balance after each goes to the "closing" column of the account. */
  async buildChildren(tx, params, rowId, context) {
    if (!isUuid(rowId)) {
      return [];
    }

    const getLabel = await getDocumentLabeler();
    const { opening, moves } = await fetchCashMoves(tx, rowId, getDateRange(params, context), context.timeZone);

    return createRunningRows(opening, moves, "closing", (move) => ({ label: getLabel(move, true) }));
  },
};
