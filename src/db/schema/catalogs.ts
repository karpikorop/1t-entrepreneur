import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, pgEnum, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import {
  archivedAtColumn,
  baseColumns,
  organizationKey,
  organizationPolicy,
  organizationReference,
  price,
  ukrainianText,
} from "./columns";

export const counterpartyKind = pgEnum("counterparty_kind", ["organization", "person"]);

export const currencies = pgTable(
  "currencies",
  {
    ...baseColumns(),
    code: text().notNull(),
    name: ukrainianText().notNull(),
    shortName: ukrainianText().notNull(),
  },
  (t) => [
    organizationKey("currencies", t),
    organizationPolicy("currencies"),
    uniqueIndex("currencies_code_unique").on(t.organizationId, t.code),
  ],
);

export const units = pgTable(
  "units",
  {
    ...baseColumns(),
    name: ukrainianText().notNull(),
    /** The unit that a new product gets. Only one unit of an organization can have it. */
    isDefault: boolean().notNull().default(false),
  },
  (t) => [
    organizationKey("units", t),
    organizationPolicy("units"),
    uniqueIndex("units_name_unique").on(t.organizationId, t.name),
    uniqueIndex("units_default_unique")
      .on(t.organizationId)
      .where(sql`${t.isDefault}`),
  ],
);

export const warehouses = pgTable(
  "warehouses",
  {
    ...baseColumns(),
    name: ukrainianText().notNull(),
    comment: ukrainianText(),
    archivedAt: archivedAtColumn(),
  },
  (t) => [
    organizationKey("warehouses", t),
    organizationPolicy("warehouses"),
    uniqueIndex("warehouses_name_unique").on(t.organizationId, t.name),
  ],
);

export const cashAccounts = pgTable(
  "cash_accounts",
  {
    ...baseColumns(),
    name: ukrainianText().notNull(),
    currencyId: uuid().notNull(),
    isCashless: boolean().notNull().default(false),
    archivedAt: archivedAtColumn(),
  },
  (t) => [
    organizationKey("cash_accounts", t),
    organizationPolicy("cash_accounts"),
    uniqueIndex("cash_accounts_name_unique").on(t.organizationId, t.name),
    organizationReference("cash_accounts_currency_fk", t.organizationId, t.currencyId, currencies),
  ],
);

export const employees = pgTable(
  "employees",
  {
    ...baseColumns(),
    name: ukrainianText().notNull(),
    archivedAt: archivedAtColumn(),
  },
  (t) => [organizationKey("employees", t), organizationPolicy("employees")],
);

export const priceCategories = pgTable(
  "price_categories",
  {
    ...baseColumns(),
    name: ukrainianText().notNull(),
    currencyId: uuid().notNull(),
    sortOrder: integer().notNull().default(0),
    archivedAt: archivedAtColumn(),
  },
  (t) => [
    organizationKey("price_categories", t),
    organizationPolicy("price_categories"),
    uniqueIndex("price_categories_name_unique").on(t.organizationId, t.name),
    organizationReference("price_categories_currency_fk", t.organizationId, t.currencyId, currencies),
  ],
);

export const products = pgTable(
  "products",
  {
    ...baseColumns(),
    name: ukrainianText().notNull(),
    fullName: ukrainianText(),
    unitId: uuid().notNull(),
    comment: ukrainianText(),
    archivedAt: archivedAtColumn(),
  },
  (t) => [
    organizationKey("products", t),
    organizationPolicy("products"),
    index("products_name_idx").on(t.organizationId, t.name),
    organizationReference("products_unit_fk", t.organizationId, t.unitId, units),
  ],
);

/** One row per price change. The price on a date is the latest row with `valid_from` on or before it. */
export const productPrices = pgTable(
  "product_prices",
  {
    ...baseColumns(),
    productId: uuid().notNull(),
    priceCategoryId: uuid().notNull(),
    validFrom: date().notNull(),
    price: price().notNull(),
  },
  (t) => [
    organizationKey("product_prices", t),
    organizationPolicy("product_prices"),
    uniqueIndex("product_prices_unique").on(t.organizationId, t.productId, t.priceCategoryId, t.validFrom),
    organizationReference("product_prices_product_fk", t.organizationId, t.productId, products),
    organizationReference("product_prices_category_fk", t.organizationId, t.priceCategoryId, priceCategories),
    check("product_prices_price_check", sql`${t.price} >= 0`),
  ],
);

export const counterparties = pgTable(
  "counterparties",
  {
    ...baseColumns(),
    name: ukrainianText().notNull(),
    fullName: ukrainianText(),
    isCustomer: boolean().notNull().default(true),
    isSupplier: boolean().notNull().default(true),
    kind: counterpartyKind().notNull().default("organization"),
    phone: text(),
    address: text(),
    edrpou: text(),
    ipn: text(),
    bankDetails: text(),
    customerPriceCategoryId: uuid(),
    supplierPriceCategoryId: uuid(),
    /** Days of credit for a sale; empty means no payment due date. */
    creditDays: integer(),
    comment: ukrainianText(),
    archivedAt: archivedAtColumn(),
  },
  (t) => [
    organizationKey("counterparties", t),
    organizationPolicy("counterparties"),
    index("counterparties_name_idx").on(t.organizationId, t.name),
    organizationReference(
      "counterparties_customer_price_category_fk",
      t.organizationId,
      t.customerPriceCategoryId,
      priceCategories,
    ),
    organizationReference(
      "counterparties_supplier_price_category_fk",
      t.organizationId,
      t.supplierPriceCategoryId,
      priceCategories,
    ),
    check("counterparties_credit_days_check", sql`${t.creditDays} IS NULL OR ${t.creditDays} >= 0`),
  ],
);
