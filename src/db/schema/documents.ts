import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { cashAccounts, counterparties, employees, priceCategories, products, warehouses } from "./catalogs";
import {
  baseColumns,
  money,
  organizationKey,
  organizationPolicy,
  organizationReference,
  price,
  quantity,
} from "./columns";

export const documentTypes = [
  "sale",
  "purchase",
  "customer_return",
  "supplier_return",
  "customer_payment",
  "supplier_payment",
  "customer_refund",
  "supplier_refund",
  "transfer",
  "cash_adjustment",
  "write_off",
  "surplus",
  "opening_stock",
  "opening_debt",
] as const;
export type DocumentType = (typeof documentTypes)[number];

export const documentType = pgEnum("document_type", documentTypes);
export const documentStatus = pgEnum("document_status", ["draft", "posted", "deleted"]);
export type DocumentStatus = (typeof documentStatus.enumValues)[number];

/** Builds `type IN (...)` for a CHECK constraint. The text cast lets a migration add a type and use it at once. */
const typeIn = (types: DocumentType[]) => sql.raw(`type::text IN (${types.map((type) => `'${type}'`).join(", ")})`);

export const documents = pgTable(
  "documents",
  {
    ...baseColumns(),
    type: documentType().notNull(),
    /** Text, so numbers from 1C keep their prefix and leading zeros. */
    number: text().notNull(),
    /** Empty only in a draft, for example a reserve that waits for its sale. */
    date: timestamp({ withTimezone: true }),
    /** Orders documents with the same date: the one created earlier goes first. */
    seq: bigint({ mode: "number" }).notNull().generatedByDefaultAsIdentity(),
    status: documentStatus().notNull().default("draft"),
    counterpartyId: uuid(),
    warehouseId: uuid(),
    targetWarehouseId: uuid(),
    cashAccountId: uuid(),
    priceCategoryId: uuid(),
    baseDocumentId: uuid(),
    externalNumber: text(),
    paymentDueDate: date(),
    releasedById: uuid(),
    total: money().notNull().default("0"),
    comment: text(),
    postedAt: timestamp({ withTimezone: true }),
    createdById: text().references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [
    organizationKey("documents", t),
    organizationPolicy("documents"),
    uniqueIndex("documents_number_unique").on(t.organizationId, t.type, t.number),
    index("documents_date_idx").on(t.organizationId, t.date, t.seq),
    index("documents_counterparty_idx").on(t.organizationId, t.counterpartyId, t.date),
    index("documents_base_idx").on(t.organizationId, t.baseDocumentId),
    organizationReference("documents_counterparty_fk", t.organizationId, t.counterpartyId, counterparties),
    organizationReference("documents_warehouse_fk", t.organizationId, t.warehouseId, warehouses),
    organizationReference("documents_target_warehouse_fk", t.organizationId, t.targetWarehouseId, warehouses),
    organizationReference("documents_cash_account_fk", t.organizationId, t.cashAccountId, cashAccounts),
    organizationReference("documents_price_category_fk", t.organizationId, t.priceCategoryId, priceCategories),
    organizationReference("documents_base_document_fk", t.organizationId, t.baseDocumentId, t),
    organizationReference("documents_released_by_fk", t.organizationId, t.releasedById, employees),
    check(
      "documents_counterparty_check",
      sql`(${t.counterpartyId} IS NOT NULL) = ${typeIn([
        "sale",
        "purchase",
        "customer_return",
        "supplier_return",
        "customer_payment",
        "supplier_payment",
        "customer_refund",
        "supplier_refund",
        "opening_debt",
      ])}`,
    ),
    check(
      "documents_warehouse_check",
      sql`(${t.warehouseId} IS NOT NULL) = ${typeIn([
        "sale",
        "purchase",
        "customer_return",
        "supplier_return",
        "transfer",
        "write_off",
        "surplus",
        "opening_stock",
      ])}`,
    ),
    check(
      "documents_target_warehouse_check",
      sql`(${t.targetWarehouseId} IS NOT NULL) = (type = 'transfer') AND (${t.targetWarehouseId} IS NULL OR ${t.targetWarehouseId} <> ${t.warehouseId})`,
    ),
    check(
      "documents_cash_account_check",
      sql`(${t.cashAccountId} IS NOT NULL) = ${typeIn([
        "customer_payment",
        "supplier_payment",
        "customer_refund",
        "supplier_refund",
        "cash_adjustment",
      ])}`,
    ),
    check(
      "documents_base_document_check",
      sql`${t.baseDocumentId} IS NOT NULL OR NOT ${typeIn(["customer_return", "supplier_return"])}`,
    ),
    check("documents_date_check", sql`${t.status} <> 'posted' OR ${t.date} IS NOT NULL`),
    check(
      "documents_total_check",
      sql`CASE WHEN ${typeIn(["customer_payment", "supplier_payment", "customer_refund", "supplier_refund"])} THEN ${t.total} > 0
        WHEN ${typeIn(["cash_adjustment", "opening_debt"])} THEN ${t.total} <> 0
        ELSE ${t.total} >= 0 END`,
    ),
  ],
);

export const documentLines = pgTable(
  "document_lines",
  {
    ...baseColumns(),
    documentId: uuid().notNull(),
    lineNo: integer().notNull(),
    productId: uuid().notNull(),
    quantity: quantity().notNull(),
    price: price().notNull(),
    amount: money().notNull(),
    /** Cost of one unit, only for documents that add goods with a cost entered by hand. */
    unitCost: price(),
  },
  (t) => [
    organizationKey("document_lines", t),
    organizationPolicy("document_lines"),
    uniqueIndex("document_lines_line_no_unique").on(t.documentId, t.lineNo),
    index("document_lines_product_idx").on(t.organizationId, t.productId),
    organizationReference("document_lines_document_fk", t.organizationId, t.documentId, documents).onDelete("cascade"),
    organizationReference("document_lines_product_fk", t.organizationId, t.productId, products),
    check("document_lines_quantity_check", sql`${t.quantity} > 0`),
    check("document_lines_amount_check", sql`${t.price} >= 0 AND ${t.amount} >= 0`),
    check("document_lines_unit_cost_check", sql`${t.unitCost} IS NULL OR ${t.unitCost} >= 0`),
  ],
);
