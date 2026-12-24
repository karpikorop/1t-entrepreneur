import { getTranslations } from "next-intl/server";
import { LinkButton } from "@/components/LinkButton";
import { Notice } from "@/components/Notice";
import { withOrganization } from "@/db";
import { DEFAULT_TIME_ZONE } from "@/lib/dates";
import { listCurrencies } from "@/server/catalogs";
import { getSettings, hasPostedDocuments } from "@/server/settings";
import { type OtherCatalog, TAB_PARAM } from "../../catalogs/other/tabs";
import type { SectionProps } from "../sections";
import { AccountingForm } from "./AccountingForm";

const currenciesTab: OtherCatalog = "currencies";

export async function AccountingSection({ session }: SectionProps) {
  const t = await getTranslations("cabinet.settings");
  const { settings, currencies, locked } = await withOrganization(session.organizationId, async (tx) => ({
    settings: await getSettings(tx),
    currencies: await listCurrencies(tx),
    locked: await hasPostedDocuments(tx),
  }));

  if (currencies.length === 0) {
    return (
      <Notice tone="amber" title={t("accounting.noCurrencyTitle")}>
        <p>{t("accounting.noCurrencyText")}</p>
        <LinkButton href={`/app/catalogs/other?${TAB_PARAM}=${currenciesTab}`} size="sm" className="mt-3">
          {t("accounting.openCatalogs")}
        </LinkButton>
      </Notice>
    );
  }

  return (
    <AccountingForm
      values={{
        timeZone: settings?.timeZone ?? DEFAULT_TIME_ZONE,
        baseCurrencyId: settings?.baseCurrencyId ?? (currencies.length === 1 ? currencies[0].id : ""),
        allowNegativeCashAccounts: settings?.allowNegativeCashAccounts ?? false,
      }}
      currencies={currencies.map(({ id, shortName }) => ({ value: id, label: shortName }))}
      locked={locked}
      isNew={!settings}
    />
  );
}
