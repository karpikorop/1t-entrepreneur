import { and, type AnyColumn, asc, count, desc, eq, ilike, inArray, isNull, lte, or, type SQL, sql } from "drizzle-orm";
import { alias, type PgTable } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Tx } from "@/db";
import {
  cashAccounts,
  counterparties,
  counterpartyKind,
  currencies,
  employees,
  priceCategories,
  productPrices,
  products,
  units,
  warehouses,
} from "@/db/schema";
import { toPrice } from "@/lib/money";
import { priceCategoryOf } from "@/lib/product-list";
import type { RowsPage, RowsRequest } from "@/lib/table-query";
import { decimalText, optionalText, requiredText } from "@/lib/validation";
import { type ListColumn, type ListColumns, listOrder, listWhere } from "./list-query";
import { containing } from "./search";
import { getSettings } from "./settings";

const id = z.uuid();
const optionalId = z.uuid().nullish();

/** `true` archives the record, `false` brings it back, `undefined` keeps it as is. */
const archived = z.boolean().optional();

function withArchivedAt<T extends { archived?: boolean }>({ archived: isArchived, ...values }: T) {
  if (isArchived === undefined) return values;
  return { ...values, archivedAt: isArchived ? new Date() : null };
}

/** The id from an insert or update. An update that found nothing fails. */
async function savedId(query: Promise<{ id: string }[]>): Promise<string> {
  const [row] = await query;
  if (!row) throw new Error("Record not found");
  return row.id;
}

export const currencyInput = z.object({ code: requiredText, name: requiredText, shortName: requiredText });

/** Creates a currency, or changes the one with `currencyId`. The other catalogs below work the same way. */
export function saveCurrency(tx: Tx, input: z.input<typeof currencyInput>, currencyId?: string) {
  const values = currencyInput.parse(input);
  const returning = { id: currencies.id };

  if (!currencyId) return savedId(tx.insert(currencies).values(values).returning(returning));
  return savedId(tx.update(currencies).set(values).where(eq(currencies.id, currencyId)).returning(returning));
}

export const unitInput = z.object({ name: requiredText, isDefault: z.boolean().optional() });

/** A unit saved as the default takes this mark from the unit that had it. */
export async function saveUnit(tx: Tx, input: z.input<typeof unitInput>, unitId?: string) {
  const values = unitInput.parse(input);
  const returning = { id: units.id };

  if (values.isDefault) {
    await tx.update(units).set({ isDefault: false }).where(eq(units.isDefault, true));
  }

  if (!unitId) return savedId(tx.insert(units).values(values).returning(returning));
  return savedId(tx.update(units).set(values).where(eq(units.id, unitId)).returning(returning));
}

export const warehouseInput = z.object({ name: requiredText, comment: optionalText, archived });

export function saveWarehouse(tx: Tx, input: z.input<typeof warehouseInput>, warehouseId?: string) {
  const values = withArchivedAt(warehouseInput.parse(input));
  const returning = { id: warehouses.id };

  if (!warehouseId) return savedId(tx.insert(warehouses).values(values).returning(returning));
  return savedId(tx.update(warehouses).set(values).where(eq(warehouses.id, warehouseId)).returning(returning));
}

export const cashAccountInput = z.object({
  name: requiredText,
  currencyId: id,
  isCashless: z.boolean().default(false),
  archived,
});

export function saveCashAccount(tx: Tx, input: z.input<typeof cashAccountInput>, cashAccountId?: string) {
  const values = withArchivedAt(cashAccountInput.parse(input));
  const returning = { id: cashAccounts.id };

  if (!cashAccountId) return savedId(tx.insert(cashAccounts).values(values).returning(returning));

  /** The money in the cash desk is counted in its currency, so the currency never changes. */
  const changes = { ...values, currencyId: undefined };
  return savedId(tx.update(cashAccounts).set(changes).where(eq(cashAccounts.id, cashAccountId)).returning(returning));
}

export const employeeInput = z.object({ name: requiredText, archived });

