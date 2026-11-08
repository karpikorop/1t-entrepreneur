"use client";

import { Badge, Group, Tabs } from "@mantine/core";
import { useTranslations } from "next-intl";
import { DataTable } from "@/components/DataTable";
import type { Lookups } from "@/server/catalogs";

export function OtherCatalogs({ lookups }: { lookups: Lookups }) {
  const t = useTranslations("catalogs");
  const tabs = ["warehouses", "cashAccounts", "employees", "priceCategories", "units", "currencies"] as const;

  const nameColumn = {
    accessor: "name",
    title: t("other.name"),
    render: (row: { name: string; archivedAt?: Date | null }) => (
      <Group gap="xs" wrap="nowrap">
        {row.name}
        {row.archivedAt && (
          <Badge size="xs" color="gray" variant="light">
            {t("archived")}
          </Badge>
        )}
      </Group>
    ),
  };
  const common = { noRecordsText: t("empty"), minHeight: 120 };

  return (
    <Tabs defaultValue="warehouses" keepMounted={false}>
      <Tabs.List>
        {tabs.map((tab) => (
          <Tabs.Tab key={tab} value={tab}>
            {t(`other.tabs.${tab}`)}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Tabs.Panel value="warehouses" pt="md">
        <DataTable
          storeColumnsKey="warehouses"
          {...common}
          records={lookups.warehouses}
          columns={[nameColumn, { accessor: "comment", title: t("other.comment") }]}
        />
      </Tabs.Panel>
      <Tabs.Panel value="cashAccounts" pt="md">
        <DataTable
          storeColumnsKey="cash-accounts"
          {...common}
          records={lookups.cashAccounts}
          columns={[
            nameColumn,
            { accessor: "currency", title: t("other.currency") },
            {
              accessor: "isCashless",
              title: t("other.payment"),
              render: (row) => (row.isCashless ? t("other.cashless") : t("other.cash")),
            },
          ]}
        />
      </Tabs.Panel>
      <Tabs.Panel value="employees" pt="md">
        <DataTable storeColumnsKey="employees" {...common} records={lookups.employees} columns={[nameColumn]} />
      </Tabs.Panel>
      <Tabs.Panel value="priceCategories" pt="md">
        <DataTable
          storeColumnsKey="price-categories"
          {...common}
          records={lookups.priceCategories}
          columns={[
            nameColumn,
            { accessor: "currency", title: t("other.currency") },
            { accessor: "sortOrder", title: t("other.sortOrder"), textAlign: "right" },
          ]}
        />
      </Tabs.Panel>
      <Tabs.Panel value="units" pt="md">
        <DataTable
          storeColumnsKey="units"
          {...common}
          records={lookups.units}
          columns={[{ accessor: "name", title: t("other.name") }]}
        />
      </Tabs.Panel>
      <Tabs.Panel value="currencies" pt="md">
        <DataTable
          storeColumnsKey="currencies"
          {...common}
          records={lookups.currencies}
          columns={[
            { accessor: "code", title: t("other.code") },
            { accessor: "name", title: t("other.name") },
            { accessor: "shortName", title: t("other.shortName") },
          ]}
        />
      </Tabs.Panel>
    </Tabs>
  );
}
