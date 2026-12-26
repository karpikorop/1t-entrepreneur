"use client";

import { ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { SortPicker } from "@/components/SortPicker";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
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
        <Accordion multiple className="rounded-xl border">
          {filterable.map(({ accessor, title, kind, options }) => (
            <AccordionItem key={accessor} value={accessor}>
              <AccordionTrigger className="px-3.5">
                <span className="flex items-center gap-2">
                  {title}
                  {accessor in filters && <ListFilter className="size-4 text-brand" />}
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-3.5 pt-1">
                <ColumnFilterInputs
                  kind={kind}
                  options={options}
                  draft={drafts[accessor]}
                  onChange={(draft) => setDrafts((current) => ({ ...current, [accessor]: draft }))}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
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
