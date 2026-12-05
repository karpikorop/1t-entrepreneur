"use client";

import { ActionIcon, Badge, Button, Group, Select, Stack, Text, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { ArchiveRestore, Copy, Pencil, Trash2 } from "lucide-react";
import type { DataTableColumn } from "mantine-datatable";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Amount } from "@/components/Amount";
import { DataTable } from "@/components/DataTable";
import { EditableCell } from "@/components/EditableCell";
import { toDecimal } from "@/lib/money";
import { isDecimal, toDecimalText } from "@/lib/numbers";
import { type ColumnKind, filterParam, SORT_PARAM, sortValue, type TableState } from "@/lib/table-params";
import { useListNavigation } from "@/lib/use-list-navigation";
import { ColumnFilter } from "./ColumnFilter";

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
  options?: { value: string; label: string; color?: string; hidden?: boolean }[];
  /** How a `number` column shows its value. Without it the number shows as it is. */
  format?: "money" | "price" | "quantity";
  width?: number;
  /** The title and the cells go to the center. A cell that the user types in keeps its own side. */
  centered?: boolean;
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

const ACTION_WIDTH = 32;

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
  fetching = false,
  onCellSave,
  isArchived,
  onEdit,
  onCopy,
  onDelete,
  onRestore,
}: CatalogTableProps<T>) {
  const t = useTranslations("catalogs");
  const tl = useTranslations("documentList");
  const tv = useTranslations("validation");
  const { pending, setParams } = useListNavigation();

  /** Returns the error text for the cell, or `null` when the value is saved. */
  const save = async (row: T, column: CatalogColumn<T>, value: string): Promise<string | null> => {
    try {
      return (await onCellSave?.(row, column.accessor, value)) ? null : t("saveFailed");
    } catch {
      return t("saveFailed");
    }
  };

  const saveTyped = async (row: T, column: CatalogColumn<T>, text: string): Promise<string | null> => {
    if (column.kind !== "number") {
      return column.required && !text.trim() ? tv("required") : save(row, column, text.trim());
    }

    const current = column.value(row);
    if (!text.trim()) {
      if (column.required) return tv("required");
      return current ? save(row, column, "") : null;
    }

    const value = toDecimalText(text);
    if (!isDecimal(value)) return tv("invalidNumber");

    return current && toDecimal(current).eq(value) ? null : save(row, column, value);
  };

  const saveOption = async (row: T, column: CatalogColumn<T>, value: string | null) => {
    if (value === column.value(row) || (!value && column.required)) return;

    const error = await save(row, column, value ?? "");
    if (error) notifications.show({ color: "red", message: error });
  };

  const cell = (row: T, column: CatalogColumn<T>): ReactNode => {
    const value = column.value(row);
    const editable = Boolean(onCellSave) && column.editable !== false && column.kind !== "date";

    if (column.kind === "boolean") {
      const isYes = value === "true";

      return (
        <Badge variant="light" color={isYes ? undefined : "gray"} mx={8}>
          {t(isYes ? "yes" : "no")}
        </Badge>
      );
    }

    if (column.kind === "select") {
      if (!editable) {
        const option = column.options?.find((item) => item.value === value);

        if (option?.color) {
          return (
            <Badge variant="light" color={option.color} mx={8}>
              {option.label}
            </Badge>
          );
        }

        return (
          <Tooltip label={column.readOnlyHint} disabled={!column.readOnlyHint} openDelay={300} multiline maw={320}>
            <Text inherit truncate px={8}>
              {option?.label}
            </Text>
          </Tooltip>
        );
      }

      return (
        <Select
          size="xs"
          variant="unstyled"
          aria-label={column.title}
          data={column.options}
          value={value}
          allowDeselect={!column.required}
          rightSection={<></>}
          rightSectionWidth={0}
          styles={{
            input: { paddingInline: 8, fontSize: "inherit", textAlign: column.centered ? "center" : undefined },
          }}
          onChange={(next) => saveOption(row, column, next)}
        />
      );
    }

    const isNumber = column.kind === "number";
    const shown = value && isNumber && column.format ? <Amount value={value} kind={column.format} /> : value;

    if (!editable) {
      const tooltip = column.tooltip?.(row);

      return (
        <Tooltip label={tooltip} disabled={!tooltip} openDelay={300} multiline maw={420}>
          <Text inherit truncate px={8}>
            {shown}
          </Text>
        </Tooltip>
      );
    }

    return (
      <EditableCell
        value={value && isNumber ? toDecimal(value).toString() : (value ?? "")}
        label={column.title}
        align={isNumber ? "right" : "left"}
        onSave={(text) => saveTyped(row, column, text)}
      >
        {shown}
      </EditableCell>
    );
  };

  const rowButton = (label: string, icon: ReactNode, onClick: () => void, color = "gray") => (
    <Tooltip label={label}>
      <ActionIcon variant="subtle" color={color} aria-label={label} onClick={onClick}>
        {icon}
      </ActionIcon>
    </Tooltip>
  );

  const yesNo = [
    { value: "true", label: t("yes") },
    { value: "false", label: t("no") },
  ];

  const hasArchive = Boolean(onDelete || onRestore);
  const actionCount = [onCopy, onEdit, hasArchive].filter(Boolean).length;

  const dataColumns: DataTableColumn<T>[] = columns.map((column, index) => ({
    accessor: column.accessor,
    title: column.title,
    width: column.width,
    textAlign: column.centered || column.kind === "boolean" ? "center" : column.kind === "number" ? "right" : undefined,
    sortable: column.sortable !== false,
    pinned: index === 0 ? "left" : undefined,
    /** The last data column keeps its right border, so it cannot grow over the row buttons. */
    ...(actionCount > 0 && index === columns.length - 1 ? { resizable: false } : {}),
    filtering: column.accessor in state.filters,
    filter:
      column.filterable === false || column.kind === "date"
        ? undefined
        : ({ close }) => (
            <ColumnFilter
              kind={column.kind}
              value={state.filters[column.accessor]}
              options={column.kind === "boolean" ? yesNo : column.options}
              onApply={(value) => {
                setParams({ [filterParam(column.accessor)]: value });
                close();
              }}
            />
          ),
    render: (row) =>
      index > 0 ? (
        cell(row, column)
      ) : (
        <Group gap="xs" wrap="nowrap" miw={260}>
          {cell(row, column)}
          {isArchived?.(row) && (
            <Badge size="xs" color="gray" variant="light">
              {t("archived")}
            </Badge>
          )}
        </Group>
      ),
  }));

  const actionsColumn: DataTableColumn<T> = {
    accessor: "actions",
    title: t("actions.title"),
    width: actionCount * ACTION_WIDTH + 16,
    resizable: false,
    pinned: "right",
    textAlign: "center",
    render: (row) => (
      <Group gap={4} justify="center" wrap="nowrap">
        {onCopy && rowButton(t("actions.copy"), <Copy size={16} />, () => onCopy(row))}
        {onEdit && rowButton(t("actions.edit"), <Pencil size={16} />, () => onEdit(row))}
        {isArchived?.(row)
          ? onRestore && rowButton(t("actions.restore"), <ArchiveRestore size={16} />, () => onRestore(row))
          : onDelete && rowButton(t("actions.delete"), <Trash2 size={16} />, () => onDelete(row), "red")}
      </Group>
    ),
  };

  const filtered = Object.keys(state.filters);

  /** The saved widths belong to one set of columns: a changed set starts with fresh widths and the order from the code. */
  const columnsKey = `${storeColumnsKey}:${columns.map((column) => column.accessor).join(",")}`;

  return (
    <Stack gap="xs">
      {filtered.length > 0 && (
        <Group justify="flex-end">
          <Button
            size="compact-sm"
            variant="subtle"
            onClick={() => setParams(Object.fromEntries(filtered.map((accessor) => [filterParam(accessor), null])))}
          >
            {t("filter.resetAll")}
          </Button>
        </Group>
      )}

      <DataTable<T>
        storeColumnsKey={columnsKey}
        withColumnBorders
        records={rows}
        fetching={fetching || pending}
        minHeight={rows.length ? undefined : 200}
        noRecordsText={t("empty")}
        page={page}
        totalRecords={total}
        recordsPerPage={pageSize}
        onPageChange={(next) => setParams({ page: next > 1 ? String(next) : null })}
        paginationText={({ from, to, totalRecords }) => tl("pagination", { from, to, total: totalRecords })}
        sortStatus={{ columnAccessor: state.sort?.accessor ?? "", direction: state.sort?.desc ? "desc" : "asc" }}
        onSortStatusChange={(sort) =>
          setParams({
            [SORT_PARAM]: sortValue({ accessor: String(sort.columnAccessor), desc: sort.direction === "desc" }),
          })
        }
        columns={actionCount > 0 ? [...dataColumns, actionsColumn] : dataColumns}
      />
    </Stack>
  );
}
