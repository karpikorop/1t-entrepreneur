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
import { ChevronDown, ChevronRight, ChevronsUpDown, ChevronUp } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { PAGE_SIZE } from "@/lib/list-params";
import { formatReportValue, type ReportColumn, type ReportData, type ReportRow } from "@/lib/report";
import classes from "./Report.module.css";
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
  onSort: (key: string) => void;
  onToggle: (row: ReportRow) => void;
  onPageChange: (page: number) => void;
}

const getCellClass = (column: ReportColumn) => (column.kind === "text" ? classes.text : classes.number);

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

  /** The cell of the checkbox column. Rows that the user cannot choose get an empty cell. */
  const renderSelectionCell = (content?: ReactNode) => selection && <Table.Td w={1}>{content}</Table.Td>;

  const renderHeader = (key: string, title: string) => {
    if (!data.sortable) {
      return title;
    }

    const isSorted = sort?.key === key;
    const Icon = isSorted ? (sort.desc ? ChevronDown : ChevronUp) : ChevronsUpDown;
    return (
      <UnstyledButton className={classes.sortButton} onClick={() => on.onSort(key)}>
        {title}
        <Icon size={14} className={isSorted ? undefined : classes.sortIdle} />
      </UnstyledButton>
    );
  };

  const renderLabel = (row: ReportRow) =>
    row.href ? (
      <Anchor component={Link} href={row.href} inherit>
        {row.label}
      </Anchor>
    ) : (
      row.label
    );

  const renderCells = (row: ReportRow) =>
    data.columns.map((column) => (
      <Table.Td key={column.key} className={getCellClass(column)}>
        {formatReportValue(column, row.values)}
      </Table.Td>
    ));

  const renderFixedRow = (row: ReportRow) => (
    <Table.Tr key={row.id} className={classes.strong}>
      {renderSelectionCell()}
      <Table.Td pl={hasExpandable ? 44 : undefined}>{row.label}</Table.Td>
      {renderCells(row)}
    </Table.Tr>
  );

  const renderMainRow = (row: ReportRow) => {
    const below = opened[row.id];
    const isOpened = below !== undefined;
    /** A row that turned out to have no rows below it loses its arrow. */
    const expandable = row.expandable && !(Array.isArray(below) && below.length === 0);

    return [
      <Table.Tr key={row.id}>
        {renderSelectionCell(
          <Checkbox
            size="xs"
            aria-label={t("pick.selectRow")}
            checked={selection?.ids.has(row.id)}
            onChange={() => selection?.toggle(row.id)}
          />,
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
              {renderLabel(row)}
            </Text>
          </Group>
        </Table.Td>
        {renderCells(row)}
      </Table.Tr>,
      ...(Array.isArray(below)
        ? below.map((child) => (
            <Table.Tr key={`${row.id}-${child.id}`} className={classes.child}>
              {renderSelectionCell()}
              <Table.Td pl={44}>{renderLabel(child)}</Table.Td>
              {renderCells(child)}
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
                      aria-label={t("pick.selectAll")}
                      checked={selection.state === "all"}
                      indeterminate={selection.state === "some"}
                      onChange={selection.toggleAll}
                    />
                  </Table.Th>
                )}
                <Table.Th>{renderHeader("label", data.labelTitle)}</Table.Th>
                {data.columns.map((column) => (
                  <Table.Th key={column.key} className={getCellClass(column)}>
                    {renderHeader(column.key, column.title)}
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.before.map(renderFixedRow)}
              {rows.flatMap(renderMainRow)}
              {totalRows === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={data.columns.length + (selection ? 2 : 1)} ta="center" c="dimmed" py="xl">
                    {t("empty")}
                  </Table.Td>
                </Table.Tr>
              )}
              {data.hasTotals && totalRows > 0 && renderFixedRow({ id: "totals", label: t("total"), values: totals })}
              {data.after.map(renderFixedRow)}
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
