"use client";

import type { GridState } from "ag-grid-community";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { type ReactNode, use, useCallback, useEffect, useMemo, useState } from "react";
import { ScreenOnlyContext } from "@/components/print/ScreenOnly";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import type { RowsRequest, TableSort } from "@/lib/table-query";
import { useIsDesktop } from "@/lib/use-is-desktop";
import { usePrinting } from "@/lib/use-printing";
import { cn } from "@/lib/utils";
import type { GridRowRef } from "./AgGrid";
import { GridCards } from "./GridCards";
import { GridFooter } from "./GridFooter";
import { GridPrintTable } from "./GridPrintTable";
import type { GridColumn, GridPaging, RowTone, SortDirection } from "./types";
import type { ServerRows } from "./use-server-rows";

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

function getDirection(sort: TableSort | null, key: string): SortDirection | null {
  if (sort?.accessor !== key) {
    return null;
  }
  return sort.desc ? "desc" : "asc";
}

interface DataGridProps<T> {
  /** All rows of the table. A long list has `server` instead. */
  rows?: T[];
  /** A list that the server filters, sorts and sends in parts. It needs `fill`. */
  server?: ServerRows<T>;
  columns: GridColumn<T>[];
  rowTone?: (row: T) => RowTone | undefined;
  /** The order of `rows`. The page sorts them, the grid only shows the order. */
  sort?: TableSort | null;
  /** The user chose another order of `rows`. */
  onSort?: (sort: TableSort | null) => void;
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
  rows: allRows = [],
  server,
  columns,
  rowTone,
  sort = null,
  onSort,
  pinnedTop = [],
  pinnedBottom = [],
  empty,
  fetching = server?.isStale ?? false,
  onRowClick,
  onCardClick = onRowClick,
  onCellEdit,
  paging,
  fill = false,
  storageKey,
  listKey = server?.href ?? "",
  className,
}: DataGridProps<T>) {
  const rows = server?.rows ?? allRows;
  const t = useTranslations("frame");
  const isDesktop = useIsDesktop();
  const isScreenOnly = use(ScreenOnlyContext);
  const isPrinting = usePrinting() && !isScreenOnly;
  const [closedGrid, setClosedGrid] = useState<{ listKey: string; state: GridState } | null>(null);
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
  const renderHeader = useCallback((key: string) => byKey.get(key)?.header, [byKey]);

  const toRef = (row: T): GridRowRef => ({ id: row.id, tone: rowTone?.(row) });

  const loadRefs = async (request: RowsRequest) => {
    const page = await server?.loadRows(request);
    return page ? { rows: page.rows.map(toRef), total: page.total } : null;
  };

  const isWaiting = server?.total === null;
  const isEmpty = server ? server.total === 0 : rows.length === 0;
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
      {server?.isFailed && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl bg-tone-red-soft px-4 py-2 text-sm text-tone-red md:rounded-none md:px-(--page-padding) print:hidden"
        >
          {t("loadFailed")}
          <Button variant="outline" size="xs" onClick={() => void server.reload()}>
            {t("tryAgain")}
          </Button>
        </div>
      )}

      {isDesktop !== true && (
        <div className={cn("flex flex-col gap-2 transition-opacity md:hidden print:hidden", fetching && "opacity-50")}>
          <GridCards
            rows={[...pinnedTop, ...rows, ...pinnedBottom]}
            columns={columns}
            rowTone={rowTone}
            onCardClick={onCardClick}
          />
          {isWaiting && !server?.isFailed && <GridSkeleton />}
          {emptyState}
          {server && rows.length < (server.total ?? 0) && (
            <Button variant="outline" size="lg" onClick={server.showMore}>
              {t("showMore")}
            </Button>
          )}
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
              initialState={closedGrid?.listKey === listKey ? closedGrid.state : undefined}
              onClose={(state) => setClosedGrid({ listKey, state })}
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
                hasHeader: column.header !== undefined,
                sortable: column.sortable ?? false,
                defaultSort: column.defaultSort,
                sort: getDirection(sort, column.key),
                filter: column.filter,
                options: column.edit?.options,
              }))}
              rows={allRows.map(toRef)}
              server={server && { loadRows: loadRefs, total: server.total, gridRef: server.gridRef }}
              pinnedTop={pinnedTop.map(toRef)}
              pinnedBottom={pinnedBottom.map(toRef)}
              renderCell={renderCell}
              renderHeader={renderHeader}
              onSort={onSort}
              getEditorText={(rowId, key) => {
                const row = byId.get(rowId);
                return row === undefined ? "" : (byKey.get(key)?.edit?.value(row) ?? "");
              }}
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
