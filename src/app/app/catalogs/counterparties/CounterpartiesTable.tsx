"use client";

import { Badge, Checkbox, Group, Stack, TextInput } from "@mantine/core";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DataTable } from "@/components/DataTable";
import { documentSections } from "@/lib/document-sections";
import type { CounterpartyRow } from "@/server/catalogs";

/** All counterparties come at once: there are few of them, so search runs in the browser. */
export function CounterpartiesTable({ rows }: { rows: CounterpartyRow[] }) {
  const t = useTranslations("catalogs");
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const query = search.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      (showArchived || !row.archivedAt) &&
      (!query || row.name.toLowerCase().includes(query) || row.phone?.includes(query)),
  );

  return (
    <Stack>
      <Group align="flex-end">
        <TextInput
          label={t("search")}
          placeholder={t("counterparties.searchPlaceholder")}
          leftSection={<Search size={16} />}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          miw={260}
          w={{ base: "100%", xs: "auto" }}
        />
        <Checkbox
          label={t("showArchived")}
          checked={showArchived}
          onChange={(event) => setShowArchived(event.currentTarget.checked)}
          mb={8}
        />
      </Group>
      <DataTable
        storeColumnsKey="counterparties"
        records={visible}
        minHeight={visible.length ? undefined : 200}
        noRecordsText={t("empty")}
        onRowClick={({ record }) => router.push(`${documentSections.all.href}?counterparty=${record.id}&period=all`)}
        columns={[
          {
            accessor: "name",
            title: t("counterparties.name"),
            render: (row) => (
              <Group gap="xs" wrap="nowrap">
                {row.name}
                {row.archivedAt && (
                  <Badge size="xs" color="gray" variant="light">
                    {t("archived")}
                  </Badge>
                )}
              </Group>
            ),
          },
          { accessor: "kind", title: t("counterparties.kind"), render: (row) => t(`counterparties.${row.kind}`) },
          {
            accessor: "roles",
            title: t("counterparties.roles"),
            render: (row) => (
              <Group gap={4} wrap="nowrap">
                {row.isCustomer && (
                  <Badge variant="light" color="blue">
                    {t("counterparties.customer")}
                  </Badge>
                )}
                {row.isSupplier && (
                  <Badge variant="light" color="green">
                    {t("counterparties.supplier")}
                  </Badge>
                )}
              </Group>
            ),
          },
          { accessor: "phone", title: t("counterparties.phone") },
          {
            accessor: "priceCategory",
            title: t("counterparties.priceCategory"),
            render: (row) =>
              [row.isCustomer && row.customerPriceCategoryName, row.isSupplier && row.supplierPriceCategoryName]
                .filter(Boolean)
                .join(" / "),
          },
          { accessor: "creditDays", title: t("counterparties.creditDays"), textAlign: "right" },
        ]}
      />
    </Stack>
  );
}
