"use client";

import { ChevronsUpDown, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useRef, useState } from "react";
import { Command, CommandInput, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Option } from "@/lib/options";
import { cn } from "@/lib/utils";
import { type ControlProps, Field, type FieldProps } from "./Field";
import { InputButton } from "./InputButton";
import { OptionItems } from "./OptionItems";

export interface ComboboxProps extends Partial<ControlProps> {
  options: Option[];
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  /** Shows a search field over the options. */
  searchable?: boolean;
  /** Lets the user remove the choice. */
  clearable?: boolean;
  /** The most options that show at once. The user types to find the others. */
  limit?: number;
  disabled?: boolean;
  "aria-label"?: string;
  /** What stands before the value, inside the button. */
  before?: ReactNode;
  className?: string;
}

/** A button that opens a list with one choice. */
export function Combobox({
  options,
  value,
  onChange,
  placeholder,
  searchable = false,
  clearable = false,
  limit,
  disabled = false,
  className,
  ...control
}: ComboboxProps) {
  const t = useTranslations("frame");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  const chosen = options.find((option) => option.value === value);
  const text = search.trim().toLocaleLowerCase("uk");
  const found = text ? options.filter((option) => option.label.toLocaleLowerCase("uk").includes(text)) : options;
  const shown = limit ? found.slice(0, limit) : found;
  const canClear = clearable && chosen !== undefined && !disabled;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    setSearch("");
  };

  const pick = (picked: string) => {
    if (picked !== value) {
      onChange(picked);
    } else if (clearable) {
      onChange(null);
    }
    changeOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <div className={cn("relative min-w-0", className)}>
        <PopoverTrigger asChild>
          <InputButton
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            disabled={disabled}
            text={chosen?.label}
            placeholder={placeholder}
            className="pr-9"
            {...control}
          />
        </PopoverTrigger>
        {canClear ? (
          <button
            type="button"
            aria-label={t("clear")}
            onClick={() => onChange(null)}
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : (
          <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground/70" />
        )}
      </div>

      <PopoverContent
        className="w-(--radix-popover-trigger-width) min-w-56 overflow-hidden p-0"
        onOpenAutoFocus={(event) => {
          if (!searchable) {
            event.preventDefault();
            listRef.current?.focus();
          }
        }}
      >
        <Command id={listId} ref={listRef} shouldFilter={false} defaultValue={value ?? undefined} loop>
          {searchable && <CommandInput placeholder={t("search")} value={search} onValueChange={setSearch} />}
          <CommandList>
            <OptionItems options={shown} value={value} onPick={pick} />
            {shown.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("nothingFound")}</p>
            )}
          </CommandList>
          {shown.length < found.length && (
            <p className="border-t px-3 py-2 text-xs text-muted-foreground">
              {t("moreOptions", { count: shown.length })}
            </p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export type SelectFieldProps = FieldProps & Omit<ComboboxProps, keyof ControlProps | "aria-label" | "before">;

export function SelectField({ label, description, error, required, className, ...combobox }: SelectFieldProps) {
  return (
    <Field label={label} description={description} error={error} required={required} className={className}>
      {(control) => <Combobox {...combobox} {...control} />}
    </Field>
  );
}
