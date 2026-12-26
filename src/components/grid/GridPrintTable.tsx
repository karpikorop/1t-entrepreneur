import { WholeTextContext } from "@/components/TruncatedText";
import { cn } from "@/lib/utils";
import type { GridColumn, RowTone } from "./types";

interface GridPrintTableProps<T> {
  rows: T[];
  columns: GridColumn<T>[];
  rowTone?: (row: T) => RowTone | undefined;
}

/** All rows of a table on paper. The grid itself draws only the rows that are in view. */
export function GridPrintTable<T extends { id: string }>({ rows, columns, rowTone }: GridPrintTableProps<T>) {
  const printed = columns.filter((column) => !column.screenOnly);
  const getAlignClass = (column: GridColumn<T>) => (column.align === "right" ? "text-right" : undefined);

  return (
    <WholeTextContext value={true}>
      <table className="hidden w-full border-collapse text-[8pt] leading-snug print:table [&_td]:border [&_td]:border-neutral-400 [&_td]:p-1 [&_th]:border [&_th]:border-neutral-400 [&_th]:p-1">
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
                key={row.id}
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
    </WholeTextContext>
  );
}
