"use client";

import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Field } from "@/components/form/Field";
import { SelectInput, type SelectInputProps } from "@/components/form/SelectField";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FilterBarProps {
  /** The search field. It is always in view. */
  search?: ReactNode;
  /** The filters: a row on wide screens, a window behind a button on phones. */
  children: ReactNode;
  /** The second row of filters on wide screens. On phones it goes to the same window. */
  extra?: ReactNode;
  /** A row that is always in view, for example buttons for common periods. */
  quick?: ReactNode;
  /** The content of the window on phones, when it is not the same filters as in the row. */
  renderWindow?: (close: () => void) => ReactNode;
  /** How many filters are on. The button on a phone shows it. */
  activeCount: number;
}

export function FilterBar({ search, children, extra, quick, renderWindow, activeCount }: FilterBarProps) {
  const t = useTranslations("frame");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="flex flex-col gap-2.5 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        {search && <div className="min-w-0 flex-1 md:w-72 md:flex-none">{search}</div>}
        <div className="hidden md:contents">{children}</div>
        <Button variant="outline" onClick={() => setOpen(true)} className={cn("md:hidden", !search && "flex-1")}>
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
        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", quick ? "md:-ml-2.5" : "max-md:hidden")}>
          {quick}
          {extra && <div className="hidden items-center gap-4 md:flex">{extra}</div>}
        </div>
      )}

      <FormDialog open={open} onClose={close} title={t("filters")}>
        {renderWindow?.(close) ?? (
          <div className="flex flex-col gap-4">
            {children}
            {extra}
            <Button size="lg" onClick={close}>
              {t("showResults")}
            </Button>
          </div>
        )}
      </FormDialog>
    </div>
  );
}

interface FilterControlProps {
  id: string;
  "aria-label": string;
  /** The label for the place before the value. */
  before: ReactNode;
}

interface FilterFieldProps {
  label: string;
  className?: string;
  children: (control: FilterControlProps) => ReactNode;
}

/** A filter with its name: above the control in the window of a phone, inside the control in a row. */
export function FilterField({ label, className, children }: FilterFieldProps) {
  return (
    <Field label={label} labelClassName="md:hidden" className={cn("md:w-auto md:max-w-72", className)}>
      {({ id }) =>
        children({
          id,
          "aria-label": label,
          before: <span className="shrink-0 text-muted-foreground max-md:hidden">{label}</span>,
        })
      }
    </Field>
  );
}

type FilterSelectProps = Pick<
  SelectInputProps,
  "options" | "value" | "onChange" | "placeholder" | "searchable" | "clearable" | "limit"
> &
  Pick<FilterFieldProps, "label" | "className">;

/** A filter with one choice. */
export function FilterSelect({ label, className, ...input }: FilterSelectProps) {
  return (
    <FilterField label={label} className={cn("md:min-w-44", className)}>
      {(control) => <SelectInput {...input} {...control} />}
    </FilterField>
  );
}
