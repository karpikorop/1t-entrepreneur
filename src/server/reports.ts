import { asc, eq, type SQL, sql } from "drizzle-orm";
import type { Tx } from "@/db";
import {
  batchMovements,
  cashAccounts,
  cashMovements,
  counterparties,
  currencies,
  debtMovements,
  documentLines,
  documents,
  type DocumentType,
  organizationSettings,
  products,
  stockMovements,
  units,
  warehouses,
} from "@/db/schema";
import { toDecimal, toQuantity } from "@/lib/money";
import type { SalesGroup } from "@/lib/report";
import { stockBalances } from "./balances";

/** Moments from `start` up to, but not including, `end`. */
export interface DateRange {
  start: Date;
  end: Date;
}

const toSqlMoment = (date: Date): SQL => sql`${date.toISOString()}::timestamptz`;

/** Conditions on a date column: before the period, inside it, and up to its end. `null` is all time. */
function getPeriodConditions(column: SQL, range: DateRange | null) {
  if (!range) {
    return { before: sql`false`, within: sql`true`, upTo: sql`true` };
  }

  return {
    before: sql`${column} < ${toSqlMoment(range.start)}`,
    within: sql`${column} >= ${toSqlMoment(range.start)} and ${column} < ${toSqlMoment(range.end)}`,
    upTo: sql`${column} < ${toSqlMoment(range.end)}`,
  };
}

/** The calendar day of a moment in the time zone, as "YYYY-MM-DD". */
const toLocalDay = (column: SQL, timeZone: string): SQL =>
  sql`to_char(${column} at time zone ${timeZone}, 'YYYY-MM-DD')`;

/** A ledger table, the column that groups its rows in a report, and its signed amount. */
const ledgers = {
  stock: { table: stockMovements, key: sql.raw("m.warehouse_id"), amount: sql.raw("m.quantity") },
  debt: { table: debtMovements, key: sql.raw("m.counterparty_id"), amount: sql.raw("m.amount") },
  cash: { table: cashMovements, key: sql.raw("m.cash_account_id"), amount: sql.raw("m.amount") },
};
type Ledger = keyof typeof ledgers;

const movementDate = sql.raw("m.date");

export interface Turnover {
  key: string;
  /** Balance before the period. */
  opening: string;
  /** Sum of the plus movements in the period. */
  income: string;
  /** Sum of the minus movements in the period, as a positive number. */
  outcome: string;
}

async function fetchTurnover(tx: Tx, ledger: Ledger, where: SQL, range: DateRange | null): Promise<Turnover[]> {
  const { table, key, amount } = ledgers[ledger];
  const { before, within, upTo } = getPeriodConditions(movementDate, range);

  const rows = await tx.execute<{ key: string; opening: string; income: string; outcome: string }>(sql`
    select ${key} as key,
      coalesce(sum(${amount}) filter (where ${before}), 0)::text as opening,
      coalesce(sum(${amount}) filter (where ${within} and ${amount} > 0), 0)::text as income,
      coalesce(-sum(${amount}) filter (where ${within} and ${amount} < 0), 0)::text as outcome
    from ${table} m
    where ${where} and ${upTo}
    group by 1`);

  return rows.map((row) => ({ key: row.key, opening: row.opening, income: row.income, outcome: row.outcome }));
}

export interface DocumentMove {
  documentId: string;
  type: DocumentType;
  number: string;
  /** "YYYY-MM-DD" in the organization's time zone. */
  day: string;
  counterpartyName: string | null;
  /** What the document changed, with its sign. */
  amount: string;
}

