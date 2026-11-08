import { index, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { cashAccounts, counterparties, products, warehouses } from "./catalogs";
import {
  createdAtColumn,
  money,
  organizationIdColumn,
  organizationPolicy,
  organizationReference,
  quantity,
} from "./columns";
import { documentLines, documents } from "./documents";

/** Columns of every ledger row. Rows are written only by posting and never updated. */
const movementColumns = () => ({
  id: uuid().primaryKey().defaultRandom(),
  organizationId: organizationIdColumn(),
  documentId: uuid().notNull(),
  /** Copy of the document date, so balances on a date need no join. */
  date: timestamp({ withTimezone: true }).notNull(),
  createdAt: createdAtColumn(),
});

/** Goods on each warehouse: + arrives, − leaves. */
export const stockMovements = pgTable(
  "stock_movements",
  {
    ...movementColumns(),
    documentLineId: uuid().notNull(),
    productId: uuid().notNull(),
    warehouseId: uuid().notNull(),
    quantity: quantity().notNull(),
  },
  (t) => [
    organizationPolicy("stock_movements"),
    index("stock_movements_product_idx").on(t.organizationId, t.productId, t.date),
    index("stock_movements_document_idx").on(t.organizationId, t.documentId),
    organizationReference("stock_movements_document_fk", t.organizationId, t.documentId, documents),
    organizationReference("stock_movements_line_fk", t.organizationId, t.documentLineId, documentLines),
    organizationReference("stock_movements_product_fk", t.organizationId, t.productId, products),
    organizationReference("stock_movements_warehouse_fk", t.organizationId, t.warehouseId, warehouses),
  ],
);

/** Purchase batches: a batch is a purchase line, and its cost goes to sales by the cost method. */
export const batchMovements = pgTable(
  "batch_movements",
  {
    ...movementColumns(),
    documentLineId: uuid().notNull(),
    productId: uuid().notNull(),
    batchLineId: uuid().notNull(),
    quantity: quantity().notNull(),
    cost: money().notNull(),
    /** Sale amount for the taken part, so profit is revenue minus cost. */
    revenue: money().notNull().default("0"),
  },
  (t) => [
    organizationPolicy("batch_movements"),
    index("batch_movements_product_idx").on(t.organizationId, t.productId, t.date),
    index("batch_movements_batch_idx").on(t.organizationId, t.batchLineId),
    index("batch_movements_document_idx").on(t.organizationId, t.documentId),
    organizationReference("batch_movements_document_fk", t.organizationId, t.documentId, documents),
    organizationReference("batch_movements_line_fk", t.organizationId, t.documentLineId, documentLines),
    organizationReference("batch_movements_batch_fk", t.organizationId, t.batchLineId, documentLines),
    organizationReference("batch_movements_product_fk", t.organizationId, t.productId, products),
  ],
);

/** Debts in one signed ledger: + the counterparty owes us, − we owe the counterparty. */
export const debtMovements = pgTable(
  "debt_movements",
  {
    ...movementColumns(),
    counterpartyId: uuid().notNull(),
    /** The invoice whose unpaid part changed. */
    debtDocumentId: uuid(),
    amount: money().notNull(),
  },
  (t) => [
    organizationPolicy("debt_movements"),
    index("debt_movements_counterparty_idx").on(t.organizationId, t.counterpartyId, t.date),
    index("debt_movements_debt_document_idx").on(t.organizationId, t.debtDocumentId),
    index("debt_movements_document_idx").on(t.organizationId, t.documentId),
    organizationReference("debt_movements_document_fk", t.organizationId, t.documentId, documents),
    organizationReference("debt_movements_debt_document_fk", t.organizationId, t.debtDocumentId, documents),
    organizationReference("debt_movements_counterparty_fk", t.organizationId, t.counterpartyId, counterparties),
  ],
);

/** Money in each cash account: + comes in, − goes out. */
export const cashMovements = pgTable(
  "cash_movements",
  {
    ...movementColumns(),
    cashAccountId: uuid().notNull(),
    amount: money().notNull(),
  },
  (t) => [
    organizationPolicy("cash_movements"),
    index("cash_movements_account_idx").on(t.organizationId, t.cashAccountId, t.date),
    index("cash_movements_document_idx").on(t.organizationId, t.documentId),
    organizationReference("cash_movements_document_fk", t.organizationId, t.documentId, documents),
    organizationReference("cash_movements_cash_account_fk", t.organizationId, t.cashAccountId, cashAccounts),
  ],
);
