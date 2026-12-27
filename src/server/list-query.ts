import { and, type AnyColumn, eq, gte, ilike, lte, or, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { ColumnKind, FilterCondition, RowsRequest } from "@/lib/table-query";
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

const isId = (value: string): boolean => z.uuid().safeParse(value).success;

function buildCondition(column: ListColumn, { type, filter, filterTo }: FilterCondition): SQL | undefined {
  /** One type for a column and an expression, so the same comparisons take both. */
  const value = sql`${column.value}`;

  if (column.kind === "boolean") {
    return type === "yes" || type === "no" ? eq(value, type === "yes") : undefined;
  }
  if (column.kind === "select") {
    const isAllowed = column.options ? column.options.includes(type) : isId(type);
    return isAllowed ? eq(value, type) : undefined;
  }

  if (type === "blank") {
    return sql`coalesce(${value}::text, '') = ''`;
  }
  if (type === "notBlank") {
    return sql`${value}::text <> ''`;
  }
  if (column.kind === "text") {
    return type === "contains" && filter != null ? ilike(value, containing(String(filter))) : undefined;
  }
  if (column.kind !== "number" || typeof filter !== "number") {
    return undefined;
  }

  const from = sql`${filter}::numeric`;
  switch (type) {
    case "equals":
      return eq(value, from);
    case "greaterThanOrEqual":
      return gte(value, from);
    case "lessThanOrEqual":
      return lte(value, from);
    case "inRange":
      return filterTo == null ? undefined : and(gte(value, from), lte(value, sql`${filterTo}::numeric`));
  }
}

/** The WHERE condition for all column filters of the table. */
export function listWhere({ filterModel }: RowsRequest, columns: ListColumns): SQL | undefined {
  return and(
    ...Object.entries(filterModel).map(([accessor, filter]) => {
      const column = columns(accessor);
      if (!column) {
        return undefined;
      }
      if (!("conditions" in filter)) {
        return buildCondition(column, filter);
      }

      const conditions = filter.conditions.map((condition) => buildCondition(column, condition));
      return filter.operator === "AND" ? and(...conditions) : or(...conditions);
    }),
  );
}

/** The ORDER BY for the sort of the table. Rows without a value go last. Empty when nothing is sorted. */
export function listOrder({ sortModel }: RowsRequest, columns: ListColumns): SQL[] {
  return sortModel.flatMap(({ colId, sort }) => {
    const column = columns(colId);
    if (!column) {
      return [];
    }

    const value = column.sortBy ?? column.value;
    return [sort === "desc" ? sql`${value} desc nulls last` : sql`${value} asc nulls last`];
  });
}
