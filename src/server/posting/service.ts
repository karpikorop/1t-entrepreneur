import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import type { Tx } from "@/db";
import {
  batchMovements,
  cashMovements,
  debtMovements,
  documentLines,
  documents,
  stockMovements,
  type DocumentType,
} from "@/db/schema";
import { Decimal, toDecimal, toMoney } from "@/lib/money";
import { assertCashNotNegative } from "./cash-check";
import { PostingError } from "./errors";
import { assertDependentsKept } from "./dependents";
import {
  baseDocumentType,
  batchDocumentTypes,
  buildLedgerDrafts,
  lineDocumentTypes,
  manualCostTypes,
  refundDocumentTypes,
  type LedgerDrafts,
  type PostingDocument,
  type PostingLine,
} from "./movements";
import { nextDocumentNumber } from "./numbers";
import { documentsFrom, earliest, isBefore, pointOf, postingDate, type Point } from "./points";
import { replayBatches } from "./replay";
import { assertStockNotNegative, type StockPlace } from "./stock-check";

/**
 * Only one document of an organization is saved or posted at a time, so batches and numbers never collide.
 * Call it before reading the document; taking it again in the same transaction is safe.
 */
export async function lockOrganization(tx: Tx): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(current_setting('app.organization_id')))`);
}

/** The last number of this type plus one. Call it after `lockOrganization()`. */
export async function nextNumber(tx: Tx, type: DocumentType): Promise<string> {
  const [last] = await tx
    .select({ number: documents.number })
    .from(documents)
    .where(eq(documents.type, type))
    .orderBy(desc(documents.seq))
    .limit(1);

  let number = nextDocumentNumber(last?.number ?? null);
  while (await isNumberTaken(tx, type, number)) {
    number = nextDocumentNumber(number);
  }
  return number;
}

async function isNumberTaken(tx: Tx, type: DocumentType, number: string): Promise<boolean> {
  const rows = await tx
    .select({ id: documents.id })
    .from(documents)
    .where(and(eq(documents.type, type), eq(documents.number, number)))
    .limit(1);
  return rows.length > 0;
}

export async function loadDocument(
  tx: Tx,
  documentId: string,
): Promise<{ document: PostingDocument; lines: PostingLine[] }> {
  const [document] = await tx.select().from(documents).where(eq(documents.id, documentId));
  if (!document) throw new PostingError("NOT_FOUND", { documentId });

  const lines = await tx
    .select()
    .from(documentLines)
    .where(eq(documentLines.documentId, documentId))
    .orderBy(asc(documentLines.lineNo));

  return { document, lines };
}

/** Checks what the database constraints cannot: date, lines, hand-entered cost and the base document. */
export async function assertPostable(tx: Tx, document: PostingDocument, lines: PostingLine[]): Promise<void> {
  postingDate(document);

  if (lineDocumentTypes.includes(document.type) && lines.length === 0) {
    throw new PostingError("INVALID_DOCUMENT", { documentId: document.id, field: "lines" });
  }

  if (manualCostTypes.includes(document.type) && lines.some((line) => line.unitCost === null)) {
    throw new PostingError("INVALID_DOCUMENT", { documentId: document.id, field: "unitCost" });
  }

  if (!document.baseDocumentId) return;

  const [base] = await tx.select().from(documents).where(eq(documents.id, document.baseDocumentId));
  const isValidBase =
    base &&
    base.status === "posted" &&
    base.type === baseDocumentType[document.type] &&
    base.counterpartyId === document.counterpartyId &&
    isBefore(pointOf(base), pointOf(document));

  if (!isValidBase) throw new PostingError("INVALID_BASE", { documentId: document.id });

  if (refundDocumentTypes.includes(document.type)) {
    await assertRefundWithinOverpayment(tx, document, document.baseDocumentId);
  }
}

/** A refund based on an invoice cannot be larger than what was paid over that invoice. */
async function assertRefundWithinOverpayment(tx: Tx, document: PostingDocument, invoiceId: string): Promise<void> {
  const [row] = await tx
    .select({ amount: sql<string | null>`sum(${debtMovements.amount})` })
    .from(debtMovements)
    .where(and(eq(debtMovements.debtDocumentId, invoiceId), ne(debtMovements.documentId, document.id)));

  const debt = toDecimal(row?.amount ?? "0");
  const overpaid = Decimal.max(document.type === "customer_refund" ? debt.neg() : debt, 0);

  if (toDecimal(document.total).gt(overpaid)) {
    throw new PostingError("REFUND_EXCEEDS_OVERPAYMENT", { documentId: document.id, amount: toMoney(overpaid) });
  }
}

/** What a document's movements touch: goods with batches, stock places, cash accounts, and the earliest moment. */
interface Footprint {
  start: Point | null;
  productIds: Set<string>;
  places: Map<string, StockPlace>;
  cashAccountIds: Set<string>;
}

const placeKey = (place: StockPlace) => `${place.productId}:${place.warehouseId}`;

/** Footprint of the movements the document has now, read before they are deleted. */
async function currentFootprint(tx: Tx, document: PostingDocument): Promise<Footprint> {
  const stock = await tx
    .select({ productId: stockMovements.productId, warehouseId: stockMovements.warehouseId, date: stockMovements.date })
    .from(stockMovements)
    .where(eq(stockMovements.documentId, document.id));
  const batches = await tx
    .select({ productId: batchMovements.productId, date: batchMovements.date })
    .from(batchMovements)
    .where(eq(batchMovements.documentId, document.id));
  const debts = await tx
    .select({ date: debtMovements.date })
    .from(debtMovements)
    .where(eq(debtMovements.documentId, document.id));
  const cash = await tx
    .select({ cashAccountId: cashMovements.cashAccountId, date: cashMovements.date })
    .from(cashMovements)
    .where(eq(cashMovements.documentId, document.id));

  const times = [...stock, ...batches, ...debts, ...cash].map((row) => row.date.getTime());

  return {
    start: times.length > 0 ? { date: new Date(Math.min(...times)), seq: document.seq } : null,
    productIds: new Set(batches.map((row) => row.productId)),
    places: new Map(stock.map((row) => [placeKey(row), row])),
    cashAccountIds: new Set(cash.map((row) => row.cashAccountId)),
  };
}

/** Footprint of the movements the document will have after the change. */
function futureFootprint(document: PostingDocument, lines: PostingLine[], drafts: LedgerDrafts): Footprint {
  const changesBatches = batchDocumentTypes.includes(document.type);

  return {
    start: pointOf(document),
    productIds: new Set(changesBatches ? lines.map((line) => line.productId) : []),
    places: new Map(drafts.stock.map((row) => [placeKey(row), row])),
    cashAccountIds: new Set(drafts.cash.map((row) => row.cashAccountId)),
  };
}

function mergeFootprints(before: Footprint, after: Footprint | null): Footprint {
  if (!after) return before;

  return {
    start: earliest(before.start, after.start),
    productIds: new Set([...before.productIds, ...after.productIds]),
    places: new Map([...before.places, ...after.places]),
    cashAccountIds: new Set([...before.cashAccountIds, ...after.cashAccountIds]),
  };
}

interface LedgerChange {
  /** The document as it will be after the change. */
  document: PostingDocument;
  lines: PostingLine[];
  /** Whether the document is posted after the change. */
  posted: boolean;
  /** Writes the document row and lines. Runs after the old movements are deleted. */
  apply: () => Promise<void>;
}

/**
 * Replaces a document's movements in one transaction: deletes the old ones, applies the change,
 * writes new ones, checks stock and cash and recalculates batches of later documents for the touched goods.
 */
export async function changeLedgers(tx: Tx, change: LedgerChange): Promise<void> {
  const { document, lines, posted } = change;
  await lockOrganization(tx);
  await assertDependentsKept(tx, document, posted);

  const drafts = posted ? buildLedgerDrafts(document, lines) : null;
  const before = await currentFootprint(tx, document);
  const touched = mergeFootprints(before, drafts ? futureFootprint(document, lines, drafts) : null);
  const { start } = touched;

  if (!start) {
    await change.apply();
    return;
  }

  const productIds = [...touched.productIds];
  await deleteMovements(tx, document.id, productIds, start);
  await change.apply();

  if (drafts) {
    await insertDrafts(tx, document, drafts);
  }

  /** The checks read the new movements. A failed check rolls back the transaction. */
  await assertStockNotNegative(tx, [...touched.places.values()], start);
  await assertCashNotNegative(tx, [...touched.cashAccountIds], start);

  await replayBatches(tx, productIds, start);
}

/**
 * Deletes the document's own movements and the batch movements of the given goods from `start` on.
 * Later documents lose their batch rows too, because they reference this document's batches and are replayed.
 */
async function deleteMovements(tx: Tx, documentId: string, productIds: string[], start: Point): Promise<void> {
  await tx.delete(stockMovements).where(eq(stockMovements.documentId, documentId));
  await tx.delete(debtMovements).where(eq(debtMovements.documentId, documentId));
  await tx.delete(cashMovements).where(eq(cashMovements.documentId, documentId));
  await tx.delete(batchMovements).where(eq(batchMovements.documentId, documentId));

  if (productIds.length === 0) return;

  await tx.execute(sql`
    delete from ${batchMovements} bm
    using ${documents}
    where ${documents.id} = bm.document_id
      and bm.product_id in ${productIds}
      and ${documentsFrom(start)}`);
}

async function insertDrafts(tx: Tx, document: PostingDocument, drafts: LedgerDrafts): Promise<void> {
  const common = { documentId: document.id, date: postingDate(document) };

  if (drafts.stock.length > 0) {
    await tx.insert(stockMovements).values(drafts.stock.map((row) => ({ ...common, ...row })));
  }
  if (drafts.debt.length > 0) {
    await tx.insert(debtMovements).values(drafts.debt.map((row) => ({ ...common, ...row })));
  }
  if (drafts.cash.length > 0) {
    await tx.insert(cashMovements).values(drafts.cash.map((row) => ({ ...common, ...row })));
  }
}

/** Posts a draft, or reposts a posted document from its current data. */
export async function postDocument(tx: Tx, documentId: string): Promise<void> {
  await lockOrganization(tx);
  const { document, lines } = await loadDocument(tx, documentId);
  if (document.status === "deleted") throw new PostingError("INVALID_STATUS", { documentId });

  await assertPostable(tx, document, lines);

  await changeLedgers(tx, {
    document,
    lines,
    posted: true,
    apply: async () => {
      await tx.update(documents).set({ status: "posted", postedAt: new Date() }).where(eq(documents.id, documentId));
    },
  });
}

/** Deletes the document's movements and makes it a draft again. */
export async function unpostDocument(tx: Tx, documentId: string): Promise<void> {
  await lockOrganization(tx);
  const { document, lines } = await loadDocument(tx, documentId);
  if (document.status !== "posted") throw new PostingError("INVALID_STATUS", { documentId });

  await changeLedgers(tx, {
    document,
    lines,
    posted: false,
    apply: async () => {
      await tx.update(documents).set({ status: "draft", postedAt: null }).where(eq(documents.id, documentId));
    },
  });
}
