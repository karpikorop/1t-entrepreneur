import { pageParam, paramValue, type SearchParams } from "./list-params";
import { isDecimal, toDecimalText } from "./numbers";

/** The kind of a column decides how the table edits, sorts and filters it. */
export type ColumnKind = "text" | "number" | "select" | "boolean" | "date";

export interface TableSort {
  accessor: string;
  desc: boolean;
}

/** What the user chose in the table. It lives in the URL, and the server applies it. */
export interface TableState {
  sort: TableSort | null;
  /** Filter text by column accessor. */
  filters: Record<string, string>;
}

/** What the user chose on the page of a catalog. */
export interface CatalogFilter extends TableState {
  query: string | null;
  showArchived: boolean;
  page: number;
}

const FILTER_PREFIX = "f.";

function readSort(value: string | undefined): TableSort | null {
  return value ? { accessor: value.replace(/^-/, ""), desc: value.startsWith("-") } : null;
}

export function readCatalogFilter(params: SearchParams): CatalogFilter {
  const filters: Record<string, string> = {};

  for (const key of Object.keys(params)) {
    const value = key.startsWith(FILTER_PREFIX) ? paramValue(params, key) : undefined;
    if (value) {
      filters[key.slice(FILTER_PREFIX.length)] = value;
    }
  }

  return {
    query: paramValue(params, "q") ?? null,
    showArchived: paramValue(params, "archived") === "1",
    page: pageParam(params),
    sort: readSort(paramValue(params, "sort")),
    filters,
  };
}

/** The URL of a catalog with its filter. Empty values are left out. `path` can already have parameters. */
export function buildCatalogHref(path: string, filter: CatalogFilter): string {
  const [pathname, base] = path.split("?");
  const params = new URLSearchParams(base);

  if (filter.query) {
    params.set("q", filter.query);
  }
  if (filter.showArchived) {
    params.set("archived", "1");
  }
  if (filter.sort) {
    params.set("sort", `${filter.sort.desc ? "-" : ""}${filter.sort.accessor}`);
  }
  for (const [accessor, value] of Object.entries(filter.filters)) {
    params.set(FILTER_PREFIX + accessor, value);
  }
  if (filter.page > 1) {
    params.set("page", String(filter.page));
  }

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

const RANGE_SEPARATOR = "..";

/** Typed text as a decimal, or empty text when it is not a number. */
function decimalOrEmpty(text: string): string {
  const value = toDecimalText(text);
  return isDecimal(value) ? value : "";
}

/** A number filter as URL text: "10..20", "10.." or "..20". `null` when both sides are empty. */
export function rangeValue(from: string, to: string): string | null {
  const range = [decimalOrEmpty(from), decimalOrEmpty(to)];
  return range.some(Boolean) ? range.join(RANGE_SEPARATOR) : null;
}

export function readRange(value: string): { from: string; to: string } {
  const [from = "", to = ""] = value.split(RANGE_SEPARATOR);
  return { from: decimalOrEmpty(from), to: decimalOrEmpty(to) };
}

/** A select filter as URL text: option values with commas between them. */
export const readList = (value: string): string[] => value.split(",").filter(Boolean);
