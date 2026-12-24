"use client";

import { useTranslations } from "next-intl";
import { DataGrid } from "@/components/grid/DataGrid";
import type { GridColumn } from "@/components/grid/types";
import { useBrowserTimeZone } from "@/components/TimeZoneProvider";
import { formatDate } from "@/lib/dates";
import type { OrganizationRow } from "../queries";

interface OrganizationsTableProps {
  rows: OrganizationRow[];
}

const getRowId = (row: OrganizationRow): string => row.id;

export function OrganizationsTable({ rows }: OrganizationsTableProps) {
  const t = useTranslations("admin.organizations");
  const timeZone = useBrowserTimeZone();

  const columns: GridColumn<OrganizationRow>[] = [
    {
      key: "name",
      title: t("name"),
      minWidth: 220,
      grow: true,
      card: "title",
      render: ({ name }) => <span className="truncate font-medium">{name}</span>,
    },
    { key: "ownerName", title: t("owner"), width: 220, render: ({ ownerName }) => ownerName },
    { key: "ownerEmail", title: t("ownerEmail"), width: 280, render: ({ ownerEmail }) => ownerEmail },
    {
      key: "createdAt",
      title: t("createdAt"),
      width: 140,
      render: ({ createdAt }) => timeZone && formatDate(createdAt, timeZone),
    },
  ];

  return (
    <DataGrid
      fill
      storageKey="admin-organizations"
      rows={rows}
      getRowId={getRowId}
      columns={columns}
      empty={t("empty")}
    />
  );
}
