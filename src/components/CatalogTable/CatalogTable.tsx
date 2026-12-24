"use client";

import { ArchiveRestore, Copy, ListFilter, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { Amount } from "@/components/Amount";
import { FormDialog } from "@/components/FormDialog";
import { ColumnHeader } from "@/components/grid/ColumnHeader";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { TruncatedText } from "@/components/TruncatedText";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toDecimal } from "@/lib/money";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import {
  type ColumnKind,
  filterParam,
  SORT_PARAM,
  sortValue,
  type TableSort,
  type TableState,
} from "@/lib/table-params";
import { useListNavigation } from "@/lib/use-list-navigation";
import { ColumnFilter } from "./ColumnFilter";
import { FailedValue } from "./FailedValue";
import { PhoneFilters } from "./PhoneFilters";
import { type RowAction, RowActions } from "./RowActions";

export interface CatalogColumn<T> {
  accessor: string;
  title: string;
  kind: ColumnKind;
  /** The value of the cell: text, a decimal as text, or the value of an option. */
  value: (row: T) => string | null;
  /** More text about the row. A read-only cell shows it when the pointer is over the cell. */
  tooltip?: (row: T) => string | null;
  /**
   * The choices of a `select` column. A choice with a color shows as a badge in a read-only cell.
   * A hidden choice only names the value that a record has: the form does not offer it for a new choice.
   */
  options?: { value: string; label: string; color?: BadgeVariant; hidden?: boolean }[];
  /** How a `number` column shows its value. Without it the number shows as it is. */
  format?: "money" | "price" | "quantity";
  width?: number;
  /** An empty value is not saved. */
  required?: boolean;
  placeholder?: string;
  /** `false` makes the cells read-only. A `date` column is always read-only and has no filter. */
  editable?: boolean;
  /** Tells the user why the field is read-only. */
  readOnlyHint?: string;
  /** `false` keeps the field out of the table, or out of the form. */
  inTable?: boolean;
  inForm?: boolean;
  sortable?: boolean;
  filterable?: boolean;
}

/** A column without its link to a row: enough to build a form field. */
export type CatalogField = Omit<CatalogColumn<never>, "value" | "tooltip"> & {
  /** The accessor of the field whose value shows as the tooltip of this one. */
  tooltipFrom?: string;
};

interface CatalogTableProps<T> {
  /** The browser remembers column widths under this key. */
  storeColumnsKey: string;
  /** The rows of the current page, already sorted and filtered. */
  rows: T[];
  /** The number of rows on all pages. */
  total: number;
  page: number;
  pageSize: number;
  state: TableState;
  /** The first column and the row buttons stay in place when the table scrolls sideways. */
  columns: CatalogColumn<T>[];
  /** The search field over the table. */
  search: ReactNode;
  /** The choice to show archived rows. Without it the table does not offer this choice. */
  showArchived?: boolean;
  fetching?: boolean;
  /** Saves one changed cell. Returns `false` when the value is not saved. Without it all cells are read-only. */
  onCellSave?: (row: T, accessor: string, value: string) => Promise<boolean>;
  /** Archived rows get a badge and the restore button instead of the delete button. */
  isArchived?: (row: T) => boolean;
  /** Each row button shows only when its handler is given. */
  onEdit?: (row: T) => void;
  onCopy?: (row: T) => void;
  onDelete?: (row: T) => void;
  onRestore?: (row: T) => void;
}

/** The place of a column in the card on a phone. The other kinds show with their titles. */
const cardPlaces: Partial<Record<ColumnKind, GridColumn<never>["card"]>> = { date: "hidden" };

const ACTION_WIDTH = 28;
const ACTIONS_KEY = "actions";

/** Values that are on their way to the server, by row and column. */
type Drafts = Record<string, string>;

const noDrafts: Drafts = {};

/** A typed value that is not saved. The cell keeps it, so the user can correct it. */
interface FailedEdit {
  text: string;
  error: string;
  /** The value of the record at that moment. After another change of the record the typed value is old. */
  saved: string | null;
}

/**
 * A catalog list with cells that are edited in place, row buttons, and sorting and filters in the URL.
 * The table only reports what the user chose: the page loads the rows for that choice.
 */
