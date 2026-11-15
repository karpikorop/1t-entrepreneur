import type { DocumentType } from "@/db/schema";

export type FormField =
  | "counterparty"
  | "warehouse"
  | "cashAccount"
  | "priceCategory"
  | "releasedBy"
  | "paymentDueDate"
  | "externalNumber"
  | "total";

export interface DocumentFormConfig {
  counterpartyRole: "customer" | "supplier";
  /** Header fields in the order they are shown. */
  fields: readonly FormField[];
  hasLines: boolean;
}

/** The document types that have a form, and what the form of each type shows. */
export const documentForms = {
  sale: {
    counterpartyRole: "customer",
    fields: ["counterparty", "warehouse", "priceCategory", "releasedBy", "paymentDueDate"],
    hasLines: true,
  },
  purchase: {
    counterpartyRole: "supplier",
    fields: ["counterparty", "warehouse", "priceCategory", "externalNumber", "paymentDueDate"],
    hasLines: true,
  },
  customer_payment: { counterpartyRole: "customer", fields: ["counterparty", "cashAccount", "total"], hasLines: false },
  supplier_payment: { counterpartyRole: "supplier", fields: ["counterparty", "cashAccount", "total"], hasLines: false },
} satisfies Partial<Record<DocumentType, DocumentFormConfig>>;

export type FormDocumentType = keyof typeof documentForms;

export const isFormDocumentType = (type: string): type is FormDocumentType => type in documentForms;

export const formConfig = (type: FormDocumentType): DocumentFormConfig => documentForms[type];

/** The payment document that pays an invoice of this type. */
export const paymentTypeOf: Partial<Record<DocumentType, FormDocumentType>> = {
  sale: "customer_payment",
  purchase: "supplier_payment",
};

export interface FormLine {
  /** Identifies the row on the page. */
  key: string;
  productId: string | null;
  productName: string;
  unitName: string;
  quantity: string;
  price: string;
}

export interface DocumentFormValues {
  /** "YYYY-MM-DD HH:mm:ss" in the organization's time zone. */
  date: string | null;
  counterpartyId: string | null;
  warehouseId: string | null;
  cashAccountId: string | null;
  priceCategoryId: string | null;
  releasedById: string | null;
  baseDocumentId: string | null;
  /** "YYYY-MM-DD". */
  paymentDueDate: string | null;
  externalNumber: string;
  total: string;
  comment: string;
  lines: FormLine[];
}

type ValueKey = Exclude<keyof DocumentFormValues, "lines" | "date" | "comment" | "baseDocumentId">;

/** The form value behind each header field. */
export const fieldValueKey: Record<FormField, ValueKey> = {
  counterparty: "counterpartyId",
  warehouse: "warehouseId",
  cashAccount: "cashAccountId",
  priceCategory: "priceCategoryId",
  releasedBy: "releasedById",
  paymentDueDate: "paymentDueDate",
  externalNumber: "externalNumber",
  total: "total",
};

const requiredFields: readonly FormField[] = ["counterparty", "warehouse", "cashAccount", "total"];

/** Value keys of the fields a document of this type cannot be saved without. */
export const requiredValueKeys = (type: FormDocumentType): ValueKey[] =>
  formConfig(type)
    .fields.filter((field) => requiredFields.includes(field))
    .map((field) => fieldValueKey[field]);
