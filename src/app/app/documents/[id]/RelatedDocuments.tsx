"use client";

import { Anchor, Text } from "@mantine/core";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
import { DataTable } from "@/components/DataTable";
import { DocumentStatusBadge } from "@/components/DocumentStatusBadge";
import { useTimeZone } from "@/components/TimeZoneProvider";
import { formatDateTime } from "@/lib/dates";
import { documentHref } from "@/lib/document-sections";
import type { DocumentRef } from "@/server/document-view";

interface RelatedDocumentsProps {
  base: DocumentRef | null;
  dependents: DocumentRef[];
  back: string | null;
}

/** The base of this document and the documents created on its base. */
export function RelatedDocuments({ base, dependents, back }: RelatedDocumentsProps) {
  const t = useTranslations("document.related");
  const td = useTranslations("documents");
  const timeZone = useTimeZone();
  const rows = [
    ...(base ? [{ ...base, link: t("base") }] : []),
    ...dependents.map((document) => ({ ...document, link: t("dependent") })),
  ];

  if (rows.length === 0) return <Text c="dimmed">{t("empty")}</Text>;

  return (
    <DataTable
      withColumnBorders
      storeColumnsKey="related-documents"
      records={rows}
      columns={[
        { accessor: "link", title: t("link") },
        {
          accessor: "number",
          title: t("document"),
          render: (row) => (
            <Anchor component={Link} href={documentHref(row.id, back)} inherit>
              {td(`types.${row.type}`)} № {row.number}
            </Anchor>
          ),
        },
        {
          accessor: "date",
          title: t("date"),
          render: (row) => (row.date ? formatDateTime(row.date, timeZone) : td("noDate")),
        },
        { accessor: "total", title: t("total"), textAlign: "right", render: (row) => <Amount value={row.total} /> },
        {
          accessor: "status",
          title: t("status"),
          render: (row) => <DocumentStatusBadge type={row.type} status={row.status} />,
        },
      ]}
    />
  );
}
