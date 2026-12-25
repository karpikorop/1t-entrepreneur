"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScreenOnlyContext } from "@/components/print/ScreenOnly";
import { Skeleton } from "@/components/ui/skeleton";
import type { TableSort } from "@/lib/table-params";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { usePrinting } from "@/lib/use-printing";
import { cn } from "@/lib/utils";
import type { GridPlace, GridRowRef } from "./AgGrid";
import { ColumnHeader } from "./ColumnHeader";
import { GridCards } from "./GridCards";
import { GridFooter } from "./GridFooter";
import { GridPrintTable } from "./GridPrintTable";
import type { GridColumn, GridPaging, RowTone } from "./types";

function GridSkeleton() {
  return (
    <div className="flex flex-col gap-2.5 p-4" aria-busy>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-8 w-full" />
      ))}
    </div>
  );
}

/** The grid library is large and works only in the browser, so phones never load it. */
const AgGrid = dynamic(() => import("./AgGrid"), { ssr: false, loading: GridSkeleton });

function getDirection(sort: TableSort | null, key: string): "asc" | "desc" | null {
  if (sort?.accessor !== key) {
    return null;
  }
  return sort.desc ? "desc" : "asc";
}

interface DataGridProps<T> {
  rows: T[];
  columns: GridColumn<T>[];
  rowTone?: (row: T) => RowTone | undefined;
  /** The order of the rows. The page sorts them, the grid only shows the order. */
  sort?: TableSort | null;
  /** A click on the title of a sortable column. */
  onSort?: (key: string) => void;
  /** Rows that stay above and below the others when the table scrolls. */
  pinnedTop?: T[];
  pinnedBottom?: T[];
  /** Shown instead of the rows when there are none. */
  empty?: ReactNode;
  /** New rows are loading. The old ones stay in place until then. */
  fetching?: boolean;
  onRowClick?: (row: T) => void;
  /** A tap on the card of a row on a phone, when it does not do the same as a click on the row. */
  onCardClick?: (row: T) => void;
  /** The user left the editor of a cell. The text is `null` when Escape closed it. */
  onCellEdit?: (row: T, key: string, text: string | null) => void;
  paging?: GridPaging;
  /** The grid takes the rest of the page height and scrolls inside. The page has to use `page-fill`. */
  fill?: boolean;
  /** The browser remembers column widths under this key. */
  storageKey?: string;
  /** Tells one list of rows from another. A user who comes back to the same list finds it scrolled as it was. */
  listKey?: string;
  className?: string;
}

/** A table: a grid on wide screens and a list of cards on phones. */
export function DataGrid<T extends { id: string }>({
  rows,
  columns,
  rowTone,
  sort = null,
  onSort,
  pinnedTop = [],
  pinnedBottom = [],
  empty,
  fetching = false,
  onRowClick,
  onCardClick = onRowClick,
  onCellEdit,
  paging,
  fill = false,
  storageKey,
  listKey = "",
  className,
}: DataGridProps<T>) {
  const t = useTranslations("frame");
  const isDesktop = useIsDesktop();
  const isScreenOnly = use(ScreenOnlyContext);
  const isPrinting = usePrinting() && !isScreenOnly;
  const placeRef = useRef<GridPlace | null>(null);
  const [gridVersion, setGridVersion] = useState(0);

  /** A hidden page loses its grid but keeps its state. The new key builds the next grid from the current props. */
  useEffect(() => () => setGridVersion((version) => version + 1), []);

  const byId = useMemo(
    () => new Map([...pinnedTop, ...rows, ...pinnedBottom].map((row) => [row.id, row])),
    [pinnedTop, rows, pinnedBottom],
  );
  const byKey = useMemo(() => new Map(columns.map((column) => [column.key, column])), [columns]);

  const renderCell = useCallback(
    (rowId: string, key: string) => {
      const row = byId.get(rowId);
      return row === undefined ? null : byKey.get(key)?.render(row);
    },
    [byId, byKey],
  );
  const renderHeader = useCallback(
    (key: string) => {
      const column = byKey.get(key);
      if (!column) {
        return null;
      }
      return (
        column.header ?? (
          <ColumnHeader
            title={column.title}
            sort={getDirection(sort, key)}
            onSort={column.sortable && onSort ? () => onSort(key) : undefined}
            isFiltered={column.isFiltered}
            filter={column.filter}
          />
        )
      );
    },
    [byKey, sort, onSort],
  );

  const toRef = (row: T): GridRowRef => ({
    id: row.id,
    tone: rowTone?.(row),
    values: Object.fromEntries(columns.flatMap(({ key, edit }) => (edit ? [[key, edit.value(row)]] : []))),
  });

  const isEmpty = rows.length === 0;
  const emptyState = isEmpty && (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center text-sm text-muted-foreground">
      {empty ?? t("noRecords")}
    </div>
  );

  return (
    <div
      aria-busy={fetching}
      className={cn(
        "flex min-w-0 flex-col gap-3 md:gap-0",
        fill && "page-bleed md:min-h-0 md:flex-1 md:border-t",
        className,
      )}
    >
      {isDesktop !== true && (
        <div className={cn("flex flex-col gap-2 transition-opacity md:hidden print:hidden", fetching && "opacity-50")}>
          <GridCards
            rows={[...pinnedTop, ...rows, ...pinnedBottom]}
            columns={columns}
            rowTone={rowTone}
            onCardClick={onCardClick}
          />
          {emptyState}
        </div>
      )}

      {isDesktop !== false && (
        <div className={cn("relative hidden min-w-0 md:block print:hidden", fill && "md:min-h-0 md:flex-1")}>
          {fetching && (
            <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-brand/15">
              <div className="h-full w-1/3 animate-[grid-loading_1s_ease-in-out_infinite] bg-brand" />
            </div>
          )}
          <div className={cn("h-full transition-opacity", fetching && "opacity-60")}>
            <AgGrid
              key={gridVersion}
              placeRef={placeRef}
              listKey={listKey}
              columns={columns.map((column) => ({
                key: column.key,
                title: column.title,
                align: column.align ?? "left",
                width: column.width,
                minWidth: column.minWidth,
                grow: column.grow ?? false,
                pinned: column.pinned,
                resizable: column.resizable ?? true,
                editable: column.edit !== undefined,
                sort: getDirection(sort, column.key),
                options: column.edit?.options,
              }))}
              rows={rows.map(toRef)}
              pinnedTop={pinnedTop.map(toRef)}
              pinnedBottom={pinnedBottom.map(toRef)}
              renderCell={renderCell}
              renderHeader={renderHeader}
              onEdit={(rowId, key, text) => {
                const row = byId.get(rowId);
                if (row !== undefined) {
                  onCellEdit?.(row, key, text);
                }
              }}
              onRowClick={
                onRowClick &&
                ((rowId) => {
                  const row = byId.get(rowId);
                  if (row !== undefined) {
                    onRowClick(row);
                  }
                })
              }
              fill={fill}
              storageKey={storageKey}
            />
          </div>
          {isEmpty && fill ? (
            <div className="pointer-events-none absolute inset-0 top-10 flex items-center justify-center *:pointer-events-auto">
              {emptyState}
            </div>
          ) : (
            emptyState
          )}
        </div>
      )}

      {isPrinting && (
        <GridPrintTable rows={[...pinnedTop, ...rows, ...pinnedBottom]} columns={columns} rowTone={rowTone} />
      )}

      {paging && paging.total > 0 && (
        <div className={cn("py-1 print:hidden", fill && "md:border-t md:px-(--page-padding) md:py-2")}>
          <GridFooter {...paging} />
        </div>
      )}
    </div>
  );
}
