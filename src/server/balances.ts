import { inArray, lte, sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { cashMovements, debtMovements, documentLines, documents, products, stockMovements } from "@/db/schema";

export interface StockBalance {
  productId: string;
  warehouseId: string;
  quantity: string;
  /** Goods in draft sales: the reserve. */
  reserved: string;
}

/** Stock of every product on every warehouse at a moment, with the reserve from draft sales. */
export async function stockBalances(tx: Tx, filter: { at?: Date; warehouseId?: string } = {}): Promise<StockBalance[]> {
  const at = filter.at ? sql`and sm.date <= ${filter.at.toISOString()}::timestamptz` : sql``;
  const stockWarehouse = filter.warehouseId ? sql`and sm.warehouse_id = ${filter.warehouseId}` : sql``;
  const reserveWarehouse = filter.warehouseId ? sql`and d.warehouse_id = ${filter.warehouseId}` : sql``;
  const rows = await tx.execute<{ product_id: string; warehouse_id: string; quantity: string; reserved: string }>(sql`
    with stock as (
      select sm.product_id, sm.warehouse_id, sum(sm.quantity) as quantity
      from ${stockMovements} sm
      where true ${at} ${stockWarehouse}
      group by sm.product_id, sm.warehouse_id
    ), reserve as (
      select l.product_id, d.warehouse_id, sum(l.quantity) as reserved
      from ${documentLines} l join ${documents} d on d.id = l.document_id
      where d.type = 'sale' and d.status = 'draft' ${reserveWarehouse}
      group by l.product_id, d.warehouse_id
    )
    select coalesce(stock.product_id, reserve.product_id) as product_id,
      coalesce(stock.warehouse_id, reserve.warehouse_id) as warehouse_id,
      coalesce(stock.quantity, 0)::numeric(13, 3)::text as quantity,
      coalesce(reserve.reserved, 0)::numeric(13, 3)::text as reserved
    from stock full join reserve
      on reserve.product_id = stock.product_id and reserve.warehouse_id = stock.warehouse_id
    where coalesce(stock.quantity, 0) <> 0 or coalesce(reserve.reserved, 0) <> 0`);
  return rows.map((row) => ({
    productId: row.product_id,
    warehouseId: row.warehouse_id,
    quantity: row.quantity,
    reserved: row.reserved,
  }));
}

/**
 * Stock of the products on one warehouse minus the reserve, by product.
 * `exceptDocumentId` is the document that is being edited: the goods it reserves or has taken count as free.
 */
export async function freeStock(
  tx: Tx,
  filter: { productIds: string[]; warehouseId: string; exceptDocumentId?: string | null },
): Promise<Map<string, string>> {
  if (filter.productIds.length === 0) return new Map();

  const otherDocument = filter.exceptDocumentId ? sql`and d.id <> ${filter.exceptDocumentId}` : sql``;
  const notTakenByDocument = filter.exceptDocumentId
    ? sql`and not (sm.document_id = ${filter.exceptDocumentId} and sm.quantity < 0)`
    : sql``;
  const rows = await tx.execute<{ product_id: string; free: string }>(sql`
    select ${products.id} as product_id, (
      coalesce((
        select sum(sm.quantity) from ${stockMovements} sm
        where sm.product_id = ${products.id} and sm.warehouse_id = ${filter.warehouseId} ${notTakenByDocument}
      ), 0) - coalesce((
        select sum(l.quantity) from ${documentLines} l join ${documents} d on d.id = l.document_id
        where l.product_id = ${products.id} and d.warehouse_id = ${filter.warehouseId}
          and d.type = 'sale' and d.status = 'draft' ${otherDocument}
      ), 0))::numeric(13, 3)::text as free
    from ${products}
    where ${inArray(products.id, filter.productIds)}`);

  return new Map(rows.map((row) => [row.product_id, row.free]));
}

/** Debt of every counterparty at a moment: + they owe us, − we owe them. */
export function debtBalances(tx: Tx, filter: { at?: Date } = {}) {
  return tx
    .select({
      counterpartyId: debtMovements.counterpartyId,
      amount: sql<string>`sum(${debtMovements.amount})::text`,
    })
    .from(debtMovements)
    .where(filter.at ? lte(debtMovements.date, filter.at) : undefined)
    .groupBy(debtMovements.counterpartyId)
    .having(sql`sum(${debtMovements.amount}) <> 0`);
}

/** Money in every cash account at a moment. */
export function cashBalances(tx: Tx, filter: { at?: Date } = {}) {
  return tx
    .select({
      cashAccountId: cashMovements.cashAccountId,
      amount: sql<string>`sum(${cashMovements.amount})::text`,
    })
    .from(cashMovements)
    .where(filter.at ? lte(cashMovements.date, filter.at) : undefined)
    .groupBy(cashMovements.cashAccountId);
}
