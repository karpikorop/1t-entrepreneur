import { inArray } from "drizzle-orm";
import type { Tx } from "@/db";
import { cashAccounts, documents, products, warehouses, type DocumentType } from "@/db/schema";
import { toDecimal, toMoney, toQuantity } from "@/lib/money";
import type { PostingError, PostingErrorCode } from "./posting/errors";

/** A posting error with names instead of ids, ready to show. */
export interface DocumentActionError {
  code: PostingErrorCode;
  field?: string;
  productName?: string;
  /** The largest amount the document may have. */
  amount?: string;
  /** How much of each product is missing. */
  shortages?: { productName: string; warehouseName: string; quantity: string }[];
  /** How much money is missing in each cash account. */
  cashShortages?: { cashAccountName: string; amount: string }[];
  dependents?: { id: string; type: DocumentType; number: string }[];
}

export async function describePostingError(tx: Tx, error: PostingError): Promise<DocumentActionError> {
  const { field, amount, productId, shortages = [], cashShortages = [], dependentIds = [] } = error.details;

  const productIds = [...shortages.map((shortage) => shortage.productId), ...(productId ? [productId] : [])];
  const productNames = new Map(
    productIds.length > 0
      ? (await tx.select().from(products).where(inArray(products.id, productIds))).map((row) => [row.id, row.name])
      : [],
  );
  const warehouseNames = new Map(
    shortages.length > 0
      ? (
          await tx
            .select()
            .from(warehouses)
            .where(
              inArray(
                warehouses.id,
                shortages.map((shortage) => shortage.warehouseId),
              ),
            )
        ).map((row) => [row.id, row.name])
      : [],
  );

  const cashAccountNames = new Map(
    cashShortages.length > 0
      ? (
          await tx
            .select()
            .from(cashAccounts)
            .where(
              inArray(
                cashAccounts.id,
                cashShortages.map((shortage) => shortage.cashAccountId),
              ),
            )
        ).map((row) => [row.id, row.name])
      : [],
  );

  return {
    code: error.code,
    field,
    amount,
    productName: productId ? productNames.get(productId) : undefined,
    shortages: shortages.map((shortage) => ({
      productName: productNames.get(shortage.productId) ?? "",
      warehouseName: warehouseNames.get(shortage.warehouseId) ?? "",
      quantity: toQuantity(toDecimal(shortage.quantity).abs()),
    })),
    cashShortages: cashShortages.map((shortage) => ({
      cashAccountName: cashAccountNames.get(shortage.cashAccountId) ?? "",
      amount: toMoney(toDecimal(shortage.amount).abs()),
    })),
    dependents:
      dependentIds.length > 0
        ? await tx
            .select({ id: documents.id, type: documents.type, number: documents.number })
            .from(documents)
            .where(inArray(documents.id, dependentIds))
        : [],
  };
}
