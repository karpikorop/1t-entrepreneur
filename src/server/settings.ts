import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Tx } from "@/db";
import { costMethod, documents, organizationSettings } from "@/db/schema";
import { isTimeZone } from "@/lib/dates";
import { optionalText } from "@/lib/validation";
import { PostingError } from "./posting/errors";

const optionalId = z.uuid().nullish();

export const settingsInput = z.object({
  legalName: optionalText,
  edrpou: optionalText,
  ipn: optionalText,
  address: optionalText,
  phone: optionalText,
  bankDetails: optionalText,
  baseCurrencyId: z.uuid(),
  costMethod: z.enum(costMethod.enumValues).default("fifo"),
  defaultCustomerId: optionalId,
  defaultWarehouseId: optionalId,
  defaultCashAccountId: optionalId,
  defaultSalePriceCategoryId: optionalId,
  defaultReleasedById: optionalId,
  timeZone: z.string().refine(isTimeZone),
  allowNegativeCashAccounts: z.boolean().default(false),
});

export async function getSettings(tx: Tx) {
  const [settings] = await tx.select().from(organizationSettings);
  return settings ?? null;
}

/** The organization's time zone: day borders and shown times follow it. */
export async function getTimeZone(tx: Tx): Promise<string> {
  const [settings] = await tx.select({ timeZone: organizationSettings.timeZone }).from(organizationSettings);
  if (!settings) {
    throw new PostingError("SETTINGS_MISSING", { field: "timeZone" });
  }
  return settings.timeZone;
}

/**
 * Settings that change the meaning of all posted history: amounts are in the base currency,
 * and the cost method decides the profit. They can change only before the first posted document.
 */
const lockedAfterPosting = ["baseCurrencyId", "costMethod"] as const;

/** Creates or changes the organization's settings. */
export async function saveSettings(tx: Tx, input: z.input<typeof settingsInput>): Promise<void> {
  const values = settingsInput.parse(input);

  const current = await getSettings(tx);
  const changedLocked = current ? lockedAfterPosting.find((field) => current[field] !== values[field]) : undefined;
  if (changedLocked && (await hasPostedDocuments(tx))) {
    throw new PostingError("SETTINGS_LOCKED", { field: changedLocked });
  }

  await tx
    .insert(organizationSettings)
    .values(values)
    .onConflictDoUpdate({ target: organizationSettings.organizationId, set: values });
}

/** Changes some settings and keeps the rest. The organization must already have its settings. */
export async function updateSettings(tx: Tx, changes: Partial<z.input<typeof settingsInput>>): Promise<void> {
  const current = await getSettings(tx);
  if (!current) {
    throw new PostingError("SETTINGS_MISSING", { field: "timeZone" });
  }
  await saveSettings(tx, { ...current, ...changes });
}

export async function hasPostedDocuments(tx: Tx): Promise<boolean> {
  const rows = await tx.select({ id: documents.id }).from(documents).where(eq(documents.status, "posted")).limit(1);
  return rows.length > 0;
}
