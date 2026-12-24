"use client";

import { ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { SelectField } from "@/components/form/Combobox";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { Segmented } from "@/components/Segmented";
import { Button } from "@/components/ui/button";
import type { ColumnKind, TableSort, TableState } from "@/lib/table-params";
import { ColumnFilterInputs } from "./ColumnFilter";
import { type FilterDraft, getFilterValue, readFilterDraft } from "./filter-draft";

interface PhoneFilterColumn {
  accessor: string;
  title: string;
  kind: ColumnKind;
  options?: { value: string; label: string }[];
}

interface PhoneFiltersProps {
  state: TableState;
  sortable: { accessor: string; title: string }[];
  filterable: PhoneFilterColumn[];
  /** Without it the window does not offer to show archived rows. */
  showArchived?: boolean;
  /** Gets the filters of all columns, where `null` removes a filter. An empty order or choice changes nothing. */
  onApply: (filters: Record<string, string | null>, sort: TableSort | null, showArchived?: boolean) => void;
  onClose: () => void;
}

/** The order and the filters of a table in one window. They work together after the button at the end. */
export function PhoneFilters({ state, sortable, filterable, showArchived, onApply, onClose }: PhoneFiltersProps) {
  const t = useTranslations("catalogs");
  const tf = useTranslations("frame");
  const [sort, setSort] = useState(state.sort);
  const [isArchivedShown, setIsArchivedShown] = useState(showArchived);
  const [drafts, setDrafts] = useState<Record<string, FilterDraft>>(() =>
    Object.fromEntries(filterable.map(({ accessor }) => [accessor, readFilterDraft(state.filters[accessor])])),
  );

  const values = Object.fromEntries(
    filterable.map(({ accessor, kind }) => [accessor, getFilterValue(kind, drafts[accessor])]),
  );
  const hasFilters = Object.keys(state.filters).length > 0 || Object.values(values).some((value) => value !== null);

  const apply = (event: FormEvent) => {
    event.preventDefault();
    onApply(values, sort, isArchivedShown);
    onClose();
  };

  const reset = () => {
    setDrafts(Object.fromEntries(filterable.map(({ accessor }) => [accessor, readFilterDraft()])));
    onApply(Object.fromEntries(filterable.map(({ accessor }) => [accessor, null])), sort);
  };

  return (
    <form onSubmit={apply} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <SelectField
          label={t("sort")}
          options={sortable.map(({ accessor, title }) => ({ value: accessor, label: title }))}
          value={sort?.accessor ?? null}
          onChange={(accessor) => accessor && setSort({ accessor, desc: false })}
        />
        <Segmented
          fullWidth
          label={t("sort")}
          value={sort?.desc ? "desc" : "asc"}
          onChange={(direction) => sort && setSort({ ...sort, desc: direction === "desc" })}
          options={[
            { value: "asc", label: t("sortAscending") },
            { value: "desc", label: t("sortDescending") },
          ]}
        />
      </div>

      {isArchivedShown !== undefined && (
        <LabeledCheckbox label={t("showArchived")} checked={isArchivedShown} onChange={setIsArchivedShown} />
      )}

      <div>
        <p className="pb-1 text-[0.8125rem] font-medium text-foreground/80">{t("filter.columns")}</p>
        <div className="divide-y rounded-xl border">
          {filterable.map(({ accessor, title, kind, options: choices }) => (
            <details key={accessor} className="group px-3.5">
              <summary className="flex h-11 cursor-pointer list-none items-center justify-between text-sm font-medium">
                {title}
                <ListFilter
                  className={values[accessor] === null ? "size-4 text-muted-foreground/60" : "size-4 text-brand"}
                />
              </summary>
              <div className="pb-3.5">
                <ColumnFilterInputs
                  kind={kind}
                  options={choices}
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
