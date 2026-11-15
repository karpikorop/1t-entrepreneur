import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Tx } from "@/db";
import {
  batchMovements,
  cashAccounts,
  cashMovements,
  counterparties,
  debtMovements,
  documentLines,
  documents,
  employees,
  priceCategories,
  products,
  stockMovements,
  units,
  warehouses,
  type DocumentStatus,
  type DocumentType,
} from "@/db/schema";
import { returnTypeOf } from "@/lib/document-form";
import { Decimal, lineAmount, toDecimal, toMoney } from "@/lib/money";
import { prepareBasedOn, unpaidAmount } from "./documents";
import { manualCostTypes } from "./posting/movements";
import { pointValue, type Point } from "./posting/points";

export interface DocumentRef {
  id: string;
  type: DocumentType;
  number: string;
  date: Date | null;
  status: DocumentStatus;
  total: string;
}

export interface DocumentViewLine {
  id: string;
  lineNo: number;
  productName: string;
  unitName: string;
  quantity: string;
  price: string;
  amount: string;
  /** Taken from batches, or entered by hand; `null` when the document type has no cost of its own. */
  cost: string | null;
}

/** What a posted document wrote to each ledger. */
export interface DocumentMovementRows {
  stock: { id: string; warehouseName: string; productName: string; quantity: string }[];
  batches: {
    id: string;
    productName: string;
    batch: DocumentRef;
    quantity: string;
    cost: string;
    revenue: string;
  }[];
  debts: { id: string; counterpartyName: string; debtDocument: DocumentRef | null; amount: string }[];
  cash: { id: string; cashAccountName: string; amount: string }[];
}

export interface DocumentView {
  document: DocumentRef & {
    counterpartyId: string | null;
    counterpartyName: string | null;
    warehouseName: string | null;
    targetWarehouseName: string | null;
    cashAccountName: string | null;
    priceCategoryName: string | null;
    releasedByName: string | null;
    externalNumber: string | null;
    paymentDueDate: string | null;
    comment: string | null;
    createdAt: Date;
    postedAt: Date | null;
  };
  lines: DocumentViewLine[];
  base: DocumentRef | null;
  dependents: DocumentRef[];
  /** Only for a posted invoice. */
  payment: { paid: string; returned: string; refunded: string; unpaid: string; overpaid: string } | null;
  /** A posted invoice still has goods that were not returned. */
  canReturn: boolean;
  /** Money in the document's cash account right after this document, when it is below zero. */
  negativeCash: string | null;
  /** Only for a posted sale. */
  profit: { cost: string; profit: string } | null;
  /** Only for a posted document. */
  movements: DocumentMovementRows | null;
}

const targetWarehouses = alias(warehouses, "target_warehouses");

const refColumns = {
  id: documents.id,
  type: documents.type,
  number: documents.number,
  date: documents.date,
  status: documents.status,
  total: documents.total,
};

/** Types whose line cost comes from the batches they take. */
const batchCostTypes: readonly DocumentType[] = ["sale", "write_off"];

