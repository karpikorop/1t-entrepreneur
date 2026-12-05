import { z } from "zod";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import { optionalText, requiredId, requiredText } from "@/lib/validation";

const priceText = z.string().transform(toDecimalText);

/** A price that is zero or more. */
export const priceField = priceText.refine(isDecimal, { error: "invalidNumber" });

export const productFormSchema = z.object({
  name: requiredText,
  fullName: optionalText,
  unitId: requiredId,
  comment: optionalText,
  /** Price by price category id. An empty price is not saved. */
  prices: z.record(
    z.string(),
    priceText.refine((value) => value === "" || isDecimal(value), { error: "invalidNumber" }),
  ),
});

export interface ProductFormValues {
  name: string;
  fullName: string;
  unitId: string;
  comment: string;
  prices: Record<string, string>;
}

export const productChangeSchema = z.discriminatedUnion("field", [
  z.object({ field: z.literal("name"), value: requiredText }),
  z.object({ field: z.literal("comment"), value: z.string().trim() }),
  z.object({ field: z.literal("unitId"), value: requiredId }),
  z.object({ field: z.literal("archived"), value: z.boolean() }),
  z.object({ field: z.literal("price"), priceCategoryId: z.uuid(), value: priceField }),
]);

export type ProductChange = z.input<typeof productChangeSchema>;
