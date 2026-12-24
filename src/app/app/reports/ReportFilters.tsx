"use client";

import { useTranslations } from "next-intl";
import { use } from "react";
import { FilterBar, FilterSelect, StackedFiltersContext } from "@/components/FilterBar";
import { DateField, DateInput } from "@/components/form/DateField";
import { PeriodPicker, QuickPeriods } from "@/components/PeriodFilter";
import { SearchInput } from "@/components/SearchInput";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import {
  reportConfigs,
  type ReportControl,
  type ReportKey,
  type ReportParams,
  type SalesGroup,
  salesGroups,
} from "@/lib/report";
import type { FilterOption } from "@/server/document-list";

/** The most choices that a long list shows at once. The user types to find the others. */
const OPTION_LIMIT = 50;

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

const isSalesGroup = (value: string | null): value is SalesGroup => salesGroups.some((group) => group === value);

function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (date: string) => void }) {
  const stacked = use(StackedFiltersContext);
  const pick = (date: string | null) => date && onChange(date);

  return stacked ? (
    <DateField label={label} value={value} onChange={pick} />
  ) : (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {label}
      <DateInput value={value} onChange={pick} className="w-36 text-foreground" />
    </label>
  );
}

export function ReportFilters({ reportKey, params, today, search, onSearch, onChange, ...lists }: ReportFiltersProps) {
  const t = useTranslations("reports.filters");
  const tl = useTranslations("documentList");
  const { controls, searchable } = reportConfigs[reportKey];
  const has = (control: ReportControl) => controls.includes(control);

  /** A report about one product or one counterparty is empty without this choice, so it is always in view. */
  const renderSubject = () => {
    if (has("product")) {
      return (
        <FilterSelect
          label={t("product")}
          placeholder={t("productPlaceholder")}
          options={toOptions(lists.products)}
          value={params.productId}
          onChange={(productId) => productId && onChange({ productId })}
          searchable
          limit={OPTION_LIMIT}
          className="w-full max-w-none"
        />
      );
    }
    if (has("counterparty")) {
      return (
        <FilterSelect
          label={t("counterparty")}
          placeholder={t("counterpartyPlaceholder")}
          options={toOptions(lists.counterparties)}
          value={params.counterpartyId}
          onChange={(counterpartyId) => counterpartyId && onChange({ counterpartyId })}
          searchable
          limit={OPTION_LIMIT}
          className="w-full max-w-none"
        />
      );
    }
    return (
      searchable && (
        <SearchInput
          label={t("search")}
          placeholder={t("searchPlaceholder")}
          query={search || null}
          onSearch={(query) => onSearch(query ?? "")}
        />
      )
    );
  };

  const activeCount = [
    has("customer") && params.counterpartyId,
    has("warehouse") && params.warehouseId,
    has("group") && params.groupBy !== salesGroups[0],
    has("onlyDebt") && params.onlyDebt,
  ].filter(Boolean).length;

  return (
    <FilterBar
      activeCount={activeCount}
      search={renderSubject()}
      extra={
        has("onlyDebt") && (
          <LabeledCheckbox
            label={t("onlyDebt")}
            checked={params.onlyDebt}
            onChange={(onlyDebt) => onChange({ onlyDebt })}
          />
        )
      }
      quick={
        has("period") && (
          <QuickPeriods value={params.period} today={today} onChange={(period) => onChange({ period })} />
        )
      }
    >
      {has("date") && <DateFilter label={t("date")} value={params.date} onChange={(date) => onChange({ date })} />}
      {has("period") && <PeriodPicker value={params.period} onChange={(period) => onChange({ period })} />}
      {has("group") && (
        <FilterSelect
          label={t("group")}
          options={salesGroups.map((group) => ({ value: group, label: t(`groups.${group}`) }))}
          value={params.groupBy}
          onChange={(groupBy) => isSalesGroup(groupBy) && onChange({ groupBy })}
        />
      )}
      {has("customer") && (
        <FilterSelect
          label={t("customer")}
          placeholder={t("allCustomers")}
          options={toOptions(lists.counterparties)}
          value={params.counterpartyId}
          onChange={(counterpartyId) => onChange({ counterpartyId })}
          searchable
          clearable
          limit={OPTION_LIMIT}
        />
      )}
      {has("warehouse") && (
        <FilterSelect
          label={tl("warehouse")}
          placeholder={tl("allWarehouses")}
          options={toOptions(lists.warehouses)}
          value={params.warehouseId}
          onChange={(warehouseId) => onChange({ warehouseId })}
          clearable
        />
      )}
    </FilterBar>
  );
}
