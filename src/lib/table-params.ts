import { paramValue, type SearchParams } from "./list-params";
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

export const SORT_PARAM = "sort";
const FILTER_PREFIX = "f.";

export const filterParam = (accessor: string): string => `${FILTER_PREFIX}${accessor}`;

/** A sort as URL text: "name", or "-name" for the reverse order. */
export const sortValue = (sort: TableSort): string => (sort.desc ? `-${sort.accessor}` : sort.accessor);

export function readTableState(params: SearchParams): TableState {
  const sort = paramValue(params, SORT_PARAM);
  const filters: Record<string, string> = {};

  for (const key of Object.keys(params)) {
    const value = key.startsWith(FILTER_PREFIX) ? paramValue(params, key) : undefined;
    if (value) filters[key.slice(FILTER_PREFIX.length)] = value;
  }

  return {
    sort: sort ? { accessor: sort.replace(/^-/, ""), desc: sort.startsWith("-") } : null,
    filters,
  };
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
