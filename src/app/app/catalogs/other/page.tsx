import { withOrganization } from "@/db";
import { paramValue } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { listCurrencies } from "@/server/catalogs";
import { getOrganizationSettings } from "../../queries";
import { OtherCatalogs } from "./OtherCatalogs";
import { otherCatalogs, TAB_PARAM } from "./tabs";

export default async function OtherCatalogsPage({ searchParams }: PageProps<"/app/catalogs/other">) {
  const { organizationId } = await requireOrganization();
  const [params, settings] = await Promise.all([searchParams, getOrganizationSettings(organizationId)]);

  const tab = otherCatalogs.find((item) => item === paramValue(params, TAB_PARAM)) ?? otherCatalogs[0];
  const currencies = await withOrganization(organizationId, listCurrencies);

  return <OtherCatalogs tab={tab} currencies={currencies} baseCurrencyId={settings?.baseCurrencyId ?? ""} />;
}