export function saveEmployee(tx: Tx, input: z.input<typeof employeeInput>, employeeId?: string) {
  const values = withArchivedAt(employeeInput.parse(input));
  const returning = { id: employees.id };

  if (!employeeId) return savedId(tx.insert(employees).values(values).returning(returning));
  return savedId(tx.update(employees).set(values).where(eq(employees.id, employeeId)).returning(returning));
}

export const priceCategoryInput = z.object({
  name: requiredText,
  currencyId: id,
  sortOrder: z.number().int().default(0),
  archived,
});

export function savePriceCategory(tx: Tx, input: z.input<typeof priceCategoryInput>, priceCategoryId?: string) {
  const values = withArchivedAt(priceCategoryInput.parse(input));
  const returning = { id: priceCategories.id };

  if (!priceCategoryId) return savedId(tx.insert(priceCategories).values(values).returning(returning));

  /** The prices of the category are written in its currency, so the currency never changes. */
  const changes = { ...values, currencyId: undefined };
  return savedId(
    tx.update(priceCategories).set(changes).where(eq(priceCategories.id, priceCategoryId)).returning(returning),
  );
}

export const productInput = z.object({
  name: requiredText,
  fullName: optionalText,
  unitId: id,
  comment: optionalText,
  archived,
});

export function saveProduct(tx: Tx, input: z.input<typeof productInput>, productId?: string) {
  const values = withArchivedAt(productInput.parse(input));
  const returning = { id: products.id };

  if (!productId) return savedId(tx.insert(products).values(values).returning(returning));
  return savedId(tx.update(products).set(values).where(eq(products.id, productId)).returning(returning));
}

/** Changes only the given fields of a product. */
export function updateProduct(tx: Tx, productId: string, input: Partial<z.input<typeof productInput>>) {
  const values = withArchivedAt(productInput.partial().parse(input));

  return savedId(tx.update(products).set(values).where(eq(products.id, productId)).returning({ id: products.id }));
}

export const productPriceInput = z.object({
  productId: id,
  priceCategoryId: id,
  validFrom: z.iso.date(),
  price: decimalText,
});

/**
 * Sets the price from a date on. A second change on the same date replaces the first.
 * The product counts as changed too.
 */
export async function setProductPrice(tx: Tx, input: z.input<typeof productPriceInput>): Promise<void> {
  const values = productPriceInput.parse(input);
  const price = toPrice(values.price);

  await tx
    .insert(productPrices)
    .values({ ...values, price })
    .onConflictDoUpdate({
      target: [
        productPrices.organizationId,
        productPrices.productId,
        productPrices.priceCategoryId,
        productPrices.validFrom,
      ],
      set: { price },
    });

  await tx.update(products).set({ updatedAt: new Date() }).where(eq(products.id, values.productId));
}

/** Prices of one category on a date, by product: the latest change on or before that date. */
export async function pricesOnDate(
  tx: Tx,
  filter: { priceCategoryId: string; date: string; productIds?: string[] },
): Promise<Map<string, string>> {
  const rows = await tx
    .selectDistinctOn([productPrices.productId], { productId: productPrices.productId, price: productPrices.price })
    .from(productPrices)
    .where(
      and(
        eq(productPrices.priceCategoryId, filter.priceCategoryId),
        lte(productPrices.validFrom, filter.date),
        filter.productIds ? inArray(productPrices.productId, filter.productIds) : undefined,
      ),
    )
    .orderBy(productPrices.productId, desc(productPrices.validFrom));

  return new Map(rows.map((row) => [row.productId, row.price]));
}

export const counterpartyInput = z.object({
  name: requiredText,
  fullName: optionalText,
  isCustomer: z.boolean().default(true),
  isSupplier: z.boolean().default(true),
  kind: z.enum(counterpartyKind.enumValues).default("organization"),
  phone: optionalText,
  address: optionalText,
  edrpou: optionalText,
  ipn: optionalText,
  bankDetails: optionalText,
  customerPriceCategoryId: optionalId,
  supplierPriceCategoryId: optionalId,
  creditDays: z.number().int().min(0).nullish(),
  comment: optionalText,
  archived,
});

/**
 * A counterparty takes only a price category that documents can use: not archived and in the base currency.
 * A category that the counterparty already has stays allowed.
 */
