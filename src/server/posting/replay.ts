import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Tx } from "@/db";
import { batchMovements, documentLines, documents, type DocumentType } from "@/db/schema";
import { Decimal, lineAmount, toDecimal, toMoney, toQuantity } from "@/lib/money";
import { BatchPool, customerReturnPortions, splitByPortions, type BatchPortion } from "./batches";
import { PostingError } from "./errors";
import { batchDocumentTypes } from "./movements";
import { documentsFrom, postingDate, type Point } from "./points";

/** One line of a posted document that changes batches. */
interface BatchEvent {
  document: typeof documents.$inferSelect;
  line: typeof documentLines.$inferSelect;
}

type BatchRow = typeof batchMovements.$inferInsert;

const key = (documentId: string, productId: string) => `${documentId}:${productId}`;

/**
 * Rebuilds batch movements of the given goods for every posted document from `start` on, in date order.
 * Movements before `start` stay and give the starting batch balances.
 */
export async function replayBatches(tx: Tx, productIds: string[], start: Point): Promise<void> {
  if (productIds.length === 0) return;

  const events = await loadEvents(tx, productIds, start);
  if (events.length === 0) return;

  const replay = new BatchReplay(
    await loadPools(tx, productIds),
    await loadSaleHistory(tx, productIds, events),
    await loadSupplierReturnBatches(tx, events),
  );
  for (const event of events) replay.apply(event);

  await insertRows(tx, replay.rows);
}

/** What sales took from batches and what customer returns put back, by sale and product. */
class SaleHistory {
  private readonly taken = new Map<string, BatchPortion[]>();
  private readonly returned = new Map<string, BatchPortion[]>();

  addTaken(saleId: string, productId: string, portions: BatchPortion[]): void {
    this.add(this.taken, key(saleId, productId), portions);
  }

  addReturned(saleId: string, productId: string, portions: BatchPortion[]): void {
    this.add(this.returned, key(saleId, productId), portions);
  }

  takenBy(saleId: string, productId: string): BatchPortion[] {
    return this.taken.get(key(saleId, productId)) ?? [];
  }

  returnedTo(saleId: string, productId: string): BatchPortion[] {
    return this.returned.get(key(saleId, productId)) ?? [];
  }

  private add(map: Map<string, BatchPortion[]>, mapKey: string, portions: BatchPortion[]): void {
    map.set(mapKey, [...(map.get(mapKey) ?? []), ...portions]);
  }
}

/** Walks the events in date order and writes the batch movement rows for them. */
class BatchReplay {
  readonly rows: BatchRow[] = [];

  constructor(
    private readonly pools: Map<string, BatchPool>,
    private readonly sales: SaleHistory,
    /** Batch lines a supplier return may take from, by base purchase and product. */
    private readonly supplierReturnBatches: Map<string, string[]>,
  ) {}

  apply(event: BatchEvent): void {
    const pool = this.pools.get(event.line.productId);
    if (!pool) return;

    switch (event.document.type) {
      case "purchase":
      case "surplus":
      case "opening_stock":
        return this.addBatch(event, pool);
      case "sale":
      case "write_off":
        return this.takeFifo(event, pool);
      case "customer_return":
        return this.returnFromCustomer(event, pool);
      case "supplier_return":
        return this.returnToSupplier(event, pool);
    }
  }

  /** A goods line becomes a new batch. */
  private addBatch({ document, line }: BatchEvent, pool: BatchPool): void {
    const quantity = toDecimal(line.quantity);
    const cost = document.type === "purchase" ? toDecimal(line.amount) : lineAmount(quantity, line.unitCost ?? "0");

    pool.add(line.id, quantity, cost);
    this.record({ document, line }, [{ batchLineId: line.id, quantity, cost }], 1);
  }

  /** A sale or write-off takes the oldest batches. A sale also splits its amount between them as revenue. */
  private takeFifo(event: BatchEvent, pool: BatchPool): void {
    const { document, line } = event;
    const taken = pool.takeFifo(toDecimal(line.quantity));
    if (!taken) throw new PostingError("BATCH_SHORTAGE", { documentId: document.id, productId: line.productId });

    const revenue = document.type === "sale" ? splitByPortions(toDecimal(line.amount), taken) : [];
    this.record(event, taken, -1, revenue);
    this.sales.addTaken(document.id, line.productId, taken);
  }

  /** A customer return puts goods back into the batches its sale took them from, with the same cost. */
  private returnFromCustomer(event: BatchEvent, pool: BatchPool): void {
    const { document, line } = event;
    const saleId = document.baseDocumentId ?? "";

    const back = customerReturnPortions(
      this.sales.takenBy(saleId, line.productId),
      this.sales.returnedTo(saleId, line.productId),
      toDecimal(line.quantity),
    );
    if (!back) throw new PostingError("RETURN_EXCEEDS_BASE", { documentId: document.id, productId: line.productId });

    pool.putBack(back);
    const revenue = splitByPortions(toDecimal(line.amount), back).map((value) => value.neg());
    this.record(event, back, 1, revenue);
    this.sales.addReturned(saleId, line.productId, back);
  }

  /** A supplier return takes goods only from the batches of its base purchase. */
  private returnToSupplier(event: BatchEvent, pool: BatchPool): void {
    const { document, line } = event;
    const lineIds = this.supplierReturnBatches.get(key(document.baseDocumentId ?? "", line.productId)) ?? [];

    const taken = pool.takeFrom(lineIds, toDecimal(line.quantity));
    if (!taken) throw new PostingError("BATCH_SHORTAGE", { documentId: document.id, productId: line.productId });

    this.record(event, taken, -1);
  }

