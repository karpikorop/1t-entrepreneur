export type PostingErrorCode =
  | "NOT_FOUND"
  | "INVALID_STATUS"
  | "INVALID_DOCUMENT"
  | "INVALID_BASE"
  | "HAS_DEPENDENT_DOCUMENTS"
  | "NEGATIVE_STOCK"
  | "BATCH_SHORTAGE"
  | "RETURN_EXCEEDS_BASE"
  | "SETTINGS_LOCKED"
  | "SETTINGS_MISSING";

export interface StockShortage {
  productId: string;
  warehouseId: string;
  quantity: string;
}

export interface PostingErrorDetails {
  documentId?: string;
  productId?: string;
  shortages?: StockShortage[];
  /** Posted documents based on this one that the change would break. */
  dependentIds?: string[];
  field?: string;
}

/** A document or setting cannot be saved or posted. `code` is shown to the user as translated text. */
export class PostingError extends Error {
  constructor(
    readonly code: PostingErrorCode,
    readonly details: PostingErrorDetails = {},
  ) {
    super(code);
    this.name = "PostingError";
  }
}
