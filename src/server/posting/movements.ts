import type { DocumentType, documentLines, documents } from "@/db/schema";
import { toDecimal, toMoney, toQuantity } from "@/lib/money";

export type PostingDocument = Pick<
  typeof documents.$inferSelect,
  | "id"
  | "number"
  | "type"
  | "date"
  | "seq"
  | "status"
  | "counterpartyId"
  | "warehouseId"
  | "targetWarehouseId"
  | "cashAccountId"
  | "baseDocumentId"
  | "total"
>;

export type PostingLine = Pick<
  typeof documentLines.$inferSelect,
  "id" | "lineNo" | "productId" | "quantity" | "price" | "amount" | "unitCost"
>;

export interface StockMovementDraft {
  documentLineId: string;
  productId: string;
  warehouseId: string;
  quantity: string;
}

export interface DebtMovementDraft {
  counterpartyId: string;
  debtDocumentId: string | null;
  amount: string;
}

export interface CashMovementDraft {
  cashAccountId: string;
  amount: string;
}

export interface LedgerDrafts {
  stock: StockMovementDraft[];
  debt: DebtMovementDraft[];
  cash: CashMovementDraft[];
}

/** Document types with goods lines. */
export const lineDocumentTypes: readonly DocumentType[] = [
  "sale",
  "purchase",
  "customer_return",
  "supplier_return",
  "transfer",
  "write_off",
  "surplus",
  "opening_stock",
];

/** Document types that change batches: every goods document except a transfer. */
export const batchDocumentTypes: readonly DocumentType[] = lineDocumentTypes.filter((type) => type !== "transfer");

/** Types that add goods with a cost entered by hand, so their lines need `unit_cost`. */
export const manualCostTypes: readonly DocumentType[] = ["surplus", "opening_stock"];

/** Documents that can be based on another document, and the type that base must have. */
export const baseDocumentType: Partial<Record<DocumentType, DocumentType>> = {
  customer_return: "sale",
  supplier_return: "purchase",
  customer_payment: "sale",
  supplier_payment: "purchase",
  customer_refund: "sale",
  supplier_refund: "purchase",
};

/** Documents that give back money paid over an invoice. */
export const refundDocumentTypes: readonly DocumentType[] = ["customer_refund", "supplier_refund"];

const stockSign: Partial<Record<DocumentType, 1 | -1>> = {
  purchase: 1,
  customer_return: 1,
  surplus: 1,
  opening_stock: 1,
  sale: -1,
  supplier_return: -1,
  write_off: -1,
};

/** Debt sign and the invoice whose unpaid part changes. */
const debtRule: Partial<Record<DocumentType, { sign: 1 | -1; invoice: "self" | "base" }>> = {
  sale: { sign: 1, invoice: "self" },
  purchase: { sign: -1, invoice: "self" },
  customer_return: { sign: -1, invoice: "base" },
  supplier_return: { sign: 1, invoice: "base" },
  customer_payment: { sign: -1, invoice: "base" },
  supplier_payment: { sign: 1, invoice: "base" },
  customer_refund: { sign: 1, invoice: "base" },
  supplier_refund: { sign: -1, invoice: "base" },
  opening_debt: { sign: 1, invoice: "self" },
};

const cashSign: Partial<Record<DocumentType, 1 | -1>> = {
  customer_payment: 1,
  supplier_payment: -1,
  customer_refund: -1,
  supplier_refund: 1,
  cash_adjustment: 1,
};

function requireValue(value: string | null, field: string): string {
  if (!value) throw new Error(`Posting needs ${field}`);
  return value;
}

/** Stock, debt and cash movements of a document. Batches are built separately, in date order. */
export function buildLedgerDrafts(document: PostingDocument, lines: PostingLine[]): LedgerDrafts {
  return {
    stock: stockDrafts(document, lines),
    debt: debtDrafts(document),
    cash: cashDrafts(document),
  };
}

function stockDrafts(document: PostingDocument, lines: PostingLine[]): StockMovementDraft[] {
  const move = (line: PostingLine, warehouseId: string, sign: 1 | -1): StockMovementDraft => ({
    documentLineId: line.id,
    productId: line.productId,
    warehouseId,
    quantity: toQuantity(toDecimal(line.quantity).times(sign)),
  });

  if (document.type === "transfer") {
    const from = requireValue(document.warehouseId, "warehouse");
    const to = requireValue(document.targetWarehouseId, "target warehouse");
    return lines.flatMap((line) => [move(line, from, -1), move(line, to, 1)]);
  }

  const sign = stockSign[document.type];
  if (!sign) return [];

  const warehouseId = requireValue(document.warehouseId, "warehouse");
  return lines.map((line) => move(line, warehouseId, sign));
}

function debtDrafts(document: PostingDocument): DebtMovementDraft[] {
  const rule = debtRule[document.type];
  const total = toDecimal(document.total);
  if (!rule || total.isZero()) return [];

  return [
    {
      counterpartyId: requireValue(document.counterpartyId, "counterparty"),
      debtDocumentId: rule.invoice === "self" ? document.id : document.baseDocumentId,
      amount: toMoney(total.times(rule.sign)),
    },
  ];
}

function cashDrafts(document: PostingDocument): CashMovementDraft[] {
  const sign = cashSign[document.type];
  const total = toDecimal(document.total);
  if (!sign || total.isZero()) return [];

  return [
    {
      cashAccountId: requireValue(document.cashAccountId, "cash account"),
      amount: toMoney(total.times(sign)),
    },
  ];
}