/** Documents of the period in date order, each with the sum of its movements. */
async function fetchDocumentMoves(
  tx: Tx,
  ledger: Ledger,
  where: SQL,
  range: DateRange | null,
  timeZone: string,
): Promise<DocumentMove[]> {
  const { table, amount } = ledgers[ledger];
  const { within } = getPeriodConditions(movementDate, range);

  const rows = await tx.execute<{
    id: string;
    type: DocumentType;
    number: string;
    day: string;
    counterparty: string | null;
    amount: string;
  }>(sql`
    select d.id, d.type, d.number, ${toLocalDay(sql.raw("d.date"), timeZone)} as day, c.name as counterparty,
      sum(${amount})::text as amount
    from ${table} m
      join ${documents} d on d.id = m.document_id
      left join ${counterparties} c on c.id = d.counterparty_id
    where ${where} and ${within}
    group by d.id, d.type, d.number, d.date, d.seq, c.name
    order by d.date, d.seq`);

  return rows.map((row) => ({
    documentId: row.id,
    type: row.type,
    number: row.number,
    day: row.day,
    counterpartyName: row.counterparty,
    amount: row.amount,
  }));
}

/** The balance before the period of the ledger rows that match `where`. */
async function fetchOpening(tx: Tx, ledger: Ledger, where: SQL, range: DateRange | null): Promise<string> {
  const groups = await fetchTurnover(tx, ledger, where, range);
  return groups.reduce((sum, group) => sum.plus(group.opening), toDecimal("0")).toString();
}

interface StockFilter {
  productId: string;
  warehouseId: string | null;
  range: DateRange | null;
}

const buildStockCondition = ({ productId, warehouseId }: StockFilter): SQL =>
  warehouseId ? sql`m.product_id = ${productId} and m.warehouse_id = ${warehouseId}` : sql`m.product_id = ${productId}`;

export interface StockLineMove extends DocumentMove {
  /** The document line and its warehouse. A transfer gives two moves for one line. */
  id: string;
  warehouseName: string;
  /** Price of the document line. */
  price: string;
}

/** The document lines that moved one product in date order, with the stock before them. */
export async function fetchStockLineMoves(
  tx: Tx,
  filter: StockFilter,
  timeZone: string,
): Promise<{ opening: string; moves: StockLineMove[] }> {
  const where = buildStockCondition(filter);
  const { within } = getPeriodConditions(movementDate, filter.range);

  const rows = await tx.execute<{
    id: string;
    type: DocumentType;
    number: string;
    day: string;
    counterparty: string | null;
    line_id: string;
    warehouse_id: string;
    warehouse: string;
    price: string;
    amount: string;
  }>(sql`
    select d.id, d.type, d.number, ${toLocalDay(sql.raw("d.date"), timeZone)} as day, c.name as counterparty,
      dl.id as line_id, m.warehouse_id, w.name as warehouse, dl.price::text as price,
      sum(m.quantity)::text as amount
    from ${stockMovements} m
      join ${documents} d on d.id = m.document_id
      join ${documentLines} dl on dl.id = m.document_line_id
      join ${warehouses} w on w.id = m.warehouse_id
      left join ${counterparties} c on c.id = d.counterparty_id
    where ${where} and ${within}
    group by d.id, d.type, d.number, d.date, d.seq, c.name, dl.id, dl.line_no, dl.price, m.warehouse_id, w.name
    order by d.date, d.seq, dl.line_no, sum(m.quantity)`);

  return {
    opening: await fetchOpening(tx, "stock", where, filter.range),
    moves: rows.map((row) => ({
      id: `${row.line_id}-${row.warehouse_id}`,
      documentId: row.id,
      type: row.type,
      number: row.number,
      day: row.day,
      counterpartyName: row.counterparty,
      warehouseName: row.warehouse,
      price: row.price,
      amount: row.amount,
    })),
  };
}

/** Debt movement by counterparty: plus is a debt to us. */
export const fetchDebtTurnover = (tx: Tx, range: DateRange | null) => fetchTurnover(tx, "debt", sql`true`, range);

/** The documents that changed the debt of one counterparty, with the debt before them. */
export async function fetchDebtMoves(tx: Tx, counterpartyId: string, range: DateRange | null, timeZone: string) {
  const where = sql`m.counterparty_id = ${counterpartyId}`;
  return {
    opening: await fetchOpening(tx, "debt", where, range),
    moves: await fetchDocumentMoves(tx, "debt", where, range, timeZone),
  };
}

