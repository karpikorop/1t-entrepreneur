import { useMemo, useState } from "react";
import type { ReportRow } from "@/lib/report";

/** What the table needs to show and change the chosen rows. */
export interface RowSelection {
  ids: ReadonlySet<string>;
  /** How many of the rows are chosen. */
  state: "none" | "some" | "all";
  toggle: (rowId: string) => void;
  toggleAll: () => void;
}

/** The rows that the user chose with checkboxes. Only rows of the given list count as chosen. */
export function useRowSelection(rows: ReportRow[]) {
  const [ids, setIds] = useState<ReadonlySet<string>>(new Set());
  const chosenRows = useMemo(() => rows.filter((row) => ids.has(row.id)), [rows, ids]);
  const hasAll = chosenRows.length > 0 && chosenRows.length === rows.length;

  const selection: RowSelection = {
    ids,
    state: chosenRows.length === 0 ? "none" : hasAll ? "all" : "some",

    toggle: (rowId) =>
      setIds((current) => {
        const next = new Set(current);
        if (!next.delete(rowId)) {
          next.add(rowId);
        }
        return next;
      }),

    toggleAll: () => setIds(hasAll ? new Set() : new Set(rows.map((row) => row.id))),
  };

  return { selection, chosenRows, clear: () => setIds(new Set()) };
}
