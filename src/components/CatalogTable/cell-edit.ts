import type { ValidationKey } from "@/lib/form";
import { toDecimal } from "@/lib/money";
import { isDecimal, toDecimalText } from "@/lib/numbers";

interface CellEdit {
  /** The text in the editor, or `null` when Escape closed it. */
  text: string | null;
  /** The value of the record. */
  saved: string | null;
  /** An earlier value of the cell is on its way to the server, so `saved` is behind it. */
  isSaving: boolean;
  isNumber: boolean;
  isRequired: boolean;
}

export type CellEditResult =
  { kind: "ignore" } | { kind: "reject"; error: ValidationKey } | { kind: "save"; value: string };

const ignore: CellEditResult = { kind: "ignore" };

/** What to do with the text after the user leaves the editor of a cell. */
export function checkCellEdit({ text, saved, isSaving, isNumber, isRequired }: CellEdit): CellEditResult {
  if (text === null) {
    return ignore;
  }

  const value = isNumber ? toDecimalText(text) : text.trim();
  if (!value) {
    if (!saved && !isSaving) {
      return ignore;
    }
    return isRequired ? { kind: "reject", error: "required" } : { kind: "save", value };
  }
  if (isNumber && !isDecimal(value)) {
    return { kind: "reject", error: "invalidNumber" };
  }

  const isSame = isNumber && saved ? toDecimal(saved).eq(value) : value === saved;
  return isSame && !isSaving ? ignore : { kind: "save", value };
}
