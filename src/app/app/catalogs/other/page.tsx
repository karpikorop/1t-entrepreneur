import { Stack, Title } from "@mantine/core";
import { getTranslations } from "next-intl/server";
import { withOrganization } from "@/db";
import { PAGE_SIZE, pageParam, paramValue } from "@/lib/list-params";
import { requireOrganization } from "@/lib/session";
import { readTableState } from "@/lib/table-params";
import { listCatalog, listCurrencies } from "@/server/catalogs";
import { getOrganizationSettings } from "../../queries";
import { OtherCatalogs } from "./OtherCatalogs";
import { otherCatalogs, TAB_PARAM } from "./tabs";

export default async function OtherCatalogsPage({ searchParams }: PageProps<"/app/catalogs/other">) {
  const { organizationId } = await requireOrganization();
  const [params, settings, t] = await Promise.all([
    searchParams,
    getOrganizationSettings(organizationId),
    getTranslations("catalogs.other"),
  ]);

  const tab = otherCatalogs.find((item) => item === paramValue(params, TAB_PARAM)) ?? otherCatalogs[0];
  const filter = {
    query: paramValue(params, "q") ?? null,
    showArchived: paramValue(params, "archived") === "1",
    page: pageParam(params),
    pageSize: PAGE_SIZE,
    table: readTableState(params),
  };
  const { rows, total, currencies } = await withOrganization(organizationId, async (tx) => ({
    ...(await listCatalog(tx, tab, filter)),
    currencies: await listCurrencies(tx),
  }));

  return (
    <Stack>
      <Title order={2}>{t("title")}</Title>
      <OtherCatalogs
        tab={tab}
        rows={rows}
        total={total}
        currencies={currencies}
        baseCurrencyId={settings?.baseCurrencyId ?? ""}
        query={filter.query}
        showArchived={filter.showArchived}
        page={filter.page}
        pageSize={filter.pageSize}
        state={{ ...filter.table, sort: filter.table.sort ?? { accessor: "name", desc: false } }}
      />
    </Stack>
  );
}
