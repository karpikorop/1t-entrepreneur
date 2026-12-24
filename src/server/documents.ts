import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@/db";
import { counterparties, debtMovements, documentLines, documents, documentTypes, type DocumentType } from "@/db/schema";
import { addDays, localDate } from "@/lib/dates";
import { Decimal, lineAmount, sum, toDecimal, toMoney, toPrice, toQuantity } from "@/lib/money";
import { decimalText, optionalText } from "@/lib/validation";
import { PostingError } from "./posting/errors";
import {
  baseDocumentType,
  lineDocumentTypes,
  manualCostTypes,
  type PostingDocument,
  type PostingLine,
} from "./posting/movements";
import {
  assertPostable,
  changeLedgers,
  loadDocument,
  lockOrganization,
  nextNumber,
  postDocument,
} from "./posting/service";
import { getTimeZone } from "./settings";

const id = z.uuid();
const optionalId = z.uuid().nullish();

export const documentLineInput = z.object({
  productId: id,
  quantity: decimalText,
  price: decimalText.optional(),
  unitCost: decimalText.nullish(),
});

export const documentInput = z.object({
  type: z.enum(documentTypes),
  /** Only a draft may have no date. */
  date: z.coerce.date().nullable(),
  /** Set only when a number must be kept, for example from 1C. Otherwise the next number is used. */
  number: optionalText,
  counterpartyId: optionalId,
  warehouseId: optionalId,
  targetWarehouseId: optionalId,
  cashAccountId: optionalId,
  priceCategoryId: optionalId,
  baseDocumentId: optionalId,
  externalNumber: optionalText,
  /** `undefined` fills it from the counterparty's credit days, `null` leaves it empty. */
  paymentDueDate: z.iso.date().nullish(),
  releasedById: optionalId,
  /** Amount of documents without lines: payments, cash adjustments, opening debts. */
  total: decimalText.optional(),
  comment: optionalText,
  lines: z.array(documentLineInput).default([]),
});
export type DocumentInput = z.input<typeof documentInput>;

type SaveOptions = { documentId?: string; post?: boolean; userId?: string };
type Header = Omit<typeof documents.$inferInsert, "number" | "status">;

/**
 * Creates a document, or changes an existing one. A posted document is reposted with the new data
 * in the same transaction. With `post: true` a draft is posted after saving.
 */
export async function saveDocument(
  tx: Tx,
  rawInput: DocumentInput,
  options: SaveOptions = {},
): Promise<{ id: string; number: string }> {
  const input = documentInput.parse(rawInput);
  await lockOrganization(tx);

  const existing = options.documentId ? await loadEditable(tx, options.documentId, input.type) : null;
  const lines = buildLines(input.type, input.lines);
  const header = await buildHeader(tx, input, lines);

  if (!existing) {
    return createDocument(tx, { header, lines, number: input.number, options });
  }
  return updateDocument(tx, existing, { header, lines, number: input.number, post: options.post });
}

/** Loads a document that can still be changed: not deleted and of the same type. */
async function loadEditable(tx: Tx, documentId: string, type: DocumentType): Promise<PostingDocument> {
  const { document } = await loadDocument(tx, documentId);

  if (document.status === "deleted") throw new PostingError("INVALID_STATUS", { documentId });
  if (document.type !== type) throw new PostingError("INVALID_DOCUMENT", { documentId, field: "type" });

  return document;
}

/**
 * Lines rounded as the database stores them, so an amount always matches its saved quantity and price.
 * Ids are made here, so the movements can point to them before saving.
 */
