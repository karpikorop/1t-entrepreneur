"use client";

import {
  type CellEditingStoppedEvent,
  CellStyleModule,
  type ColDef,
  ClientSideRowModelModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  type ColumnResizedEvent,
  LocaleModule,
  ModuleRegistry,
  PinnedRowModule,
  RowStyleModule,
  CustomEditorModule,
  TextEditorModule,
  TooltipModule,
  themeQuartz,
} from "ag-grid-community";
import { AgGridReact, type CustomCellRendererProps, type CustomHeaderProps } from "ag-grid-react";
import { useTranslations } from "next-intl";
import { createContext, type ReactNode, type RefObject, use, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { isOnControl } from "./is-on-control";
import { focusFirstControl, isNativeCellKey, isNativeHeaderKey, skipScrollbars } from "./keyboard";
import { SelectEditor } from "./SelectEditor";
import type { RowTone } from "./types";
import { useDoubleClickEdit } from "./use-double-click-edit";

ModuleRegistry.registerModules([
  CellStyleModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  LocaleModule,
  PinnedRowModule,
  RowStyleModule,
  CustomEditorModule,
  TextEditorModule,
  TooltipModule,
]);

const gridTheme = themeQuartz.withParams({
  browserColorScheme: "inherit",
  fontFamily: "inherit",
  fontSize: 13.5,
  headerFontSize: 12,
  headerFontWeight: 500,
  backgroundColor: "var(--card)",
  foregroundColor: "var(--foreground)",
  accentColor: "var(--brand)",
  borderColor: "var(--border)",
  headerBackgroundColor: "var(--muted)",
  headerTextColor: "var(--muted-foreground)",
  headerColumnResizeHandleColor: "var(--input)",
  rowHoverColor: "var(--accent)",
  wrapperBorder: false,
  wrapperBorderRadius: 0,
  cellHorizontalPadding: 14,
  headerHeight: 38,
  rowHeight: 44,
  pinnedRowBackgroundColor: "var(--muted)",
  pinnedRowBorder: true,
  autoHeightMinBodyHeight: 0,
  cellEditingBorder: { color: "var(--brand)", width: 1.5 },
  popupShadow: "0 10px 30px -10px rgb(0 0 0 / 0.25)",
});

/** What the grid keeps for a row. The content of the cells comes from the page, not from here. */
export interface GridRowRef {
  id: string;
  tone?: RowTone;
  /** The values that the editors start with, by column key. */
  values: Record<string, string>;
}

export interface GridColumnSpec {
  key: string;
  title: string;
  align: "left" | "center" | "right";
  width?: number;
  minWidth?: number;
  grow: boolean;
  pinned?: "left" | "right";
  resizable: boolean;
  editable: boolean;
  sort: "asc" | "desc" | null;
  options?: { value: string; label: string }[];
}

export interface GridScroll {
  /** The URL parameters of the list that the user scrolled. */
  search: string;
  top: number;
  left: number;
}

export interface AgGridProps {
  columns: GridColumnSpec[];
  rows: GridRowRef[];
  pinnedTop: GridRowRef[];
  pinnedBottom: GridRowRef[];
  renderCell: (rowId: string, key: string) => ReactNode;
  renderHeader: (key: string) => ReactNode;
  /** The user left the editor of a cell. The text is `null` when Escape closed it. */
  onEdit: (rowId: string, key: string, text: string | null) => void;
  onRowClick?: (rowId: string) => void;
  /** The grid takes the height of its parent and scrolls inside. Otherwise it is as tall as its rows. */
  fill: boolean;
  /** The browser remembers column widths under this key. */
  storageKey?: string;
  /** Lives longer than the grid, so a new grid starts at the same place. */
  scrollRef: RefObject<GridScroll>;
}

type Renderers = Pick<AgGridProps, "renderCell" | "renderHeader">;

/** Cells read their content from here, so new data from the page shows without a refresh of the grid. */
const RenderersContext = createContext<Renderers>({ renderCell: () => null, renderHeader: () => null });

const alignClass = {
  left: "justify-start text-left",
  center: "justify-center text-center",
  right: "justify-end text-right",
};

function getAlign(colDef: ColDef<GridRowRef> | undefined): keyof typeof alignClass {
  const align: unknown = colDef?.context;
  return align === "center" || align === "right" ? align : "left";
}

function CellContent({ data, column, colDef }: CustomCellRendererProps<GridRowRef>) {
  const { renderCell } = use(RenderersContext);

  return (
    <div className={cn("flex h-full w-full min-w-0 items-center leading-normal", alignClass[getAlign(colDef)])}>
      {data && column && renderCell(data.id, column.getColId())}
    </div>
  );
}

function HeaderContent({ column }: CustomHeaderProps<GridRowRef>) {
  const { renderHeader } = use(RenderersContext);

  return (
    <div className={cn("flex h-full w-full min-w-0 items-center", alignClass[getAlign(column.getColDef())])}>
      {renderHeader(column.getColId())}
    </div>
  );
}

const WIDTHS_PREFIX = "grid-widths:";

function readWidths(storageKey: string | undefined): Record<string, number> {
  if (!storageKey) {
    return {};
  }

  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(WIDTHS_PREFIX + storageKey) ?? "{}");
    return typeof saved === "object" && saved !== null
      ? Object.fromEntries(Object.entries(saved).filter(([, width]) => typeof width === "number"))
      : {};
  } catch {
    return {};
  }
}