/** Money movement by cash account. */
export const fetchCashTurnover = (tx: Tx, range: DateRange | null) => fetchTurnover(tx, "cash", sql`true`, range);

/** The documents that moved money of one cash account, with the money before them. */
export async function fetchCashMoves(tx: Tx, cashAccountId: string, range: DateRange | null, timeZone: string) {
  const where = sql`m.cash_account_id = ${cashAccountId}`;
  return {
    opening: await fetchOpening(tx, "cash", where, range),
    moves: await fetchDocumentMoves(tx, "cash", where, range, timeZone),
  };
}

export interface StockRow {
  productId: string;
  name: string;
  /** Goods in draft sales. */
  reserved: string;
  quantities: Record<string, string>;
  /** Cost of what is left in all batches of the product. */
  cost: string;
}

/**
 * Stock of every product before `end`, by warehouse, with the cost of the goods that are left.
 * A batch does not know its warehouse, so the cost is for all warehouses together.
 */
export async function fetchStockReport(
  tx: Tx,
  filter: { end: Date; warehouseId: string | null },
): Promise<{ rows: StockRow[]; warehouses: { id: string; name: string }[] }> {
  const balances = await stockBalances(tx, {
    at: new Date(filter.end.getTime() - 1),
    warehouseId: filter.warehouseId ?? undefined,
  });
  const costs = await tx.execute<{ product_id: string; cost: string }>(sql`
    select bm.product_id, sum(bm.cost)::text as cost
    from ${batchMovements} bm
    where bm.date < ${toSqlMoment(filter.end)}
    group by bm.product_id`);
  const productRows = await tx.select({ id: products.id, name: products.name }).from(products);
  const warehouseRows = await tx
    .select({ id: warehouses.id, name: warehouses.name })
    .from(warehouses)
    .orderBy(asc(warehouses.name));

  const names = new Map(productRows.map((product) => [product.id, product.name]));
  const costOf = new Map(costs.map((row) => [row.product_id, row.cost]));
  const rows = new Map<string, StockRow>();
  const usedWarehouses = new Set<string>();

  for (const balance of balances) {
    const row = rows.get(balance.productId) ?? {
      productId: balance.productId,
      name: names.get(balance.productId) ?? "",
      reserved: "0",
      quantities: {},
      cost: costOf.get(balance.productId) ?? "0",
    };

    row.quantities[balance.warehouseId] = balance.quantity;
    row.reserved = toQuantity(toDecimal(row.reserved).plus(balance.reserved));
    rows.set(balance.productId, row);
    usedWarehouses.add(balance.warehouseId);
  }

  return {
    rows: [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "uk")),
    warehouses: warehouseRows.filter((warehouse) => usedWarehouses.has(warehouse.id)),
  };
}

interface SalesFilter {
  range: DateRange | null;
  groupBy: SalesGroup;
  counterpartyId: string | null;
  timeZone: string;
}

/** The value that groups sales, and the text shown for it. */
function getSalesGroup(groupBy: SalesGroup, timeZone: string): { key: SQL; label: SQL } {
  switch (groupBy) {
    case "product":
      return { key: sql`p.id::text`, label: sql`p.name` };

    case "customer":
      return { key: sql`c.id::text`, label: sql`c.name` };

    case "day": {
      const day = toLocalDay(sql.raw("bm.date"), timeZone);
      return { key: day, label: day };
    }

    case "month": {
      const month = sql`to_char(bm.date at time zone ${timeZone}, 'YYYY-MM')`;
      return { key: month, label: month };
    }
  }
}

/** Sold quantity, revenue and cost as sums over batch movements of sales and customer returns. */
const salesSums = sql`(-sum(bm.quantity))::text as quantity, sum(bm.revenue)::text as revenue, (-sum(bm.cost))::text as cost`;

