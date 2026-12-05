import { and, asc, count, desc, eq, ilike, inArray, isNull, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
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
import type { TableState } from "@/lib/table-params";
import { decimalText, optionalText, requiredText } from "@/lib/validation";
import { type ListColumns, listOrder, listWhere } from "./list-query";
import { containing } from "./search";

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
  return savedId(tx.update(cashAccounts).set(values).where(eq(cashAccounts.id, cashAccountId)).returning(returning));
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
  return savedId(
    tx.update(priceCategories).set(values).where(eq(priceCategories.id, priceCategoryId)).returning(returning),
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
  customerPriceCategoryId: optionalId,
  supplierPriceCategoryId: optionalId,
  creditDays: z.number().int().min(0).nullish(),
  comment: optionalText,
  archived,
});

export function saveCounterparty(tx: Tx, input: z.input<typeof counterpartyInput>, counterpartyId?: string) {
  const values = withArchivedAt(counterpartyInput.parse(input));
  const returning = { id: counterparties.id };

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
  createdAt: Date;
  updatedAt: Date;
  /** Price on the date by price category id. */
  prices: Record<string, string>;
}

/** The database side of the product table columns. A price column means the price of its category on the date. */
const productColumns =
  (date: string): ListColumns =>
  (accessor) => {
    if (accessor === "name") return { kind: "text", value: products.name };
    if (accessor === "comment") return { kind: "text", value: products.comment };
    if (accessor === "createdAt") return { kind: "date", value: products.createdAt };
    if (accessor === "updatedAt") return { kind: "date", value: products.updatedAt };
    if (accessor === "unitId") return { kind: "select", value: products.unitId, sortBy: units.name };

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

export interface ProductListFilter {
  query: string | null;
  showArchived: boolean;
  page: number;
  pageSize: number;
  /** Prices are shown, sorted and filtered as of this date. */
  date: string;
  table: TableState;
}

/** One page of products with the price of every category on the date. Without a sort the last created go first. */
export async function listProducts(tx: Tx, filter: ProductListFilter): Promise<{ rows: ProductRow[]; total: number }> {
  const columns = productColumns(filter.date);
  const where = and(
    filter.showArchived ? undefined : isNull(products.archivedAt),
    filter.query ? ilike(products.name, containing(filter.query)) : undefined,
    listWhere(filter.table, columns),
  );
  const order = listOrder(filter.table, columns);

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
    .limit(filter.pageSize)
    .offset((filter.page - 1) * filter.pageSize);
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
    rows: rows.map(({ archivedAt, ...row }) => ({
      ...row,
      archived: archivedAt !== null,
      prices: prices.get(row.id) ?? {},
    })),
    total,
  };
}

const supplierPriceCategories = alias(priceCategories, "supplier_price_categories");

export async function listCounterparties(tx: Tx) {
  return tx
    .select({
      id: counterparties.id,
      name: counterparties.name,
      kind: counterparties.kind,
      isCustomer: counterparties.isCustomer,
      isSupplier: counterparties.isSupplier,
      phone: counterparties.phone,
      customerPriceCategoryName: priceCategories.name,
      supplierPriceCategoryName: supplierPriceCategories.name,
      creditDays: counterparties.creditDays,
      archivedAt: counterparties.archivedAt,
    })
    .from(counterparties)
    .leftJoin(priceCategories, eq(priceCategories.id, counterparties.customerPriceCategoryId))
    .leftJoin(supplierPriceCategories, eq(supplierPriceCategories.id, counterparties.supplierPriceCategoryId))
    .orderBy(asc(counterparties.name));
}

export type CounterpartyRow = Awaited<ReturnType<typeof listCounterparties>>[number];

/** The small catalogs, each sorted for display. */
export async function listLookups(tx: Tx) {
  return {
    warehouses: await tx
      .select({
        id: warehouses.id,
        name: warehouses.name,
        comment: warehouses.comment,
        archivedAt: warehouses.archivedAt,
      })
      .from(warehouses)
      .orderBy(asc(warehouses.name)),
    cashAccounts: await tx
      .select({
        id: cashAccounts.id,
        name: cashAccounts.name,
        currency: currencies.shortName,
        isCashless: cashAccounts.isCashless,
        archivedAt: cashAccounts.archivedAt,
      })
      .from(cashAccounts)
      .innerJoin(currencies, eq(currencies.id, cashAccounts.currencyId))
      .orderBy(asc(cashAccounts.name)),
    employees: await tx
      .select({ id: employees.id, name: employees.name, archivedAt: employees.archivedAt })
      .from(employees)
      .orderBy(asc(employees.name)),
    priceCategories: await listPriceCategories(tx, true),
    units: await listUnits(tx),
    currencies: await tx
      .select({ id: currencies.id, code: currencies.code, name: currencies.name, shortName: currencies.shortName })
      .from(currencies)
      .orderBy(asc(currencies.code)),
  };
}

export type Lookups = Awaited<ReturnType<typeof listLookups>>;

export function listUnits(tx: Tx) {
  return tx
    .select({ id: units.id, name: units.name, isDefault: units.isDefault })
    .from(units)
    .orderBy(asc(units.name));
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
