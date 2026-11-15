import { randomUUID } from "node:crypto";
import { and, asc, eq, ilike, inArray, isNull } from "drizzle-orm";
import type { Tx } from "@/db";
import {
  cashAccounts,
  counterparties,
  documentLines,
  documents,
  employees,
  priceCategories,
  products,
  units,
  warehouses,
  type DocumentStatus,
  type DocumentType,
} from "@/db/schema";
import { addDays, localDate, toLocalDateTime } from "@/lib/dates";
import {
  type DocumentFormValues,
  type FormDocumentType,
  type FormLine,
  formConfig,
  isFormDocumentType,
} from "@/lib/document-form";
import { toDecimal } from "@/lib/money";
import { freeStock } from "./balances";
import { pricesOnDate } from "./catalogs";
import { type DocumentInput, prepareBasedOn } from "./documents";
import { containing } from "./search";
import { getSettings } from "./settings";

export interface FormOption {
  id: string;
  name: string;
  /** Offered only when the document already uses it. */
  hidden: boolean;
}

export interface CounterpartyFormOption extends FormOption {
  isCustomer: boolean;
  isSupplier: boolean;
  customerPriceCategoryId: string | null;
  supplierPriceCategoryId: string | null;
  creditDays: number | null;
}

export interface DocumentFormOptions {
  counterparties: CounterpartyFormOption[];
  warehouses: FormOption[];
  cashAccounts: FormOption[];
  priceCategories: FormOption[];
  employees: FormOption[];
}

export interface BaseDocument {
  id: string;
  type: DocumentType;
  number: string;
}

/**
 * The choices of every select in the document form. Archived records are hidden.
 * So are price categories in another currency, because document amounts are in the base currency.
 */
export async function documentFormOptions(tx: Tx): Promise<DocumentFormOptions> {
  const named = <T extends { archivedAt: Date | null }>(rows: T[]) =>
    rows.map(({ archivedAt, ...row }) => ({ ...row, hidden: archivedAt !== null }));

  const settings = await getSettings(tx);
  const categories = await tx
    .select({
      id: priceCategories.id,
      name: priceCategories.name,
      currencyId: priceCategories.currencyId,
      archivedAt: priceCategories.archivedAt,
    })
    .from(priceCategories)
    .orderBy(asc(priceCategories.sortOrder), asc(priceCategories.name));

  return {
    counterparties: named(
      await tx
        .select({
          id: counterparties.id,
          name: counterparties.name,
          isCustomer: counterparties.isCustomer,
          isSupplier: counterparties.isSupplier,
          customerPriceCategoryId: counterparties.customerPriceCategoryId,
          supplierPriceCategoryId: counterparties.supplierPriceCategoryId,
          creditDays: counterparties.creditDays,
          archivedAt: counterparties.archivedAt,
        })
        .from(counterparties)
        .orderBy(asc(counterparties.name)),
    ),
    warehouses: named(
      await tx
        .select({ id: warehouses.id, name: warehouses.name, archivedAt: warehouses.archivedAt })
        .from(warehouses)
        .orderBy(asc(warehouses.name)),
    ),
    cashAccounts: named(
      await tx
        .select({ id: cashAccounts.id, name: cashAccounts.name, archivedAt: cashAccounts.archivedAt })
        .from(cashAccounts)
        .orderBy(asc(cashAccounts.name)),
    ),
    priceCategories: categories.map(({ id, name, currencyId, archivedAt }) => ({
      id,
      name,
      hidden: archivedAt !== null || currencyId !== settings?.baseCurrencyId,
    })),
    employees: named(
      await tx
        .select({ id: employees.id, name: employees.name, archivedAt: employees.archivedAt })
        .from(employees)
        .orderBy(asc(employees.name)),
    ),
  };
}

async function loadBase(tx: Tx, baseId: string | null): Promise<BaseDocument | null> {
  if (!baseId) return null;

  const [base] = await tx
    .select({ id: documents.id, type: documents.type, number: documents.number })
    .from(documents)
    .where(eq(documents.id, baseId));
  return base ?? null;
}

/** Lines taken from a base document, with the names the form shows. */
async function basedLines(tx: Tx, lines: DocumentInput["lines"] = []): Promise<FormLine[]> {
  if (!lines.length) {
    return [];
  }

  const rows = await tx
    .select({ id: products.id, name: products.name, unitName: units.name })
    .from(products)
    .innerJoin(units, eq(units.id, products.unitId))
    .where(
      inArray(
        products.id,
        lines.map((line) => line.productId),
      ),
    );
  const byId = new Map(rows.map((row) => [row.id, row]));

  return lines.map((line) => ({
    key: randomUUID(),
    productId: line.productId,
    productName: byId.get(line.productId)?.name ?? "",
    unitName: byId.get(line.productId)?.unitName ?? "",
    quantity: toDecimal(line.quantity).toString(),
    price: toDecimal(line.price ?? "0").toString(),
  }));
}

/**
 * Values of a new document: the current time and the organization's defaults.
 * With `baseId` the document is based on that invoice: a payment takes the unpaid amount from it,
 * a return takes the goods that are left to return.
 */
