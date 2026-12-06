import { getReportValue, type ReportData, type ReportRow } from "@/lib/report";

/** The column that orders the rows. "label" is the first column. */
export interface ReportSort {
  key: string;
  desc: boolean;
}

/** The rows whose label has the search text. */
export function filterRows(rows: ReportRow[], search: string): ReportRow[] {
  const text = search.trim().toLocaleLowerCase("uk");
  return text ? rows.filter((row) => row.label.toLocaleLowerCase("uk").includes(text)) : rows;
}

export function sortRows(rows: ReportRow[], columns: ReportData["columns"], sort: ReportSort | null): ReportRow[] {
  if (!sort) {
    return rows;
  }

  const column = columns.find((item) => item.key === sort.key);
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