  private record({ document, line }: BatchEvent, portions: BatchPortion[], sign: 1 | -1, revenue: Decimal[] = []) {
    portions.forEach((portion, index) => {
      this.rows.push({
        documentId: document.id,
        documentLineId: line.id,
        productId: line.productId,
        date: postingDate(document),
        batchLineId: portion.batchLineId,
        quantity: toQuantity(portion.quantity.times(sign)),
        cost: toMoney(portion.cost.times(sign)),
        revenue: toMoney(revenue[index] ?? "0"),
      });
    });
  }
}

/** Lines of posted documents from `start` on that change batches of the given goods, in date order. */
function loadEvents(tx: Tx, productIds: string[], start: Point): Promise<BatchEvent[]> {
  return tx
    .select({ document: documents, line: documentLines })
    .from(documentLines)
    .innerJoin(documents, eq(documents.id, documentLines.documentId))
    .where(
      and(
        eq(documents.status, "posted"),
        inArray(documents.type, [...batchDocumentTypes]),
        inArray(documentLines.productId, productIds),
        documentsFrom(start),
      ),
    )
    .orderBy(asc(documents.date), asc(documents.seq), asc(documentLines.lineNo));
}

/**
 * Batch balances from the movements left before the replay start, oldest batch first.
 * Empty batches stay in the pool, because a customer return may put goods back into them.
 */
async function loadPools(tx: Tx, productIds: string[]): Promise<Map<string, BatchPool>> {
  const pools = new Map(productIds.map((id) => [id, new BatchPool()]));

  const balances = await tx.execute<{ product_id: string; batch_line_id: string; quantity: string; cost: string }>(sql`
    select bm.product_id, bm.batch_line_id, sum(bm.quantity)::text as quantity, sum(bm.cost)::text as cost
    from ${batchMovements} bm
    join ${documentLines} bl on bl.id = bm.batch_line_id
    join ${documents} bd on bd.id = bl.document_id
    where bm.product_id in ${productIds}
    group by bm.product_id, bm.batch_line_id, bd.date, bd.seq, bl.line_no
    order by bd.date, bd.seq, bl.line_no`);

  for (const row of balances) {
    pools.get(row.product_id)?.add(row.batch_line_id, toDecimal(row.quantity), toDecimal(row.cost));
  }
  return pools;
}

/** Base documents of the events of one return type. */
function basesOf(events: BatchEvent[], type: DocumentType): string[] {
  const bases = events
    .filter(({ document }) => document.type === type && document.baseDocumentId)
    .map(({ document }) => document.baseDocumentId ?? "");
  return [...new Set(bases)];
}

/** Line and document of the batch, to read batches in FIFO order. */
const batchLine = alias(documentLines, "batch_line");
const batchDocument = alias(documents, "batch_document");

/**
 * What the base sales of the replayed customer returns took, and what earlier returns put back.
 * Only movements left before the replay start are read; the replay adds the rest.
 * Rows come oldest batch first, the order FIFO took them in, so a return always lands in the same batches.
 */
async function loadSaleHistory(tx: Tx, productIds: string[], events: BatchEvent[]): Promise<SaleHistory> {
  const history = new SaleHistory();
  const saleIds = basesOf(events, "customer_return");
  if (saleIds.length === 0) return history;

  const rows = await tx
    .select({
      documentId: batchMovements.documentId,
      type: documents.type,
      baseDocumentId: documents.baseDocumentId,
      productId: batchMovements.productId,
      batchLineId: batchMovements.batchLineId,
      quantity: batchMovements.quantity,
      cost: batchMovements.cost,
    })
    .from(batchMovements)
    .innerJoin(documents, eq(documents.id, batchMovements.documentId))
    .innerJoin(batchLine, eq(batchLine.id, batchMovements.batchLineId))
    .innerJoin(batchDocument, eq(batchDocument.id, batchLine.documentId))
    .where(
      and(
        inArray(batchMovements.productId, productIds),
        sql`(${documents.id} in ${saleIds}
          or (${documents.type} = 'customer_return' and ${documents.baseDocumentId} in ${saleIds}))`,
      ),
    )
    .orderBy(asc(batchDocument.date), asc(batchDocument.seq), asc(batchLine.lineNo));

  for (const row of rows) {
    const portion: BatchPortion = {
      batchLineId: row.batchLineId,
      quantity: toDecimal(row.quantity).abs(),
      cost: toDecimal(row.cost).abs(),
    };

    if (row.type === "customer_return" && row.baseDocumentId) {
      history.addReturned(row.baseDocumentId, row.productId, [portion]);
    } else {
      history.addTaken(row.documentId, row.productId, [portion]);
    }
  }
  return history;
}

/** Lines of the base purchases of the replayed supplier returns, by purchase and product. */
async function loadSupplierReturnBatches(tx: Tx, events: BatchEvent[]): Promise<Map<string, string[]>> {
  const batches = new Map<string, string[]>();
  const purchaseIds = basesOf(events, "supplier_return");
  if (purchaseIds.length === 0) return batches;

  const lines = await tx
    .select({ id: documentLines.id, documentId: documentLines.documentId, productId: documentLines.productId })
    .from(documentLines)
    .where(inArray(documentLines.documentId, purchaseIds))
    .orderBy(asc(documentLines.lineNo));

  for (const line of lines) {
    const lineKey = key(line.documentId, line.productId);
    batches.set(lineKey, [...(batches.get(lineKey) ?? []), line.id]);
  }
  return batches;
}

async function insertRows(tx: Tx, rows: BatchRow[]): Promise<void> {
  const chunkSize = 1000;
  for (let index = 0; index < rows.length; index += chunkSize) {
    await tx.insert(batchMovements).values(rows.slice(index, index + chunkSize));
  }
}
