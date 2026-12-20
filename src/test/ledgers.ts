import { eq, sql } from "drizzle-orm";
import { expect } from "vitest";
import type { Tx } from "@/db";
import { batchMovements } from "@/db/schema";
import { cashBalances, debtBalances, stockBalances } from "@/server/balances";
import { type DocumentInput, saveDocument } from "@/server/documents";
import { runLedgerChecks } from "@/server/ledger-checks";

/** A moment on a day of January 2026, in UTC. */
export function getDay(day: number, hour = 10): Date {
  return new Date(Date.UTC(2026, 0, day, hour));
}

export async function createPostedDocument(tx: Tx, input: DocumentInput): Promise<string> {
  const { id } = await saveDocument(tx, input, { post: true });
  return id;
}

/** Balances keyed by id: stock by `productId:warehouseId`, debt by counterparty, cash by cash account. */
export async function readBalances(tx: Tx) {
  const stock = await stockBalances(tx);
  const debt = await debtBalances(tx);
  const cash = await cashBalances(tx);

  return {
    stock: Object.fromEntries(stock.map((row) => [`${row.productId}:${row.warehouseId}`, row.quantity])),
    debt: Object.fromEntries(debt.map((row) => [row.counterpartyId, row.amount])),
    cash: Object.fromEntries(cash.map((row) => [row.cashAccountId, row.amount])),
  };
}

/** Cost of goods that a document took from batches (negative) or added to them (positive). */
export async function readBatchCost(tx: Tx, documentId: string): Promise<string> {
  const [row] = await tx
    .select({ cost: sql<string>`coalesce(sum(${batchMovements.cost}), 0)::text` })
    .from(batchMovements)
    .where(eq(batchMovements.documentId, documentId));
  return row.cost;
}

export async function expectValidLedgers(tx: Tx): Promise<void> {
  const failed = (await runLedgerChecks(tx)).filter((result) => result.rows.length > 0);
  expect(failed).toEqual([]);
}
