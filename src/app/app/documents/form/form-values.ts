import { z } from "zod";
import { fromLocalDateTime } from "@/lib/dates";
import {
  type DocumentFormValues,
  type FormDocumentType,
  type FormLine,
  formConfig,
  requiredValueKeys,
} from "@/lib/document-form";
import type { ValidationKey } from "@/lib/form";
import { toDecimal, toMoney, toQuantity } from "@/lib/money";
import { isDecimal } from "@/lib/numbers";
import type { DocumentInput } from "@/server/documents";

export const emptyLine: FormLine = { productId: null, productName: "", unitName: "", quantity: "", price: "" };

/** The number is checked after `round`, as the server saves it: a very small one becomes zero there. */
function findNumberError(text: string, round: (value: string) => string): ValidationKey | null {
  if (!isDecimal(text)) {
    return "invalidNumber";
  }
  return toDecimal(round(text)).gt(0) ? null : "positiveNumber";
}

/** The rules of the form of one document type. A line without a product is not saved, so it has no rules. */
export function buildDocumentFormSchema(type: FormDocumentType) {
  const { fields, lines: lineValue } = formConfig(type);

  return z.custom<DocumentFormValues>().superRefine((values, context) => {
    const addError = (path: (string | number)[], message: ValidationKey | null) => {
      if (message) {
        context.addIssue({ code: "custom", path, message });
      }
    };

    for (const key of requiredValueKeys(type)) {
      addError([key], values[key] ? null : "required");
    }
    if (values.targetWarehouseId && values.targetWarehouseId === values.warehouseId) {
      addError(["targetWarehouseId"], "sameWarehouse");
    }
    if (fields.includes("total") && values.total) {
      addError(["total"], findNumberError(values.total, toMoney));
    }

    values.lines.forEach((line, index) => {
      if (!line.productId) {
        return;
      }

      addError(["lines", index, "quantity"], findNumberError(line.quantity, toQuantity));
      if (lineValue !== "none" && !isDecimal(line.price)) {
        addError(["lines", index, "price"], "invalidNumber");
      }
    });
  });
}

/** The form as the server saves it. */
export function buildDocumentInput(
  type: FormDocumentType,
  { date, total, negative, lines, ...values }: DocumentFormValues,
  timeZone: string,
): DocumentInput {
  const { lines: lineValue } = formConfig(type);

  return {
    ...values,
    type,
    date: date ? fromLocalDateTime(date, timeZone) : null,
    total: lineValue ? undefined : `${negative ? "-" : ""}${total}`,
    lines: lines.flatMap(({ productId, quantity, price }) => {
      if (!productId) {
        return [];
      }
      return {
        productId,
        quantity,
        ...(lineValue === "price" && { price }),
        ...(lineValue === "cost" && { unitCost: price }),
      };
    }),
  };
}
