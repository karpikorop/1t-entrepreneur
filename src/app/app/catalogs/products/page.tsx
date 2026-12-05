import { Group, Stack, Text, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { PAGE_SIZE, pageParam, paramValue } from "@/lib/list-params";
import { readTableState } from "@/lib/table-params";
import { requireOrganization } from "@/lib/session";
import { listPriceCategories, listProducts, listUnits } from "@/server/catalogs";
import { getOrganizationSettings, requireTimeZone } from "../../queries";
import { ProductsTable } from "./ProductsTable";

export default async function ProductsPage({ searchParams }: PageProps<"/app/catalogs/products">) {
  const { organizationId } = await requireOrganization();
  const [params, timeZone, settings, t] = await Promise.all([
    searchParams,
    requireTimeZone(organizationId),
    getOrganizationSettings(organizationId),
    getTranslations("catalogs.products"),
  ]);

  const filter = {
    query: paramValue(params, "q") ?? null,
    showArchived: paramValue(params, "archived") === "1",
    page: pageParam(params),
    pageSize: PAGE_SIZE,
    table: readTableState(params),
    date: localDate(new Date(), timeZone),
  };
  const { rows, total, categories, units } = await withOrganization(organizationId, async (tx) => ({
    ...(await listProducts(tx, filter)),
    categories: await listPriceCategories(tx),
    units: await listUnits(tx),
  }));

  return (
    <Stack>
      <Group gap="sm" align="baseline">
        <Title order={2}>{t("title")}</Title>
        <Text c="dimmed">{total}</Text>
      </Group>
      <ProductsTable
        rows={rows}
        total={total}
        categories={categories.map(({ id, name, currencyId, currency }) => ({
          id,
          name: currencyId === settings?.baseCurrencyId ? name : `${name}, ${currency}`,
        }))}
        units={units}
        query={filter.query}
        showArchived={filter.showArchived}
        page={filter.page}
        pageSize={filter.pageSize}
        state={{ ...filter.table, sort: filter.table.sort ?? { accessor: "updatedAt", desc: true } }}
      />
    </Stack>
  );
}
