"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Combobox } from "@/components/form/Combobox";
import { ColumnHeader } from "@/components/grid/ColumnHeader";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { TextLink } from "@/components/TextLink";
import { TruncatedText } from "@/components/TruncatedText";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { PAGE_SIZE } from "@/lib/list-params";
import { formatReportValue, type ReportColumn, type ReportData, type ReportRow } from "@/lib/report";
import { cn } from "@/lib/utils";
import type { ReportSort } from "./rows";
import type { OpenedRows } from "./useOpenedRows";
import type { RowSelection } from "./useRowSelection";

interface ReportTableProps {
  data: ReportData;
  /** The rows of the shown page. */
  rows: ReportRow[];
  totalRows: number;
  totals: Record<string, string>;
  opened: OpenedRows;
  sort: ReportSort | null;
  page: number;
  fetching: boolean;
  /** Adds a first column with a checkbox in each main row. */
  selection?: RowSelection;
  /** The table takes the rest of the page height. */
  fill: boolean;
  /** The browser remembers column widths under this key. */
  storageKey: string;
  onSort: (sort: ReportSort | null) => void;
  onToggle: (row: ReportRow) => void;
  onPageChange: (page: number) => void;
}

/** One line of the table: a row of the report, a row below an opened one, or a fixed row like the totals. */
interface TableLine {
  id: string;
  kind: "main" | "child" | "fixed";
  row: ReportRow;
}

const LABEL_KEY = "label";
const SELECTION_KEY = "selection";

/** The last column has more space at the edge of the table. */
const LAST_COLUMN_SPACE = 10;

const getLineId = (line: TableLine): string => line.id;

const toFixedLine = (row: ReportRow): TableLine => ({ id: `fixed-${row.id}`, kind: "fixed", row });

/** The next sort after a click on a column: ascending, then descending, then none. */
function getNextSort(current: ReportSort | null, key: string): ReportSort | null {
  if (current?.key !== key) {
    return { key, desc: false };
  }
  return current.desc ? null : { key, desc: true };
}

/** Wide enough for the longest value and for the title with its sort arrow. */
function getColumnWidth(column: ReportColumn, rows: ReportRow[]): number {
  const longest = Math.max(0, ...rows.map((row) => formatReportValue(column, row.values).length));
  return Math.min(230, Math.max(column.title.length * 7 + 46, longest * 8 + 30));
}

/** Names of documents are longer than names of goods and people. */
const getLabelWidth = (rows: ReportRow[]): number =>
  Math.min(460, Math.max(240, ...rows.map((row) => row.label.length * 7.5 + 40)));

