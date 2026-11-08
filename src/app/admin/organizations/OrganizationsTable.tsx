"use client";

import { useTranslations } from "next-intl";
import { DataTable } from "@/components/DataTable";
import { useBrowserTimeZone } from "@/components/TimeZoneProvider";
import { formatDate } from "@/lib/dates";
import type { OrganizationRow } from "../queries";

interface OrganizationsTableProps {
  rows: OrganizationRow[];
}

export function OrganizationsTable({ rows }: OrganizationsTableProps) {
  const t = useTranslations("admin.organizations");
  const timeZone = useBrowserTimeZone();

  return (
    <DataTable
      storeColumnsKey="admin-organizations"
      minHeight={rows.length ? undefined : 160}
      noRecordsText={t("empty")}
      records={rows}
      columns={[
        { accessor: "name", title: t("name") },
        { accessor: "ownerName", title: t("owner") },
        { accessor: "ownerEmail", title: t("ownerEmail") },
        {
          accessor: "createdAt",
          title: t("createdAt"),
          render: ({ createdAt }) => timeZone && formatDate(createdAt, timeZone),
        },
      ]}
    />
  );
}