function buildSalesFrom(filter: SalesFilter): SQL {
  const { within } = getPeriodConditions(sql.raw("bm.date"), filter.range);
  const customer = filter.counterpartyId ? sql`and d.counterparty_id = ${filter.counterpartyId}` : sql``;

  return sql`
    from ${batchMovements} bm
      join ${documents} d on d.id = bm.document_id
      join ${products} p on p.id = bm.product_id
      join ${counterparties} c on c.id = d.counterparty_id
    where d.type in ('sale', 'customer_return') and ${within} ${customer}`;
}

export interface SalesRow {
  key: string;
  label: string;
  quantity: string;
  revenue: string;
  cost: string;
}

/** Sales of the period by product, customer, day or month. A customer return lowers all three sums. */
export async function fetchSalesReport(tx: Tx, filter: SalesFilter): Promise<SalesRow[]> {
  const group = getSalesGroup(filter.groupBy, filter.timeZone);

  const rows = await tx.execute<{ key: string; label: string; quantity: string; revenue: string; cost: string }>(sql`
    select ${group.key} as key, ${group.label} as label, ${salesSums}
    ${buildSalesFrom(filter)}
    group by 1, 2
    order by 2`);

  return rows.map((row) => ({
    key: row.key,
    label: row.label,
    quantity: row.quantity,
    revenue: row.revenue,
    cost: row.cost,
  }));
}

export interface SalesDocument extends Omit<DocumentMove, "amount"> {
  quantity: string;
  revenue: string;
  cost: string;
}

/** The sales and customer returns of one group of the sales report, in date order. */
export async function fetchSalesDocuments(tx: Tx, filter: SalesFilter, groupKey: string): Promise<SalesDocument[]> {
  const group = getSalesGroup(filter.groupBy, filter.timeZone);

  const rows = await tx.execute<{
    id: string;
    type: DocumentType;
    number: string;
    day: string;
    counterparty: string;
    quantity: string;
    revenue: string;
    cost: string;
  }>(sql`
    select d.id, d.type, d.number, ${toLocalDay(sql.raw("d.date"), filter.timeZone)} as day, c.name as counterparty,
      ${salesSums}
    ${buildSalesFrom(filter)} and ${group.key} = ${groupKey}
    group by d.id, d.type, d.number, d.date, d.seq, c.name
    order by d.date, d.seq`);

  return rows.map((row) => ({
    documentId: row.id,
    type: row.type,
    number: row.number,
    day: row.day,
    counterpartyName: row.counterparty,
    quantity: row.quantity,
    revenue: row.revenue,
    cost: row.cost,
  }));
}

/** The goods lines of a document with product and unit names. */
export function fetchDocumentGoods(tx: Tx, documentId: string) {
  return tx
    .select({
      id: documentLines.id,
      type: documents.type,
      productName: products.name,
      unitName: units.name,
      quantity: documentLines.quantity,
      price: documentLines.price,
      amount: documentLines.amount,
    })
    .from(documentLines)
    .innerJoin(documents, eq(documents.id, documentLines.documentId))
    .innerJoin(products, eq(products.id, documentLines.productId))
    .innerJoin(units, eq(units.id, products.unitId))
    .where(eq(documentLines.documentId, documentId))
    .orderBy(asc(documentLines.lineNo));
}

/** Cash accounts with the code of their currency. */
export function fetchCashAccounts(tx: Tx) {
  return tx
    .select({ id: cashAccounts.id, name: cashAccounts.name, currency: currencies.code })
    .from(cashAccounts)
    .innerJoin(currencies, eq(currencies.id, cashAccounts.currencyId))
    .orderBy(asc(cashAccounts.name));
}

/** The code of the currency that debts and costs are kept in. */
export async function fetchBaseCurrencyCode(tx: Tx): Promise<string> {
  const [row] = await tx
    .select({ code: currencies.code })
    .from(organizationSettings)
    .innerJoin(currencies, eq(currencies.id, organizationSettings.baseCurrencyId));
  return row?.code ?? "";
}

/** Products for the product filter, archived ones too, because old documents use them. */
export function fetchProductOptions(tx: Tx) {
  return tx.select({ id: products.id, name: products.name }).from(products).orderBy(asc(products.name));
}
