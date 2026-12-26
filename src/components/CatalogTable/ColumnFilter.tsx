"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ColumnKind } from "@/lib/table-params";
import { type FilterDraft, getFilterValue, readFilterDraft } from "./filter-draft";

interface ColumnFilterInputsProps {
  kind: ColumnKind;
  options?: { value: string; label: string }[];
  draft: FilterDraft;
  onChange: (draft: FilterDraft) => void;
}

/** The inputs of one column filter, without a form around them. */
export function ColumnFilterInputs({ kind, options = [], draft, onChange }: ColumnFilterInputsProps) {
  const t = useTranslations("catalogs.filter");
  const { text, range, selected } = draft;

  if (kind === "text") {
    return (
      <Input
        placeholder={t("text")}
        aria-label={t("text")}
        value={text}
        onChange={(event) => onChange({ ...draft, text: event.currentTarget.value })}
      />
    );
  }

  if (kind === "number") {
    return (
      <div className="grid grid-cols-2 gap-2">
        {(["from", "to"] as const).map((side) => (
          <Input
            key={side}
            placeholder={t(side)}
            aria-label={t(side)}
            inputMode="decimal"
            value={range[side]}
            onChange={(event) => onChange({ ...draft, range: { ...range, [side]: event.currentTarget.value } })}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="flex max-h-60 flex-col overflow-y-auto">
      {options.map(({ value, label }) => (
        <LabeledCheckbox
          key={value}
          label={label}
          checked={selected.includes(value)}
          onChange={(checked) =>
            onChange({ ...draft, selected: checked ? [...selected, value] : selected.filter((item) => item !== value) })
          }
        />
      ))}
    </div>
  );
}

interface ColumnFilterProps extends Pick<ColumnFilterInputsProps, "kind" | "options"> {
  /** The filter of this column in the URL. */
  value: string | undefined;
  /** `null` removes the filter. */
  onApply: (value: string | null) => void;
}

/** The form of one column filter. The filter works after "Apply" or Enter. */
export function ColumnFilter({ kind, options, value, onApply }: ColumnFilterProps) {
  const t = useTranslations("catalogs.filter");
  const [draft, setDraft] = useState(() => readFilterDraft(value));

  const apply = (event: FormEvent) => {
    event.preventDefault();
    onApply(getFilterValue(kind, draft));
  };

  return (
    <form onSubmit={apply} className="flex flex-col gap-3">
      <ColumnFilterInputs kind={kind} options={options} draft={draft} onChange={setDraft} />
      <div className="flex justify-between gap-2">
        <Button size="xs" variant="ghost" onClick={() => onApply(null)}>
          {t("reset")}
        </Button>
        <Button size="xs" type="submit">
          {t("apply")}
        </Button>
      </div>
    </form>
  );
}
