import type { DocumentType } from "@/db/schema";

export type FormField =
  | "counterparty"
  | "warehouse"
  | "targetWarehouse"
  | "cashAccount"
  | "priceCategory"
  | "releasedBy"
  | "paymentDueDate"
  | "externalNumber"
  | "total";

/** What a goods line has next to its quantity: a price, a cost entered by hand, or nothing. */
export type LineValue = "price" | "cost" | "none";

export interface DocumentFormConfig {
  /** Which counterparties the form offers. Not set when the document has no counterparty. */
  counterpartyRole?: "customer" | "supplier" | "any";
  /** Header fields in the order they are shown. */
  fields: readonly FormField[];
  /** Not set when the document has no goods lines. */
  lines?: LineValue;
  /** The document is made only from its base document, and its goods come from that base. */
  basedOnly?: boolean;
  /** The total can be negative. The value names the pair of labels of the sign switch. */
  sign?: "cash" | "debt";
}

/** What the form of each document type shows. */
export const documentForms = {
  sale: {
    counterpartyRole: "customer",
    fields: ["counterparty", "warehouse", "priceCategory", "releasedBy", "paymentDueDate"],
    lines: "price",
  },
  purchase: {
    counterpartyRole: "supplier",
    fields: ["counterparty", "warehouse", "priceCategory", "externalNumber", "paymentDueDate"],
    lines: "price",
  },
  customer_return: {
    counterpartyRole: "customer",
    fields: ["counterparty", "warehouse"],
    lines: "price",
    basedOnly: true,
  },
  supplier_return: {
    counterpartyRole: "supplier",
    fields: ["counterparty", "warehouse"],
    lines: "price",
    basedOnly: true,
  },
  customer_payment: { counterpartyRole: "customer", fields: ["counterparty", "cashAccount", "total"] },
  supplier_payment: { counterpartyRole: "supplier", fields: ["counterparty", "cashAccount", "total"] },
  customer_refund: { counterpartyRole: "customer", fields: ["counterparty", "cashAccount", "total"] },
  supplier_refund: { counterpartyRole: "supplier", fields: ["counterparty", "cashAccount", "total"] },
  cash_adjustment: { fields: ["cashAccount", "total"], sign: "cash" },
  transfer: { fields: ["warehouse", "targetWarehouse"], lines: "none" },
  write_off: { fields: ["warehouse"], lines: "none" },
  surplus: { fields: ["warehouse"], lines: "cost" },
  opening_stock: { fields: ["warehouse"], lines: "cost" },
  opening_debt: { counterpartyRole: "any", fields: ["counterparty", "total"], sign: "debt" },
} satisfies Partial<Record<DocumentType, DocumentFormConfig>>;

export type FormDocumentType = keyof typeof documentForms;

export const isFormDocumentType = (type: string): type is FormDocumentType => type in documentForms;

export const formConfig = (type: FormDocumentType): DocumentFormConfig => documentForms[type];

/** The payment document that pays an invoice of this type. */
export const paymentTypeOf: Partial<Record<DocumentType, FormDocumentType>> = {
  sale: "customer_payment",
  purchase: "supplier_payment",
};

/** The document that gives back money paid over an invoice of this type. */
export const refundTypeOf: Partial<Record<DocumentType, FormDocumentType>> = {
  sale: "customer_refund",
  purchase: "supplier_refund",
};

/** The document that returns the goods of an invoice of this type. */
export const returnTypeOf: Partial<Record<DocumentType, FormDocumentType>> = {
  sale: "customer_return",
  purchase: "supplier_return",
};

export interface FormLine {
  /** Identifies the row on the page. */
  key: string;
  productId: string | null;
  productName: string;
  unitName: string;
  quantity: string;
  /** The price, or the cost of one unit when the document takes a cost entered by hand. */
  price: string;
}

export interface DocumentFormValues {
  /** "YYYY-MM-DD HH:mm:ss" in the organization's time zone. */
  date: string | null;
  counterpartyId: string | null;
  warehouseId: string | null;
  targetWarehouseId: string | null;
  cashAccountId: string | null;
  priceCategoryId: string | null;
  releasedById: string | null;
  baseDocumentId: string | null;
  /** "YYYY-MM-DD". */
  paymentDueDate: string | null;
  externalNumber: string;
  /** Always positive; `negative` holds the sign. */
  total: string;
  negative: boolean;
  comment: string;
  lines: FormLine[];
}

type ValueKey = Exclude<keyof DocumentFormValues, "lines" | "date" | "comment" | "baseDocumentId" | "negative">;

/** The form value behind each header field. */
export const fieldValueKey: Record<FormField, ValueKey> = {
  counterparty: "counterpartyId",
  warehouse: "warehouseId",
  targetWarehouse: "targetWarehouseId",
  cashAccount: "cashAccountId",
  priceCategory: "priceCategoryId",
  releasedBy: "releasedById",
  paymentDueDate: "paymentDueDate",
  externalNumber: "externalNumber",
  total: "total",
};

const requiredFields: readonly FormField[] = ["counterparty", "warehouse", "targetWarehouse", "cashAccount", "total"];

/** Value keys of the fields a document of this type cannot be saved without. */
export const requiredValueKeys = (type: FormDocumentType): ValueKey[] =>
  formConfig(type)
    .fields.filter((field) => requiredFields.includes(field))
    .map((field) => fieldValueKey[field]);
