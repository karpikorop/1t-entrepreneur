import { z } from "zod";
import { isTimeZone } from "@/lib/dates";
import { emailField, optionalText, passwordField, requiredId, requiredText } from "@/lib/validation";

const optionalId = z.uuid().nullable();

export const profileSchema = z.object({ name: requiredText });
export type ProfileValues = z.infer<typeof profileSchema>;

export const companySchema = z.object({
  organizationName: requiredText,
  legalName: optionalText,
  edrpou: optionalText,
  ipn: optionalText,
  address: optionalText,
  phone: optionalText,
  bankDetails: optionalText,
});
export type CompanyValues = Record<keyof z.infer<typeof companySchema>, string>;

export const accountingSchema = z.object({
  timeZone: z.string().refine(isTimeZone, { error: "required" }),
  baseCurrencyId: requiredId,
  allowNegativeCashAccounts: z.boolean(),
});
export type AccountingValues = z.infer<typeof accountingSchema>;

export const defaultsSchema = z.object({
  defaultCustomerId: optionalId,
  defaultWarehouseId: optionalId,
  defaultCashAccountId: optionalId,
  defaultSalePriceCategoryId: optionalId,
  defaultReleasedById: optionalId,
});
export type DefaultsValues = z.infer<typeof defaultsSchema>;

export const memberSchema = z.object({ name: requiredText, email: emailField, password: passwordField });
export type MemberValues = z.infer<typeof memberSchema>;

export const memberPasswordSchema = z.object({ userId: requiredText, password: passwordField });
export type MemberPasswordValues = z.infer<typeof memberPasswordSchema>;
