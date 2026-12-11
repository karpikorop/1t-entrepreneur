"use client";

import { Anchor, Stack, Table, Text } from "@mantine/core";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Amount } from "@/components/Amount";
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
  const groups = [
    { key: "base", label: t("base"), rows: base ? [base] : [] },
    { key: "dependent", label: t("dependent"), rows: dependents },
  ].filter((group) => group.rows.length > 0);

  if (groups.length === 0) {
    return (
      <Text size="sm" c="dimmed" p="xs">
        {t("empty")}
      </Text>
    );
  }

  return (
    <Stack gap="sm">
      {groups.map((group) => (
        <div key={group.key}>
          <Text size="xs" fw={500} c="dimmed" px="xs" pt={4} pb={4}>
            {group.label}
          </Text>
          <Table highlightOnHover withRowBorders={false} verticalSpacing="xs" horizontalSpacing="xs">
            <Table.Tbody>
              {group.rows.map((row) => (
                <Table.Tr key={row.id}>
                  <Table.Td>
                    <Anchor component={Link} href={documentHref(row.id, back)} size="sm" fw={500}>
                      {td(`types.${row.type}`)} № {row.number}
                    </Anchor>
                  </Table.Td>
                  <Table.Td w={160} c="dimmed">
                    {row.date ? formatDateTime(row.date, timeZone) : td("noDate")}
                  </Table.Td>
                  <Table.Td w={130} ta="right">
                    <Amount value={row.total} />
                  </Table.Td>
                  <Table.Td w={130}>
                    <DocumentStatusBadge type={row.type} status={row.status} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </div>
      ))}
    </Stack>
  );
}