export function CatalogTable<T extends { id: string }>({
  storeColumnsKey,
  rows,
  total,
  page,
  pageSize,
  state,
  columns,
  search,
  showArchived,
  fetching = false,
  onCellSave,
  isArchived,
  onEdit,
  onCopy,
  onDelete,
  onRestore,
}: CatalogTableProps<T>) {
  const t = useTranslations("catalogs");
  const tf = useTranslations("frame");
  const tl = useTranslations("documentList");
  const tv = useTranslations("validation");
  const { pending, setParams } = useListNavigation();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [drafts, addDraft] = useOptimistic(noDrafts, (current: Drafts, added: Drafts) => ({ ...current, ...added }));

  const [failedEdits, setFailedEdits] = useState<Record<string, FailedEdit | undefined>>({});

  const getCellKey = (row: T, accessor: string) => `${row.id}:${accessor}`;
  const getValue = (row: T, column: CatalogColumn<T>): string | null =>
    drafts[getCellKey(row, column.accessor)] ?? column.value(row);

  const isEditable = (column: CatalogColumn<T>): boolean =>
    onCellSave !== undefined && column.editable !== false && column.kind !== "date" && column.kind !== "boolean";

  const validate = (column: CatalogColumn<T>, text: string): string | null => {
    if (!text.trim()) {
      return column.required ? tv("required") : null;
    }
    return column.kind === "number" && !isDecimal(toDecimalText(text)) ? tv("invalidNumber") : null;
  };

  const getFailedEdit = (row: T, column: CatalogColumn<T>): FailedEdit | undefined => {
    const failed = failedEdits[getCellKey(row, column.accessor)];
    return failed?.saved === column.value(row) ? failed : undefined;
  };

  const setFailedEdit = (key: string, failed: FailedEdit | undefined) =>
    setFailedEdits((current) => ({ ...current, [key]: failed }));

  const saveCell = (row: T, accessor: string, text: string | null) => {
    const column = columns.find((item) => item.accessor === accessor);
    if (!column || !onCellSave) {
      return;
    }

    const key = getCellKey(row, accessor);
    const saved = column.value(row);
    /** While another save runs, the saved value is behind the last typed one. */
    const hasDraft = key in drafts;
    const isStillEmpty = !hasDraft && !saved && !text?.trim();
    const error = text === null || isStillEmpty ? null : validate(column, text);

    if (text === null || error) {
      setFailedEdit(key, text !== null && error ? { text, error, saved } : undefined);
      return;
    }

    const value = column.kind === "number" ? toDecimalText(text) : text.trim();
    const isSame = column.kind === "number" && value && saved ? toDecimal(saved).eq(value) : value === (saved ?? "");
    setFailedEdit(key, undefined);
    if (isSame && !hasDraft) {
      return;
    }

    startTransition(async () => {
      addDraft({ [key]: value });

      const isSaved = await onCellSave(row, accessor, value).catch(() => false);
      if (!isSaved) {
        setFailedEdit(key, { text, error: t("saveFailed"), saved });
        toast.error(t("saveFailed"));
      }
    });
  };

  const renderValue = (row: T, column: CatalogColumn<T>): ReactNode => {
    const failed = getFailedEdit(row, column);
    if (failed) {
      const option = column.options?.find((item) => item.value === failed.text);
      return <FailedValue text={option?.label ?? failed.text} error={failed.error} />;
    }

    const value = getValue(row, column);

    if (column.kind === "boolean") {
      return <Badge variant={value === "true" ? "green" : "gray"}>{t(value === "true" ? "yes" : "no")}</Badge>;
    }

    if (column.kind === "number") {
      if (!value) {
        return null;
      }
      return column.format ? (
        <Amount value={value} kind={column.format} />
      ) : (
        <span className="tabular-nums">{value}</span>
      );
    }

    const option = column.kind === "select" ? column.options?.find((item) => item.value === value) : undefined;
    if (option?.color) {
      return <Badge variant={option.color}>{option.label}</Badge>;
    }

    const text = column.kind === "select" ? option?.label : value;
    if (!text) {
      return null;
    }

    const hint = isEditable(column) ? null : (column.tooltip?.(row) ?? column.readOnlyHint);
    return <TruncatedText text={text} hint={hint} />;
  };

  const yesNo = [
    { value: "true", label: t("yes") },
    { value: "false", label: t("no") },
  ];

  /** Without `archived` the choice about archived rows stays as it is. */
  const applyState = (filters: Record<string, string | null>, sort: TableSort | null, archived?: boolean) =>
    setParams({
      ...Object.fromEntries(Object.entries(filters).map(([accessor, value]) => [filterParam(accessor), value])),
      ...(sort && { [SORT_PARAM]: sortValue(sort) }),
      ...(archived !== undefined && { archived: archived ? "1" : null }),
    });
  const applyFilters = (filters: Record<string, string | null>) => applyState(filters, null);
  const applySort = (sort: TableSort) => applyState({}, sort);

  const isFilterable = (column: CatalogColumn<T>): boolean => column.filterable !== false && column.kind !== "date";
  const isSortable = (column: CatalogColumn<T>): boolean => column.sortable !== false;

  const getSort = (column: CatalogColumn<T>): "asc" | "desc" | null => {
    if (state.sort?.accessor !== column.accessor) {
      return null;
    }
    return state.sort.desc ? "desc" : "asc";
  };
  const getFilterOptions = (column: CatalogColumn<T>) => (column.kind === "boolean" ? yesNo : column.options);

  const renderHeader = (column: CatalogColumn<T>) => {
    const { accessor } = column;
    const sort = getSort(column);

    return (
      <ColumnHeader
        title={column.title}
        sort={sort}
        onSort={isSortable(column) ? () => applySort({ accessor, desc: sort === "asc" }) : undefined}
        isFiltered={accessor in state.filters}
        filter={
          isFilterable(column)
            ? (close) => (
                <ColumnFilter
                  kind={column.kind}
                  value={state.filters[accessor]}
                  options={getFilterOptions(column)}
                  onApply={(value) => {
                    applyFilters({ [accessor]: value });
                    close();
                  }}
                />
              )
            : undefined
        }
      />
    );
  };

  const getActions = (row: T): RowAction[] => {
    const actions: RowAction[] = [];

    if (onCopy) {
      actions.push({ label: t("actions.copy"), icon: <Copy />, onClick: () => onCopy(row) });
    }
    if (onEdit) {
      actions.push({ label: t("actions.edit"), icon: <Pencil />, onClick: () => onEdit(row) });
    }
    if (isArchived?.(row)) {
      if (onRestore) {
        actions.push({ label: t("actions.restore"), icon: <ArchiveRestore />, onClick: () => onRestore(row) });
      }
    } else if (onDelete) {
      actions.push({ label: t("actions.delete"), icon: <Trash2 />, destructive: true, onClick: () => onDelete(row) });
    }
    return actions;
  };

  /** The first column is fixed in place, so another one has to take the free width. */
  const widest = columns.slice(1).findLast((column) => column.kind === "text") ?? columns.at(-1);

  const gridColumns = columns.map((column, index): GridColumn<T> => ({
    key: column.accessor,
    title: column.title,
    header: renderHeader(column),
    sort: getSort(column),
    width: index === 0 ? 300 : column.width,
    minWidth: column === widest ? column.width : undefined,
    align: column.kind === "number" ? "right" : "left",
    grow: column === widest,
    pinned: index === 0 ? "left" : undefined,
    card: index === 0 ? "title" : cardPlaces[column.kind],
    edit: isEditable(column)
      ? {
          value: (row) => {
            const failed = getFailedEdit(row, column);
            if (failed) {
              return failed.text;
            }

            const value = getValue(row, column);
            return value && column.kind === "number" ? toDecimal(value).toString() : (value ?? "");
          },
          options: column.kind === "select" ? column.options : undefined,
        }
      : undefined,
    render: (row) =>
      index > 0 ? (
        renderValue(row, column)
      ) : (
        <div className="flex min-w-0 items-center gap-2 font-medium">
          {renderValue(row, column)}
          {isArchived?.(row) && <Badge>{t("archived")}</Badge>}
        </div>
      ),
  }));

  const actionCount = [onCopy, onEdit, onDelete ?? onRestore].filter(Boolean).length;
  if (actionCount > 0) {
    gridColumns.push({
      key: ACTIONS_KEY,
      title: t("actions.title"),
      width: actionCount * ACTION_WIDTH + 28,
      align: "center",
      pinned: "right",
      resizable: false,
      screenOnly: true,
      card: "aside",
      header: <span className="sr-only">{t("actions.title")}</span>,
      render: (row) => <RowActions actions={getActions(row)} />,
    });
  }

  const filtered = Object.keys(state.filters);
  const resetFilters = () => applyFilters(Object.fromEntries(filtered.map((accessor) => [accessor, null])));

  /** The saved widths belong to one set of columns: a changed set starts with fresh widths. */
  const columnsKey = `${storeColumnsKey}:${columns.map((column) => column.accessor).join(",")}`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 md:gap-4 print:hidden">
        <div className="min-w-0 flex-1 md:w-72 md:flex-none">{search}</div>
        {showArchived !== undefined && (
          <LabeledCheckbox
            label={t("showArchived")}
            checked={showArchived}
            onChange={(checked) => applyState({}, null, checked)}
            className="max-md:hidden"
          />
        )}

        <Button variant="outline" onClick={() => setFiltersOpen(true)} className="md:hidden">
          <ListFilter />
          {tf("filters")}
          {filtered.length > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-brand text-[0.6875rem] font-semibold text-white">
              {filtered.length}
            </span>
          )}
        </Button>

        {filtered.length > 0 && (
          <Button size="sm" variant="ghost" onClick={resetFilters} className="max-md:hidden">
            {t("filter.resetAll")}
          </Button>
        )}
      </div>

      <DataGrid<T>
        fill
        storageKey={columnsKey}
        rows={rows}
        getRowId={(row) => row.id}
        columns={gridColumns}
        empty={t("empty")}
        fetching={fetching || pending}
        onCellEdit={saveCell}
        onCardClick={onEdit}
        paging={{
          page,
          pageSize,
          total,
          text: (range) => tl("pagination", range),
          onChange: (next) => setParams({ page: next > 1 ? String(next) : null }),
        }}
      />

      <FormDialog open={filtersOpen} onClose={() => setFiltersOpen(false)} title={tf("filters")}>
        <PhoneFilters
          state={state}
          sortable={columns.filter(isSortable)}
          filterable={columns.filter(isFilterable).map((column) => ({ ...column, options: getFilterOptions(column) }))}
          showArchived={showArchived}
          onApply={applyState}
          onClose={() => setFiltersOpen(false)}
        />
      </FormDialog>
    </>
  );
}
