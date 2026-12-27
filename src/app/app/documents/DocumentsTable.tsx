"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { DocumentTypeLabel } from "@/components/DocumentTypeLabel";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import type { ServerRows } from "@/components/grid/use-server-rows";
import { TextLink } from "@/components/TextLink";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { TruncatedText } from "@/components/TruncatedText";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { type DocumentSection, documentHref } from "@/lib/document-sections";
import { toDecimal } from "@/lib/money";
import type { DocumentListRow } from "@/server/document-list";

interface DocumentsTableProps {
  section: DocumentSection;
  list: ServerRows<DocumentListRow>;
  /** URL of this list with its filters, so the document can lead back to it. */
  listHref: string;
  /** Shown in the empty state when a period is chosen. */
  onShowAllTime?: () => void;
}

/** Cash adjustments have no counterparty, so they show their cash account. */
const getCounterpartyText = (row: DocumentListRow): string | null =>
  row.type === "cash_adjustment" ? row.cashAccountName : row.counterpartyName;

const getWarehouseText = (row: DocumentListRow): string | null =>
  row.type === "transfer" ? `${row.warehouseName} → ${row.targetWarehouseName}` : row.warehouseName;

const renderText = (text: string | null) => text && <TruncatedText text={text} />;

export function DocumentsTable({ section, list, listHref, onShowAllTime }: DocumentsTableProps) {
  const t = useTranslations("documentList");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const router = useRouter();
  const buildHref = (row: DocumentListRow) => documentHref(row.id, listHref);

  const columns: GridColumn<DocumentListRow>[] = [
    {
      key: "date",
      title: t("columns.date"),
      width: 162,
      card: "subtitle",
      render: (row) => (row.date ? formatDateTime(new Date(row.date), timeZone) : td("noDate")),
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
      minWidth: 200,
      grow: true,
      render: (row) =>
        row.comment && <TruncatedText text={row.comment} hint={row.comment} className="text-muted-foreground" />,
    },
  );

  return (
    <DataGrid
      fill
      storageKey={`documents-${section.key}`}
      server={list}
      columns={columns}
      rowTone={(row) => (row.status === "posted" ? undefined : row.status)}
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
    />
  );
}
