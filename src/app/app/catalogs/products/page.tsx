import { Group, Stack, Text, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { requireTenant } from "@/lib/session";
import { listPriceCategories, listProducts } from "@/server/catalogs";
import { getOrganizationTimeZone } from "../../queries";
import { ProductsTable } from "./ProductsTable";

const pageValue = z.coerce.number().int().min(1).catch(1);

export default async function ProductsPage({ searchParams }: PageProps<"/app/catalogs/products">) {
  const { organizationId } = await requireTenant();
  const [params, timeZone, t] = await Promise.all([
    searchParams,
    getOrganizationTimeZone(organizationId),
    getTranslations("catalogs.products"),
  ]);
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

  const filter = {
    query: first(params.q)?.trim() || null,
    showArchived: first(params.archived) === "1",
    page: pageValue.parse(first(params.page)),
    date: localDate(new Date(), timeZone),
  };
  const { rows, total, categories } = await withOrganization(organizationId, async (tx) => ({
    ...(await listProducts(tx, filter)),
    categories: await listPriceCategories(tx),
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
        categories={categories.map(({ id, name }) => ({ id, name }))}
        query={filter.query}
        showArchived={filter.showArchived}
        page={filter.page}
      />
    </Stack>
  );
}
