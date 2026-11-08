"use client";

import { DataTable as MantineDataTable, type DataTableProps } from "mantine-datatable";
import { useTranslations } from "next-intl";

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
      defaultColumnProps={{ resizable: true, ...defaultColumnProps }}
      {...props}
    />
  );
}
