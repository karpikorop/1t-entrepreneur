export type PostingErrorCode =
  | "NOT_FOUND"
  | "INVALID_STATUS"
  | "INVALID_DOCUMENT"
  | "INVALID_BASE"
  | "NEGATIVE_STOCK"
  | "BATCH_SHORTAGE"
  | "RETURN_EXCEEDS_BASE"
  | "COST_METHOD_LOCKED";

export interface StockShortage {
  productId: string;
  warehouseId: string;
  quantity: string;
}

/** A document cannot be saved or posted. `code` is shown to the user as translated text. */
export class PostingError extends Error {
  constructor(
    readonly code: PostingErrorCode,
    readonly details: { documentId?: string; productId?: string; shortages?: StockShortage[]; field?: string } = {},
  ) {
    super(code);
    this.name = "PostingError";
  }
}
