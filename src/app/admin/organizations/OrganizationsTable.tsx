"use client";

import { DataTable } from "mantine-datatable";
import { useFormatter, useTranslations } from "next-intl";
import type { OrganizationRow } from "../queries";

interface OrganizationsTableProps {
  rows: OrganizationRow[];
}

export function OrganizationsTable({ rows }: OrganizationsTableProps) {
  const t = useTranslations("admin.organizations");
  const format = useFormatter();

  return (
    <DataTable
      withTableBorder
      striped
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
          render: ({ createdAt }) => format.dateTime(createdAt, { dateStyle: "medium" }),
        },
      ]}
    />
  );
}
