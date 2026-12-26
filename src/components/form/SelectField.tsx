"use client";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  Combobox,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectTriggerClass,
  SelectValue,
} from "@/components/ui/select";
import type { Option } from "@/lib/options";
import { cn } from "@/lib/utils";
import { type ControlProps, Field, type FieldProps } from "./Field";

export interface SelectInputProps extends Partial<ControlProps> {
  options: Option[];
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  /** Shows a search field over the options. */
  searchable?: boolean;
  /** Lets the user remove the choice. */
  clearable?: boolean;
  /** The most options that a list with a search shows at once. */
  limit?: number;
  disabled?: boolean;
  "aria-label"?: string;
  /** What stands before the value, inside the field. */
  before?: ReactNode;
  className?: string;
}

/** A field that opens a list with one choice. */
export function SelectInput({
  options,
  value,
  onChange,
  placeholder,
  searchable = false,
  clearable = false,
  limit,
  disabled,
  before,
  className,
  ...control
}: SelectInputProps) {
  const t = useTranslations("frame");
  const chosen = options.find((option) => option.value === value) ?? null;
  const change = (option: Option | null) => onChange(option?.value ?? null);

  if (searchable) {
    return (
      <Combobox items={options} value={chosen} onValueChange={change} limit={limit} disabled={disabled} autoHighlight>
        <div className={cn("group/combobox relative min-w-0", className)}>
          <ComboboxTrigger {...control} className={selectTriggerClass}>
            {before}
            <span className="min-w-0 flex-1 truncate">
              <ComboboxValue placeholder={placeholder} />
            </span>
          </ComboboxTrigger>
          {clearable && (
            <ComboboxClear
              aria-label={t("clear")}
              disabled={disabled}
              className="absolute inset-y-0 right-1.5 my-auto"
            />
          )}
        </div>
        <ComboboxContent>
          <ComboboxInput placeholder={t("search")} showTrigger={false} />
          <ComboboxEmpty>{t("nothingFound")}</ComboboxEmpty>
          <ComboboxList>
            {(option: Option) => (
              <ComboboxItem key={option.value} value={option}>
                {option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
          {limit && <MoreOptions limit={limit} />}
        </ComboboxContent>
      </Combobox>
    );
  }

  const emptyLabel = placeholder ?? (clearable ? t("notChosen") : undefined);

  return (
    <Select value={chosen} onValueChange={change} disabled={disabled}>
      <SelectTrigger className={className} {...control}>
        {before}
        <SelectValue placeholder={emptyLabel} />
      </SelectTrigger>
      <SelectContent>
        {clearable && <SelectItem value={null}>{emptyLabel}</SelectItem>}
        {options.map((option) => (
          <SelectItem key={option.value} value={option}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Tells the user that the list is not complete. */
function MoreOptions({ limit }: { limit: number }) {
  const t = useTranslations("frame");

  return (
    ComboboxPrimitive.useFilteredItems().length >= limit && (
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">{t("moreOptions", { count: limit })}</p>
    )
  );
}

export type SelectFieldProps = FieldProps & Omit<SelectInputProps, keyof ControlProps | "aria-label" | "before">;

export function SelectField({ label, description, error, required, className, ...input }: SelectFieldProps) {
  return (
    <Field label={label} description={description} error={error} required={required} className={className}>
      {(control) => <SelectInput {...input} {...control} />}
    </Field>
  );
}
