"use client";

import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, type ReactNode, use, useState } from "react";
import { Combobox, type ComboboxProps, SelectField } from "@/components/form/Combobox";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { cn } from "@/lib/utils";

/** `true` when the filters stand one below another in the window that a phone shows. */
export const StackedFiltersContext = createContext(false);

interface FilterBarProps {
  /** The search field. It is always in view. */
  search?: ReactNode;
  /** The filters: a row on wide screens, a window behind a button on phones. */
  children: ReactNode;
  /** The second row of filters on wide screens. On phones it goes to the same window. */
  extra?: ReactNode;
  /** A row that is always in view, for example buttons for common periods. */
  quick?: ReactNode;
  /** How many filters are on. The button on a phone shows it. */
  activeCount: number;
}

export function FilterBar({ search, children, extra, quick, activeCount }: FilterBarProps) {
  const t = useTranslations("frame");
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-2.5 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        {search && <div className="min-w-0 flex-1 md:w-72 md:flex-none">{search}</div>}
        <div className="hidden flex-wrap items-center gap-2 md:contents">{children}</div>
        <Button
          variant="outline"
          onClick={() => setOpen(true)}
          className={cn("relative md:hidden", !search && "flex-1")}
        >
          <SlidersHorizontal />
          {t("filters")}
          {activeCount > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-brand text-[0.6875rem] font-semibold text-white">
              {activeCount}
            </span>
          )}
        </Button>
      </div>

      {(quick || extra) && (
        <div
          className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 md:-ml-2.5", !quick && "max-md:hidden md:ml-0")}
        >
          {quick}
          {extra && <div className="hidden items-center gap-4 md:flex">{extra}</div>}
        </div>
      )}

      <FormDialog open={open} onClose={() => setOpen(false)} title={t("filters")}>
        <StackedFiltersContext value={true}>
          <div className="flex flex-col gap-4">
            {children}
            {extra}
            <Button size="lg" onClick={() => setOpen(false)}>
              {t("showResults")}
            </Button>
          </div>
        </StackedFiltersContext>
      </FormDialog>
    </div>
  );
}

interface FilterSelectProps extends Pick<
  ComboboxProps,
  "options" | "value" | "onChange" | "placeholder" | "searchable" | "clearable" | "limit"
> {
  label: string;
  className?: string;
}

/** A filter with one choice. In a row its label is inside the button, in a phone window it is above it. */
export function FilterSelect({ label, className, ...combobox }: FilterSelectProps) {
  const stacked = use(StackedFiltersContext);

  return stacked ? (
    <SelectField label={label} {...combobox} />
  ) : (
    <Combobox prefix={label} className={cn("w-auto max-w-72 min-w-44", className)} {...combobox} />
  );
}
