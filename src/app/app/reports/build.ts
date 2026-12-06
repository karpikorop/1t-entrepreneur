import { asc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import type { Tx } from "@/db";
import { counterparties, type DocumentType } from "@/db/schema";
import { dayRange, formatCalendarDate, monthOf } from "@/lib/dates";
import { documentHref } from "@/lib/document-sections";
import { formatMoney, formatPrice, formatQuantity, toDecimal } from "@/lib/money";
import {
  type ReportColumn,
  type ReportData,
  reportHref,
  type ReportKey,
  type ReportParams,
  type ReportRow,
} from "@/lib/report";
import {
  cashAccountList,
  cashMoves,
  cashTurnover,
  type DateRange,
  debtMoves,
  debtTurnover,
  documentGoods,
  type DocumentMove,
  salesDocuments,
  salesReport,
  stockLineMoves,
  stockReport,
  type Turnover,
} from "@/server/reports";

export interface ReportContext {
  timeZone: string;
  /** "YYYY-MM-DD" in the organization's time zone. */
  today: string;
  /** Name of the organization as printed documents show it. */
  firm: string;
  /** Code of the base currency. */
  currency: string;
}

const rangeOf = (params: ReportParams, context: Pick<ReportContext, "timeZone">): DateRange | null =>
  params.period && dayRange(params.period.from, params.period.to, context.timeZone);

const table = (data: Pick<ReportData, "labelTitle" | "columns" | "rows"> & Partial<ReportData>): ReportData => ({
  before: [],
  after: [],
  sortable: true,
  hasTotals: true,
  ...data,
});

/** Document types whose lines have a price that the user entered. */
const goodsTypes: readonly DocumentType[] = ["sale", "purchase", "customer_return", "supplier_return"];

/** Returns the text that names a document in a report row. */
async function documentLabels() {
  const [t, tt] = await Promise.all([getTranslations("reports"), getTranslations("documents.types")]);

  return (move: Pick<DocumentMove, "type" | "number" | "day" | "counterpartyName">, withCounterparty: boolean) => {
    const values = { type: tt(move.type), number: move.number, date: formatCalendarDate(move.day) };
    return withCounterparty && move.counterpartyName
      ? t("documentWith", { ...values, counterparty: move.counterpartyName })
      : t("document", values);
  };
}

const closingOf = (row: Turnover) => toDecimal(row.opening).plus(row.income).minus(row.outcome);

/** Opening, income, outcome and closing of a turnover row, as report values. */
const turnoverValues = (row: Turnover): Record<string, string> => ({
  opening: row.opening,
  income: row.income,
  outcome: row.outcome,
  closing: closingOf(row).toString(),
});

const hasMovement = (row: Turnover) =>
  [row.opening, row.income, row.outcome].some((value) => !toDecimal(value).isZero());

/** The period has documents, so the row has rows below it. */
const hasTurnover = (row: Turnover) => !toDecimal(row.income).isZero() || !toDecimal(row.outcome).isZero();

interface RunningKeys {
  income: string;
  outcome: string;
  balance: string;
}

/** One row per move: its change goes to the plus or the minus column, and the balance after it follows. */
function runningRows<Move extends DocumentMove>(
  opening: string,
  moves: Move[],
  keys: RunningKeys,
  row: (move: Move) => Pick<ReportRow, "label"> & Partial<ReportRow>,
): ReportRow[] {
  let balance = toDecimal(opening);

  return moves.map((move) => {
    const amount = toDecimal(move.amount);
    balance = balance.plus(amount);
    const own = row(move);

    return {
      id: move.documentId,
      href: documentHref(move.documentId, null),
      ...own,
      values: {
        ...own.values,
        [amount.isNegative() ? keys.outcome : keys.income]: amount.abs().toString(),
        [keys.balance]: balance.toString(),
      },
    };
  });
}

const turnoverKeys: RunningKeys = { income: "income", outcome: "outcome", balance: "closing" };
const leftKeys: RunningKeys = { income: "income", outcome: "outcome", balance: "left" };
const debtKeys: RunningKeys = { income: "increase", outcome: "decrease", balance: "balance" };

/** Plus, minus and what is left after each row. */
async function leftColumns(kind: "money" | "quantity"): Promise<ReportColumn[]> {
  const t = await getTranslations("reports.columns");
  return [
    { key: "income", title: t("income"), kind, total: true },
    { key: "outcome", title: t("outcome"), kind, total: true },
    { key: "left", title: t("left"), kind },
  ];
}

async function turnoverColumns(): Promise<ReportColumn[]> {
  const t = await getTranslations("reports.columns");
  return [
    { key: "opening", title: t("opening"), kind: "money", total: true },
    { key: "income", title: t("income"), kind: "money", total: true },
    { key: "outcome", title: t("outcome"), kind: "money", total: true },
    { key: "closing", title: t("closing"), kind: "money", total: true },
  ];
}

async function stockData(tx: Tx, params: ReportParams, context: ReportContext): Promise<ReportData> {
  const t = await getTranslations("reports");
  const { end } = dayRange(params.date, params.date, context.timeZone);
  const { rows, warehouses: usedWarehouses } = await stockReport(tx, { end, warehouseId: params.warehouseId });
  const movementPeriod = { from: monthOf(params.date).from, to: params.date };

  const reserved: ReportColumn = { key: "reserved", title: t("columns.reserved"), kind: "quantity" };
  const columns: ReportColumn[] = params.warehouseId
    ? [reserved, { key: "total", title: t("columns.quantity"), kind: "quantity" }]
    : [
        reserved,
        { key: "total", title: t("columns.total"), kind: "quantity" },
        ...usedWarehouses.map((warehouse): ReportColumn => ({
          key: warehouse.id,
          title: warehouse.name,
          kind: "quantity",
        })),
        { key: "cost", title: t("columns.cost"), kind: "money", total: true },
      ];

  return table({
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
        href: reportHref("stockMovement", {
          productId: row.productId,
          period: movementPeriod,
          warehouseId: params.warehouseId,
        }),
        values,
      };
    }),
  });
}

