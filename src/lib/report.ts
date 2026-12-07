import { Decimal, formatMoney, formatNumber, formatPrice, formatQuantity, toDecimal } from "./money";

export const reportKeys = ["stock", "stockMovement", "sales", "debts", "counterparty", "cash"] as const;
export type ReportKey = (typeof reportKeys)[number];

export const salesGroups = ["product", "customer", "day", "month"] as const;
export type SalesGroup = (typeof salesGroups)[number];

export const reportPaths: Record<ReportKey, string> = {
  stock: "/app/reports/stock",
  stockMovement: "/app/reports/stock-movement",
  sales: "/app/reports/sales",
  debts: "/app/reports/debts",
  counterparty: "/app/reports/counterparty",
  cash: "/app/reports/cash",
};

/** What the user chose above a report. It lives in the URL. */
export interface ReportParams {
  /** "YYYY-MM-DD": the day of a report that shows balances on a date. */
  date: string;
  /** `null` means all time. */
  period: { from: string; to: string } | null;
  warehouseId: string | null;
  counterpartyId: string | null;
  productId: string | null;
  groupBy: SalesGroup;
  onlyDebt: boolean;
}

export type ReportControl =
  "date" | "period" | "warehouse" | "counterparty" | "customer" | "product" | "group" | "onlyDebt";

export interface ReportConfig {
  controls: readonly ReportControl[];
  /** Shows a search field that filters the rows by their label. */
  searchable: boolean;
  /** The user chooses the columns to show. */
  columnsPickable: boolean;
  /** The user chooses the rows to print. */
  rowsPickable: boolean;
}

export const reportConfigs: Record<ReportKey, ReportConfig> = {
  stock: { controls: ["date", "warehouse"], searchable: true, columnsPickable: true, rowsPickable: true },
  stockMovement: {
    controls: ["product", "period", "warehouse"],
    searchable: false,
    columnsPickable: true,
    rowsPickable: false,
  },
  sales: { controls: ["period", "group", "customer"], searchable: true, columnsPickable: false, rowsPickable: false },
  debts: { controls: ["period", "onlyDebt"], searchable: true, columnsPickable: false, rowsPickable: false },
  counterparty: {
    controls: ["counterparty", "period"],
    searchable: false,
    columnsPickable: false,
    rowsPickable: false,
  },
  cash: { controls: ["period"], searchable: false, columnsPickable: false, rowsPickable: false },
};

const ALL_TIME = "all";

/** URL parameters of the report filters. Empty and default values are left out. */
export function buildReportQuery(key: ReportKey, params: Partial<ReportParams>): URLSearchParams {
  const { controls } = reportConfigs[key];
  const query = new URLSearchParams();

  if (controls.includes("date") && params.date) {
    query.set("date", params.date);
  }
  if (controls.includes("period") && params.period !== undefined) {
    if (params.period) {
      query.set("from", params.period.from);
      query.set("to", params.period.to);
    } else {
      query.set("period", ALL_TIME);
    }
  }
  if (params.warehouseId) {
    query.set("warehouse", params.warehouseId);
  }
  if (params.counterpartyId) {
    query.set("counterparty", params.counterpartyId);
  }
  if (params.productId) {
    query.set("product", params.productId);
  }
  if (params.groupBy && params.groupBy !== "product") {
    query.set("group", params.groupBy);
  }
  if (params.onlyDebt) {
    query.set("debt", "1");
  }

  return query;
}

export function buildReportHref(key: ReportKey, params: Partial<ReportParams>): string {
  const query = buildReportQuery(key, params).toString();
  return query ? `${reportPaths[key]}?${query}` : reportPaths[key];
}

export interface ReportColumn {
  key: string;
  title: string;
  /** A "text" column shows its value as it is. The other kinds hold numbers. */
  kind: "quantity" | "money" | "price" | "percent" | "text";
  /** The totals row shows the sum of this column. */
  total?: boolean;
  /** The value is `part` ÷ `whole` × 100 of the same row, not a value of its own. */
  ratio?: { part: string; whole: string };
}

export interface ReportRow {
  id: string;
  label: string;
  /** Sorts the row by label when the label itself does not sort well, for example a date. */
  sortKey?: string;
  href?: string;
  /** Cell values by column key: numbers as text, or the text of a text column. A column without a value stays empty. */
  values: Record<string, string>;
  /** The row has rows below it, which the server gives on demand. */
  expandable?: boolean;
}

export interface ReportData {
  /** Title of the first column, which holds the row labels. */
  labelTitle: string;
  columns: ReportColumn[];
  /** Fixed rows above and below the main rows, for example a balance at the start of the period. */
  before: ReportRow[];
  rows: ReportRow[];
  after: ReportRow[];
  sortable: boolean;
  hasTotals: boolean;
  /** A line above the printed table. */
  caption?: string;
  /** A sentence under the printed table. */
  note?: string;
}

/** The number in a cell. `null` for an empty cell and for a text column. */
export function getReportValue(column: ReportColumn, values: Record<string, string>): Decimal | null {
  if (column.kind === "text") {
    return null;
  }
  if (!column.ratio) {
    return column.key in values ? toDecimal(values[column.key]) : null;
  }

  const part = values[column.ratio.part];
  const whole = values[column.ratio.whole];
  if (part === undefined || whole === undefined || toDecimal(whole).isZero()) {
    return null;
  }
  return toDecimal(part).div(whole).times(100);
}

export function formatReportValue(column: ReportColumn, values: Record<string, string>): string {
  if (column.kind === "text") {
    return values[column.key] ?? "";
  }

  const value = getReportValue(column, values);
  if (!value) {
    return "";
  }

  switch (column.kind) {
    case "quantity":
      return formatQuantity(value.toDecimalPlaces(3));
    case "money":
      return formatMoney(value);
    case "price":
      return formatPrice(value);
    case "percent":
      return formatNumber(value, 1);
  }
}

/** Sums of the columns that have a total. A ratio column then gets its value from these sums. */
export function calculateReportTotals(columns: ReportColumn[], rows: ReportRow[]): Record<string, string> {
  const totals: Record<string, string> = {};

  for (const column of columns) {
    if (column.total && !column.ratio) {
      const sum = rows.reduce((total, row) => total.plus(row.values[column.key] ?? 0), new Decimal(0));
      totals[column.key] = sum.toString();
    }
  }
  return totals;
}
