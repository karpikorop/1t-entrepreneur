import { withOrganization } from "@/db";
import { requireOrganization } from "@/lib/session";
import { listPriceCategories } from "@/server/catalogs";
import { getOrganizationSettings } from "../../queries";
import { CounterpartiesTable } from "./CounterpartiesTable";

export default async function CounterpartiesPage() {
  const { organizationId } = await requireOrganization();
  const settings = await getOrganizationSettings(organizationId);
  const priceCategories = await withOrganization(organizationId, (tx) => listPriceCategories(tx, true));

  return (
    <CounterpartiesTable
      priceCategories={priceCategories.map(({ id, name, currencyId, archivedAt }) => ({
        id,
        name,
        hidden: archivedAt !== null || currencyId !== settings?.baseCurrencyId,
      }))}
    />
  );
}