async function stockMovementData(tx: Tx, params: ReportParams, context: ReportContext): Promise<ReportData | null> {
  if (!params.productId) {
    return null;
  }

  const [t, tt] = await Promise.all([getTranslations("reports"), getTranslations("documents.types")]);
  const { opening, moves } = await stockLineMoves(
    tx,
    { productId: params.productId, warehouseId: params.warehouseId, range: rangeOf(params, context) },
    context.timeZone,
  );
  const closing = moves.reduce((sum, move) => sum.plus(move.amount), toDecimal(opening));

  const warehouse: ReportColumn = { key: "warehouse", title: t("columns.warehouse"), kind: "text" };

  return table({
    labelTitle: t("labels.stockMovement"),
    columns: [
      { key: "number", title: t("columns.number"), kind: "text" },
      { key: "counterparty", title: t("columns.counterparty"), kind: "text" },
      ...(params.warehouseId ? [] : [warehouse]),
      { key: "price", title: t("columns.price"), kind: "price" },
      ...(await leftColumns("quantity")),
    ],
    before: [{ id: "opening", label: t("card.leftOpening"), values: { left: opening } }],
    rows: runningRows(opening, moves, leftKeys, (move) => ({
      id: move.id,
      label: t("documentDated", { type: tt(move.type), date: formatCalendarDate(move.day) }),
      values: {
        number: move.number,
        counterparty: move.counterpartyName ?? "",
        warehouse: move.warehouseName,
        ...(goodsTypes.includes(move.type) ? { price: move.price } : {}),
      },
    })),
    after: [{ id: "closing", label: t("card.leftClosing"), values: { left: closing.toString() } }],
    sortable: false,
  });
}

