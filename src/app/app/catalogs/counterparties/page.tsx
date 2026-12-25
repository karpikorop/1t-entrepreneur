import { withOrganization } from "@/db";
import { PAGE_SIZE } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { readCatalogFilter } from "@/lib/table-params";
import { listCatalog, listPriceCategories } from "@/server/catalogs";
import { getOrganizationSettings } from "../../queries";
import { CounterpartiesTable } from "./CounterpartiesTable";

export default async function CounterpartiesPage({ searchParams }: PageProps<"/app/catalogs/counterparties">) {
  const { organizationId } = await requireOrganization();
  const [params, settings] = await Promise.all([searchParams, getOrganizationSettings(organizationId)]);

  const filter = readCatalogFilter(params);
  const { rows, total, priceCategories } = await withOrganization(organizationId, async (tx) => ({
    ...(await listCatalog(tx, "counterparties", { ...filter, table: filter, pageSize: PAGE_SIZE })),
    priceCategories: await listPriceCategories(tx, true),
  }));

  return (
    <CounterpartiesTable
      rows={rows}
      total={total}
      priceCategories={priceCategories.map(({ id, name, currencyId, archivedAt }) => ({
        id,
        name,
        hidden: archivedAt !== null || currencyId !== settings?.baseCurrencyId,
      }))}
      filter={filter}
    />
  );
}
