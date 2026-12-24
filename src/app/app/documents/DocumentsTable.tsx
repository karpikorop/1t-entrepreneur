"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { DocumentTypeLabel } from "@/components/DocumentTypeLabel";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { TextLink } from "@/components/TextLink";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { formatDateTime } from "@/lib/dates";
import { type DocumentSection, documentHref } from "@/lib/document-sections";
import { PAGE_SIZE } from "@/lib/list-params";
import { toDecimal } from "@/lib/money";
import type { DocumentListRow } from "@/server/document-list";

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
const getCounterpartyText = (row: DocumentListRow): string | null =>
  row.type === "cash_adjustment" ? row.cashAccountName : row.counterpartyName;

const getWarehouseText = (row: DocumentListRow): string | null =>
  row.type === "transfer" ? `${row.warehouseName} → ${row.targetWarehouseName}` : row.warehouseName;

const getRowId = (row: DocumentListRow): string => row.id;

const renderText = (text: string | null) => text && <span className="block truncate">{text}</span>;

export function DocumentsTable({
  section,
  rows,
  total,
  page,
  fetching,
  listHref,
  onPageChange,
  onShowAllTime,
}: DocumentsTableProps) {
  const t = useTranslations("documentList");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const router = useRouter();
  const buildHref = (row: DocumentListRow) => documentHref(row.id, listHref);

  const columns: GridColumn<DocumentListRow>[] = [
    {
      key: "date",
      title: t("columns.date"),
      width: 172,
      card: "subtitle",
      render: (row) => (
        <span className="tabular-nums">{row.date ? formatDateTime(row.date, timeZone) : td("noDate")}</span>
      ),
    },
    {
      key: "number",
      title: t("columns.number"),
      width: 100,
      card: "subtitle",
      render: (row) => <TextLink href={buildHref(row)}>{row.number}</TextLink>,
    },
    {
      key: "type",
      title: t("columns.type"),
      width: 170,
      card: "title",
      render: (row) => <DocumentTypeLabel type={row.type} />,
    },
  ];

  if (section.counterpartyRole) {
    columns.push({
      key: "counterpartyName",
      title: t("columns.counterparty"),
      card: "text",
      minWidth: 180,
      grow: true,
      render: (row) => renderText(getCounterpartyText(row)),
    });
  }
  if (section.hasWarehouse) {
    columns.push({
      key: "warehouseName",
      title: t("columns.warehouse"),
      card: "text",
      width: 170,
      grow: !section.counterpartyRole,
      render: (row) => renderText(getWarehouseText(row)),
    });
  }

  columns.push(
    {
      key: "total",
      title: t("columns.total"),
      width: 120,
      align: "right",
      card: "aside",
      render: (row) => !toDecimal(row.total).isZero() && <Amount value={row.total} className="font-medium" />,
    },
    {
      key: "status",
      title: t("columns.status"),
      width: 130,
      card: "subtitle",
      render: (row) => <DocumentStatusBadge type={row.type} status={row.status} />,
    },
    {
      key: "comment",
      title: t("columns.comment"),
      width: 200,
      render: (row) =>
        row.comment && (
          <Tooltip label={row.comment}>
            <span className="block truncate text-muted-foreground">{row.comment}</span>
          </Tooltip>
        ),
    },
  );

  return (
    <DataGrid
      fill
      storageKey={`documents-${section.key}`}
      rows={rows}
      getRowId={getRowId}
      columns={columns}
      rowTone={(row) => (row.status === "posted" ? undefined : row.status)}
      fetching={fetching}
      onRowClick={(row) => router.push(buildHref(row))}
      empty={
        <>
          {t(onShowAllTime ? "empty" : "emptyAllTime")}
          {onShowAllTime && (
            <Button variant="outline" size="sm" onClick={onShowAllTime}>
              {t("allTime")}
            </Button>
          )}
        </>
      }
      paging={{
        page,
        pageSize: PAGE_SIZE,
        total,
        text: (range) => t("pagination", range),
        onChange: onPageChange,
      }}
    />
  );
}
