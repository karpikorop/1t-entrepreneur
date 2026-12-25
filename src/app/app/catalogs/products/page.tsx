import { withOrganization } from "@/db";
import { localDate } from "@/lib/dates";
import { PAGE_SIZE } from "@/lib/list-params";
import { readCatalogFilter } from "@/lib/table-params";
import { requireOrganization } from "@/lib/session";
import { listPriceCategories, listProducts, listUnits } from "@/server/catalogs";
import { getOrganizationSettings, requireTimeZone } from "../../queries";
import { ProductsTable } from "./ProductsTable";

export default async function ProductsPage({ searchParams }: PageProps<"/app/catalogs/products">) {
  const { organizationId } = await requireOrganization();
  const [params, timeZone, settings] = await Promise.all([
    searchParams,
    requireTimeZone(organizationId),
    getOrganizationSettings(organizationId),
  ]);

  const filter = readCatalogFilter(params);
  const { rows, total, categories, units } = await withOrganization(organizationId, async (tx) => ({
    ...(await listProducts(tx, {
      ...filter,
      table: filter,
      pageSize: PAGE_SIZE,
      date: localDate(new Date(), timeZone),
    })),
    categories: await listPriceCategories(tx),
    units: await listUnits(tx),
  }));

  return (
    <ProductsTable
      rows={rows}
      total={total}
      categories={categories.map(({ id, name, currencyId, currency }) => ({
        id,
        name: currencyId === settings?.baseCurrencyId ? name : `${name}, ${currency}`,
      }))}
      units={units}
      filter={filter}
    />
  );
}