export function ReportTable({
  data,
  rows,
  totalRows,
  totals,
  opened,
  sort,
  page,
  fetching,
  selection,
  fill,
  storageKey,
  onSort,
  onToggle,
  onPageChange,
}: ReportTableProps) {
  const t = useTranslations("reports");
  const tc = useTranslations("catalogs");
  const hasExpandable = data.rows.some((row) => row.expandable);

  const lines = rows.flatMap((row): TableLine[] => {
    const below = opened[row.id];
    return [
      { id: row.id, kind: "main", row },
      ...(Array.isArray(below)
        ? below.map((child): TableLine => ({ id: `${row.id}-${child.id}`, kind: "child", row: child }))
        : []),
    ];
  });

  const getColumnSort = (key: string): "asc" | "desc" | null => {
    if (sort?.key !== key) {
      return null;
    }
    return sort.desc ? "desc" : "asc";
  };

  const renderHeader = (key: string, title: string) => (
    <ColumnHeader
      title={title}
      sort={getColumnSort(key)}
      onSort={data.sortable ? () => onSort(getNextSort(sort, key)) : undefined}
      isFiltered={false}
    />
  );

  const renderArrow = ({ kind, row }: TableLine) => {
    const below = opened[row.id];
    const isOpened = below !== undefined;
    /** A row that turned out to have no rows below it loses its arrow. */
    const isExpandable = kind === "main" && row.expandable && !(Array.isArray(below) && below.length === 0);

    if (!isExpandable) {
      return hasExpandable && <span className={cn("shrink-0 max-md:hidden", kind === "child" ? "w-10" : "w-6")} />;
    }

    return (
      <button
        type="button"
        aria-label={t(isOpened ? "collapse" : "expand")}
        aria-expanded={isOpened}
        onClick={() => onToggle(row)}
        className="relative -ml-1 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none after:absolute after:-inset-2 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 md:size-6 md:after:hidden [&_svg]:size-4"
      >
        {below === "loading" ? <Spinner className="size-3.5" /> : isOpened ? <ChevronDown /> : <ChevronRight />}
      </button>
    );
  };

  const columns: GridColumn<TableLine>[] = [
    {
      key: LABEL_KEY,
      title: data.labelTitle,
      header: renderHeader(LABEL_KEY, data.labelTitle),
      sort: getColumnSort(LABEL_KEY),
      width: hasExpandable ? 400 : getLabelWidth(data.rows),
      pinned: "left",
      card: "title",
      render: (line) => (
        <span className="flex min-w-0 items-center gap-1">
          {renderArrow(line)}
          {line.row.href ? (
            <TextLink href={line.row.href} className="min-w-0">
              <TruncatedText text={line.row.label} />
            </TextLink>
          ) : (
            <TruncatedText text={line.row.label} />
          )}
        </span>
      ),
    },
    ...data.columns.map((column, index): GridColumn<TableLine> => ({
      key: column.key,
      title: column.title,
      header: renderHeader(column.key, column.title),
      sort: getColumnSort(column.key),
      align: column.kind === "text" ? "left" : "right",
      minWidth: getColumnWidth(column, data.rows) + (index === data.columns.length - 1 ? LAST_COLUMN_SPACE : 0),
      grow: true,
      card: column.kind === "text" ? "subtitle" : undefined,
      render: ({ row }) => (
        <TruncatedText
          text={formatReportValue(column, row.values)}
          className={column.kind === "text" ? undefined : "tabular-nums"}
        />
      ),
      renderCard: ({ row }) => formatReportValue(column, row.values),
    })),
  ];

  const selectionState = selection && { none: false, some: "indeterminate" as const, all: true }[selection.state];

  if (selection) {
    columns.unshift({
      key: SELECTION_KEY,
      title: t("pick.selectRow"),
      header: (
        <Checkbox aria-label={t("pick.selectAll")} checked={selectionState} onCheckedChange={selection.toggleAll} />
      ),
      width: 56,
      align: "center",
      pinned: "left",
      resizable: false,
      screenOnly: true,
      card: "aside",
      render: ({ kind, row }) =>
        kind === "main" && (
          <Checkbox
            aria-label={t("pick.selectRow")}
            checked={selection.ids.has(row.id)}
            onCheckedChange={() => selection.toggle(row.id)}
          />
        ),
    });
  }

  const pinnedBottom = [
    ...(data.hasTotals && totalRows > 0 ? [{ id: "totals", label: t("total"), values: totals }] : []),
    ...data.after,
  ].map(toFixedLine);

  return (
    <>
      {totalRows > 0 && (data.sortable || selection) && (
        <div className="flex flex-col gap-2 md:hidden">
          {data.sortable && (
            <div className="flex gap-2">
              <Combobox
                prefix={tc("sort")}
                className="flex-1"
                clearable
                options={[
                  { value: LABEL_KEY, label: data.labelTitle },
                  ...data.columns.map((column) => ({ value: column.key, label: column.title })),
                ]}
                value={sort?.key ?? null}
                onChange={(key) => onSort(key ? { key, desc: false } : null)}
              />
              {sort && (
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={tc(sort.desc ? "sortDescending" : "sortAscending")}
                  onClick={() => onSort({ ...sort, desc: !sort.desc })}
                >
                  {sort.desc ? <ArrowDown /> : <ArrowUp />}
                </Button>
              )}
            </div>
          )}
          {selection && (
            <LabeledCheckbox
              label={t("pick.selectAll")}
              checked={selectionState ?? false}
              onChange={selection.toggleAll}
            />
          )}
        </div>
      )}

      <DataGrid<TableLine>
        fill={fill}
        className={fill ? undefined : "md:overflow-hidden md:rounded-xl md:border"}
        storageKey={storageKey}
        rows={lines}
        getRowId={getLineId}
        columns={columns}
        pinnedTop={data.before.map(toFixedLine)}
        pinnedBottom={pinnedBottom}
        rowTone={({ kind }) => (kind === "main" ? undefined : kind === "child" ? "child" : "strong")}
        empty={t("empty")}
        fetching={fetching}
        paging={
          totalRows > PAGE_SIZE
            ? {
                page,
                pageSize: PAGE_SIZE,
                total: totalRows,
                text: (range) => t("pagination", range),
                onChange: onPageChange,
              }
            : undefined
        }
      />
    </>
  );
}
