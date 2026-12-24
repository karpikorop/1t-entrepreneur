"use client";

import { useTranslations } from "next-intl";
import { FilterBar, FilterSelect } from "@/components/FilterBar";
import { PeriodPicker, QuickPeriods } from "@/components/PeriodFilter";
import { SearchInput } from "@/components/SearchInput";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { Segmented } from "@/components/Segmented";
import type { DocumentSection } from "@/lib/document-sections";
import type { DocumentFilter, FilterOption } from "@/server/document-list";
import { TypesFilter } from "./TypesFilter";

interface DocumentFiltersProps {
  section: DocumentSection;
  filter: DocumentFilter;
  today: string;
  counterparties: FilterOption[];
  warehouses: FilterOption[];
  onChange: (patch: Partial<DocumentFilter>) => void;
}

const toOptions = (items: FilterOption[]) => items.map((item) => ({ value: item.id, label: item.name }));

export function DocumentFilters({
  section,
  filter,
  today,
  counterparties,
  warehouses,
  onChange,
}: DocumentFiltersProps) {
  const t = useTranslations("documentList");

  const allTypesChosen = filter.types.length === section.types.length;
  const role = section.counterpartyRole;
  const activeCount = [
    section.key === "all" && !allTypesChosen,
    filter.counterpartyId,
    filter.warehouseId,
    filter.status,
    filter.showDeleted,
  ].filter(Boolean).length;

  return (
    <FilterBar
      activeCount={activeCount}
      search={
        <SearchInput
          label={t("search")}
          placeholder={t("searchPlaceholder")}
          query={filter.query}
          onSearch={(query) => onChange({ query })}
        />
      }
      extra={
        <>
          <Segmented
            size="sm"
            className="max-md:w-full max-md:*:flex-1"
            value={filter.status ?? "all"}
            onChange={(value) => onChange({ status: value === "all" ? null : value })}
            options={[
              { value: "all", label: t("statusAll") },
              { value: "posted", label: t("statusPosted") },
              { value: "draft", label: t("statusDraft") },
            ]}
          />
          <LabeledCheckbox
            label={t("showDeleted")}
            checked={filter.showDeleted}
            onChange={(showDeleted) => onChange({ showDeleted })}
          />
        </>
      }
      quick={<QuickPeriods value={filter.period} today={today} onChange={(period) => onChange({ period })} />}
    >
      <PeriodPicker value={filter.period} onChange={(period) => onChange({ period })} />
      {section.key === "all" && (
        <TypesFilter
          types={section.types}
          value={allTypesChosen ? [] : filter.types}
          onChange={(types) => onChange({ types: types.length > 0 ? types : [...section.types] })}
        />
      )}
      {role && (
        <FilterSelect
          label={t(`counterparty.${role}`)}
          placeholder={t(`allCounterparties.${role}`)}
          options={toOptions(counterparties)}
          value={filter.counterpartyId}
          onChange={(counterpartyId) => onChange({ counterpartyId })}
          searchable
          clearable
          limit={100}
        />
      )}
      {section.hasWarehouse && (
        <FilterSelect
          label={t("warehouse")}
          placeholder={t("allWarehouses")}
          options={toOptions(warehouses)}
          value={filter.warehouseId}
          onChange={(warehouseId) => onChange({ warehouseId })}
          clearable
        />
      )}
    </FilterBar>
  );
}
