import { type FieldErrors, type FieldValues, type Resolver, set } from "react-hook-form";
import type { z } from "zod";
import type messages from "../../messages/uk.json";

export type ValidationKey = keyof typeof messages.validation;

interface ValidationTranslator {
  (key: ValidationKey): string;
  has(key: string): boolean;
}

function isValidationKey(t: ValidationTranslator, value: string): value is ValidationKey {
  return t.has(value);
}

/**
 * Checks a form with a Zod schema and turns its message keys into translated text.
 * The form gets back the values as the user typed them, not the values that the schema transforms.
 */
export function translatedResolver<Values extends FieldValues>(
  schema: z.ZodType,
  t: ValidationTranslator,
): Resolver<Values> {
  return (values) => {
    const result = schema.safeParse(values);
    if (result.success) {
      return { values, errors: {} };
    }

    const errors: FieldErrors<Values> = {};
    for (const { path, message } of result.error.issues) {
      set(errors, path.join("."), {
        type: "validation",
        message: isValidationKey(t, message) ? t(message) : message,
      });
    }
    return { values: {}, errors };
  };
}
