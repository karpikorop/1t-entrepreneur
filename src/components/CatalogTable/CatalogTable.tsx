"use client";

import { ArchiveRestore, Copy, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FilterBar } from "@/components/FilterBar";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { SearchInput } from "@/components/SearchInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PAGE_SIZE } from "@/lib/list-params";
import { toDecimal } from "@/lib/money";
import type { Option } from "@/lib/options";
import { buildCatalogHref, type CatalogFilter, type TableSort } from "@/lib/table-params";
import { useListNavigation } from "@/lib/use-list-navigation";
import { CellValue } from "./CellValue";
import { ColumnFilter } from "./ColumnFilter";
import { PhoneFilters } from "./PhoneFilters";
import { type RowAction, RowButtons, RowMenu } from "./RowActions";
import type { CatalogColumn } from "./types";
import { type SaveCell, useCellEdits } from "./use-cell-edits";

interface CatalogTableProps<T> {
  /** The browser remembers column widths under this key. */
  storeColumnsKey: string;
  /** The URL of the page without the choices of the user. */
  path: string;
  filter: CatalogFilter;
  /** The order without a choice of the user. */
  defaultSort: TableSort;
  /** The rows of the current page, already sorted and filtered. */
  rows: T[];
  /** The number of rows on all pages. */
  total: number;
  /** The first column and the row buttons stay in place when the table scrolls sideways. */
  columns: CatalogColumn<T>[];
  searchPlaceholder: string;
  /** Offers to show archived rows. */
  hasArchive: boolean;
  /** Without it all cells are read-only. */
  onCellSave?: SaveCell<T>;
  /** Archived rows get a badge and the restore button instead of the delete button. */
  isArchived: (row: T) => boolean;
  onEdit: (row: T) => void;
  /** Without it rows have no copy button. */
  onCopy?: (row: T) => void;
  onDelete: (row: T) => void;
  onRestore: (row: T) => void;
}

const ACTION_WIDTH = 28;

/**
 * A catalog list with search, sorting and filters in the URL, cells that are edited in place, and row buttons.
 * The table only reports what the user chose: the page loads the rows for that choice.
 */
export function CatalogTable<T extends { id: string }>({
  storeColumnsKey,
  path,
  filter,
  defaultSort,
  rows,
  total,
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
  const tl = useTranslations("documentList");
  const buildHref = (next: CatalogFilter) => buildCatalogHref(path, next);
  const { chosen, pending, change } = useListNavigation(filter, buildHref);
  const { getValue, getFailedEdit, saveCell } = useCellEdits(onCellSave);

  const sort = chosen.sort ?? defaultSort;
  const filteredCount = Object.keys(chosen.filters).length;
  const changeFilter = (patch: Partial<CatalogFilter>) => change({ ...patch, page: 1 });

  const applyColumnFilter = (accessor: string, value: string | null) => {
    const { [accessor]: previous, ...others } = chosen.filters;
    if (value !== (previous ?? null)) {
      changeFilter({ filters: value === null ? others : { ...others, [accessor]: value } });
    }
  };

  const yesNo: Option[] = [
    { value: "true", label: t("yes") },
    { value: "false", label: t("no") },
  ];
  const filterable = columns
    .filter((column) => column.kind !== "date")
    .map(({ accessor, title, kind, options }) => ({
      accessor,
      title,
      kind,
      options: kind === "boolean" ? yesNo : options,
    }));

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
    const columnFilter = filterable.find((item) => item.accessor === accessor);

    return {
      key: accessor,
      title,
      sortable: true,
      isFiltered: accessor in chosen.filters,
      filter:
        columnFilter &&
        ((close) => (
          <ColumnFilter
            kind={kind}
            value={chosen.filters[accessor]}
            options={columnFilter.options}
            onApply={(value) => {
              applyColumnFilter(accessor, value);
              close();
            }}
          />
        )),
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

        return isFirst ? (
          <div className="flex min-w-0 items-center gap-2 font-medium">
            {content}
            {isArchived(row) && <Badge>{t("archived")}</Badge>}
          </div>
        ) : (
          content
        );
      },
    };
  });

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
      <FilterBar
        activeCount={filteredCount}
        search={
          <SearchInput
            label={t("search")}
            placeholder={searchPlaceholder}
            query={chosen.query}
            onSearch={(query) => changeFilter({ query })}
          />
        }
        renderWindow={(close) => (
          <PhoneFilters
            filter={chosen}
            defaultSort={defaultSort}
            sortable={columns.map(({ accessor, title }) => ({ value: accessor, label: title }))}
            filterable={filterable}
            hasArchive={hasArchive}
            onApply={changeFilter}
            onClose={close}
          />
        )}
      >
        {hasArchive && (
          <LabeledCheckbox
            label={t("showArchived")}
            checked={chosen.showArchived}
            onChange={(showArchived) => changeFilter({ showArchived })}
            className="px-2"
          />
        )}
        {filteredCount > 0 && (
          <Button size="sm" variant="ghost" onClick={() => changeFilter({ filters: {} })}>
            {t("filter.resetAll")}
          </Button>
        )}
      </FilterBar>

      <DataGrid<T>
        fill
        /* The saved widths belong to one set of columns: a changed set starts with fresh widths. */
        storageKey={`${storeColumnsKey}:${columns.map((column) => column.accessor).join(",")}`}
        listKey={buildHref(filter)}
        rows={rows}
        columns={gridColumns}
        sort={sort}
        onSort={(accessor) => changeFilter({ sort: { accessor, desc: sort.accessor === accessor && !sort.desc } })}
        empty={t("empty")}
        fetching={pending}
        onCellEdit={(row, accessor, text) => {
          const column = columns.find((item) => item.accessor === accessor);
          if (column) {
            saveCell(row, column, text);
          }
        }}
        onCardClick={onEdit}
        paging={{
          page: filter.page,
          pageSize: PAGE_SIZE,
          total,
          text: (range) => tl("pagination", range),
          onChange: (page) => change({ page }),
        }}
      />
    </>
  );
}
