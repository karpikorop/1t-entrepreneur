"use client";

import { useTranslations } from "next-intl";
import { FilterBar, FilterField, FilterSelect } from "@/components/FilterBar";
import { DateInput } from "@/components/form/DateField";
import { PeriodPicker, QuickPeriods } from "@/components/PeriodFilter";
import { SearchInput } from "@/components/SearchInput";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { buildOptions } from "@/lib/options";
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

const isSalesGroup = (value: string | null): value is SalesGroup => salesGroups.some((group) => group === value);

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
          options={buildOptions(lists.products)}
          value={params.productId}
          onChange={(productId) => productId && onChange({ productId })}
          searchable
          limit={OPTION_LIMIT}
          className="md:max-w-none"
        />
      );
    }
    if (has("counterparty")) {
      return (
        <FilterSelect
          label={t("counterparty")}
          placeholder={t("counterpartyPlaceholder")}
          options={buildOptions(lists.counterparties)}
          value={params.counterpartyId}
          onChange={(counterpartyId) => counterpartyId && onChange({ counterpartyId })}
          searchable
          limit={OPTION_LIMIT}
          className="md:max-w-none"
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
      {has("date") && (
        <FilterField label={t("date")}>
          {({ before, ...control }) => (
            <div className="flex items-center gap-2 text-sm">
              {before}
              <DateInput
                {...control}
                value={params.date}
                onChange={(date) => date && onChange({ date })}
                className="flex-1 md:w-36"
              />
            </div>
          )}
        </FilterField>
      )}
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
          options={buildOptions(lists.counterparties)}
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
          options={buildOptions(lists.warehouses)}
          value={params.warehouseId}
          onChange={(warehouseId) => onChange({ warehouseId })}
          clearable
        />
      )}
    </FilterBar>
  );
}
