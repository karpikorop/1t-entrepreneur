import { cn } from "@/lib/utils";
import type { GridColumn, RowTone } from "./types";

interface GridPrintTableProps<T> {
  rows: T[];
  getRowId: (row: T) => string;
  columns: GridColumn<T>[];
  rowTone?: (row: T) => RowTone | undefined;
}

/** All rows of a table on paper. The grid itself draws only the rows that are in view. */
export function GridPrintTable<T>({ rows, getRowId, columns, rowTone }: GridPrintTableProps<T>) {
  const printed = columns.filter((column) => !column.screenOnly);
  const getAlignClass = (column: GridColumn<T>) => cn(column.align === "right" && "text-right");

  return (
    <table className="hidden w-full border-collapse text-[8pt] leading-snug print:table [&_.truncate]:whitespace-normal [&_td]:border [&_td]:border-neutral-400 [&_td]:p-1 [&_th]:border [&_th]:border-neutral-400 [&_th]:p-1">
      <thead>
        <tr>
          {printed.map((column) => (
            <th key={column.key} className={cn("text-left font-semibold", getAlignClass(column))}>
              {column.title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const tone = rowTone?.(row);

          return (
            <tr
              key={getRowId(row)}
              className={cn(
                "break-inside-avoid align-top",
                tone === "strong" && "font-semibold",
                tone === "deleted" && "line-through",
              )}
            >
              {printed.map((column) => (
                <td key={column.key} className={getAlignClass(column)}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