function buildLines(type: DocumentType, input: z.output<typeof documentLineInput>[]): PostingLine[] {
  if (!lineDocumentTypes.includes(type) && input.length > 0) {
    throw new PostingError("INVALID_DOCUMENT", { field: "lines" });
  }

  return input.map((line, index) => {
    const unitCost = manualCostTypes.includes(type) ? (line.unitCost ?? null) : null;
    const quantity = toQuantity(line.quantity);
    const price = toPrice(unitCost ?? line.price ?? "0");

    if (!toDecimal(quantity).gt(0)) {
      throw new PostingError("INVALID_DOCUMENT", { field: "quantity" });
    }

    return {
      id: randomUUID(),
      lineNo: index + 1,
      productId: line.productId,
      quantity,
      price,
      amount: toMoney(lineAmount(quantity, price)),
      unitCost: unitCost === null ? null : toPrice(unitCost),
    };
  });
}

async function buildHeader(tx: Tx, input: z.output<typeof documentInput>, lines: PostingLine[]): Promise<Header> {
  const hasLines = lineDocumentTypes.includes(input.type);
  const total = toMoney(hasLines ? sum(lines.map((line) => line.amount)) : (input.total ?? "0"));

  if (!hasLines && toDecimal(total).isZero()) {
    throw new PostingError("INVALID_DOCUMENT", { field: "total" });
  }

  const paymentDueDate =
    input.paymentDueDate === undefined
      ? await defaultDueDate(tx, input.type, input.counterpartyId, input.date)
      : input.paymentDueDate;

  return {
    type: input.type,
    date: input.date,
    counterpartyId: input.counterpartyId ?? null,
    warehouseId: input.warehouseId ?? null,
    targetWarehouseId: input.targetWarehouseId ?? null,
    cashAccountId: input.cashAccountId ?? null,
    priceCategoryId: input.priceCategoryId ?? null,
    baseDocumentId: input.baseDocumentId ?? null,
    externalNumber: input.externalNumber ?? null,
    paymentDueDate,
    releasedById: input.releasedById ?? null,
    total,
    comment: input.comment ?? null,
  };
}

/** A sale is due after the counterparty's credit days. Without credit days or a date it has no due date. */
async function defaultDueDate(
  tx: Tx,
  type: DocumentType,
  counterpartyId: string | null | undefined,
  date: Date | null,
) {
  if (type !== "sale" || !counterpartyId || !date) return null;

  const [counterparty] = await tx
    .select({ creditDays: counterparties.creditDays })
    .from(counterparties)
    .where(eq(counterparties.id, counterpartyId));

  if (!counterparty?.creditDays) return null;
  return addDays(localDate(date, await getTimeZone(tx)), counterparty.creditDays);
}

async function createDocument(
  tx: Tx,
  data: { header: Header; lines: PostingLine[]; number: string | null | undefined; options: SaveOptions },
): Promise<{ id: string; number: string }> {
  const { header, lines, options } = data;
  const number = data.number ?? (await nextNumber(tx, header.type));

  const [created] = await tx
    .insert(documents)
    .values({ ...header, number, createdById: options.userId ?? null })
    .returning({ id: documents.id, number: documents.number });
  await insertLines(tx, created.id, lines);

  if (options.post) await postDocument(tx, created.id);
  return created;
}

async function updateDocument(
  tx: Tx,
  existing: PostingDocument,
  data: { header: Header; lines: PostingLine[]; number: string | null | undefined; post?: boolean },
): Promise<{ id: string; number: string }> {
  const { header, lines } = data;
  const number = data.number ?? existing.number;

  const apply = async () => {
    await tx
      .update(documents)
      .set({ ...header, number })
      .where(eq(documents.id, existing.id));
    await tx.delete(documentLines).where(eq(documentLines.documentId, existing.id));
    await insertLines(tx, existing.id, lines);
  };

  if (existing.status === "posted") {
    const document = { ...existing, ...header, number };
    await assertPostable(tx, document, lines);
    await changeLedgers(tx, { document, lines, posted: true, apply });
  } else {
    await apply();
    if (data.post) await postDocument(tx, existing.id);
  }

  return { id: existing.id, number };
}

