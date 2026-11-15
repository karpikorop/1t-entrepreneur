export type PostingErrorCode =
  | "NOT_FOUND"
  | "INVALID_STATUS"
  | "INVALID_DOCUMENT"
  | "INVALID_BASE"
  | "HAS_DEPENDENT_DOCUMENTS"
  | "NEGATIVE_STOCK"
  | "NEGATIVE_CASH"
  | "BATCH_SHORTAGE"
  | "RETURN_EXCEEDS_BASE"
  | "REFUND_EXCEEDS_OVERPAYMENT"
  | "SETTINGS_LOCKED"
  | "SETTINGS_MISSING";

export interface StockShortage {
  productId: string;
  warehouseId: string;
  quantity: string;
}

export interface CashShortage {
  cashAccountId: string;
  amount: string;
}

export interface PostingErrorDetails {
  documentId?: string;
  productId?: string;
  shortages?: StockShortage[];
  cashShortages?: CashShortage[];
  /** Posted documents based on this one that the change would break. */
  dependentIds?: string[];
  field?: string;
  /** The largest amount the document may have. */
  amount?: string;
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