async function checkPriceCategories(
  tx: Tx,
  values: { customerPriceCategoryId?: string | null; supplierPriceCategoryId?: string | null },
  counterpartyId?: string,
): Promise<void> {
  const [current] = counterpartyId
    ? await tx
        .select({
          customerPriceCategoryId: counterparties.customerPriceCategoryId,
          supplierPriceCategoryId: counterparties.supplierPriceCategoryId,
        })
        .from(counterparties)
        .where(eq(counterparties.id, counterpartyId))
    : [];

  const fields = ["customerPriceCategoryId", "supplierPriceCategoryId"] as const;
  const chosen = new Set<string>();
  for (const field of fields) {
    const id = values[field];
    if (id && id !== current?.[field]) chosen.add(id);
  }
  if (chosen.size === 0) return;

  const settings = await getSettings(tx);
  const usable = await tx
    .select({ id: priceCategories.id })
    .from(priceCategories)
    .where(
      and(
        inArray(priceCategories.id, [...chosen]),
        isNull(priceCategories.archivedAt),
        settings ? eq(priceCategories.currencyId, settings.baseCurrencyId) : undefined,
      ),
    );

  if (usable.length < chosen.size) throw new Error("The price category is archived or in another currency");
}

export async function saveCounterparty(tx: Tx, input: z.input<typeof counterpartyInput>, counterpartyId?: string) {
  const values = withArchivedAt(counterpartyInput.parse(input));
  const returning = { id: counterparties.id };

  await checkPriceCategories(tx, values, counterpartyId);

  if (!counterpartyId) return savedId(tx.insert(counterparties).values(values).returning(returning));
  return savedId(
    tx.update(counterparties).set(values).where(eq(counterparties.id, counterpartyId)).returning(returning),
  );
}

export interface ProductRow {
  id: string;
  name: string;
  fullName: string | null;
  unitId: string;
  unitName: string;
  comment: string | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  /** Price on the date by price category id. */
  prices: Record<string, string>;
}

const archivedColumn = (archivedAt: AnyColumn): ListColumn => ({
  kind: "boolean",
  value: sql`(${archivedAt} is not null)`,
});

/** The database side of the product table columns. A price column means the price of its category on the date. */
const productColumns =
  (date: string): ListColumns =>
  (accessor) => {
    if (accessor === "name") return { kind: "text", value: products.name };
    if (accessor === "comment") return { kind: "text", value: products.comment };
    if (accessor === "createdAt") return { kind: "date", value: products.createdAt };
    if (accessor === "updatedAt") return { kind: "date", value: products.updatedAt };
    if (accessor === "unitId") return { kind: "select", value: products.unitId, sortBy: units.name };
    if (accessor === "archived") return archivedColumn(products.archivedAt);

    const priceCategoryId = priceCategoryOf(accessor);
    if (!id.safeParse(priceCategoryId).success) return undefined;

    return {
      kind: "number",
      value: sql`(
        select ${productPrices.price} from ${productPrices}
        where ${productPrices.productId} = ${products.id}
          and ${productPrices.priceCategoryId} = ${priceCategoryId}
          and ${productPrices.validFrom} <= ${date}
        order by ${productPrices.validFrom} desc
        limit 1
      )`,
    };
  };

/** What a catalog table shows: the choices above it, and the rows that it needs. */
export interface CatalogListFilter {
  query: string | null;
  showArchived: boolean;
  request: RowsRequest;
}

export interface ProductListFilter extends CatalogListFilter {
  /** Prices are shown, sorted and filtered as of this date. */
  date: string;
}

