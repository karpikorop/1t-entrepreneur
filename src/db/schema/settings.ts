import { boolean, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { cashAccounts, counterparties, currencies, employees, priceCategories, warehouses } from "./catalogs";
import { createdAtColumn, organizationIdColumn, organizationPolicy, organizationReference } from "./columns";

export const costMethod = pgEnum("cost_method", ["fifo"]);

/** One row per organization: print header data and defaults for new documents. */
export const organizationSettings = pgTable(
  "organization_settings",
  {
    organizationId: organizationIdColumn().primaryKey(),
    legalName: text(),
    edrpou: text(),
    ipn: text(),
    address: text(),
    phone: text(),
    bankDetails: text(),
    baseCurrencyId: uuid().notNull(),
    costMethod: costMethod().notNull().default("fifo"),
    defaultCustomerId: uuid(),
    defaultWarehouseId: uuid(),
    defaultCashAccountId: uuid(),
    defaultSalePriceCategoryId: uuid(),
    defaultReleasedById: uuid(),
    timeZone: text().notNull(),
    allowNegativeCashAccounts: boolean().notNull().default(false),
    createdAt: createdAtColumn(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    organizationPolicy("organization_settings"),
    organizationReference("organization_settings_currency_fk", t.organizationId, t.baseCurrencyId, currencies),
    organizationReference("organization_settings_customer_fk", t.organizationId, t.defaultCustomerId, counterparties),
    organizationReference("organization_settings_warehouse_fk", t.organizationId, t.defaultWarehouseId, warehouses),
    organizationReference(
      "organization_settings_cash_account_fk",
      t.organizationId,
      t.defaultCashAccountId,
      cashAccounts,
    ),
    organizationReference(
      "organization_settings_price_category_fk",
      t.organizationId,
      t.defaultSalePriceCategoryId,
      priceCategories,
    ),
    organizationReference("organization_settings_released_by_fk", t.organizationId, t.defaultReleasedById, employees),
  ],
);
