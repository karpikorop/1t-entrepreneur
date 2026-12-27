"use client";

import { AG_GRID_LOCALE_UA } from "@ag-grid-community/locale";
import {
  type CellEditingStoppedEvent,
  CellStyleModule,
  type ColDef,
  ClientSideRowModelModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  type ColumnResizedEvent,
  EventApiModule,
  type GridApi,
  type GridState,
  GridStateModule,
  InfiniteRowModelModule,
  LocaleModule,
  ModuleRegistry,
  NumberFilterModule,
  PinnedRowModule,
  RowStyleModule,
  ScrollApiModule,
  CustomEditorModule,
  TextEditorModule,
  TextFilterModule,
  themeQuartz,
} from "ag-grid-community";
import { AgGridReact, type CustomCellRendererProps, type CustomHeaderProps } from "ag-grid-react";
import {
  createContext,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  use,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import type { Option } from "@/lib/options";
import type { RowsPage, RowsRequest, TableSort } from "@/lib/table-query";
import { cn } from "@/lib/utils";
import { isOnControl } from "./is-on-control";
import { isNativeCellKey, skipScrollbars } from "./keyboard";
import { createRowLoader } from "./row-loader";
import { SelectEditor } from "./SelectEditor";
import type { GridFilter, RowTone, SortDirection } from "./types";
import { useDoubleClickEdit } from "./use-double-click-edit";
import type { ServerGridHandle } from "./use-server-rows";

ModuleRegistry.registerModules([
  CellStyleModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  ColumnAutoSizeModule,
  EventApiModule,
  GridStateModule,
  InfiniteRowModelModule,
  LocaleModule,
  NumberFilterModule,
  PinnedRowModule,
  RowStyleModule,
  ScrollApiModule,
  CustomEditorModule,
  TextEditorModule,
  TextFilterModule,
]);

const CELL_PADDING = 14;

const ROW_HEIGHT = 44;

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
  rowHeight: ROW_HEIGHT,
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
  hasHeader: boolean;
  sortable: boolean;
  defaultSort?: SortDirection;
  /** The order of rows that the page sorts itself. */
  sort?: SortDirection | null;
  filter?: GridFilter;
  options?: Option[];
}

/** A list that the server sorts and filters. The grid loads its rows in parts when they come into view. */
export interface GridServer {
  loadRows: (request: RowsRequest) => Promise<RowsPage<GridRowRef> | null>;
  total: number | null;
  gridRef: RefObject<ServerGridHandle | null>;
}

