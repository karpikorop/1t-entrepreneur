"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { SortPicker } from "@/components/SortPicker";
import { TextLink } from "@/components/TextLink";
import { TruncatedText } from "@/components/TruncatedText";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { PAGE_SIZE } from "@/lib/list-params";
import { formatReportValue, type ReportColumn, type ReportData, type ReportRow } from "@/lib/report";
import type { TableSort } from "@/lib/table-params";
import { cn } from "@/lib/utils";
import type { OpenedRows } from "./useOpenedRows";
import type { RowSelection } from "./useRowSelection";

interface ReportTableProps {
  data: ReportData;
  /** The rows of the shown page. */
  rows: ReportRow[];
  totalRows: number;
  totals: Record<string, string>;
  opened: OpenedRows;
  sort: TableSort | null;
  page: number;
  fetching: boolean;
  /** Adds a first column with a checkbox in each main row. */
  selection?: RowSelection;
  /** The table takes the rest of the page height. */
  fill: boolean;
  /** The browser remembers column widths under this key. */
  storageKey: string;
  /** Tells the report with one set of filters from the same report with another. */
  listKey: string;
  onSort: (sort: TableSort | null) => void;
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

const toFixedLine = (row: ReportRow): TableLine => ({ id: `fixed-${row.id}`, kind: "fixed", row });

/** The next sort after a click on a column: ascending, then descending, then none. */
function getNextSort(current: TableSort | null, accessor: string): TableSort | null {
  if (current?.accessor !== accessor) {
    return { accessor, desc: false };
  }
  return current.desc ? null : { accessor, desc: true };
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
  listKey,
  onSort,
  onToggle,
  onPageChange,
}: ReportTableProps) {
  const t = useTranslations("reports");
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
      sortable: data.sortable,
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
    ...data.columns.map((column): GridColumn<TableLine> => ({
      key: column.key,
      title: column.title,
      sortable: data.sortable,
      align: column.kind === "text" ? "left" : "right",
      minWidth: getColumnWidth(column, data.rows),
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

  const selectAll = selection && {
    checked: selection.state === "all",
    indeterminate: selection.state === "some",
  };

  if (selection) {
    columns.unshift({
      key: SELECTION_KEY,
      title: t("pick.selectRow"),
      header: <Checkbox aria-label={t("pick.selectAll")} {...selectAll} onCheckedChange={selection.toggleAll} />,
      width: 46,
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
            <SortPicker
              clearable
              columns={[
                { value: LABEL_KEY, label: data.labelTitle },
                ...data.columns.map((column) => ({ value: column.key, label: column.title })),
              ]}
              sort={sort}
              onChange={onSort}
            />
          )}
          {selection && selectAll && (
            <LabeledCheckbox label={t("pick.selectAll")} {...selectAll} onChange={selection.toggleAll} />
          )}
        </div>
      )}

      <DataGrid<TableLine>
        fill={fill}
        className={fill ? undefined : "md:overflow-hidden md:rounded-xl md:border"}
        storageKey={storageKey}
        listKey={listKey}
        rows={lines}
        columns={columns}
        sort={sort}
        onSort={(key) => onSort(getNextSort(sort, key))}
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