/** Everything the document page shows. `null` when there is no such document in this organization. */
export async function getDocumentView(tx: Tx, documentId: string): Promise<DocumentView | null> {
  const [document] = await tx
    .select({
      ...refColumns,
      counterpartyId: documents.counterpartyId,
      counterpartyName: counterparties.name,
      warehouseName: warehouses.name,
      targetWarehouseName: targetWarehouses.name,
      cashAccountName: cashAccounts.name,
      priceCategoryName: priceCategories.name,
      releasedByName: employees.name,
      baseDocumentId: documents.baseDocumentId,
      cashAccountId: documents.cashAccountId,
      seq: documents.seq,
      externalNumber: documents.externalNumber,
      paymentDueDate: documents.paymentDueDate,
      comment: documents.comment,
      createdAt: documents.createdAt,
      postedAt: documents.postedAt,
    })
    .from(documents)
    .leftJoin(counterparties, eq(counterparties.id, documents.counterpartyId))
    .leftJoin(warehouses, eq(warehouses.id, documents.warehouseId))
    .leftJoin(targetWarehouses, eq(targetWarehouses.id, documents.targetWarehouseId))
    .leftJoin(cashAccounts, eq(cashAccounts.id, documents.cashAccountId))
    .leftJoin(priceCategories, eq(priceCategories.id, documents.priceCategoryId))
    .leftJoin(employees, eq(employees.id, documents.releasedById))
    .where(eq(documents.id, documentId));
  if (!document) return null;

  const { baseDocumentId, cashAccountId, seq, ...header } = document;
  const posted = document.status === "posted";
  const movements = posted ? await loadMovements(tx, documentId) : null;
  const returnType = posted ? returnTypeOf[document.type] : undefined;
  const leftToReturn = returnType ? await prepareBasedOn(tx, documentId, returnType) : null;

  const cashBalance =
    posted && cashAccountId && document.date
      ? await cashBalanceAt(tx, cashAccountId, { date: document.date, seq })
      : null;

  return {
    document: header,
    lines: await loadLines(tx, document.id, document.type),
    base: baseDocumentId ? await loadRef(tx, baseDocumentId) : null,
    dependents: await tx
      .select(refColumns)
      .from(documents)
      .where(eq(documents.baseDocumentId, document.id))
      .orderBy(asc(documents.date), asc(documents.seq)),
    payment:
      posted && (document.type === "sale" || document.type === "purchase") ? await loadPayment(tx, document) : null,
    canReturn: (leftToReturn?.lines ?? []).length > 0,
    negativeCash: cashBalance && toDecimal(cashBalance).isNegative() ? cashBalance : null,
    profit: movements && document.type === "sale" ? saleProfit(movements.batches) : null,
    movements,
  };
}

/** Money in a cash account after all documents up to the given moment. */
async function cashBalanceAt(tx: Tx, cashAccountId: string, point: Point): Promise<string> {
  const [row] = await tx
    .select({ balance: sql<string>`coalesce(sum(${cashMovements.amount}), 0)::text` })
    .from(cashMovements)
    .innerJoin(documents, eq(documents.id, cashMovements.documentId))
    .where(
      and(
        eq(cashMovements.cashAccountId, cashAccountId),
        sql`(${documents.date}, ${documents.seq}) <= ${pointValue(point)}`,
      ),
    );

  return row.balance;
}

async function loadRef(tx: Tx, documentId: string): Promise<DocumentRef | null> {
  const [ref] = await tx.select(refColumns).from(documents).where(eq(documents.id, documentId));
  return ref ?? null;
}

async function loadLines(tx: Tx, documentId: string, type: DocumentType): Promise<DocumentViewLine[]> {
  const batchCost = sql<string | null>`(
    select sum(-${batchMovements.cost})::text from ${batchMovements}
    where ${batchMovements.documentLineId} = ${documentLines.id})`;

  const rows = await tx
    .select({
      id: documentLines.id,
      lineNo: documentLines.lineNo,
      productName: products.name,
      unitName: units.name,
      quantity: documentLines.quantity,
      price: documentLines.price,
      amount: documentLines.amount,
      unitCost: documentLines.unitCost,
      batchCost,
    })
    .from(documentLines)
    .innerJoin(products, eq(products.id, documentLines.productId))
    .innerJoin(units, eq(units.id, products.unitId))
    .where(eq(documentLines.documentId, documentId))
    .orderBy(asc(documentLines.lineNo));

  return rows.map(({ unitCost, batchCost: taken, ...line }) => {
    let cost: string | null = null;
    if (manualCostTypes.includes(type) && unitCost) cost = toMoney(lineAmount(line.quantity, unitCost));
    if (batchCostTypes.includes(type) && taken) cost = toMoney(taken);
    return { ...line, cost };
  });
}