export interface AgGridProps {
  columns: GridColumnSpec[];
  /** All rows of the table, when it does not have a server. */
  rows: GridRowRef[];
  server?: GridServer;
  pinnedTop: GridRowRef[];
  pinnedBottom: GridRowRef[];
  renderCell: (rowId: string, key: string) => ReactNode;
  renderHeader: (key: string) => ReactNode;
  onSort?: (sort: TableSort | null) => void;
  /** The text that the editor of a cell starts with. */
  getEditorText: (rowId: string, key: string) => string;
  /** The user left the editor of a cell. The text is `null` when Escape closed it. */
  onEdit: (rowId: string, key: string, text: string | null) => void;
  onRowClick?: (rowId: string) => void;
  /** The grid takes the height of its parent and scrolls inside. Otherwise it is as tall as its rows. */
  fill: boolean;
  /** The browser remembers column widths under this key. */
  storageKey?: string;
  /** Another key means another list: its rows load from the start. */
  listKey: string;
  /** The scroll, the order and the filters that the grid starts with. */
  initialState?: GridState;
  /** The grid is going away. The next grid can start with this state. */
  onClose: (state: GridState) => void;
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
      {data && column ? renderCell(data.id, column.getColId()) : <Skeleton className="h-3 w-3/5" />}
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

const PART_SIZE = 100;

/** After a save the grid loads all kept parts again, so it keeps only the last few. */
const KEPT_PARTS = 5;

const filterButtons = { buttons: ["reset", "apply"], closeOnApply: true };

function buildFilter({ kind, options = [] }: GridFilter): ColDef<GridRowRef> {
  switch (kind) {
    case "text":
      return {
        filter: "agTextColumnFilter",
        filterParams: { ...filterButtons, filterOptions: ["contains", "blank", "notBlank"], maxNumConditions: 1 },
      };
    case "number":
      return {
        filter: "agNumberColumnFilter",
        filterParams: {
          ...filterButtons,
          filterOptions: ["inRange", "greaterThanOrEqual", "lessThanOrEqual", "equals", "blank", "notBlank"],
          allowedCharPattern: "[\\d., ]",
          numberParser: (text: string | null) => {
            const value = toDecimalText(text ?? "");
            return isDecimal(value) ? Number(value) : null;
          },
          maxNumConditions: 1,
        },
      };
    case "select":
      return {
        filter: "agTextColumnFilter",
        filterParams: {
          ...filterButtons,
          filterOptions: [
            "empty",
            ...options.map(({ value, label }) => ({
              displayKey: value,
              displayName: label,
              numberOfInputs: 0,
              /* The grid drops an option without this check, but only the server filters. */
              predicate: () => true,
            })),
          ],
          defaultJoinOperator: "OR",
          maxNumConditions: Math.max(1, options.length),
        },
      };
  }
}

export default function AgGrid({
  columns,
  rows,
  server,
  pinnedTop,
  pinnedBottom,
  renderCell,
  renderHeader,
  onSort,
  getEditorText,
  onEdit,
  onRowClick,
  fill,
  storageKey,
  listKey,
  initialState,
  onClose,
}: AgGridProps) {
  const isServer = server !== undefined;
  const [widths] = useState(() => readWidths(storageKey));
  const hasEditors = columns.some((column) => column.editable);
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<AgGridReact<GridRowRef>>(null);
  /** The grid keeps the scroll in its own state only when it has all rows. */
  const scrollRef = useRef(initialState?.scroll);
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
          sortable: column.sortable,
          ...(isServer ? { initialSort: column.defaultSort } : { sort: column.sort }),
          ...(column.filter && buildFilter(column.filter)),
          ...(column.hasHeader && { headerComponent: HeaderContent }),
          headerClass: column.align === "right" ? "ag-right-aligned-header" : undefined,
          suppressKeyboardEvent: (params) => isNativeCellKey(params, !hasEditors),
          ...(column.editable && {
            editable: true,
            valueGetter: ({ data, context }) => (data ? context.getEditorText(data.id, column.key) : ""),
            cellEditor: "agTextCellEditor",
          }),
          ...(column.editable &&
            column.options && {
              cellEditor: SelectEditor,
              cellEditorParams: { options: column.options },
            }),
        };
      }),
    [shownColumns, widths, hasEditors, edgePadding, isServer],
  );

  const defaultColDef = useMemo(
    (): ColDef<GridRowRef> => ({
      cellRenderer: CellContent,
      comparator: () => 0,
      /* From the headers of a read-only grid the Tab key goes to the links and buttons in the rows. */
      suppressHeaderKeyboardEvent: ({ event }) => !hasEditors && event.key === "Tab",
    }),
    [hasEditors],
  );

  /** Another list gets a new loader, and with it the grid loads everything from the start. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loader = useMemo(() => createRowLoader(), [listKey]);

  /** The grid always calls the newest functions from here. */
  const context = useMemo(() => ({ getEditorText, loadRows: server?.loadRows }), [getEditorText, server?.loadRows]);

  useImperativeHandle(
    server?.gridRef,
    () => ({
      reload: async () => {
        if (gridRef.current?.api) {
          await loader.reload(gridRef.current.api);
        }
      },
      resetFilters: () => gridRef.current?.api.setFilterModel(null),
    }),
    [loader],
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
          localeText={AG_GRID_LOCALE_UA}
          domLayout={fill ? "normal" : "autoHeight"}
          initialState={initialState}
          context={context}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          {...(server
            ? {
                rowModelType: "infinite",
                datasource: loader.datasource,
                cacheBlockSize: PART_SIZE,
                maxBlocksInCache: KEPT_PARTS,
                /* The scrollbar keeps its size while a new order loads. */
                infiniteInitialRowCount: server.total || PART_SIZE,
              }
            : { rowData: rows })}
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
          onSortChanged={({ api, source }) => {
            if (source === "uiColumnSorted") {
              const column = api.getColumnState().find((item) => item.sort);
              onSort?.(column ? { accessor: column.colId, desc: column.sort === "desc" } : null);
            }
          }}
          onColumnResized={rememberWidths}
          onGridReady={({ api }) => {
            skipScrollbars(containerRef.current);
            fillFreeWidth(api);
          }}
          onFirstDataRendered={({ api }) => {
            if (server && initialState?.scroll) {
              api.ensureIndexVisible(Math.round(initialState.scroll.top / ROW_HEIGHT), "top");
            }
          }}
          onBodyScrollEnd={({ top, left }) => {
            scrollRef.current = { top, left };
          }}
          onGridPreDestroyed={({ state }) => onClose({ ...state, scroll: scrollRef.current })}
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
          suppressCellFocus={!hasEditors}
          processRowPostCreate={
            hasEditors
              ? undefined
              : ({ eRow }) => {
                  /* In a read-only row the Tab key stops only on its links and buttons. */
                  eRow.tabIndex = -1;
                }
          }
          enableCellTextSelection={!hasEditors}
          suppressNoRowsOverlay
          suppressMovableColumns
          animateRows={false}
        />
      </div>
    </RenderersContext>
  );
}
