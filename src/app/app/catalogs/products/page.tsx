import { withOrganization } from "@/db";
import { requireOrganization } from "@/lib/session";
import { listPriceCategories, listUnits } from "@/server/catalogs";
import { getOrganizationSettings } from "../../queries";
import { ProductsTable } from "./ProductsTable";

export default async function ProductsPage() {
  const { organizationId } = await requireOrganization();
  const settings = await getOrganizationSettings(organizationId);
  const { categories, units } = await withOrganization(organizationId, async (tx) => ({
    categories: await listPriceCategories(tx),
    units: await listUnits(tx),
  }));

  return (
    <ProductsTable
      categories={categories.map(({ id, name, currencyId, currency }) => ({
        id,
        name: currencyId === settings?.baseCurrencyId ? name : `${name}, ${currency}`,
      }))}
      units={units}
    />
  );
}
