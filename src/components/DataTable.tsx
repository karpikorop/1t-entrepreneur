"use client";

import { DataTable as MantineDataTable, type DataTableProps } from "mantine-datatable";
import { useTranslations } from "next-intl";
import classes from "./DataTable.module.css";

/**
 * Columns can be resized by dragging their border.
 * The browser remembers the widths under `storeColumnsKey`, so each table needs its own key.
 */
export function DataTable<T>({ defaultColumnProps, ...props }: DataTableProps<T> & { storeColumnsKey: string }) {
  const t = useTranslations("frame");
  return (
    <MantineDataTable<T>
      withTableBorder
      borderRadius="md"
      highlightOnHover
      verticalSpacing="xs"
      noRecordsText={t("noRecords")}
      classNames={{ table: classes.table }}
      defaultColumnProps={{ resizable: true, ...defaultColumnProps }}
      {...props}
    />
  );
}
