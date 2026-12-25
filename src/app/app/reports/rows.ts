import { getReportValue, type ReportData, type ReportRow } from "@/lib/report";
import type { TableSort } from "@/lib/table-params";

/** The rows whose label has the search text. */
export function filterRows(rows: ReportRow[], search: string): ReportRow[] {
  const text = search.trim().toLocaleLowerCase("uk");
  return text ? rows.filter((row) => row.label.toLocaleLowerCase("uk").includes(text)) : rows;
}

/** A sort by a column that the report does not have orders the rows by their labels. */
export function sortRows(rows: ReportRow[], columns: ReportData["columns"], sort: TableSort | null): ReportRow[] {
  if (!sort) {
    return rows;
  }

  const column = columns.find((item) => item.key === sort.accessor);
  const direction = sort.desc ? -1 : 1;

  return [...rows].sort((a, b) => {
    if (!column) {
      return direction * (a.sortKey ?? a.label).localeCompare(b.sortKey ?? b.label, "uk");
    }

    const left = getReportValue(column, a.values);
    const right = getReportValue(column, b.values);
    /** Rows without a value go last in both directions. */
    if (!left || !right) {
      return left ? -1 : right ? 1 : 0;
    }
    return direction * left.comparedTo(right);
  });
}

/** The table without the hidden columns. It loses its totals row when no column with a total is left. */
export function hideColumns(data: ReportData, hiddenKeys: string[]): ReportData {
  if (hiddenKeys.length === 0) {
    return data;
  }

  const columns = data.columns.filter((column) => !hiddenKeys.includes(column.key));
  return { ...data, columns, hasTotals: data.hasTotals && columns.some((column) => column.total) };
}