async function salesData(tx: Tx, params: ReportParams, context: ReportContext): Promise<ReportData> {
  const t = await getTranslations("reports");
  const rows = await salesReport(tx, {
    range: rangeOf(params, context),
    groupBy: params.groupBy,
    counterpartyId: params.counterpartyId,
    timeZone: context.timeZone,
  });

  const label = (row: { key: string; label: string }) => {
    if (params.groupBy === "day") {
      return formatCalendarDate(row.key);
    }
    if (params.groupBy === "month") {
      return formatCalendarDate(`${row.key}-01`).slice(3);
    }
    return row.label;
  };

  return table({
    labelTitle: t(`labels.sales.${params.groupBy}`),
    columns: await salesColumns(),
    rows: rows.map((row) => ({
      id: row.key,
      label: label(row),
      sortKey: params.groupBy === "day" || params.groupBy === "month" ? row.key : undefined,
      values: salesValues(row),
      expandable: true,
    })),
  });
}

async function salesColumns(): Promise<ReportColumn[]> {
  const t = await getTranslations("reports.columns");
  return [
    { key: "quantity", title: t("quantity"), kind: "quantity" },
    { key: "revenue", title: t("revenue"), kind: "money", total: true },
    { key: "cost", title: t("cost"), kind: "money", total: true },
    { key: "profit", title: t("profit"), kind: "money", total: true },
    { key: "markup", title: t("markup"), kind: "percent", total: true, ratio: { part: "profit", whole: "cost" } },
  ];
}

const salesValues = (row: { quantity: string; revenue: string; cost: string }): Record<string, string> => ({
  quantity: row.quantity,
  revenue: row.revenue,
  cost: row.cost,
  profit: toDecimal(row.revenue).minus(row.cost).toString(),
});

async function debtsData(tx: Tx, params: ReportParams, context: ReportContext): Promise<ReportData> {
  const t = await getTranslations("reports");
  const turnover = await debtTurnover(tx, rangeOf(params, context));
  const names = await tx
    .select({ id: counterparties.id, name: counterparties.name })
    .from(counterparties)
    .orderBy(asc(counterparties.name));
  const byCounterparty = new Map(turnover.map((row) => [row.key, row]));

  return table({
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

      const closing = closingOf(row);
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
          href: reportHref("counterparty", { counterpartyId: counterparty.id, period: params.period }),
          values,
        },
      ];
    }),
  });
}

async function counterpartyData(tx: Tx, params: ReportParams, context: ReportContext): Promise<ReportData | null> {
  if (!params.counterpartyId) {
    return null;
  }

  const [t, label] = await Promise.all([getTranslations("reports"), documentLabels()]);
  const { opening, moves } = await debtMoves(tx, params.counterpartyId, rangeOf(params, context), context.timeZone);
  const names = await tx.select({ id: counterparties.id, name: counterparties.name }).from(counterparties);
  const counterparty = names.find((row) => row.id === params.counterpartyId)?.name ?? "";

  const rows = runningRows(opening, moves, debtKeys, (move) => ({
    label: label(move, false),
    expandable: goodsTypes.includes(move.type),
  }));
  const closing = moves.reduce((sum, move) => sum.plus(move.amount), toDecimal(opening));

  const noteValues = {
    date: formatCalendarDate(params.period?.to ?? context.today),
    counterparty,
    firm: context.firm,
    amount: formatMoney(closing.abs()),
    currency: context.currency,
  };
  const note = closing.isZero()
    ? t("card.noDebt", noteValues)
    : t(closing.isPositive() ? "card.owesUs" : "card.weOwe", noteValues);

  return table({
    labelTitle: t("labels.counterparty"),
    columns: [
      { key: "increase", title: t("columns.debtUp"), kind: "money", total: true },
      { key: "decrease", title: t("columns.debtDown"), kind: "money", total: true },
      { key: "balance", title: t("columns.balance"), kind: "money" },
    ],
    before: [{ id: "opening", label: t("card.opening"), values: { balance: opening } }],
    rows,
    after: [{ id: "closing", label: t("card.closing"), values: { balance: closing.toString() } }],
    sortable: false,
    note,
  });
}

