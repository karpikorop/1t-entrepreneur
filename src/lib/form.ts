import { schemaResolver, type FormErrors } from "@mantine/form";
import type { z } from "zod";
import messages from "../../messages/uk.json";

export type ValidationKey = keyof typeof messages.validation;

function isValidationKey(value: unknown): value is ValidationKey {
  return typeof value === "string" && value in messages.validation;
}

/** Runs a Zod schema in a Mantine form and turns its message keys into translated text. */
export function translatedResolver<Values>(
  schema: z.ZodType,
  t: (key: ValidationKey) => string,
): (values: Values) => FormErrors {
  const resolve = schemaResolver(schema, { sync: true });
  return (values) =>
    Object.fromEntries(
      Object.entries(resolve(values)).map(([field, error]) => [field, isValidationKey(error) ? t(error) : error]),
    );
}
