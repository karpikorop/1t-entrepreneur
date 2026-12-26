"use client";

import {
  type CellEditingStoppedEvent,
  CellStyleModule,
  type ColDef,
  ClientSideRowModelModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  type ColumnResizedEvent,
  type GridApi,
  type GridStateKey,
  GridStateModule,
  LocaleModule,
  ModuleRegistry,
  PinnedRowModule,
  RowStyleModule,
  CustomEditorModule,
  TextEditorModule,
  themeQuartz,
} from "ag-grid-community";
import { AgGridReact, type CustomCellRendererProps, type CustomHeaderProps } from "ag-grid-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  use,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Option } from "@/lib/options";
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
  GridStateModule,
  LocaleModule,
  PinnedRowModule,
  RowStyleModule,
  CustomEditorModule,
  TextEditorModule,
]);

const CELL_PADDING = 14;

const MIN_WIDTH = 60;

/** The padding of the outer columns, which keeps their text in line with the block around the grid. */
const EDGE_PADDING = { page: 24, block: 20 };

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
  cellHorizontalPadding: CELL_PADDING,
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
  options?: Option[];
}

/** Where the user scrolled to, and in which list. */
export interface GridPlace {
  listKey: string;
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
  listKey: string;
  /** Lives longer than the grid, so a new grid with the same list starts at the same place. */
  placeRef: RefObject<GridPlace | null>;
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

const rowTones: RowTone[] = ["draft", "deleted", "strong", "child"];

const rowClassRules = Object.fromEntries(
  rowTones.map((tone) => [`grid-row-${tone}`, ({ data }: { data?: GridRowRef }) => data?.tone === tone]),
);

/** The grid resets every part of its state that a new state does not have, except for these. */
const keptState: GridStateKey[] = ["columnOrder", "columnPinning", "columnSizing", "columnVisibility", "sort"];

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
  listKey,
  placeRef,
}: AgGridProps) {
  const t = useTranslations("frame");
  const [widths] = useState(() => readWidths(storageKey));
  const hasEditors = columns.some((column) => column.editable);
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<AgGridReact<GridRowRef>>(null);
  const { rememberEditedCell, countClick } = useDoubleClickEdit();

  const edgePadding = fill ? EDGE_PADDING.page : EDGE_PADDING.block;

  /** The page makes new column objects on every render. The grid gets new ones only when a column changes. */
  const [shownColumns, setShownColumns] = useState(columns);
  if (shownColumns !== columns && JSON.stringify(shownColumns) !== JSON.stringify(columns)) {
    setShownColumns(columns);
  }

  const columnDefs = useMemo(
    () =>
      shownColumns.map((column, index): ColDef<GridRowRef> => {
        const saved = widths[column.key];
        const isOuter = index === 0 || index === shownColumns.length - 1;
        const extra = isOuter ? edgePadding - CELL_PADDING : 0;

        return {
          colId: column.key,
          headerName: column.title,
          context: column.align,
          cellClass: column.align === "right" ? "ag-right-aligned-cell" : undefined,
          initialWidth: saved ?? (column.width && column.width + extra),
          initialFlex: column.grow && saved === undefined ? 1 : undefined,
          minWidth: (column.minWidth ?? Math.min(MIN_WIDTH, column.width ?? MIN_WIDTH)) + extra,
          initialPinned: column.pinned,
          resizable: column.resizable,
          sort: column.sort,
          suppressKeyboardEvent: (params) => isNativeCellKey(params, !hasEditors),
          ...(column.editable && {
            editable: true,
            valueGetter: ({ data }) => data?.values[column.key] ?? "",
            cellEditor: "agTextCellEditor",
          }),
          ...(column.editable &&
            column.options && {
              cellEditor: SelectEditor,
              cellEditorParams: { options: column.options },
            }),
        };
      }),
    [shownColumns, widths, hasEditors, edgePadding],
  );

  const defaultColDef = useMemo(
    (): ColDef<GridRowRef> => ({
      headerComponent: HeaderContent,
      cellRenderer: CellContent,
      comparator: () => 0,
      suppressHeaderKeyboardEvent: (params) => isNativeHeaderKey(params, !hasEditors),
    }),
    [hasEditors],
  );

  const renderers = useMemo(() => ({ renderCell, renderHeader }), [renderCell, renderHeader]);

  const rememberWidths = ({ api, finished, source }: ColumnResizedEvent<GridRowRef>) => {
    if (!storageKey || !finished || (source !== "uiColumnResized" && source !== "autosizeColumns")) {
      return;
    }

    /** A column that still takes the free width has no width of its own to keep. */
    const fixed = api.getColumnState().filter((column) => !column.flex && column.width);
    const changed = Object.fromEntries(fixed.map((column) => [column.colId, column.width ?? 0]));
    saveWidths(storageKey, { ...readWidths(storageKey), ...changed });
  };

  /** Saved widths can be too small for this screen. Then the main column takes the rest, so no empty strip stays. */
  const fillFreeWidth = (api: GridApi<GridRowRef>) => {
    const shown = api.getAllDisplayedColumns();
    const width = shown.reduce((total, column) => total + column.getActualWidth(), 0);
    const main = columns.findLast((column) => column.grow);

    if (main && !shown.some((column) => column.getFlex()) && width < (containerRef.current?.clientWidth ?? 0)) {
      api.applyColumnState({ state: [{ colId: main.key, flex: 1 }] });
    }
  };

  return (
    <RenderersContext value={renderers}>
      <div
        ref={containerRef}
        className={cn("w-full", fill && "h-full")}
        style={{ "--grid-edge": `${edgePadding}px` } as CSSProperties}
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
          defaultColDef={defaultColDef}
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
          onGridReady={({ api }) => {
            skipScrollbars(containerRef.current);
            fillFreeWidth(api);
          }}
          onFirstDataRendered={({ api }) => {
            const place = placeRef.current;
            if (place?.listKey === listKey) {
              api.setState({ scroll: { top: place.top, left: place.left } }, keptState);
            }
          }}
          onGridPreDestroyed={({ state }) => {
            placeRef.current = { listKey, top: 0, left: 0, ...state.scroll };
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
          enableCellTextSelection={!hasEditors}
          suppressNoRowsOverlay
          suppressMovableColumns
          animateRows={false}
        />
      </div>
    </RenderersContext>
  );
}