async function cashData(tx: Tx, params: ReportParams, context: ReportContext): Promise<ReportData> {
  const t = await getTranslations("reports");
  const accounts = await cashAccountList(tx);

  if (accounts.length === 1) {
    const [account] = accounts;
    const label = await documentLabels();
    const { opening, moves } = await cashMoves(tx, account.id, rangeOf(params, context), context.timeZone);
    const closing = moves.reduce((sum, move) => sum.plus(move.amount), toDecimal(opening));

    return table({
      labelTitle: t("labels.cashDocuments"),
      columns: await leftColumns("money"),
      before: [{ id: "opening", label: t("card.leftOpening"), values: { left: opening } }],
      rows: runningRows(opening, moves, leftKeys, (move) => ({ label: label(move, true) })),
      after: [{ id: "closing", label: t("card.leftClosing"), values: { left: closing.toString() } }],
      sortable: false,
      caption: t("print.cashAccount", { name: t("cashAccount", { name: account.name, currency: account.currency }) }),
    });
  }

  const turnover = await cashTurnover(tx, rangeOf(params, context));
  const byAccount = new Map(turnover.map((row) => [row.key, row]));

  const shown = accounts.filter((account) => {
    const row = byAccount.get(account.id);
    return row && hasMovement(row);
  });

  return table({
    labelTitle: t("labels.cash"),
    columns: await turnoverColumns(),
    hasTotals: new Set(shown.map((account) => account.currency)).size === 1,
    rows: shown.flatMap((account) => {
      const row = byAccount.get(account.id);
      if (!row) {
        return [];
      }

      return [
        {
          id: account.id,
          label: t("cashAccount", { name: account.name, currency: account.currency }),
          values: turnoverValues(row),
          expandable: hasTurnover(row),
        },
      ];
    }),
  });
}

const builders: Record<
  ReportKey,
  (tx: Tx, params: ReportParams, context: ReportContext) => Promise<ReportData | null>
> = {
  stock: stockData,
  stockMovement: stockMovementData,
  sales: salesData,
  debts: debtsData,
  counterparty: counterpartyData,
  cash: cashData,
};

/** The table of a report. `null` when a filter that the report needs is not chosen yet. */
export const buildReport = (tx: Tx, key: ReportKey, params: ReportParams, context: ReportContext) =>
  builders[key](tx, params, context);

const isId = (value: string): boolean => z.uuid().safeParse(value).success;

/** The rows below one row of a report. A row id that the report cannot have gives no rows. */
export async function buildReportChildren(
  tx: Tx,
  key: ReportKey,
  params: ReportParams,
  rowId: string,
  context: Pick<ReportContext, "timeZone">,
): Promise<ReportRow[]> {
  const range = rangeOf(params, context);
  const label = await documentLabels();

  switch (key) {
    case "cash": {
      if (!isId(rowId)) {
        return [];
      }

      const { opening, moves } = await cashMoves(tx, rowId, range, context.timeZone);
      return runningRows(opening, moves, turnoverKeys, (move) => ({ label: label(move, true) }));
    }

    case "sales": {
      const dated = params.groupBy === "day" || params.groupBy === "month";
      if (dated ? !/^\d{4}-\d{2}(-\d{2})?$/.test(rowId) : !isId(rowId)) {
        return [];
      }

      const documents = await salesDocuments(
        tx,
        { range, groupBy: params.groupBy, counterpartyId: params.counterpartyId, timeZone: context.timeZone },
        rowId,
      );
      return documents.map((document) => ({
        id: document.documentId,
        label: label(document, params.groupBy !== "customer"),
        href: documentHref(document.documentId, null),
        values: salesValues(document),
      }));
    }

    case "counterparty": {
      if (!isId(rowId)) {
        return [];
      }

      const t = await getTranslations("reports");
      const lines = await documentGoods(tx, rowId);
      return lines.map((line) => ({
        id: line.id,
        label: t("line", {
          product: line.productName,
          quantity: formatQuantity(line.quantity),
          unit: line.unitName,
          price: formatPrice(line.price),
        }),
        values: { [line.type === "sale" || line.type === "supplier_return" ? "increase" : "decrease"]: line.amount },
      }));
    }

    case "stock":
    case "stockMovement":
    case "debts":
      return [];
  }
}
