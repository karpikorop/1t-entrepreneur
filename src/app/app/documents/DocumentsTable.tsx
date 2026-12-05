"use client";

import { Anchor, Button, Stack, Text, Tooltip } from "@mantine/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { DataTable } from "@/components/DataTable";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { DocumentTypeBadge } from "@/components/DocumentTypeBadge";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { formatDateTime } from "@/lib/dates";
import { toDecimal } from "@/lib/money";
import { type DocumentSection, documentHref } from "@/lib/document-sections";
import { PAGE_SIZE } from "@/lib/list-params";
import type { DocumentListRow } from "@/server/document-list";
import classes from "./DocumentsTable.module.css";

interface DocumentsTableProps {
  section: DocumentSection;
  rows: DocumentListRow[];
  total: number;
  page: number;
  fetching: boolean;
  /** URL of this list with its filters, so the document can lead back to it. */
  listHref: string;
  onPageChange: (page: number) => void;
  /** Shown in the empty state when a period is chosen. */
  onShowAllTime?: () => void;
}

/** Cash adjustments have no counterparty, so they show their cash account. */
const counterpartyText = (row: DocumentListRow): string | null =>
  row.type === "cash_adjustment" ? row.cashAccountName : row.counterpartyName;

const warehouseText = (row: DocumentListRow): string | null =>
  row.type === "transfer" ? `${row.warehouseName} → ${row.targetWarehouseName}` : row.warehouseName;

export function DocumentsTable({ section, rows, total, page, fetching, listHref, ...handlers }: DocumentsTableProps) {
  const t = useTranslations("documentList");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const router = useRouter();
  const hrefOf = (row: DocumentListRow) => documentHref(row.id, listHref);

  return (
    <DataTable
      withColumnBorders
      storeColumnsKey={`documents-${section.key}`}
      records={rows}
      fetching={fetching}
      minHeight={rows.length ? undefined : 220}
      emptyState={
        <Stack align="center" gap="xs">
          <Text c="dimmed">{handlers.onShowAllTime ? t("empty") : t("emptyAllTime")}</Text>
          {handlers.onShowAllTime && (
            <Button variant="light" size="xs" onClick={handlers.onShowAllTime} style={{ pointerEvents: "all" }}>
              {t("allTime")}
            </Button>
          )}
        </Stack>
      }
      onRowClick={({ record }) => router.push(hrefOf(record))}
      rowClassName={(row) =>
        row.status === "deleted" ? classes.deleted : row.status === "draft" ? classes.draft : undefined
      }
      page={page}
      totalRecords={total}
      recordsPerPage={PAGE_SIZE}
      onPageChange={handlers.onPageChange}
      paginationText={({ from, to, totalRecords }) => t("pagination", { from, to, total: totalRecords })}
      columns={[
        {
          accessor: "date",
          title: t("columns.date"),
          noWrap: true,
          render: (row) =>
            row.date ? (
              formatDateTime(row.date, timeZone)
            ) : (
              <Text component="span" inherit c="dimmed">
                {td("noDate")}
              </Text>
            ),
        },
        {
          accessor: "number",
          title: t("columns.number"),
          render: (row) => (
            <Anchor component={Link} href={hrefOf(row)} inherit onClick={(event) => event.stopPropagation()}>
              {row.number}
            </Anchor>
          ),
        },
        {
          accessor: "type",
          title: t("columns.type"),
          noWrap: true,
          render: (row) => <DocumentTypeBadge type={row.type} />,
        },
        {
          accessor: "counterpartyName",
          title: t("columns.counterparty"),
          hidden: !section.counterpartyRole,
          render: counterpartyText,
        },
        {
          accessor: "warehouseName",
          title: t("columns.warehouse"),
          noWrap: true,
          hidden: !section.hasWarehouse,
          render: warehouseText,
        },
        {
          accessor: "total",
          title: t("columns.total"),
          textAlign: "right",
          noWrap: true,
          render: (row) => !toDecimal(row.total).isZero() && <Amount value={row.total} />,
        },
        {
          accessor: "status",
          title: t("columns.status"),
          noWrap: true,
          render: (row) => <DocumentStatusBadge type={row.type} status={row.status} />,
        },
        {
          accessor: "comment",
          title: t("columns.comment"),
          render: (row) =>
            row.comment && (
              <Tooltip label={row.comment} multiline maw={360}>
                <span className={classes.comment}>{row.comment}</span>
              </Tooltip>
            ),
        },
      ]}
    />
  );
}
