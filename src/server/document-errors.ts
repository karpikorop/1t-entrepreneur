import { inArray } from "drizzle-orm";
import type { Tx } from "@/db";
import { documents, products, warehouses, type DocumentType } from "@/db/schema";
import { toDecimal, toQuantity } from "@/lib/money";
import type { PostingError, PostingErrorCode } from "./posting/errors";

/** A posting error with names instead of ids, ready to show. */
export interface DocumentActionError {
  code: PostingErrorCode;
  field?: string;
  productName?: string;
  /** How much of each product is missing. */
  shortages?: { productName: string; warehouseName: string; quantity: string }[];
  dependents?: { id: string; type: DocumentType; number: string }[];
}

export async function describePostingError(tx: Tx, error: PostingError): Promise<DocumentActionError> {
  const { field, productId, shortages = [], dependentIds = [] } = error.details;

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

  return {
    code: error.code,
    field,
    productName: productId ? productNames.get(productId) : undefined,
    shortages: shortages.map((shortage) => ({
      productName: productNames.get(shortage.productId) ?? "",
      warehouseName: warehouseNames.get(shortage.warehouseId) ?? "",
      quantity: toQuantity(toDecimal(shortage.quantity).abs()),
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
