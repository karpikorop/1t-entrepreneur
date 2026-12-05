import { and, type AnyColumn, gte, ilike, inArray, lte, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { type ColumnKind, readList, readRange, type TableState } from "@/lib/table-params";
import { containing } from "./search";

type Value = AnyColumn | SQL;

export interface ListColumn {
  kind: ColumnKind;
  /** The database value that a filter compares. */
  value: Value;
  /** The value to sort by when it differs from `value`, for example a name instead of an id. */
  sortBy?: Value;
  /** The allowed values of a `select` column. Without it the values are ids. */
  options?: readonly string[];
}

/** Finds the database side of a table column. An unknown accessor gives `undefined` and is skipped. */
export type ListColumns = (accessor: string) => ListColumn | undefined;

/** One type for a column and an expression, so the same comparisons take both. */
const expression = (value: Value): SQL => sql`${value}`;

const isId = (value: string): boolean => z.uuid().safeParse(value).success;

function filterCondition(column: ListColumn, text: string): SQL | undefined {
  const value = expression(column.value);

  switch (column.kind) {
    case "text":
      return ilike(value, containing(text));

    case "number": {
      const { from, to } = readRange(text);
      return and(
        from ? gte(value, sql`${from}::numeric`) : undefined,
        to ? lte(value, sql`${to}::numeric`) : undefined,
      );
    }

    case "select": {
      const { options } = column;
      const values = readList(text).filter(options ? (item) => options.includes(item) : isId);
      return values.length > 0 ? inArray(value, values) : undefined;
    }

    case "boolean": {
      const values = readList(text).filter((item) => item === "true" || item === "false");
      return values.length > 0
        ? inArray(
            value,
            values.map((item) => item === "true"),
          )
        : undefined;
    }

    case "date":
      return undefined;
  }
}

/** The WHERE condition for all column filters of the table. */
export function listWhere(state: TableState, columns: ListColumns): SQL | undefined {
  return and(
    ...Object.entries(state.filters).map(([accessor, text]) => {
      const column = columns(accessor);
      return column && filterCondition(column, text);
    }),
  );
}

/** The ORDER BY for the sort of the table. Rows without a value go last. Empty when nothing is sorted. */
export function listOrder(state: TableState, columns: ListColumns): SQL[] {
  const column = state.sort && columns(state.sort.accessor);
  if (!column) return [];

  const value = column.sortBy ?? column.value;
  return [state.sort?.desc ? sql`${value} desc nulls last` : sql`${value} asc nulls last`];
}
