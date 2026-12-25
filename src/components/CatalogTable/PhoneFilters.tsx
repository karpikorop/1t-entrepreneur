"use client";

import { ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { SortPicker } from "@/components/SortPicker";
import { Button } from "@/components/ui/button";
import type { Option } from "@/lib/options";
import type { CatalogFilter, ColumnKind, TableSort } from "@/lib/table-params";
import { ColumnFilterInputs } from "./ColumnFilter";
import { type FilterDraft, getFilterValue, readFilterDraft } from "./filter-draft";

interface PhoneFiltersProps {
  filter: CatalogFilter;
  /** The order without a choice of the user. */
  defaultSort: TableSort;
  sortable: Option[];
  filterable: { accessor: string; title: string; kind: ColumnKind; options?: Option[] }[];
  /** Offers to show archived rows. */
  hasArchive: boolean;
  onApply: (patch: Partial<CatalogFilter>) => void;
  onClose: () => void;
}

/** The order and the filters of a table in one window. They work together after the button at the end. */
export function PhoneFilters({
  filter,
  defaultSort,
  sortable,
  filterable,
  hasArchive,
  onApply,
  onClose,
}: PhoneFiltersProps) {
  const t = useTranslations("catalogs");
  const tf = useTranslations("frame");
  const [sort, setSort] = useState(filter.sort);
  const [showArchived, setShowArchived] = useState(filter.showArchived);
  const [drafts, setDrafts] = useState<Record<string, FilterDraft>>(() =>
    Object.fromEntries(filterable.map(({ accessor }) => [accessor, readFilterDraft(filter.filters[accessor])])),
  );

  const filters = Object.fromEntries(
    filterable.flatMap(({ accessor, kind }) => {
      const value = getFilterValue(kind, drafts[accessor]);
      return value === null ? [] : [[accessor, value]];
    }),
  );
  const hasFilters = Object.keys({ ...filter.filters, ...filters }).length > 0;

  const apply = (event: FormEvent) => {
    event.preventDefault();
    onApply({ filters, sort, showArchived });
    onClose();
  };

  const reset = () => {
    setDrafts(Object.fromEntries(filterable.map(({ accessor }) => [accessor, readFilterDraft()])));
    onApply({ filters: {} });
  };

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      <SortPicker columns={sortable} sort={sort ?? defaultSort} onChange={setSort} />

      {hasArchive && <LabeledCheckbox label={t("showArchived")} checked={showArchived} onChange={setShowArchived} />}

      <div>
        <p className="pb-1 text-[0.8125rem] font-medium text-foreground/80">{t("filter.columns")}</p>
        <div className="divide-y rounded-xl border">
          {filterable.map(({ accessor, title, kind, options }) => (
            <details key={accessor} className="group px-3.5">
              <summary className="flex h-11 cursor-pointer list-none items-center justify-between text-sm font-medium">
                {title}
                <ListFilter className={accessor in filters ? "size-4 text-brand" : "size-4 text-muted-foreground/60"} />
              </summary>
              <div className="pb-3.5">
                <ColumnFilterInputs
                  kind={kind}
                  options={options}
                  draft={drafts[accessor]}
                  onChange={(draft) => setDrafts((current) => ({ ...current, [accessor]: draft }))}
                />
              </div>
            </details>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap-reverse gap-2 *:flex-1">
        {hasFilters && (
          <Button variant="outline" size="lg" onClick={reset}>
            {t("filter.resetAll")}
          </Button>
        )}
        <Button size="lg" type="submit">
          {tf("showResults")}
        </Button>
      </div>
    </form>
  );
}
