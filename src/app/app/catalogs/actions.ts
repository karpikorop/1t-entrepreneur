"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { type Tx, withOrganization } from "@/db";
import { requireOrganization } from "@/lib/session";
import {
  type CatalogKey,
  deleteCatalogRecord,
  saveCashAccount,
  saveCounterparty,
  saveCurrency,
  saveEmployee,
  savePriceCategory,
  saveUnit,
  saveWarehouse,
  setCatalogArchived,
} from "@/server/catalogs";
import { catalogSchemas, type CatalogValues } from "./schemas";

export interface CatalogActionResult {
  ok: boolean;
  /** `duplicate`: a record with this name exists. `used`: other records use this one. */
  error?: "duplicate" | "used";
}

const recordId = z.uuid();
const archivedFlag = z.boolean();

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

/** The PostgreSQL error code of a failed query. */
function errorCode(error: unknown): string | undefined {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ("code" in current && typeof current.code === "string") return current.code;
  }
  return undefined;
}

/** Checks the values of one catalog. Returns the save step, or `null` when the values are wrong. */
function saver<S extends z.ZodObject>(schema: S, save: (tx: Tx, input: z.output<S>, id?: string) => Promise<string>) {
  return (values: unknown) => {
    const parsed = schema.safeParse(values);
    return parsed.success ? (tx: Tx, id?: string) => save(tx, parsed.data, id) : null;
  };
}

const savers: Record<CatalogKey, ReturnType<typeof saver>> = {
  counterparties: saver(catalogSchemas.counterparties, saveCounterparty),
  warehouses: saver(catalogSchemas.warehouses, saveWarehouse),
  cashAccounts: saver(catalogSchemas.cashAccounts, saveCashAccount),
  employees: saver(catalogSchemas.employees, saveEmployee),
  priceCategories: saver(catalogSchemas.priceCategories, savePriceCategory),
  units: saver(catalogSchemas.units, saveUnit),
  currencies: saver(catalogSchemas.currencies, saveCurrency),
};

/** Creates a catalog record, or changes the one with `id`. The values hold all fields of the record. */
export async function saveCatalogAction(
  catalog: CatalogKey,
  values: CatalogValues,
  id?: string,
): Promise<CatalogActionResult> {
  const { organizationId } = await requireOrganization();

  const parsedId = recordId.optional().safeParse(id);
  if (!Object.hasOwn(savers, catalog) || !parsedId.success) {
    return { ok: false };
  }

  const save = savers[catalog](values);
  if (!save) return { ok: false };

  try {
    await withOrganization(organizationId, (tx) => save(tx, parsedId.data));
  } catch (error) {
    if (errorCode(error) === UNIQUE_VIOLATION) return { ok: false, error: "duplicate" };
    throw error;
  }

  refresh();
  return { ok: true };
}

/** Moves a catalog record to the archive or back. */
export async function archiveCatalogAction(
  catalog: CatalogKey,
  id: string,
  archived: boolean,
): Promise<CatalogActionResult> {
  const { organizationId } = await requireOrganization();

  const parsedId = recordId.safeParse(id);
  const parsedArchived = archivedFlag.safeParse(archived);
  if (!Object.hasOwn(savers, catalog) || !parsedId.success || !parsedArchived.success) {
    return { ok: false };
  }

  await withOrganization(organizationId, (tx) => setCatalogArchived(tx, catalog, parsedId.data, parsedArchived.data));

  refresh();
  return { ok: true };
}

/** Deletes a record of a catalog that has no archive. A record in use stays. */
export async function deleteCatalogAction(catalog: CatalogKey, id: string): Promise<CatalogActionResult> {
  const { organizationId } = await requireOrganization();

  const parsedId = recordId.safeParse(id);
  if ((catalog !== "units" && catalog !== "currencies") || !parsedId.success) {
    return { ok: false };
  }

  try {
    await withOrganization(organizationId, (tx) => deleteCatalogRecord(tx, catalog, parsedId.data));
  } catch (error) {
    if (errorCode(error) === FOREIGN_KEY_VIOLATION) return { ok: false, error: "used" };
    throw error;
  }

  refresh();
  return { ok: true };
}