export async function newDocumentValues(
  tx: Tx,
  type: FormDocumentType,
  baseId: string | null,
  timeZone: string,
): Promise<{ values: DocumentFormValues; base: BaseDocument | null }> {
  const { fields } = formConfig(type);
  const settings = await getSettings(tx);
  const based = baseId ? await prepareBasedOn(tx, baseId, type) : null;

  const counterpartyId = based?.counterpartyId ?? (type === "sale" ? settings?.defaultCustomerId : null) ?? null;
  const [customer] =
    type === "sale" && counterpartyId
      ? await tx
          .select({
            priceCategoryId: counterparties.customerPriceCategoryId,
            creditDays: counterparties.creditDays,
          })
          .from(counterparties)
          .where(eq(counterparties.id, counterpartyId))
      : [];

  const ifShown = (field: (typeof fields)[number], value: string | null | undefined) =>
    fields.includes(field) ? (value ?? null) : null;

  const now = new Date();
  const salePriceCategoryId = customer?.priceCategoryId ?? settings?.defaultSalePriceCategoryId;

  return {
    values: {
      date: toLocalDateTime(now, timeZone),
      counterpartyId,
      warehouseId: ifShown("warehouse", based?.warehouseId ?? settings?.defaultWarehouseId),
      targetWarehouseId: null,
      cashAccountId: ifShown("cashAccount", settings?.defaultCashAccountId),
      priceCategoryId: ifShown("priceCategory", type === "sale" ? salePriceCategoryId : null),
      releasedById: ifShown("releasedBy", settings?.defaultReleasedById),
      baseDocumentId: based?.baseDocumentId ?? null,
      paymentDueDate: customer?.creditDays ? addDays(localDate(now, timeZone), customer.creditDays) : null,
      externalNumber: "",
      total: based?.total ?? "",
      negative: false,
      comment: "",
      lines: await basedLines(tx, based?.lines),
    },
    base: await loadBase(tx, baseId),
  };
}

export interface EditableDocument {
  type: FormDocumentType;
  number: string;
  status: DocumentStatus;
  values: DocumentFormValues;
  base: BaseDocument | null;
}

/** A saved document as form values. `null` when there is no such document or its type has no form. */
export async function editDocumentValues(
  tx: Tx,
  documentId: string,
  timeZone: string,
): Promise<EditableDocument | null> {
  const [document] = await tx.select().from(documents).where(eq(documents.id, documentId));
  if (!document || !isFormDocumentType(document.type)) {
    return null;
  }

  const lines = await tx
    .select({
      key: documentLines.id,
      productId: documentLines.productId,
      productName: products.name,
      unitName: units.name,
      quantity: documentLines.quantity,
      price: documentLines.price,
    })
    .from(documentLines)
    .innerJoin(products, eq(products.id, documentLines.productId))
    .innerJoin(units, eq(units.id, products.unitId))
    .where(eq(documentLines.documentId, documentId))
    .orderBy(asc(documentLines.lineNo));

  return {
    type: document.type,
    number: document.number,
    status: document.status,
    values: {
      date: document.date && toLocalDateTime(document.date, timeZone),
      counterpartyId: document.counterpartyId,
      warehouseId: document.warehouseId,
      targetWarehouseId: document.targetWarehouseId,
      cashAccountId: document.cashAccountId,
      priceCategoryId: document.priceCategoryId,
      releasedById: document.releasedById,
      baseDocumentId: document.baseDocumentId,
      paymentDueDate: document.paymentDueDate,
      externalNumber: document.externalNumber ?? "",
      total: toDecimal(document.total).abs().toString(),
      negative: toDecimal(document.total).isNegative(),
      comment: document.comment ?? "",
      lines: lines.map((line) => ({
        ...line,
        quantity: toDecimal(line.quantity).toString(),
        price: toDecimal(line.price).toString(),
      })),
    },
    base: await loadBase(tx, document.baseDocumentId),
  };
}

export interface ProductOption {
  id: string;
  name: string;
  unitName: string;
  /** `null` when no price category is chosen or the product has no price in it. */
  price: string | null;
  /** Stock minus reserve on the warehouse; `null` when no warehouse is chosen. */
  free: string | null;
}

export interface ProductSearch {
  query: string;
  warehouseId: string | null;
  priceCategoryId: string | null;
  /** The document's moment; prices are taken on its day. Without it, on today. */
  date: Date | null;
  /** The document that is being edited, so its own goods do not lower the free stock. */
  documentId: string | null;
}

const PRODUCT_OPTIONS = 20;

/** The first products whose name has the text, with the price and the free stock for a document line. */
export async function searchProducts(tx: Tx, search: ProductSearch, timeZone: string): Promise<ProductOption[]> {
  const rows = await tx
    .select({ id: products.id, name: products.name, unitName: units.name })
    .from(products)
    .innerJoin(units, eq(units.id, products.unitId))
    .where(and(isNull(products.archivedAt), ilike(products.name, containing(search.query))))
    .orderBy(asc(products.name), asc(products.id))
    .limit(PRODUCT_OPTIONS);
  const productIds = rows.map((row) => row.id);

  const prices =
    search.priceCategoryId && productIds.length > 0
      ? await pricesOnDate(tx, {
          priceCategoryId: search.priceCategoryId,
          date: localDate(search.date ?? new Date(), timeZone),
          productIds,
        })
      : null;

  const free = search.warehouseId
    ? await freeStock(tx, { productIds, warehouseId: search.warehouseId, exceptDocumentId: search.documentId })
    : null;

  return rows.map((row) => ({
    ...row,
    price: prices?.get(row.id) ?? null,
    free: free ? (free.get(row.id) ?? "0") : null,
  }));
}