/** Products with the price of every category on the date. Without a sort the last created go first. */
export async function listProducts(tx: Tx, filter: ProductListFilter): Promise<RowsPage<ProductRow>> {
  const { startRow, endRow } = filter.request;
  const columns = productColumns(filter.date);
  const where = and(
    filter.showArchived ? undefined : isNull(products.archivedAt),
    filter.query ? ilike(products.name, containing(filter.query)) : undefined,
    listWhere(filter.request, columns),
  );
  const order = listOrder(filter.request, columns);

  const rows = await tx
    .select({
      id: products.id,
      name: products.name,
      fullName: products.fullName,
      unitId: products.unitId,
      unitName: units.name,
      comment: products.comment,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
      archivedAt: products.archivedAt,
    })
    .from(products)
    .innerJoin(units, eq(units.id, products.unitId))
    .where(where)
    .orderBy(...(order.length > 0 ? order : [desc(products.createdAt)]), asc(products.name), asc(products.id))
    .limit(endRow - startRow)
    .offset(startRow);
  const [{ total }] = await tx.select({ total: count() }).from(products).where(where);

  const prices = new Map<string, Record<string, string>>();
  if (rows.length > 0) {
    const priceRows = await tx
      .selectDistinctOn([productPrices.productId, productPrices.priceCategoryId], {
        productId: productPrices.productId,
        priceCategoryId: productPrices.priceCategoryId,
        price: productPrices.price,
      })
      .from(productPrices)
      .where(
        and(
          inArray(
            productPrices.productId,
            rows.map((row) => row.id),
          ),
          lte(productPrices.validFrom, filter.date),
        ),
      )
      .orderBy(productPrices.productId, productPrices.priceCategoryId, desc(productPrices.validFrom));

    for (const row of priceRows) {
      prices.set(row.productId, { ...prices.get(row.productId), [row.priceCategoryId]: row.price });
    }
  }

  return {
    rows: rows.map(({ archivedAt, createdAt, updatedAt, ...row }) => ({
      ...row,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
      archived: archivedAt !== null,
      prices: prices.get(row.id) ?? {},
    })),
    total,
  };
}

const supplierPriceCategories = alias(priceCategories, "supplier_price_categories");

export type CatalogKey =
  "counterparties" | "warehouses" | "cashAccounts" | "employees" | "priceCategories" | "units" | "currencies";

/** A catalog row for the table. Every field is text, and a field without a value is empty text. */
export interface CatalogRecord {
  id: string;
  archived: boolean;
  values: Record<string, string>;
}

interface CatalogPage {
  where: SQL | undefined;
  order: SQL[];
  limit: number;
  offset: number;
}

interface CatalogSource {
  table: PgTable & { id: AnyColumn };
  /** The database side of the table columns, by accessor. */
  columns: Record<string, ListColumn>;
  /** The search looks in these columns. Without a sort the rows go in the order of the first one. */
  search: AnyColumn[];
  archivedAt?: AnyColumn;
  rows: (tx: Tx, page: CatalogPage) => Promise<Record<string, unknown>[]>;
}

/** The role of a counterparty as one value, so one table column can show, sort and filter it. */
const counterpartyRole = sql<string | null>`case
  when ${counterparties.isCustomer} and ${counterparties.isSupplier} then 'both'
  when ${counterparties.isCustomer} then 'customer'
  when ${counterparties.isSupplier} then 'supplier'
end`;

const textColumn = (value: AnyColumn): ListColumn => ({ kind: "text", value });

