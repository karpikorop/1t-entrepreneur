import { useTranslations } from "next-intl";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { checkCellEdit } from "./cell-edit";
import type { CatalogColumn } from "./types";

/** Saves one changed cell. Returns `false` when the value is not saved. */
export type SaveCell<T> = (row: T, accessor: string, value: string) => Promise<boolean>;

/** A typed value that is not saved. The cell keeps it, so the user can correct it. */
export interface FailedEdit {
  text: string;
  error: string;
  /** The value of the record at that moment. After another change of the record the typed value is old. */
  saved: string | null;
}

const getCellKey = (row: { id: string }, accessor: string): string => `${row.id}:${accessor}`;

/** The values that the user typed in the cells of a table: on their way to the server, or not saved. */
export function useCellEdits<T extends { id: string }>(onSave: SaveCell<T> | undefined) {
  const t = useTranslations("catalogs");
  const tv = useTranslations("validation");
  const [drafts, addDraft] = useOptimistic<Record<string, string>, Record<string, string>>({}, (current, added) => ({
    ...current,
    ...added,
  }));
  const [failedEdits, setFailedEdits] = useState<Record<string, FailedEdit | undefined>>({});

  const getValue = (row: T, column: CatalogColumn<T>): string | null =>
    drafts[getCellKey(row, column.accessor)] ?? column.value(row);

  const getFailedEdit = (row: T, column: CatalogColumn<T>): FailedEdit | undefined => {
    const failed = failedEdits[getCellKey(row, column.accessor)];
    return failed?.saved === column.value(row) ? failed : undefined;
  };

  /** The text is `null` when the user left the editor with Escape. */
  const saveCell = (row: T, column: CatalogColumn<T>, text: string | null) => {
    const key = getCellKey(row, column.accessor);
    const saved = column.value(row);
    const setFailed = (error: string | null) =>
      setFailedEdits((current) => ({
        ...current,
        [key]: error !== null && text !== null ? { text, error, saved } : undefined,
      }));

    const result = checkCellEdit({
      text,
      saved,
      isSaving: key in drafts,
      isNumber: column.kind === "number",
      isRequired: column.required ?? false,
    });
    setFailed(result.kind === "reject" ? tv(result.error) : null);
    if (result.kind !== "save") {
      return;
    }

    startTransition(async () => {
      addDraft({ [key]: result.value });

      const isSaved = await onSave?.(row, column.accessor, result.value).catch(() => false);
      if (!isSaved) {
        setFailed(t("saveFailed"));
        toast.error(t("saveFailed"));
      }
    });
  };

  return { getValue, getFailedEdit, saveCell };
}
