"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { CatalogField } from "@/components/CatalogTable/CatalogTable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TableState } from "@/lib/table-params";
import type { CatalogRecord } from "@/server/catalogs";
import { CatalogSection } from "../CatalogSection";
import { type OtherCatalog, otherCatalogs, TAB_PARAM } from "./tabs";

interface OtherCatalogsProps {
  /** The open catalog: the rows belong to it. */
  tab: OtherCatalog;
  rows: CatalogRecord[];
  total: number;
  currencies: { id: string; shortName: string }[];
  /** A new cash desk and a new price category start with this currency. */
  baseCurrencyId: string;
  query: string | null;
  showArchived: boolean;
  page: number;
  pageSize: number;
  state: TableState;
}

export function OtherCatalogs({ tab, currencies, baseCurrencyId, ...list }: OtherCatalogsProps) {
  const t = useTranslations("catalogs.other");
  const router = useRouter();
  const pathname = usePathname();

  const name: CatalogField = { accessor: "name", title: t("name"), kind: "text", required: true };

  /** The currency stays as it is after the record is created. */
  const currency: CatalogField = {
    accessor: "currencyId",
    title: t("currency"),
    kind: "select",
    required: true,
    editable: false,
    readOnlyHint: t("currencyLocked"),
    width: 140,
    options: currencies.map((item) => ({ value: item.id, label: item.shortName })),
  };

  const fields: Record<OtherCatalog, CatalogField[]> = {
    warehouses: [name, { accessor: "comment", title: t("comment"), kind: "text", width: 320 }],
    cashAccounts: [name, currency, { accessor: "isCashless", title: t("cashless"), kind: "boolean", width: 150 }],
    employees: [name],
    priceCategories: [
      name,
      currency,
      { accessor: "sortOrder", title: t("sortOrder"), kind: "number", required: true, width: 120 },
    ],
    units: [name, { accessor: "isDefault", title: t("isDefault"), kind: "boolean", width: 120 }],
    currencies: [
      name,
      { accessor: "code", title: t("code"), kind: "text", required: true, width: 120 },
      { accessor: "shortName", title: t("shortName"), kind: "text", required: true, width: 160 },
    ],
  };

  const defaults: Partial<Record<OtherCatalog, Record<string, string>>> = {
    cashAccounts: { currencyId: baseCurrencyId },
    priceCategories: { currencyId: baseCurrencyId, sortOrder: "0" },
  };

  return (
    <CatalogSection
      key={tab}
      title={t("title")}
      tabs={
        <Tabs value={tab} onValueChange={(next) => router.push(`${pathname}?${TAB_PARAM}=${next}`)}>
          <TabsList className="max-md:-mx-4 max-md:px-4">
            {otherCatalogs.map((item) => (
              <TabsTrigger key={item} value={item}>
                {t(`tabs.${item}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      }
      catalog={tab}
      fields={fields[tab]}
      defaults={defaults[tab]}
      hasArchive={tab !== "units" && tab !== "currencies"}
      searchPlaceholder={t("searchPlaceholder")}
      {...list}
    />
  );
}