const catalogSources: Record<CatalogKey, CatalogSource> = {
  counterparties: {
    table: counterparties,
    search: [counterparties.name, counterparties.phone],
    archivedAt: counterparties.archivedAt,
    columns: {
      name: textColumn(counterparties.name),
      fullName: textColumn(counterparties.fullName),
      kind: { kind: "select", value: counterparties.kind, options: counterpartyKind.enumValues },
      role: { kind: "select", value: counterpartyRole, options: ["customer", "supplier", "both"] },
      phone: textColumn(counterparties.phone),
      address: textColumn(counterparties.address),
      edrpou: textColumn(counterparties.edrpou),
      ipn: textColumn(counterparties.ipn),
      bankDetails: textColumn(counterparties.bankDetails),
      customerPriceCategoryId: {
        kind: "select",
        value: counterparties.customerPriceCategoryId,
        sortBy: priceCategories.name,
      },
      supplierPriceCategoryId: {
        kind: "select",
        value: counterparties.supplierPriceCategoryId,
        sortBy: supplierPriceCategories.name,
      },
      creditDays: { kind: "number", value: counterparties.creditDays },
      comment: textColumn(counterparties.comment),
    },
    rows: (tx, page) =>
      tx
        .select({
          id: counterparties.id,
          name: counterparties.name,
          fullName: counterparties.fullName,
          kind: counterparties.kind,
          role: counterpartyRole,
          isCustomer: counterparties.isCustomer,
          isSupplier: counterparties.isSupplier,
          phone: counterparties.phone,
          address: counterparties.address,
          edrpou: counterparties.edrpou,
          ipn: counterparties.ipn,
          bankDetails: counterparties.bankDetails,
          customerPriceCategoryId: counterparties.customerPriceCategoryId,
          supplierPriceCategoryId: counterparties.supplierPriceCategoryId,
          creditDays: counterparties.creditDays,
          comment: counterparties.comment,
          archivedAt: counterparties.archivedAt,
        })
        .from(counterparties)
        .leftJoin(priceCategories, eq(priceCategories.id, counterparties.customerPriceCategoryId))
        .leftJoin(supplierPriceCategories, eq(supplierPriceCategories.id, counterparties.supplierPriceCategoryId))
        .where(page.where)
        .orderBy(...page.order)
        .limit(page.limit)
        .offset(page.offset),
  },

  warehouses: {
    table: warehouses,
    search: [warehouses.name],
    archivedAt: warehouses.archivedAt,
    columns: { name: textColumn(warehouses.name), comment: textColumn(warehouses.comment) },
    rows: (tx, page) =>
      tx
        .select({
          id: warehouses.id,
          name: warehouses.name,
          comment: warehouses.comment,
          archivedAt: warehouses.archivedAt,
        })
        .from(warehouses)
        .where(page.where)
        .orderBy(...page.order)
        .limit(page.limit)
        .offset(page.offset),
  },

  cashAccounts: {
    table: cashAccounts,
    search: [cashAccounts.name],
    archivedAt: cashAccounts.archivedAt,
    columns: {
      name: textColumn(cashAccounts.name),
      currencyId: { kind: "select", value: cashAccounts.currencyId, sortBy: currencies.shortName },
      isCashless: { kind: "boolean", value: cashAccounts.isCashless },
    },
    rows: (tx, page) =>
      tx
        .select({
          id: cashAccounts.id,
          name: cashAccounts.name,
          currencyId: cashAccounts.currencyId,
          isCashless: cashAccounts.isCashless,
          archivedAt: cashAccounts.archivedAt,
        })
        .from(cashAccounts)
        .innerJoin(currencies, eq(currencies.id, cashAccounts.currencyId))
        .where(page.where)
        .orderBy(...page.order)
        .limit(page.limit)
        .offset(page.offset),
  },

  employees: {
    table: employees,
    search: [employees.name],
    archivedAt: employees.archivedAt,
    columns: { name: textColumn(employees.name) },
    rows: (tx, page) =>
      tx
        .select({ id: employees.id, name: employees.name, archivedAt: employees.archivedAt })
        .from(employees)
        .where(page.where)
        .orderBy(...page.order)
        .limit(page.limit)
        .offset(page.offset),
  },

  priceCategories: {
    table: priceCategories,
    search: [priceCategories.name],
    archivedAt: priceCategories.archivedAt,
    columns: {
      name: textColumn(priceCategories.name),
      currencyId: { kind: "select", value: priceCategories.currencyId, sortBy: currencies.shortName },
      sortOrder: { kind: "number", value: priceCategories.sortOrder },
    },
    rows: (tx, page) =>
      tx
        .select({
          id: priceCategories.id,
          name: priceCategories.name,
          currencyId: priceCategories.currencyId,
          sortOrder: priceCategories.sortOrder,
          archivedAt: priceCategories.archivedAt,
        })
        .from(priceCategories)
        .innerJoin(currencies, eq(currencies.id, priceCategories.currencyId))
        .where(page.where)
        .orderBy(...page.order)
        .limit(page.limit)
        .offset(page.offset),
  },

  units: {
    table: units,
    search: [units.name],
    columns: { name: textColumn(units.name), isDefault: { kind: "boolean", value: units.isDefault } },
    rows: (tx, page) =>
      tx
        .select({ id: units.id, name: units.name, isDefault: units.isDefault })
        .from(units)
        .where(page.where)
        .orderBy(...page.order)
        .limit(page.limit)
        .offset(page.offset),
  },

  currencies: {
    table: currencies,
    search: [currencies.name, currencies.code],
    columns: {
      name: textColumn(currencies.name),
      code: textColumn(currencies.code),
      shortName: textColumn(currencies.shortName),
    },
    rows: (tx, page) =>
      tx
        .select({ id: currencies.id, name: currencies.name, code: currencies.code, shortName: currencies.shortName })
        .from(currencies)
        .where(page.where)
        .orderBy(...page.order)
        .limit(page.limit)
        .offset(page.offset),
  },
};