function saveWidths(storageKey: string, widths: Record<string, number>): void {
  try {
    window.localStorage.setItem(WIDTHS_PREFIX + storageKey, JSON.stringify(widths));
  } catch {
    /* Without storage the widths live until the page closes. */
  }
}

const rowClassRules = {
  "grid-row-draft": ({ data }: { data?: GridRowRef }) => data?.tone === "draft",
  "grid-row-deleted": ({ data }: { data?: GridRowRef }) => data?.tone === "deleted",
  "grid-row-strong": ({ data }: { data?: GridRowRef }) => data?.tone === "strong",
  "grid-row-child": ({ data }: { data?: GridRowRef }) => data?.tone === "child",
};

export default function AgGrid({
  columns,
  rows,
  pinnedTop,
  pinnedBottom,
  renderCell,
  renderHeader,
  onEdit,
  onRowClick,
  fill,
  storageKey,
  scrollRef,
}: AgGridProps) {
  const t = useTranslations("frame");
  const [widths] = useState(() => readWidths(storageKey));
  const hasEditors = columns.some((column) => column.editable);
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<AgGridReact<GridRowRef>>(null);
  const { rememberEditedCell, countClick } = useDoubleClickEdit();

  /** Another list opens in a new grid, so it starts at the top. */
  useLayoutEffect(() => {
    const { search } = window.location;
    if (scrollRef.current.search !== search) {
      scrollRef.current = { search, top: 0, left: 0 };
    }
  }, [scrollRef]);

  /** Another page of rows in the same grid keeps the place. */
  useLayoutEffect(() => {
    scrollRef.current.search = window.location.search;
  });

  const restoreScroll = () => {
    const { top, left } = scrollRef.current;
    containerRef.current?.querySelector(".ag-grid-viewport")?.scrollTo(left, top);
  };

  /** The page makes new column objects on every render. The grid gets new ones only when a column changes. */
  const signature = JSON.stringify(columns);
  const columnDefs = useMemo(
    () =>
      columns.map((column): ColDef<GridRowRef> => {
        const saved = widths[column.key];

        return {
          colId: column.key,
          headerName: column.title,
          context: column.align,
          cellClass: column.align === "right" ? "ag-right-aligned-cell" : undefined,
          headerComponent: HeaderContent,
          cellRenderer: CellContent,
          initialWidth: saved ?? column.width,
          initialFlex: column.grow && saved === undefined ? 1 : undefined,
          minWidth: column.minWidth ?? 60,
          initialPinned: column.pinned,
          resizable: column.resizable,
          sort: column.sort,
          comparator: () => 0,
          suppressHeaderKeyboardEvent: (params) => isNativeHeaderKey(params, !hasEditors),
          suppressKeyboardEvent: (params) => isNativeCellKey(params, !hasEditors),
          suppressMovable: true,
          ...(column.editable && {
            editable: true,
            valueGetter: ({ data }) => data?.values[column.key] ?? "",
            cellEditor: column.options ? SelectEditor : "agTextCellEditor",
            cellEditorPopup: Boolean(column.options),
            cellEditorPopupPosition: "under",
            /** The list handles Enter itself. The grid would close it before the choice is made. */
            suppressKeyboardEvent: (params) =>
              (params.editing && column.options !== undefined && params.event.key === "Enter") ||
              isNativeCellKey(params, false),
            cellEditorParams: column.options && { options: column.options },
          }),
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature],
  );

  const renderers = useMemo(() => ({ renderCell, renderHeader }), [renderCell, renderHeader]);

  const rememberWidths = ({ api, finished, source }: ColumnResizedEvent<GridRowRef>) => {
    if (!storageKey || !finished || (source !== "uiColumnResized" && source !== "autosizeColumns")) {
      return;
    }

    /** A column that still takes the free width has no width of its own to keep. */
    const fixed = api.getColumnState().filter((column) => !column.flex && column.width);
    saveWidths(storageKey, Object.fromEntries(fixed.map((column) => [column.colId, column.width ?? 0])));
  };

  return (
    <RenderersContext value={renderers}>
      <div
        ref={containerRef}
        className={cn("w-full", fill && "h-full [--grid-edge:1.5rem]")}
        onPointerDownCapture={() => rememberEditedCell(gridRef.current?.api)}
      >
        <AgGridReact<GridRowRef>
          ref={gridRef}
          theme={gridTheme}
          themeCssLayer="ag-grid"
          themeStyleContainer={document.body}
          popupParent={document.body}
          /* The buttons in the headers have their own names, so the grid adds no text about sorting. */
          localeText={{ ariaInputEditor: t("cellEditor"), ariaSortableColumn: "" }}
          domLayout={fill ? "normal" : "autoHeight"}
          columnDefs={columnDefs}
          rowData={rows}
          pinnedTopRowData={pinnedTop}
          pinnedBottomRowData={pinnedBottom}
          getRowId={({ data }) => data.id}
          rowClass={onRowClick ? "grid-row-clickable" : undefined}
          rowClassRules={rowClassRules}
          onRowClicked={
            onRowClick
              ? ({ data, event }) => {
                  if (data && !isOnControl(event?.target ?? null)) {
                    onRowClick(data.id);
                  }
                }
              : undefined
          }
          onColumnResized={rememberWidths}
          onGridReady={() => skipScrollbars(containerRef.current)}
          onFirstDataRendered={restoreScroll}
          onBodyScroll={({ top, left }) => {
            scrollRef.current = { ...scrollRef.current, top, left };
          }}
          readOnlyEdit
          suppressClickEdit
          onCellClicked={hasEditors ? countClick : undefined}
          stopEditingWhenCellsLoseFocus
          onCellEditingStopped={({ data, column, newValue }: CellEditingStoppedEvent<GridRowRef, string | null>) => {
            if (data) {
              onEdit(data.id, column.getColId(), newValue === undefined ? null : (newValue ?? ""));
            }
          }}
          ensureDomOrder
          /* The Tab key finds only the links and buttons that are drawn. */
          suppressColumnVirtualisation
          /* Rows of a read-only grid are not stops of the Tab key: only the links and buttons in them are. */
          tabIndex={hasEditors ? 0 : -1}
          focusGridInnerElement={(params) => !params.fromBottom && focusFirstControl(containerRef.current)}
          suppressCellFocus={!hasEditors}
          tooltipShowDelay={0}
          enableCellTextSelection={!hasEditors}
          suppressNoRowsOverlay
          suppressDragLeaveHidesColumns
          animateRows={false}
        />
      </div>
    </RenderersContext>
  );
}
