import { withOrganization } from "@/db";
import { PAGE_SIZE, paramValue } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { readCatalogFilter } from "@/lib/table-params";
import { listCatalog, listCurrencies } from "@/server/catalogs";
import { getOrganizationSettings } from "../../queries";
import { OtherCatalogs } from "./OtherCatalogs";
import { otherCatalogs, TAB_PARAM } from "./tabs";

export default async function OtherCatalogsPage({ searchParams }: PageProps<"/app/catalogs/other">) {
  const { organizationId } = await requireOrganization();
  const [params, settings] = await Promise.all([searchParams, getOrganizationSettings(organizationId)]);

  const tab = otherCatalogs.find((item) => item === paramValue(params, TAB_PARAM)) ?? otherCatalogs[0];
  const filter = readCatalogFilter(params);
  const { rows, total, currencies } = await withOrganization(organizationId, async (tx) => ({
    ...(await listCatalog(tx, tab, { ...filter, table: filter, pageSize: PAGE_SIZE })),
    currencies: await listCurrencies(tx),
  }));

  return (
    <OtherCatalogs
      tab={tab}
      rows={rows}
      total={total}
      currencies={currencies}
      baseCurrencyId={settings?.baseCurrencyId ?? ""}
      filter={filter}
    />
  );
}