/** `paid` counts only payment documents. A return lowers `unpaid`, but it is not money paid. `refunded` is money given back. */
async function loadPayment(tx: Tx, document: DocumentRef) {
  const sumOf = (types: DocumentType[]) =>
    sql<string | null>`sum(${debtMovements.amount}) filter (where ${inArray(documents.type, types)})`;

  const [sums] = await tx
    .select({
      paid: sumOf(["customer_payment", "supplier_payment"]),
      returned: sumOf(["customer_return", "supplier_return"]),
      refunded: sumOf(["customer_refund", "supplier_refund"]),
    })
    .from(debtMovements)
    .innerJoin(documents, eq(documents.id, debtMovements.documentId))
    .where(eq(debtMovements.debtDocumentId, document.id));

  const debt = toDecimal(await unpaidAmount(tx, document.id));
  const paid = toDecimal(sums?.paid ?? "0");
  const returned = toDecimal(sums?.returned ?? "0");
  const refunded = toDecimal(sums?.refunded ?? "0");

  /** Debt rows of a sale and of a purchase have opposite signs. */
  const sign = document.type === "purchase" ? 1 : -1;

  const unpaid = debt.times(-sign);

  return {
    paid: toMoney(paid.times(sign)),
    returned: toMoney(returned.times(sign)),
    refunded: toMoney(refunded.times(-sign)),
    unpaid: toMoney(Decimal.max(unpaid, 0)),
    overpaid: toMoney(Decimal.max(unpaid.neg(), 0)),
  };
}

function saleProfit(batches: DocumentMovementRows["batches"]) {
  const cost = batches.reduce((total, row) => total.minus(row.cost), toDecimal("0"));
  const revenue = batches.reduce((total, row) => total.plus(row.revenue), toDecimal("0"));
  return { cost: toMoney(cost), profit: toMoney(revenue.minus(cost)) };
}

const batchLines = alias(documentLines, "batch_lines");
const batchDocuments = alias(documents, "batch_documents");
const debtDocuments = alias(documents, "debt_documents");

async function loadMovements(tx: Tx, documentId: string): Promise<DocumentMovementRows> {
  const stock = await tx
    .select({
      id: stockMovements.id,
      warehouseName: warehouses.name,
      productName: products.name,
      quantity: stockMovements.quantity,
    })
    .from(stockMovements)
    .innerJoin(warehouses, eq(warehouses.id, stockMovements.warehouseId))
    .innerJoin(products, eq(products.id, stockMovements.productId))
    .innerJoin(documentLines, eq(documentLines.id, stockMovements.documentLineId))
    .where(eq(stockMovements.documentId, documentId))
    .orderBy(asc(documentLines.lineNo), asc(stockMovements.quantity));

  const batches = await tx
    .select({
      id: batchMovements.id,
      productName: products.name,
      batch: {
        id: batchDocuments.id,
        type: batchDocuments.type,
        number: batchDocuments.number,
        date: batchDocuments.date,
        status: batchDocuments.status,
        total: batchDocuments.total,
      },
      quantity: batchMovements.quantity,
      cost: batchMovements.cost,
      revenue: batchMovements.revenue,
    })
    .from(batchMovements)
    .innerJoin(products, eq(products.id, batchMovements.productId))
    .innerJoin(documentLines, eq(documentLines.id, batchMovements.documentLineId))
    .innerJoin(batchLines, eq(batchLines.id, batchMovements.batchLineId))
    .innerJoin(batchDocuments, eq(batchDocuments.id, batchLines.documentId))
    .where(eq(batchMovements.documentId, documentId))
    .orderBy(asc(documentLines.lineNo), asc(batchDocuments.date), asc(batchDocuments.seq));

  const debts = await tx
    .select({
      id: debtMovements.id,
      counterpartyName: counterparties.name,
      debtDocument: {
        id: debtDocuments.id,
        type: debtDocuments.type,
        number: debtDocuments.number,
        date: debtDocuments.date,
        status: debtDocuments.status,
        total: debtDocuments.total,
      },
      amount: debtMovements.amount,
    })
    .from(debtMovements)
    .innerJoin(counterparties, eq(counterparties.id, debtMovements.counterpartyId))
    .leftJoin(debtDocuments, eq(debtDocuments.id, debtMovements.debtDocumentId))
    .where(eq(debtMovements.documentId, documentId));

  const cash = await tx
    .select({ id: cashMovements.id, cashAccountName: cashAccounts.name, amount: cashMovements.amount })
    .from(cashMovements)
    .innerJoin(cashAccounts, eq(cashAccounts.id, cashMovements.cashAccountId))
    .where(eq(cashMovements.documentId, documentId));

  return { stock, batches, debts, cash };
}
