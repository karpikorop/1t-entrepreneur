import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ReportKey, ReportParams, ReportRow } from "@/lib/report";
import { loadReportRowsAction } from "./actions";

/** Rows below the expanded rows, by row id. "loading" until the server gives them. */
export type OpenedRows = Record<string, ReportRow[] | "loading">;

function removeRow(opened: OpenedRows, rowId: string): OpenedRows {
  return Object.fromEntries(Object.entries(opened).filter(([id]) => id !== rowId));
}

/** The expanded rows of a report. The server gives the rows below a row when the user opens it. */
export function useOpenedRows(reportKey: ReportKey, params: ReportParams) {
  const t = useTranslations("reports");
  const [opened, setOpened] = useState<OpenedRows>({});

  const open = async (rowIds: string[]) => {
    setOpened((current) => ({ ...current, ...Object.fromEntries(rowIds.map((id) => [id, "loading" as const])) }));
    const loaded = await loadReportRowsAction(reportKey, params, rowIds).catch(() => null);

    if (!loaded) {
      notifications.show({ color: "red", message: t("loadFailed") });
    }
    setOpened((current) => {
      const next = { ...current };

      for (const id of rowIds) {
        /** A row that the user closed while it was loading stays closed. */
        if (next[id] !== "loading") {
          continue;
        }

        if (loaded?.[id]) {
          next[id] = loaded[id];
        } else {
          delete next[id];
        }
      }
      return next;
    });
  };

  return {
    opened,

    toggle: (row: ReportRow) => {
      if (opened[row.id] === undefined) {
        void open([row.id]);
      } else {
        setOpened((current) => removeRow(current, row.id));
      }
    },

    /** Opens those of the given rows that expand and are still closed. */
    openAll: (rows: ReportRow[]) => {
      const closed = rows.filter((row) => row.expandable && opened[row.id] === undefined);
      if (closed.length > 0) {
        void open(closed.map((row) => row.id));
      }
    },

    closeAll: () => setOpened({}),
  };
}
