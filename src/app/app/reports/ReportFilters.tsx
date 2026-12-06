"use client";

import { Checkbox, Group, Select, Stack } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useTranslations } from "next-intl";
import { PeriodPicker, QuickPeriods } from "@/components/PeriodFilter";
import { SearchInput } from "@/components/SearchInput";
import { reportConfigs, type ReportKey, type ReportParams, type SalesGroup, salesGroups } from "@/lib/report";
import type { FilterOption } from "@/server/document-list";

/** The most products that the product filter shows at once. The user types to find the others. */
const PRODUCT_LIMIT = 50;

interface ReportFiltersProps {
  reportKey: ReportKey;
  params: ReportParams;
  today: string;
  warehouses: FilterOption[];
  counterparties: FilterOption[];
  products: FilterOption[];
  search: string;
  onSearch: (search: string) => void;
  onChange: (patch: Partial<ReportParams>) => void;
}

const toOptions = (items: FilterOption[]) => items.map((item) => ({ value: item.id, label: item.name }));

export function ReportFilters({ reportKey, params, today, search, onSearch, onChange, ...lists }: ReportFiltersProps) {
  const t = useTranslations("reports.filters");
  const tl = useTranslations("documentList");
  const { controls, searchable } = reportConfigs[reportKey];
  const has = (control: (typeof controls)[number]) => controls.includes(control);
  const width = { base: "100%", xs: "auto" };

  return (
    <Stack gap="sm">
      <Group align="flex-end" gap="sm">
        {has("product") && (
          <Select
            label={t("product")}
            placeholder={t("productPlaceholder")}
            data={toOptions(lists.products)}
            value={params.productId}
            onChange={(productId) => productId && onChange({ productId })}
            searchable
            limit={PRODUCT_LIMIT}
            nothingFoundMessage={t("nothingFound")}
            allowDeselect={false}
            miw={320}
            w={width}
          />
        )}
        {has("counterparty") && (
          <Select
            label={t("counterparty")}
            placeholder={t("counterpartyPlaceholder")}
            data={toOptions(lists.counterparties)}
            value={params.counterpartyId}
            onChange={(counterpartyId) => counterpartyId && onChange({ counterpartyId })}
            searchable
            nothingFoundMessage={t("nothingFound")}
            allowDeselect={false}
            miw={260}
            w={width}
          />
        )}
        {has("date") && (
          <DatePickerInput
            label={t("date")}
            valueFormat="DD.MM.YYYY"
            value={params.date}
            onChange={(date) => date && onChange({ date })}
            miw={160}
            w={width}
          />
        )}
        {has("period") && <PeriodPicker value={params.period} onChange={(period) => onChange({ period })} />}
        {has("group") && (
          <Select
            label={t("group")}
            data={salesGroups.map((group) => ({ value: group, label: t(`groups.${group}`) }))}
            value={params.groupBy}
            onChange={(groupBy) => groupBy && onChange({ groupBy: groupBy as SalesGroup })}
            allowDeselect={false}
            miw={180}
            w={width}
          />
        )}
        {has("customer") && (
          <Select
            label={t("customer")}
            placeholder={t("allCustomers")}
            data={toOptions(lists.counterparties)}
            value={params.counterpartyId}
            onChange={(counterpartyId) => onChange({ counterpartyId })}
            searchable
            clearable
            miw={220}
            w={width}
          />
        )}
        {has("warehouse") && (
          <Select
            label={tl("warehouse")}
            placeholder={tl("allWarehouses")}
            data={toOptions(lists.warehouses)}
            value={params.warehouseId}
            onChange={(warehouseId) => onChange({ warehouseId })}
            clearable
            miw={180}
            w={width}
          />
        )}
        {searchable && (
          <SearchInput
            label={t("search")}
            placeholder={t("searchPlaceholder")}
            query={search || null}
            onSearch={(query) => onSearch(query ?? "")}
          />
        )}
      </Group>
      {(has("period") || has("onlyDebt")) && (
        <Group gap="md">
          {has("onlyDebt") && (
            <Checkbox
              size="sm"
              label={t("onlyDebt")}
              checked={params.onlyDebt}
              onChange={(event) => onChange({ onlyDebt: event.currentTarget.checked })}
            />
          )}
          {has("period") && (
            <QuickPeriods value={params.period} today={today} onChange={(period) => onChange({ period })} />
          )}
        </Group>
      )}
    </Stack>
  );
}
