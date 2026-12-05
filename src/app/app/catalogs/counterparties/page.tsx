import { Group, Stack, Text, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { withOrganization } from "@/db";
import { PAGE_SIZE, pageParam, paramValue } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { readTableState } from "@/lib/table-params";
import { listCatalog, listPriceCategories } from "@/server/catalogs";
import { getOrganizationSettings } from "../../queries";
import { CounterpartiesTable } from "./CounterpartiesTable";

export default async function CounterpartiesPage({ searchParams }: PageProps<"/app/catalogs/counterparties">) {
  const { organizationId } = await requireOrganization();
  const [params, settings, t] = await Promise.all([
    searchParams,
    getOrganizationSettings(organizationId),
    getTranslations("catalogs.counterparties"),
  ]);

  const filter = {
    query: paramValue(params, "q") ?? null,
    showArchived: paramValue(params, "archived") === "1",
    page: pageParam(params),
    pageSize: PAGE_SIZE,
    table: readTableState(params),
  };
  const { rows, total, priceCategories } = await withOrganization(organizationId, async (tx) => ({
    ...(await listCatalog(tx, "counterparties", filter)),
    priceCategories: await listPriceCategories(tx, true),
  }));

  return (
    <Stack>
      <Group gap="sm" align="baseline">
        <Title order={2}>{t("title")}</Title>
        <Text c="dimmed">{total}</Text>
      </Group>
      <CounterpartiesTable
        rows={rows}
        total={total}
        priceCategories={priceCategories.map(({ id, name, currencyId, archivedAt }) => ({
          id,
          name,
          hidden: archivedAt !== null || currencyId !== settings?.baseCurrencyId,
        }))}
        query={filter.query}
        showArchived={filter.showArchived}
        page={filter.page}
        pageSize={filter.pageSize}
        state={{ ...filter.table, sort: filter.table.sort ?? { accessor: "name", desc: false } }}
      />
    </Stack>
  );
}
