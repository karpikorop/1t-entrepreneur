import { sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { documents, stockMovements } from "@/db/schema";
import { PostingError } from "./errors";
import { pointValue, type Point } from "./points";

export interface StockPlace {
  productId: string;
  warehouseId: string;
}

/** Fails when the stock of any given product on its warehouse goes below zero at any moment from `start` on. */
export async function assertStockNotNegative(tx: Tx, places: StockPlace[], start: Point): Promise<void> {
  if (!places.length) {
    return;
  }

  const placeList = sql.join(
    places.map((place) => sql`(${place.productId}::uuid, ${place.warehouseId}::uuid)`),
    sql`, `,
  );

  const rows = await tx.execute<{ product_id: string; warehouse_id: string; balance: string }>(sql`
    with per_document as (
      select sm.product_id, sm.warehouse_id, d.date, d.seq, sum(sm.quantity) as quantity
      from ${stockMovements} sm
      join ${documents} d on d.id = sm.document_id
      where (sm.product_id, sm.warehouse_id) in (${placeList})
      group by sm.product_id, sm.warehouse_id, d.date, d.seq
    ),

    running as (
      select *, sum(quantity) over (partition by product_id, warehouse_id order by date, seq) as balance
      from per_document
    )

    select product_id, warehouse_id, min(balance)::text as balance
    from running
    where (date, seq) >= ${pointValue(start)} and balance < 0
    group by product_id, warehouse_id`);

  if (!rows.length) {
    return;
  }

  throw new PostingError("NEGATIVE_STOCK", {
    shortages: rows.map((row) => ({
      productId: row.product_id,
      warehouseId: row.warehouse_id,
      quantity: row.balance,
    })),
  });
}