async function insertLines(tx: Tx, documentId: string, lines: PostingLine[]): Promise<void> {
  if (!lines.length) {
    return;
  }
  await tx.insert(documentLines).values(lines.map((line) => ({ ...line, documentId })));
}

/** Marks a document as deleted. A posted document loses its movements first. */
export async function deleteDocument(tx: Tx, documentId: string): Promise<void> {
  await lockOrganization(tx);
  const { document, lines } = await loadDocument(tx, documentId);

  const apply = async () => {
    await tx.update(documents).set({ status: "deleted", postedAt: null }).where(eq(documents.id, documentId));
  };

  if (document.status === "posted") {
    await changeLedgers(tx, { document, lines, posted: false, apply });
  } else {
    await apply();
  }
}

/** Unpaid part of an invoice: + the customer still owes, − we still owe the supplier. */
export async function unpaidAmount(tx: Tx, invoiceId: string): Promise<string> {
  const [row] = await tx
    .select({ amount: sql<string | null>`sum(${debtMovements.amount})` })
    .from(debtMovements)
    .where(eq(debtMovements.debtDocumentId, invoiceId));

  return toMoney(row?.amount ?? "0");
}

/** Fills a new document from a posted invoice: a payment of what is left to pay, a refund of what was paid over, or a return of its goods. */
export async function prepareBasedOn(tx: Tx, baseId: string, type: DocumentType): Promise<DocumentInput> {
  const { document: base, lines } = await loadDocument(tx, baseId);
  if (base.status !== "posted" || baseDocumentType[type] !== base.type) {
    throw new PostingError("INVALID_BASE", { documentId: baseId });
  }

  const common = { type, date: new Date(), counterpartyId: base.counterpartyId, baseDocumentId: base.id };

  if (!lineDocumentTypes.includes(type)) {
    const unpaid = toDecimal(await unpaidAmount(tx, base.id));
    const amount = type === "customer_payment" || type === "supplier_refund" ? unpaid : unpaid.neg();
    return { ...common, total: toMoney(Decimal.max(amount, 0)) };
  }

  const returned = await returnedQuantities(tx, base.id, type);
  return { ...common, warehouseId: base.warehouseId, lines: linesLeftToReturn(lines, returned) };
}

/** Goods already returned by posted returns of this type, by product. */
async function returnedQuantities(tx: Tx, baseId: string, type: DocumentType): Promise<Map<string, Decimal>> {
  const rows = await tx
    .select({ productId: documentLines.productId, quantity: sql<string>`sum(${documentLines.quantity})` })
    .from(documentLines)
    .innerJoin(documents, eq(documents.id, documentLines.documentId))
    .where(and(eq(documents.baseDocumentId, baseId), eq(documents.type, type), eq(documents.status, "posted")))
    .groupBy(documentLines.productId);

  return new Map(rows.map((row) => [row.productId, toDecimal(row.quantity)]));
}

/** Base lines minus what was already returned. Returned goods are taken off the first lines of the product. */
function linesLeftToReturn(lines: PostingLine[], returned: Map<string, Decimal>): DocumentInput["lines"] {
  const notCounted = new Map(returned);
  const result: DocumentInput["lines"] = [];

  for (const line of lines) {
    const quantity = toDecimal(line.quantity);
    const alreadyReturned = Decimal.min(notCounted.get(line.productId) ?? new Decimal(0), quantity);
    notCounted.set(line.productId, (notCounted.get(line.productId) ?? new Decimal(0)).minus(alreadyReturned));

    const left = quantity.minus(alreadyReturned);
    if (left.gt(0)) result.push({ productId: line.productId, quantity: toQuantity(left), price: line.price });
  }

  return result;
}

/** Documents in date order, for journals and checks. */
export function listDocuments(tx: Tx, filter: { types?: DocumentType[] } = {}) {
  return tx
    .select()
    .from(documents)
    .where(filter.types ? inArray(documents.type, filter.types) : undefined)
    .orderBy(asc(documents.date), asc(documents.seq));
}
