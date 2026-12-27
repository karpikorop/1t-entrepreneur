"use client";

import { ArchiveRestore, Copy, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn, GridFilter, SortDirection } from "@/components/grid/types";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { SearchInput } from "@/components/SearchInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toDecimal } from "@/lib/money";
import { CellValue } from "./CellValue";
import { type RowAction, RowButtons, RowMenu } from "./RowActions";
import type { CatalogColumn } from "./types";
import type { CatalogList } from "./use-catalog-list";
import { type SaveCell, useCellEdits } from "./use-cell-edits";

interface CatalogTableProps<T> {
  /** The browser remembers column widths under this key. */
  storeColumnsKey: string;
  list: CatalogList<T>;
  /** The order that the server gives without a choice of the user. */
  defaultSort: { accessor: string; direction: SortDirection };
  /** The first column and the row buttons stay in place when the table scrolls sideways. */
  columns: CatalogColumn<T>[];
  searchPlaceholder: string;
  /** Offers to show archived rows. With them the table gets a column that tells them apart. */
  hasArchive: boolean;
  /** Without it all cells are read-only. */
  onCellSave?: SaveCell<T>;
  /** Archived rows get the restore button instead of the delete button. */
  isArchived: (row: T) => boolean;
  onEdit: (row: T) => void;
  /** Without it rows have no copy button. */
  onCopy?: (row: T) => void;
  onDelete: (row: T) => void;
  onRestore: (row: T) => void;
}

const ACTION_WIDTH = 28;

/** A catalog list with search, sorting and filters, cells that are edited in place, and row buttons. */
export function CatalogTable<T extends { id: string }>({
  storeColumnsKey,
  list,
  defaultSort,
  columns,
  searchPlaceholder,
  hasArchive,
  onCellSave,
  isArchived,
  onEdit,
  onCopy,
  onDelete,
  onRestore,
}: CatalogTableProps<T>) {
  const t = useTranslations("catalogs");
  const { getValue, getFailedEdit, saveCell } = useCellEdits(onCellSave);

  const yesNoFilter: GridFilter = {
    kind: "select",
    options: [
      { value: "yes", label: t("yes") },
      { value: "no", label: t("no") },
    ],
  };

  const buildFilter = ({ kind, options }: CatalogColumn<T>): GridFilter | undefined => {
    switch (kind) {
      case "text":
      case "number":
        return { kind };
      case "select":
        return { kind, options };
      case "boolean":
        return yesNoFilter;
      case "date":
        return undefined;
    }
  };

  const isEditable = (column: CatalogColumn<T>): boolean =>
    onCellSave !== undefined && column.editable !== false && column.kind !== "date" && column.kind !== "boolean";

  /** The text that the editor of a cell starts with. */
  const getEditorText = (row: T, column: CatalogColumn<T>): string => {
    const value = getValue(row, column) ?? "";
    return (
      getFailedEdit(row, column)?.text ?? (value && column.kind === "number" ? toDecimal(value).toString() : value)
    );
  };

  const getActions = (row: T): RowAction[] => [
    ...(onCopy ? [{ label: t("actions.copy"), icon: <Copy />, onClick: () => onCopy(row) }] : []),
    { label: t("actions.edit"), icon: <Pencil />, onClick: () => onEdit(row) },
    isArchived(row)
      ? { label: t("actions.restore"), icon: <ArchiveRestore />, onClick: () => onRestore(row) }
      : { label: t("actions.delete"), icon: <Trash2 />, destructive: true, onClick: () => onDelete(row) },
  ];

  /** The first column is fixed in place, so another one has to take the free width. */
  const widest = columns.slice(1).findLast((column) => column.kind === "text") ?? columns.at(-1);

  const gridColumns = columns.map((column, index): GridColumn<T> => {
    const { accessor, title, kind } = column;
    const isFirst = index === 0;

    return {
      key: accessor,
      title,
      sortable: true,
      defaultSort: accessor === defaultSort.accessor ? defaultSort.direction : undefined,
      filter: buildFilter(column),
      width: isFirst ? 290 : column.width,
      minWidth: column === widest ? column.width : undefined,
      align: kind === "number" ? "right" : "left",
      grow: column === widest,
      pinned: isFirst ? "left" : undefined,
      card: isFirst ? "title" : kind === "date" ? "hidden" : undefined,
      edit: isEditable(column)
        ? {
            value: (row) => getEditorText(row, column),
            options: kind === "select" ? column.options : undefined,
          }
        : undefined,
      render: (row) => {
        const failed = getFailedEdit(row, column);
        const value = getValue(row, column);
        if (!failed && !value && kind !== "boolean") {
          return null;
        }

        const hint = isEditable(column) ? null : (column.tooltip?.(row) ?? column.readOnlyHint);
        const content = <CellValue column={column} value={value} failed={failed} hint={hint} />;

        return isFirst ? <div className="min-w-0 font-medium">{content}</div> : content;
      },
    };
  });

  if (list.showArchived) {
    gridColumns.splice(1, 0, {
      key: "archived",
      title: t("archived"),
      width: 110,
      sortable: true,
      filter: yesNoFilter,
      render: (row) => isArchived(row) && <Badge>{t("yes")}</Badge>,
    });
  }

  gridColumns.push({
    key: "actions",
    title: t("actions.title"),
    width: (onCopy ? 3 : 2) * ACTION_WIDTH + 28,
    align: "center",
    pinned: "right",
    resizable: false,
    screenOnly: true,
    card: "aside",
    header: <span className="sr-only">{t("actions.title")}</span>,
    render: (row) => <RowButtons actions={getActions(row)} />,
    renderCard: (row) => <RowMenu actions={getActions(row)} />,
  });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <SearchInput
          label={t("search")}
          placeholder={searchPlaceholder}
          query={list.query}
          onSearch={list.search}
          className="md:w-72"
        />
        {hasArchive && (
          <LabeledCheckbox
            label={t("showArchived")}
            checked={list.showArchived}
            onChange={list.setShowArchived}
            className="px-2"
          />
        )}
        {list.isFiltered && (
          <Button size="sm" variant="ghost" onClick={list.resetFilters}>
            {t("resetFilters")}
          </Button>
        )}
      </div>

      <DataGrid<T>
        fill
        /* The saved widths belong to one set of columns: a changed set starts with fresh widths. */
        storageKey={`${storeColumnsKey}:${columns.map((column) => column.accessor).join(",")}`}
        server={list}
        columns={gridColumns}
        empty={t("empty")}
        onCellEdit={(row, accessor, text) => {
          const column = columns.find((item) => item.accessor === accessor);
          if (column) {
            saveCell(row, column, text);
          }
        }}
        onCardClick={onEdit}
      />
    </>
  );
}
