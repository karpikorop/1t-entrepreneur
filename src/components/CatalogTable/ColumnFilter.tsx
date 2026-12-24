"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { type ColumnKind, rangeValue, readList, readRange } from "@/lib/table-params";

interface ColumnFilterProps {
  kind: ColumnKind;
  /** The filter of this column in the URL. */
  value: string | undefined;
  options?: { value: string; label: string }[];
  /** `null` removes the filter. */
  onApply: (value: string | null) => void;
}

/** The form of one column filter. The filter works after "Apply" or Enter. */
export function ColumnFilter({ kind, value = "", options = [], onApply }: ColumnFilterProps) {
  const t = useTranslations("catalogs.filter");
  const [text, setText] = useState(value);
  const [range, setRange] = useState(() => readRange(value));
  const [selected, setSelected] = useState(() => readList(value));

  const apply = (event: FormEvent) => {
    event.preventDefault();

    if (kind === "text") {
      onApply(text.trim() || null);
    }
    if (kind === "number") {
      onApply(rangeValue(range.from, range.to));
    }
    if (kind === "select" || kind === "boolean") {
      onApply(selected.join(",") || null);
    }
  };

  const toggle = (option: string, checked: boolean) =>
    setSelected(checked ? [...selected, option] : selected.filter((item) => item !== option));

  return (
    <form onSubmit={apply} className="flex flex-col gap-3">
      {kind === "text" && (
        <Input
          placeholder={t("text")}
          aria-label={t("text")}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
        />
      )}

      {kind === "number" && (
        <div className="grid grid-cols-2 gap-2">
          {(["from", "to"] as const).map((side) => (
            <Input
              key={side}
              placeholder={t(side)}
              aria-label={t(side)}
              inputMode="decimal"
              value={range[side]}
              onChange={(event) => setRange({ ...range, [side]: event.currentTarget.value })}
            />
          ))}
        </div>
      )}

      {(kind === "select" || kind === "boolean") && (
        <div className="flex max-h-60 flex-col overflow-y-auto">
          {options.map((option) => (
            <LabeledCheckbox
              key={option.value}
              label={option.label}
              checked={selected.includes(option.value)}
              onChange={(checked) => toggle(option.value, checked)}
            />
          ))}
        </div>
      )}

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
