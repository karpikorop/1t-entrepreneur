"use client";

import {
  ActionIcon,
  Anchor,
  Checkbox,
  Group,
  Loader,
  Pagination,
  Paper,
  Table,
  Text,
  UnstyledButton,
} from "@mantine/core";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PAGE_SIZE } from "@/lib/list-params";
import { formatReportValue, type ReportColumn, type ReportData, type ReportRow } from "@/lib/report";
import classes from "./Report.module.css";

/** Rows below the expanded rows, by row id. "loading" until the server gives them. */
export type OpenedRows = Record<string, ReportRow[] | "loading">;

/** The column that orders the rows. "label" is the first column. */
export interface ReportSort {
  key: string;
  desc: boolean;
}

/** The rows that the user chose to print. */
export interface RowSelection {
  ids: ReadonlySet<string>;
  /** How many of the found rows are chosen. */
  state: "none" | "some" | "all";
  onToggle: (rowId: string) => void;
  onToggleAll: () => void;
}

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
  /** Shows a checkbox in each row. */
  selection?: RowSelection;
  onSort: (key: string) => void;
  onToggle: (row: ReportRow) => void;
  onPageChange: (page: number) => void;
}

const cellClass = (column: ReportColumn) => (column.kind === "text" ? classes.text : classes.number);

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
  ...on
}: ReportTableProps) {
  const t = useTranslations("reports");
  const hasExpandable = data.rows.some((row) => row.expandable);

  const header = (key: string, title: string) => {
    if (!data.sortable) {
      return title;
    }

    const Icon = sort?.key === key ? (sort.desc ? ChevronDown : ChevronUp) : null;
    return (
      <UnstyledButton className={classes.sortButton} onClick={() => on.onSort(key)}>
        {title}
        {Icon && <Icon size={14} />}
      </UnstyledButton>
    );
  };

  const labelOf = (row: ReportRow) =>
    row.href ? (
      <Anchor component={Link} href={row.href} inherit>
        {row.label}
      </Anchor>
    ) : (
      row.label
    );

  const cells = (row: ReportRow) =>
    data.columns.map((column) => (
      <Table.Td key={column.key} className={cellClass(column)}>
        {formatReportValue(column, row.values)}
      </Table.Td>
    ));

  const fixedRow = (row: ReportRow) => (
    <Table.Tr key={row.id} className={classes.strong}>
      {selection && <Table.Td />}
      <Table.Td pl={hasExpandable ? 44 : undefined}>{row.label}</Table.Td>
      {cells(row)}
    </Table.Tr>
  );

  const mainRow = (row: ReportRow) => {
    const below = opened[row.id];
    const isOpened = below !== undefined;
    /** A row that turned out to have no rows below it loses its arrow. */
    const expandable = row.expandable && !(Array.isArray(below) && below.length === 0);

    return [
      <Table.Tr key={row.id}>
        {selection && (
          <Table.Td w={1}>
            <Checkbox
              size="xs"
              aria-label={t("filters.selectRow")}
              checked={selection.ids.has(row.id)}
              onChange={() => selection.onToggle(row.id)}
            />
          </Table.Td>
        )}
        <Table.Td>
          <Group gap={6} wrap="nowrap">
            {expandable && (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={t(isOpened ? "collapse" : "expand")}
                onClick={() => on.onToggle(row)}
              >
                {below === "loading" ? <Loader size={12} /> : isOpened ? <ChevronDown /> : <ChevronRight />}
              </ActionIcon>
            )}
            <Text inherit pl={hasExpandable && !expandable ? 28 : undefined}>
              {labelOf(row)}
            </Text>
          </Group>
        </Table.Td>
        {cells(row)}
      </Table.Tr>,
      ...(Array.isArray(below)
        ? below.map((child) => (
            <Table.Tr key={`${row.id}-${child.id}`} className={classes.child}>
              {selection && <Table.Td />}
              <Table.Td pl={44}>{labelOf(child)}</Table.Td>
              {cells(child)}
            </Table.Tr>
          ))
        : []),
    ];
  };

  const from = (page - 1) * PAGE_SIZE + 1;

  return (
    <>
      <Paper radius="md" style={{ overflow: "hidden", opacity: fetching ? 0.6 : 1 }}>
        <Table.ScrollContainer minWidth={640} type="native">
          <Table withColumnBorders highlightOnHover verticalSpacing="xs">
            <Table.Thead>
              <Table.Tr>
                {selection && (
                  <Table.Th w={1}>
                    <Checkbox
                      size="xs"
                      aria-label={t("filters.selectAll")}
                      checked={selection.state === "all"}
                      indeterminate={selection.state === "some"}
                      onChange={selection.onToggleAll}
                    />
                  </Table.Th>
                )}
                <Table.Th>{header("label", data.labelTitle)}</Table.Th>
                {data.columns.map((column) => (
                  <Table.Th key={column.key} className={cellClass(column)}>
                    {header(column.key, column.title)}
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.before.map(fixedRow)}
              {rows.flatMap(mainRow)}
              {totalRows === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={data.columns.length + (selection ? 2 : 1)} ta="center" c="dimmed" py="xl">
                    {t("empty")}
                  </Table.Td>
                </Table.Tr>
              )}
              {data.hasTotals && totalRows > 0 && fixedRow({ id: "totals", label: t("total"), values: totals })}
              {data.after.map(fixedRow)}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>

      {totalRows > PAGE_SIZE && (
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t("pagination", { from, to: Math.min(from + PAGE_SIZE - 1, totalRows), total: totalRows })}
          </Text>
          <Pagination size="sm" value={page} total={Math.ceil(totalRows / PAGE_SIZE)} onChange={on.onPageChange} />
        </Group>
      )}
    </>
  );
}
