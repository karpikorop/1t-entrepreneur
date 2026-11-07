"use client";

import { DataTable as MantineDataTable, type DataTableProps } from "mantine-datatable";

export function DataTable<T>(props: DataTableProps<T>) {
  return <MantineDataTable<T> withTableBorder borderRadius="md" highlightOnHover verticalSpacing="xs" {...props} />;
}
