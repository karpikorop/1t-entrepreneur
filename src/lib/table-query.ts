import { z } from "zod";

/** The kind of a column decides how the table edits, sorts and filters it. */
export type ColumnKind = "text" | "number" | "select" | "boolean" | "date";

export interface TableSort {
  accessor: string;
  desc: boolean;
}

const MAX_ROWS = 1000;

const condition = z.object({
  /** The name of the comparison. In a column with choices it is the chosen value. */
  type: z.string(),
  filter: z.union([z.string(), z.number()]).nullish(),
  filterTo: z.number().nullish(),
});

const conditionGroup = z.object({ operator: z.enum(["AND", "OR"]), conditions: z.array(condition).min(1).max(100) });

const rowsRequest = z
  .object({
    startRow: z.int().min(0),
    endRow: z.int(),
    sortModel: z.array(z.object({ colId: z.string(), sort: z.enum(["asc", "desc"]) })),
    filterModel: z.record(z.string(), z.union([conditionGroup, condition])),
  })
  .refine(({ startRow, endRow }) => endRow > startRow && endRow - startRow <= MAX_ROWS);

export type FilterCondition = z.output<typeof condition>;

/** Which rows a table needs, in the format of AG Grid. `endRow` is the first row that is not needed. */
export type RowsRequest = z.output<typeof rowsRequest>;

/** The rows that a table asked for, and the number of all rows that match its filters. */
export interface RowsPage<T> {
  rows: T[];
  total: number;
}

const ROWS_PARAM = "rows";

/** Adds the request to the URL of a list. `href` can already have parameters. */
export function buildRowsHref(href: string, request: RowsRequest): string {
  return `${href}${href.includes("?") ? "&" : "?"}${ROWS_PARAM}=${encodeURIComponent(JSON.stringify(request))}`;
}

/** `null` when the URL has no request or a wrong one. */
export function readRowsRequest(params: URLSearchParams): RowsRequest | null {
  try {
    return rowsRequest.parse(JSON.parse(params.get(ROWS_PARAM) ?? ""));
  } catch {
    return null;
  }
}
