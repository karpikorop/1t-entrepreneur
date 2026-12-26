"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { SelectInput } from "@/components/form/SelectField";
import { Button } from "@/components/ui/button";
import type { Option } from "@/lib/options";
import type { TableSort } from "@/lib/table-params";

interface SortPickerProps {
  columns: Option[];
  sort: TableSort | null;
  /** Lets the user remove the order. */
  clearable?: boolean;
  onChange: (sort: TableSort | null) => void;
}

/** The order of the rows, for screens without column headers. */
export function SortPicker({ columns, sort, clearable, onChange }: SortPickerProps) {
  const t = useTranslations("frame.sort");

  return (
    <div className="flex gap-2">
      <SelectInput
        aria-label={t("label")}
        before={<span className="shrink-0 text-muted-foreground">{t("label")}</span>}
        className="flex-1"
        clearable={clearable}
        options={columns}
        value={sort?.accessor ?? null}
        onChange={(accessor) => onChange(accessor ? { accessor, desc: false } : null)}
      />
      {sort && (
        <Button
          variant="outline"
          size="icon"
          aria-label={t(sort.desc ? "descending" : "ascending")}
          onClick={() => onChange({ ...sort, desc: !sort.desc })}
        >
          {sort.desc ? <ArrowDown /> : <ArrowUp />}
        </Button>
      )}
    </div>
  );
}