function toRecord({ id, archivedAt, ...fields }: Record<string, unknown>): CatalogRecord {
  return {
    id: String(id),
    archived: archivedAt != null,
    values: Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value == null ? "" : String(value)])),
  };
}

export const isCatalogKey = (value: string): value is CatalogKey => Object.hasOwn(catalogSources, value);

/** The rows of a catalog, searched, filtered and sorted as the table asks. */
export async function listCatalog(
  tx: Tx,
  catalog: CatalogKey,
  { query, showArchived, request }: CatalogListFilter,
): Promise<RowsPage<CatalogRecord>> {
  const source = catalogSources[catalog];
  const columns: ListColumns = (accessor) => {
    if (accessor === "archived" && source.archivedAt) {
      return archivedColumn(source.archivedAt);
    }
    return Object.hasOwn(source.columns, accessor) ? source.columns[accessor] : undefined;
  };

  const where = and(
    source.archivedAt && !showArchived ? isNull(source.archivedAt) : undefined,
    query ? or(...source.search.map((column) => ilike(column, containing(query)))) : undefined,
    listWhere(request, columns),
  );

  const rows = await source.rows(tx, {
    where,
    order: [...listOrder(request, columns), asc(source.search[0]), asc(source.table.id)],
    limit: request.endRow - request.startRow,
    offset: request.startRow,
  });
  const [{ total }] = await tx.select({ total: count() }).from(source.table).where(where);

  return { rows: rows.map(toRecord), total };
}

/** Moves a record to the archive or back. Fails for a catalog without an archive. */
export async function setCatalogArchived(
  tx: Tx,
  catalog: CatalogKey,
  recordId: string,
  isArchived: boolean,
): Promise<void> {
  const { table, archivedAt } = catalogSources[catalog];
  if (!archivedAt) {
    throw new Error(`Catalog "${catalog}" has no archive`);
  }

  const rows = await tx.execute(
    sql`update ${table} set archived_at = ${isArchived ? sql`now()` : null}, updated_at = now()
        where ${table.id} = ${recordId} returning id`,
  );

  if (rows.length === 0) {
    throw new Error("Record not found");
  }
}

/** Deletes a unit or a currency. The database refuses when another record uses it. */
export async function deleteCatalogRecord(tx: Tx, catalog: "units" | "currencies", recordId: string): Promise<void> {
  if (catalog === "units") {
    await tx.delete(units).where(eq(units.id, recordId));
  } else {
    await tx.delete(currencies).where(eq(currencies.id, recordId));
  }
}

export function listCurrencies(tx: Tx) {
  return tx
    .select({ id: currencies.id, shortName: currencies.shortName })
    .from(currencies)
    .orderBy(asc(currencies.code));
}

export function listUnits(tx: Tx) {
  return tx.select({ id: units.id, name: units.name, isDefault: units.isDefault }).from(units).orderBy(asc(units.name));
}

/** Price categories in their display order. */
export function listPriceCategories(tx: Tx, withArchived = false) {
  return tx
    .select({
      id: priceCategories.id,
      name: priceCategories.name,
      currencyId: priceCategories.currencyId,
      currency: currencies.shortName,
      sortOrder: priceCategories.sortOrder,
      archivedAt: priceCategories.archivedAt,
    })
    .from(priceCategories)
    .innerJoin(currencies, eq(currencies.id, priceCategories.currencyId))
    .where(withArchived ? undefined : isNull(priceCategories.archivedAt))
    .orderBy(asc(priceCategories.sortOrder), asc(priceCategories.name));
}
