import { z } from "zod";
import { optionalText, requiredId, requiredText } from "@/lib/validation";
import type { CatalogKey } from "@/server/catalogs";

const flag = z.enum(["true", "false"]).transform((value) => value === "true");

const optionalId = z
  .string()
  .transform((value) => value || null)
  .pipe(z.uuid().nullable());

const wholeNumber = z
  .string()
  .trim()
  .regex(/^\d{1,4}$/, { error: "invalidNumber" })
  .transform(Number);

const optionalWholeNumber = z
  .string()
  .trim()
  .regex(/^\d{0,4}$/, { error: "invalidNumber" })
  .transform((value) => (value === "" ? null : Number(value)));

/** The fields of each catalog as the table and the form send them: every value is text. */
export const catalogSchemas = {
  counterparties: z.object({
    name: requiredText,
    fullName: optionalText,
    kind: z.enum(["organization", "person"]),
    isCustomer: flag,
    isSupplier: flag,
    phone: optionalText,
    address: optionalText,
    edrpou: optionalText,
    ipn: optionalText,
    bankDetails: optionalText,
    customerPriceCategoryId: optionalId,
    supplierPriceCategoryId: optionalId,
    creditDays: optionalWholeNumber,
    comment: optionalText,
  }),
  warehouses: z.object({ name: requiredText, comment: optionalText }),
  cashAccounts: z.object({ name: requiredText, currencyId: requiredId, isCashless: flag }),
  employees: z.object({ name: requiredText }),
  priceCategories: z.object({ name: requiredText, currencyId: requiredId, sortOrder: wholeNumber }),
  units: z.object({ name: requiredText, isDefault: flag }),
  currencies: z.object({ name: requiredText, code: requiredText, shortName: requiredText }),
} satisfies Record<CatalogKey, z.ZodObject>;

export type CatalogValues = Record<string, string>;
