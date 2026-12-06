import { getTranslations } from "next-intl/server";
import { withOrganization } from "@/db";
import { formatCalendarDate, localDate } from "@/lib/dates";
import type { SearchParams } from "@/lib/list-params";
import { reportConfigs, type ReportKey, type ReportParams } from "@/lib/report";
import { requireOrganization } from "@/lib/session";
import { documentFilterOptions, type FilterOption } from "@/server/document-list";
import { fetchBaseCurrencyCode, fetchProductOptions } from "@/server/reports";
import { getOrganizationName, getOrganizationSettings, requireTimeZone } from "../queries";
import { buildReport } from "./build";
import { parseReportParams } from "./params";
import type { PrintInfo } from "./PrintSheet";
import { ReportView } from "./ReportView";

interface ReportPageProps {
  reportKey: ReportKey;
  searchParams: Promise<SearchParams>;
}

/** Reports whose printed sheet names no currency: one has no money, the other names a currency in each row. */
const withoutCurrency: readonly ReportKey[] = ["stockMovement", "cash"];

/** One report: filters from the URL, the whole table read on the server. */
export async function ReportPage({ reportKey, searchParams }: ReportPageProps) {
  const { organizationId } = await requireOrganization();
  const [rawParams, timeZone, t, settings, organizationName] = await Promise.all([
    searchParams,
    requireTimeZone(organizationId),
    getTranslations("reports"),
    getOrganizationSettings(organizationId),
    getOrganizationName(organizationId),
  ]);

  const today = localDate(new Date(), timeZone);
  const params = parseReportParams(rawParams, today);
  const firm = settings?.legalName ?? organizationName ?? "";
  const { controls } = reportConfigs[reportKey];

  const { data, currency, options, products } = await withOrganization(organizationId, async (tx) => {
    const currency = await fetchBaseCurrencyCode(tx);
    return {
      currency,
      data: await buildReport(tx, reportKey, params, { timeZone, today, firm, currency }),
      options: await documentFilterOptions(tx),
      products: controls.includes("product") ? await fetchProductOptions(tx) : [],
    };
  });

  const findName = (items: FilterOption[], id: string | null) => items.find((item) => item.id === id)?.name;
  const counterparty = findName(options.counterparties, params.counterpartyId);
  const warehouse = findName(options.warehouses, params.warehouseId);
  const product = findName(products, params.productId);

  const print: PrintInfo = {
    firm,
    title: t(`titles.${reportKey}`),
    subtitles: [
      ...(reportKey === "counterparty" && counterparty ? [counterparty] : []),
      formatPeriod(params, controls.includes("date") ? "date" : "period", t),
    ],
    details: [
      ...(withoutCurrency.includes(reportKey) ? [] : [t("print.currency", { currency })]),
      ...(product ? [t("print.product", { name: product })] : []),
      ...(warehouse && controls.includes("warehouse") ? [t("print.warehouse", { name: warehouse })] : []),
      ...(counterparty && controls.includes("customer") ? [t("print.customer", { name: counterparty })] : []),
      ...(controls.includes("group")
        ? [t("print.group", { name: t(`filters.groups.${params.groupBy}`).toLowerCase() })]
        : []),
    ],
    signers:
      reportKey === "counterparty" && counterparty
        ? [t("print.from", { name: firm }), t("print.from", { name: counterparty })]
        : [t("print.responsible")],
  };

  return (
    <ReportView
      reportKey={reportKey}
      title={t(`titles.${reportKey}`)}
      params={params}
      today={today}
      data={data}
      print={print}
      warehouses={options.warehouses}
      counterparties={
        controls.includes("customer")
          ? options.counterparties.filter((item) => item.isCustomer).map(({ id, name }) => ({ id, name }))
          : options.counterparties.map(({ id, name }) => ({ id, name }))
      }
      products={products}
    />
  );
}

function formatPeriod(
  params: ReportParams,
  kind: "date" | "period",
  t: Awaited<ReturnType<typeof getTranslations<"reports">>>,
): string {
  if (kind === "date") {
    return t("print.onDate", { date: formatCalendarDate(params.date) });
  }

  return params.period
    ? t("print.period", { from: formatCalendarDate(params.period.from), to: formatCalendarDate(params.period.to) })
    : t("print.allTime");
}
