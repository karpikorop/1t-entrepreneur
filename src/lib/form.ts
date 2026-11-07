import { schemaResolver, type FormErrors } from "@mantine/form";
import type { z } from "zod";
import type messages from "../../messages/uk.json";

export type ValidationKey = keyof typeof messages.validation;

interface ValidationTranslator {
  (key: ValidationKey): string;
  has(key: string): boolean;
}

function isValidationKey(t: ValidationTranslator, value: unknown): value is ValidationKey {
  return typeof value === "string" && t.has(value);
}

/** Runs a Zod schema in a Mantine form and turns its message keys into translated text. */
export function translatedResolver<Values>(schema: z.ZodType, t: ValidationTranslator): (values: Values) => FormErrors {
  const resolve = schemaResolver(schema, { sync: true });
  return (values) =>
    Object.fromEntries(
      Object.entries(resolve(values)).map(([field, error]) => [field, isValidationKey(t, error) ? t(error) : error]),
    );
}
