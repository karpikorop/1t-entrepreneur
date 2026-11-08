"use client";

import { Checkbox, Group, MultiSelect, SegmentedControl, Select, Stack, TextInput } from "@mantine/core";
import { useDebouncedCallback } from "@mantine/hooks";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PeriodPicker, QuickPeriods } from "@/components/PeriodFilter";
import type { DocumentType } from "@/db/schema";
import { type DocumentSection, typeGroup, typeGroups } from "@/lib/document-sections";
import type { DocumentFilter, FilterOption } from "@/server/document-list";

const SEARCH_DELAY = 300;

interface DocumentFiltersProps {
  section: DocumentSection;
  filter: DocumentFilter;
  today: string;
  counterparties: FilterOption[];
  warehouses: FilterOption[];
  onChange: (patch: Partial<DocumentFilter>) => void;
}

type StatusChoice = "all" | "posted" | "draft";

export function DocumentFilters({
  section,
  filter,
  today,
  counterparties,
  warehouses,
  onChange,
}: DocumentFiltersProps) {
  const t = useTranslations("documentList");
  const tt = useTranslations("documents");
  const [query, setQuery] = useState(filter.query ?? "");
  const search = useDebouncedCallback((value: string) => onChange({ query: value.trim() || null }), SEARCH_DELAY);

  const toOptions = (items: FilterOption[]) => items.map((item) => ({ value: item.id, label: item.name }));
  const typeOptions = typeGroups.map((group) => ({
    group: tt(`groups.${group}`),
    items: section.types
      .filter((type) => typeGroup[type] === group)
      .map((type) => ({ value: type, label: tt(`types.${type}`) })),
  }));
  const allTypesChosen = filter.types.length === section.types.length;
  const role = section.counterpartyRole;

  return (
    <Stack gap="sm">
      <Group align="flex-end" gap="sm">
        <PeriodPicker value={filter.period} onChange={(period) => onChange({ period })} />
        {section.key === "all" && (
          <MultiSelect
            label={t("types")}
            placeholder={allTypesChosen ? t("allTypes") : undefined}
            data={typeOptions}
            value={allTypesChosen ? [] : filter.types}
            onChange={(types) => onChange({ types: types.length > 0 ? (types as DocumentType[]) : [...section.types] })}
            clearable
            maxDropdownHeight={360}
            miw={220}
            w={{ base: "100%", xs: "auto" }}
            maw={420}
          />
        )}
        {role && (
          <Select
            label={t(`counterparty.${role}`)}
            placeholder={t(`allCounterparties.${role}`)}
            data={toOptions(counterparties)}
            value={filter.counterpartyId}
            onChange={(counterpartyId) => onChange({ counterpartyId })}
            searchable
            clearable
            miw={220}
            w={{ base: "100%", xs: "auto" }}
          />
        )}
        {section.hasWarehouse && (
          <Select
            label={t("warehouse")}
            placeholder={t("allWarehouses")}
            data={toOptions(warehouses)}
            value={filter.warehouseId}
            onChange={(warehouseId) => onChange({ warehouseId })}
            clearable
            miw={180}
            w={{ base: "100%", xs: "auto" }}
          />
        )}
        <TextInput
          label={t("search")}
          placeholder={t("searchPlaceholder")}
          leftSection={<Search size={16} />}
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            search(event.currentTarget.value);
          }}
          miw={200}
          w={{ base: "100%", xs: "auto" }}
        />
      </Group>
      <Group gap="md">
        <SegmentedControl
          size="xs"
          value={filter.status ?? "all"}
          onChange={(value) => onChange({ status: value === "all" ? null : (value as Exclude<StatusChoice, "all">) })}
          data={[
            { value: "all", label: t("statusAll") },
            { value: "posted", label: t("statusPosted") },
            { value: "draft", label: t("statusDraft") },
          ]}
        />
        <Checkbox
          size="sm"
          label={t("showDeleted")}
          checked={filter.showDeleted}
          onChange={(event) => onChange({ showDeleted: event.currentTarget.checked })}
        />
        <QuickPeriods value={filter.period} today={today} onChange={(period) => onChange({ period })} />
      </Group>
    </Stack>
  );
}
